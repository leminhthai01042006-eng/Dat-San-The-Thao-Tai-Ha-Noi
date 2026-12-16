# Sportdi · Contract App và xác thực

Phương quản lý cấu hình Expo, layout, thành phần dùng chung, client HTTP và auth context. Shell dùng Expo SDK 58, npm và package-lock.json. Cài đúng bộ phiên bản bằng `npm.cmd ci` trong `mobile/`. Bản Expo Go trên thiết bị cần hỗ trợ SDK 58. [Expo Go](https://expo.dev/go)

## Cấu trúc và điều hướng

`mobile/app/` là route root duy nhất. Mỗi route màn hình export default từ `mobile/src/features/{auth,search,booking,history}/`. Alias `@/` trỏ đến `mobile/src/`. Dùng `Screen`, `Action` trong `@/components/Screen` và bảng màu trong `@/core/theme`. Dùng Expo Router để đi giữa các module.

| Đường dẫn | Tham số / hành vi | Phụ trách sau shell |
| --- | --- | --- |
| `/` | Có user mở home, còn lại mở login | Phương |
| `/auth/login`, `/auth/register` | Đăng nhập và đăng ký dành cho khách | Phương |
| `/home`, `/history`, `/profile` | Ba tab trang chủ, lịch của tôi, tài khoản | Nhật, Huy, Phương |
| `/search` | Mở tìm sân từ home | Nhật |
| `/courts/[facilityId]` | Mã cụm sân trên path | Nhật |
| `/booking` | Query bắt buộc `facilityId`, `courtId` | Phúc |
| `/booking/result` | Query bắt buộc `bookingId` từ POST thành công khi tích hợp | Phúc |
| `/history/[bookingId]` | Mã đơn trên path | Huy |

Các ID qua router là chuỗi số nguyên dương. Shell dùng mã minh họa khi bấm xem trước. Màn hình nhận ID báo lỗi và cho về trang chủ khi thiếu hoặc sai định dạng. Khi tích hợp, lấy ID từ backend, kiểm tra `Number.isSafeInteger` và giá trị dương trước khi gửi `court_id` kiểu number. Màn hình lịch tải lại khi focus hoặc bấm refresh ở giai đoạn history.

```tsx
router.push({ pathname: '/booking', params: { facilityId: String(facilityId), courtId: String(courtId) } });
router.push({ pathname: '/booking/result', params: { bookingId: String(bookingId) } });
router.push({ pathname: '/history/[bookingId]', params: { bookingId: String(bookingId) } });
```

## Client HTTP

Import `request`, `RequestOptions`, `ApiError` từ `@/core/api`.

```ts
type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  timeoutMs?: number;
};
function request<T>(path: string, options?: RequestOptions): Promise<T>;
```

`EXPO_PUBLIC_API_URL` có dạng `http://IP-LAN:3000/api`. Path bắt đầu bằng một dấu gạch chéo, ví dụ `/facilities/sports`. Mã hóa query bằng `URLSearchParams`. Client mặc định GET, gửi JSON khi có body, dùng cookie với `credentials: 'include'`. Thành công trả dữ liệu JSON trực tiếp, HTTP 204 trả `undefined` (dùng `request<void>`). Kiểu T do module khai báo, module kiểm tra dữ liệu trước khi dùng.

Lỗi là `ApiError` có `status: number`, `message: string`, `code?: string`. Client giữ HTTP status và mã lỗi do server cung cấp. JSON lỗi có thể dùng trường `error` hoặc `message`. Phản hồi sai JSON dùng `INVALID_JSON`. Lỗi cục bộ dùng status 0 với `CONFIG`, `PATH`, `NETWORK` hoặc `TIMEOUT` (mặc định 12 giây). Client gửi mỗi yêu cầu đúng một lần. Khi tạo đơn bị timeout, mở lịch của tôi để kiểm tra trước khi gửi lại.

## AuthContext

Import `AuthProvider`, `useAuth`, `AppUser` và `AuthContextValue` từ `@/core/auth`. Root layout bọc provider một lần.

```ts
type AppUser = { user_id: number; full_name: string; email: string; role: 'USER' };
type AuthContextValue = {
  user: AppUser | null;
  loading: boolean;
  initializing: boolean;
  sessionMessage: string | null;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  refreshUser(): Promise<void>;
};
function useAuth(): AuthContextValue;
```

Khi mở hoặc reload App, provider gọi GET `/auth/me`. `initializing` báo lần kiểm tra đầu tiên. `loading` báo lúc chạy một thao tác xác thực. `sessionMessage` chứa thông báo hết phiên hoặc lỗi kiểm tra lần đầu, nếu có.

- `signIn` gửi POST `/auth/login` rồi xác minh lại GET `/auth/me` trước khi nhận user. Chỉ nhận role `USER` từ backend. Role khác trả lỗi `APP_ROLE_FORBIDDEN` và yêu cầu backend hủy phiên vừa nhận. Nếu POST thành công nhưng GET `/auth/me` trả 401, App hiển thị lỗi `COOKIE_SESSION_MISSING`.
- `refreshUser` gọi GET `/auth/me`. HTTP 401 đưa context về trạng thái khách. Lỗi khác được ném về caller để hiển thị và cho phép thử lại. Lỗi kết nối khi kiểm tra lại từ hồ sơ giữ thông tin đã xác minh.
- `signOut` gửi POST `/auth/logout`. Khi thành công hoặc nhận 401, App xóa user. Lỗi kết nối hoặc lỗi server được hiển thị để người dùng thử lại.
- Client báo 401 cho provider để xóa user và yêu cầu POST `/auth/logout` xóa cookie httpOnly nếu còn. 401 của login và logout do chính thao tác tương ứng xử lý. Phản hồi muộn từ phiên trước được bỏ qua khi cập nhật xác thực. Root layout bảo vệ các tab và route nghiệp vụ, đưa khách về login và xóa lịch sử route được bảo vệ khi phiên kết thúc.
- Đăng ký dùng POST `/auth/register` với `full_name,email,phone,password`. HTTP 201 đưa người dùng về đăng nhập.

Express quản lý cookie `courtpulse.sid` httpOnly, `SameSite=Lax`, thời hạn 1 giờ và store mặc định trong bộ nhớ. Dùng cùng một host cho mọi request. Cookie do fetch của thiết bị quản lý với `credentials: 'include'`. Phiên có thể hết hạn sau khi restart backend. Cơ chế dự phòng Bearer/SecureStore phụ thuộc kết quả thử cookie trên thiết bị và thống nhất với Huy. [React Native Networking](https://reactnative.dev/docs/network#known-issues-with-fetch-and-cookie-based-authentication)

## Kiểm tra trên iPhone

1. Chạy backend theo README với DB demo của nhóm. Trên iPhone cùng Wi-Fi, kiểm tra `http://IP-LAN:3000/api/health` trả `status: ok` và `database: connected`.
2. Trong `mobile/`, sao chép `.env.example` thành `.env`, điền `EXPO_PUBLIC_API_URL=http://IP-LAN:3000/api`, chạy `npm.cmd ci` rồi `npm.cmd start -- --lan`. Quét QR trên iPhone và mở trong Expo Go hỗ trợ SDK 58. Nếu iOS hỏi, cho Expo Go truy cập mạng cục bộ.
3. Đăng ký tài khoản demo hoặc dùng tài khoản `USER` có sẵn. Đăng nhập, mở tab **Tài khoản**, kiểm tra họ tên/email. Bấm **Tải lại thông tin** để gọi lại `/auth/me` và **Kiểm tra /bookings/me (dev)** để xác nhận cookie dùng được ngoài module auth.
4. Mở menu Expo Go và chọn **Reload**, rồi mở lại tab **Tài khoản**. Thử thêm một lần đóng hẳn và mở lại Expo Go, dùng cùng URL và giữ nguyên backend. App cần phục hồi cùng người dùng.
5. Bấm **Đăng xuất**. Trên login, bấm **Kiểm tra /auth/me (dev)** và xác nhận HTTP 401. Reload lần nữa rồi kiểm tra App vẫn ở login.
6. Thử sai mật khẩu và đăng nhập với tài khoản `OWNER` hoặc `ADMIN` đang hoạt động. App cần báo lỗi tiếng Việt và giữ màn hình đăng nhập. Nếu login báo không giữ được phiên hoặc mất phiên khi reload dù backend vẫn chạy và cookie chưa hết hạn, ghi lại bước lỗi, phiên bản iOS và Expo Go để quyết định cơ chế cùng Huy.
