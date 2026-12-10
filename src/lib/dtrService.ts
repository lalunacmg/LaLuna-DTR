import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import {
  BREAK_CONFIGS,
  type BreakSlotNumber,
  type EmployeeName,
  type ShiftStatus,
  type TimeRecord,
} from '../types/dtr';
import { db, handleFirestoreError, OperationType } from './firebase';
import { getLocalDateString, getWeekdayNameFromDateStr } from './timeUtils';

export const COLLECTION_NAME = 'timeRecords';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const MIN_EPOCH_MS = 1577836800000;
const MAX_EPOCH_MS = 4102444800000;

const MAX_DURATION_MS = 86_400_000;

function sanitizeEpoch(val: number | null): number | null {
  if (val === null) return null;
  if (!Number.isFinite(val)) return null;
  return Math.min(MAX_EPOCH_MS, Math.max(MIN_EPOCH_MS, Math.round(val)));
}

function sanitizeDurationMs(val: unknown): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.min(MAX_DURATION_MS, Math.max(0, Math.round(val)));
}

export function makeRecordId(
  ownerId: string,
  date: string,
  employee: EmployeeName
): string {
  const safeOwner = ownerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  const safeEmp = employee.toLowerCase();
  const id = `${safeOwner}_${date}_${safeEmp}`;
  if (!VALID_ID_REGEX.test(id)) {
    throw new Error('Invalid time record identifier.');
  }
  return id;
}

export function mapDocToTimeRecord(id: string, data: DocumentData): TimeRecord {
  return {
    id,
    ownerId: String(data.ownerId ?? ''),
    date: String(data.date ?? ''),
    day: data.day,
    employee: data.employee as EmployeeName,
    status: data.status as ShiftStatus,
    loginAt: Number(data.loginAt),
    break1In: typeof data.break1In === 'number' ? data.break1In : null,
    break1Out: typeof data.break1Out === 'number' ? data.break1Out : null,
    break2In: typeof data.break2In === 'number' ? data.break2In : null,
    break2Out: typeof data.break2Out === 'number' ? data.break2Out : null,
    break3In: typeof data.break3In === 'number' ? data.break3In : null,
    break3Out: typeof data.break3Out === 'number' ? data.break3Out : null,
    breakPausedAt:
      typeof data.breakPausedAt === 'number' ? data.breakPausedAt : null,
    break1PausedMs: sanitizeDurationMs(data.break1PausedMs),
    break2PausedMs: sanitizeDurationMs(data.break2PausedMs),
    break3PausedMs: sanitizeDurationMs(data.break3PausedMs),
    logoutAt: typeof data.logoutAt === 'number' ? data.logoutAt : null,
    createdAt: data.createdAt ?? null,
    updatedAt: data.updatedAt ?? null,
  };
}

export async function clockInEmployee(
  ownerId: string,
  employee: EmployeeName,
  nowMs: number = Date.now()
): Promise<void> {
  const date = getLocalDateString(new Date(nowMs));
  const day = getWeekdayNameFromDateStr(date);
  const recordId = makeRecordId(ownerId, date, employee);
  const path = `${COLLECTION_NAME}/${recordId}`;
  const loginAt = sanitizeEpoch(nowMs) ?? Date.now();

  try {
    await setDoc(doc(db, COLLECTION_NAME, recordId), {
      ownerId,
      date,
      day,
      employee,
      status: 'working' satisfies ShiftStatus,
      loginAt,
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function startEmployeeBreak(
  record: TimeRecord,
  breakNumber: BreakSlotNumber,
  nowMs: number = Date.now()
): Promise<void> {
  const cfg = BREAK_CONFIGS.find((b) => b.number === breakNumber);
  if (!cfg) return;

  const path = `${COLLECTION_NAME}/${record.id}`;
  const timestampMs = sanitizeEpoch(nowMs) ?? Date.now();

  try {
    await updateDoc(doc(db, COLLECTION_NAME, record.id), {
      status: cfg.statusValue,
      [cfg.inField]: timestampMs,
      breakPausedAt: null,
      [cfg.pausedMsField]: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function pauseEmployeeBreak(
  record: TimeRecord,
  nowMs: number = Date.now()
): Promise<void> {
  const path = `${COLLECTION_NAME}/${record.id}`;
  const timestampMs = sanitizeEpoch(nowMs) ?? Date.now();

  try {
    await updateDoc(doc(db, COLLECTION_NAME, record.id), {
      breakPausedAt: timestampMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resumeEmployeeBreak(
  record: TimeRecord,
  breakNumber: BreakSlotNumber,
  nowMs: number = Date.now()
): Promise<void> {
  const cfg = BREAK_CONFIGS.find((b) => b.number === breakNumber);
  if (!cfg || typeof record.breakPausedAt !== 'number') return;

  const path = `${COLLECTION_NAME}/${record.id}`;
  const timestampMs = sanitizeEpoch(nowMs) ?? Date.now();
  const prevPausedMs = sanitizeDurationMs(record[cfg.pausedMsField]);
  const addedPauseMs = Math.max(0, timestampMs - record.breakPausedAt);
  const nextPausedMs = sanitizeDurationMs(prevPausedMs + addedPauseMs);

  try {
    await updateDoc(doc(db, COLLECTION_NAME, record.id), {
      breakPausedAt: null,
      [cfg.pausedMsField]: nextPausedMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function endEmployeeBreak(
  record: TimeRecord,
  breakNumber: BreakSlotNumber,
  nowMs: number = Date.now()
): Promise<void> {
  const cfg = BREAK_CONFIGS.find((b) => b.number === breakNumber);
  if (!cfg) return;

  const path = `${COLLECTION_NAME}/${record.id}`;
  const timestampMs = sanitizeEpoch(nowMs) ?? Date.now();
  const prevPausedMs = sanitizeDurationMs(record[cfg.pausedMsField]);
  const extraPausedMs =
    typeof record.breakPausedAt === 'number'
      ? Math.max(0, timestampMs - record.breakPausedAt)
      : 0;
  const finalPausedMs = sanitizeDurationMs(prevPausedMs + extraPausedMs);

  try {
    await updateDoc(doc(db, COLLECTION_NAME, record.id), {
      status: 'working' satisfies ShiftStatus,
      [cfg.outField]: timestampMs,
      breakPausedAt: null,
      [cfg.pausedMsField]: finalPausedMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clockOutEmployee(
  record: TimeRecord,
  nowMs: number = Date.now()
): Promise<void> {
  const path = `${COLLECTION_NAME}/${record.id}`;
  const timestampMs = sanitizeEpoch(nowMs) ?? Date.now();

  try {
    await updateDoc(doc(db, COLLECTION_NAME, record.id), {
      status: 'logged_out' satisfies ShiftStatus,
      logoutAt: timestampMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchOwnerRecords(
  ownerId: string,
  maxDocs: number = 500
): Promise<TimeRecord[]> {
  try {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('ownerId', '==', ownerId),
      limit(maxDocs)
    );
    const snap = await getDocs(q);
    const records: TimeRecord[] = [];
    snap.forEach((docSnap) => {
      records.push(mapDocToTimeRecord(docSnap.id, docSnap.data()));
    });
    return records.sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return a.employee.localeCompare(b.employee);
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
}

export interface AdminRecordPayload {
  date: string;
  employee: EmployeeName;
  loginAt: number;
  break1In: number | null;
  break1Out: number | null;
  break2In: number | null;
  break2Out: number | null;
  break3In: number | null;
  break3Out: number | null;
  logoutAt: number | null;
}

function deriveShiftStatus(p: AdminRecordPayload): ShiftStatus {
  if (p.logoutAt !== null) return 'logged_out';
  if (p.break3In !== null && p.break3Out === null) return 'on_break_3';
  if (p.break2In !== null && p.break2Out === null) return 'on_break_2';
  if (p.break1In !== null && p.break1Out === null) return 'on_break_1';
  return 'working';
}

export async function adminSaveRecord(
  ownerId: string,
  existingRecord: TimeRecord | null,
  payload: AdminRecordPayload
): Promise<void> {
  if (!VALID_DATE_REGEX.test(payload.date)) {
    throw new Error('Date must use YYYY-MM-DD format.');
  }

  const day = getWeekdayNameFromDateStr(payload.date);
  const status = deriveShiftStatus(payload);
  const loginAt = sanitizeEpoch(payload.loginAt);
  if (loginAt === null) {
    throw new Error('A valid Log In time is required.');
  }

  const isStillOnSameBreak =
    existingRecord !== null &&
    existingRecord.status === status &&
    (status === 'on_break_1' || status === 'on_break_2' || status === 'on_break_3');

  const sanitized = {
    day,
    status,
    loginAt,
    break1In: sanitizeEpoch(payload.break1In),
    break1Out: sanitizeEpoch(payload.break1Out),
    break2In: sanitizeEpoch(payload.break2In),
    break2Out: sanitizeEpoch(payload.break2Out),
    break3In: sanitizeEpoch(payload.break3In),
    break3Out: sanitizeEpoch(payload.break3Out),
    breakPausedAt: isStillOnSameBreak
      ? sanitizeEpoch(existingRecord.breakPausedAt ?? null)
      : null,
    break1PausedMs: sanitizeDurationMs(existingRecord?.break1PausedMs),
    break2PausedMs: sanitizeDurationMs(existingRecord?.break2PausedMs),
    break3PausedMs: sanitizeDurationMs(existingRecord?.break3PausedMs),
    logoutAt: sanitizeEpoch(payload.logoutAt),
  };

  if (existingRecord) {
    const path = `${COLLECTION_NAME}/${existingRecord.id}`;
    try {
      await updateDoc(doc(db, COLLECTION_NAME, existingRecord.id), {
        ...sanitized,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  } else {
    const recordId = makeRecordId(ownerId, payload.date, payload.employee);
    const path = `${COLLECTION_NAME}/${recordId}`;
    try {
      await setDoc(doc(db, COLLECTION_NAME, recordId), {
        ownerId,
        date: payload.date,
        employee: payload.employee,
        ...sanitized,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
  }
}

export async function adminDeleteRecord(recordId: string): Promise<void> {
  const path = `${COLLECTION_NAME}/${recordId}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, recordId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminClearDateRecords(
  records: TimeRecord[],
  targetDate: string
): Promise<number> {
  const matching = records.filter((rec) => rec.date === targetDate);
  for (const rec of matching) {
    await adminDeleteRecord(rec.id);
  }
  return matching.length;
}
