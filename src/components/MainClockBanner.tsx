import { AlertTriangle } from 'lucide-react';
import {
  formatMainClock,
  getActiveBreakConfig,
  getOverbreakDetails,
  isActiveBreakPaused,
} from '../lib/timeUtils';
import type { EmployeeName, TimeRecord } from '../types/dtr';

interface MainClockBannerProps {
  now: Date;
  recordsByEmployee: Record<EmployeeName, TimeRecord | null>;
}

function getEmployeeBannerStatus(
  record: TimeRecord | null,
  nowMs: number
): { label: string; toneClass: string; isOverbreak: boolean } {
  if (!record) {
    return { label: 'Not Logged In', toneClass: 'text-[#A1A1AA]', isOverbreak: false };
  }

  const activeBreak = getActiveBreakConfig(record);
  const isPaused = isActiveBreakPaused(record);
  const overbreaks = getOverbreakDetails(record, nowMs);
  const activeOverbreak = overbreaks.find((item) => item.isActive);

  if (activeOverbreak) {
    return {
      label: `${activeOverbreak.label}${isPaused ? ' (Paused)' : ''} · OVERBREAK (${activeOverbreak.overLabel})`,
      toneClass: 'text-[#FF453A]',
      isOverbreak: true,
    };
  }

  if (activeBreak) {
    return {
      label: isPaused ? `${activeBreak.label} (Paused)` : activeBreak.label,
      toneClass: 'text-[#F5D061]',
      isOverbreak: false,
    };
  }

  if (record.status === 'working') {
    if (overbreaks.length > 0) {
      return {
        label: `On Duty (${overbreaks.length} Overbreak${overbreaks.length > 1 ? 's' : ''})`,
        toneClass: 'text-[#22C55E]',
        isOverbreak: false,
      };
    }
    return { label: 'On Duty', toneClass: 'text-[#22C55E]', isOverbreak: false };
  }

  return {
    label:
      overbreaks.length > 0
        ? `Logged Out (${overbreaks.length} Overbreak${overbreaks.length > 1 ? 's' : ''})`
        : 'Logged Out',
    toneClass: overbreaks.length > 0 ? 'text-[#FF453A]' : 'text-[#A1A1AA]',
    isOverbreak: overbreaks.length > 0,
  };
}

export function MainClockBanner({
  now,
  recordsByEmployee,
}: MainClockBannerProps) {
  const { hoursMinutesSeconds, period, weekday, fullDate } =
    formatMainClock(now);
  const nowMs = now.getTime();

  const jhayStatus = getEmployeeBannerStatus(recordsByEmployee.Jhay, nowMs);
  const bongStatus = getEmployeeBannerStatus(recordsByEmployee.Bong, nowMs);
  const hasActiveOverbreak =
    (recordsByEmployee.Jhay &&
      getOverbreakDetails(recordsByEmployee.Jhay, nowMs).some((o) => o.isActive)) ||
    (recordsByEmployee.Bong &&
      getOverbreakDetails(recordsByEmployee.Bong, nowMs).some((o) => o.isActive));

  return (
    <section
      aria-label="Current real-time clock"
      className={`relative overflow-hidden rounded-[20px] sm:rounded-[24px] border px-3.5 sm:px-8 py-[clamp(0.65rem,2dvh,1.65rem)] shadow-[0_12px_36px_rgba(0,0,0,0.45)] transition-colors ${
        hasActiveOverbreak
          ? 'border-[#FF453A]/45 bg-[radial-gradient(ellipse_at_top_right,_rgba(255,69,58,0.18),_rgba(17,17,19,0.98)_65%)]'
          : 'border-white/[0.09] bg-[radial-gradient(ellipse_at_top_right,_rgba(242,92,5,0.22),_rgba(17,17,19,0.98)_62%)]'
      }`}
    >
      {/* Apple-precision top specular hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#F5D061]/35 to-transparent"
      />

      <div className="flex flex-col items-center text-center space-y-[clamp(0.25rem,0.9dvh,0.7rem)]">
        <p className="text-[clamp(0.72rem,1.55dvh,0.875rem)] font-medium tracking-[-0.01em] text-[#A1A1AA]">
          {weekday}, {fullDate}
        </p>

        <div className="flex items-baseline justify-center gap-1.5 sm:gap-2.5">
          <time
            dateTime={now.toISOString()}
            className="font-mono tabular-nums text-[clamp(2.05rem,5.2dvh,4rem)] font-semibold tracking-[-0.04em] text-white leading-none"
          >
            {hoursMinutesSeconds}
          </time>
          <span className="font-display text-[clamp(0.95rem,2.3dvh,1.5rem)] font-bold tracking-[-0.02em] text-[#F5D061]">
            {period}
          </span>
        </div>

        {/* Unboxed live shift status line */}
        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-0.5 text-[clamp(0.7rem,1.5dvh,0.875rem)] text-[#A1A1AA]">
          <span className="inline-flex items-center gap-1">
            <span>Jhay</span>
            {jhayStatus.isOverbreak && (
              <AlertTriangle className="w-3.5 h-3.5 text-[#FF453A] shrink-0" />
            )}
            <strong className={`font-semibold ${jhayStatus.toneClass}`}>
              {jhayStatus.label}
            </strong>
          </span>
          <span aria-hidden="true" className="text-white/20">
            ·
          </span>
          <span className="inline-flex items-center gap-1">
            <span>Bong</span>
            {bongStatus.isOverbreak && (
              <AlertTriangle className="w-3.5 h-3.5 text-[#FF453A] shrink-0" />
            )}
            <strong className={`font-semibold ${bongStatus.toneClass}`}>
              {bongStatus.label}
            </strong>
          </span>
        </div>
      </div>
    </section>
  );
}
