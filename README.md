# Sportdi

Sportdi hỗ trợ quản lý và đặt sân thể thao tại Hà Nội. Web dành cho chủ sân và quản trị viên. Người chơi tìm sân, đặt sân và xem lịch trên App. Luồng Sportdi bỏ bước thanh toán online.

## Bàn giao Web Owner/Admin

Chủ sân quản lý cụm sân, sân con và khung giá, duyệt hoặc từ chối đơn từ App và tra cứu lịch đặt theo khách hàng. Quản trị viên kiểm duyệt tài khoản chủ sân và xem thống kê số sân, tài khoản và giá thuê.

### Chuẩn bị bản chạy thử trên Windows

Web trên `feature/web-owner` cần Core Booking để mục **Đơn đặt sân** và **Khách hàng** gọi được `GET /api/bookings/owner` theo quyền của chủ sân. Khi Core Booking còn ở [PR #12](https://github.com/leminhthai01042006-eng/Dat-San-The-Thao-Tai-Ha-Noi/pull/12), dùng một nhánh thử cục bộ từ bản sao sạch của repository. Trong PowerShell tại thư mục gốc dự án, chạy từng lệnh theo thứ tự:

```powershell
git fetch origin
git switch -c test/web-owner-core origin/feature/web-owner
git merge --no-edit origin/feature/core-booking
```

Giữ nhánh thử trên máy. Khi hai phần đã có trong nhánh tích hợp của nhóm, dùng nhánh tích hợp để chạy và kiểm thử.

1. Dùng Node.js 22 trở lên và MySQL 8.4. Với cơ sở dữ liệu demo mới, nhập `csdl.sql` từ bản đã tích hợp Core Booking. Với cơ sở dữ liệu demo đã có schema cũ, sao lưu rồi áp dụng `backend/migrations/003_booking_no_payment.sql` theo [hợp đồng Core Booking](https://github.com/leminhthai01042006-eng/Dat-San-The-Thao-Tai-Ha-Noi/blob/feature/core-booking/docs/api-contract.md). Dùng mục [Chạy backend trên Windows](#chạy-backend-trên-windows) và hợp đồng Core Booking để cấu hình kết nối và quyền MySQL.
2. Tạo `backend/.env` trên máy theo phần cấu hình backend. Từ thư mục gốc dự án, chạy:

   ```powershell
   Set-Location backend
   npm.cmd ci
   npm.cmd start
   ```

3. Mở [API kiểm tra kết nối](http://localhost:3000/api/health) và xác nhận `{"status":"ok","database":"connected"}`. Sau đó mở [Web Sportdi](http://localhost:3000/#quan-ly). Express phục vụ giao diện và API trên cùng cổng. Dùng tài khoản `OWNER` đang hoạt động hoặc `ADMIN` do nhóm cấp trong cơ sở dữ liệu demo.

### Kiểm thử bàn giao

- **Chủ sân.** Mở **Cụm sân**, **Đơn đặt sân** và **Khách hàng**. Kiểm tra đơn tự xác nhận, đơn chờ duyệt, thao tác duyệt hoặc từ chối và dữ liệu chỉ thuộc các cụm sân của tài khoản đang đăng nhập.
- **Quản trị viên.** Mở **Tổng quan** và **Tài khoản**. Kiểm tra số liệu, biểu đồ giá theo giờ và toàn thời gian, duyệt hoặc khóa/mở khóa tài khoản demo, rồi dùng **Về trang đăng nhập** để kiểm tra đăng xuất.
- **Đã kiểm thử.** Web đã chạy trên Edge với Express và MySQL demo. Đơn dùng để thử Web được tạo qua API đặt sân. Đã kiểm tra các luồng quản lý sân, lọc đơn theo quyền, duyệt/từ chối, quản lý tài khoản và các biểu đồ quản trị.
- **Còn chờ.** Tạo đơn từ App trên điện thoại, tải lại Web chủ sân rồi đối chiếu trạng thái trong lịch sử App sau khi chủ sân duyệt hoặc từ chối. Kiểm tra cả sân tự xác nhận và sân cần duyệt.

### Bật đăng ký chủ sân qua email

Thêm các biến sau vào `backend/.env` và khởi động lại Express. Điền địa chỉ gửi đã xác minh và API key của Resend.

```dotenv
SPORTDI_OWNER_EMAIL_FROM=Sportdi <dangky@TEN_MIEN_DA_XAC_MINH>
SPORTDI_RESEND_API_KEY=THAY_BANG_KHOA_GUI_EMAIL
```

Nếu nhóm chưa có tên miền gửi cho Resend, có thể dùng Gmail SMTP để chạy thử. Thêm các biến dưới đây và khởi động lại Express. Dùng email Gmail gửi thư và mật khẩu ứng dụng Google của tài khoản đó. Mật khẩu ứng dụng cần tài khoản bật xác minh hai bước.

```dotenv
SPORTDI_OWNER_EMAIL_PROVIDER=gmail
SPORTDI_OWNER_GMAIL_USER=GMAIL_GUI_THU
SPORTDI_OWNER_GMAIL_APP_PASSWORD=MAT_KHAU_UNG_DUNG_GOOGLE
```

Để quay lại Resend, đặt `SPORTDI_OWNER_EMAIL_PROVIDER=resend` hoặc bỏ dòng này. Email chứa mã xác thực. Người dùng nhập mã ngay trên trang Web đã mở.

Tài khoản MySQL của backend cần quyền `INSERT` trên hai cột `role` và `status` của `sports_court_booking.USERS`, ngoài các cột đăng ký đã cấp trong mục **Quyền MySQL**. Ví dụ áp dụng cho tài khoản cục bộ trong README:

```sql
GRANT INSERT (role, status) ON sports_court_booking.USERS TO 'courtpulse_app'@'localhost';
```

Trên trang đăng nhập, chọn **Chủ sân → Đăng ký tài khoản chủ sân**, nhập email rồi điền mã 8 chữ số, họ tên, số điện thoại và mật khẩu ngay trên trang. Sau khi hoàn tất, tài khoản xuất hiện trong **Tài khoản → Chủ sân chờ duyệt**. Chủ sân đăng nhập được sau khi Admin duyệt. Mã dùng một lần, hết hạn sau 15 phút hoặc sau 5 lần nhập sai. Người dùng có thể yêu cầu mã mới sau 60 giây. Các yêu cầu đang chờ được giữ trong bộ nhớ của tiến trình Express. Sau khi khởi động lại hoặc đổi tiến trình, yêu cầu mã mới.

Luồng này xác thực quyền truy cập email. Số điện thoại dùng làm thông tin liên hệ. API đăng ký người chơi của App tiếp tục dùng `/api/auth/register`.

Để quản trị viên nhận email khi có hồ sơ chủ sân mới, thêm vào `backend/.env`:

```dotenv
SPORTDI_OWNER_ADMIN_EMAIL=EMAIL_NHAN_THONG_BAO
SPORTDI_OWNER_ADMIN_URL=http://localhost:3000
```

Email thông báo chỉ gửi sau khi xác thực mã và lưu thành công tài khoản chờ duyệt. `SPORTDI_OWNER_ADMIN_URL` là địa chỉ khu quản lý mà quản trị viên truy cập được. Có thể bỏ biến URL để thư chỉ hướng dẫn đến mục **Tài khoản → Chủ sân chờ duyệt**. Nếu gửi thư lỗi, hồ sơ vẫn có trong danh sách này. Thông báo dùng cùng cấu hình Gmail hoặc Resend với mã xác thực.

Khi quản trị viên duyệt thành công, Sportdi gửi email cho chủ sân ở địa chỉ đăng ký để báo có thể đăng nhập. Có thể đặt `SPORTDI_OWNER_LOGIN_URL` thành địa chỉ Web nơi chủ sân thực sự đăng nhập được. Nếu chưa cấu hình URL, thư hướng dẫn chủ sân mở khu đăng nhập quản lý trên Web. Trạng thái đã duyệt vẫn được lưu nếu dịch vụ gửi email gặp lỗi.

## Ghi chép từ phiên bản CourtPulse

Các phần mô tả giao diện người chơi, thanh toán và đối soát bên dưới là tài liệu lịch sử của CourtPulse. Hướng dẫn Web Sportdi hiện tại nằm trong mục [Bàn giao Web Owner/Admin](#bàn-giao-web-owneradmin).

## Hạng mục giao diện cho báo cáo (phiên bản React trước đây)

- **Trang chủ.** Ảnh sân minh họa riêng và số liệu từ danh bạ hiện có. Bộ lọc khu vực, môn, ngày giờ và giá tối đa nằm ở trang tìm sân trống. Số liệu xuất hiện khi cuộn nhờ [Count Up của React Bits](https://reactbits.dev/text-animations/count-up), kèm [giấy phép](frontend/REACT-BITS-LICENSE.md).
- **Người chơi.** Đăng ký, đăng nhập, xem khung giờ đã có lịch, giữ chỗ và xem hoặc hủy lượt đặt theo điều kiện của backend. Lịch hiển thị riêng tình trạng giữ chỗ và xác nhận của chủ sân.
- **Chủ sân.** Thêm và sửa cụm sân, thêm và sửa sân con, đổi trạng thái sân, duyệt hoặc từ chối lượt đặt. Quản trị viên xem tài khoản, duyệt chủ sân và khóa hoặc mở khóa tài khoản.
- **Thống kê.** Các thẻ số và biểu đồ thanh hiển thị số lượng theo trạng thái. Lịch của người chơi và danh sách chờ duyệt tối đa 50 bản ghi. Danh sách quản trị tối đa 100 tài khoản. Trang doanh thu tổng hợp theo kỳ đã chọn.
- **API bổ sung.** `GET /api/facilities/mine` đọc cụm sân thuộc chủ sân đang đăng nhập. `GET /api/facilities/sports` đọc các môn đang hoạt động từ bảng danh mục `sports` có sẵn. `GET /api/bookings/me` trả thêm `court_id` và `hold_expires_at` để đếm số sân và hiển thị đúng thời hạn giữ chỗ.
- **Mô hình dữ liệu.** Giữ nguyên bốn bảng lõi `USERS`, `FACILITIES`, `COURTS`, `BOOKINGS` và các quan hệ 1–N. Đối soát chuyển khoản dùng bảng `payments` và các trigger hiện có.
- **Tham khảo thiết kế.** Bố cục trang chủ dùng ảnh nổi bật, chữ lớn và tương phản mạnh theo hướng của [OpenAI Codex](https://openai.com/vi-VN/codex/) và [NVIDIA](https://www.nvidia.com/en-us/). Trình tự chọn sân, đặt lịch và duyệt đơn tham khảo [hướng dẫn ALOBO](https://wiki.alobo.vn/article/huong-dan-dat-lich-online-va-duyet-don/).

### Bản giao diện nhiều trang

| Trang | Đường dẫn |
| --- | --- |
| Trang chủ và phần giới thiệu | `/`, `/gioi-thieu` |
| Chọn môn, danh bạ theo môn và chi tiết địa điểm | `/tim-san`, `/tim-san/:mon`, `/san/:diaDiem` |
| Tìm giờ trống và đặt qua CourtPulse | `/san-trong`, `/san-trong/:mon`, `/dat-san/:facilityId/:courtId` |
| Trang hoàn tất và lịch của người chơi | `/hoan-tat/:bookingId`, `/lich-cua-toi` |
| Quản lý và tổng quan doanh thu | `/quan-ly`, `/tong-quan` |

- Danh bạ có 36 mục tham khảo cho bóng bàn, cầu lông, bóng chuyền và pickleball. Dữ liệu danh bạ lưu trong frontend, có nguồn theo địa điểm, giá tham khảo khi tìm được và liên kết chỉ đường Google Maps. Ảnh dùng để minh họa từng môn. Địa điểm nhận đặt qua CourtPulse được quản lý riêng bằng dữ liệu sân thật trong MySQL.
- Luồng đặt sân gồm chọn giờ, kiểm tra đơn, thanh toán và hoàn tất. Khách có thể chọn chuyển khoản tại cụm sân đã thiết lập tài khoản nhận. Đơn được ghi nhận đã thanh toán sau khi chủ sân đối chiếu sao kê.
- `GET /api/bookings/:bookingId/receipt` đọc chi tiết đơn của người chơi đang đăng nhập. `GET /api/bookings/revenue?days=7|30|90` đọc tổng hợp từ `payments` và `BOOKINGS`. Chủ sân chỉ xem số liệu cụm sân mình sở hữu. Quản trị viên xem toàn hệ thống. Kỳ thu và hoàn dựa trên ngày giao dịch, số lượt đặt dựa trên ngày chơi.
- Các trang bổ sung dùng các bảng và quan hệ hiện có. Khi muốn chủ sân tạo sân con cho đủ bốn môn, tài khoản quản trị MySQL có thể bổ sung các mã còn thiếu vào bảng danh mục `sports`.

  ```sql
  INSERT IGNORE INTO sports_court_booking.sports (sport_code, name)
  VALUES ('TABLE_TENNIS', 'Bóng bàn'), ('BADMINTON', 'Cầu lông'),
         ('VOLLEYBALL', 'Bóng chuyền'), ('PICKLEBALL', 'Pickleball');
  ```

### Trạng thái sân theo khung giờ

- Sau khi tìm khung giờ, trang hiển thị số sân còn trống, số sân đã có lịch và tổng lượt giữ chỗ hoặc đã đặt. Sân được tính theo giờ mở cửa và các bộ lọc đang chọn. Mỗi sân có lịch được đếm một lần, kể cả khi một khung giờ dài giao với nhiều lượt đặt trên sân đó.
- Số liệu tự tải lại khoảng 10 giây một lần và khi quay lại cửa sổ. Đơn đã hủy hoặc hết hạn giữ chỗ được loại ngay khi truy vấn. Danh bạ tham khảo chỉ có số chỗ cho sân thực sự nhận lịch qua CourtPulse.
- `GET /api/facilities/search?include_status=1` trả cả sân đã có lịch, kèm `booking_count`. Gọi API không có tham số này vẫn trả danh sách sân trống.

### Lịch và thanh toán trên bốn trang danh bạ

- Cả 36 thẻ của bốn môn dùng chung khung giờ đang chọn. Địa điểm đã liên kết hiển thị số sân trống, số sân có lịch, số lượt đặt và trạng thái hỗ trợ chuyển khoản. Trang chi tiết liệt kê sân con còn trống để vào bước đặt sân của CourtPulse. Danh bạ giữ nguyên khung giờ khi đổi môn hoặc mở chi tiết.
- Địa điểm dùng hệ thống bên ngoài dẫn tới kênh đặt sân công khai hoặc trang liên hệ của sân. CourtPulse chỉ hiển thị số chỗ hiện tại khi có lịch được đăng ký trực tiếp trên hệ thống. Các đường dẫn bổ sung được đối chiếu với [ALOBO](https://www.alobo.vn/san-pickleball-o-ha-noi-dang-de-trai-nghiem/), [LOOL](https://lool.vn/san/cau-long-ha-noi/) và [MPA Pickleball](https://mpapickleball.com/lien-he).
- Sau khi xác minh chủ sân đã đăng ký đúng cụm sân và môn trong MySQL, người vận hành khai báo liên kết trong `backend/.env`. Khóa là phần cuối đường dẫn `/san/...`. Giá trị là `FACILITIES.facility_id` tương ứng. Khởi động lại backend sau khi cấu hình.

  ```dotenv
  COURTPULSE_DIRECTORY_LINKS='{"pickleball-vu-duc-than":"ID_CUM_SAN_DA_XAC_MINH","cau-long-kim-giang":"ID_CUM_SAN_DA_XAC_MINH"}'
  ```

  API đọc dùng `GET /api/facilities/search?directory=1&sport_type=...` với cùng tham số thời gian. Chuyển khoản tiếp tục dùng tài khoản thụ hưởng của chủ sân và bước đối soát hiện có. Các liên kết nằm trong cấu hình và dùng các bảng hiện có.

### Bật nhận chuyển khoản

1. Xác minh tài khoản nhận tiền với chủ sân, rồi đặt cấu hình trong `backend/.env`. Khóa ngoài cùng là `USERS.user_id` của chủ sân. Điền các giá trị thực thay cho mẫu và khởi động lại backend.

   ```dotenv
   COURTPULSE_BANK_ACCOUNTS='{"ID_CHU_SAN":{"bank":"TEN_NGAN_HANG","accountNumber":"SO_TAI_KHOAN","accountName":"TEN_CHU_TAI_KHOAN"}}'
   ```

2. Tài khoản quản trị MySQL cấp quyền ghi sổ thanh toán cho tài khoản ứng dụng. Backend chỉ hiện chuyển khoản khi có cấu hình hợp lệ và có quyền ghi.

   ```sql
   GRANT INSERT (booking_id, processed_by, payment_type, payment_method, amount,
                 transaction_ref, payment_status)
   ON sports_court_booking.payments
   TO 'courtpulse_app'@'localhost';
   ```

3. Người chơi chọn chuyển khoản và giữ chỗ. Khi đơn được duyệt và còn hiệu lực, chi tiết đơn hiện tên ngân hàng, tài khoản nhận, số tiền còn phải trả, nội dung `CP<mã số đơn>` và hạn đối soát. Người chơi chuyển tiền trên ứng dụng ngân hàng.
4. Chủ sân vào **Quản lý → Đối soát chuyển khoản**. Đối chiếu tài khoản nhận, nội dung, số tiền và mã giao dịch trên sao kê trước khi xác nhận. Backend ghi một dòng vào `payments` và chuyển đơn sang `Fully_Paid` trong cùng giao dịch MySQL. Nếu đơn đã hết hiệu lực, chủ sân cần xử lý khoản đã nhận với người chuyển.

API hỗ trợ gồm `GET /api/bookings/transfer-options/:facilityId`, `GET /api/bookings/transfers-to-reconcile` và `POST /api/bookings/:bookingId/confirm-transfer`. Đây là luồng đối soát thủ công. Doanh thu sử dụng số tiền đã ghi nhận.

### Kiểm thử giao diện

- Lint và build Vite chạy thành công. Kiểm tra trên Edge ở các chiều rộng 1440, 390 và 320 px.
- Đã kiểm tra bốn trang theo môn, lọc địa điểm, liên kết Google Maps, hiệu ứng số khi cuộn, tìm giờ trống, đăng nhập và các bước đặt sân.
- MySQL cục bộ phục vụ tra cứu lịch, đọc lại chi tiết đơn và báo cáo doanh thu cho chủ sân, quản trị viên. Đã kiểm tra người chơi bị từ chối khi gọi báo cáo hoặc đọc đơn của người khác. Lệnh gửi đơn được mô phỏng phản hồi khi kiểm thử giao diện để giữ dữ liệu demo hiện có.
- Kiểm thử đầu cuối bằng Edge và MySQL tạm xác nhận đặt thêm một lượt làm tăng số đếm, hủy và hết hạn giải phóng sân, người không có quyền bị từ chối khi đối soát, số tiền sai bị từ chối, cùng mã giao dịch chỉ ghi một lần và số tiền đã nhận lên báo cáo doanh thu. Các giao dịch kiểm thử dùng tài khoản giả lập trong cơ sở dữ liệu tạm.
- Với danh bạ, đã kiểm tra dữ liệu liên kết cho cả bốn môn trên MySQL tạm, giữ khung giờ tới trang đặt sân, hiển thị hướng dẫn chuyển khoản khi đủ điều kiện và tự cập nhật số chỗ sau khi hủy đơn. Địa điểm ngoài hệ thống mở đúng kênh bên ngoài và không có số chỗ do CourtPulse tự tính.

## Chạy backend trên Windows

1. Chuẩn bị Node.js và MySQL 8.4.
2. Đăng nhập MySQL và nhập file `csdl.sql` vào cơ sở dữ liệu mới.
   File này tạo cơ sở dữ liệu `sports_court_booking`.
3. Tạo tài khoản MySQL cho ứng dụng và cấp quyền theo mục Quyền MySQL bên dưới.
4. Tạo file `.env` trong thư mục `backend` với các biến sau.

   ```dotenv
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=courtpulse_app
   DB_PASSWORD=THAY_BANG_MAT_KHAU_MYSQL_CUA_UNG_DUNG
   DB_NAME=sports_court_booking
   SESSION_SECRET=THAY_BANG_KHOA_KY_PHIEN_RIENG
   ```

   Thay các giá trị mẫu bằng thông tin trên máy của bạn. Giữ file `.env` cục bộ.

5. Từ thư mục gốc của repo, chạy lần lượt trong PowerShell.

   ```powershell
   Set-Location backend
   npm.cmd ci
   npm.cmd start
   ```

   `npm.cmd ci` cài đúng các phiên bản thư viện đã khóa trong `package-lock.json`.
   `npm.cmd start` nạp `.env` và khởi động Express trên cổng `3000`.

6. Mở `http://localhost:3000/api/health`. Backend kết nối MySQL thành công khi
   API trả `{"status":"ok","database":"connected"}`.

   ### Quyền MySQL

Sau khi nhập `csdl.sql`, đăng nhập MySQL bằng tài khoản quản trị để tạo
tài khoản ứng dụng. Thay `MAT_KHAU_RIENG_CUA_BACKEND` bằng mật khẩu riêng
và dùng cùng mật khẩu đó cho `DB_PASSWORD` trong file `.env`.

```sql
CREATE USER 'courtpulse_app'@'localhost'
IDENTIFIED BY 'MAT_KHAU_RIENG_CUA_BACKEND';

GRANT SELECT ON sports_court_booking.*
TO 'courtpulse_app'@'localhost';

GRANT INSERT (full_name, email, phone, password_hash),
      UPDATE (status)
ON sports_court_booking.USERS
TO 'courtpulse_app'@'localhost';

GRANT INSERT (venue_code, facility_name, address, district, city, hotline, owner_id,
              image_url, cancel_before_minutes),
      UPDATE (facility_name, address, district, city, hotline,
              open_time, close_time, is_overnight, image_url, cancel_before_minutes)
ON sports_court_booking.FACILITIES
TO 'courtpulse_app'@'localhost';

GRANT INSERT (facility_id, sport_type, court_code, court_name,
              price_per_hour, requires_approval, image_url),
      UPDATE (court_name, price_per_hour, requires_approval, status, image_url)
ON sports_court_booking.COURTS
TO 'courtpulse_app'@'localhost';

GRANT INSERT (booking_code, facility_id, court_id, user_id,
              start_time, end_time, court_rental_amount),
      UPDATE (status, approval_status, cancel_reason)
ON sports_court_booking.BOOKINGS
TO 'courtpulse_app'@'localhost';

GRANT EXECUTE ON PROCEDURE sports_court_booking.sp_bao_gia_thue_san
TO 'courtpulse_app'@'localhost';

GRANT INSERT (court_id, rule_name, days_of_week_mask, start_time, end_time, price_per_hour, is_active),
      UPDATE (rule_name, days_of_week_mask, start_time, end_time, price_per_hour, is_active)
ON sports_court_booking.pricing_rules TO 'courtpulse_app'@'localhost';

GRANT EXECUTE ON FUNCTION sports_court_booking.fn_court_rent TO 'courtpulse_app'@'localhost';

GRANT EXECUTE ON PROCEDURE sports_court_booking.sp_lock_court_days
TO 'courtpulse_app'@'localhost';

GRANT EXECUTE ON FUNCTION sports_court_booking.fn_now_vn
TO 'courtpulse_app'@'localhost';

GRANT INSERT (user_id, rating, comment), UPDATE (rating, comment)
ON sports_court_booking.site_reviews TO 'courtpulse_app'@'localhost';
```

Quyền ghi được giới hạn theo các cột mà API sử dụng. Backend gọi
`sp_lock_court_days` khi chủ sân xác nhận đơn và gọi `fn_now_vn`
khi cập nhật các đơn quá hạn giữ chỗ.

### Nâng cấp database hiện có

Với database `sports_court_booking` đã cài từ `csdl.sql`, dùng tài khoản quản trị MySQL để chạy migration dưới đây từ thư mục gốc của repo.

```sql
SOURCE backend/migrations/001_cancellation_and_court_images.sql;
```

Nếu tài khoản backend đã được cấp quyền theo cột, cấp thêm quyền ghi cho các cột mới.
Thay `'courtpulse_app'@'localhost'` bằng tài khoản ứng dụng thực tế nếu dùng tên khác.

```sql
GRANT INSERT (image_url, cancel_before_minutes), UPDATE (image_url, cancel_before_minutes)
ON sports_court_booking.FACILITIES TO 'courtpulse_app'@'localhost';

GRANT INSERT (image_url), UPDATE (image_url)
ON sports_court_booking.COURTS TO 'courtpulse_app'@'localhost';
```

### Đánh giá CourtPulse

Với database đã cài, chạy migration dưới đây bằng tài khoản quản trị MySQL từ thư mục gốc của repo, cấp quyền ghi cho backend rồi khởi động lại backend.

```sql
SOURCE backend/migrations/002_site_reviews.sql;
GRANT INSERT (user_id, rating, comment), UPDATE (rating, comment)
ON sports_court_booking.site_reviews TO 'courtpulse_app'@'localhost';
```

`GET /api/reviews` trả về các đánh giá gần đây. `POST /api/reviews` yêu cầu đăng nhập, nhận từ 1 đến 5 sao và một nhận xét tối đa 500 ký tự. Gửi lại sẽ cập nhật đánh giá của tài khoản.

### Hạn hủy và ảnh sân

- Chủ sân gửi `cancel_before_minutes` qua API tạo hoặc sửa cụm sân. Giá trị mặc định là 120 phút, khoảng cho phép từ 0 đến 10080. Giá trị 0 cho phép người chơi hủy đến trước giờ bắt đầu nếu đơn còn đủ điều kiện hủy. MySQL áp dụng cấu hình hiện tại của cụm sân khi hủy đơn. Chủ của cụm sân đó, quản trị viên và nhân viên được miễn hạn này khi xử lý đơn theo quyền hiện có.
- `POST /api/bookings/:bookingId/cancel` trả HTTP 409 với mã `CANCEL_WINDOW_CLOSED` nếu khách hủy sau hạn.
- API tạo và sửa cụm sân hoặc sân con nhận `image_url` là URL HTTP(S) tối đa 500 ký tự. Khi sửa, bỏ qua trường này để giữ ảnh hiện tại hoặc gửi `null` để xóa URL. API danh sách cụm sân, danh sách sân và tìm sân trả URL đã lưu.

Đã kiểm thử trên MySQL 8.4 tạm. Schema cài mới thành công, migration chạy được trên schema cũ và chạy lại được. Kiểm thử API xác nhận khách hủy trước hạn thành công, hủy trễ nhận HTTP 409 và đơn vẫn chờ xử lý. Chủ sân vẫn từ chối được đơn chờ duyệt. Cấu hình 0 phút cho phép khách hủy trước giờ bắt đầu. API lưu, đọc, giữ và xóa URL ảnh, từ chối URL sai loại và từ chối người chơi sửa cấu hình cụm sân.

## API chính

| Chức năng                                                       | API                                                                                                                                                      |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Đăng ký, đăng nhập, đăng xuất                                   | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`                                                                               |
| Xem tài khoản đang đăng nhập                                    | `GET /api/auth/me`                                                                                                                                       |
| Xem cụm sân, sân con và lịch theo ngày                          | `GET /api/facilities`, `GET /api/facilities/:facilityId/courts`, `GET /api/facilities/:facilityId/courts/:courtId/availability?date=YYYY-MM-DD`          |
| Tìm sân trống theo khung giờ, phường, môn và giá tối đa | `GET /api/facilities/search` |
| Người chơi đặt, xem và hủy đơn                                  | `POST /api/bookings`, `GET /api/bookings/me`, `POST /api/bookings/:bookingId/cancel`                                                                     |
| Chủ sân tạo và sửa cụm sân                                      | `POST /api/facilities`, `PUT /api/facilities/:facilityId`                                                                                                |
| Chủ sân thêm sân, sửa thông tin và đổi trạng thái sân           | `POST /api/facilities/:facilityId/courts`, `PUT /api/facilities/:facilityId/courts/:courtId`, `PATCH /api/facilities/:facilityId/courts/:courtId/status` |
| Chủ sân xem và xử lý đơn chờ duyệt                              | `GET /api/bookings/pending-approval`, `POST /api/bookings/:bookingId/decision`                                                                           |
| Quản trị viên xem, khóa hoặc mở khóa tài khoản và duyệt chủ sân | `GET /api/admin/users`, `PATCH /api/admin/users/:userId/status`, `PATCH /api/admin/owners/:userId/approve`                                               |

API cần đăng nhập sử dụng cookie phiên do API đăng nhập trả về.
Trong bản demo, tài khoản quản trị và tài khoản chủ sân chờ duyệt được tạo bằng SQL.
Tài khoản chủ sân chờ duyệt có trạng thái `Inactive`.

### Tìm sân trống

`GET /api/facilities/search` nhận các tham số sau.

| Tham số | Ý nghĩa |
| --- | --- |
| `start_time`, `end_time` | Bắt buộc. Nhập giờ Việt Nam theo dạng `YYYY-MM-DD HH:mm`. Giờ bắt đầu phải ở tương lai và thời lượng phải từ 30 phút đến 12 giờ. |
| `district` | Tùy chọn. Tên phường được lưu trong `FACILITIES.district`. |
| `sport_type` | Tùy chọn. Mã môn thể thao, ví dụ `BADMINTON`. |
| `max_price` | Tùy chọn. Giá thuê tối đa mỗi giờ, tính bằng đồng và bao gồm sân có giá đúng mức tối đa. |

Backend chỉ trả sân đang nhận đặt, mở cửa trong toàn bộ khung giờ yêu cầu và
không có lượt đặt còn hiệu lực giao với khung giờ đó. Hai lượt đặt có giờ kết
thúc của lượt trước bằng giờ bắt đầu của lượt sau được phép nằm liền kề.
Nếu không có sân phù hợp, API trả `[]`. API tạo đơn kiểm tra lại lịch khi ghi.

Tính năng đọc từ `FACILITIES`, `COURTS` và `BOOKINGS` qua các quan hệ hiện có.

## Kết quả kiểm thử backend

- **Luồng đầy đủ.** Quản trị viên duyệt chủ sân. Chủ sân đăng nhập, tạo cụm sân
  và sân con. Người chơi xem lịch và đặt sân. Sau khi chủ sân xác nhận,
  lịch sử của người chơi hiển thị `approval_status = Confirmed`.
- **Đặt đồng thời.** Hai người chơi đặt cùng sân, cùng khung giờ. Một yêu cầu
  trả `201`, yêu cầu còn lại trả `409`. Truy vấn MySQL xác nhận chỉ có một đơn
  được tạo cho ca thử.
- **Phân quyền.** Chủ sân bị từ chối khi sửa sân của chủ khác. Người chơi bị
  từ chối khi hủy đơn của người khác hoặc gọi API quản trị.
- **Hết hạn giữ chỗ.** Backend tự chuyển đơn `Pending` đã quá hạn sang `Expired`.
- **Bảo trì sân.** Sân ở trạng thái `Maintenance` từ chối yêu cầu đặt mới.
- **Tìm sân trống.** Khi lọc sân cầu lông ở `Phuong Mau`, sân giá 150.000 đồng/giờ
  xuất hiện ở mức tối đa 150.000 đồng/giờ và bị loại khi giảm mức tối đa xuống
  120.000 đồng/giờ. Lượt giữ chỗ 18:30–19:30 loại sân số `4` khỏi khung
  18:00–19:00, còn khung 18:00–18:30 vẫn trả về sân đó. Sau khi hủy đơn thử,
  truy vấn khung 18:00–19:00 trả về sân số `4` trở lại.

## Cập nhật giá theo khung giờ

Cài mới bằng csdl.sql. Với DB đã chạy bản trước, chạy từ dòng `-- ===== PHAN BO SUNG GIA THEO GIO =====` tới cuối, sau đó cấp lại quyền EXECUTE trên sp_bao_gia_thue_san, fn_court_rent và quyền ghi pricing_rules như mục quyền backend. Khởi động lại backend và tải lại trang.

Chủ sân đăng nhập, bấm tên tài khoản → Quản lý bảng giá → Thêm sân. Chọn cụm sân, môn, nhập tên và xác nhận ít nhất một khung kèm giá. Bốn khung điền sẵn chỉ là mẫu có thể sửa hoặc bỏ. Đối với sân đã có, chọn sân rồi thêm hoặc sửa khung áp dụng. Đơn cũ giữ nguyên giá đã lưu. Sân chưa khai lịch, khoảng trống giữa hai khung hoặc thời gian ngoài giờ mở cửa được xếp vào “Ngoài khung giờ sân cho thuê”. Một lượt phải nằm trọn trong các khung cho thuê, kể cả khi đi qua nửa đêm.
