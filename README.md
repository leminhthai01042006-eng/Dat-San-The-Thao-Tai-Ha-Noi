# Sportdi

> Bản tích hợp đang chờ nghiệm thu: xem [báo cáo review và cách chạy Web + App](docs/integration-review.md). Luồng đặt sân MVP không thanh toán.

Sportdi hỗ trợ quản lý và đặt sân thể thao tại Hà Nội. Web dành cho chủ sân và quản trị viên. Người chơi tìm sân, đặt sân và xem lịch trên App. Luồng Sportdi bỏ bước thanh toán online.

- [Cài và mở Web trên máy Windows mới](#bắt-đầu-từ-máy-windows-mới)
- [Tạo tài khoản quản trị và chủ sân demo](#7-tạo-tài-khoản-trên-cơ-sở-dữ-liệu-demo-riêng)
- [Cấu hình xác thực và thông báo qua email](#bật-đăng-ký-chủ-sân-qua-email)
- [Tài liệu Word hướng dẫn sử dụng có hình](docs/Huong-dan-su-dung-Sportdi.docx)
- [Tạo và lọc cụm sân theo phường Hà Nội](#tạo-và-lọc-cụm-sân-theo-phường-hà-nội)

## Bàn giao Web Owner/Admin

Chủ sân quản lý cụm sân, sân con và khung giá, duyệt hoặc từ chối đơn từ App và tra cứu lịch đặt theo khách hàng. Quản trị viên kiểm duyệt tài khoản chủ sân và xem thống kê số sân, tài khoản và giá thuê.

### Bắt đầu từ máy Windows mới

Làm lần lượt các bước dưới đây để mở Web trên chính máy bạn. Sau khi mở được trang chủ, bạn có thể tạo tài khoản demo ở bước 7. [Tài liệu Word hướng dẫn từng thao tác](docs/Huong-dan-su-dung-Sportdi.docx).

#### 1. Cài các công cụ

- Cài [Git for Windows](https://git-scm.com/download/win) để tải mã nguồn.
- Cài [Node.js](https://nodejs.org/en/download) phiên bản 22 trở lên kèm npm để chạy Web.
- Cài [MySQL Community Server 8.4](https://dev.mysql.com/downloads/mysql/8.4.html). Trong MySQL Configurator, giữ cổng `3306` nếu còn trống, đặt mật khẩu cho tài khoản `root` và cho MySQL chạy dưới dạng dịch vụ Windows. Ghi lại cổng và mật khẩu đã chọn.
- Có thể dùng Edge hoặc Chrome. Toàn bộ lệnh bên dưới chạy trong **PowerShell**, trừ các đoạn ghi rõ là lệnh MySQL. Mở một cửa sổ PowerShell mới sau khi cài.

```powershell
git --version
node --version
npm.cmd --version
Get-Service -Name '*mysql*'
```

Ba lệnh đầu phải in ra số phiên bản. Dịch vụ MySQL thường hiện là `MySQL84` với trạng thái `Running`. Nếu dịch vụ đang dừng, mở **Services** từ menu Start, tìm đúng tên rồi chọn **Start**.

#### 2. Tải đúng bản mã nguồn

Mở PowerShell tại thư mục bạn muốn lưu dự án, ví dụ **Documents**, rồi chạy:

```powershell
git clone https://github.com/leminhthai01042006-eng/Dat-San-The-Thao-Tai-Ha-Noi.git
Set-Location Dat-San-The-Thao-Tai-Ha-Noi
git fetch origin
```

Nếu bản Web và Core Booking đã được tích hợp vào `main`, chạy `git switch main` rồi `git pull --ff-only origin main`. Nếu hai phần còn ở nhánh riêng, dùng bản tích hợp cục bộ sau:

```powershell
git switch -c test/web-owner-core origin/feature/web-owner
git merge --no-edit origin/feature/core-booking
```

Lệnh tạo nhánh chỉ cần chạy một lần. Lần sau dùng `git switch test/web-owner-core`. Nếu Git yêu cầu khai báo tên và email trước khi merge, chạy `git config user.name "Tên của bạn"`, `git config user.email "Email GitHub của bạn"` rồi chạy lại lệnh merge. Nếu có xung đột, dừng để kiểm tra đúng nhánh và phiên bản với nhóm. **Đơn đặt sân**, **Khách hàng** và phần dự báo ở **Quản lý dòng tiền** phụ thuộc API danh sách đơn từ [Core Booking](https://github.com/leminhthai01042006-eng/Dat-San-The-Thao-Tai-Ha-Noi/pull/12).

#### 3. Tạo cơ sở dữ liệu demo

Đứng tại thư mục gốc của dự án, nơi có `csdl.sql`. Các lệnh sau dùng đường dẫn MySQL 8.4 mặc định. Sửa đường dẫn hoặc cổng nếu bạn đã chọn vị trí khác.

```powershell
$mysql = 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe'
Test-Path $mysql
& $mysql --host=127.0.0.1 --port=3306 --user=root --password --default-character-set=utf8mb4
```

Nếu `Test-Path` trả về `False`, tìm `mysql.exe` trong thư mục cài MySQL rồi cập nhật biến `$mysql`. Khi được hỏi mật khẩu, nhập mật khẩu `root` đã đặt. Mật khẩu sẽ không hiện khi gõ. Khi thấy dấu nhắc `mysql>`, chạy:

```sql
SHOW DATABASES LIKE 'sports_court_booking';
```

Với MySQL demo mới, nếu kết quả là `Empty set`, tiếp tục chạy các lệnh dưới đây. Nếu đã có cơ sở dữ liệu cùng tên, giữ dữ liệu và mở mục [Nâng cấp database hiện có](#nâng-cấp-database-hiện-có). Dùng [migration 003 của Core Booking](https://github.com/leminhthai01042006-eng/Dat-San-The-Thao-Tai-Ha-Noi/blob/feature/core-booking/docs/api-contract.md) nếu bản trước đó chưa có thay đổi trạng thái đặt sân.

```sql
SOURCE csdl.sql;
USE sports_court_booking;
SHOW TABLES;

INSERT IGNORE INTO sports (sport_code, name) VALUES
  ('BADMINTON', 'Cầu lông'),
  ('TABLE_TENNIS', 'Bóng bàn'),
  ('PICKLEBALL', 'Pickleball'),
  ('TENNIS', 'Tennis');

SELECT sport_code, name FROM sports;
```

Kết quả phải có bảng `USERS`, `FACILITIES`, `COURTS`, `BOOKINGS` và bốn môn thể thao. Chỉ dùng `csdl.sql` cho bản này. Nếu lệnh `SOURCE` báo không mở được tệp, thoát bằng `exit`, dùng `Get-Location` kiểm tra đang ở thư mục gốc dự án rồi mở lại MySQL.

#### 4. Tạo tài khoản kết nối và cấu hình Web

Trong cửa sổ `mysql>`, chạy khối SQL ở mục [Quyền MySQL](#quyền-mysql). Chọn một mật khẩu riêng cho `courtpulse_app` và thay giá trị mẫu trước khi chạy. Xong thì gõ `exit` để quay lại PowerShell. Đây là tài khoản Web kết nối cơ sở dữ liệu. Chủ sân và quản trị viên dùng tài khoản riêng để đăng nhập trên trình duyệt.

Từ thư mục gốc, chạy `notepad backend\.env`. Nếu Notepad hỏi có tạo tệp mới không, chọn **Yes**, dán nội dung sau rồi lưu với tên chính xác là `.env` trong thư mục `backend`. Trong File Explorer bật **View → Show → File name extensions** để kiểm tra tệp có bị thêm đuôi `.txt` hay không.

```dotenv
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=courtpulse_app
DB_PASSWORD="MAT_KHAU_RIENG_CUA_BACKEND"
DB_NAME=sports_court_booking
SESSION_SECRET=THAY_BANG_CHUOI_NGAU_NHIEN
```

`DB_PASSWORD` phải khớp với mật khẩu cấp cho `courtpulse_app`. Tạo chuỗi ngẫu nhiên cho `SESSION_SECRET` bằng lệnh sau rồi chép kết quả vào tệp.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Giữ tệp `.env` trên máy. Xác thực email là phần tùy chọn để mở trang chủ. Cấu hình phần đó theo mục [Bật đăng ký chủ sân qua email](#bật-đăng-ký-chủ-sân-qua-email).

#### 5. Cài thư viện rồi chạy Web

Từ thư mục gốc trong PowerShell, chạy:

```powershell
Set-Location backend
npm.cmd ci
npm.cmd start
```

Chờ `npm.cmd ci` chạy xong trước khi chạy lệnh thứ hai. Khi thấy `Backend đang chạy tại http://localhost:3000`, giữ cửa sổ PowerShell này mở. Máy chủ Node.js phục vụ cả trang Web và API. Mỗi lần muốn dừng, nhấn **Ctrl+C**. Lần sau mở PowerShell trong thư mục `backend` và chạy `npm.cmd start`.

#### 6. Mở trong trình duyệt

1. Mở [trang kiểm tra kết nối](http://localhost:3000/api/health). Kết quả thành công là `{"status":"ok","database":"connected"}`.
2. Mở [trang chủ Sportdi](http://localhost:3000/). Trang chủ mở được ngay cả khi cơ sở dữ liệu demo chưa có tài khoản Web.
3. Để vào khu quản lý, bấm **Đăng nhập quản lý** hoặc mở [trang đăng nhập](http://localhost:3000/#quan-ly).

Nếu đổi `PORT`, dùng cổng mới trong các địa chỉ trên. `localhost` chỉ đến máy đang mở trình duyệt. Khi chạy trên máy khác, cần địa chỉ mà máy đó truy cập được.

#### 7. Tạo tài khoản trên cơ sở dữ liệu demo riêng

Nếu nhóm đã cấp tài khoản, dùng email và mật khẩu tương ứng rồi chọn đúng vai trò. Với cơ sở dữ liệu demo mới, các lệnh dưới đây giúp tạo tài khoản mà không cần gửi email. Chạy trong PowerShell ở thư mục `backend`, sau khi đã chạy `npm.cmd ci`.

```powershell
function New-SportdiDemoPasswordHash([string] $role) {
    $secret = Read-Host "Nhap mat khau demo cho $role" -AsSecureString
    $plain = [System.Net.NetworkCredential]::new('', $secret).Password
    if ($plain -notmatch '^[!-~]{8,72}$') {
        throw 'Dung 8 den 72 ky tu ASCII, khong co khoang trang.'
    }
    $plain | node -e "const f=require('node:fs'); const b=require('bcrypt'); console.log(b.hashSync(f.readFileSync(0,'utf8').replace(/\r?\n$/,''),12))"
    if ($LASTEXITCODE -ne 0) { throw 'Khong tao duoc ma bam mat khau.' }
}
$adminHash = New-SportdiDemoPasswordHash 'Admin'
$ownerHash = New-SportdiDemoPasswordHash 'Chu san'
```

Trong cửa sổ PowerShell đó, chạy khối sau. Lệnh mở MySQL và đề nghị nhập mật khẩu `root`. Nếu MySQL của bạn dùng cổng khác, sửa `3306`. Chạy khối này một lần trên cơ sở dữ liệu demo mới.

```powershell
$mysql = 'C:\Program Files\MySQL\MySQL Server 8.4\bin\mysql.exe'
$sql = @"
INSERT INTO USERS (full_name,email,phone,password_hash,role,status) VALUES
('Quan tri vien Demo','admin@example.test','0900000001','$adminHash','ADMIN','Active'),
('Chu san Demo','owner@example.test','0900000002','$ownerHash','OWNER','Active');
"@
& $mysql --host=127.0.0.1 --port=3306 --user=root --password --database=sports_court_booking --execute=$sql
Remove-Variable adminHash, ownerHash, sql
```

- **Chủ sân** dùng `owner@example.test`, mật khẩu vừa nhập, chọn **Chủ sân**. Mở **Cụm sân → Thêm cụm sân**, lưu cụm rồi thêm sân và khung giờ.
- **Quản trị viên** dùng `admin@example.test`, mật khẩu vừa nhập, chọn **Quản trị viên**. Mở **Tổng quan** hoặc **Tài khoản**.
- **Thử đăng ký qua email**. Bật cấu hình gửi thư, dùng email thật có thể mở hộp thư, đăng ký và nhập mã. Sau đó dùng tài khoản quản trị để duyệt rồi đăng nhập lại bằng tài khoản chủ sân vừa tạo.
- **Thử danh sách đơn**. Tạo một đơn cho sân demo từ App hoặc bằng API đã mô tả trong [hợp đồng Core Booking](https://github.com/leminhthai01042006-eng/Dat-San-The-Thao-Tai-Ha-Noi/blob/feature/core-booking/docs/api-contract.md). Đăng nhập chủ sân và mở **Đơn đặt sân** để làm mới, lọc và xử lý. Danh sách trống là bình thường khi chưa có người đặt.

#### Xử lý lỗi thường gặp

| Hiện tượng | Việc cần làm |
| --- | --- |
| PowerShell không nhận `git`, `node` hoặc `npm.cmd` | Kiểm tra đã cài công cụ rồi đóng và mở lại PowerShell. |
| `npm.cmd ci` báo tìm không thấy `package.json` | Chạy `Get-Location` và vào thư mục `backend`. |
| Node báo thiếu `.env` | Kiểm tra tệp nằm trong `backend` và có tên đúng là `.env`. |
| Trình duyệt báo không thể kết nối | Kiểm tra cửa sổ đang chạy `npm.cmd start` và địa chỉ trong log. |
| Node báo `EADDRINUSE` | Cổng đang bận. Thử `PORT=3001` trong `.env`, khởi động lại rồi mở `http://localhost:3001/`. |
| Trang kiểm tra báo `database: unavailable` | Kiểm tra dịch vụ MySQL, cổng, tên cơ sở dữ liệu và mật khẩu trong `.env`. Xem mã lỗi trong cửa sổ chạy Node. |
| MySQL báo `Access denied` | Kiểm tra đúng tài khoản, máy chủ và quyền ở mục Quyền MySQL. |
| Trang có giao diện nhưng mục Đơn đặt sân báo thiếu API | Kiểm tra đã chạy đúng nhánh có cả Web và Core Booking. |
| Không thấy môn khi thêm sân | Kiểm tra bốn dòng trong bảng `sports` và cột `is_active`. |
| Đăng nhập bị từ chối | Chọn đúng vai trò, kiểm tra mật khẩu và nhờ Admin xác nhận tài khoản chủ sân đã ở trạng thái hoạt động. |
| Không nhận mã xác thực | Kiểm tra thư rác, cấu hình gửi, địa chỉ người gửi và lỗi trong PowerShell. Khởi động lại Web sau khi sửa `.env` rồi yêu cầu mã mới. |

### Tạo và lọc cụm sân theo phường Hà Nội

1. Đăng nhập vai trò **Chủ sân**. Mở **Cụm sân → Thêm cụm sân**. Khi **Tỉnh / thành phố** là Hà Nội, gõ tên trong ô **Phường / khu vực** và chọn từ danh sách gợi ý 51 phường. Điền địa chỉ và các thông tin còn lại rồi lưu.
2. Bấm **Thêm sân**. Trong **Lọc cụm sân theo phường Hà Nội**, chọn phường cần tìm. Ô **Cụm sân** chỉ hiển thị những cụm đang hoạt động thuộc tài khoản của bạn ở phường đã chọn.
3. Nếu thấy **Không có cụm sân**, chọn phường khác hoặc quay lại **Thêm cụm sân** để tạo cụm trước. Dùng **Tất cả khu vực** để xem lại mọi cụm đang hoạt động của bạn, gồm cả cụm lưu tên khu vực cũ hoặc nằm ngoài Hà Nội.
4. Chọn cụm trong danh sách, nhập thông tin sân và khung giờ rồi bấm **Lưu sân và lịch cho thuê**.

Danh sách tên phường bám theo [Nghị quyết 1656/NQ-UBTVQH15](https://xaydungchinhsach.chinhphu.vn/toan-van-nghi-quyet-so-1656-nq-ubtvqh15-sap-xep-cac-dvhc-cap-xa-cua-thanh-pho-ha-noi-nam-2025-119250616192433872.htm). Khi sửa cụm sân cũ, có thể chọn lại tên phường hiện hành để tìm bằng bộ lọc mới.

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

Khối SQL ở mục **Quyền MySQL** đã cấp quyền ghi `role` và `status` cho máy mới. Nếu tài khoản backend đã được tạo theo hướng dẫn cũ, bổ sung hai quyền này trước khi thử đăng ký chủ sân.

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

Cài đặt, cấu hình `.env` và khởi động Express theo mục [Bắt đầu từ máy Windows mới](#bắt-đầu-từ-máy-windows-mới). Dùng các câu lệnh dưới đây ở bước cấp quyền, hoặc dùng mục nâng cấp nếu cơ sở dữ liệu đã có từ trước.

### Quyền MySQL

Sau khi nhập `csdl.sql`, đăng nhập MySQL bằng tài khoản quản trị để tạo
tài khoản ứng dụng. Thay `MAT_KHAU_RIENG_CUA_BACKEND` bằng mật khẩu riêng
và dùng cùng mật khẩu đó cho `DB_PASSWORD` trong file `.env`.

```sql
CREATE USER 'courtpulse_app'@'localhost'
IDENTIFIED BY 'MAT_KHAU_RIENG_CUA_BACKEND';

GRANT SELECT ON sports_court_booking.*
TO 'courtpulse_app'@'localhost';

GRANT INSERT (full_name, email, phone, password_hash, role, status),
      UPDATE (status)
ON sports_court_booking.USERS
TO 'courtpulse_app'@'localhost';

GRANT INSERT (venue_code, facility_name, address, district, city, hotline, owner_id,
              image_url, cancel_before_minutes, latitude, longitude),
      UPDATE (facility_name, address, district, city, hotline,
              open_time, close_time, is_overnight, image_url, cancel_before_minutes, latitude, longitude)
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

#### Ghim vị trí cụm sân

Nếu bảng `FACILITIES` chưa có `latitude` và `longitude`, sao lưu cơ sở dữ liệu rồi vào MySQL bằng tài khoản quản trị từ thư mục gốc của repo. Chạy một lần:

```sql
SOURCE backend/migrations/004_facility_coordinates.sql;
GRANT INSERT (latitude, longitude), UPDATE (latitude, longitude)
ON sports_court_booking.FACILITIES TO 'courtpulse_app'@'localhost';
```

Với bản cài mới từ `csdl.sql`, hai cột đã có sẵn. Cấp quyền theo mục Quyền MySQL và bỏ qua lệnh `SOURCE` ở trên.

Trên Web, chủ sân mở **Thêm cụm sân** hoặc **Sửa cụm sân**, nhập địa chỉ, mở Google Maps và sao chép cặp tọa độ từ vị trí đã chọn. Dán cặp tọa độ và bấm **Xem ghim trên Google Maps** để kiểm tra trước khi lưu. Để bỏ ghim, xóa nội dung ô tọa độ rồi lưu. Trên App có bản cập nhật màn chi tiết cụm sân, nút **Xem địa chỉ** mở ghim đã lưu. Cụm sân chưa có ghim vẫn hiển thị địa chỉ chữ. [Hợp đồng API tọa độ cụm sân](docs/facility-location-api.md).

#### Các migration trước đây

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
