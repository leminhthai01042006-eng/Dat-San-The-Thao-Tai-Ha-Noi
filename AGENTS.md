# Sportdi — hướng dẫn bắt buộc cho AI và người phát triển

Phiên bản 2.0 | Nhóm 10 ET3260 | 09/12/2026

## 1. Mục tiêu, phạm vi và nguồn sự thật
- Phát triển từ repository `Dat-San-The-Thao-Tai-Ha-Noi`, snapshot ZIP ngày 05/12/2026 (CourtPulse). Đổi tên hiển thị thành Sportdi; không đổi tên kỹ thuật hàng loạt nếu không cần.
- Web: HTML/CSS/JavaScript/Bootstrap hiện có trong `giao dien/`, dành chính cho Owner/Admin. Giữ các chức năng người chơi đang chạy.
- App: một project duy nhất `mobile/`, React Native + Expo + TypeScript + Expo Router. App dành cho USER. Ưu tiên Android thật với Expo Go; chọn SDK tương thích thiết bị hiện tại, khóa phiên bản và lockfile. Không tạo project Expo thứ hai.
- Backend: Node.js + Express, `backend/src/`; MySQL 8.4, `csdl.sql` là schema cài mới được README chỉ định; `dat_san_db.sql` là bản cũ, không nhập cả hai. Web và App dùng chung REST API, không kết nối trực tiếp MySQL từ client.
- Chức năng bắt buộc: đăng ký/đăng nhập/đăng xuất, tìm sân thật trong DB, chi tiết sân, chọn giờ, báo giá, đặt sân, duyệt hoặc từ chối trên Web, lịch của tôi, chi tiết và hủy đơn, chống trùng giờ.
- Bỏ thanh toán online, cọc, đối soát, hoàn tiền khỏi luồng chính. Giá vẫn hiển thị dưới dạng giá thuê dự kiến. Không làm chat, chuyển nhượng, push notification, bản đồ hoặc thuật toán gợi ý. Không báo đã thanh toán nếu không có giao dịch.
- File này là đặc tả đề xuất được nhóm chốt trước khi làm. Mã nguồn thực tế và API đã chạy là căn cứ kỹ thuật; các thay đổi hợp đồng phải được người sở hữu module liên quan thống nhất và cập nhật `docs/api-contract.md`. Nếu mâu thuẫn, báo rõ và dừng phần phụ thuộc, không tự đoán.

## 2. Người phụ trách, nhánh và ranh giới
| Người | Nhánh | Phạm vi |
|---|---|---|
| Lê Minh Thái | `feature/web-owner` | `giao dien/`: Web Owner/Admin, quản lý sân, danh sách/duyệt/từ chối đơn, bỏ thanh toán khỏi luồng chính; phối hợp API danh sách lịch chủ sân. |
| Vũ Minh Phương | `feature/app-shell` rồi `feature/app-auth` | Khởi tạo duy nhất `mobile/`; sau khi khung được push và đóng băng, phụ trách auth/profile, auth context, API client, theme, layout chung. |
| Nguyễn Xuân Minh Nhật | `feature/app-search` | Trang chủ, tìm kiếm/bộ lọc, chi tiết cụm sân và sân con; điều hướng sang booking. |
| Phạm Hồng Phúc | `feature/app-booking` | Chọn ngày/giờ, lịch trống, quote, xác nhận, gửi đơn, kết quả và xử lý lỗi. |
| Vũ Gia Huy | `feature/core-booking` rồi `feature/app-history` | Sửa Backend/CSDL bỏ thanh toán, API danh sách đơn Owner nếu cần; lịch của tôi, chi tiết đơn, hủy, refresh và test. |

- Không sửa phần của người khác. Sau khi push và đóng băng shell, chỉ Phương sửa `mobile/package.json`, lockfile, `app.json`, layout, API client và theme chung (trừ khi có PR riêng được duyệt). Huy sở hữu nghiệp vụ booking/availability, schema, migration và contract booking; Phương sở hữu auth/API client, được sửa auth backend và middleware nếu thực sự cần. Nếu cần sửa server.js, Huy và Phương thống nhất phạm vi và thứ tự trước; không ghi đè thay đổi của nhau. Thái đề xuất API owner cho Huy, không tự sửa backend booking. Thái sở hữu `giao dien/`. Không tự ý chỉnh tất cả các file để "đồng bộ".
- Mỗi người phải có commit thật, PR riêng, kiểm thử và khả năng giải thích phần mình làm. Không chia một bản code AI đã làm hết rồi tạo commit giả.

## 3. Cấu trúc App và giao diện kết nối
Phương tạo khung và route placeholder có thể điều hướng, push feature/app-shell rồi đóng băng commit shell trước khi mọi người tách nhánh. Không bắt đầu tạo App riêng. Chọn `mobile/app/` làm thư mục route; nếu template tạo `src/app/` thì chuyển có kiểm soát về một root duy nhất hoặc thống nhất lại toàn bộ đường dẫn trong file này trước khi tách nhánh. Không tồn tại cả hai route root.

```text
mobile/
  app/
    _layout.tsx                  # Phương
    index.tsx                    # Phương: redirect auth/home
    auth/login.tsx               # Phương
    auth/register.tsx
    (tabs)/_layout.tsx            # Phương
    (tabs)/home.tsx               # Nhật
    (tabs)/history.tsx            # Huy
    (tabs)/profile.tsx            # Phương
    search/index.tsx              # Nhật
    courts/[facilityId].tsx       # Nhật
    booking/index.tsx             # Phúc
    booking/result.tsx            # Phúc
    history/[bookingId].tsx       # Huy
  src/
    core/api.ts                   # Phương: request<T>()
    core/auth.tsx                 # Phương: AuthProvider/useAuth
    core/theme.ts                 # Phương
    components/                 # Phương quản lý thành phần dùng chung
    features/auth/               # Phương
    features/search/             # Nhật
    features/booking/            # Phúc
    features/history/            # Huy
  assets/
  .env.example
  package.json
  package-lock.json
```

- Route files mỏng, export default màn hình; logic/kiểu dữ liệu riêng đặt trong `src/features/<module>/`. Không import trực tiếp file màn hình của người khác. Dùng điều hướng và core chung. `home`, `history`, `profile` là ba tab.
- Chi tiết sân truyền `facilityId` (string) đến `/courts/[facilityId]`. Khi chọn sân con, Nhật gọi `router.push({ pathname: '/booking', params: { facilityId: String(facilityId), courtId: String(courtId) } })`. Phúc kiểm tra tham số, đổi `courtId` thành số nguyên dương an toàn trước khi gửi JSON `court_id`.
- Phúc điều hướng `/booking/result?bookingId=...` khi POST thành công; kết quả có nút xem chi tiết `/history/[bookingId]` hoặc về tab history. Huy tải lại danh sách/chi tiết khi màn hình focus hoặc bấm refresh. Không cần realtime socket.
- Core API dùng `EXPO_PUBLIC_API_URL` chứa URL tới `/api` (không chứa bí mật). `request<T>(path, options?)` nhận path như `/auth/me`, trả JSON, throw lỗi có `status`, `message`, `code?`; xử lý timeout/mất mạng, 401, JSON lỗi; dùng duy nhất một cơ chế auth. Phương công bố signature thực tế trong docs/app-contract.md trước khi tách nhánh.
- Auth context công bố `user`, `loading`, `signIn`, `signOut`, `refreshUser`; tên/signature cuối cùng ghi docs/app-contract.md. Kiểm tra đăng nhập bằng `/auth/me`. Backend xác định role; App chỉ cho USER vào luồng khách; 401 đưa về login và xóa phiên/token. Không hardcode user_id hoặc cho client tự chọn role.
- Theme đề xuất: primary `#174C8C`, accent `#327BC4`, background `#F8F1E3`, surface `#FFFFFF`, text `#162B43`. Tất cả màn hình có loading, empty, error và retry phù hợp; giao diện tiếng Việt; dùng component chung.

## 4. API hiện có (đọc source, kiểm tra runtime trước khi tích hợp)
Base URL ví dụ `http://192.168.1.105:3000/api` (thay IP thật). Không thêm `/api` lần hai.

| Method/path tương đối | Dữ liệu và ghi chú |
|---|---|
| GET `/health` | `{status:"ok",database:"connected"}` khi DB hoạt động |
| POST `/auth/register` | `full_name,email,phone,password`; mật khẩu >= 8 ký tự và <=72 byte, số điện thoại VN hợp lệ; 201, trùng 409 |
| POST `/auth/login` | `email,password`; hiện trả `user_id,full_name,email,role` và cookie phiên |
| GET `/auth/me`, POST `/auth/logout` | Xác thực/đăng xuất; 401 nếu không có phiên hợp lệ |
| GET `/facilities/sports` | Mảng `sport_code,name` |
| GET `/facilities` | Mảng cụm sân đang hoạt động; `facility_id,facility_name,address,district,image_url,cancel_before_minutes` |
| GET `/facilities/:facilityId/courts` | Mảng sân con; `court_id,court_name,sport_type,price_per_hour,status,requires_approval,image_url` |
| GET `/facilities/search` | Bắt buộc `start_time,end_time`; tùy chọn `district,sport_type,max_price,include_status=1`. Mặc định trả sân trống; dữ liệu danh bạ `directory=1` có shape khác, không dùng trong MVP. |
| GET `/facilities/:facilityId/courts/:courtId/availability?date=YYYY-MM-DD` | Giờ mở/đóng, `is_overnight`, `status`, `occupied` (các khoảng start/end); không phải danh sách slot đã tính sẵn |
| POST `/bookings/quote` | `court_id` dạng number, `start_time,end_time`; trả `{amount}` |
| POST `/bookings` | Cùng payload quote + `expected_rent` từ quote; 201 trả `booking_id,booking_code,court_id,status,approval_status,total_amount,hold_expires_at` |
| GET `/bookings/me` | Tối đa 50 đơn của tài khoản; danh sách không có total_amount hiện tại |
| GET `/bookings/:bookingId/receipt` | Chi tiết đơn của mình; bỏ qua trường transfer/paid_amount/remaining_amount trong MVP |
| POST `/bookings/:bookingId/cancel` | Hủy đơn của mình; 409 `CANCEL_WINDOW_CLOSED` nếu quá hạn |
| GET `/bookings/pending-approval` | OWNER, chỉ các đơn chờ của sân mình |
| POST `/bookings/:bookingId/decision` | OWNER, `{decision:"Confirmed"}` hoặc `"Rejected"` |
| GET `/facilities/mine` | OWNER, danh sách cụm sân của mình |
| POST `/facilities`, PUT `/facilities/:facilityId` | Quản lý cụm sân theo quyền |
| POST/PUT `/facilities/:facilityId/courts[/:courtId]` | Tạo/sửa sân con; PATCH `.../:courtId/status` đổi trạng thái |
| GET `/admin/users`, PATCH `/admin/users/:userId/status`, PATCH `/admin/owners/:userId/approve` | Admin theo quyền hiện có |

- Không có API GET chi tiết cụm sân theo ID riêng trong source đã đọc; lấy `/facilities` và lọc, hoặc đề xuất API mới. Không giả định có API danh sách toàn bộ đơn của chủ sân: cần Huy bổ sung nếu Web cần (đề xuất GET `/bookings/owner`, lọc theo owner từ auth, không tin owner_id client). Không tự tạo endpoint trên mobile.
- Thời gian gửi là `YYYY-MM-DD HH:mm` theo Asia/Ho_Chi_Minh (UTC+7), bắt đầu trong tương lai, thời lượng 30–720 phút. Không dùng `toISOString().slice(...)` để tạo giờ địa phương. Encode query bằng URLSearchParams. Giá MySQL DECIMAL có thể là string; parse, validate trước khi hiển thị/gửi expected_rent. Không để App tự quyết định giá cuối cùng. Không coi availability là đảm bảo đặt thành công: POST phải kiểm tra lại ở server. Với sân qua đêm, dùng ngày vận hành và dữ liệu thật; MVP có thể giới hạn khung trong cùng ngày vận hành cho đến khi test được.
- Mã lỗi quan trọng: 400 đầu vào, 401 chưa đăng nhập, 403 sai quyền, 404 không có đối tượng/đơn hợp lệ, 409 trùng lịch hoặc giá đổi/hết hạn hủy, 422 ngoài giờ thuê, 500 lỗi server. Không tự retry POST tạo đơn khi timeout; kiểm tra lịch của tôi trước.

## 5. Hai cổng kỹ thuật bắt buộc (Huy + Phương)
### Auth
Repo dùng express-session, cookie `courtpulse.sid`, httpOnly, sameSite=lax, 1 giờ; store mặc định bộ nhớ (phiên mất khi restart). React Native có hạn chế cookie. Phương thử `fetch` với `credentials: 'include'` trên thiết bị thật, cùng host, login → me → bookings/me → logout → me=401. Kiểm tra phiên sau reload; nếu không ổn, báo lỗi, không tự lưu mật khẩu/cookie vào storage thường. Huy và Phương chốt một cơ chế trước khi các module auth-dependent tích hợp. Phương án dự phòng: Backend thêm luồng bearer token cho App (hết hạn, thu hồi khi logout, tra role/status từ DB; Web giữ session), App lưu token qua SecureStore. Token không log, không gửi URL, không đưa vào git; dùng HTTPS nếu triển khai ngoài LAN. Đây là thay đổi đề xuất, chưa có trong repo. Không bỏ requireAuth để demo.
### Booking bỏ thanh toán
Hiện `status` là Pending/Deposit_Paid/Fully_Paid/Completed/Cancelled/Expired; `approval_status` riêng. Trigger tạo Pending hold 10 phút mặc định; duyệt owner chỉ đổi approval_status thành Confirmed, status vẫn Pending; expiry job mỗi phút. Do đó phải sửa Backend và schema đồng bộ, không chỉ ẩn màn hình. Huy triển khai migration hoặc schema cài mới đã cập nhật trên DB test riêng, review:
- Thêm trạng thái nghiệp vụ `Confirmed` cho status (đề xuất contract), giữ `approval_status` hiện tại để giảm thay đổi; sân thường tạo Confirmed + approval Confirmed ngay, hold null; sân cần duyệt Pending + approval Pending, giữ chỗ tối đa 10 phút (hoặc thời hạn đã chốt); duyệt → Confirmed + approval Confirmed, hold null; từ chối → Cancelled + approval Rejected; Pending quá hạn → Expired; hủy hợp lệ Pending/Confirmed → Cancelled, Completed nếu triển khai thì không còn sửa; không fake Fully_Paid.
- Rà soát ENUM, generated `is_active_slot`, CHECK hold, trigger `trg_bookings_before_insert_guard`, `trg_bookings_before_update_guard`, `trg_bookings_before_cancel_window`, trigger audit/rental hours, `sp_lock_court_days`, các điều kiện status trong `bookings.repository.js`, `courts.repository.js`, `courts.routes.js`, thống kê/occupancy, directory availability, payment/addon triggers và các tham chiếu trong Web. Không vô hiệu hóa khóa, kiểm tra overlap hoặc trigger để chạy qua lỗi. Giữ các bảng tài chính cũ nếu cần tương thích, không gọi API thanh toán trong MVP. Rà lại grants nếu thêm cột ghi. Backup trước migration; không DROP DB dùng chung.
- Slot còn hiệu lực: Confirmed hoặc Pending chưa hết hạn (Completed chỉ nếu chính sách cần lưu lịch đã qua); khoảng nửa mở [start,end); overlap khi newStart < oldEnd AND newEnd > oldStart. Hai yêu cầu đồng thời phải được đồng bộ trong DB bằng cơ chế khóa/giao dịch hiện có, kể cả duyệt/hủy/expiry. Không chỉ SELECT rồi INSERT không khóa. Xử lý race, rollback, deadlock có kiểm soát, xác nhận lại bằng test song song.
- Sau khi sửa, công bố payload thực tế và mapping trạng thái trong `docs/api-contract.md`, thống nhất với Thái/Phúc/Huy. Cho tới khi gate đạt, module có thể làm UI/fixture cục bộ ghi rõ mock nhưng không claim tích hợp đặt sân hoàn chỉnh.

## 6. Quy trình AI-first và Git (bắt buộc)
- Không yêu cầu học framework hoặc vẽ Figma trước. AI đọc mã nguồn, dựng UI từ theme chung, triển khai, chạy lệnh và sửa lỗi. Người làm xác nhận kết quả thật. AI có quyền thao tác thư mục repo qua coding agent; nếu chỉ dùng chat, yêu cầu file/patch đầy đủ và áp dụng vào bản clone.
- Clone repo thật, không làm trực tiếp trên ZIP. Không commit vào main. Phương và Huy có thể bắt đầu ngay từ main: Phương tạo `feature/app-shell`, Huy tạo `feature/core-booking`; Thái tạo `feature/web-owner` từ main. Phương push shell chạy được kèm `docs/app-contract.md` rồi thông báo SHA (`git rev-parse HEAD`). Không thêm tính năng vào branch shell sau khi công bố. Phương tạo `feature/app-auth` từ shell; Nhật, Phúc và Huy tạo nhánh App của mình từ đúng SHA shell. Huy giữ core và history thành hai nhánh riêng.
- Trong bản clone: `git fetch origin`; `git switch main`; `git pull --ff-only origin main`; `git switch -c feature/<nhanh>` (nhánh từ main). Với nhánh App từ shell: `git fetch origin`; `git switch -c feature/<nhanh> <SHA-shell>` (thay SHA thật). Không dùng các dấu < > nguyên văn. Nếu đã có nhánh thì switch vào nhánh đó, không tạo lại.
- Khi cần thử module với core/auth chưa merge: tạo nhánh test cục bộ từ nhánh tính năng sạch, merge `origin/feature/core-booking` và/hoặc `origin/feature/app-auth` theo nhu cầu, chạy thử. Không push nhánh test hoặc merge ngược code test vào nhánh tính năng. Khi sửa lỗi, quay về nhánh tính năng và sửa đúng phạm vi. Các commit module phải độc lập, không cherry-pick công của người khác. Không force push/reset --hard hoặc xóa lịch sử.
- API contract booking thuộc Huy (`docs/api-contract.md`), contract App/auth thuộc Phương (`docs/app-contract.md`). Cả hai công bố file/commit sớm. Nếu chưa có contract thực tế, dùng đặc tả đề xuất ở mục 3–5 làm căn cứ tạm; ghi rõ phần chờ kiểm chứng. Không tự phát minh endpoint hay sửa contract người khác.
- Đưa AGENTS.md vào root repo. AI đọc file này, TASK riêng, README và source thực tế; xem git status, lập kế hoạch ngắn, rồi trực tiếp sửa code, cài dependency nếu cần, chạy test, sửa lỗi. Không dừng lại ở giải thích hoặc sinh code rời. Không tự ý sửa module ngoài phạm vi, không dùng mock trong demo cuối. Nếu thiếu quyền chạy, AI đưa lệnh cụ thể để người làm chạy và gửi lỗi.
- Kiểm tra `git status --short`, `git diff`, chỉ stage file thuộc module bằng `git add <file>` (thay bằng đường dẫn thật); `git diff --cached`; `git commit -m "feat(app-...): ..."`; `git push -u origin feature/<nhanh>` (thay đúng tên). Không commit node_modules, .expo, build, .env, DB dump, mật khẩu, token. Commit lockfile và .env.example không bí mật khi thuộc phạm vi.
- Bàn giao tên branch, SHA, danh sách file, lệnh test và kết quả thật, ảnh/video nếu có, lỗi còn lại. Có thể mở PR để review, không tự merge vào main. Tiến Anh chỉ tiếp nhận các nhánh đã bàn giao và tích hợp sau; không có ticket lập trình riêng. Tích hợp trên nhánh tạm từ main theo thứ tự shell → core → auth → search → booking → history → web; xử lý conflict, test tích hợp, sau đó mới đưa vào main. Nếu chưa test được phải ghi rõ.

## 7. Definition of done / kiểm thử
- Shell: mở Expo Go, route placeholder chạy, GET /health và /facilities/sports từ thiết bị thật, auth qua gate.
- Search: dữ liệu thật; filter theo môn/khu vực/thời gian/giá, không có kết quả thì empty, lỗi có retry; chọn sân đúng ID.
- Booking: thời gian đúng, quote server, chặn bấm hai lần, tạo sân thường/sân đặc biệt; xử lý 409, 422, 401, mất mạng; nhận ID thật, không tự báo thành công khi lỗi.
- History: đơn chỉ của user hiện tại, refresh sau Web duyệt, chi tiết, hủy trước hạn, 409 hủy trễ; không lấy đơn người khác.
- Web: OWNER chỉ quản lý sân mình, duyệt/từ chối, xem cả đơn tự xác nhận và chờ duyệt qua API đúng quyền; admin kiểm duyệt chủ sân nếu còn trong phạm vi. Không hiển thị thanh toán trong demo chính.
- Core: test 2 user đồng thời cùng sân/giờ chỉ tối đa 1 đơn còn hiệu lực; hai khoảng liền kề đều được; hủy/từ chối/expiry giải phóng slot; confirmed không tự hết hạn; sai quyền bị từ chối; DB audit và trạng thái hai giao diện khớp. Test trên DB demo sạch, không dùng dữ liệu thật.
- Báo cáo PR gồm bằng chứng thực tế, phần chưa làm và câu hỏi mở. Không thay thế kiểm thử bằng code review. Bảo vệ: mỗi người trình bày module, API, lỗi đã gặp và cách xử lý.

## 8. Mẫu prompt dùng cho mọi ticket
"Đọc AGENTS.md, TASK riêng, README, docs/api-contract.md và docs/app-contract.md nếu đã có, cùng code liên quan. Tôi là [tên], đang ở nhánh [nhánh], phụ trách [module]. Chỉ làm ticket [mục tiêu nhỏ] trong phạm vi của tôi. Trước khi sửa, liệt kê file sẽ đọc/sửa, API và tiêu chí kiểm thử; báo phần chưa rõ, không tự đổi contract. Sau đó triển khai vào project hiện có, không tạo App/Backend/DB mới, không thanh toán, không hardcode bí mật. Hướng dẫn chạy thử từng lệnh trên Windows/Expo Go, giải thích code mới, liệt kê diff và bước Git. Không tự commit/push/merge khi chưa được tôi kiểm tra. Chỉ push nhánh được giao, không push main. Nêu rõ điều đã test và điều chưa test."

## 9. Nguồn và giới hạn
- ZIP của nhóm: `README.md`, `csdl.sql`, `backend/src/server.js`, `backend/src/config/db.js`, `backend/src/middleware/requireAuth.js`, `backend/src/modules/{auth,facilities,courts,bookings,admin}/`, `giao dien/assets/js/courtpulse.js`.
- Expo: https://docs.expo.dev/get-started/create-a-project/ ; https://docs.expo.dev/get-started/start-developing/ ; https://docs.expo.dev/guides/environment-variables/ . React Native networking: https://reactnative.dev/docs/network .
- Tài liệu này thay thế v1.0. Tài liệu này là kế hoạch triển khai, không phải mã nguồn đã sửa hoặc kết quả chạy thử. Các API hiện có được đối chiếu tĩnh; cần xác nhận lại trên máy nhóm. Cập nhật version/contract theo PR đã nghiệm thu.
