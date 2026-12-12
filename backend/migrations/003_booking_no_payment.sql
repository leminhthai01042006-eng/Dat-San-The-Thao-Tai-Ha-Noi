-- Migration 003: Nghiệp vụ đặt sân không thanh toán (Sportdi MVP)
-- Mục tiêu:
--   1. Thêm trạng thái 'Confirmed' vào BOOKINGS.status, cập nhật is_active_slot và chk_bookings_hold_cleared.
--   2. Sân thường (requires_approval = 0) tạo mới vào status = 'Confirmed', approval_status = 'Confirmed', hold_expires_at = NULL.
--   3. Sân cần duyệt (requires_approval = 1) tạo mới vào status = 'Pending', approval_status = 'Pending', hold_expires_at = +10 phút.
--   4. Chủ sân duyệt -> status = 'Confirmed', approval_status = 'Confirmed', hold_expires_at = NULL (không bị expiry job hết hạn).
--   5. Chủ sân từ chối -> status = 'Cancelled', approval_status = 'Rejected'.
--   6. Giữ nguyên các bảng tài chính cũ để tương thích; không fake Fully_Paid.
--   7. An toàn khi chạy lặp lại (idempotent). Không DROP DB hay bảng.
--   8. Không thêm cột ghi mới cho tài khoản ứng dụng -> giữ nguyên bộ GRANT hiện có.

SET NAMES utf8mb4;
SET time_zone = '+07:00';
USE `sports_court_booking`;

-- 1. Thêm 'Confirmed' vào ENUM BOOKINGS.status nếu chưa có
SET @schema_change = IF(EXISTS (
  SELECT 1
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'BOOKINGS'
    AND COLUMN_NAME = 'status'
    AND COLUMN_TYPE LIKE '%''Confirmed''%'
), 'DO 0',
'ALTER TABLE `BOOKINGS` MODIFY COLUMN `status` ENUM(''Pending'', ''Confirmed'', ''Deposit_Paid'', ''Fully_Paid'', ''Completed'', ''Cancelled'', ''Expired'') NOT NULL DEFAULT ''Pending''');
PREPARE schema_change FROM @schema_change;
EXECUTE schema_change;
DEALLOCATE PREPARE schema_change;

-- 2. Cập nhật cột sinh is_active_slot bao gồm 'Confirmed'
SET @schema_change = IF(EXISTS (
  SELECT 1
  FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'BOOKINGS'
    AND COLUMN_NAME = 'is_active_slot'
    AND GENERATION_EXPRESSION LIKE '%Confirmed%'
), 'DO 0',
'ALTER TABLE `BOOKINGS` MODIFY COLUMN `is_active_slot` TINYINT(1) GENERATED ALWAYS AS (CASE WHEN `status` IN (''Pending'', ''Confirmed'', ''Deposit_Paid'', ''Fully_Paid'', ''Completed'') THEN 1 ELSE 0 END) STORED');
PREPARE schema_change FROM @schema_change;
EXECUTE schema_change;
DEALLOCATE PREPARE schema_change;

-- 3. Cập nhật CHECK chk_bookings_hold_cleared bao gồm 'Confirmed'
SET @has_hold_check = (
  SELECT COUNT(*)
  FROM information_schema.CHECK_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND CONSTRAINT_NAME = 'chk_bookings_hold_cleared'
);
SET @hold_check_updated = (
  SELECT COUNT(*)
  FROM information_schema.CHECK_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE()
    AND CONSTRAINT_NAME = 'chk_bookings_hold_cleared'
    AND CHECK_CLAUSE LIKE '%Confirmed%'
);
SET @schema_change = IF(@hold_check_updated > 0, 'DO 0',
  IF(@has_hold_check > 0,
    'ALTER TABLE `BOOKINGS` DROP CHECK `chk_bookings_hold_cleared`, ADD CONSTRAINT `chk_bookings_hold_cleared` CHECK (`status` NOT IN (''Confirmed'', ''Deposit_Paid'', ''Fully_Paid'', ''Completed'') OR `hold_expires_at` IS NULL)',
    'ALTER TABLE `BOOKINGS` ADD CONSTRAINT `chk_bookings_hold_cleared` CHECK (`status` NOT IN (''Confirmed'', ''Deposit_Paid'', ''Fully_Paid'', ''Completed'') OR `hold_expires_at` IS NULL)'
  )
);
PREPARE schema_change FROM @schema_change;
EXECUTE schema_change;
DEALLOCATE PREPARE schema_change;

-- 4. Cập nhật các trigger BOOKINGS và booking_addons
DELIMITER $$

DROP TRIGGER IF EXISTS `trg_bookings_before_insert_guard`$$
DROP TRIGGER IF EXISTS `trg_bookings_before_cancel_window`$$
DROP TRIGGER IF EXISTS `trg_bookings_before_update_guard`$$
DROP TRIGGER IF EXISTS `trg_addons_before_insert`$$
DROP TRIGGER IF EXISTS `trg_addons_before_update`$$
DROP TRIGGER IF EXISTS `trg_addons_before_delete`$$
DROP TRIGGER IF EXISTS `trg_rental_hours_update`$$

CREATE TRIGGER `trg_bookings_before_insert_guard`
BEFORE INSERT ON `BOOKINGS`
FOR EACH ROW
BEGIN
  DECLARE v_conflict_count INT DEFAULT 0;
  DECLARE v_invalid_court_count INT DEFAULT 0;
  DECLARE v_booking_date DATE;
  DECLARE v_requires_approval BOOLEAN DEFAULT FALSE;

  IF NEW.`end_time` <= NEW.`start_time` THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'INVALID_TIME_RANGE: end_time phải lớn hơn start_time.';
  END IF;

  IF NEW.`status` NOT IN ('Pending', 'Confirmed', 'Deposit_Paid', 'Fully_Paid') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'INVALID_INITIAL_STATUS: Đơn mới chỉ được tạo với Pending, Confirmed, Deposit_Paid hoặc Fully_Paid.';
  END IF;

  IF NEW.`paid_amount` <> 0 OR NEW.`refunded_amount` <> 0 OR NEW.`addons_amount` <> 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'MONEY_GUARD: paid/refunded/addons chỉ được cập nhật tự động từ payments và booking_addons.';
  END IF;

  IF (NEW.`status` = 'Fully_Paid' AND (NEW.`court_rental_amount` - NEW.`discount_amount`) > 0)
     OR (NEW.`status` = 'Deposit_Paid' AND NEW.`deposit_required` > 0) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'FUNDING_REQUIRED: Số tiền đã thanh toán chưa đủ để tạo đơn ở trạng thái này.';
  END IF;

  CALL `sp_calc_booking_date`(NEW.`facility_id`, NEW.`start_time`, v_booking_date);
  SET NEW.`booking_date` = v_booking_date;

  CALL `sp_check_operating_hours`(NEW.`facility_id`, v_booking_date, NEW.`start_time`, NEW.`end_time`);
  CALL `sp_check_booking_people`(NEW.`user_id`, NEW.`checked_in_by`);
  CALL `sp_check_booking_series`(NEW.`series_id`, NEW.`facility_id`, NEW.`user_id`, v_booking_date);

  CALL `sp_lock_court_days`(NEW.`court_id`, NEW.`start_time`, NEW.`end_time`);

  SELECT COUNT(*) INTO v_invalid_court_count
  FROM `COURTS` c
  WHERE c.`court_id` = NEW.`court_id`
    AND (c.`status` <> 'Available' OR c.`deleted_at` IS NOT NULL);

  IF v_invalid_court_count > 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'COURT_UNAVAILABLE: Sân đang bảo trì hoặc ngưng hoạt động.';
  END IF;

  SELECT COALESCE(MAX(`requires_approval`), FALSE) INTO v_requires_approval
  FROM `COURTS` WHERE `court_id` = NEW.`court_id`;

  IF v_requires_approval THEN
    SET NEW.`approval_status` = 'Pending';
    IF NEW.`status` <> 'Pending' THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'APPROVAL_REQUIRED: Sân cần được duyệt trước khi xác nhận.';
    END IF;
  ELSE
    SET NEW.`approval_status` = 'Confirmed';
    IF NEW.`status` = 'Pending' THEN
      SET NEW.`status` = 'Confirmed';
    END IF;
  END IF;

  IF NEW.`status` IN ('Pending', 'Confirmed') AND NEW.`end_time` <= fn_now_vn() THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'BOOKING_IN_PAST: Không thể đặt sân cho khung giờ đã kết thúc.';
  END IF;

  IF NEW.`status` = 'Pending' THEN
    IF NEW.`hold_expires_at` IS NULL THEN
      SET NEW.`hold_expires_at` = DATE_ADD(fn_now_vn(), INTERVAL 10 MINUTE);
    ELSEIF NEW.`hold_expires_at` <= fn_now_vn()
           OR NEW.`hold_expires_at` > DATE_ADD(fn_now_vn(), INTERVAL 30 MINUTE) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'HOLD_INVALID: hold_expires_at phải nằm trong khoảng (bây giờ, bây giờ + 30 phút].';
    END IF;
  ELSE
    SET NEW.`hold_expires_at` = NULL;
  END IF;

  SELECT COUNT(*) INTO v_conflict_count
  FROM `BOOKINGS` b
  WHERE b.`court_id` = NEW.`court_id`
    AND b.`is_active_slot` = 1
    AND (b.`status` <> 'Pending' OR b.`hold_expires_at` > fn_now_vn())
    AND b.`start_time` < NEW.`end_time`
    AND b.`end_time` > NEW.`start_time`
    AND b.`start_time` > DATE_SUB(NEW.`start_time`, INTERVAL 12 HOUR)
  FOR SHARE;

  IF v_conflict_count > 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'OVERBOOKING_CONFLICT: Khung giờ đã có người đặt trên sân này.';
  END IF;
END$$

CREATE TRIGGER `trg_bookings_before_update_guard`
BEFORE UPDATE ON `BOOKINGS`
FOR EACH ROW
BEGIN
  DECLARE v_conflict_count INT DEFAULT 0;
  DECLARE v_invalid_court_count INT DEFAULT 0;
  DECLARE v_booking_date DATE;
  DECLARE v_paid DECIMAL(12, 2);
  DECLARE v_refunded DECIMAL(12, 2);
  DECLARE v_addons DECIMAL(12, 2);
  DECLARE v_requires_approval BOOLEAN DEFAULT FALSE;
  DECLARE v_manager_count INT DEFAULT 0;

  IF OLD.`status` IN ('Pending', 'Confirmed', 'Cancelled', 'Expired')
     AND NEW.`status` IN ('Pending', 'Confirmed', 'Deposit_Paid', 'Fully_Paid')
     AND (OLD.`status` IN ('Cancelled', 'Expired') OR NEW.`court_id` <> OLD.`court_id`
          OR NEW.`start_time` <> OLD.`start_time` OR NEW.`end_time` <> OLD.`end_time`
          OR NEW.`user_id` <> OLD.`user_id`) THEN
    SELECT COALESCE(MAX(`requires_approval`), FALSE) INTO v_requires_approval
    FROM `COURTS` WHERE `court_id` = NEW.`court_id`;
    SET NEW.`approval_status` = IF(v_requires_approval, 'Pending', 'Confirmed');
    IF v_requires_approval AND NEW.`status` = 'Confirmed' THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'APPROVAL_REQUIRED: Sân cần được duyệt trước khi xác nhận.';
    END IF;
  ELSEIF NEW.`approval_status` <> OLD.`approval_status` THEN
    SELECT COUNT(*) INTO v_manager_count
    FROM `FACILITIES` v JOIN `USERS` u ON u.`user_id` = v.`owner_id`
    WHERE v.`facility_id` = OLD.`facility_id` AND u.`user_id` = @app_user_id
      AND u.`role` = 'OWNER' AND u.`status` = 'Active' AND u.`deleted_at` IS NULL;

    IF v_manager_count = 0 OR OLD.`approval_status` <> 'Pending' OR OLD.`status` <> 'Pending'
       OR OLD.`hold_expires_at` <= fn_now_vn()
       OR NOT ((NEW.`approval_status` = 'Confirmed' AND NEW.`status` = 'Confirmed')
            OR (NEW.`approval_status` = 'Rejected' AND NEW.`status` = 'Cancelled')) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'APPROVAL_INVALID: Quản lý cụm sân chỉ được xử lý đơn đang chờ duyệt còn hạn.';
    END IF;
  END IF;

  IF NEW.`approval_status` <> 'Confirmed' AND NEW.`status` IN ('Confirmed', 'Deposit_Paid', 'Fully_Paid', 'Completed') THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'APPROVAL_REQUIRED: Đơn phải được xác nhận trước khi chuyển sang trạng thái này.';
  END IF;

  IF NEW.`facility_id` <> OLD.`facility_id` OR NEW.`booking_code` <> OLD.`booking_code` THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'IMMUTABLE_FIELD: Không được đổi facility_id hoặc booking_code của đơn đã tạo.';
  END IF;

  IF OLD.`status` = 'Completed' THEN
    IF NEW.`status` <> 'Completed' THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'INVALID_STATE_TRANSITION: Không thể thay đổi trạng thái của đơn đặt sân đã hoàn thành (Completed).';
    END IF;

    IF NEW.`court_id` <> OLD.`court_id`
       OR NEW.`start_time` <> OLD.`start_time`
       OR NEW.`end_time` <> OLD.`end_time`
       OR NEW.`user_id` <> OLD.`user_id`
       OR NEW.`court_rental_amount` <> OLD.`court_rental_amount`
       OR NEW.`discount_amount` <> OLD.`discount_amount`
       OR NEW.`addons_amount` <> OLD.`addons_amount`
       OR NEW.`deposit_required` <> OLD.`deposit_required` THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'COMPLETED_IMMUTABLE: Đơn đã hoàn thành không được sửa sân, giờ, khách hoặc các khoản tiền.';
    END IF;
  END IF;

  IF NEW.`status` <> OLD.`status` THEN
    IF NOT (
         (OLD.`status` = 'Pending'      AND NEW.`status` IN ('Confirmed', 'Deposit_Paid', 'Fully_Paid', 'Cancelled', 'Expired'))
      OR (OLD.`status` = 'Confirmed'    AND NEW.`status` IN ('Deposit_Paid', 'Fully_Paid', 'Completed', 'Cancelled'))
      OR (OLD.`status` = 'Deposit_Paid' AND NEW.`status` IN ('Fully_Paid', 'Completed', 'Cancelled'))
      OR (OLD.`status` = 'Fully_Paid'   AND NEW.`status` IN ('Completed', 'Cancelled'))
      OR (OLD.`status` IN ('Cancelled', 'Expired') AND NEW.`status` IN ('Pending', 'Confirmed'))
    ) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'INVALID_STATE_TRANSITION: Chuyển trạng thái không nằm trong ma trận cho phép.';
    END IF;

    IF NEW.`status` = 'Expired' AND OLD.`hold_expires_at` > fn_now_vn() THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'EXPIRE_TOO_EARLY: Đơn Pending chưa quá hold_expires_at nên chưa thể chuyển sang Expired.';
    END IF;
  END IF;

  IF NEW.`paid_amount` <> OLD.`paid_amount` OR NEW.`refunded_amount` <> OLD.`refunded_amount` THEN
    CALL `sp_calc_booking_payments`(NEW.`booking_id`, v_paid, v_refunded);
    IF NEW.`paid_amount` <> v_paid OR NEW.`refunded_amount` <> v_refunded THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'MONEY_GUARD: paid/refunded phải khớp tổng các giao dịch trong bảng payments.';
    END IF;
  END IF;

  IF NEW.`addons_amount` <> OLD.`addons_amount` THEN
    SELECT COALESCE(SUM(`line_total`), 0) INTO v_addons
    FROM `booking_addons`
    WHERE `booking_id` = NEW.`booking_id`
    FOR SHARE;
    IF NEW.`addons_amount` <> v_addons THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'MONEY_GUARD: addons_amount phải khớp tổng line_total trong booking_addons.';
    END IF;
  END IF;

  IF NEW.`status` <> OLD.`status` THEN
    IF NEW.`status` = 'Fully_Paid'
       AND (NEW.`paid_amount` - NEW.`refunded_amount`)
           < (NEW.`court_rental_amount` + NEW.`addons_amount` - NEW.`discount_amount`) THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'FUNDING_REQUIRED: Chưa thanh toán đủ tổng tiền để chuyển sang Fully_Paid.';
    END IF;

    IF NEW.`status` = 'Deposit_Paid'
       AND (NEW.`paid_amount` - NEW.`refunded_amount`) < NEW.`deposit_required` THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'FUNDING_REQUIRED: Chưa thanh toán đủ tiền cọc để chuyển sang Deposit_Paid.';
    END IF;

    IF NEW.`status` = 'Completed' THEN
      IF NEW.`start_time` > fn_now_vn() THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'COMPLETE_TOO_EARLY: Chưa đến giờ bắt đầu nên chưa thể chuyển sang Completed.';
      END IF;

      IF OLD.`status` <> 'Confirmed'
         AND (NEW.`paid_amount` - NEW.`refunded_amount`)
             < (NEW.`court_rental_amount` + NEW.`addons_amount` - NEW.`discount_amount`) THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'FUNDING_REQUIRED: Phải thanh toán đủ tổng tiền trước khi chuyển sang Completed.';
      END IF;
    END IF;
  END IF;

  IF NEW.`status` = 'Pending' THEN
    IF OLD.`status` <> 'Pending' THEN
      SET NEW.`hold_expires_at` = DATE_ADD(fn_now_vn(), INTERVAL 10 MINUTE);
    ELSEIF NOT (NEW.`hold_expires_at` <=> OLD.`hold_expires_at`) THEN
      IF NEW.`hold_expires_at` IS NULL OR NEW.`hold_expires_at` > OLD.`hold_expires_at` THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'HOLD_INVALID: Đơn Pending không được xóa hoặc gia hạn hold_expires_at (chỉ được rút ngắn).';
      END IF;
    END IF;
  ELSEIF NEW.`status` IN ('Confirmed', 'Deposit_Paid', 'Fully_Paid', 'Completed') THEN
    SET NEW.`hold_expires_at` = NULL;
  END IF;

  IF NEW.`start_time` <> OLD.`start_time` OR NEW.`booking_date` <> OLD.`booking_date` THEN
    CALL `sp_calc_booking_date`(NEW.`facility_id`, NEW.`start_time`, v_booking_date);
    SET NEW.`booking_date` = v_booking_date;
  END IF;

  IF NEW.`status` IN ('Pending', 'Confirmed', 'Deposit_Paid', 'Fully_Paid') AND (
       NEW.`court_id` <> OLD.`court_id`
    OR NEW.`start_time` <> OLD.`start_time`
    OR NEW.`end_time` <> OLD.`end_time`
    OR OLD.`status` IN ('Cancelled', 'Expired')
    OR (OLD.`approval_status` = 'Pending' AND NEW.`approval_status` = 'Confirmed')
  ) THEN
    CALL `sp_check_operating_hours`(NEW.`facility_id`, NEW.`booking_date`, NEW.`start_time`, NEW.`end_time`);
  END IF;

  IF NOT (NEW.`user_id` <=> OLD.`user_id` AND NEW.`checked_in_by` <=> OLD.`checked_in_by`) THEN
    CALL `sp_check_booking_people`(NEW.`user_id`, NEW.`checked_in_by`);
  END IF;

  IF NOT (NEW.`series_id` <=> OLD.`series_id`) OR NEW.`start_time` <> OLD.`start_time` THEN
    CALL `sp_check_booking_series`(NEW.`series_id`, NEW.`facility_id`, NEW.`user_id`, NEW.`booking_date`);
  END IF;

  IF NEW.`status` IN ('Pending', 'Confirmed', 'Deposit_Paid', 'Fully_Paid', 'Completed') AND (
       NEW.`court_id` <> OLD.`court_id`
    OR NEW.`start_time` <> OLD.`start_time`
    OR NEW.`end_time` <> OLD.`end_time`
    OR OLD.`status` IN ('Cancelled', 'Expired')
    OR (OLD.`approval_status` = 'Pending' AND NEW.`approval_status` = 'Confirmed')
    OR (OLD.`status` = 'Pending' AND NEW.`status` IN ('Confirmed', 'Deposit_Paid', 'Fully_Paid'))
  ) THEN
    IF NEW.`end_time` <= NEW.`start_time` THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'INVALID_TIME_RANGE: end_time phải lớn hơn start_time.';
    END IF;

    CALL `sp_lock_court_days`(NEW.`court_id`, NEW.`start_time`, NEW.`end_time`);

    IF NEW.`court_id` <> OLD.`court_id` OR OLD.`status` IN ('Cancelled', 'Expired')
       OR (OLD.`approval_status` = 'Pending' AND NEW.`approval_status` = 'Confirmed') THEN
      SELECT COUNT(*) INTO v_invalid_court_count
      FROM `COURTS` c
      WHERE c.`court_id` = NEW.`court_id`
        AND (c.`status` <> 'Available' OR c.`deleted_at` IS NOT NULL);

      IF v_invalid_court_count > 0 THEN
        SIGNAL SQLSTATE '45000'
          SET MESSAGE_TEXT = 'COURT_UNAVAILABLE: Sân đang bảo trì hoặc ngưng hoạt động.';
      END IF;
    END IF;

    SELECT COUNT(*) INTO v_conflict_count
    FROM `BOOKINGS` b
    WHERE b.`court_id` = NEW.`court_id`
      AND b.`booking_id` <> NEW.`booking_id`
      AND b.`is_active_slot` = 1
      AND (b.`status` <> 'Pending' OR b.`hold_expires_at` > fn_now_vn())
      AND b.`start_time` < NEW.`end_time`
      AND b.`end_time` > NEW.`start_time`
      AND b.`start_time` > DATE_SUB(NEW.`start_time`, INTERVAL 12 HOUR)
    FOR SHARE;

    IF v_conflict_count > 0 THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'LATE_WEBHOOK_OR_RESCHEDULE_CONFLICT: Khung giờ đã bị người khác đặt trong lúc đơn hết hạn giữ chỗ.';
    END IF;
  END IF;

  SET NEW.`version` = OLD.`version` + 1;
END$$

CREATE TRIGGER `trg_bookings_before_cancel_window`
BEFORE UPDATE ON `BOOKINGS`
FOR EACH ROW FOLLOWS `trg_bookings_before_update_guard`
BEGIN
  IF NEW.`status` = 'Cancelled' AND OLD.`status` <> 'Cancelled'
     AND EXISTS (
       SELECT 1 FROM `FACILITIES` f
       WHERE f.`facility_id` = OLD.`facility_id`
         AND fn_now_vn() > DATE_SUB(OLD.`start_time`, INTERVAL f.`cancel_before_minutes` MINUTE)
         AND NOT EXISTS (
           SELECT 1 FROM `USERS` u
           WHERE u.`user_id` = @app_user_id
             AND u.`status` = 'Active' AND u.`deleted_at` IS NULL
             AND (u.`role` IN ('ADMIN', 'Staff')
                  OR (u.`role` = 'OWNER' AND u.`user_id` = f.`owner_id`))
         )
     ) THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'CANCEL_WINDOW_CLOSED: Đã quá hạn hủy đơn do chủ sân quy định.';
  END IF;
END$$

CREATE TRIGGER `trg_addons_before_insert`
BEFORE INSERT ON `booking_addons`
FOR EACH ROW
BEGIN
  DECLARE v_booking_ok INT DEFAULT 0;
  DECLARE v_price DECIMAL(12, 2);

  SELECT COUNT(*) INTO v_booking_ok
  FROM `BOOKINGS`
  WHERE `booking_id` = NEW.`booking_id`
    AND `status` IN ('Pending', 'Confirmed', 'Deposit_Paid', 'Fully_Paid')
  FOR UPDATE;

  IF v_booking_ok = 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'ADDON_NOT_ALLOWED: Chỉ được thêm dịch vụ cho đơn Pending, Confirmed, Deposit_Paid hoặc Fully_Paid.';
  END IF;

  SELECT MAX(`unit_price`) INTO v_price
  FROM `services`
  WHERE `facility_id` = NEW.`facility_id` AND `service_id` = NEW.`service_id`
    AND `is_active` = 1 AND `deleted_at` IS NULL;

  IF v_price IS NULL OR NEW.`unit_price` <> v_price THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'ADDON_PRICE_MISMATCH: Dịch vụ không còn bán, hoặc unit_price khác đơn giá hiện hành.';
  END IF;
END$$

CREATE TRIGGER `trg_addons_before_update`
BEFORE UPDATE ON `booking_addons`
FOR EACH ROW
BEGIN
  DECLARE v_booking_ok INT DEFAULT 0;

  IF NEW.`booking_id` <> OLD.`booking_id`
     OR NEW.`facility_id` <> OLD.`facility_id`
     OR NEW.`service_id` <> OLD.`service_id`
     OR NEW.`unit_price` <> OLD.`unit_price` THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'ADDON_IMMUTABLE: Chỉ được sửa số lượng; muốn đổi dịch vụ hoặc giá hãy xóa và thêm dòng mới.';
  END IF;

  SELECT COUNT(*) INTO v_booking_ok
  FROM `BOOKINGS`
  WHERE `booking_id` = OLD.`booking_id`
    AND `status` IN ('Pending', 'Confirmed', 'Deposit_Paid', 'Fully_Paid')
  FOR UPDATE;

  IF v_booking_ok = 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'ADDON_NOT_ALLOWED: Chỉ được sửa dịch vụ của đơn Pending, Confirmed, Deposit_Paid hoặc Fully_Paid.';
  END IF;
END$$

CREATE TRIGGER `trg_addons_before_delete`
BEFORE DELETE ON `booking_addons`
FOR EACH ROW
BEGIN
  DECLARE v_booking_ok INT DEFAULT 0;

  SELECT COUNT(*) INTO v_booking_ok
  FROM `BOOKINGS`
  WHERE `booking_id` = OLD.`booking_id`
    AND `status` IN ('Pending', 'Confirmed', 'Deposit_Paid', 'Fully_Paid')
  FOR UPDATE;

  IF v_booking_ok = 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'ADDON_NOT_ALLOWED: Chỉ được xóa dịch vụ của đơn Pending, Confirmed, Deposit_Paid hoặc Fully_Paid.';
  END IF;
END$$

CREATE TRIGGER `trg_rental_hours_update`
BEFORE UPDATE ON `BOOKINGS`
FOR EACH ROW
BEGIN
  IF NEW.`court_id` <> OLD.`court_id` OR NEW.`start_time` <> OLD.`start_time` OR NEW.`end_time` <> OLD.`end_time`
     OR (OLD.`status` IN ('Cancelled', 'Expired') AND NEW.`status` IN ('Pending', 'Confirmed')) THEN
    IF fn_court_rent(NEW.`court_id`, NEW.`start_time`, NEW.`end_time`) IS NULL THEN
      SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'OUTSIDE_RENTAL_HOURS: Ngoài khung giờ sân cho thuê.';
    END IF;
  END IF;
END$$

DELIMITER ;

-- 5. Nâng cấp các đơn Pending đã được duyệt (approval_status='Confirmed') còn hiệu lực sang Confirmed
UPDATE `BOOKINGS`
SET `status` = 'Confirmed'
WHERE `status` = 'Pending'
  AND `approval_status` = 'Confirmed'
  AND `hold_expires_at` > fn_now_vn()
  AND `start_time` > fn_now_vn();
