import { ChevronLeft, Lock, LogOut } from 'lucide-react';
import { LaLunaLogo } from './LaLunaLogo';

interface TopBarProps {
  isAdminView: boolean;
  isAuthenticated: boolean;
  onAdminButtonClick: () => void;
  onExitAdmin: () => void;
  onSignOut: () => void;
}

export function TopBar({
  isAdminView,
  isAuthenticated,
  onAdminButtonClick,
  onExitAdmin,
  onSignOut,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 shrink-0 safe-top bg-[#070708]/85 backdrop-blur-xl border-b border-white/[0.08]">
      <div className="max-w-6xl mx-auto h-12 sm:h-14 px-2.5 sm:px-5 flex items-center justify-between gap-2.5 sm:gap-4">
        {/* Zone 1: Official LaLuna Grill+Cafe Logo */}
        <LaLunaLogo compact />

        {/* Zone 3: Single Contextual Action */}
        {isAuthenticated && (
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isAdminView ? (
              <button
                type="button"
                onClick={onExitAdmin}
                className="inline-flex items-center justify-center gap-1 min-h-[40px] px-3.5 sm:px-4 py-1.5 rounded-full bg-[#F25C05] text-white text-xs sm:text-[13px] font-semibold hover:bg-[#FF6B1A] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <ChevronLeft className="w-4 h-4 -ml-1 shrink-0" />
                <span>Staff Terminal</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onAdminButtonClick}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 sm:px-4 py-1.5 rounded-full border border-[#F25C05]/45 bg-[#151210] text-[#FAFAFA] text-xs sm:text-[13px] font-medium hover:border-[#F25C05] hover:bg-[#1E1712] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <Lock className="w-3.5 h-3.5 text-[#F25C05] shrink-0" />
                <span>Admin</span>
              </button>
            )}

            <button
              type="button"
              onClick={onSignOut}
              title="Sign out terminal"
              aria-label="Sign out terminal"
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-full text-[#A1A1AA] hover:text-white hover:bg-white/[0.08] transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
