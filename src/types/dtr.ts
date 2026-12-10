import type { Timestamp } from 'firebase/firestore';

export type EmployeeName = 'Jhay' | 'Bong';

export const EMPLOYEES: readonly EmployeeName[] = ['Jhay', 'Bong'] as const;

export type WeekdayName =
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday'
  | 'Sunday';

export type ShiftStatus =
  | 'working'
  | 'on_break_1'
  | 'on_break_2'
  | 'on_break_3'
  | 'logged_out';

export type BreakSlotNumber = 1 | 2 | 3;

export interface BreakConfig {
  number: BreakSlotNumber;
  label: string;
  shortLabel: string;
  limitMinutes: number;
  limitMs: number;
  limitText: string;
  inField: 'break1In' | 'break2In' | 'break3In';
  outField: 'break1Out' | 'break2Out' | 'break3Out';
  pausedMsField: 'break1PausedMs' | 'break2PausedMs' | 'break3PausedMs';
  statusValue: 'on_break_1' | 'on_break_2' | 'on_break_3';
}

export const BREAK_CONFIGS: readonly BreakConfig[] = [
  {
    number: 1,
    label: '1st Break',
    shortLabel: '1st Break',
    limitMinutes: 30,
    limitMs: 30 * 60 * 1000,
    limitText: '30 mins',
    inField: 'break1In',
    outField: 'break1Out',
    pausedMsField: 'break1PausedMs',
    statusValue: 'on_break_1',
  },
  {
    number: 2,
    label: '2nd Break',
    shortLabel: '2nd Break',
    limitMinutes: 60,
    limitMs: 60 * 60 * 1000,
    limitText: '1 hr',
    inField: 'break2In',
    outField: 'break2Out',
    pausedMsField: 'break2PausedMs',
    statusValue: 'on_break_2',
  },
  {
    number: 3,
    label: '3rd Break',
    shortLabel: '3rd Break',
    limitMinutes: 30,
    limitMs: 30 * 60 * 1000,
    limitText: '30 mins',
    inField: 'break3In',
    outField: 'break3Out',
    pausedMsField: 'break3PausedMs',
    statusValue: 'on_break_3',
  },
] as const;

export interface TimeRecord {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  day: WeekdayName;
  employee: EmployeeName;
  status: ShiftStatus;
  loginAt: number;
  break1In: number | null;
  break1Out: number | null;
  break2In: number | null;
  break2Out: number | null;
  break3In: number | null;
  break3Out: number | null;
  breakPausedAt?: number | null;
  break1PausedMs?: number;
  break2PausedMs?: number;
  break3PausedMs?: number;
  logoutAt: number | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface DtrExportRow {
  Date: string;
  Day: string;
  Employee: string;
  'Log In': string;
  '1st Break In': string;
  '1st Break Out': string;
  '2nd Break In': string;
  '2nd Break Out': string;
  '3rd Break In': string;
  '3rd Break Out': string;
  'Log Out': string;
  'Total Breaks (Hrs)': string;
  'Total Work Hrs': string;
  'Overbreak(s)': string;
}

export const EXPORT_COLUMNS: readonly (keyof DtrExportRow)[] = [
  'Date',
  'Day',
  'Employee',
  'Log In',
  '1st Break In',
  '1st Break Out',
  '2nd Break In',
  '2nd Break Out',
  '3rd Break In',
  '3rd Break Out',
  'Log Out',
  'Total Breaks (Hrs)',
  'Total Work Hrs',
  'Overbreak(s)',
] as const;
