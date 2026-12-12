import type { ApprovalStatus, BookingDetail, BookingListItem, BookingStatus, HistoryFilterKey } from './types';

export type StatusPresentation = {
  label: string;
  description: string;
  backgroundColor: string;
  textColor: string;
  borderColor: string;
};

const SPORT_LABELS: Record<string, string> = {
  BADMINTON: 'Cầu lông',
  PICKLEBALL: 'Pickleball',
  TABLE_TENNIS: 'Bóng bàn',
  VOLLEYBALL: 'Bóng chuyền',
  FOOTBALL: 'Bóng đá',
  TENNIS: 'Quần vợt',
  BASKETBALL: 'Bóng rổ',
};

const WEEKDAYS_VI = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

export function getSportLabel(sportType?: string | null): string | null {
  if (!sportType) return null;
  return SPORT_LABELS[sportType.toUpperCase()] ?? sportType;
}

export function parseDecimalAmount(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = typeof value === 'number' ? value : Number(String(value).trim());
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

export function formatVnd(value: string | number | null | undefined): string | null {
  const amount = parseDecimalAmount(value);
  if (amount === null) return null;
  const rounded = Math.round(amount);
  const formatted = String(rounded).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${formatted} đ`;
}

export function parseVietnamTimestamp(value: string | null | undefined): number | null {
  if (!value || typeof value !== 'string') return null;
  const normalized = value.trim().replace(' ', 'T');
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::(\d{2}))?$/.exec(normalized);
  if (!match) return null;
  const iso = `${match[1]}T${match[2]}:${match[3] ?? '00'}+07:00`;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : ms;
}

export function formatTimeShort(value: string | null | undefined): string {
  if (!value) return '--:--';
  const match = /(\d{2}:\d{2})/.exec(value);
  return match ? match[1] : value;
}

export function formatDateVi(value: string | null | undefined): string {
  if (!value) return '--/--/----';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return value;
  const [, year, month, day] = match;
  const date = new Date(`${year}-${month}-${day}T12:00:00+07:00`);
  const weekday = Number.isNaN(date.getTime()) ? '' : `${WEEKDAYS_VI[date.getUTCDay()]}, `;
  return `${weekday}${day}/${month}/${year}`;
}

export function formatDateTimeVi(value: string | null | undefined): string {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}:\d{2})/.exec(value.trim());
  if (!match) return value;
  return `${match[4]} · ${match[3]}/${match[2]}/${match[1]}`;
}

export function formatTimeRange(startTime: string, endTime: string): string {
  return `${formatTimeShort(startTime)} – ${formatTimeShort(endTime)}`;
}

export function formatDuration(startTime: string, endTime: string): string | null {
  const startMs = parseVietnamTimestamp(startTime);
  const endMs = parseVietnamTimestamp(endTime);
  if (startMs === null || endMs === null || endMs <= startMs) return null;
  const totalMinutes = Math.round((endMs - startMs) / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours} giờ ${minutes} phút`;
  if (hours > 0) return `${hours} giờ`;
  return `${minutes} phút`;
}

export function isHoldExpired(holdExpiresAt: string | null | undefined): boolean {
  const ms = parseVietnamTimestamp(holdExpiresAt);
  if (ms === null) return false;
  return ms <= Date.now();
}

export function getBookingStatusPresentation(
  status: BookingStatus,
  approvalStatus: ApprovalStatus,
  holdExpiresAt?: string | null,
): StatusPresentation {
  if (status === 'Confirmed') {
    return {
      label: 'Đã xác nhận',
      description: 'Đơn đặt sân đã được xác nhận. Không cần thanh toán trực tuyến trên ứng dụng.',
      backgroundColor: '#E6F2EC',
      textColor: '#166534',
      borderColor: '#B7DFC8',
    };
  }

  if (status === 'Pending') {
    if (isHoldExpired(holdExpiresAt)) {
      return {
        label: 'Hết hạn giữ chỗ',
        description: 'Đơn đã quá thời gian giữ chỗ chờ duyệt và không còn hiệu lực.',
        backgroundColor: '#ECEFF3',
        textColor: '#475569',
        borderColor: '#CBD5E1',
      };
    }

    if (approvalStatus === 'Pending') {
      return {
        label: 'Chờ chủ sân duyệt',
        description: 'Yêu cầu của bạn đang chờ chủ sân xác nhận. Kéo xuống hoặc bấm Làm mới để cập nhật.',
        backgroundColor: '#FEF3DC',
        textColor: '#9A5B00',
        borderColor: '#F5D48E',
      };
    }

    return {
      label: 'Đang giữ chỗ',
      description: 'Đơn đang trong trạng thái giữ chỗ.',
      backgroundColor: '#E5F0FB',
      textColor: '#174C8C',
      borderColor: '#B8D4F4',
    };
  }

  if (status === 'Cancelled') {
    if (approvalStatus === 'Rejected') {
      return {
        label: 'Chủ sân từ chối',
        description: 'Chủ sân đã từ chối yêu cầu đặt sân này. Khung giờ đã được giải phóng.',
        backgroundColor: '#FDECEC',
        textColor: '#B42318',
        borderColor: '#F6C2BE',
      };
    }

    return {
      label: 'Đã hủy',
      description: 'Đơn đặt sân đã được hủy và khung giờ đã được giải phóng.',
      backgroundColor: '#FDECEC',
      textColor: '#B42318',
      borderColor: '#F6C2BE',
    };
  }

  if (status === 'Expired') {
    return {
      label: 'Hết hạn giữ chỗ',
      description: 'Đơn đã tự động hết hạn do quá thời gian chờ duyệt.',
      backgroundColor: '#ECEFF3',
      textColor: '#475569',
      borderColor: '#CBD5E1',
    };
  }

  if (status === 'Completed') {
    return {
      label: 'Hoàn thành',
      description: 'Lượt đặt sân đã hoàn thành.',
      backgroundColor: '#E5F0FB',
      textColor: '#174C8C',
      borderColor: '#B8D4F4',
    };
  }

  return {
    label: status,
    description: 'Trạng thái đơn được đồng bộ trực tiếp từ hệ thống.',
    backgroundColor: '#ECEFF3',
    textColor: '#334155',
    borderColor: '#CBD5E1',
  };
}

export function matchesHistoryFilter(item: BookingListItem, filter: HistoryFilterKey): boolean {
  if (filter === 'all') return true;
  if (filter === 'confirmed') return item.status === 'Confirmed' || item.status === 'Completed';
  if (filter === 'pending') return item.status === 'Pending' && !isHoldExpired(item.hold_expires_at);
  return (
    item.status === 'Cancelled' ||
    item.status === 'Expired' ||
    (item.status === 'Pending' && isHoldExpired(item.hold_expires_at))
  );
}

export function isBookingUpcomingCancellableCandidate(booking: BookingDetail): boolean {
  const startMs = parseVietnamTimestamp(booking.start_time);
  if (startMs !== null && startMs <= Date.now()) return false;
  if (booking.status === 'Confirmed') return true;
  if (booking.status === 'Pending' && !isHoldExpired(booking.hold_expires_at)) return true;
  return false;
}

export function isPastCancelDeadline(booking: BookingDetail): boolean {
  if (booking.can_cancel === 0 || booking.can_cancel === false) return true;
  if (booking.cancel_deadline) {
    const deadlineMs = parseVietnamTimestamp(booking.cancel_deadline);
    if (deadlineMs !== null && Date.now() > deadlineMs) return true;
  }
  return false;
}

export function formatCancelPolicy(minutes?: number | null): string | null {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes === 0) return 'Được hủy trước giờ bắt đầu';
  if (minutes % 60 === 0) return `Hủy trước giờ chơi tối thiểu ${minutes / 60} giờ`;
  return `Hủy trước giờ chơi tối thiểu ${minutes} phút`;
}
