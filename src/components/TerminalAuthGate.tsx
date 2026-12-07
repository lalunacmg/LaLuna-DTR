import { useState } from 'react';
import { Tablet } from 'lucide-react';
import { formatMainClock } from '../lib/timeUtils';
import { LaLunaLogo } from './LaLunaLogo';

interface TerminalAuthGateProps {
  now: Date;
  onSignIn: () => Promise<void>;
  onUseLocalMode: () => void;
  authError: string | null;
}

export function TerminalAuthGate({
  now,
  onSignIn,
  onUseLocalMode,
  authError,
}: TerminalAuthGateProps) {
  const [signingIn, setSigningIn] = useState(false);
  const { hoursMinutesSeconds, period, weekday, fullDate } =
    formatMainClock(now);

  const handleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <main className="min-h-[calc(100dvh-3.5rem)] flex items-center justify-center p-3.5 sm:p-6 safe-x safe-bottom">
      <div className="w-full max-w-md bg-[#111113] rounded-[26px] overflow-hidden shadow-[0_20px_60px_rgba(0,0,0,0.55)] border border-white/[0.09]">
        {/* LaLuna Ember Clock Header */}
        <div className="relative bg-[radial-gradient(ellipse_at_top_right,_rgba(242,92,5,0.28),_rgba(12,12,14,0.98)_65%)] text-white px-5 py-6 text-center space-y-3 border-b border-white/[0.07]">
          <div className="flex justify-center">
            <LaLunaLogo />
          </div>
          <div>
            <p className="text-xs font-medium text-[#A1A1AA]">
              {weekday}, {fullDate}
            </p>
            <div className="mt-1 flex items-baseline justify-center gap-1.5">
              <span className="font-mono tabular-nums text-3xl font-semibold tracking-[-0.03em] text-white">
                {hoursMinutesSeconds}
              </span>
              <span className="font-display text-sm font-bold text-[#F5D061]">
                {period}
              </span>
            </div>
          </div>
        </div>

        {/* Sign-in & Local Mode Actions */}
        <div className="p-5 sm:p-6 space-y-4 text-center">
          <div className="space-y-1.5">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-[-0.03em] text-white [text-wrap:balance]">
              Staff Time Terminal
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A1AA] leading-relaxed">
              Sign in with Google for multi-device cloud sync, or use Local
              Tablet Mode directly on this device.
            </p>
          </div>

          {authError && (
            <div className="text-xs font-medium text-[#FF453A] bg-[#FF453A]/10 border border-[#FF453A]/30 rounded-2xl px-4 py-3 text-left leading-relaxed">
              {authError}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleClick()}
              className="w-full min-h-[48px] px-6 py-3 rounded-full bg-[#F25C05] text-white text-sm sm:text-[15px] font-semibold hover:bg-[#FF6B1A] active:scale-[0.98] disabled:opacity-60 transition-all flex items-center justify-center gap-2.5 whitespace-nowrap shadow-[0_4px_18px_rgba(242,92,5,0.35)]"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#FFFFFF"
                  d="M21.35 11.1H12v2.9h5.35c-.23 1.48-1.69 4.35-5.35 4.35-3.22 0-5.85-2.67-5.85-5.95S8.78 6.45 12 6.45c1.83 0 3.06.78 3.76 1.45l2.56-2.48C16.68 3.9 14.55 3 12 3 6.98 3 2.9 7.08 2.9 12.1s4.08 9.1 9.1 9.1c5.25 0 8.74-3.69 8.74-8.89 0-.6-.06-1.05-.14-1.21z"
                />
              </svg>
              <span>
                {signingIn ? 'Connecting Cloud...' : 'Continue with Google (Cloud Sync)'}
              </span>
            </button>

            <button
              type="button"
              onClick={onUseLocalMode}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-full border border-white/[0.15] bg-[#18181B] text-[#FAFAFA] text-xs sm:text-sm font-medium hover:bg-[#222228] active:scale-[0.98] transition-all flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <Tablet className="w-4 h-4 text-[#F5D061] shrink-0" />
              <span>Use Local Device Mode (No Sign-In Needed)</span>
            </button>
          </div>

          <p className="text-[11px] sm:text-xs text-[#71717A]">
            Break limits · 1st 30m · 2nd 1h · 3rd 30m
          </p>
        </div>
      </div>
    </main>
  );
}
