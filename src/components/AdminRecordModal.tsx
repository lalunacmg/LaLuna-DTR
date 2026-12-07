import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  EMPLOYEES,
  type EmployeeName,
  type TimeRecord,
} from '../types/dtr';
import type { AdminRecordPayload } from '../lib/dtrService';
import {
  dateAndTimeInputToMs,
  getLocalDateString,
  msToTimeInputValue,
} from '../lib/timeUtils';

interface AdminRecordModalProps {
  isOpen: boolean;
  record: TimeRecord | null;
  onClose: () => void;
  onSave: (
    existingRecord: TimeRecord | null,
    payload: AdminRecordPayload
  ) => Promise<void>;
}

export function AdminRecordModal({
  isOpen,
  record,
  onClose,
  onSave,
}: AdminRecordModalProps) {
  const [date, setDate] = useState(getLocalDateString());
  const [employee, setEmployee] = useState<EmployeeName>('Jhay');
  const [loginTime, setLoginTime] = useState('08:00');
  const [b1In, setB1In] = useState('');
  const [b1Out, setB1Out] = useState('');
  const [b2In, setB2In] = useState('');
  const [b2Out, setB2Out] = useState('');
  const [b3In, setB3In] = useState('');
  const [b3Out, setB3Out] = useState('');
  const [logoutTime, setLogoutTime] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (record) {
      setDate(record.date);
      setEmployee(record.employee);
      setLoginTime(msToTimeInputValue(record.loginAt));
      setB1In(msToTimeInputValue(record.break1In));
      setB1Out(msToTimeInputValue(record.break1Out));
      setB2In(msToTimeInputValue(record.break2In));
      setB2Out(msToTimeInputValue(record.break2Out));
      setB3In(msToTimeInputValue(record.break3In));
      setB3Out(msToTimeInputValue(record.break3Out));
      setLogoutTime(msToTimeInputValue(record.logoutAt));
    } else {
      setDate(getLocalDateString());
      setEmployee('Jhay');
      setLoginTime('08:00');
      setB1In('');
      setB1Out('');
      setB2In('');
      setB2Out('');
      setB3In('');
      setB3Out('');
      setLogoutTime('');
    }
  }, [isOpen, record]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const loginAt = dateAndTimeInputToMs(date, loginTime);
    if (loginAt === null) {
      setError('Log In time is required.');
      return;
    }

    const break1In = dateAndTimeInputToMs(date, b1In);
    const break1Out = dateAndTimeInputToMs(date, b1Out);
    const break2In = dateAndTimeInputToMs(date, b2In);
    const break2Out = dateAndTimeInputToMs(date, b2Out);
    const break3In = dateAndTimeInputToMs(date, b3In);
    const break3Out = dateAndTimeInputToMs(date, b3Out);
    const logoutAt = dateAndTimeInputToMs(date, logoutTime);

    if (break1In && break1Out && break1Out < break1In) {
      setError('1st Break Out cannot be earlier than 1st Break In.');
      return;
    }
    if (break2In && break2Out && break2Out < break2In) {
      setError('2nd Break Out cannot be earlier than 2nd Break In.');
      return;
    }
    if (break3In && break3Out && break3Out < break3In) {
      setError('3rd Break Out cannot be earlier than 3rd Break In.');
      return;
    }
    if (logoutAt && logoutAt < loginAt) {
      setError('Log Out cannot be earlier than Log In.');
      return;
    }

    setSaving(true);
    try {
      await onSave(record, {
        date,
        employee,
        loginAt,
        break1In,
        break1Out,
        break2In,
        break2Out,
        break3In,
        break3Out,
        logoutAt,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save record. Only the authorized admin account can override logged-out shifts.'
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    'w-full min-h-[44px] px-3.5 rounded-xl border border-white/[0.12] bg-[#1C1C20] text-base sm:text-sm text-white font-mono [color-scheme:dark] focus:border-[#F25C05] focus:outline-none transition-colors disabled:opacity-50';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="record-editor-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-md p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92dvh] overflow-y-auto bg-[#141417] rounded-t-[28px] sm:rounded-[28px] border border-white/[0.1] p-5 sm:p-6 safe-bottom space-y-5 shadow-[0_24px_60px_rgba(0,0,0,0.65)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2
              id="record-editor-title"
              className="font-display text-xl font-bold tracking-[-0.025em] text-white"
            >
              {record ? `Edit ${record.employee}'s Record` : 'Add DTR Entry'}
            </h2>
            <p className="text-xs text-[#A1A1AA] mt-0.5">
              Adjust actual shift timestamps — overbreak flags recalculate automatically
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="min-h-[36px] min-w-[36px] rounded-full bg-white/[0.08] flex items-center justify-center text-[#A1A1AA] hover:text-white hover:bg-white/[0.14]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 text-xs font-medium text-[#A1A1AA]">
              <span>Date</span>
              <input
                type="date"
                required
                disabled={record !== null}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-[#A1A1AA]">
              <span>Employee</span>
              <select
                disabled={record !== null}
                value={employee}
                onChange={(e) => setEmployee(e.target.value as EmployeeName)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-white/[0.12] bg-[#1C1C20] text-base sm:text-sm text-white focus:border-[#F25C05] focus:outline-none disabled:opacity-50"
              >
                {EMPLOYEES.map((emp) => (
                  <option key={emp} value={emp}>
                    {emp}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 text-xs font-medium text-[#A1A1AA]">
              <span>Log In *</span>
              <input
                type="time"
                required
                value={loginTime}
                onChange={(e) => setLoginTime(e.target.value)}
                className={inputClass}
              />
            </label>
            <label className="space-y-1.5 text-xs font-medium text-[#A1A1AA]">
              <span>Log Out</span>
              <input
                type="time"
                value={logoutTime}
                onChange={(e) => setLogoutTime(e.target.value)}
                className={inputClass}
              />
            </label>
          </div>

          <div className="space-y-3 pt-3 border-t border-white/[0.08]">
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 text-xs font-medium text-[#A1A1AA]">
                <span>1st Break In (30m)</span>
                <input
                  type="time"
                  value={b1In}
                  onChange={(e) => setB1In(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="space-y-1.5 text-xs font-medium text-[#A1A1AA]">
                <span>1st Break Out (Actual)</span>
                <input
                  type="time"
                  value={b1Out}
                  onChange={(e) => setB1Out(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 text-xs font-medium text-[#A1A1AA]">
                <span>2nd Break In (1h)</span>
                <input
                  type="time"
                  value={b2In}
                  onChange={(e) => setB2In(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="space-y-1.5 text-xs font-medium text-[#A1A1AA]">
                <span>2nd Break Out (Actual)</span>
                <input
                  type="time"
                  value={b2Out}
                  onChange={(e) => setB2Out(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5 text-xs font-medium text-[#A1A1AA]">
                <span>3rd Break In (30m)</span>
                <input
                  type="time"
                  value={b3In}
                  onChange={(e) => setB3In(e.target.value)}
                  className={inputClass}
                />
              </label>
              <label className="space-y-1.5 text-xs font-medium text-[#A1A1AA]">
                <span>3rd Break Out (Actual)</span>
                <input
                  type="time"
                  value={b3Out}
                  onChange={(e) => setB3Out(e.target.value)}
                  className={inputClass}
                />
              </label>
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-[#FF453A] bg-[#FF453A]/10 border border-[#FF453A]/30 rounded-2xl px-4 py-3">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-5 py-2 rounded-full bg-white/[0.08] text-sm font-medium text-[#FAFAFA] hover:bg-white/[0.14]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] px-6 py-2 rounded-full bg-[#F25C05] text-white text-sm font-semibold hover:bg-[#FF6B1A] disabled:opacity-55"
            >
              {saving ? 'Saving...' : 'Save Record'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
