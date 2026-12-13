import { ApiError, request } from '@/core/api';
import {
  isRecord,
  isValidAvailabilityResponse,
  isValidBookingReceipt,
  isValidCourtSummary,
  isValidCreateBookingResponse,
  isValidFacilitySummary,
  parseDecimalMoney,
  parsePositiveId,
  type BookingReceiptDetail,
  type CourtAvailabilityResponse,
  type CourtSummary,
  type CreateBookingRequest,
  type CreateBookingResponse,
  type FacilitySummary,
  type QuoteRequest,
  type SportItem,
} from './types';

export type CourtBookingContext = {
  facility: FacilitySummary | null;
  court: CourtSummary;
  sports: SportItem[];
};

const CATALOG_CACHE_TTL_MS = 60_000;

let facilitiesCache: { expiresAt: number; items: FacilitySummary[] } | null = null;
let sportsCache: { expiresAt: number; items: SportItem[] } | null = null;

export function clearBookingCatalogCache(): void {
  facilitiesCache = null;
  sportsCache = null;
}

async function getFacilitiesCatalog(forceRefresh = false): Promise<FacilitySummary[]> {
  const now = Date.now();
  if (!forceRefresh && facilitiesCache && facilitiesCache.expiresAt > now) {
    return facilitiesCache.items;
  }
  const facilitiesRaw = await request<unknown>('/facilities');
  if (!Array.isArray(facilitiesRaw)) {
    throw new ApiError(502, 'Danh sách cụm sân trả về không đúng định dạng.');
  }
  const items = facilitiesRaw.filter(isValidFacilitySummary);
  facilitiesCache = { expiresAt: now + CATALOG_CACHE_TTL_MS, items };
  return items;
}

async function getSportsCatalog(forceRefresh = false): Promise<SportItem[]> {
  const now = Date.now();
  if (!forceRefresh && sportsCache && sportsCache.expiresAt > now) {
    return sportsCache.items;
  }
  try {
    const sportsRaw = await request<unknown>('/facilities/sports');
    if (!Array.isArray(sportsRaw)) return [];
    const items = sportsRaw.filter(
      (item): item is SportItem =>
        isRecord(item) &&
        typeof item.sport_code === 'string' &&
        typeof item.name === 'string',
    );
    sportsCache = { expiresAt: now + CATALOG_CACHE_TTL_MS, items };
    return items;
  } catch {
    return sportsCache?.items ?? [];
  }
}

export async function fetchCourtBookingContext(
  facilityId: number,
  courtId: number,
  options?: { forceRefresh?: boolean },
): Promise<CourtBookingContext> {
  if (
    !Number.isSafeInteger(facilityId) ||
    facilityId <= 0 ||
    !Number.isSafeInteger(courtId) ||
    courtId <= 0
  ) {
    throw new ApiError(400, 'Mã cụm sân hoặc mã sân không hợp lệ.');
  }

  const force = Boolean(options?.forceRefresh);
  const [facilities, courtsRaw, sports] = await Promise.all([
    getFacilitiesCatalog(force),
    request<unknown>(`/facilities/${facilityId}/courts`),
    getSportsCatalog(force),
  ]);

  if (!Array.isArray(courtsRaw)) {
    throw new ApiError(502, 'Danh sách sân con trả về không đúng định dạng.');
  }

  const facility =
    facilities.find((item) => parsePositiveId(item.facility_id) === facilityId) ?? null;

  const court = courtsRaw
    .filter(isValidCourtSummary)
    .find((item) => parsePositiveId(item.court_id) === courtId);

  if (!court) {
    throw new ApiError(404, 'Không tìm thấy sân con đang hoạt động trong cụm sân này.');
  }

  return { facility, court, sports };
}

export async function fetchCourtAvailability(
  facilityId: number,
  courtId: number,
  date: string,
): Promise<CourtAvailabilityResponse> {
  if (
    !Number.isSafeInteger(facilityId) ||
    facilityId <= 0 ||
    !Number.isSafeInteger(courtId) ||
    courtId <= 0
  ) {
    throw new ApiError(400, 'Mã cụm sân hoặc mã sân không hợp lệ.');
  }
  const query = new URLSearchParams({ date }).toString();
  const data = await request<unknown>(
    `/facilities/${facilityId}/courts/${courtId}/availability?${query}`,
  );

  if (!isValidAvailabilityResponse(data)) {
    throw new ApiError(502, 'Dữ liệu lịch sân từ máy chủ không đúng định dạng.');
  }

  return data;
}

export async function requestBookingQuote(
  payload: QuoteRequest,
): Promise<{ amountNumber: number; amountRaw: number | string }> {
  if (!Number.isSafeInteger(payload.court_id) || payload.court_id <= 0) {
    throw new ApiError(400, 'Mã sân phải là số nguyên dương.');
  }

  const data = await request<unknown>('/bookings/quote', {
    method: 'POST',
    body: {
      court_id: payload.court_id,
      start_time: payload.start_time,
      end_time: payload.end_time,
    },
  });

  if (!isRecord(data)) {
    throw new ApiError(502, 'Phản hồi báo giá không đúng định dạng.');
  }

  const parsed = parseDecimalMoney(data.amount);
  if (parsed === null) {
    throw new ApiError(502, 'Giá thuê dự kiến từ máy chủ không hợp lệ.');
  }

  return {
    amountNumber: parsed,
    amountRaw:
      typeof data.amount === 'number' || typeof data.amount === 'string'
        ? data.amount
        : parsed,
  };
}

export async function submitCreateBooking(
  payload: CreateBookingRequest,
): Promise<CreateBookingResponse> {
  if (!Number.isSafeInteger(payload.court_id) || payload.court_id <= 0) {
    throw new ApiError(400, 'Mã sân phải là số nguyên dương.');
  }
  if (!Number.isFinite(payload.expected_rent) || payload.expected_rent < 0) {
    throw new ApiError(400, 'Giá thuê dự kiến không hợp lệ.');
  }

  // Tuyệt đối không tự retry khi POST tạo đơn gặp timeout/mất mạng để tránh tạo trùng đơn.
  const data = await request<unknown>('/bookings', {
    method: 'POST',
    body: {
      court_id: payload.court_id,
      start_time: payload.start_time,
      end_time: payload.end_time,
      expected_rent: payload.expected_rent,
    },
  });

  if (!isValidCreateBookingResponse(data)) {
    throw new ApiError(502, 'Máy chủ không trả về mã đơn đặt sân hợp lệ.');
  }

  return data;
}

export async function fetchBookingReceipt(
  bookingId: number,
): Promise<BookingReceiptDetail> {
  if (!Number.isSafeInteger(bookingId) || bookingId <= 0) {
    throw new ApiError(400, 'Mã đơn đặt sân không hợp lệ.');
  }

  const data = await request<unknown>(`/bookings/${bookingId}/receipt`);
  if (!isValidBookingReceipt(data)) {
    throw new ApiError(502, 'Dữ liệu chi tiết đơn từ máy chủ không hợp lệ.');
  }

  return data;
}
