import { parseDecimalMoney, toBooleanFlag, type OccupiedInterval } from './types';

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const SLOT_STEP_MINUTES = 30;
const SLOT_STEP_MS = SLOT_STEP_MINUTES * 60 * 1000;
export const MIN_BOOKING_MINUTES = 30;
export const MAX_BOOKING_MINUTES = 720;

const WEEKDAYS_SHORT_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
const WEEKDAYS_LONG_VI = [
  'Chủ nhật',
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
];

const SPORT_LABELS_VI: Record<string, string> = {
  BADMINTON: 'Cầu lông',
  PICKLEBALL: 'Pickleball',
  TABLE_TENNIS: 'Bóng bàn',
  VOLLEYBALL: 'Bóng chuyền',
  TENNIS: 'Quần vợt',
  FOOTBALL: 'Bóng đá',
  SOCCER: 'Bóng đá',
  BASKETBALL: 'Bóng rổ',
};

export type DateChipOption = {
  date: string;
  dayMonth: string;
  weekdayShort: string;
  fullLabel: string;
  badge: string | null;
};

export type SlotState = 'available' | 'occupied' | 'past';

export type TimeSlotItem = {
  index: number;
  startMs: number;
  endMs: number;
  startDateTime: string;
  endDateTime: string;
  startClock: string;
  endClock: string;
  isNextDayStart: boolean;
  isNextDayEnd: boolean;
  state: SlotState;
};

export type QuickDurationOption = {
  minutes: number;
  label: string;
  endDateTime: string | null;
  available: boolean;
};

export type ParsedOccupiedRange = {
  startMs: number;
  endMs: number;
  label: string;
};

function pad2(num: number): string {
  return String(num).padStart(2, '0');
}

export function getVnDateString(epochMs = Date.now()): string {
  const shifted = new Date(epochMs + VN_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = pad2(shifted.getUTCMonth() + 1);
  const day = pad2(shifted.getUTCDate());
  return `${year}-${month}-${day}`;
}

export function getVnDateTimeString(epochMs = Date.now()): string {
  const shifted = new Date(epochMs + VN_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = pad2(shifted.getUTCMonth() + 1);
  const day = pad2(shifted.getUTCDate());
  const hour = pad2(shifted.getUTCHours());
  const minute = pad2(shifted.getUTCMinutes());
  return `${year}-${month}-${day} ${hour}:${minute}`;
}

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    !Number.isNaN(dt.getTime()) &&
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() + 1 === m &&
    dt.getUTCDate() === d
  );
}

export function addVnDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function parseVnDateTime(value: string | null | undefined): number | null {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = /^(\d{4}-\d{2}-\d{2})[ T]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(trimmed);
  if (!match) return null;
  const [, datePart, hh, mm, ss] = match;
  if (!isValidDateString(datePart)) return null;
  const ms = Date.parse(`${datePart}T${hh}:${mm}:${ss ?? '00'}+07:00`);
  if (!Number.isFinite(ms)) return null;
  if (getVnDateString(ms) !== datePart) return null;
  return ms;
}

export function extractClockHHmm(value: string | null | undefined): string | null {
  if (!value || typeof value !== 'string') return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/.exec(value.trim());
  if (!match) return null;
  return `${match[1]}:${match[2]}`;
}

/**
 * Kiểm tra xem tại thời điểm nowMs (sau 00:00), sân qua đêm có đang còn trong ca vận hành của ngày hôm qua không.
 * Ví dụ: sân mở 22:00 đóng 02:00 (is_overnight = 1), lúc 00:30 thì các khung 00:30-02:00 thuộc ngày vận hành hôm qua.
 */
export function getOvernightYesterdayState(params: {
  nowMs?: number;
  openTime?: string | null;
  closeTime?: string | null;
  isOvernight?: boolean | number;
}): {
  hasActiveOvernightShift: boolean;
  yesterdayDate: string;
  todayDate: string;
} {
  const nowMs = params.nowMs ?? Date.now();
  const nowVn = getVnDateTimeString(nowMs);
  const todayDate = nowVn.slice(0, 10);
  const nowClock = nowVn.slice(11, 16);
  const yesterdayDate = addVnDays(todayDate, -1);

  if (!toBooleanFlag(params.isOvernight)) {
    return { hasActiveOvernightShift: false, yesterdayDate, todayDate };
  }

  const openHHmm = extractClockHHmm(params.openTime);
  const closeHHmm = extractClockHHmm(params.closeTime);
  if (!openHHmm || !closeHHmm) {
    return { hasActiveOvernightShift: false, yesterdayDate, todayDate };
  }

  // Ca hôm qua kéo dài tới todayDate + closeHHmm (còn ít nhất 30 phút để đặt)
  const closeTodayMs = parseVnDateTime(`${todayDate} ${closeHHmm}`);
  const stillBeforeClose =
    nowClock < openHHmm &&
    closeTodayMs !== null &&
    nowMs + MIN_BOOKING_MINUTES * 60_000 <= closeTodayMs;

  return {
    hasActiveOvernightShift: stillBeforeClose,
    yesterdayDate,
    todayDate,
  };
}

export function getMinAllowedOperatingDate(params: {
  nowMs?: number;
  openTime?: string | null;
  closeTime?: string | null;
  isOvernight?: boolean | number;
}): string {
  const state = getOvernightYesterdayState(params);
  return state.hasActiveOvernightShift ? state.yesterdayDate : state.todayDate;
}

/**
 * Tương đương sp_calc_booking_date trong MySQL:
 * Nếu sân qua đêm (is_overnight = 1) và giờ bắt đầu < open_time, ngày vận hành = ngày lịch - 1 ngày.
 */
export function deriveOperatingDateFromStart(
  startDateTime: string,
  options?: {
    openTime?: string | null;
    isOvernight?: boolean | number;
  },
): string | null {
  const ms = parseVnDateTime(startDateTime);
  if (ms === null) return null;
  const normalized = getVnDateTimeString(ms);
  const datePart = normalized.slice(0, 10);
  const clockPart = normalized.slice(11, 16);

  if (toBooleanFlag(options?.isOvernight)) {
    const openHHmm = extractClockHHmm(options?.openTime);
    if (openHHmm && clockPart < openHHmm) {
      return addVnDays(datePart, -1);
    }
  }
  return datePart;
}

export function buildUpcomingDates(
  count = 14,
  options?: {
    nowMs?: number;
    includeOvernightYesterday?: boolean;
  },
): DateChipOption[] {
  const nowMs = options?.nowMs ?? Date.now();
  const today = getVnDateString(nowMs);
  const items: DateChipOption[] = [];

  const startOffset = options?.includeOvernightYesterday ? -1 : 0;

  for (let offset = startOffset; offset < count; offset += 1) {
    const date = addVnDays(today, offset);
    const [y, m, d] = date.split('-').map(Number);
    const utcNoon = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
    const dow = utcNoon.getUTCDay();
    const dayMonth = `${pad2(d)}/${pad2(m)}`;
    const badge =
      offset === -1
        ? 'Ca đêm qua'
        : offset === 0
          ? 'Hôm nay'
          : offset === 1
            ? 'Ngày mai'
            : null;
    items.push({
      date,
      dayMonth,
      weekdayShort: WEEKDAYS_SHORT_VI[dow],
      fullLabel: `${WEEKDAYS_LONG_VI[dow]}, ${dayMonth}/${y}`,
      badge,
    });
  }

  return items;
}

export function computeTimeSlots(params: {
  date: string;
  openTime: string;
  closeTime: string;
  isOvernight: boolean | number;
  occupied: OccupiedInterval[];
  nowMs?: number;
}): {
  slots: TimeSlotItem[];
  operatingWindowLabel: string;
  parsedOccupied: ParsedOccupiedRange[];
} {
  const { date, openTime, closeTime, isOvernight, occupied, nowMs = Date.now() } = params;
  const openHHmm = extractClockHHmm(openTime) ?? '05:00';
  const closeHHmm = extractClockHHmm(closeTime) ?? '23:30';
  const overnight = toBooleanFlag(isOvernight);
  const closeDate = overnight ? addVnDays(date, 1) : date;

  const openMs = parseVnDateTime(`${date} ${openHHmm}`);
  const closeMs = parseVnDateTime(`${closeDate} ${closeHHmm}`);

  const operatingWindowLabel = overnight
    ? `${openHHmm} (${formatDayMonth(date)}) – ${closeHHmm} hôm sau (${formatDayMonth(closeDate)})`
    : `${openHHmm} – ${closeHHmm}`;

  const parsedOccupied: ParsedOccupiedRange[] = occupied
    .map((item) => {
      const sMs = parseVnDateTime(item.start_time);
      const eMs = parseVnDateTime(item.end_time);
      if (sMs === null || eMs === null || eMs <= sMs) return null;
      const startClock = getVnDateTimeString(sMs).slice(11, 16);
      const endClock = getVnDateTimeString(eMs).slice(11, 16);
      const endNextDay = getVnDateString(eMs) !== date;
      const startNextDay = getVnDateString(sMs) !== date;
      const label = `${startClock}${startNextDay ? ' (+1)' : ''} – ${endClock}${endNextDay ? ' (+1)' : ''}`;
      return { startMs: sMs, endMs: eMs, label };
    })
    .filter((item): item is ParsedOccupiedRange => item !== null)
    .sort((a, b) => a.startMs - b.startMs);

  if (openMs === null || closeMs === null || closeMs <= openMs) {
    return { slots: [], operatingWindowLabel, parsedOccupied };
  }

  const slots: TimeSlotItem[] = [];
  let cursor = openMs;
  let idx = 0;

  while (cursor + SLOT_STEP_MS <= closeMs) {
    const endMs = cursor + SLOT_STEP_MS;
    const startDateTime = getVnDateTimeString(cursor);
    const endDateTime = getVnDateTimeString(endMs);
    const isOccupied = parsedOccupied.some(
      (occ) => cursor < occ.endMs && endMs > occ.startMs,
    );
    const isPast = cursor <= nowMs + 30_000;

    const state: SlotState = isOccupied ? 'occupied' : isPast ? 'past' : 'available';

    slots.push({
      index: idx,
      startMs: cursor,
      endMs,
      startDateTime,
      endDateTime,
      startClock: startDateTime.slice(11, 16),
      endClock: endDateTime.slice(11, 16),
      isNextDayStart: startDateTime.slice(0, 10) !== date,
      isNextDayEnd: endDateTime.slice(0, 10) !== date,
      state,
    });

    cursor = endMs;
    idx += 1;
  }

  return { slots, operatingWindowLabel, parsedOccupied };
}

export function doesRangeOverlapOccupied(
  startMs: number,
  endMs: number,
  parsedOccupied: ParsedOccupiedRange[],
): boolean {
  return parsedOccupied.some((occ) => startMs < occ.endMs && endMs > occ.startMs);
}

export function buildQuickDurations(
  slots: TimeSlotItem[],
  startSlotIndex: number | null,
): QuickDurationOption[] {
  const candidates = [
    { minutes: 30, label: '30 phút' },
    { minutes: 60, label: '1 giờ' },
    { minutes: 90, label: '1.5 giờ' },
    { minutes: 120, label: '2 giờ' },
    { minutes: 180, label: '3 giờ' },
  ];

  if (startSlotIndex === null || startSlotIndex < 0 || startSlotIndex >= slots.length) {
    return candidates.map((c) => ({ ...c, endDateTime: null, available: false }));
  }

  return candidates.map((c) => {
    const stepCount = c.minutes / SLOT_STEP_MINUTES;
    const endSlotIdx = startSlotIndex + stepCount - 1;
    if (endSlotIdx >= slots.length) {
      return { ...c, endDateTime: null, available: false };
    }
    for (let i = startSlotIndex; i <= endSlotIdx; i += 1) {
      if (slots[i].state !== 'available') {
        return { ...c, endDateTime: null, available: false };
      }
    }
    return {
      ...c,
      endDateTime: slots[endSlotIdx].endDateTime,
      available: true,
    };
  });
}

export function validateBookingSlotInput(
  startTime: string,
  endTime: string,
  nowMs = Date.now(),
): { ok: true; startMs: number; endMs: number; durationMinutes: number } | { ok: false; error: string } {
  const sTrim = startTime.trim();
  const eTrim = endTime.trim();

  if (!/^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/.test(sTrim) ||
      !/^\d{4}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/.test(eTrim)) {
    return {
      ok: false,
      error: 'Nhập thời gian đúng định dạng YYYY-MM-DD HH:mm (theo giờ Việt Nam).',
    };
  }

  const startMs = parseVnDateTime(sTrim);
  const endMs = parseVnDateTime(eTrim);
  if (startMs === null || endMs === null) {
    return {
      ok: false,
      error: 'Ngày hoặc giờ đã chọn không hợp lệ.',
    };
  }

  if (endMs <= startMs) {
    return {
      ok: false,
      error: 'Giờ kết thúc phải sau giờ bắt đầu.',
    };
  }

  if (startMs <= nowMs) {
    return {
      ok: false,
      error: 'Giờ bắt đầu phải nằm ở tương lai.',
    };
  }

  const durationMinutes = Math.round((endMs - startMs) / 60_000);
  if (durationMinutes < MIN_BOOKING_MINUTES || durationMinutes > MAX_BOOKING_MINUTES) {
    return {
      ok: false,
      error: 'Thời lượng thuê sân phải từ 30 phút đến 12 giờ (720 phút).',
    };
  }

  return { ok: true, startMs, endMs, durationMinutes };
}

export function formatDayMonth(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) return dateStr;
  return `${match[3]}/${match[2]}`;
}

export function formatDateVi(value: string | null | undefined): string {
  if (!value) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value.trim());
  if (!match) return value;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day), 12, 0, 0));
  const weekday = Number.isNaN(date.getTime()) ? '' : `${WEEKDAYS_LONG_VI[date.getUTCDay()]}, `;
  return `${weekday}${day}/${month}/${year}`;
}

export function formatDateTimeVi(value: string | null | undefined): string {
  if (!value) return '—';
  const ms = parseVnDateTime(value);
  if (ms === null) return value;
  const vn = getVnDateTimeString(ms);
  const [d, t] = vn.split(' ');
  const [y, m, day] = d.split('-');
  return `${t} · ${day}/${m}/${y}`;
}

export function formatTimeRangeVi(startTime: string | null | undefined, endTime: string | null | undefined): string {
  if (!startTime || !endTime) return '—';
  const sMs = parseVnDateTime(startTime);
  const eMs = parseVnDateTime(endTime);
  if (sMs === null || eMs === null) return `${startTime} – ${endTime}`;
  const sText = getVnDateTimeString(sMs);
  const eText = getVnDateTimeString(eMs);
  const sameDay = sText.slice(0, 10) === eText.slice(0, 10);
  if (sameDay) {
    return `${sText.slice(11, 16)} – ${eText.slice(11, 16)}`;
  }
  return `${sText.slice(11, 16)} (${formatDayMonth(sText)}) – ${eText.slice(11, 16)} (${formatDayMonth(eText)})`;
}

export function formatDurationVi(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '—';
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  if (hours > 0 && rem > 0) return `${hours} giờ ${rem} phút`;
  if (hours > 0) return `${hours} giờ`;
  return `${rem} phút`;
}

export function formatDurationFromRange(
  startTime: string | null | undefined,
  endTime: string | null | undefined,
): string | null {
  const sMs = parseVnDateTime(startTime);
  const eMs = parseVnDateTime(endTime);
  if (sMs === null || eMs === null || eMs <= sMs) return null;
  return formatDurationVi(Math.round((eMs - sMs) / 60_000));
}

export function formatMoneyVnd(value: unknown): string {
  const amount = parseDecimalMoney(value);
  if (amount === null) return 'Chưa có giá';
  const isWhole = Number.isInteger(amount);
  const formatted = isWhole
    ? String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
    : amount.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `${formatted} đ`;
}

export function formatCancelPolicyVi(minutes: number | null | undefined): string | null {
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 0) return null;
  if (minutes === 0) return 'Được hủy miễn phí trước giờ bắt đầu';
  if (minutes % 60 === 0) return `Hủy đơn trước giờ chơi tối thiểu ${minutes / 60} giờ`;
  return `Hủy đơn trước giờ chơi tối thiểu ${minutes} phút`;
}

export function getSportLabelVi(
  sportCode: string | null | undefined,
  sportsCatalog?: Array<{ sport_code: string; name: string }>,
): string {
  if (!sportCode) return 'Thể thao';
  const matched = sportsCatalog?.find(
    (item) => item.sport_code.toUpperCase() === sportCode.toUpperCase(),
  );
  if (matched) return matched.name;
  return SPORT_LABELS_VI[sportCode.toUpperCase()] ?? sportCode;
}

export function isHoldExpiredNow(holdExpiresAt: string | null | undefined, nowMs = Date.now()): boolean {
  const ms = parseVnDateTime(holdExpiresAt);
  if (ms === null) return false;
  return ms <= nowMs;
}
