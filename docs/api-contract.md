# Sportdi — API Contract Nghiệp vụ Đặt sân (Core Booking v2.0)

Phụ trách: **Vũ Gia Huy** (`feature/core-booking`)  
Áp dụng cho: Backend Express (`backend/src/`), MySQL 8.4 (`csdl.sql`, `backend/migrations/003_booking_no_payment.sql`), Web Owner (`feature/web-owner`), App Booking (`feature/app-booking`), App History (`feature/app-history`).

Base URL ví dụ: `http://<IP_MAY>:3000/api` (không lặp `/api` hai lần).

---

## 1. Mô hình trạng thái đặt sân (MVP không thanh toán)

Hệ thống bỏ thanh toán online, cọc, đối soát chuyển khoản và hoàn tiền khỏi luồng chính. Giá thuê vẫn được server tính và trả về dưới dạng **giá thuê dự kiến** (`total_amount`, `court_rental_amount`). Không dùng hoặc giả lập `Fully_Paid`.

### 1.1. Bảng ánh xạ trạng thái

| Tình huống nghiệp vụ | `status` | `approval_status` | `hold_expires_at` | `is_active_slot` | Nhãn tiếng Việt gợi ý |
|---|---|---|---|---|---|
| Đặt **sân thường** (`requires_approval = 0`) | `Confirmed` | `Confirmed` | `null` | `1` | Đã xác nhận |
| Đặt **sân cần duyệt** (`requires_approval = 1`) | `Pending` | `Pending` | `NOW_VN + 10 phút` | `1` (khi còn hạn) | Chờ chủ sân duyệt |
| Chủ sân **duyệt** đơn chờ (`decision: "Confirmed"`) | `Confirmed` | `Confirmed` | `null` | `1` | Đã xác nhận |
| Chủ sân **từ chối** đơn chờ (`decision: "Rejected"`) | `Cancelled` | `Rejected` | giữ nguyên | `0` | Chủ sân từ chối |
| Đơn `Pending` quá hạn `hold_expires_at` | `Expired` | `Pending` | giữ nguyên | `0` | Hết hạn giữ chỗ |
| Người chơi **hủy** đơn `Pending` hoặc `Confirmed` | `Cancelled` | giữ nguyên | giữ nguyên | `0` | Đã hủy |
| Đơn hoàn thành sau giờ bắt đầu (nếu dùng) | `Completed` | `Confirmed` | `null` | `1` | Hoàn thành |

### 1.2. Ràng buộc cốt lõi trong MySQL & Backend

- **Đơn `Confirmed` không bao giờ tự hết hạn:** `hold_expires_at = NULL`, `chk_bookings_hold_cleared` bắt buộc `NULL`, job `expirePendingBookings()` chỉ quét `status = 'Pending' AND hold_expires_at <= fn_now_vn()`, và trigger chặn chuyển `Confirmed -> Expired`.
- **Chống trùng giờ nửa mở `[start_time, end_time)`:** hai khoảng trùng khi `newStart < oldEnd AND newEnd > oldStart`. Hai khoảng liền kề (ví dụ `18:00–19:00` và `19:00–20:00`) được phép đặt đồng thời.
- **Khóa đồng thời trong DB:** mọi giao dịch tạo đơn, duyệt/từ chối và hủy đều chạy `READ COMMITTED`, khóa `court_day_locks` qua `sp_lock_court_days`, kiểm tra xung đột `FOR SHARE` / `FOR UPDATE`, và tự retry tối đa 3 lần khi gặp deadlock (`1213`) hoặc lock wait timeout (`1205`).
- **Giải phóng slot ngay lập tức:** khi đơn chuyển sang `Cancelled` hoặc `Expired` (hoặc `Pending` quá `hold_expires_at`), `is_active_slot = 0` nên khung giờ trống trở lại ngay cho `availability`, `search` và `POST /bookings`.
- **Kiểm toán (`booking_audit_logs`):** mọi thao tác tạo, duyệt, từ chối, hủy, hết hạn đều ghi nhật ký kiểm toán cùng `@app_user_id`.

---

## 2. Quy ước thời gian, giá và mã lỗi chung

- **Múi giờ:** `Asia/Ho_Chi_Minh` (`UTC+7`).
- **Input thời gian (`quote`, `create`, `search`):** chuỗi `YYYY-MM-DD HH:mm`, giờ bắt đầu phải ở tương lai, thời lượng từ `30` đến `720` phút. Không dùng `toISOString().slice(...)` cho giờ địa phương.
- **Output thời gian:** chuỗi `YYYY-MM-DD HH:mm:ss` (giờ VN) hoặc `null`.
- **Giá tiền:** MySQL `DECIMAL(12,2)` có thể trả về dạng chuỗi (ví dụ `"150000.00"`). Client parse sang số khi hiển thị và gửi lại `expected_rent` (number hoặc numeric string tối đa 2 chữ số thập phân) từ kết quả `POST /bookings/quote`. Server luôn tính lại giá cuối cùng.
- **Định dạng lỗi chuẩn:** `{ "error": "Thông báo tiếng Việt", "code"?: "MA_LOI" }`.

| HTTP Status | Ý nghĩa |
|---|---|
| `400` | Dữ liệu đầu vào không hợp lệ (sai định dạng ngày/giờ, ID, tham số lọc) |
| `401` | Chưa đăng nhập hoặc phiên hết hạn |
| `403` | Sai vai trò hoặc cố thao tác tài nguyên thuộc chủ sân khác |
| `404` | Không tìm thấy sân/đơn hợp lệ thuộc quyền người gọi |
| `409` | Trùng lịch, giá vừa đổi, quá hạn hủy (`CANCEL_WINDOW_CLOSED`), đơn không còn chờ duyệt, hoặc sân đang bảo trì |
| `422` | Ngoài khung giờ sân cho thuê / ngoài giờ mở cửa cụm sân |
| `500` | Lỗi máy chủ |

---

## 3. Danh sách Endpoint

### 3.1. Tra cứu lịch trống theo ngày của một sân

`GET /api/facilities/:facilityId/courts/:courtId/availability?date=YYYY-MM-DD`

- **Auth:** Công khai.
- **Response `200`:**
```json
{
  "court_id": 1,
  "status": "Available",
  "requires_approval": 0,
  "price_per_hour": "100000.00",
  "open_time": "05:00:00",
  "close_time": "23:30:00",
  "is_overnight": 0,
  "image_url": null,
  "cancel_before_minutes": 120,
  "date": "2026-12-15",
  "occupied": [
    {
      "start_time": "2026-12-15 18:00:00",
      "end_time": "2026-12-15 19:00:00"
    }
  ]
}
```
- `occupied` chỉ gồm các khoảng đang chiếm slot (`Confirmed` và `Pending` chưa hết hạn giữ chỗ). Đơn `Cancelled`, `Expired` và `Pending` quá hạn không nằm trong `occupied`.

---

### 3.2. Báo giá thuê sân dự kiến

`POST /api/bookings/quote`

- **Auth:** Công khai.
- **Body:**
```json
{
  "court_id": 1,
  "start_time": "2026-12-15 18:00",
  "end_time": "2026-12-15 19:00"
}
```
- **Response `200`:** `{ "amount": "150000.00" }`
- **Lỗi:** `400` sai đầu vào, `422` ngoài khung giờ sân cho thuê.

---

### 3.3. Tạo đơn đặt sân

`POST /api/bookings`

- **Auth:** Bắt buộc (`role === "USER"`). `OWNER`/`ADMIN` gọi nhận `403`.
- **Body:**
```json
{
  "court_id": 1,
  "start_time": "2026-12-15 18:00",
  "end_time": "2026-12-15 19:00",
  "expected_rent": 150000
}
```
  (`expected_rent` tùy chọn nhưng App/Web nên gửi đúng giá từ `/bookings/quote` để phát hiện giá đổi).
- **Response `201` (sân thường `requires_approval = 0`):**
```json
{
  "booking_id": 101,
  "booking_code": "a1b2c3d4e5f6...",
  "facility_id": 1,
  "court_id": 1,
  "status": "Confirmed",
  "approval_status": "Confirmed",
  "court_rental_amount": "150000.00",
  "total_amount": "150000.00",
  "start_time": "2026-12-15 18:00:00",
  "end_time": "2026-12-15 19:00:00",
  "hold_expires_at": null
}
```
- **Response `201` (sân cần duyệt `requires_approval = 1`):**
  `status: "Pending"`, `approval_status: "Pending"`, `hold_expires_at: "YYYY-MM-DD HH:mm:ss"` (10 phút sau thời điểm tạo).
- **Lỗi:** `400`, `401`, `403`, `404` (sân không tồn tại/đang bảo trì), `409` (trùng lịch hoặc giá thay đổi), `422` (ngoài giờ cho thuê).
- **Lưu ý client:** Không tự retry `POST /bookings` khi timeout; hãy gọi `GET /bookings/me` để kiểm tra đơn đã được tạo hay chưa.

---

### 3.4. Lịch đặt sân của người chơi hiện tại

`GET /api/bookings/me`

- **Auth:** Bắt buộc. Chỉ trả đơn của `request.user.user_id` (tối đa 50 đơn mới nhất).
- **Response `200`:** Mảng các đối tượng:
```json
[
  {
    "booking_id": 101,
    "booking_code": "a1b2c3d4e5f6...",
    "facility_id": 1,
    "court_id": 1,
    "court_name": "Sân 1",
    "sport_type": "BADMINTON",
    "court_image_url": null,
    "facility_name": "Cụm sân Cầu Giấy",
    "address": "123 Xuân Thủy",
    "district": "Cầu Giấy",
    "facility_image_url": null,
    "cancel_before_minutes": 120,
    "court_rental_amount": "150000.00",
    "total_amount": "150000.00",
    "start_time": "2026-12-15 18:00:00",
    "end_time": "2026-12-15 19:00:00",
    "hold_expires_at": null,
    "cancel_deadline": "2026-12-15 16:00:00",
    "can_cancel": 1,
    "status": "Confirmed",
    "approval_status": "Confirmed",
    "cancel_reason": null,
    "created_at": "2026-12-10 16:45:00"
  }
]
```

---

### 3.5. Chi tiết một đơn đặt sân của người chơi

`GET /api/bookings/:bookingId/receipt`

- **Auth:** Bắt buộc. Chỉ chủ sở hữu đơn (`b.user_id = request.user.user_id`) được đọc; đơn của người khác trả `404`.
- **Response `200`:**
```json
{
  "booking_id": 101,
  "booking_code": "a1b2c3d4e5f6...",
  "facility_id": 1,
  "court_id": 1,
  "status": "Confirmed",
  "approval_status": "Confirmed",
  "court_rental_amount": "150000.00",
  "total_amount": "150000.00",
  "paid_amount": "0.00",
  "remaining_amount": "150000.00",
  "cancel_reason": null,
  "court_name": "Sân 1",
  "sport_type": "BADMINTON",
  "requires_approval": 0,
  "court_image_url": null,
  "facility_name": "Cụm sân Cầu Giấy",
  "address": "123 Xuân Thủy",
  "district": "Cầu Giấy",
  "hotline": "0912345678",
  "facility_image_url": null,
  "cancel_before_minutes": 120,
  "start_time": "2026-12-15 18:00:00",
  "end_time": "2026-12-15 19:00:00",
  "hold_expires_at": null,
  "cancel_deadline": "2026-12-15 16:00:00",
  "can_cancel": 1,
  "created_at": "2026-12-10 16:45:00",
  "transfer": null
}
```
- **Ghi chú MVP:** Các trường tài chính cũ (`paid_amount`, `remaining_amount`, `transfer`) luôn bỏ qua trên giao diện MVP; `transfer` luôn là `null`. Giá thuê hiển thị từ `total_amount` dưới dạng "Giá thuê dự kiến".

---

### 3.6. Người chơi hủy đơn

`POST /api/bookings/:bookingId/cancel`

- **Auth:** Bắt buộc. Chỉ hủy được đơn của chính mình (`b.user_id = request.user.user_id`).
- **Body:** `{}` hoặc `{ "cancel_reason": "Bận việc đột xuất" }` (tùy chọn, 1–255 ký tự).
- **Điều kiện hợp lệ:**
  - Đơn ở trạng thái `Confirmed` hoặc `Pending` còn hạn `hold_expires_at > fn_now_vn()`.
  - Trước giờ bắt đầu (`start_time > fn_now_vn()`).
  - Trong hạn hủy của cụm sân (`fn_now_vn() <= start_time - cancel_before_minutes`).
- **Response `200`:**
```json
{
  "message": "Đã hủy đơn đặt sân.",
  "booking_id": 101,
  "status": "Cancelled"
}
```
- **Lỗi:**
  - `400`: `bookingId` hoặc `cancel_reason` không hợp lệ.
  - `404`: Không tìm thấy đơn thuộc người chơi hoặc đơn đã hủy/hết hạn/quá giờ chơi.
  - `409`: `{ "code": "CANCEL_WINDOW_CLOSED", "error": "Đã quá hạn hủy đơn do chủ sân quy định." }`.

---

### 3.7. Danh sách toàn bộ đơn của Chủ sân (API mới cho Web Owner)

`GET /api/bookings/owner`

- **Auth:** Bắt buộc (`role === "OWNER"`). Không nhận `owner_id` từ client; backend luôn lọc theo `f.owner_id = request.user.user_id`.
- **Query tùy chọn:**
  - `status`: `Pending | Confirmed | Cancelled | Expired | Completed`
  - `approval_status`: `Pending | Confirmed | Rejected`
  - `facility_id`: số nguyên dương (vẫn kiểm tra thuộc `owner_id` hiện tại)
  - `date`: `YYYY-MM-DD` (lọc theo `booking_date`)
  - `limit`: `1..100` (mặc định `50`)
- **Response `200`:** Mảng đơn thuộc các cụm sân của chủ sân (gồm cả đơn tự xác nhận `Confirmed`, chờ duyệt `Pending`, đã hủy/từ chối `Cancelled`, hết hạn `Expired`):
```json
[
  {
    "booking_id": 101,
    "booking_code": "a1b2c3d4e5f6...",
    "facility_id": 1,
    "facility_name": "Cụm sân Cầu Giấy",
    "court_id": 1,
    "court_name": "Sân 1",
    "sport_type": "BADMINTON",
    "requires_approval": 0,
    "customer_name": "Nguyễn Văn A",
    "customer_phone": "0912345678",
    "booking_date": "2026-12-15",
    "start_time": "2026-12-15 18:00:00",
    "end_time": "2026-12-15 19:00:00",
    "hold_expires_at": null,
    "court_rental_amount": "150000.00",
    "total_amount": "150000.00",
    "status": "Confirmed",
    "approval_status": "Confirmed",
    "cancel_reason": null,
    "created_at": "2026-12-10 16:45:00"
  }
]
```

---

### 3.8. Danh sách đơn chờ duyệt của Chủ sân

`GET /api/bookings/pending-approval`

- **Auth:** Bắt buộc (`role === "OWNER"`). Chỉ trả đơn `status = 'Pending' AND approval_status = 'Pending' AND hold_expires_at > fn_now_vn()` của cụm sân thuộc chủ sân đang đăng nhập.
- **Response `200`:** Mảng gồm `booking_id`, `booking_code`, `facility_id`, `facility_name`, `court_id`, `court_name`, `sport_type`, `customer_name`, `customer_phone`, `total_amount`, `start_time`, `end_time`, `hold_expires_at`, `status`, `approval_status`, `created_at`.

---

### 3.9. Chủ sân duyệt hoặc từ chối đơn chờ

`POST /api/bookings/:bookingId/decision`

- **Auth:** Bắt buộc (`role === "OWNER"`).
- **Body:** `{ "decision": "Confirmed" }` hoặc `{ "decision": "Rejected" }`.
- **Response `200` (khi duyệt):**
```json
{
  "booking_id": 102,
  "status": "Confirmed",
  "approval_status": "Confirmed",
  "hold_expires_at": null
}
```
- **Response `200` (khi từ chối):**
```json
{
  "booking_id": 102,
  "status": "Cancelled",
  "approval_status": "Rejected",
  "hold_expires_at": null
}
```
- **Lỗi:**
  - `400`: `bookingId` hoặc `decision` không hợp lệ.
  - `403`: Người gọi không phải `OWNER`, hoặc đơn thuộc cụm sân của chủ sân khác.
  - `404`: Không tìm thấy `bookingId`.
  - `409`: Đơn đã hết hạn giữ chỗ, đã xử lý trước đó, hoặc xung đột khung giờ.

---

## 4. Cài đặt & Nâng cấp CSDL

- **Cài mới (khuyến nghị trên DB demo sạch):** chạy toàn bộ `csdl.sql` bằng MySQL 8.4.
- **Nâng cấp DB đã cài từ `csdl.sql` cũ (không DROP DB):**
  1. Sao lưu DB bằng `mysqldump`.
  2. Chạy `SOURCE backend/migrations/003_booking_no_payment.sql;` (an toàn khi chạy lại nhiều lần).
  3. **Quyền MySQL (`courtpulse_app`):** không thay đổi danh sách cột ghi nên bộ `GRANT` trong `README.md` vẫn hoạt động đầy đủ.

## 5. Lưu ý tích hợp cho các thành viên khác

- **Thái (`feature/web-owner`):**
  - Dùng `GET /api/bookings/owner` để hiển thị toàn bộ đơn của chủ sân (cả đơn tự xác nhận `Confirmed` và đơn chờ duyệt `Pending`), lọc được theo `status`, `approval_status`, `facility_id`, `date`.
  - Dùng `GET /api/bookings/pending-approval` và `POST /api/bookings/:bookingId/decision` để duyệt/từ chối.
  - Cập nhật nhãn trạng thái trên Web có thêm `Confirmed: "Đã xác nhận"` và cho phép người chơi hủy cả đơn `Confirmed` lẫn `Pending` còn hạn (không gọi các endpoint thanh toán/đối soát trong MVP).
- **Phúc (`feature/app-booking`):**
  - Đọc `requires_approval` từ `GET /api/facilities/:facilityId/courts` hoặc `/availability` để báo rõ cho khách sân xác nhận ngay hay chờ chủ sân duyệt.
  - Sau `POST /api/bookings` nhận `201`, hiển thị kết quả theo `status` (`Confirmed` hoặc `Pending`) và `hold_expires_at` (nếu `Pending`), điều hướng tới `/booking/result?bookingId=...` rồi `/history/[bookingId]`.
- **Huy (`feature/app-history`):**
  - Danh sách dùng `GET /api/bookings/me`, chi tiết dùng `GET /api/bookings/:bookingId/receipt`, hủy dùng `POST /api/bookings/:bookingId/cancel`, reload khi màn hình focus hoặc pull-to-refresh.
