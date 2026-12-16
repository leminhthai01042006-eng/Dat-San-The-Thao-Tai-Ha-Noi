# Sportdi — Bàn giao bản tích hợp để nghiệm thu (13/12/2026)

**Trạng thái: đã tích hợp mã nguồn, chưa nghiệm thu chạy toàn hệ thống.** Base main: `cfda032609667c898b2119ebe2e9f36f441c3f1a`.

## Kiểm kê và xử lý

| Thành viên | Branch | SHA bàn giao | Kết quả review bước đầu |
|---|---|---|---|
| Thái | feature/web-owner | e521ac8 | Đã nằm trong main cùng web-hanoi-wards và web-hanoi-wards-docs; giữ nguyên. Có giao diện quản lý và đăng ký chủ sân qua email; email cần cấu hình dịch vụ. |
| Phương | feature/app-shell | 6765146 | Có khung Expo, API client, điều hướng và placeholder. |
| Phương | feature/app-auth | 5181f03 | Có auth, profile, kiểm tra session cookie, route bảo vệ; chưa test trên thiết bị. |
| Nhật | feature/app-search | 4b1f168 | Có home/search/detail dùng API thật; chưa test với DB thật. |
| Phúc | feature/PHP-app-booking | e629c40 | Có chọn ngày/giờ, quote, tạo đơn, kết quả và xử lý lỗi; cùng Expo với Nhật. |
| Huy | feature/core-booking | 4ac2f38 | Có History/Detail/hủy, migration 003 và contract. Commit cuối đưa 4 file core về bản trước sửa; đã phục hồi từ dbddd33. |

- Giải quyết conflict add/add ở History.tsx và Detail.tsx: lấy bản chức năng Huy thay placeholder Phương.
- Khôi phục `csdl.sql`, `backend/src/modules/bookings/bookings.repository.js`, `backend/src/modules/bookings/bookings.routes.js`, `backend/src/modules/courts/courts.routes.js` từ commit `dbddd33`; không đụng code đăng ký chủ sân của Thái.
- Giữ toàn bộ commit gốc; tất cả 6 branch bàn giao và 2 branch địa giới là tổ tiên của nhánh tích hợp. Không push main.
- README cũ chứa cả lịch sử tính năng thanh toán; chỉ dùng luồng không thanh toán theo `docs/api-contract.md` ở bản này. Không tuyên bố doanh thu dự kiến là tiền đã nhận.

## Bằng chứng kiểm tra

- 21 file JavaScript trong backend/src và giao dien/assets/js: `node --check` đạt.
- 6 file TypeScript logic thuần (auth/validation, search/model, booking/time và types, history/format và types): biên dịch strict bằng tsc 5.8.3 trong môi trường review đạt. Không phải typecheck toàn App với TypeScript đã khóa trong project.
- 12 smoke checks: đạt, gồm ngày UTC+7, thời lượng, đảo giờ, quá khứ, giao nhau, liền kề, query bộ lọc, ngày sai, nhãn trạng thái và email sai. Chạy lại từ mobile bằng `node scripts/smoke.cjs` sau `npm.cmd ci`.
- Chưa chạy được MySQL, Express và Expo tại môi trường review: không có MySQL server; npm offline không có đủ gói cache. Chưa kiểm tra `npm ci` với mạng trên máy nhóm, full typecheck, cookie trên Android/iOS, UI, migration, concurrency trong DB hay API end-to-end. Không coi 12 smoke checks là test đồng thời ở DB.

## Chạy trên Windows

1. Đứng ở nhánh integration/sportdi-final, kiểm tra `git status` trước khi làm gì khác.
2. Cài Node.js tương thích với các gói khóa trong project (README hiện ghi 22+ cho backend) và MySQL 8.4. Theo mục Bắt đầu từ máy Windows mới của README. CSDL demo sạch: nhập `csdl.sql` đã khôi phục. Không nhập thêm `dat_san_db.sql`, không chạy schema cài mới trên DB có dữ liệu. Nếu nâng cấp DB cũ: backup rồi xem migration 003, kiểm thử trên bản sao trước.
3. Tạo tài khoản DB có quyền theo README và backend/.env riêng trên máy. Chạy trong backend: `npm.cmd ci`, `npm.cmd start`. Kiểm tra http://localhost:3000/api/health và mở http://localhost:3000/.
4. Tạo tài khoản demo Owner/Admin theo README, thêm một cụm và hai sân (tự duyệt/thủ công). Đăng ký hai USER test. Email OTP chủ sân cần cấu hình gửi thư riêng; dùng tài khoản demo để thử luồng chính nếu chưa có SMTP/API email.
5. Terminal khác, ở mobile: `Copy-Item .env.example .env` (chỉ nếu chưa có .env). Sửa EXPO_PUBLIC_API_URL thành http://IP_MAY_TINH:3000/api (lấy IPv4 qua ipconfig); điện thoại và máy cùng Wi-Fi, cho phép cổng backend trên mạng riêng nếu cần. Kiểm tra /api/health ngay trên trình duyệt điện thoại. Không dùng localhost trên điện thoại thật.
6. `npm.cmd ci`; `npm.cmd run typecheck`; `node scripts/smoke.cjs`; `npx expo start`. Quét QR bằng Expo Go tương thích SDK được khóa. Nếu cài dependencies hoặc Expo Go báo SDK không tương thích, ghi lại lỗi; không tự đổi hàng loạt phiên bản thư viện. Đảm bảo login -> me -> bookings/me -> logout -> me=401 trên điện thoại trước.

## Các cổng nghiệm thu chưa thực hiện

| Kiểm thử thực tế | Kỳ vọng | Hiện tại |
|---|---|---|
| Schema mới + API health | DB connected | Chưa chạy |
| Expo typecheck/build + thiết bị thật | Không lỗi | Chưa chạy |
| Đăng nhập USER, đăng xuất, reload | Session ổn định; không bypass phân quyền | Chưa chạy |
| Tìm sân, giá và lịch từ DB | Dữ liệu thật, đúng ID | Chưa chạy |
| Sân thường | POST 201, Confirmed, không thanh toán | Chưa chạy |
| Sân đặc biệt | Pending, chủ sân duyệt, Confirmed; App refresh thấy trạng thái | Chưa chạy |
| Đặt đồng thời 2 USER | Tối đa 1 đơn còn hiệu lực, yêu cầu còn lại 409 | Chưa chạy |
| Hai khoảng liền kề | Cả hai hợp lệ | Chưa chạy |
| Hủy đúng hạn / quá hạn | Hủy đúng hạn mở slot; hủy quá hạn bị chặn | Chưa chạy |
| Owner từ chối / Pending hết hạn | Slot mở lại, Confirmed không bị expiry | Chưa chạy |
| Owner/User khác truy cập đơn | Không đọc/sửa đơn ngoài quyền | Chưa chạy |
| Admin kiểm duyệt chủ sân | Đúng phân quyền | Chưa chạy |

Chỉ merge main sau khi các cổng quan trọng đạt. Không force-push; giữ các commit thành viên. Nếu main remote thay đổi sau snapshot, fetch và review diff trước khi tích hợp tiếp.
