import {
  BREAK_CONFIGS,
  type BreakConfig,
  type TimeRecord,
  type WeekdayName,
} from '../types/dtr';

const WEEKDAYS: readonly WeekdayName[] = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getOffsetDateString(daysOffset: number, baseDate: Date = new Date()): string {
  const copy = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  copy.setDate(copy.getDate() + daysOffset);
  return getLocalDateString(copy);
}

export function getMonthStartDateString(baseDate: Date = new Date()): string {
  return `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}-01`;
}

export function getWeekdayNameFromDateStr(dateStr: string): WeekdayName {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return WEEKDAYS[new Date().getDay()];
  }
  const localDate = new Date(parts[0], parts[1] - 1, parts[2]);
  return WEEKDAYS[localDate.getDay()];
}

export function formatMainClock(date: Date): {
  hoursMinutesSeconds: string;
  period: string;
  weekday: string;
  fullDate: string;
} {
  const rawHours = date.getHours();
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const hours12 = rawHours % 12 || 12;
  const hh = String(hours12).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');

  const weekday = WEEKDAYS[date.getDay()];
  const fullDate = date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  return {
    hoursMinutesSeconds: `${hh}:${mm}:${ss}`,
    period,
    weekday,
    fullDate,
  };
}

export function formatTimestamp12h(ms: number | null | undefined): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const rawHours = d.getHours();
  const period = rawHours >= 12 ? 'PM' : 'AM';
  const hours12 = rawHours % 12 || 12;
  const hh = String(hours12).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm} ${period}`;
}

export function formatTimerClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  if (hours > 0) {
    return `${hours}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function formatDurationCompact(ms: number): string {
  if (ms <= 0) return '0m';
  const totalMinutes = Math.round(ms / 60000);
  if (totalMinutes < 1) return '<1m';
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function getActiveBreakConfig(record: TimeRecord | null): BreakConfig | null {
  if (!record) return null;
  return BREAK_CONFIGS.find((cfg) => cfg.statusValue === record.status) ?? null;
}

export function isActiveBreakPaused(record: TimeRecord | null): boolean {
  if (!record) return false;
  return (
    getActiveBreakConfig(record) !== null &&
    typeof record.breakPausedAt === 'number' &&
    Number.isFinite(record.breakPausedAt)
  );
}

/**
 * Returns the effective break duration in milliseconds for a given break slot,
 * excluding any paused intervals when the employee returned to work temporarily.
 */
export function getBreakEffectiveMs(
  record: TimeRecord,
  cfg: BreakConfig,
  nowMs?: number
): number {
  const start = record[cfg.inField];
  const end = record[cfg.outField];
  const storedPausedMs =
    typeof record[cfg.pausedMsField] === 'number' &&
    Number.isFinite(record[cfg.pausedMsField])
      ? Math.max(0, record[cfg.pausedMsField]!)
      : 0;

  if (typeof start === 'number' && typeof end === 'number') {
    return Math.max(0, end - start - storedPausedMs);
  }

  if (
    typeof start === 'number' &&
    end === null &&
    record.status === cfg.statusValue
  ) {
    if (
      typeof record.breakPausedAt === 'number' &&
      Number.isFinite(record.breakPausedAt)
    ) {
      return Math.max(0, record.breakPausedAt - start - storedPausedMs);
    }
    if (nowMs !== undefined) {
      return Math.max(0, nowMs - start - storedPausedMs);
    }
  }

  return 0;
}

export function getCompletedBreakMs(record: TimeRecord): number {
  let total = 0;
  for (const cfg of BREAK_CONFIGS) {
    const start = record[cfg.inField];
    const end = record[cfg.outField];
    if (typeof start === 'number' && typeof end === 'number' && end > start) {
      total += getBreakEffectiveMs(record, cfg);
    }
  }
  return total;
}

export function getLiveTotalBreakMs(record: TimeRecord, nowMs: number): number {
  let total = 0;
  for (const cfg of BREAK_CONFIGS) {
    const start = record[cfg.inField];
    const end = record[cfg.outField];
    if (typeof start === 'number' && typeof end === 'number' && end > start) {
      total += getBreakEffectiveMs(record, cfg);
    } else if (
      typeof start === 'number' &&
      end === null &&
      record.status === cfg.statusValue
    ) {
      total += getBreakEffectiveMs(record, cfg, nowMs);
    }
  }
  return total;
}

export function getCompletedBreakHours(record: TimeRecord): number {
  const ms = getCompletedBreakMs(record);
  return Math.round((ms / 3_600_000) * 100) / 100;
}

export function getCompletedWorkHours(record: TimeRecord): number | null {
  if (record.logoutAt === null || record.logoutAt <= record.loginAt) {
    return null;
  }
  const grossMs = record.logoutAt - record.loginAt;
  const breakMs = getCompletedBreakMs(record);
  const netMs = Math.max(0, grossMs - breakMs);
  return Math.round((netMs / 3_600_000) * 100) / 100;
}

export function getLiveWorkMs(record: TimeRecord, nowMs: number): number {
  const endPoint = record.logoutAt ?? nowMs;
  const grossMs = Math.max(0, endPoint - record.loginAt);
  const breakMs = getLiveTotalBreakMs(record, nowMs);
  return Math.max(0, grossMs - breakMs);
}

export interface OverbreakDetail {
  breakNumber: 1 | 2 | 3;
  label: string;
  limitMs: number;
  actualMs: number;
  overMs: number;
  overLabel: string;
  isActive: boolean;
}

export function formatOverDuration(overMs: number): string {
  const totalSeconds = Math.max(1, Math.floor(overMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hours > 0) return `+${hours}h ${mins}m`;
  if (mins > 0) return `+${mins}m`;
  return `+${secs}s`;
}

export function getOverbreakDetails(
  record: TimeRecord,
  nowMs?: number
): OverbreakDetail[] {
  const details: OverbreakDetail[] = [];
  for (const cfg of BREAK_CONFIGS) {
    const start = record[cfg.inField];
    const end = record[cfg.outField];
    if (typeof start === 'number' && typeof end === 'number') {
      const actualMs = getBreakEffectiveMs(record, cfg);
      if (actualMs > cfg.limitMs) {
        const overMs = actualMs - cfg.limitMs;
        details.push({
          breakNumber: cfg.number,
          label: cfg.label,
          limitMs: cfg.limitMs,
          actualMs,
          overMs,
          overLabel: formatOverDuration(overMs),
          isActive: false,
        });
      }
    } else if (
      nowMs !== undefined &&
      typeof start === 'number' &&
      end === null &&
      record.status === cfg.statusValue
    ) {
      const actualMs = getBreakEffectiveMs(record, cfg, nowMs);
      if (actualMs > cfg.limitMs) {
        const overMs = actualMs - cfg.limitMs;
        details.push({
          breakNumber: cfg.number,
          label: cfg.label,
          limitMs: cfg.limitMs,
          actualMs,
          overMs,
          overLabel: formatOverDuration(overMs),
          isActive: true,
        });
      }
    }
  }
  return details;
}

export function getBreakOverbreakMap(
  record: TimeRecord,
  nowMs?: number
): Partial<Record<1 | 2 | 3, OverbreakDetail>> {
  const map: Partial<Record<1 | 2 | 3, OverbreakDetail>> = {};
  for (const item of getOverbreakDetails(record, nowMs)) {
    map[item.breakNumber] = item;
  }
  return map;
}

export function formatOverbreakSummaryTag(
  record: TimeRecord,
  nowMs?: number
): string {
  const details = getOverbreakDetails(record, nowMs);
  if (details.length === 0) return 'None';
  return details
    .map(
      (d) =>
        `OVERBREAK: ${d.label} (${d.overLabel}${d.isActive ? ' active' : ''})`
    )
    .join('; ');
}

export function countOverLimitBreaks(record: TimeRecord, nowMs?: number): number {
  return getOverbreakDetails(record, nowMs).length;
}

export function msToTimeInputValue(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return '';
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function dateAndTimeInputToMs(dateStr: string, timeStr: string): number | null {
  if (!timeStr.trim()) return null;
  const dateParts = dateStr.split('-').map(Number);
  const timeParts = timeStr.split(':').map(Number);
  if (
    dateParts.length !== 3 ||
    timeParts.length < 2 ||
    dateParts.some(Number.isNaN) ||
    timeParts.some(Number.isNaN)
  ) {
    return null;
  }
  const d = new Date(
    dateParts[0],
    dateParts[1] - 1,
    dateParts[2],
    timeParts[0],
    timeParts[1],
    0,
    0
  );
  const ms = d.getTime();
  return Number.isFinite(ms) ? ms : null;
}
