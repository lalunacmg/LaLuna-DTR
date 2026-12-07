import * as XLSX from 'xlsx';
import {
  EXPORT_COLUMNS,
  type DtrExportRow,
  type TimeRecord,
} from '../types/dtr';
import {
  formatOverbreakSummaryTag,
  formatTimestamp12h,
  getCompletedBreakHours,
  getCompletedWorkHours,
} from './timeUtils';

export function buildExportRow(record: TimeRecord): DtrExportRow {
  const totalBreaksHrs = getCompletedBreakHours(record);
  const totalWorkHrs = getCompletedWorkHours(record);

  return {
    Date: record.date,
    Day: record.day,
    Employee: record.employee,
    'Log In': formatTimestamp12h(record.loginAt),
    '1st Break In': formatTimestamp12h(record.break1In),
    '1st Break Out': formatTimestamp12h(record.break1Out),
    '2nd Break In': formatTimestamp12h(record.break2In),
    '2nd Break Out': formatTimestamp12h(record.break2Out),
    '3rd Break In': formatTimestamp12h(record.break3In),
    '3rd Break Out': formatTimestamp12h(record.break3Out),
    'Log Out': formatTimestamp12h(record.logoutAt),
    'Total Breaks (Hrs)': totalBreaksHrs.toFixed(2),
    'Total Work Hrs': totalWorkHrs !== null ? totalWorkHrs.toFixed(2) : '',
    'Overbreak(s)': formatOverbreakSummaryTag(record),
  };
}

function escapeCsvCell(value: string): string {
  if (/[",\n\r]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Reliable cross-platform file download for iOS Safari, iPadOS, Android Chrome, and Desktop.
 * Defers URL.revokeObjectURL so iOS Safari does not cancel the blob download prematurely.
 */
function triggerMobileFriendlyDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 1500);
}

export function exportDtrToCsv(
  records: TimeRecord[],
  fromDate: string,
  toDate: string
): void {
  const rows = records.map(buildExportRow);
  const headerLine = EXPORT_COLUMNS.map((col) => escapeCsvCell(col)).join(',');
  const bodyLines = rows.map((row) =>
    EXPORT_COLUMNS.map((col) => escapeCsvCell(row[col])).join(',')
  );

  // UTF-8 BOM ensures clean accented/symbol rendering in Excel on iOS, Android, macOS, and Windows
  const csvContent = `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerMobileFriendlyDownload(blob, `LaLuna_DTR_${fromDate}_to_${toDate}.csv`);
}

export function exportDtrToExcel(
  records: TimeRecord[],
  fromDate: string,
  toDate: string
): void {
  const rows = records.map((record) => {
    const formatted = buildExportRow(record);
    return {
      Date: formatted.Date,
      Day: formatted.Day,
      Employee: formatted.Employee,
      'Log In': formatted['Log In'],
      '1st Break In': formatted['1st Break In'],
      '1st Break Out': formatted['1st Break Out'],
      '2nd Break In': formatted['2nd Break In'],
      '2nd Break Out': formatted['2nd Break Out'],
      '3rd Break In': formatted['3rd Break In'],
      '3rd Break Out': formatted['3rd Break Out'],
      'Log Out': formatted['Log Out'],
      'Total Breaks (Hrs)': Number(formatted['Total Breaks (Hrs)']),
      'Total Work Hrs':
        formatted['Total Work Hrs'] !== ''
          ? Number(formatted['Total Work Hrs'])
          : '',
      'Overbreak(s)': formatted['Overbreak(s)'],
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(rows, {
    header: [...EXPORT_COLUMNS],
  });

  worksheet['!cols'] = [
    { wch: 13 }, // Date
    { wch: 12 }, // Day
    { wch: 11 }, // Employee
    { wch: 12 }, // Log In
    { wch: 14 }, // 1st Break In
    { wch: 14 }, // 1st Break Out
    { wch: 14 }, // 2nd Break In
    { wch: 14 }, // 2nd Break Out
    { wch: 14 }, // 3rd Break In
    { wch: 14 }, // 3rd Break Out
    { wch: 12 }, // Log Out
    { wch: 18 }, // Total Breaks (Hrs)
    { wch: 16 }, // Total Work Hrs
    { wch: 36 }, // Overbreak(s)
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'LaLuna DTR');

  const arrayBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerMobileFriendlyDownload(blob, `LaLuna_DTR_${fromDate}_to_${toDate}.xlsx`);
}
