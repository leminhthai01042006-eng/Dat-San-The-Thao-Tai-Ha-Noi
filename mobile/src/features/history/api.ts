import { ApiError, request } from '@/core/api';
import {
  isValidBookingDetail,
  isValidBookingListItem,
  type BookingDetail,
  type BookingListItem,
  type CancelBookingResponse,
} from './types';

export async function fetchMyBookings(): Promise<BookingListItem[]> {
  const raw = await request<unknown>('/bookings/me');
  if (!Array.isArray(raw)) {
    throw new ApiError(0, 'Dữ liệu lịch đặt sân từ máy chủ không đúng định dạng.', 'INVALID_SHAPE');
  }
  return raw.filter(isValidBookingListItem).map((item) => ({
    ...item,
    booking_id: Number(item.booking_id),
    court_id: Number(item.court_id),
    facility_id: item.facility_id !== undefined ? Number(item.facility_id) : undefined,
  }));
}

export async function fetchBookingDetail(bookingId: string): Promise<BookingDetail> {
  const raw = await request<unknown>(`/bookings/${encodeURIComponent(bookingId)}/receipt`);
  if (!isValidBookingDetail(raw)) {
    throw new ApiError(0, 'Dữ liệu chi tiết đơn từ máy chủ không đúng định dạng.', 'INVALID_SHAPE');
  }
  return {
    ...raw,
    booking_id: Number(raw.booking_id),
    court_id: raw.court_id !== undefined ? Number(raw.court_id) : undefined,
    facility_id: raw.facility_id !== undefined ? Number(raw.facility_id) : undefined,
  };
}

export async function cancelBooking(
  bookingId: string,
  cancelReason?: string,
): Promise<CancelBookingResponse> {
  const trimmed = cancelReason?.trim();
  const body = trimmed ? { cancel_reason: trimmed } : {};
  return request<CancelBookingResponse>(`/bookings/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST',
    body,
  });
}
