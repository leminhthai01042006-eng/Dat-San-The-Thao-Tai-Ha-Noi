export type BookingStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Cancelled'
  | 'Expired'
  | 'Completed'
  | 'Deposit_Paid'
  | 'Fully_Paid'
  | (string & {});

export type ApprovalStatus = 'Pending' | 'Confirmed' | 'Rejected' | (string & {});

export type BookingListItem = {
  booking_id: number;
  booking_code: string;
  facility_id?: number;
  court_id: number;
  court_name: string;
  sport_type?: string | null;
  court_image_url?: string | null;
  facility_name: string;
  address?: string | null;
  district?: string | null;
  facility_image_url?: string | null;
  cancel_before_minutes?: number | null;
  court_rental_amount?: string | number | null;
  total_amount?: string | number | null;
  start_time: string;
  end_time: string;
  hold_expires_at: string | null;
  cancel_deadline?: string | null;
  can_cancel?: number | boolean;
  status: BookingStatus;
  approval_status: ApprovalStatus;
  cancel_reason?: string | null;
  created_at?: string | null;
};

export type BookingDetail = {
  booking_id: number;
  booking_code: string;
  facility_id?: number;
  court_id?: number;
  status: BookingStatus;
  approval_status: ApprovalStatus;
  court_rental_amount?: string | number | null;
  total_amount?: string | number | null;
  cancel_reason?: string | null;
  court_name: string;
  sport_type?: string | null;
  requires_approval?: number | boolean;
  court_image_url?: string | null;
  facility_name: string;
  address?: string | null;
  district?: string | null;
  hotline?: string | null;
  facility_image_url?: string | null;
  cancel_before_minutes?: number | null;
  start_time: string;
  end_time: string;
  hold_expires_at: string | null;
  cancel_deadline?: string | null;
  can_cancel?: number | boolean;
  created_at?: string | null;
};

export type CancelBookingResponse = {
  message: string;
  booking_id?: number;
  status?: BookingStatus;
};

export type HistoryFilterKey = 'all' | 'confirmed' | 'pending' | 'closed';

export function isPositiveIdString(value: unknown): value is string {
  if (typeof value !== 'string' || !/^[1-9]\d*$/.test(value)) return false;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0;
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isValidBookingListItem(value: unknown): value is BookingListItem {
  if (!isRecord(value)) return false;
  const id = Number(value.booking_id);
  return (
    Number.isSafeInteger(id) &&
    id > 0 &&
    typeof value.booking_code === 'string' &&
    typeof value.court_name === 'string' &&
    typeof value.facility_name === 'string' &&
    typeof value.start_time === 'string' &&
    typeof value.end_time === 'string' &&
    typeof value.status === 'string' &&
    typeof value.approval_status === 'string'
  );
}

export function isValidBookingDetail(value: unknown): value is BookingDetail {
  if (!isRecord(value)) return false;
  const id = Number(value.booking_id);
  return (
    Number.isSafeInteger(id) &&
    id > 0 &&
    typeof value.booking_code === 'string' &&
    typeof value.court_name === 'string' &&
    typeof value.facility_name === 'string' &&
    typeof value.start_time === 'string' &&
    typeof value.end_time === 'string' &&
    typeof value.status === 'string' &&
    typeof value.approval_status === 'string'
  );
}
