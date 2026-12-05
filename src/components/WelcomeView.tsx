import { FormEvent, useState } from 'react';
import { AlertCircle, ArrowRight, BookOpen, CheckCircle2, RefreshCw, Sparkles } from 'lucide-react';
import { APP_CONFIG } from '../config';
import { BADGE_DEFINITIONS } from '../data/sampleQuestions';
import { BadgeId, StudentProfile, SubmitAttemptPayload } from '../types';
import { BadgeMedallion } from './BadgeArtwork';

interface WelcomeViewProps {
  initialProfile: StudentProfile | null;
  questionCount: number;
  earnedBadges: BadgeId[];
  isDemo: boolean;
  loadingQuestions: boolean;
  questionsError: string | null;
  pendingSubmissions: SubmitAttemptPayload[];
  retryingPending: boolean;
  onRetryPending: () => void;
  onReloadQuestions: () => void;
  onStartQuiz: (profile: StudentProfile) => void;
  onOpenGuide: () => void;
}

export function WelcomeView({
  initialProfile,
  questionCount,
  earnedBadges,
  isDemo,
  loadingQuestions,
  questionsError,
  pendingSubmissions,
  retryingPending,
  onRetryPending,
  onReloadQuestions,
  onStartQuiz,
  onOpenGuide,
}: WelcomeViewProps) {
  const [hoTen, setHoTen] = useState(initialProfile?.hoTen || '');
  const [lop, setLop] = useState(initialProfile?.lop || '');
  const [formError, setFormError] = useState<string | null>(null);

  const roundCount = Math.min(APP_CONFIG.QUESTIONS_PER_ROUND, Math.max(questionCount, 0));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanName = hoTen.trim().replace(/\s+/g, ' ');
    const cleanClass = lop.trim().toUpperCase();

    if (!cleanName) {
      setFormError('Vui lòng nhập họ và tên của em.');
      return;
    }
    if (!cleanClass) {
      setFormError('Vui lòng nhập hoặc chọn tên lớp.');
      return;
    }
    if (questionCount === 0) {
      setFormError('Kho câu hỏi hiện đang trống. Thầy/cô cần nhập câu hỏi trước khi bắt đầu.');
      return;
    }

    setFormError(null);
    onStartQuiz({ hoTen: cleanName, lop: cleanClass });
  };

  return (
    <div className="space-y-6">
      {pendingSubmissions.length > 0 && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-900 dark:text-amber-200">
              <p className="font-semibold">
                Có {pendingSubmissions.length} lượt làm bài chưa gửi được lên Google Sheets.
              </p>
              <p className="text-amber-800 dark:text-amber-300 mt-0.5">
                Kết quả đã được lưu tạm an toàn trên máy. Nhấn nút bên cạnh để gửi lại khi có mạng.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRetryPending}
            disabled={retryingPending}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <RefreshCw className={`w-4 h-4 ${retryingPending ? 'animate-spin' : ''}`} />
            {retryingPending ? 'Đang gửi...' : 'Gửi lại ngay'}
          </button>
        </div>
      )}

      {questionsError && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
            <div className="text-sm text-red-800 dark:text-red-200">
              <p className="font-semibold">Không thể tải ngân hàng câu hỏi</p>
              <p className="mt-0.5">{questionsError}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onReloadQuestions}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-4 h-4" />
            Thử tải lại
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Cột chính: Thông tin học sinh & Nút Bắt đầu */}
        <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">
              <span>Môn Tin học</span>
              <span aria-hidden="true">·</span>
              <span>Khối {APP_CONFIG.GRADE_LEVEL}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {loadingQuestions ? 'Đang tải kho đề...' : `${questionCount} câu trong kho`}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
              Luyện tập trắc nghiệm Tin học mỗi ngày
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
              Mỗi lượt gồm <span className="font-semibold text-slate-900 dark:text-slate-200 tabular-nums">{roundCount || APP_CONFIG.QUESTIONS_PER_ROUND} câu</span> ngẫu nhiên.
              Chọn đáp án để xem kết quả và giải thích ngay lập tức.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="student-name"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Họ và tên học sinh <span className="text-red-600 dark:text-red-400">*</span>
                </label>
                <input
                  id="student-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Ví dụ: Nguyễn Minh Anh"
                  value={hoTen}
                  onChange={(e) => {
                    setHoTen(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent text-base"
                />
              </div>

              <div>
                <label
                  htmlFor="student-class"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Lớp <span className="text-red-600 dark:text-red-400">*</span>
                </label>
                <input
                  id="student-class"
                  type="text"
                  placeholder="Ví dụ: 10A1"
                  value={lop}
                  onChange={(e) => {
                    setLop(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent text-base uppercase"
                />

                <div className="mt-2.5 flex flex-wrap gap-2">
                  {APP_CONFIG.SUGGESTED_CLASSES.map((cls) => {
                    const selected = lop.trim().toUpperCase() === cls;
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => {
                          setLop(cls);
                          if (formError) setFormError(null);
                        }}
                        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                          selected
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 px-4 py-3 text-sm text-red-700 dark:text-red-300 flex items-center gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loadingQuestions}
                className="w-full min-h-[52px] px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold text-base shadow-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                <span>{loadingQuestions ? 'Đang chuẩn bị đề...' : 'Bắt đầu làm bài'}</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            </form>
          </div>

          {isDemo && (
            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Đang chạy ở Chế độ thử (lưu tạm trên máy, chưa gắn link Google Sheets).
              </span>
              <button
                type="button"
                onClick={onOpenGuide}
                className="text-blue-600 dark:text-blue-400 font-semibold hover:underline text-left sm:text-right whitespace-nowrap shrink-0 cursor-pointer"
              >
                Xem hướng dẫn kết nối Sheet
              </button>
            </div>
          )}
        </section>

        {/* Cột phụ: Quy tắc điểm thưởng & Huy hiệu nhanh */}
        <aside className="lg:col-span-5 flex flex-col gap-6">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-sm flex-1">
            <div className="flex items-center gap-2.5 mb-4">
              <BookOpen className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Cách tính điểm & Nhiệm vụ
              </h2>
            </div>

            <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>
                  Mỗi câu trả lời đúng cộng <strong className="text-slate-900 dark:text-slate-100">+10 điểm</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span>
                  Chuỗi đúng liên tiếp: <strong className="text-slate-900 dark:text-slate-100">3 câu +5 điểm</strong>, <strong className="text-slate-900 dark:text-slate-100">5 câu +10 điểm</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <span>
                  Đáp án A/B/C/D giữ đúng vị trí theo đề gốc, không đổi đáp án sau khi đã chọn.
                </span>
              </li>
            </ul>

            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Huy hiệu của em
                </h3>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {earnedBadges.length}/{BADGE_DEFINITIONS.length} đã đạt
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {BADGE_DEFINITIONS.map((b) => {
                  const has = earnedBadges.includes(b.id);
                  return (
                    <div
                      key={b.id}
                      className={`p-2.5 rounded-xl border flex items-center gap-2.5 ${
                        has
                          ? 'bg-slate-50 dark:bg-slate-800/70 border-slate-200 dark:border-slate-700'
                          : 'bg-slate-50/40 dark:bg-slate-900/40 border-slate-200/60 dark:border-slate-800/60 opacity-65'
                      }`}
                    >
                      <BadgeMedallion badgeId={b.id} earned={has} size="sm" />
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {b.ten}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
