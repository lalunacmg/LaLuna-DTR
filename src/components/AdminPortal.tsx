import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  FileSpreadsheet,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  EMPLOYEES,
  EXPORT_COLUMNS,
  type EmployeeName,
  type TimeRecord,
} from '../types/dtr';
import {
  adminClearDateRecords,
  adminDeleteRecord,
  adminSaveRecord,
  fetchOwnerRecords,
  type AdminRecordPayload,
} from '../lib/dtrService';
import {
  buildExportRow,
  exportDtrToCsv,
  exportDtrToExcel,
} from '../lib/exportUtils';
import {
  countOverLimitBreaks,
  getBreakOverbreakMap,
  getCompletedBreakHours,
  getCompletedWorkHours,
  getLocalDateString,
  getMonthStartDateString,
  getOffsetDateString,
} from '../lib/timeUtils';
import { AdminRecordModal } from './AdminRecordModal';

import {
  localAdminDeleteRecord,
  localAdminSaveRecord,
  localClearDateRecords,
  loadLocalRecords,
} from '../lib/localDtrStore';

interface AdminPortalProps {
  ownerId: string | null;
  storageMode: 'cloud' | 'local';
  onLocalRecordsChange?: (records: TimeRecord[]) => void;
}

type EmployeeFilter = 'All' | EmployeeName;

export function AdminPortal({
  ownerId,
  storageMode,
  onLocalRecordsChange,
}: AdminPortalProps) {
  const today = getLocalDateString();
  const [fromDate, setFromDate] = useState(getMonthStartDateString());
  const [toDate, setToDate] = useState(today);
  const [employeeFilter, setEmployeeFilter] = useState<EmployeeFilter>('All');
  const [overbreaksOnly, setOverbreaksOnly] = useState(false);

  const [allRecords, setAllRecords] = useState<TimeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [editingRecord, setEditingRecord] = useState<TimeRecord | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmClearToday, setConfirmClearToday] = useState(false);
  const [clearingToday, setClearingToday] = useState(false);

  const todayCount = useMemo(
    () => allRecords.filter((rec) => rec.date === getLocalDateString()).length,
    [allRecords]
  );

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      if (storageMode === 'local' || !ownerId) {
        const localData = loadLocalRecords();
        setAllRecords(localData);
        onLocalRecordsChange?.(localData);
      } else {
        const data = await fetchOwnerRecords(ownerId, 500);
        setAllRecords(data);
      }
    } finally {
      setLoading(false);
    }
  }, [ownerId, storageMode, onLocalRecordsChange]);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      setFeedback((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const filteredRecords = useMemo(() => {
    return allRecords.filter((rec) => {
      if (fromDate && rec.date < fromDate) return false;
      if (toDate && rec.date > toDate) return false;
      if (employeeFilter !== 'All' && rec.employee !== employeeFilter) {
        return false;
      }
      if (overbreaksOnly && countOverLimitBreaks(rec) === 0) {
        return false;
      }
      return true;
    });
  }, [allRecords, fromDate, toDate, employeeFilter, overbreaksOnly]);

  const summary = useMemo(() => {
    let totalWork = 0;
    let totalBreaks = 0;
    let overLimitBreaks = 0;
    for (const rec of filteredRecords) {
      totalBreaks += getCompletedBreakHours(rec);
      const work = getCompletedWorkHours(rec);
      if (work !== null) totalWork += work;
      overLimitBreaks += countOverLimitBreaks(rec);
    }
    return {
      shifts: filteredRecords.length,
      totalWork: Math.round(totalWork * 100) / 100,
      totalBreaks: Math.round(totalBreaks * 100) / 100,
      overLimitBreaks,
    };
  }, [filteredRecords]);

  const applyDatePreset = (preset: 'today' | 'week' | 'month' | 'all') => {
    const currentToday = getLocalDateString();
    if (preset === 'today') {
      setFromDate(currentToday);
      setToDate(currentToday);
    } else if (preset === 'week') {
      setFromDate(getOffsetDateString(-6));
      setToDate(currentToday);
    } else if (preset === 'month') {
      setFromDate(getMonthStartDateString());
      setToDate(currentToday);
    } else {
      setFromDate('');
      setToDate('');
    }
  };

  const handleExportCsv = () => {
    if (filteredRecords.length === 0) {
      showToast('No records found in the selected date range.');
      return;
    }
    exportDtrToCsv(filteredRecords, fromDate || 'all', toDate || 'latest');
    showToast(`Exported ${filteredRecords.length} record(s) to CSV.`);
  };

  const handleExportExcel = () => {
    if (filteredRecords.length === 0) {
      showToast('No records found in the selected date range.');
      return;
    }
    exportDtrToExcel(filteredRecords, fromDate || 'all', toDate || 'latest');
    showToast(`Exported ${filteredRecords.length} record(s) to Excel (.xlsx).`);
  };

  const handleSaveRecord = async (
    existing: TimeRecord | null,
    payload: AdminRecordPayload
  ) => {
    if (storageMode === 'local' || !ownerId) {
      const updated = localAdminSaveRecord(existing, payload);
      setAllRecords(updated);
      onLocalRecordsChange?.(updated);
    } else {
      await adminSaveRecord(ownerId, existing, payload);
      await loadRecords();
    }
    showToast(existing ? 'Record updated.' : 'New DTR record added.');
  };

  const handleDeleteRecord = async (recordId: string) => {
    if (storageMode === 'local' || !ownerId) {
      const updated = localAdminDeleteRecord(recordId);
      setAllRecords(updated);
      onLocalRecordsChange?.(updated);
    } else {
      await adminDeleteRecord(recordId);
      await loadRecords();
    }
    setConfirmDeleteId(null);
    showToast('Record deleted.');
  };

  const handleClearToday = async () => {
    const currentToday = getLocalDateString();
    setClearingToday(true);
    try {
      let cleared = 0;
      if (storageMode === 'local' || !ownerId) {
        const result = localClearDateRecords(currentToday);
        cleared = result.removedCount;
        setAllRecords(result.records);
        onLocalRecordsChange?.(result.records);
      } else {
        cleared = await adminClearDateRecords(allRecords, currentToday);
        await loadRecords();
      }
      setConfirmClearToday(false);
      showToast(
        cleared > 0
          ? `Cleared ${cleared} log${cleared === 1 ? '' : 's'} for today (${currentToday}).`
          : `No logs found for today (${currentToday}).`
      );
    } finally {
      setClearingToday(false);
    }
  };

  return (
    <main className="max-w-5xl mx-auto px-3 sm:px-6 py-5 sm:py-8 safe-x safe-bottom space-y-5">
      {/* Header & Extraction Controls */}
      <section className="bg-[#111113] rounded-[24px] p-5 sm:p-6 shadow-[0_8px_28px_rgba(0,0,0,0.4)] border border-white/[0.08] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-[-0.03em] text-white">
              Admin Extraction
            </h1>
            <p className="text-xs sm:text-sm text-[#A1A1AA] mt-0.5">
              Customize dates, inspect tagged overbreaks, and export CSV or Excel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {confirmClearToday ? (
              <div className="inline-flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={clearingToday}
                  onClick={() => void handleClearToday()}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full bg-[#FF453A] text-xs sm:text-[13px] font-semibold text-white hover:bg-[#FF5B52] disabled:opacity-55 whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{clearingToday ? 'Clearing...' : "Confirm Clear Today"}</span>
                </button>
                <button
                  type="button"
                  disabled={clearingToday}
                  onClick={() => setConfirmClearToday(false)}
                  className="min-h-[40px] px-3 py-2 rounded-full bg-white/[0.08] text-xs sm:text-[13px] font-medium text-[#A1A1AA] hover:text-white whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={todayCount === 0}
                onClick={() => setConfirmClearToday(true)}
                className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full border border-[#FF453A]/40 bg-[#FF453A]/10 text-xs sm:text-[13px] font-semibold text-[#FF453A] hover:bg-[#FF453A]/20 disabled:opacity-35 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Today&apos;s Log{todayCount > 0 ? ` (${todayCount})` : ''}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setEditingRecord(null);
                setEditorOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-full bg-white/[0.08] text-xs sm:text-[13px] font-medium text-white hover:bg-white/[0.14] whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#F25C05]" />
              <span>Add Entry</span>
            </button>
            <button
              type="button"
              onClick={() => void loadRecords()}
              aria-label="Refresh records"
              className="inline-flex items-center justify-center min-h-[40px] min-w-[40px] rounded-full bg-white/[0.08] text-[#A1A1AA] hover:text-white hover:bg-white/[0.14]"
            >
              <RefreshCw
                className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
        </div>

        {/* Date Range & Segmented Staff Filter */}
        <div className="pt-4 border-t border-white/[0.08] space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
            <label className="sm:col-span-4 space-y-1.5 text-xs font-medium text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#F5D061]" />
                From Date
              </span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-white/[0.12] bg-[#1C1C20] text-base sm:text-sm text-white font-mono [color-scheme:dark] focus:border-[#F25C05] focus:outline-none transition-colors"
              />
            </label>

            <label className="sm:col-span-4 space-y-1.5 text-xs font-medium text-[#A1A1AA]">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#F5D061]" />
                To Date
              </span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-white/[0.12] bg-[#1C1C20] text-base sm:text-sm text-white font-mono [color-scheme:dark] focus:border-[#F25C05] focus:outline-none transition-colors"
              />
            </label>

            {/* Segmented Picker */}
            <div className="sm:col-span-4 space-y-1.5">
              <span className="block text-xs font-medium text-[#A1A1AA]">
                Employee
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-[#1C1C20] border border-white/[0.08] rounded-xl min-h-[44px]">
                {(['All', ...EMPLOYEES] as const).map((emp) => (
                  <button
                    key={emp}
                    type="button"
                    onClick={() => setEmployeeFilter(emp)}
                    className={`rounded-lg text-xs sm:text-[13px] font-semibold transition-all whitespace-nowrap ${
                      employeeFilter === emp
                        ? 'bg-[#F25C05] text-white shadow-[0_2px_8px_rgba(242,92,5,0.35)]'
                        : 'text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    {emp}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Date Presets, Overbreak Toggle & Export CTAs */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'today', label: 'Today' },
                  { id: 'week', label: 'Last 7 Days' },
                  { id: 'month', label: 'This Month' },
                  { id: 'all', label: 'All Dates' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyDatePreset(preset.id)}
                  className="min-h-[34px] px-3.5 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-xs font-medium text-[#FAFAFA] transition-colors whitespace-nowrap"
                >
                  {preset.label}
                </button>
              ))}

              <button
                type="button"
                onClick={() => setOverbreaksOnly((v) => !v)}
                className={`min-h-[34px] px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap inline-flex items-center gap-1.5 border ${
                  overbreaksOnly
                    ? 'bg-[#FF453A]/20 border-[#FF453A] text-[#FF453A]'
                    : 'bg-white/[0.05] border-white/[0.1] text-[#A1A1AA] hover:text-white'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Overbreaks Only</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredRecords.length === 0}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2 rounded-full border border-[#F25C05]/70 bg-transparent text-[#F5D061] text-xs sm:text-[13px] font-semibold hover:bg-[#F25C05]/15 active:scale-[0.98] disabled:opacity-35 transition-all whitespace-nowrap"
              >
                <Download className="w-4 h-4 shrink-0" />
                <span>Export CSV</span>
              </button>
              <button
                type="button"
                onClick={handleExportExcel}
                disabled={filteredRecords.length === 0}
                className="inline-flex items-center justify-center gap-1.5 min-h-[42px] px-5 py-2 rounded-full bg-[#F25C05] text-white text-xs sm:text-[13px] font-semibold hover:bg-[#FF6B1A] active:scale-[0.98] disabled:opacity-35 transition-all whitespace-nowrap shadow-[0_4px_16px_rgba(242,92,5,0.35)]"
              >
                <FileSpreadsheet className="w-4 h-4 shrink-0" />
                <span>Export Excel</span>
              </button>
            </div>
          </div>
        </div>

        {feedback && (
          <p className="text-xs font-medium text-[#22C55E] bg-[#22C55E]/10 border border-[#22C55E]/25 rounded-2xl px-4 py-2.5">
            {feedback}
          </p>
        )}
      </section>

      {/* Summary Metrics */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#111113] rounded-[20px] p-4 border border-white/[0.08]">
          <p className="text-xs text-[#A1A1AA]">Matching Shifts</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-semibold tracking-[-0.02em] text-white">
            {summary.shifts}
          </p>
        </div>
        <div className="bg-[#111113] rounded-[20px] p-4 border border-white/[0.08]">
          <p className="text-xs text-[#A1A1AA]">Total Work Hrs</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-semibold tracking-[-0.02em] text-[#22C55E]">
            {summary.totalWork.toFixed(2)}
          </p>
        </div>
        <div className="bg-[#111113] rounded-[20px] p-4 border border-white/[0.08]">
          <p className="text-xs text-[#A1A1AA]">Total Breaks (Hrs)</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-semibold tracking-[-0.02em] text-[#F5D061]">
            {summary.totalBreaks.toFixed(2)}
          </p>
        </div>
        <div
          className={`rounded-[20px] p-4 border ${
            summary.overLimitBreaks > 0
              ? 'bg-[#FF453A]/10 border-[#FF453A]/35'
              : 'bg-[#111113] border-white/[0.08]'
          }`}
        >
          <p className="text-xs text-[#A1A1AA]">Tagged Overbreaks</p>
          <p
            className={`mt-1 font-mono tabular-nums text-2xl font-semibold tracking-[-0.02em] ${
              summary.overLimitBreaks > 0 ? 'text-[#FF453A]' : 'text-white'
            }`}
          >
            {summary.overLimitBreaks}
          </p>
        </div>
      </section>

      {/* Extraction Preview Table */}
      <section className="bg-[#111113] rounded-[24px] overflow-hidden border border-white/[0.08] shadow-[0_8px_28px_rgba(0,0,0,0.4)]">
        <div className="px-4 sm:px-5 py-4 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold tracking-[-0.02em] text-white">
              DTR Extraction Preview
            </h2>
            <p className="text-[11px] text-[#71717A] sm:hidden">
              Swipe horizontally to view all columns
            </p>
          </div>
          <span className="text-xs text-[#A1A1AA] font-mono tabular-nums">
            {filteredRecords.length}{' '}
            {filteredRecords.length === 1 ? 'row' : 'rows'}
          </span>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-[#A1A1AA]">
            Loading time records...
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="p-10 text-center space-y-1.5">
            <p className="text-sm font-semibold text-white">
              No DTR records match these filters
            </p>
            <p className="text-xs text-[#A1A1AA]">
              Adjust the date filters above or wait for Jhay &amp; Bong to clock
              in on the Staff Terminal.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto overscroll-x-contain">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] bg-[#18181B] text-[11px] sm:text-xs font-medium text-[#A1A1AA]">
                  {EXPORT_COLUMNS.map((col) => (
                    <th
                      key={col}
                      className="px-3.5 py-3 whitespace-nowrap font-medium"
                    >
                      {col}
                    </th>
                  ))}
                  <th className="px-3.5 py-3 whitespace-nowrap text-right font-medium">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs sm:text-[13px]">
                {filteredRecords.map((rec) => {
                  const row = buildExportRow(rec);
                  const obMap = getBreakOverbreakMap(rec);
                  const hasOverbreak = row['Overbreak(s)'] !== 'None';

                  return (
                    <tr
                      key={rec.id}
                      className={`transition-colors ${
                        hasOverbreak
                          ? 'bg-[#FF453A]/[0.04] hover:bg-[#FF453A]/[0.08]'
                          : 'hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className="px-3.5 py-3.5 font-mono tabular-nums whitespace-nowrap text-white">
                        {row.Date}
                      </td>
                      <td className="px-3.5 py-3.5 whitespace-nowrap text-[#A1A1AA]">
                        {row.Day}
                      </td>
                      <td className="px-3.5 py-3.5 whitespace-nowrap font-semibold text-white">
                        {row.Employee}
                      </td>
                      <td className="px-3.5 py-3.5 font-mono tabular-nums whitespace-nowrap text-[#FAFAFA]">
                        {row['Log In'] || '—'}
                      </td>
                      <td className="px-3.5 py-3.5 font-mono tabular-nums whitespace-nowrap text-[#FAFAFA]">
                        {row['1st Break In'] || '—'}
                      </td>
                      <td className="px-3.5 py-3.5 font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            obMap[1] ? 'text-[#FF453A] font-semibold' : 'text-[#FAFAFA]'
                          }
                        >
                          {row['1st Break Out'] || '—'}
                        </span>
                        {obMap[1] && (
                          <span className="block text-[10px] font-semibold text-[#FF453A]">
                            OVERBREAK ({obMap[1].overLabel})
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 font-mono tabular-nums whitespace-nowrap text-[#FAFAFA]">
                        {row['2nd Break In'] || '—'}
                      </td>
                      <td className="px-3.5 py-3.5 font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            obMap[2] ? 'text-[#FF453A] font-semibold' : 'text-[#FAFAFA]'
                          }
                        >
                          {row['2nd Break Out'] || '—'}
                        </span>
                        {obMap[2] && (
                          <span className="block text-[10px] font-semibold text-[#FF453A]">
                            OVERBREAK ({obMap[2].overLabel})
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 font-mono tabular-nums whitespace-nowrap text-[#FAFAFA]">
                        {row['3rd Break In'] || '—'}
                      </td>
                      <td className="px-3.5 py-3.5 font-mono tabular-nums whitespace-nowrap">
                        <span
                          className={
                            obMap[3] ? 'text-[#FF453A] font-semibold' : 'text-[#FAFAFA]'
                          }
                        >
                          {row['3rd Break Out'] || '—'}
                        </span>
                        {obMap[3] && (
                          <span className="block text-[10px] font-semibold text-[#FF453A]">
                            OVERBREAK ({obMap[3].overLabel})
                          </span>
                        )}
                      </td>
                      <td className="px-3.5 py-3.5 font-mono tabular-nums whitespace-nowrap text-[#FAFAFA]">
                        {row['Log Out'] || '—'}
                      </td>
                      <td className="px-3.5 py-3.5 font-mono tabular-nums whitespace-nowrap font-semibold text-[#F5D061]">
                        {row['Total Breaks (Hrs)']}
                      </td>
                      <td className="px-3.5 py-3.5 font-mono tabular-nums whitespace-nowrap font-semibold text-[#22C55E]">
                        {row['Total Work Hrs'] || '—'}
                      </td>
                      <td className="px-3.5 py-3.5 whitespace-nowrap">
                        {hasOverbreak ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#FF453A]">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                            <span>{row['Overbreak(s)']}</span>
                          </span>
                        ) : (
                          <span className="text-xs text-[#71717A]">None</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap text-right">
                        {confirmDeleteId === rec.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleDeleteRecord(rec.id)}
                              className="px-3 py-1.5 rounded-full bg-[#FF453A] text-white text-xs font-semibold hover:bg-[#FF5B52]"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2.5 py-1.5 rounded-full text-xs font-medium text-[#A1A1AA] hover:bg-white/[0.08]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit ${rec.employee} ${rec.date}`}
                              onClick={() => {
                                setEditingRecord(rec);
                                setEditorOpen(true);
                              }}
                              className="min-h-[34px] min-w-[34px] rounded-full inline-flex items-center justify-center text-[#A1A1AA] hover:text-white hover:bg-white/[0.1]"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${rec.employee} ${rec.date}`}
                              onClick={() => setConfirmDeleteId(rec.id)}
                              className="min-h-[34px] min-w-[34px] rounded-full inline-flex items-center justify-center text-[#71717A] hover:text-[#FF453A] hover:bg-[#FF453A]/15"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminRecordModal
        isOpen={editorOpen}
        record={editingRecord}
        onClose={() => setEditorOpen(false)}
        onSave={handleSaveRecord}
      />
    </main>
  );
}
