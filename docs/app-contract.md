# Sportdi · Contract App giai đoạn shell

Phương quản lý cấu hình Expo, layout, thành phần dùng chung, client HTTP và auth context. Shell dùng Expo SDK 58, npm và package-lock.json. Cài đúng bộ phiên bản bằng `npm.cmd ci` trong `mobile/`. Bản Expo Go trên Android cần hỗ trợ SDK 58. [Expo Go](https://expo.dev/go)

## Cấu trúc và điều hướng

`mobile/app/` là route root duy nhất. Mỗi route màn hình export default từ `mobile/src/features/{auth,search,booking,history}/`. Alias `@/` trỏ đến `mobile/src/`. Dùng `Screen`, `Action` trong `@/components/Screen` và bảng màu trong `@/core/theme`. Dùng Expo Router để đi giữa các module.

| Đường dẫn | Tham số / hành vi | Phụ trách sau shell |
| --- | --- | --- |
| `/` | Có user mở home, còn lại mở login | Phương |
| `/auth/login`, `/auth/register` | Nút mở bản xem trước trên login dẫn đến home | Phương |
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
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  refreshUser(): Promise<void>;
};
function useAuth(): AuthContextValue;
```

Shell khởi động với `user = null`, `loading = false`. Người dùng mở bản xem trước từ màn hình đăng nhập. `signIn` hiện reject với `AUTH_PENDING`. `refreshUser` đọc `/auth/me`, bật loading trong lúc kiểm tra, chỉ nhận role USER, coi 401 là khách và ném lỗi khác về caller. Bất kỳ phản hồi 401 nào qua client đều xóa user trong context. `signOut` gọi POST `/auth/logout`, xóa user sau khi server xác nhận. Dữ liệu phiên do cookie httpOnly của Express quản lý.

Nhánh `feature/app-auth` bổ sung biểu mẫu, khôi phục phiên khi mở app và chuyển về login khi phiên hết hạn. Trước khi tích hợp màn hình cần quyền, Phương kiểm tra trên Android thật theo thứ tự login → me → bookings/me → reload → me → logout → me (401), ghi lại kết quả và thống nhất cơ chế với Huy.

## Kiểm tra từ điện thoại

1. Khởi động MySQL của nhóm và Express bằng cấu hình trong README. Kiểm tra `/api/health` qua IPv4 Wi-Fi của máy chạy backend từ trình duyệt điện thoại.
2. Trong `mobile/`, sao chép `.env.example` thành `.env`, sửa IPv4 và cổng, chạy `npm.cmd ci` rồi `npm.cmd start -- --lan`. Quét QR bằng Expo Go trên cùng Wi-Fi.
3. Chọn **Mở khung ứng dụng**. Bấm **Kiểm tra kết nối máy chủ** và **Tải danh sách môn thể thao**. Hai nút gọi độc lập, có trạng thái đang tải và cho bấm lại sau lỗi. Health cần trả ok/connected. Sports hiển thị tên môn từ DB hoặc thông báo danh sách rỗng.
4. Đi từ Tìm sân đến kết quả và chi tiết đơn minh họa. Chuyển giữa ba tab, thử trang đăng ký từ màn hình đăng nhập. Ghi nhận kết quả trên thiết bị trước khi đóng băng SHA shell.
