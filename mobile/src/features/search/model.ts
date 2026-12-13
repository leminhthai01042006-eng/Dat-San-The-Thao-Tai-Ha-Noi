export type Sport = { sport_code: string; name: string };
export type Facility = { facility_id: number; facility_name: string; city?: string | null; latitude?: string | number | null; longitude?: string | number | null; address: string; district: string; image_url?: string | null; cancel_before_minutes?: number | null };
export type Court = { court_id: number; court_name: string; sport_type: string; price_per_hour: number | string; status: string; requires_approval: boolean | number; image_url?: string | null };
export type Result = Omit<Court, 'status'> & Facility & { rental_amount: number | string; minutes: number };
export const validId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
export const validText = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
export const validMoney = (v: unknown): v is number | string => (typeof v === 'number' || (typeof v === 'string' && /^\d+(\.\d+)?$/.test(v))) && Number.isFinite(Number(v)) && Number(v) >= 0;
export const money = (v: unknown) => validMoney(v) ? Number(v).toLocaleString('vi-VN') + ' đ' : 'Chưa có giá';
export function rows<T>(data: unknown, check: (v: any) => boolean): T[] {
  if (!Array.isArray(data) || !data.every(v => v && typeof v === 'object' && check(v))) throw new Error('Dữ liệu máy chủ không đúng định dạng.');
  return data as T[];
}
export const sportCheck = (v: Sport) => validText(v.sport_code) && validText(v.name);
export const facilityCheck = (v: Facility) => validId(v.facility_id) && validText(v.facility_name) && validText(v.address) && validText(v.district);
const courtBase = (v: Omit<Court,'status'>) => validId(v.court_id) && validText(v.court_name) && validText(v.sport_type) && validMoney(v.price_per_hour) && [0,1,true,false].includes(v.requires_approval);
export const courtCheck = (v: Court) => courtBase(v) && validText(v.status);
export const resultCheck = (v: Result) => facilityCheck(v) && courtBase(v) && validMoney(v.rental_amount) && Number.isInteger(v.minutes) && v.minutes >= 30 && v.minutes <= 720;
export function vnDate(ms = Date.now()) { const d = new Date(ms + 7 * 3600000); return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`; }
export function parseTime(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2} ([01]\d|2[0-3]):[0-5]\d$/.test(value)) return NaN;
  const ms = Date.parse(value.replace(' ','T') + ':00+07:00');
  return Number.isFinite(ms) && vnDate(ms) === value.slice(0,10) ? ms : NaN;
}
export type Filters = { start: string; end: string; sport: string; district: string; price: string };
export function searchPath(f: Filters, now = Date.now()) {
  const start = parseTime(f.start), end = parseTime(f.end), minutes = (end-start)/60000;
  if (!Number.isFinite(start) || !Number.isFinite(end)) throw new Error('Nhập ngày giờ hợp lệ theo YYYY-MM-DD HH:mm.');
  if (start <= now || minutes < 30 || minutes > 720) throw new Error('Giờ bắt đầu phải ở tương lai; thời lượng từ 30 phút đến 12 giờ.');
  if (f.price && !/^\d{1,10}$/.test(f.price)) throw new Error('Giá tối đa phải là số đồng nguyên không âm (tối đa 10 chữ số).');
  const q = new URLSearchParams({start_time:f.start,end_time:f.end});
  if (f.sport) q.set('sport_type',f.sport);
  if (f.district) q.set('district',f.district);
  if (f.price) q.set('max_price',f.price);
  return '/facilities/search?' + q.toString();
}
