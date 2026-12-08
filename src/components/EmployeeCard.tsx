import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Coffee,
  LogIn,
  LogOut,
  Play,
  Square,
} from 'lucide-react';
import {
  BREAK_CONFIGS,
  type BreakSlotNumber,
  type EmployeeName,
  type TimeRecord,
} from '../types/dtr';
import {
  formatDurationCompact,
  formatOverDuration,
  formatTimerClock,
  formatTimestamp12h,
  getActiveBreakConfig,
  getBreakOverbreakMap,
  getCompletedBreakHours,
  getCompletedWorkHours,
  getLiveWorkMs,
  getOverbreakDetails,
} from '../lib/timeUtils';

interface EmployeeCardProps {
  employee: EmployeeName;
  record: TimeRecord | null;
  nowMs: number;
  busyAction: string | null;
  onClockIn: (employee: EmployeeName) => Promise<void>;
  onStartBreak: (record: TimeRecord, breakNum: BreakSlotNumber) => Promise<void>;
  onEndBreak: (record: TimeRecord, breakNum: BreakSlotNumber) => Promise<void>;
  onClockOut: (record: TimeRecord) => Promise<void>;
}

function getStatusMeta(
  record: TimeRecord | null,
  isActiveOverbreak: boolean
): {
  label: string;
  toneClass: string;
} {
  if (!record) {
    return { label: 'Not Logged In', toneClass: 'text-[#8E8E93]' };
  }
  if (isActiveOverbreak) {
    return { label: 'OVERBREAK', toneClass: 'text-[#FF453A]' };
  }
  switch (record.status) {
    case 'working':
      return { label: 'On Duty', toneClass: 'text-[#22C55E]' };
    case 'on_break_1':
      return { label: 'On 1st Break', toneClass: 'text-[#F5D061]' };
    case 'on_break_2':
      return { label: 'On 2nd Break', toneClass: 'text-[#F5D061]' };
    case 'on_break_3':
      return { label: 'On 3rd Break', toneClass: 'text-[#F5D061]' };
    case 'logged_out':
      return { label: 'Shift Completed', toneClass: 'text-[#A1A1AA]' };
  }
}

export function EmployeeCard({
  employee,
  record,
  nowMs,
  busyAction,
  onClockIn,
  onStartBreak,
  onEndBreak,
  onClockOut,
}: EmployeeCardProps) {
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    setConfirmLogout(false);
  }, [record?.status, record?.id]);

  const activeBreak = getActiveBreakConfig(record);
  const isLoggedIn = record !== null;
  const isLoggedOut = record?.status === 'logged_out';
  const isOnBreak = activeBreak !== null;

  const isBusyForEmployee =
    busyAction !== null && busyAction.startsWith(`${employee}:`);

  let activeBreakElapsedMs = 0;
  let activeBreakRemainingMs = 0;
  let activeBreakOverMs = 0;
  let activeBreakProgressPct = 0;
  let isBreakOverLimit = false;

  if (record && activeBreak) {
    const startMs = record[activeBreak.inField];
    if (typeof startMs === 'number') {
      activeBreakElapsedMs = Math.max(0, nowMs - startMs);
      if (activeBreakElapsedMs > activeBreak.limitMs) {
        isBreakOverLimit = true;
        activeBreakOverMs = activeBreakElapsedMs - activeBreak.limitMs;
        activeBreakProgressPct = 100;
      } else {
        activeBreakRemainingMs = activeBreak.limitMs - activeBreakElapsedMs;
        activeBreakProgressPct = Math.min(
          100,
          (activeBreakElapsedMs / activeBreak.limitMs) * 100
        );
      }
    }
  }

  const statusMeta = getStatusMeta(record, isBreakOverLimit);
  const overbreakMap = record ? getBreakOverbreakMap(record, nowMs) : {};
  const totalOverbreaks = record ? getOverbreakDetails(record, nowMs).length : 0;

  const liveWorkMs = record ? getLiveWorkMs(record, nowMs) : 0;
  const completedBreakHrs = record ? getCompletedBreakHours(record) : 0;
  const completedWorkHrs = record ? getCompletedWorkHours(record) : null;

  return (
    <article
      aria-label={`${employee} daily time record`}
      className={`relative h-full rounded-[22px] sm:rounded-[26px] p-3.5 sm:p-5 md:p-6 flex flex-col min-w-0 border transition-colors ${
        isBreakOverLimit
          ? 'bg-[#160D0D] border-[#FF453A]/50 shadow-[0_8px_28px_rgba(255,69,58,0.12)]'
          : 'bg-[#111113] border-white/[0.08] shadow-[0_6px_24px_rgba(0,0,0,0.35)]'
      }`}
    >
      {/* Employee Header */}
      <div className="shrink-0 flex items-start justify-between gap-1.5 sm:gap-2 pb-3 sm:pb-4 border-b border-white/[0.08]">
        <div className="min-w-0">
          <h2 className="font-display text-xl sm:text-[28px] font-bold tracking-[-0.028em] text-white leading-tight truncate">
            {employee}
          </h2>
          <p
            className={`text-xs sm:text-sm font-semibold mt-0.5 inline-flex items-center gap-1 ${statusMeta.toneClass}`}
          >
            {isBreakOverLimit && (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{statusMeta.label}</span>
          </p>
        </div>
        {record && (
          <div className="text-right shrink-0">
            <p className="text-[11px] sm:text-xs text-[#71717A]">Log In</p>
            <p className="font-mono tabular-nums text-xs sm:text-[15px] font-semibold text-[#FAFAFA]">
              {formatTimestamp12h(record.loginAt)}
            </p>
          </div>
        )}
      </div>

      {/* NOT LOGGED IN — Full-Height Balanced Layout */}
      {!isLoggedIn && (
        <div className="flex-1 flex flex-col justify-between pt-4 sm:pt-5 gap-4">
          <div className="space-y-2.5 shrink-0">
            <button
              type="button"
              disabled={isBusyForEmployee}
              onClick={() => void onClockIn(employee)}
              className="w-full min-h-[54px] sm:min-h-[60px] px-4 py-3.5 rounded-full bg-[#F25C05] text-white text-[15px] sm:text-base font-semibold hover:bg-[#FF6B1A] active:scale-[0.98] disabled:opacity-55 transition-all flex items-center justify-center gap-2 whitespace-nowrap shadow-[0_4px_20px_rgba(242,92,5,0.38)]"
            >
              <LogIn className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span>
                {busyAction === `${employee}:login` ? 'Logging In...' : 'Log In'}
              </span>
            </button>
            <p className="text-[11px] sm:text-xs text-[#71717A] text-center">
              Tap to start today&apos;s shift
            </p>
          </div>

          <div className="flex-1 flex flex-col justify-evenly divide-y divide-white/[0.07]">
            {BREAK_CONFIGS.map((cfg) => (
              <div
                key={cfg.number}
                className="flex-1 flex flex-col justify-center py-3 sm:py-3.5"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[13px] sm:text-[15px] font-semibold text-[#D4D4D8] truncate">
                    {cfg.label}
                  </span>
                  <span className="font-mono tabular-nums text-xs sm:text-[13px] font-medium text-[#A1A1AA] shrink-0">
                    {cfg.limitText}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-[#52525B] mt-0.5">
                  Available after login
                </p>
              </div>
            ))}
          </div>

          <div className="shrink-0 pt-3.5 sm:pt-4 border-t border-white/[0.08] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs sm:text-[13px] text-[#71717A]">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Work</span>
                <strong className="font-mono tabular-nums font-semibold text-[#A1A1AA]">
                  0h 00m
                </strong>
              </span>
              <span>
                Breaks{' '}
                <strong className="font-mono tabular-nums font-semibold text-[#A1A1AA]">
                  0.00h
                </strong>
              </span>
            </div>

            <div className="min-h-[48px] sm:min-h-[52px] rounded-full border border-dashed border-white/[0.08] flex items-center justify-center text-xs sm:text-[13px] font-medium text-[#52525B]">
              Waiting for clock-in
            </div>
          </div>
        </div>
      )}

      {/* LOGGED IN (WORKING, ON BREAK, OR LOGGED OUT) — Full-Height Proportional Layout */}
      {isLoggedIn && record && (
        <>
          <div className="flex-1 flex flex-col py-3 sm:py-4 gap-3 sm:gap-4">
            {/* Live Active Break Timer Panel */}
            {isOnBreak && activeBreak && (
              <div
                role="status"
                aria-live="polite"
                className={`shrink-0 rounded-[18px] sm:rounded-[20px] p-3 sm:p-4 space-y-2.5 sm:space-y-3 border ${
                  isBreakOverLimit
                    ? 'bg-[#FF453A]/[0.12] border-[#FF453A]/40'
                    : 'bg-[#181614] border-[#F25C05]/30'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-xs sm:text-[13px]">
                  <span className="font-semibold text-white flex items-center gap-1 min-w-0 truncate">
                    {isBreakOverLimit ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-[#FF453A] shrink-0" />
                    ) : (
                      <Coffee className="w-3.5 h-3.5 text-[#F5D061] shrink-0" />
                    )}
                    <span className="truncate">
                      {isBreakOverLimit
                        ? `${activeBreak.shortLabel} · OVER`
                        : activeBreak.label}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-[11px] sm:text-xs text-[#A1A1AA] shrink-0">
                    {activeBreak.limitText}
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="font-mono tabular-nums text-2xl sm:text-[34px] font-semibold tracking-[-0.03em] text-white leading-none">
                    {formatTimerClock(activeBreakElapsedMs)}
                  </div>
                  {isBreakOverLimit ? (
                    <p className="text-[11px] sm:text-xs font-semibold text-[#FF453A] font-mono tabular-nums leading-snug">
                      +{formatTimerClock(activeBreakOverMs)} over · Logs actual time
                    </p>
                  ) : (
                    <p className="text-xs sm:text-[13px] font-medium text-[#F5D061] font-mono tabular-nums">
                      {formatTimerClock(activeBreakRemainingMs)} left
                    </p>
                  )}
                </div>

                {/* Precision Progress Bar */}
                <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                      isBreakOverLimit ? 'bg-[#FF453A]' : 'bg-[#F25C05]'
                    }`}
                    style={{ width: `${activeBreakProgressPct}%` }}
                  />
                </div>

                <button
                  type="button"
                  disabled={isBusyForEmployee}
                  onClick={() => void onEndBreak(record, activeBreak.number)}
                  className={`w-full min-h-[48px] px-3 py-2.5 rounded-full text-white text-xs sm:text-sm font-semibold active:scale-[0.98] disabled:opacity-55 transition-all flex items-center justify-center gap-1.5 whitespace-nowrap ${
                    isBreakOverLimit
                      ? 'bg-[#FF453A] hover:bg-[#FF5B52]'
                      : 'bg-[#F25C05] hover:bg-[#FF6B1A]'
                  }`}
                >
                  <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>
                    {busyAction === `${employee}:breakOut:${activeBreak.number}`
                      ? 'Logging...'
                      : `End ${activeBreak.shortLabel}`}
                  </span>
                </button>
              </div>
            )}

            {/* Break Slots — Equal Vertical Distribution Across Available Card Height */}
            <div className="flex-1 flex flex-col divide-y divide-white/[0.07]">
              {BREAK_CONFIGS.map((cfg) => {
                const startMs = record[cfg.inField];
                const endMs = record[cfg.outField];
                const isThisBreakActive = record.status === cfg.statusValue;
                const isThisBreakDone =
                  typeof startMs === 'number' && typeof endMs === 'number';
                const canStartThisBreak =
                  record.status === 'working' && startMs === null;

                const breakDurationMs = isThisBreakDone
                  ? Math.max(0, endMs - startMs)
                  : isThisBreakActive && typeof startMs === 'number'
                    ? Math.max(0, nowMs - startMs)
                    : 0;
                const overbreakInfo = overbreakMap[cfg.number];
                const exceededLimit = Boolean(overbreakInfo);

                return (
                  <div
                    key={cfg.number}
                    className="flex-1 flex flex-col justify-center py-3 sm:py-3.5 first:pt-1 last:pb-1 gap-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-1">
                      <div className="min-w-0">
                        <p className="text-[13px] sm:text-[15px] font-semibold tracking-[-0.01em] text-[#FAFAFA] truncate">
                          {cfg.label}
                        </p>
                        <p className="text-[11px] sm:text-xs text-[#71717A] font-mono tabular-nums mt-0.5">
                          {cfg.limitText} limit
                        </p>
                      </div>

                      {isThisBreakDone && (
                        <div className="text-right shrink-0">
                          {exceededLimit && overbreakInfo ? (
                            <p className="text-[11px] sm:text-xs font-semibold font-mono tabular-nums text-[#FF453A] inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span>
                                OVERBREAK {formatOverDuration(overbreakInfo.overMs)}
                              </span>
                            </p>
                          ) : (
                            <p className="text-xs sm:text-[13px] font-semibold font-mono tabular-nums text-[#22C55E] inline-flex items-center gap-1">
                              <Check className="w-3.5 h-3.5 shrink-0" />
                              <span>{formatDurationCompact(breakDurationMs)}</span>
                            </p>
                          )}
                        </div>
                      )}

                      {isThisBreakActive && (
                        <span
                          className={`text-xs sm:text-[13px] font-semibold font-mono tabular-nums shrink-0 ${
                            exceededLimit ? 'text-[#FF453A]' : 'text-[#F5D061]'
                          }`}
                        >
                          {formatTimerClock(breakDurationMs)}
                        </span>
                      )}
                    </div>

                    {!isThisBreakDone && !isThisBreakActive && !isLoggedOut && (
                      <button
                        type="button"
                        disabled={!canStartThisBreak || isBusyForEmployee}
                        onClick={() => void onStartBreak(record, cfg.number)}
                        className="w-full min-h-[48px] sm:min-h-[52px] px-2.5 sm:px-4 py-2.5 rounded-full bg-[#1C1C20] border border-white/[0.09] text-[#FAFAFA] text-xs sm:text-sm font-medium hover:bg-[#25252B] hover:border-[#F25C05]/40 active:scale-[0.98] disabled:opacity-35 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 text-[#F25C05] fill-[#F25C05] shrink-0" />
                        <span>
                          {busyAction === `${employee}:breakIn:${cfg.number}`
                            ? 'Starting...'
                            : `Start ${cfg.shortLabel}`}
                        </span>
                      </button>
                    )}

                    {(isThisBreakDone || isThisBreakActive) && (
                      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs sm:text-[13px] font-mono tabular-nums text-[#A1A1AA]">
                        <span>
                          {formatTimestamp12h(startMs)} –{' '}
                          {isThisBreakDone
                            ? formatTimestamp12h(endMs)
                            : 'Active'}
                        </span>
                        {isThisBreakDone && exceededLimit && (
                          <span className="text-[#FF453A] font-semibold">
                            Actual {formatDurationCompact(breakDurationMs)}
                          </span>
                        )}
                      </div>
                    )}

                    {!isThisBreakDone && !isThisBreakActive && isLoggedOut && (
                      <p className="text-xs sm:text-[13px] text-[#52525B]">
                        Not taken
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Bottom Thumb-Zone Section */}
          <div className="shrink-0 pt-3.5 sm:pt-4 border-t border-white/[0.08] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs sm:text-[13px] text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                <span>Work</span>
                <strong className="font-mono tabular-nums font-semibold text-white">
                  {isLoggedOut && completedWorkHrs !== null
                    ? `${completedWorkHrs.toFixed(2)}h`
                    : formatDurationCompact(liveWorkMs)}
                </strong>
              </span>
              <span>
                Breaks{' '}
                <strong className="font-mono tabular-nums font-semibold text-white">
                  {completedBreakHrs.toFixed(2)}h
                </strong>
              </span>
            </div>

            {totalOverbreaks > 0 && (
              <p className="text-xs font-semibold text-[#FF453A] flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Flagged: {totalOverbreaks} Overbreak
                  {totalOverbreaks > 1 ? 's' : ''}
                </span>
              </p>
            )}

            {isLoggedOut ? (
              <div className="min-h-[48px] sm:min-h-[52px] rounded-full bg-[#18181B] border border-white/[0.08] px-4 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm">
                <span className="text-[#A1A1AA] font-medium">Logged Out</span>
                <span className="font-mono tabular-nums font-semibold text-white">
                  {formatTimestamp12h(record.logoutAt)}
                </span>
              </div>
            ) : confirmLogout ? (
              <div className="space-y-1.5">
                <button
                  type="button"
                  disabled={isBusyForEmployee}
                  onClick={() => void onClockOut(record)}
                  className="w-full min-h-[48px] px-3 py-2.5 rounded-full bg-[#FF453A] text-white text-xs sm:text-sm font-semibold hover:bg-[#FF5B52] active:scale-[0.98] disabled:opacity-55 transition-all whitespace-nowrap"
                >
                  {busyAction === `${employee}:logout`
                    ? 'Logging Out...'
                    : 'Confirm Log Out'}
                </button>
                <button
                  type="button"
                  disabled={isBusyForEmployee}
                  onClick={() => setConfirmLogout(false)}
                  className="w-full min-h-[44px] px-3 py-1.5 rounded-full text-[#A1A1AA] text-xs font-medium hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isOnBreak || isBusyForEmployee}
                onClick={() => setConfirmLogout(true)}
                className="w-full min-h-[48px] sm:min-h-[52px] px-3 py-2.5 rounded-full border border-white/[0.16] bg-transparent text-[#FAFAFA] text-xs sm:text-sm font-medium hover:bg-white hover:text-[#070708] hover:border-white active:scale-[0.98] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#FAFAFA] disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span>{isOnBreak ? 'End Break First' : 'Log Out'}</span>
              </button>
            )}
          </div>
        </>
      )}
    </article>
  );
}
