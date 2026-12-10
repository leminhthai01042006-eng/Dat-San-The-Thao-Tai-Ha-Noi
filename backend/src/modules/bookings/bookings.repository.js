const { randomBytes } = require("node:crypto");
const db = require("../../config/db");

const RETRYABLE_LOCK_CODES = new Set([
  "ER_LOCK_DEADLOCK",
  "ER_LOCK_WAIT_TIMEOUT",
]);

function isRetryableLockError(error) {
  return Boolean(
    error &&
      (RETRYABLE_LOCK_CODES.has(error.code) ||
        error.errno === 1213 ||
        error.errno === 1205),
  );
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runBookingTransaction(userId, work, maxAttempts = 3) {
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const connection = await db.getConnection();
    let committed = false;

    try {
      await connection.query("SET time_zone = '+07:00'");
      await connection.execute("SET @app_user_id = ?", [userId ?? null]);
      await connection.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
      await connection.beginTransaction();

      const result = await work(connection);
      await connection.commit();
      committed = true;
      return result;
    } catch (error) {
      if (!committed) {
        try {
          await connection.rollback();
        } catch {
          // Bỏ qua lỗi rollback nếu kết nối đã bị ngắt.
        }
      }

      if (isRetryableLockError(error) && attempt < maxAttempts) {
        await delay(25 * attempt + Math.floor(Math.random() * 25));
        continue;
      }

      throw error;
    } finally {
      try {
        await connection.query("SET @app_user_id = NULL");
        connection.release();
      } catch {
        connection.destroy();
      }
    }
  }

  throw new Error("Không thể hoàn tất giao dịch đặt sân.");
}

async function quoteRent(connection, courtId, startTime, endTime) {
  await connection.execute("CALL sp_bao_gia_thue_san(?, ?, ?, @quoted_rent)", [
    courtId,
    startTime,
    endTime,
  ]);
  const [[row]] = await connection.query("SELECT @quoted_rent AS amount");
  return row.amount;
}

async function getQuote(courtId, startTime, endTime) {
  const connection = await db.getConnection();
  try {
    return await quoteRent(connection, courtId, startTime, endTime);
  } finally {
    connection.release();
  }
}

async function createBooking({
  userId,
  courtId,
  startTime,
  endTime,
  expectedRent,
}) {
  const bookingCode = randomBytes(16).toString("hex");

  return runBookingTransaction(userId, async (connection) => {
    const amount = await quoteRent(connection, courtId, startTime, endTime);
    if (
      expectedRent !== undefined &&
      Math.round(Number(expectedRent) * 100) !==
        Math.round(Number(amount) * 100)
    ) {
      throw Object.assign(new Error("Giá sân vừa thay đổi."), {
        code: "PRICE_CHANGED",
      });
    }

    const [result] = await connection.execute(
      `
      INSERT INTO BOOKINGS (
        booking_code, facility_id, court_id, user_id,
        start_time, end_time, court_rental_amount
      )
      SELECT ?, c.facility_id, c.court_id, ?, ?, ?, ?
      FROM COURTS AS c
      JOIN FACILITIES AS f ON f.facility_id = c.facility_id
      WHERE c.court_id = ?
        AND c.status = 'Available' AND c.deleted_at IS NULL
        AND f.is_active = 1 AND f.deleted_at IS NULL
    `,
      [bookingCode, userId, startTime, endTime, amount, courtId],
    );

    if (result.affectedRows === 0) {
      return null;
    }

    const [bookings] = await connection.execute(
      `
      SELECT booking_id,
             booking_code,
             facility_id,
             court_id,
             status,
             approval_status,
             court_rental_amount,
             total_amount,
             DATE_FORMAT(start_time, '%Y-%m-%d %H:%i:%s') AS start_time,
             DATE_FORMAT(end_time, '%Y-%m-%d %H:%i:%s') AS end_time,
             DATE_FORMAT(hold_expires_at, '%Y-%m-%d %H:%i:%s') AS hold_expires_at
      FROM BOOKINGS
      WHERE booking_code = ?
    `,
      [bookingCode],
    );

    return bookings[0];
  });
}

const CAN_CANCEL_SQL = `
  CASE
    WHEN (
      b.status = 'Confirmed'
      OR (b.status = 'Pending' AND b.hold_expires_at > fn_now_vn())
    )
    AND b.start_time > fn_now_vn()
    AND fn_now_vn() <= DATE_SUB(b.start_time, INTERVAL f.cancel_before_minutes MINUTE)
    THEN 1 ELSE 0
  END
`;

const CREATED_AT_VN_SQL = `
  DATE_FORMAT(
    TIMESTAMPADD(SECOND, TIMESTAMPDIFF(SECOND, NOW(), fn_now_vn()), b.created_at),
    '%Y-%m-%d %H:%i:%s'
  )
`;

async function listBookingsByUser(userId) {
  const [bookings] = await db.execute(
    `
    SELECT b.booking_id,
           b.booking_code,
           b.facility_id,
           b.court_id,
           c.court_name,
           c.sport_type,
           c.image_url AS court_image_url,
           f.facility_name,
           f.address,
           f.district,
           f.image_url AS facility_image_url,
           f.cancel_before_minutes,
           b.court_rental_amount,
           b.total_amount,
           DATE_FORMAT(b.start_time, '%Y-%m-%d %H:%i:%s') AS start_time,
           DATE_FORMAT(b.end_time, '%Y-%m-%d %H:%i:%s') AS end_time,
           DATE_FORMAT(b.hold_expires_at, '%Y-%m-%d %H:%i:%s') AS hold_expires_at,
           DATE_FORMAT(
             DATE_SUB(b.start_time, INTERVAL f.cancel_before_minutes MINUTE),
             '%Y-%m-%d %H:%i:%s'
           ) AS cancel_deadline,
           ${CAN_CANCEL_SQL} AS can_cancel,
           b.status,
           b.approval_status,
           b.cancel_reason,
           ${CREATED_AT_VN_SQL} AS created_at
    FROM BOOKINGS AS b
    JOIN COURTS AS c ON c.court_id = b.court_id
    JOIN FACILITIES AS f ON f.facility_id = b.facility_id
    WHERE b.user_id = ?
    ORDER BY b.created_at DESC, b.booking_id DESC
    LIMIT 50
  `,
    [userId],
  );

  return bookings;
}

async function findBookingByUser(userId, bookingId) {
  const [rows] = await db.execute(
    `
    SELECT b.booking_id,
           b.booking_code,
           b.facility_id,
           b.court_id,
           b.status,
           b.approval_status,
           b.court_rental_amount,
           b.total_amount,
           b.paid_amount,
           b.remaining_amount,
           b.cancel_reason,
           c.court_name,
           c.sport_type,
           c.requires_approval,
           c.image_url AS court_image_url,
           f.facility_name,
           f.address,
           f.district,
           f.hotline,
           f.image_url AS facility_image_url,
           f.cancel_before_minutes,
           DATE_FORMAT(b.start_time, '%Y-%m-%d %H:%i:%s') AS start_time,
           DATE_FORMAT(b.end_time, '%Y-%m-%d %H:%i:%s') AS end_time,
           DATE_FORMAT(b.hold_expires_at, '%Y-%m-%d %H:%i:%s') AS hold_expires_at,
           DATE_FORMAT(
             DATE_SUB(b.start_time, INTERVAL f.cancel_before_minutes MINUTE),
             '%Y-%m-%d %H:%i:%s'
           ) AS cancel_deadline,
           ${CAN_CANCEL_SQL} AS can_cancel,
           ${CREATED_AT_VN_SQL} AS created_at
    FROM BOOKINGS AS b
    JOIN COURTS AS c ON c.court_id = b.court_id
    JOIN FACILITIES AS f ON f.facility_id = b.facility_id
    WHERE b.user_id = ? AND b.booking_id = ?
  `,
    [userId, bookingId],
  );
  return rows[0] ?? null;
}

async function cancelBookingByUser({
  bookingId,
  userId,
  cancelReason = "Nguoi choi huy don",
}) {
  return runBookingTransaction(userId, async (connection) => {
    const [existing] = await connection.execute(
      `
      SELECT booking_id,
             court_id,
             DATE_FORMAT(start_time, '%Y-%m-%d %H:%i:%s') AS start_time,
             DATE_FORMAT(end_time, '%Y-%m-%d %H:%i:%s') AS end_time
      FROM BOOKINGS
      WHERE booking_id = ? AND user_id = ?
    `,
      [bookingId, userId],
    );

    if (existing.length === 0) {
      return { result: "not-found" };
    }

    const row = existing[0];
    await connection.execute("CALL sp_lock_court_days(?, ?, ?)", [
      row.court_id,
      row.start_time,
      row.end_time,
    ]);

    const [locked] = await connection.execute(
      `
      SELECT booking_id
      FROM BOOKINGS
      WHERE booking_id = ?
        AND user_id = ?
        AND (
          status = 'Confirmed'
          OR (status = 'Pending' AND hold_expires_at > fn_now_vn())
        )
        AND start_time > fn_now_vn()
      FOR UPDATE
    `,
      [bookingId, userId],
    );

    if (locked.length === 0) {
      return { result: "not-cancellable" };
    }

    const [updated] = await connection.execute(
      `
      UPDATE BOOKINGS
      SET status = 'Cancelled',
          cancel_reason = ?
      WHERE booking_id = ?
        AND user_id = ?
        AND (
          status = 'Confirmed'
          OR (status = 'Pending' AND hold_expires_at > fn_now_vn())
        )
        AND start_time > fn_now_vn()
    `,
      [cancelReason, bookingId, userId],
    );

    return updated.affectedRows === 1
      ? { result: "cancelled", booking_id: Number(bookingId) }
      : { result: "not-cancellable" };
  });
}

async function listPendingBookingsByOwner(ownerId) {
  const [bookings] = await db.execute(
    `
    SELECT b.booking_id,
           b.booking_code,
           b.facility_id,
           f.facility_name,
           b.court_id,
           c.court_name,
           c.sport_type,
           u.full_name AS customer_name,
           u.phone AS customer_phone,
           b.total_amount,
           DATE_FORMAT(b.start_time, '%Y-%m-%d %H:%i:%s') AS start_time,
           DATE_FORMAT(b.end_time, '%Y-%m-%d %H:%i:%s') AS end_time,
           DATE_FORMAT(b.hold_expires_at, '%Y-%m-%d %H:%i:%s') AS hold_expires_at,
           b.status,
           b.approval_status,
           ${CREATED_AT_VN_SQL} AS created_at
    FROM BOOKINGS AS b
    JOIN FACILITIES AS f ON f.facility_id = b.facility_id
    JOIN COURTS AS c ON c.court_id = b.court_id
    JOIN USERS AS u ON u.user_id = b.user_id
    WHERE f.owner_id = ?
      AND b.status = 'Pending'
      AND b.approval_status = 'Pending'
      AND b.hold_expires_at > fn_now_vn()
    ORDER BY b.hold_expires_at, b.booking_id
    LIMIT 50
  `,
    [ownerId],
  );

  return bookings;
}

async function listBookingsByOwner({
  ownerId,
  status = null,
  approvalStatus = null,
  facilityId = null,
  date = null,
  limit = 50,
}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
  const [bookings] = await db.execute(
    `
    SELECT b.booking_id,
           b.booking_code,
           b.facility_id,
           f.facility_name,
           b.court_id,
           c.court_name,
           c.sport_type,
           c.requires_approval,
           u.full_name AS customer_name,
           u.phone AS customer_phone,
           DATE_FORMAT(b.booking_date, '%Y-%m-%d') AS booking_date,
           DATE_FORMAT(b.start_time, '%Y-%m-%d %H:%i:%s') AS start_time,
           DATE_FORMAT(b.end_time, '%Y-%m-%d %H:%i:%s') AS end_time,
           DATE_FORMAT(b.hold_expires_at, '%Y-%m-%d %H:%i:%s') AS hold_expires_at,
           b.court_rental_amount,
           b.total_amount,
           b.status,
           b.approval_status,
           b.cancel_reason,
           ${CREATED_AT_VN_SQL} AS created_at
    FROM BOOKINGS AS b
    JOIN FACILITIES AS f ON f.facility_id = b.facility_id
    JOIN COURTS AS c ON c.court_id = b.court_id
    JOIN USERS AS u ON u.user_id = b.user_id
    WHERE f.owner_id = ?
      AND (? IS NULL OR b.status = ?)
      AND (? IS NULL OR b.approval_status = ?)
      AND (? IS NULL OR b.facility_id = ?)
      AND (? IS NULL OR b.booking_date = ?)
    ORDER BY b.created_at DESC, b.booking_id DESC
    LIMIT ${safeLimit}
  `,
    [
      ownerId,
      status,
      status,
      approvalStatus,
      approvalStatus,
      facilityId,
      facilityId,
      date,
      date,
    ],
  );

  return bookings;
}

async function decideBookingByOwner({ bookingId, ownerId, decision }) {
  if (decision !== "Confirmed" && decision !== "Rejected") {
    throw new TypeError("Quyết định duyệt đơn không hợp lệ.");
  }

  return runBookingTransaction(ownerId, async (connection) => {
    const [existing] = await connection.execute(
      `
      SELECT b.booking_id,
             b.court_id,
             f.owner_id,
             DATE_FORMAT(b.start_time, '%Y-%m-%d %H:%i:%s') AS start_time,
             DATE_FORMAT(b.end_time, '%Y-%m-%d %H:%i:%s') AS end_time
      FROM BOOKINGS AS b
      JOIN FACILITIES AS f ON f.facility_id = b.facility_id
      WHERE b.booking_id = ?
    `,
      [bookingId],
    );

    if (existing.length === 0) {
      return { result: "not-found" };
    }

    const booking = existing[0];
    if (String(booking.owner_id) !== String(ownerId)) {
      return { result: "forbidden" };
    }

    await connection.execute("CALL sp_lock_court_days(?, ?, ?)", [
      booking.court_id,
      booking.start_time,
      booking.end_time,
    ]);

    const [eligible] = await connection.execute(
      `
      SELECT b.booking_id
      FROM BOOKINGS AS b
      JOIN FACILITIES AS f ON f.facility_id = b.facility_id
      WHERE b.booking_id = ?
        AND f.owner_id = ?
        AND b.status = 'Pending'
        AND b.approval_status = 'Pending'
        AND b.hold_expires_at > fn_now_vn()
        AND b.start_time > fn_now_vn()
      FOR UPDATE OF b
    `,
      [bookingId, ownerId],
    );

    if (eligible.length === 0) {
      return { result: "not-pending" };
    }

    const newStatus = decision === "Rejected" ? "Cancelled" : "Confirmed";
    const cancelReason = decision === "Rejected" ? "Chu san tu choi don" : null;

    const [updated] = await connection.execute(
      `
      UPDATE BOOKINGS
      SET approval_status = ?, status = ?, cancel_reason = ?
      WHERE booking_id = ?
        AND status = 'Pending'
        AND approval_status = 'Pending'
        AND hold_expires_at > fn_now_vn()
        AND start_time > fn_now_vn()
    `,
      [decision, newStatus, cancelReason, bookingId],
    );

    if (updated.affectedRows !== 1) {
      return { result: "not-pending" };
    }

    return {
      result: "updated",
      booking: {
        booking_id: Number(bookingId),
        status: newStatus,
        approval_status: decision,
        hold_expires_at: null,
      },
    };
  });
}

async function expirePendingBookings() {
  return runBookingTransaction(null, async (connection) => {
    const [result] = await connection.execute(`
      UPDATE BOOKINGS
      SET status = 'Expired'
      WHERE status = 'Pending'
        AND hold_expires_at <= fn_now_vn()
    `);

    return result.affectedRows;
  });
}

module.exports = {
  getQuote,
  findBookingByUser,
  createBooking,
  listBookingsByUser,
  cancelBookingByUser,
  listPendingBookingsByOwner,
  listBookingsByOwner,
  decideBookingByOwner,
  expirePendingBookings,
};
