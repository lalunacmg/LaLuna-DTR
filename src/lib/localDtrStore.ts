import {
  BREAK_CONFIGS,
  type BreakSlotNumber,
  type EmployeeName,
  type ShiftStatus,
  type TimeRecord,
} from '../types/dtr';
import type { AdminRecordPayload } from './dtrService';
import { getLocalDateString, getWeekdayNameFromDateStr } from './timeUtils';

const STORAGE_KEY = 'laluna_dtr_local_records_v1';
const LOCAL_OWNER_ID = 'local-terminal';

function sortRecords(list: TimeRecord[]): TimeRecord[] {
  return [...list].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return a.employee.localeCompare(b.employee);
  });
}

export function loadLocalRecords(): TimeRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortRecords(parsed as TimeRecord[]);
  } catch {
    return [];
  }
}

function persistLocalRecords(records: TimeRecord[]): TimeRecord[] {
  const sorted = sortRecords(records);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return sorted;
}

function makeLocalId(date: string, employee: EmployeeName): string {
  return `${LOCAL_OWNER_ID}_${date}_${employee.toLowerCase()}`;
}

export function localClockIn(
  employee: EmployeeName,
  nowMs: number = Date.now()
): TimeRecord[] {
  const date = getLocalDateString(new Date(nowMs));
  const day = getWeekdayNameFromDateStr(date);
  const id = makeLocalId(date, employee);
  const current = loadLocalRecords().filter((r) => r.id !== id);

  const created: TimeRecord = {
    id,
    ownerId: LOCAL_OWNER_ID,
    date,
    day,
    employee,
    status: 'working',
    loginAt: Math.round(nowMs),
    break1In: null,
    break1Out: null,
    break2In: null,
    break2Out: null,
    break3In: null,
    break3Out: null,
    breakPausedAt: null,
    break1PausedMs: 0,
    break2PausedMs: 0,
    break3PausedMs: 0,
    logoutAt: null,
  };

  return persistLocalRecords([created, ...current]);
}

export function localStartBreak(
  recordId: string,
  breakNum: BreakSlotNumber,
  nowMs: number = Date.now()
): TimeRecord[] {
  const cfg = BREAK_CONFIGS.find((b) => b.number === breakNum);
  if (!cfg) return loadLocalRecords();

  const updated: TimeRecord[] = loadLocalRecords().map((r): TimeRecord =>
    r.id === recordId
      ? {
          ...r,
          status: cfg.statusValue,
          [cfg.inField]: Math.round(nowMs),
          breakPausedAt: null,
          [cfg.pausedMsField]: 0,
        }
      : r
  );
  return persistLocalRecords(updated);
}

export function localPauseBreak(
  recordId: string,
  nowMs: number = Date.now()
): TimeRecord[] {
  const updated: TimeRecord[] = loadLocalRecords().map((r): TimeRecord =>
    r.id === recordId
      ? {
          ...r,
          breakPausedAt: Math.round(nowMs),
        }
      : r
  );
  return persistLocalRecords(updated);
}

export function localResumeBreak(
  recordId: string,
  breakNum: BreakSlotNumber,
  nowMs: number = Date.now()
): TimeRecord[] {
  const cfg = BREAK_CONFIGS.find((b) => b.number === breakNum);
  if (!cfg) return loadLocalRecords();

  const updated: TimeRecord[] = loadLocalRecords().map((r): TimeRecord => {
    if (r.id !== recordId || typeof r.breakPausedAt !== 'number') return r;
    const prevPausedMs = Math.max(0, r[cfg.pausedMsField] ?? 0);
    const addedMs = Math.max(0, Math.round(nowMs) - r.breakPausedAt);
    return {
      ...r,
      breakPausedAt: null,
      [cfg.pausedMsField]: prevPausedMs + addedMs,
    };
  });
  return persistLocalRecords(updated);
}

export function localEndBreak(
  recordId: string,
  breakNum: BreakSlotNumber,
  nowMs: number = Date.now()
): TimeRecord[] {
  const cfg = BREAK_CONFIGS.find((b) => b.number === breakNum);
  if (!cfg) return loadLocalRecords();

  const updated: TimeRecord[] = loadLocalRecords().map((r): TimeRecord => {
    if (r.id !== recordId) return r;
    const prevPausedMs = Math.max(0, r[cfg.pausedMsField] ?? 0);
    const extraMs =
      typeof r.breakPausedAt === 'number'
        ? Math.max(0, Math.round(nowMs) - r.breakPausedAt)
        : 0;
    return {
      ...r,
      status: 'working',
      [cfg.outField]: Math.round(nowMs),
      breakPausedAt: null,
      [cfg.pausedMsField]: prevPausedMs + extraMs,
    };
  });
  return persistLocalRecords(updated);
}

export function localClockOut(
  recordId: string,
  nowMs: number = Date.now()
): TimeRecord[] {
  const updated: TimeRecord[] = loadLocalRecords().map((r): TimeRecord =>
    r.id === recordId
      ? {
          ...r,
          status: 'logged_out',
          logoutAt: Math.round(nowMs),
        }
      : r
  );
  return persistLocalRecords(updated);
}

function deriveShiftStatus(p: AdminRecordPayload): ShiftStatus {
  if (p.logoutAt !== null) return 'logged_out';
  if (p.break3In !== null && p.break3Out === null) return 'on_break_3';
  if (p.break2In !== null && p.break2Out === null) return 'on_break_2';
  if (p.break1In !== null && p.break1Out === null) return 'on_break_1';
  return 'working';
}

export function localAdminSaveRecord(
  existing: TimeRecord | null,
  payload: AdminRecordPayload
): TimeRecord[] {
  const id = existing ? existing.id : makeLocalId(payload.date, payload.employee);
  const day = getWeekdayNameFromDateStr(payload.date);
  const status = deriveShiftStatus(payload);
  const isStillOnSameBreak =
    existing !== null &&
    existing.status === status &&
    (status === 'on_break_1' || status === 'on_break_2' || status === 'on_break_3');

  const nextRecord: TimeRecord = {
    id,
    ownerId: LOCAL_OWNER_ID,
    date: payload.date,
    day,
    employee: payload.employee,
    status,
    loginAt: Math.round(payload.loginAt),
    break1In: payload.break1In,
    break1Out: payload.break1Out,
    break2In: payload.break2In,
    break2Out: payload.break2Out,
    break3In: payload.break3In,
    break3Out: payload.break3Out,
    breakPausedAt: isStillOnSameBreak ? (existing.breakPausedAt ?? null) : null,
    break1PausedMs: existing?.break1PausedMs ?? 0,
    break2PausedMs: existing?.break2PausedMs ?? 0,
    break3PausedMs: existing?.break3PausedMs ?? 0,
    logoutAt: payload.logoutAt,
  };

  const others = loadLocalRecords().filter((r) => r.id !== id);
  return persistLocalRecords([nextRecord, ...others]);
}

export function localAdminDeleteRecord(recordId: string): TimeRecord[] {
  const remaining = loadLocalRecords().filter((r) => r.id !== recordId);
  return persistLocalRecords(remaining);
}

export function localClearDateRecords(targetDate: string): {
  records: TimeRecord[];
  removedCount: number;
} {
  const current = loadLocalRecords();
  const remaining = current.filter((r) => r.date !== targetDate);
  const removedCount = current.length - remaining.length;
  return {
    records: persistLocalRecords(remaining),
    removedCount,
  };
}
