import { useState } from 'react';
import { Check, Copy, FileCode2, X } from 'lucide-react';
import codeGsSource from '../../google-apps-script/Code.gs?raw';

interface SetupGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export function SetupGuideModal({ open, onClose }: SetupGuideModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeGsSource);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback nếu clipboard API bị chặn
      const textarea = document.createElement('textarea');
      textarea.value = codeGsSource;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileCode2 className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" />
            <h2
              id="guide-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100 truncate"
            >
              Hướng dẫn kết nối Google Sheets & Apps Script
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hướng dẫn"
            className="min-h-[40px] min-w-[40px] rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          <ol className="space-y-3 list-decimal list-inside">
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Tạo Google Sheet:</strong> Mở Google Drive, tạo một bảng tính Google Sheets mới (ví dụ: <em>Dữ liệu Ôn tập Tin học</em>). Không cần tạo sẵn các tab, Apps Script sẽ tự động tạo đủ 4 sheet (<code>Questions</code>, <code>Attempts</code>, <code>Answers</code>, <code>Badges</code>).
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Dán mã Apps Script:</strong> Trong Google Sheet vừa tạo, chọn menu <strong>Tiện ích mở rộng (Extensions) &rarr; Apps Script</strong>. Xóa hết mã mặc định và dán toàn bộ nội dung tệp <code>Code.gs</code> bên dưới vào, rồi nhấn Lưu.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Đặt mật khẩu giáo viên (bảo mật phía máy chủ):</strong> Vào biểu tượng <strong>Cài đặt dự án (Project Settings)</strong> bên trái &rarr; kéo xuống mục <strong>Thuộc tính tập lệnh (Script Properties)</strong> &rarr; nhấn <em>Thêm thuộc tính tập lệnh</em> với Tên: <code>TEACHER_PASSWORD</code>, Giá trị: mật khẩu thầy/cô tự chọn.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Triển khai Web App:</strong> Nhấn nút <strong>Triển khai (Deploy) &rarr; Tùy chọn triển khai mới (New deployment)</strong> &rarr; chọn loại <strong>Ứng dụng web (Web app)</strong> &rarr; mục <em>Thực thi dưới tư cách</em> chọn <strong>Tôi (Me)</strong> &rarr; mục <em>Ai có quyền truy cập</em> chọn <strong>Bất kỳ ai (Anyone)</strong> &rarr; nhấn Triển khai và cấp quyền.
            </li>
            <li>
              <strong className="text-slate-900 dark:text-slate-100">Gắn URL vào web app:</strong> Sao chép URL kết thúc bằng <code>/exec</code>, dán vào biến <code>APPS_SCRIPT_URL</code> trong tệp <code>src/config.ts</code>, sau đó build/triển khai web app và gửi link cho học sinh qua Zalo.
            </li>
          </ol>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-100/80 dark:bg-slate-900">
              <span className="font-mono text-xs font-semibold text-slate-700 dark:text-slate-300">
                google-apps-script/Code.gs
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Đã sao chép' : 'Sao chép toàn bộ mã'}
              </button>
            </div>
            <pre className="p-4 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto max-h-72 leading-relaxed">
              {codeGsSource}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
