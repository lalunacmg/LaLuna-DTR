import { useCallback, useEffect, useState } from 'react';
import { Delete, Lock, X } from 'lucide-react';

const ADMIN_PASSCODE = '544345';

interface AdminPinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const;

export function AdminPinModal({
  isOpen,
  onClose,
  onSuccess,
}: AdminPinModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setPin('');
      setError(null);
    }
  }, [isOpen]);

  const validatePin = useCallback(
    (candidate: string) => {
      if (candidate === ADMIN_PASSCODE) {
        setError(null);
        onSuccess();
      } else {
        setError('Incorrect passcode. Try again.');
        setPin('');
      }
    },
    [onSuccess]
  );

  const appendDigit = useCallback(
    (digit: string) => {
      setError(null);
      setPin((prev) => {
        if (prev.length >= 6) return prev;
        const next = prev + digit;
        if (next.length === 6) {
          setTimeout(() => validatePin(next), 90);
        }
        return next;
      });
    },
    [validatePin]
  );

  const handleBackspace = useCallback(() => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    setError(null);
    setPin('');
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter' && pin.length > 0) {
        e.preventDefault();
        validatePin(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose, appendDigit, handleBackspace, validatePin, pin]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-pin-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-[360px] max-h-[92dvh] overflow-y-auto bg-[#141417]/95 backdrop-blur-2xl rounded-t-[28px] sm:rounded-[28px] border border-white/[0.1] p-5 sm:p-6 safe-bottom space-y-4 sm:space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="w-9 h-1 rounded-full bg-white/20 mx-auto sm:hidden" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#F25C05]/15 border border-[#F25C05]/35 text-[#F25C05] flex items-center justify-center shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2
                id="admin-pin-title"
                className="font-display text-lg font-bold tracking-[-0.022em] text-white"
              >
                Admin Passcode
              </h2>
              <p className="text-xs text-[#A1A1AA]">
                Enter 6-digit code to unlock extraction
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin login"
            className="min-h-[40px] min-w-[40px] rounded-full bg-white/[0.08] flex items-center justify-center text-[#A1A1AA] hover:text-white hover:bg-white/[0.14] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* iOS-style 6-dot Passcode Indicator */}
        <div className="space-y-2 py-0.5">
          <div className="flex items-center justify-center gap-3.5">
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const filled = idx < pin.length;
              return (
                <div
                  key={idx}
                  className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                    error
                      ? 'border-2 border-[#FF453A] bg-transparent'
                      : filled
                        ? 'bg-[#F25C05] scale-110'
                        : 'border-[1.5px] border-white/30 bg-transparent'
                  }`}
                />
              );
            })}
          </div>
          <div className="min-h-[18px] text-center">
            {error && (
              <p className="text-xs font-medium text-[#FF453A]">{error}</p>
            )}
          </div>
        </div>

        {/* Circular Touch Keypad (fits iPhone SE, Android phones & landscape tablets) */}
        <div className="grid grid-cols-3 gap-2.5 sm:gap-3 max-w-[244px] sm:max-w-[260px] mx-auto">
          {KEYPAD_KEYS.map((digit) => (
            <button
              key={digit}
              type="button"
              onClick={() => appendDigit(digit)}
              className="w-16 h-16 sm:w-[68px] sm:h-[68px] mx-auto rounded-full bg-white/[0.08] text-2xl font-display font-medium text-white hover:bg-white/[0.14] active:bg-[#F25C05] active:scale-95 transition-all"
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            onClick={handleClear}
            className="w-16 h-16 sm:w-[68px] sm:h-[68px] mx-auto rounded-full text-xs font-medium text-[#A1A1AA] hover:bg-white/[0.08] hover:text-white active:scale-95 transition-all"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => appendDigit('0')}
            className="w-16 h-16 sm:w-[68px] sm:h-[68px] mx-auto rounded-full bg-white/[0.08] text-2xl font-display font-medium text-white hover:bg-white/[0.14] active:bg-[#F25C05] active:scale-95 transition-all"
          >
            0
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Delete last digit"
            className="w-16 h-16 sm:w-[68px] sm:h-[68px] mx-auto rounded-full text-white hover:bg-white/[0.08] active:scale-95 transition-all flex items-center justify-center"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          disabled={pin.length !== 6}
          onClick={() => validatePin(pin)}
          className="w-full min-h-[48px] rounded-full bg-[#F25C05] text-white text-sm font-semibold hover:bg-[#FF6B1A] active:scale-[0.98] disabled:opacity-35 transition-all"
        >
          Unlock Admin
        </button>
      </div>
    </div>
  );
}
