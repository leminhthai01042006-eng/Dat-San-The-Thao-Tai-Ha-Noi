import { ApiError } from '@/core/api';

export type ClassifiedError = {
  title: string;
  message: string;
  hint: string | null;
  status: number;
  code?: string;
  tone: 'danger' | 'warning';
  uncertainSubmitOutcome: boolean;
  canRetry: boolean;
};

export function classifyBookingError(
  error: unknown,
  context: 'load' | 'quote' | 'submit',
): ClassifiedError {
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return {
        title: 'Phiên đăng nhập không hợp lệ (401)',
        message: error.message || 'Phiên đăng nhập đã hết hạn hoặc bạn chưa đăng nhập.',
        hint: 'Ứng dụng sẽ tự động xóa phiên cũ để bạn đăng nhập lại bằng tài khoản Người chơi.',
        status: 401,
        code: error.code,
        tone: 'warning',
        uncertainSubmitOutcome: false,
        canRetry: false,
      };
    }

    if (error.status === 403) {
      return {
        title: 'Tài khoản không có quyền thao tác (403)',
        message:
          error.message ||
          'Chỉ tài khoản Người chơi (USER) mới được phép tạo và xem đơn trên ứng dụng.',
        hint: 'Chủ sân (OWNER) và Quản trị viên (ADMIN) vui lòng sử dụng giao diện Web.',
        status: 403,
        code: error.code,
        tone: 'danger',
        uncertainSubmitOutcome: false,
        canRetry: false,
      };
    }

    if (error.status === 409) {
      return {
        title: 'Xung đột lịch hoặc giá thuê vừa thay đổi (409)',
        message: error.message,
        hint: 'Bấm "Làm mới lịch trống" để đồng bộ trạng thái sân và giá mới nhất từ máy chủ.',
        status: 409,
        code: error.code,
        tone: 'warning',
        uncertainSubmitOutcome: false,
        canRetry: context !== 'submit',
      };
    }

    if (error.status === 422) {
      return {
        title: 'Ngoài khung giờ sân nhận đặt (422)',
        message: error.message || 'Ngoài khung giờ sân cho thuê.',
        hint: 'Khung giờ bạn chọn nằm ngoài giờ mở cửa hoặc chưa được chủ sân thiết lập bảng giá.',
        status: 422,
        code: error.code,
        tone: 'warning',
        uncertainSubmitOutcome: false,
        canRetry: false,
      };
    }

    if (error.status === 404) {
      return {
        title: 'Không tìm thấy dữ liệu khả dụng (404)',
        message: error.message,
        hint:
          context === 'submit'
            ? 'Sân có thể vừa chuyển sang bảo trì hoặc tạm ngưng nhận đặt.'
            : 'Vui lòng kiểm tra lại hoặc làm mới dữ liệu.',
        status: 404,
        code: error.code,
        tone: 'danger',
        uncertainSubmitOutcome: false,
        canRetry: false,
      };
    }

    if (error.status === 400) {
      return {
        title: 'Thông tin khung giờ chưa hợp lệ (400)',
        message: error.message,
        hint: 'Giờ bắt đầu phải ở tương lai và thời lượng thuê từ 30 đến 720 phút.',
        status: 400,
        code: error.code,
        tone: 'warning',
        uncertainSubmitOutcome: false,
        canRetry: false,
      };
    }

    if (error.code === 'TIMEOUT' || (context === 'submit' && error.code === 'NETWORK')) {
      const isSubmit = context === 'submit';
      return {
        title:
          error.code === 'TIMEOUT'
            ? 'Quá thời gian chờ phản hồi từ máy chủ'
            : 'Mất kết nối mạng khi đang gửi đơn',
        message: error.message,
        hint: isSubmit
          ? 'Yêu cầu có thể đã tới máy chủ trước khi mất kết nối. Không gửi lại ngay để tránh tạo trùng đơn — hãy mở "Lịch của tôi" kiểm tra trước.'
          : 'Kiểm tra kết nối Wi-Fi / địa chỉ API và thử lại.',
        status: 0,
        code: error.code,
        tone: 'warning',
        uncertainSubmitOutcome: isSubmit,
        canRetry: !isSubmit,
      };
    }

    if (error.status === 0) {
      return {
        title: 'Lỗi kết nối máy chủ',
        message: error.message,
        hint: 'Đảm bảo thiết bị cùng mạng với Backend và EXPO_PUBLIC_API_URL đã cấu hình đúng.',
        status: 0,
        code: error.code,
        tone: 'danger',
        uncertainSubmitOutcome: false,
        canRetry: context !== 'submit',
      };
    }

    return {
      title: `Máy chủ báo lỗi (HTTP ${error.status})`,
      message: error.message,
      hint: 'Vui lòng thử lại sau ít phút.',
      status: error.status,
      code: error.code,
      tone: 'danger',
      uncertainSubmitOutcome: false,
      canRetry: true,
    };
  }

  return {
    title: 'Đã xảy ra lỗi',
    message: error instanceof Error ? error.message : 'Không thể thực hiện thao tác.',
    hint: null,
    status: -1,
    tone: 'danger',
    uncertainSubmitOutcome: false,
    canRetry: context !== 'submit',
  };
}
