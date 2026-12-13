import { request } from '@/core/api';
import { rows, sportCheck, facilityCheck, courtCheck, resultCheck, type Sport, type Facility, type Court, type Result } from './model';
export const sports = async () => rows<Sport>(await request<unknown>('/facilities/sports'), sportCheck);
export const facilities = async () => rows<Facility>(await request<unknown>('/facilities'), facilityCheck);
export const courts = async (id: string) => rows<Court>(await request<unknown>(`/facilities/${id}/courts`), courtCheck);
export const search = async (path: string) => rows<Result>(await request<unknown>(path), resultCheck);
