import { AttemptRecord } from '../types';

/**
 * Chống CSV formula injection khi mở bằng Excel (=, +, -, @ ở đầu ô)
 */
function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  if (mins === 0) return `${rem} giây`;
  return `${mins} phút ${rem.toString().padStart(2, '0')} giây`;
}

export function formatDateTimeVi(isoString: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function downloadAttemptsCsv(attempts: AttemptRecord[], filename = 'ket-qua-on-tap-tin-hoc.csv') {
  const headers = ['Họ và tên', 'Lớp', 'Điểm', 'Số câu đúng', 'Tổng số câu', 'Thời gian làm (giây)', 'Thời điểm nộp'];
  const rows = attempts.map((a) => [
    escapeCsvCell(a.hoTen),
    escapeCsvCell(a.lop),
    escapeCsvCell(a.diem),
    escapeCsvCell(a.soCauDung),
    escapeCsvCell(a.tongSoCau),
    escapeCsvCell(a.thoiGianLamBai),
    escapeCsvCell(formatDateTimeVi(a.thoiGian)),
  ]);

  // Thêm BOM UTF-8 (\uFEFF) để Microsoft Excel hiển thị chuẩn tiếng Việt có dấu
  const csvContent = '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
