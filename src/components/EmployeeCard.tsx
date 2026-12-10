import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Clock,
  Coffee,
  LogIn,
  LogOut,
  Pause,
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
  getBreakEffectiveMs,
  getBreakOverbreakMap,
  getCompletedBreakHours,
  getCompletedWorkHours,
  getLiveWorkMs,
  getOverbreakDetails,
  isActiveBreakPaused,
} from '../lib/timeUtils';

interface EmployeeCardProps {
  employee: EmployeeName;
  record: TimeRecord | null;
  nowMs: number;
  busyAction: string | null;
  onClockIn: (employee: EmployeeName) => Promise<void>;
  onStartBreak: (record: TimeRecord, breakNum: BreakSlotNumber) => Promise<void>;
  onPauseBreak: (record: TimeRecord, breakNum: BreakSlotNumber) => Promise<void>;
  onResumeBreak: (record: TimeRecord, breakNum: BreakSlotNumber) => Promise<void>;
  onEndBreak: (record: TimeRecord, breakNum: BreakSlotNumber) => Promise<void>;
  onClockOut: (record: TimeRecord) => Promise<void>;
}

function getStatusMeta(
  record: TimeRecord | null,
  isActiveOverbreak: boolean,
  isBreakPaused: boolean
): {
  label: string;
  toneClass: string;
} {
  if (!record) {
    return { label: 'Not Logged In', toneClass: 'text-[#8E8E93]' };
  }
  if (isActiveOverbreak) {
    return {
      label: isBreakPaused ? 'OVERBREAK · Paused' : 'OVERBREAK',
      toneClass: 'text-[#FF453A]',
    };
  }
  switch (record.status) {
    case 'working':
      return { label: 'On Duty', toneClass: 'text-[#22C55E]' };
    case 'on_break_1':
      return {
        label: isBreakPaused ? '1st Break · Paused' : 'On 1st Break',
        toneClass: 'text-[#F5D061]',
      };
    case 'on_break_2':
      return {
        label: isBreakPaused ? '2nd Break · Paused' : 'On 2nd Break',
        toneClass: 'text-[#F5D061]',
      };
    case 'on_break_3':
      return {
        label: isBreakPaused ? '3rd Break · Paused' : 'On 3rd Break',
        toneClass: 'text-[#F5D061]',
      };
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
  onPauseBreak,
  onResumeBreak,
  onEndBreak,
  onClockOut,
}: EmployeeCardProps) {
  const [confirmLogout, setConfirmLogout] = useState(false);

  useEffect(() => {
    setConfirmLogout(false);
  }, [record?.status, record?.id]);

  const activeBreak = getActiveBreakConfig(record);
  const isBreakPaused = isActiveBreakPaused(record);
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
      activeBreakElapsedMs = getBreakEffectiveMs(record, activeBreak, nowMs);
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

  const statusMeta = getStatusMeta(record, isBreakOverLimit, isBreakPaused);
  const overbreakMap = record ? getBreakOverbreakMap(record, nowMs) : {};
  const totalOverbreaks = record ? getOverbreakDetails(record, nowMs).length : 0;

  const liveWorkMs = record ? getLiveWorkMs(record, nowMs) : 0;
  const completedBreakHrs = record ? getCompletedBreakHours(record) : 0;
  const completedWorkHrs = record ? getCompletedWorkHours(record) : null;

  return (
    <article
      aria-label={`${employee} daily time record`}
      className={`relative h-full min-h-0 overflow-hidden rounded-[20px] sm:rounded-[24px] p-[clamp(0.7rem,1.65dvh,1.4rem)] flex flex-col min-w-0 border transition-colors ${
        isBreakOverLimit
          ? 'bg-[#160D0D] border-[#FF453A]/50 shadow-[0_8px_28px_rgba(255,69,58,0.12)]'
          : 'bg-[#111113] border-white/[0.08] shadow-[0_6px_24px_rgba(0,0,0,0.35)]'
      }`}
    >
      {/* Employee Header */}
      <div className="shrink-0 flex items-start justify-between gap-1.5 sm:gap-2 pb-[clamp(0.45rem,1.1dvh,0.9rem)] border-b border-white/[0.08]">
        <div className="min-w-0">
          <h2 className="font-display text-[clamp(1.1rem,2.45dvh,1.7rem)] font-bold tracking-[-0.028em] text-white leading-tight truncate">
            {employee}
          </h2>
          <p
            className={`text-[clamp(0.7rem,1.45dvh,0.875rem)] font-semibold mt-0.5 inline-flex items-center gap-1 ${statusMeta.toneClass}`}
          >
            {isBreakOverLimit && (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">{statusMeta.label}</span>
          </p>
        </div>
        {record && (
          <div className="text-right shrink-0">
            <p className="text-[10px] sm:text-xs text-[#71717A] leading-tight">
              Log In
            </p>
            <p className="font-mono tabular-nums text-[clamp(0.72rem,1.5dvh,0.92rem)] font-semibold text-[#FAFAFA] leading-tight mt-0.5">
              {formatTimestamp12h(record.loginAt)}
            </p>
          </div>
        )}
      </div>

      {/* NOT LOGGED IN — Full-Height Zero-Scroll Layout */}
      {!isLoggedIn && (
        <div className="flex-1 min-h-0 flex flex-col justify-between pt-[clamp(0.6rem,1.5dvh,1.2rem)] gap-[clamp(0.4rem,1dvh,0.9rem)]">
          <div className="space-y-1.5 shrink-0">
            <button
              type="button"
              disabled={isBusyForEmployee}
              onClick={() => void onClockIn(employee)}
              className="w-full h-[clamp(44px,6dvh,58px)] px-3.5 rounded-full bg-[#F25C05] text-white text-[clamp(0.85rem,1.75dvh,1rem)] font-semibold hover:bg-[#FF6B1A] active:scale-[0.98] disabled:opacity-55 transition-all flex items-center justify-center gap-2 whitespace-nowrap shadow-[0_4px_20px_rgba(242,92,5,0.38)]"
            >
              <LogIn className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
              <span>
                {busyAction === `${employee}:login` ? 'Logging In...' : 'Log In'}
              </span>
            </button>
            <p className="text-[10px] sm:text-xs text-[#71717A] text-center leading-tight">
              Tap to start today&apos;s shift
            </p>
          </div>

          <div className="flex-1 min-h-0 flex flex-col divide-y divide-white/[0.07]">
            {BREAK_CONFIGS.map((cfg) => (
              <div
                key={cfg.number}
                className="flex-1 min-h-0 flex flex-col justify-center py-1"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[clamp(0.78rem,1.6dvh,0.95rem)] font-semibold text-[#D4D4D8] truncate">
                    {cfg.label}
                  </span>
                  <span className="font-mono tabular-nums text-[clamp(0.7rem,1.45dvh,0.85rem)] font-medium text-[#A1A1AA] shrink-0">
                    {cfg.limitText}
                  </span>
                </div>
                <p className="text-[10px] sm:text-xs text-[#52525B] leading-tight mt-0.5 truncate">
                  Available after login
                </p>
              </div>
            ))}
          </div>

          <div className="shrink-0 pt-[clamp(0.45rem,1.1dvh,0.85rem)] border-t border-white/[0.08] space-y-[clamp(0.35rem,0.95dvh,0.7rem)]">
            <div className="flex items-center justify-between gap-1 text-[clamp(0.68rem,1.4dvh,0.82rem)] text-[#71717A]">
              <span className="inline-flex items-center gap-1 min-w-0 truncate">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Work</span>
                <strong className="font-mono tabular-nums font-semibold text-[#A1A1AA]">
                  0h 00m
                </strong>
              </span>
              <span className="shrink-0">
                Breaks{' '}
                <strong className="font-mono tabular-nums font-semibold text-[#A1A1AA]">
                  0.00h
                </strong>
              </span>
            </div>

            <div className="h-[clamp(40px,5.2dvh,50px)] rounded-full border border-dashed border-white/[0.08] flex items-center justify-center text-[clamp(0.7rem,1.45dvh,0.85rem)] font-medium text-[#52525B] px-2 truncate">
              Waiting for clock-in
            </div>
          </div>
        </div>
      )}

      {/* LOGGED IN (WORKING, ON BREAK, OR LOGGED OUT) — Zero-Scroll Proportional Layout */}
      {isLoggedIn && record && (
        <>
          <div className="flex-1 min-h-0 flex flex-col divide-y divide-white/[0.07] py-[clamp(0.2rem,0.7dvh,0.6rem)]">
            {BREAK_CONFIGS.map((cfg) => {
              const startMs = record[cfg.inField];
              const endMs = record[cfg.outField];
              const isThisBreakActive = record.status === cfg.statusValue;
              const isThisBreakDone =
                typeof startMs === 'number' && typeof endMs === 'number';
              const canStartThisBreak =
                record.status === 'working' && startMs === null;

              const breakDurationMs = getBreakEffectiveMs(record, cfg, nowMs);
              const overbreakInfo = overbreakMap[cfg.number];
              const exceededLimit = Boolean(overbreakInfo);

              if (isThisBreakActive && activeBreak) {
                const isPausing =
                  busyAction === `${employee}:breakPause:${activeBreak.number}`;
                const isResuming =
                  busyAction === `${employee}:breakResume:${activeBreak.number}`;
                const isEnding =
                  busyAction === `${employee}:breakOut:${activeBreak.number}`;

                return (
                  <div
                    key={cfg.number}
                    className="flex-[1.65] min-h-0 flex flex-col justify-center py-[clamp(0.25rem,0.7dvh,0.6rem)]"
                  >
                    <div
                      role="status"
                      aria-live="polite"
                      className={`rounded-[16px] sm:rounded-[18px] p-[clamp(0.5rem,1.25dvh,0.9rem)] space-y-[clamp(0.3rem,0.85dvh,0.65rem)] border transition-colors ${
                        isBreakOverLimit
                          ? 'bg-[#FF453A]/[0.12] border-[#FF453A]/45'
                          : isBreakPaused
                            ? 'bg-[#1A1812] border-[#F5D061]/45'
                            : 'bg-[#181614] border-[#F25C05]/35'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[clamp(0.68rem,1.4dvh,0.82rem)]">
                        <span className="font-semibold text-white flex items-center gap-1 min-w-0 truncate">
                          {isBreakOverLimit ? (
                            <AlertTriangle className="w-3.5 h-3.5 text-[#FF453A] shrink-0" />
                          ) : isBreakPaused ? (
                            <Pause className="w-3.5 h-3.5 text-[#F5D061] shrink-0" />
                          ) : (
                            <Coffee className="w-3.5 h-3.5 text-[#F5D061] shrink-0" />
                          )}
                          <span className="truncate">
                            {isBreakOverLimit
                              ? `${activeBreak.shortLabel} · OVER`
                              : isBreakPaused
                                ? `${activeBreak.shortLabel} · Paused`
                                : activeBreak.label}
                          </span>
                        </span>
                        <span className="font-mono tabular-nums text-[10px] sm:text-xs text-[#A1A1AA] shrink-0">
                          {activeBreak.limitText}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                        <div
                          className={`font-mono tabular-nums text-[clamp(1.2rem,2.9dvh,1.95rem)] font-semibold tracking-[-0.03em] leading-none ${
                            isBreakPaused ? 'text-[#F5D061]' : 'text-white'
                          }`}
                        >
                          {formatTimerClock(activeBreakElapsedMs)}
                        </div>
                        {isBreakOverLimit ? (
                          <p className="text-[10px] sm:text-xs font-semibold text-[#FF453A] font-mono tabular-nums leading-tight">
                            {isBreakPaused ? 'Paused · ' : ''}+
                            {formatTimerClock(activeBreakOverMs)} over
                          </p>
                        ) : (
                          <p className="text-[10px] sm:text-xs font-medium text-[#F5D061] font-mono tabular-nums leading-tight">
                            {isBreakPaused ? 'Paused · ' : ''}
                            {formatTimerClock(activeBreakRemainingMs)} left
                          </p>
                        )}
                      </div>

                      {/* Precision Progress Bar */}
                      <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                            isBreakOverLimit
                              ? 'bg-[#FF453A]'
                              : isBreakPaused
                                ? 'bg-[#F5D061]'
                                : 'bg-[#F25C05]'
                          }`}
                          style={{ width: `${activeBreakProgressPct}%` }}
                        />
                      </div>

                      {/* Pause / Resume + End Break Action Row */}
                      <div className="grid grid-cols-2 gap-1.5">
                        {isBreakPaused ? (
                          <button
                            type="button"
                            disabled={isBusyForEmployee}
                            onClick={() =>
                              void onResumeBreak(record, activeBreak.number)
                            }
                            className="h-[clamp(36px,4.6dvh,46px)] px-2 rounded-full bg-[#1EA84C] hover:bg-[#22C55E] text-white text-[clamp(0.68rem,1.4dvh,0.84rem)] font-semibold active:scale-[0.98] disabled:opacity-55 transition-all flex items-center justify-center gap-1 whitespace-nowrap"
                          >
                            <Play className="w-3 h-3 fill-current shrink-0" />
                            <span>{isResuming ? '...' : 'Resume'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={isBusyForEmployee}
                            onClick={() =>
                              void onPauseBreak(record, activeBreak.number)
                            }
                            className="h-[clamp(36px,4.6dvh,46px)] px-2 rounded-full bg-white/[0.09] hover:bg-white/[0.15] border border-[#F5D061]/35 text-[#F5D061] text-[clamp(0.68rem,1.4dvh,0.84rem)] font-semibold active:scale-[0.98] disabled:opacity-55 transition-all flex items-center justify-center gap-1 whitespace-nowrap"
                          >
                            <Pause className="w-3 h-3 fill-current shrink-0" />
                            <span>{isPausing ? '...' : 'Pause'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusyForEmployee}
                          onClick={() =>
                            void onEndBreak(record, activeBreak.number)
                          }
                          className={`h-[clamp(36px,4.6dvh,46px)] px-2 rounded-full text-white text-[clamp(0.68rem,1.4dvh,0.84rem)] font-semibold active:scale-[0.98] disabled:opacity-55 transition-all flex items-center justify-center gap-1 whitespace-nowrap ${
                            isBreakOverLimit
                              ? 'bg-[#FF453A] hover:bg-[#FF5B52]'
                              : 'bg-[#F25C05] hover:bg-[#FF6B1A]'
                          }`}
                        >
                          <Square className="w-2.5 h-2.5 fill-current shrink-0" />
                          <span>
                            {isEnding ? '...' : (
                              <>
                                <span className="sm:hidden">End</span>
                                <span className="hidden sm:inline">End Break</span>
                              </>
                            )}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={cfg.number}
                  className="flex-1 min-h-0 flex flex-col justify-center py-[clamp(0.2rem,0.65dvh,0.55rem)] gap-[clamp(0.28rem,0.85dvh,0.6rem)]"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="min-w-0">
                      <p className="text-[clamp(0.78rem,1.6dvh,0.95rem)] font-semibold tracking-[-0.01em] text-[#FAFAFA] leading-tight truncate">
                        {cfg.label}
                      </p>
                      <p className="text-[10px] sm:text-xs text-[#71717A] font-mono tabular-nums leading-tight mt-0.5">
                        {cfg.limitText} limit
                      </p>
                    </div>

                    {isThisBreakDone && (
                      <div className="text-right shrink-0">
                        {exceededLimit && overbreakInfo ? (
                          <p className="text-[10px] sm:text-xs font-semibold font-mono tabular-nums text-[#FF453A] inline-flex items-center gap-0.5">
                            <AlertTriangle className="w-3 h-3 shrink-0" />
                            <span>
                              OVER {formatOverDuration(overbreakInfo.overMs)}
                            </span>
                          </p>
                        ) : (
                          <p className="text-[11px] sm:text-xs font-semibold font-mono tabular-nums text-[#22C55E] inline-flex items-center gap-0.5">
                            <Check className="w-3 h-3 shrink-0" />
                            <span>{formatDurationCompact(breakDurationMs)}</span>
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {!isThisBreakDone && !isLoggedOut && (
                    <button
                      type="button"
                      disabled={!canStartThisBreak || isBusyForEmployee}
                      onClick={() => void onStartBreak(record, cfg.number)}
                      className="w-full h-[clamp(36px,5dvh,50px)] px-2 sm:px-3.5 rounded-full bg-[#1C1C20] border border-white/[0.09] text-[#FAFAFA] text-[clamp(0.7rem,1.45dvh,0.875rem)] font-medium hover:bg-[#25252B] hover:border-[#F25C05]/40 active:scale-[0.98] disabled:opacity-35 disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap"
                    >
                      <Play className="w-3 h-3 text-[#F25C05] fill-[#F25C05] shrink-0" />
                      <span>
                        {busyAction === `${employee}:breakIn:${cfg.number}`
                          ? 'Starting...'
                          : `Start ${cfg.shortLabel}`}
                      </span>
                    </button>
                  )}

                  {isThisBreakDone && (
                    <div className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-0.5 text-[10px] sm:text-xs font-mono tabular-nums text-[#A1A1AA] leading-tight">
                      <span className="truncate">
                        {formatTimestamp12h(startMs)} – {formatTimestamp12h(endMs)}
                      </span>
                      {exceededLimit && (
                        <span className="text-[#FF453A] font-semibold shrink-0">
                          {formatDurationCompact(breakDurationMs)}
                        </span>
                      )}
                    </div>
                  )}

                  {!isThisBreakDone && isLoggedOut && (
                    <p className="text-[11px] sm:text-xs text-[#52525B] leading-tight">
                      Not taken
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Bottom Thumb-Zone Section */}
          <div className="shrink-0 pt-[clamp(0.45rem,1.1dvh,0.85rem)] border-t border-white/[0.08] space-y-[clamp(0.35rem,0.95dvh,0.7rem)]">
            <div className="flex items-center justify-between gap-1 text-[clamp(0.68rem,1.4dvh,0.82rem)] text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1 min-w-0 truncate">
                <Clock className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                <span>Work</span>
                <strong className="font-mono tabular-nums font-semibold text-white">
                  {isLoggedOut && completedWorkHrs !== null
                    ? `${completedWorkHrs.toFixed(2)}h`
                    : formatDurationCompact(liveWorkMs)}
                </strong>
              </span>
              <span className="shrink-0 inline-flex items-center gap-1">
                {totalOverbreaks > 0 && (
                  <span
                    className="inline-flex items-center gap-0.5 text-[#FF453A] font-semibold"
                    title={`Flagged: ${totalOverbreaks} Overbreak${totalOverbreaks > 1 ? 's' : ''}`}
                  >
                    <AlertTriangle className="w-3 h-3 shrink-0" />
                    <span>{totalOverbreaks}</span>
                    <span className="text-white/20">·</span>
                  </span>
                )}
                <span>
                  Breaks{' '}
                  <strong className="font-mono tabular-nums font-semibold text-white">
                    {completedBreakHrs.toFixed(2)}h
                  </strong>
                </span>
              </span>
            </div>

            {isLoggedOut ? (
              <div className="h-[clamp(40px,5.2dvh,50px)] rounded-full bg-[#18181B] border border-white/[0.08] px-3 sm:px-4 flex items-center justify-between gap-1.5 text-[clamp(0.7rem,1.45dvh,0.85rem)]">
                <span className="text-[#A1A1AA] font-medium truncate">
                  Logged Out
                </span>
                <span className="font-mono tabular-nums font-semibold text-white shrink-0">
                  {formatTimestamp12h(record.logoutAt)}
                </span>
              </div>
            ) : confirmLogout ? (
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={isBusyForEmployee}
                  onClick={() => setConfirmLogout(false)}
                  className="h-[clamp(40px,5.2dvh,50px)] px-2 rounded-full border border-white/[0.14] text-[#D4D4D8] text-[clamp(0.7rem,1.45dvh,0.85rem)] font-medium hover:bg-white/[0.06] transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isBusyForEmployee}
                  onClick={() => void onClockOut(record)}
                  className="h-[clamp(40px,5.2dvh,50px)] px-2 rounded-full bg-[#FF453A] text-white text-[clamp(0.7rem,1.45dvh,0.85rem)] font-semibold hover:bg-[#FF5B52] active:scale-[0.98] disabled:opacity-55 transition-all whitespace-nowrap"
                >
                  {busyAction === `${employee}:logout` ? '...' : 'Confirm'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={isOnBreak || isBusyForEmployee}
                onClick={() => setConfirmLogout(true)}
                className="w-full h-[clamp(40px,5.2dvh,50px)] px-2.5 sm:px-3.5 rounded-full border border-white/[0.16] bg-transparent text-[#FAFAFA] text-[clamp(0.7rem,1.45dvh,0.875rem)] font-medium hover:bg-white hover:text-[#070708] hover:border-white active:scale-[0.98] disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[#FAFAFA] disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                <span>{isOnBreak ? 'End Break First' : 'Log Out'}</span>
              </button>
            )}
          </div>
        </>
      )}
    </article>
  );
}
