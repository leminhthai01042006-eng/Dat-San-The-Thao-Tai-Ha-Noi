export type CourtStatus = 'Available' | 'Maintenance' | 'Inactive' | (string & {});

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

export type SportItem = {
  sport_code: string;
  name: string;
};

export type FacilitySummary = {
  facility_id: number;
  facility_name: string;
  address: string;
  district: string;
  image_url?: string | null;
  cancel_before_minutes?: number | null;
};

export type CourtSummary = {
  court_id: number;
  court_name: string;
  sport_type: string;
  price_per_hour: number | string;
  status: CourtStatus;
  requires_approval: boolean | number;
  image_url?: string | null;
};

export type OccupiedInterval = {
  start_time: string;
  end_time: string;
};

export type CourtAvailabilityResponse = {
  court_id: number;
  status: CourtStatus;
  requires_approval?: boolean | number;
  price_per_hour?: number | string;
  open_time: string;
  close_time: string;
  is_overnight: boolean | number;
  image_url?: string | null;
  cancel_before_minutes?: number | null;
  date: string;
  occupied: OccupiedInterval[];
};

export type QuoteRequest = {
  court_id: number;
  start_time: string;
  end_time: string;
};

export type QuoteResponse = {
  amount: number | string;
};

export type CreateBookingRequest = {
  court_id: number;
  start_time: string;
  end_time: string;
  expected_rent: number;
};

export type CreateBookingResponse = {
  booking_id: number;
  booking_code: string;
  facility_id?: number;
  court_id: number;
  status: BookingStatus;
  approval_status: ApprovalStatus;
  court_rental_amount?: number | string | null;
  total_amount: number | string;
  start_time?: string;
  end_time?: string;
  hold_expires_at: string | null;
};

export type BookingReceiptDetail = {
  booking_id: number;
  booking_code: string;
  facility_id?: number;
  court_id?: number;
  status: BookingStatus;
  approval_status: ApprovalStatus;
  court_rental_amount?: number | string | null;
  total_amount: number | string;
  cancel_reason?: string | null;
  court_name: string;
  sport_type?: string | null;
  requires_approval?: boolean | number;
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
  can_cancel?: boolean | number;
  created_at?: string | null;
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function parsePositiveId(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value > 0 ? value : null;
  }
  if (typeof value === 'string' && /^[1-9]\d*$/.test(value.trim())) {
    const parsed = Number(value.trim());
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
  }
  return null;
}

export function parseDecimalMoney(value: unknown): number | null {
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > 9_999_999_999.99) return null;
    return Math.round(value * 100) / 100;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 9_999_999_999.99) return null;
    return Math.round(parsed * 100) / 100;
  }
  return null;
}

export function toBooleanFlag(value: unknown): boolean {
  return value === true || value === 1 || value === '1';
}

export function isValidFacilitySummary(value: unknown): value is FacilitySummary {
  if (!isRecord(value)) return false;
  return (
    parsePositiveId(value.facility_id) !== null &&
    typeof value.facility_name === 'string' &&
    value.facility_name.trim().length > 0 &&
    typeof value.address === 'string' &&
    typeof value.district === 'string'
  );
}

export function isValidCourtSummary(value: unknown): value is CourtSummary {
  if (!isRecord(value)) return false;
  return (
    parsePositiveId(value.court_id) !== null &&
    typeof value.court_name === 'string' &&
    value.court_name.trim().length > 0 &&
    typeof value.sport_type === 'string' &&
    parseDecimalMoney(value.price_per_hour) !== null &&
    typeof value.status === 'string' &&
    (typeof value.requires_approval === 'boolean' ||
      value.requires_approval === 0 ||
      value.requires_approval === 1)
  );
}

export function isValidAvailabilityResponse(value: unknown): value is CourtAvailabilityResponse {
  if (!isRecord(value)) return false;
  if (parsePositiveId(value.court_id) === null) return false;
  if (typeof value.status !== 'string') return false;
  if (typeof value.open_time !== 'string' || typeof value.close_time !== 'string') return false;
  if (typeof value.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value.date)) return false;
  if (!Array.isArray(value.occupied)) return false;
  return value.occupied.every(
    (item) =>
      isRecord(item) &&
      typeof item.start_time === 'string' &&
      typeof item.end_time === 'string',
  );
}

export function isValidCreateBookingResponse(value: unknown): value is CreateBookingResponse {
  if (!isRecord(value)) return false;
  return (
    parsePositiveId(value.booking_id) !== null &&
    typeof value.booking_code === 'string' &&
    value.booking_code.trim().length > 0 &&
    parsePositiveId(value.court_id) !== null &&
    typeof value.status === 'string' &&
    typeof value.approval_status === 'string' &&
    parseDecimalMoney(value.total_amount) !== null &&
    (value.hold_expires_at === null || typeof value.hold_expires_at === 'string')
  );
}

export function isValidBookingReceipt(value: unknown): value is BookingReceiptDetail {
  if (!isRecord(value)) return false;
  return (
    parsePositiveId(value.booking_id) !== null &&
    typeof value.booking_code === 'string' &&
    typeof value.status === 'string' &&
    typeof value.approval_status === 'string' &&
    typeof value.court_name === 'string' &&
    typeof value.facility_name === 'string' &&
    typeof value.start_time === 'string' &&
    typeof value.end_time === 'string' &&
    parseDecimalMoney(value.total_amount) !== null
  );
}
