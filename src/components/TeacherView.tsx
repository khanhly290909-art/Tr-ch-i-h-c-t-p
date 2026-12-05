import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { SAMPLE_QUESTIONS } from '../data/sampleQuestions';
import {
  fetchTeacherAttempts,
  fetchTeacherStats,
  hasDemoTeacherPassword,
  isDemoMode,
  saveQuestionsToBank,
  setupDemoTeacherPassword,
  verifyTeacherPassword,
} from '../services/api';
import { AttemptRecord, ParseResult, Question, TeacherStats } from '../types';
import { downloadAttemptsCsv, formatDateTimeVi, formatDuration } from '../utils/csv';
import { parseWordQuestions, WORD_SAMPLE_TEMPLATE } from '../utils/wordParser';

interface TeacherViewProps {
  onQuestionsUpdated: () => void;
  onOpenGuide: () => void;
  onBackToStudent: () => void;
}

type TeacherTab = 'import' | 'stats' | 'results';

export function TeacherView({
  onQuestionsUpdated,
  onOpenGuide,
  onBackToStudent,
}: TeacherViewProps) {
  const demo = isDemoMode();
  const [hasDemoPw, setHasDemoPw] = useState<boolean>(() => (demo ? hasDemoTeacherPassword() : true));
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmDemoPw, setConfirmDemoPw] = useState('');
  const [sessionPassword, setSessionPassword] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<TeacherTab>('import');

  // Tab 1: Nhập câu hỏi
  const [chuDe, setChuDe] = useState('Chương 1: Thông tin và dữ liệu');
  const [rawWordText, setRawWordText] = useState('');
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [importMode, setImportMode] = useState<'append' | 'replace'>('append');
  const [confirmReplace, setConfirmReplace] = useState(false);
  const [savingQuestions, setSavingQuestions] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Tab 2: Thống kê
  const [stats, setStats] = useState<TeacherStats | null>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [filterLopStats, setFilterLopStats] = useState('');
  const [filterChuDeStats, setFilterChuDeStats] = useState('');

  // Tab 3: Kết quả học sinh
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [attemptsLoading, setAttemptsLoading] = useState(false);
  const [attemptsError, setAttemptsError] = useState<string | null>(null);
  const [searchStudent, setSearchStudent] = useState('');
  const [filterLopResults, setFilterLopResults] = useState('');

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!passwordInput.trim()) {
      setAuthError('Vui lòng nhập mật khẩu giáo viên.');
      return;
    }

    setAuthLoading(true);
    try {
      if (demo && !hasDemoPw) {
        if (passwordInput.trim().length < 4) {
          setAuthError('Mật khẩu tạm cần ít nhất 4 ký tự.');
          setAuthLoading(false);
          return;
        }
        if (passwordInput !== confirmDemoPw) {
          setAuthError('Hai lần nhập mật khẩu chưa khớp.');
          setAuthLoading(false);
          return;
        }
        await setupDemoTeacherPassword(passwordInput);
        setHasDemoPw(true);
        setSessionPassword(passwordInput);
        setPasswordInput('');
        setConfirmDemoPw('');
        return;
      }

      await verifyTeacherPassword(passwordInput);
      setSessionPassword(passwordInput);
      setPasswordInput('');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Xác thực mật khẩu thất bại.');
    } finally {
      setAuthLoading(false);
    }
  };

  const loadStats = useCallback(async () => {
    if (!sessionPassword) return;
    setStatsLoading(true);
    setStatsError(null);
    try {
      const data = await fetchTeacherStats(sessionPassword, {
        lop: filterLopStats,
        chuDe: filterChuDeStats,
      });
      setStats(data);
    } catch (err) {
      setStatsError(err instanceof Error ? err.message : 'Không thể tải dữ liệu thống kê.');
    } finally {
      setStatsLoading(false);
    }
  }, [sessionPassword, filterLopStats, filterChuDeStats]);

  const loadAttempts = useCallback(async () => {
    if (!sessionPassword) return;
    setAttemptsLoading(true);
    setAttemptsError(null);
    try {
      const list = await fetchTeacherAttempts(sessionPassword);
      setAttempts(list);
    } catch (err) {
      setAttemptsError(err instanceof Error ? err.message : 'Không thể tải danh sách lượt làm.');
    } finally {
      setAttemptsLoading(false);
    }
  }, [sessionPassword]);

  useEffect(() => {
    if (!sessionPassword) return;
    if (activeTab === 'stats') {
      loadStats();
    } else if (activeTab === 'results') {
      loadAttempts();
    }
  }, [sessionPassword, activeTab, loadStats, loadAttempts]);

  const handleAnalyze = () => {
    setSaveMessage(null);
    setConfirmReplace(false);
    if (!rawWordText.trim()) {
      setParseResult({
        questions: [],
        errors: [
          {
            blockIndex: 1,
            rawPreview: 'Ô nội dung trống',
            error: 'Vui lòng dán danh sách câu hỏi từ Word vào ô phía trên trước khi phân tích.',
          },
        ],
      });
      return;
    }
    const result = parseWordQuestions(rawWordText, chuDe);
    setParseResult(result);
  };

  const handleLoadSampleBatch = () => {
    const sampleBatch: Omit<Question, 'id' | 'ngayTao'>[] = SAMPLE_QUESTIONS.map(
      ({ id: _id, ngayTao: _date, ...rest }) => rest
    );
    setParseResult({ questions: sampleBatch, errors: [] });
    setSaveMessage(null);
    setConfirmReplace(false);
  };

  const handleSaveQuestions = async () => {
    if (!sessionPassword || !parseResult || parseResult.questions.length === 0) return;
    if (importMode === 'replace' && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }

    setSavingQuestions(true);
    setSaveMessage(null);
    try {
      const res = await saveQuestionsToBank(sessionPassword, parseResult.questions, importMode);
      setConfirmReplace(false);
      setSaveMessage({
        type: 'success',
        text: `Đã lưu ${res.count} câu hỏi vào kho thành công. Tổng số câu hiện có trong kho: ${res.totalInBank} câu.`,
      });
      onQuestionsUpdated();
    } catch (err) {
      setSaveMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Không thể lưu câu hỏi vào kho.',
      });
    } finally {
      setSavingQuestions(false);
    }
  };

  const resultClasses = useMemo(() => {
    const set = new Set<string>();
    attempts.forEach((a) => {
      if (a.lop) set.add(a.lop);
    });
    return Array.from(set).sort();
  }, [attempts]);

  const filteredAttempts = useMemo(() => {
    const q = searchStudent.trim().toLowerCase();
    return attempts.filter((a) => {
      if (filterLopResults && a.lop !== filterLopResults) return false;
      if (q && !a.hoTen.toLowerCase().includes(q) && !a.lop.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [attempts, searchStudent, filterLopResults]);

  // Màn hình đăng nhập Giáo viên
  if (!sessionPassword) {
    return (
      <div className="max-w-md mx-auto my-4 sm:my-8">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-4">
            <KeyRound className="w-5 h-5" />
          </div>

          <h1 className="text-xl font-bold text-slate-900 dark:text-slate-50">
            {demo && !hasDemoPw ? 'Tạo mật khẩu xem thử trang Giáo viên' : 'Đăng nhập trang Giáo viên'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">
            {demo && !hasDemoPw
              ? 'Ứng dụng đang ở Chế độ thử. Thầy/cô đặt một mật khẩu tạm trên trình duyệt này để trải nghiệm nhập câu hỏi và xem thống kê.'
              : demo
              ? 'Nhập mật khẩu tạm đã đặt trên trình duyệt để mở bảng điều khiển giáo viên.'
              : 'Mật khẩu được kiểm tra trực tiếp trên Google Apps Script (Script Properties), không lưu trong mã giao diện.'}
          </p>

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="teacher-password"
                className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
              >
                {demo && !hasDemoPw ? 'Mật khẩu tạm mới' : 'Mật khẩu giáo viên'}
              </label>
              <input
                id="teacher-password"
                type="password"
                autoComplete="current-password"
                value={passwordInput}
                onChange={(e) => {
                  setPasswordInput(e.target.value);
                  if (authError) setAuthError(null);
                }}
                placeholder="Nhập mật khẩu..."
                className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            {demo && !hasDemoPw && (
              <div>
                <label
                  htmlFor="teacher-password-confirm"
                  className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
                >
                  Nhập lại mật khẩu tạm
                </label>
                <input
                  id="teacher-password-confirm"
                  type="password"
                  value={confirmDemoPw}
                  onChange={(e) => {
                    setConfirmDemoPw(e.target.value);
                    if (authError) setAuthError(null);
                  }}
                  placeholder="Nhập lại để xác nhận..."
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>
            )}

            {authError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300 flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm sm:text-base transition-colors disabled:opacity-60 cursor-pointer"
            >
              {authLoading
                ? 'Đang kiểm tra...'
                : demo && !hasDemoPw
                ? 'Tạo mật khẩu & Tiếp tục'
                : 'Mở trang Giáo viên'}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={onBackToStudent}
              className="text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium cursor-pointer"
            >
              &larr; Quay lại giao diện học sinh
            </button>
            <button
              type="button"
              onClick={onOpenGuide}
              className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
            >
              Hướng dẫn cài đặt Sheet
            </button>
          </div>
        </div>
      </div>
    );
  }

  const top10Missed = stats ? stats.cauHoiSaiNhieu.slice(0, 10) : [];

  return (
    <div className="space-y-6">
      {/* Đầu trang Giáo viên */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Khu vực quản lý dành cho giáo viên {demo ? '· Chế độ thử (localStorage)' : '· Kết nối Google Sheets'}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-0.5">
            Bảng điều khiển giáo viên
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenGuide}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Hướng dẫn Apps Script
          </button>

          <button
            type="button"
            onClick={() => {
              setSessionPassword(null);
              onBackToStudent();
            }}
            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Đăng xuất
          </button>
        </div>
      </div>

      {/* 3 Tab chức năng */}
      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-slate-200/70 dark:bg-slate-800/80 w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('import')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'import'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <Upload className="w-4 h-4" />
          Nhập câu hỏi
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('stats')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'stats'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          Thống kê
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('results')}
          className={`min-h-[42px] px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'results'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
          }`}
        >
          <Users className="w-4 h-4" />
          Kết quả học sinh
        </button>
      </div>

      {/* TAB 1: NHẬP CÂU HỎI TỪ WORD */}
      {activeTab === 'import' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div>
              <label
                htmlFor="import-topic"
                className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5"
              >
                Chủ đề / Chương áp dụng cho cả lô câu hỏi
              </label>
              <input
                id="import-topic"
                type="text"
                value={chuDe}
                onChange={(e) => setChuDe(e.target.value)}
                placeholder="Ví dụ: Chủ đề 1: Máy tính và xã hội tri thức"
                className="w-full min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="word-paste-area"
                  className="text-sm font-semibold text-slate-800 dark:text-slate-200"
                >
                  Dán nội dung câu hỏi từ Word
                </label>
                <div className="flex items-center gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setRawWordText(WORD_SAMPLE_TEMPLATE);
                      setParseResult(null);
                      setSaveMessage(null);
                    }}
                    className="text-blue-600 dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                  >
                    Chèn mẫu Word
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSampleBatch}
                    className="text-emerald-600 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                  >
                    Nạp sẵn 10 câu Tin học mẫu
                  </button>
                </div>
              </div>

              <textarea
                id="word-paste-area"
                rows={12}
                value={rawWordText}
                onChange={(e) => setRawWordText(e.target.value)}
                placeholder={`Câu 1: Nội dung câu hỏi?\nA. Đáp án A\nB. Đáp án B\nC. Đáp án C\nD. Đáp án D\nĐáp án: B\nGiải thích: (không bắt buộc)`}
                className="w-full p-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-mono text-xs sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={handleAnalyze}
                className="min-h-[46px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <BookOpenCheck className="w-4 h-4" />
                Phân tích câu hỏi
              </button>

              {rawWordText && (
                <button
                  type="button"
                  onClick={() => {
                    setRawWordText('');
                    setParseResult(null);
                    setSaveMessage(null);
                  }}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Xóa ô nhập
                </button>
              )}
            </div>
          </section>

          {/* Cột phải: Xem trước, báo lỗi và Lưu vào kho */}
          <section className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Xem trước & Lưu vào kho
            </h2>

            {!parseResult ? (
              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                Dán câu hỏi vào ô bên trái và nhấn <strong>Phân tích câu hỏi</strong> để kiểm tra định dạng trước khi lưu lên Google Sheets.
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-sm pb-3 border-b border-slate-200 dark:border-slate-800 tabular-nums">
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    Hợp lệ: {parseResult.questions.length} câu
                  </span>
                  <span
                    className={`font-semibold ${
                      parseResult.errors.length > 0
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Lỗi định dạng: {parseResult.errors.length} câu
                  </span>
                </div>

                {parseResult.errors.length > 0 && (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {parseResult.errors.map((err) => (
                      <div
                        key={err.blockIndex}
                        className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-800 dark:text-red-200"
                      >
                        <div className="font-semibold truncate">{err.rawPreview}</div>
                        <div className="mt-1 text-red-700 dark:text-red-300">Lỗi: {err.error}</div>
                      </div>
                    ))}
                  </div>
                )}

                {parseResult.questions.length > 0 && (
                  <>
                    <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                      {parseResult.questions.map((q, i) => (
                        <div
                          key={i}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 text-xs space-y-1.5"
                        >
                          <div className="font-semibold text-slate-900 dark:text-slate-100 whitespace-pre-line">
                            {i + 1}. {q.noiDung}
                          </div>
                          <div className="grid grid-cols-1 gap-1 text-slate-600 dark:text-slate-400">
                            {(['A', 'B', 'C', 'D'] as const).map((k) => (
                              <div
                                key={k}
                                className={
                                  q.dapAn === k
                                    ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                    : ''
                                }
                              >
                                {k}. {q[k]} {q.dapAn === k ? '(Đúng)' : ''}
                              </div>
                            ))}
                          </div>
                          {q.giaiThich && (
                            <div className="text-slate-500 dark:text-slate-400 pt-1">
                              Giải thích: {q.giaiThich}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Chọn chế độ ghi */}
                    <div className="pt-2 space-y-2">
                      <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                        Chế độ lưu vào kho:
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setImportMode('append');
                            setConfirmReplace(false);
                          }}
                          className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            importMode === 'append'
                              ? 'bg-blue-50 dark:bg-blue-950/60 border-blue-600 text-blue-700 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Thêm vào kho
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setImportMode('replace');
                            setConfirmReplace(false);
                          }}
                          className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            importMode === 'replace'
                              ? 'bg-red-50 dark:bg-red-950/50 border-red-600 text-red-700 dark:text-red-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Thay thế toàn bộ kho
                        </button>
                      </div>
                    </div>

                    {confirmReplace && importMode === 'replace' && (
                      <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3 text-xs text-amber-900 dark:text-amber-200">
                        Thao tác này sẽ xóa toàn bộ câu hỏi cũ trong sheet <code>Questions</code> và thay bằng {parseResult.questions.length} câu mới. Nhấn lại nút bên dưới để xác nhận.
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={savingQuestions}
                      onClick={handleSaveQuestions}
                      className={`w-full min-h-[48px] px-5 py-3 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer ${
                        confirmReplace && importMode === 'replace'
                          ? 'bg-red-600 hover:bg-red-700'
                          : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      <Upload className="w-4 h-4" />
                      {savingQuestions
                        ? 'Đang ghi vào kho...'
                        : confirmReplace && importMode === 'replace'
                        ? `Xác nhận thay thế bằng ${parseResult.questions.length} câu`
                        : `Lưu ${parseResult.questions.length} câu vào kho`}
                    </button>
                  </>
                )}
              </div>
            )}

            {saveMessage && (
              <div
                role="status"
                className={`rounded-xl border p-3.5 text-sm flex items-start gap-2.5 ${
                  saveMessage.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200'
                }`}
              >
                {saveMessage.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{saveMessage.text}</span>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: THỐNG KÊ */}
      {activeTab === 'stats' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Lọc thống kê theo lớp"
                value={filterLopStats}
                onChange={(e) => setFilterLopStats(e.target.value)}
                className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100"
              >
                <option value="">Tất cả các lớp</option>
                {(stats?.danhSachLop || []).map((c) => (
                  <option key={c} value={c}>
                    Lớp {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Lọc thống kê theo chủ đề"
                value={filterChuDeStats}
                onChange={(e) => setFilterChuDeStats(e.target.value)}
                className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100 max-w-xs"
              >
                <option value="">Tất cả chủ đề</option>
                {(stats?.danhSachChuDe || []).map((cd) => (
                  <option key={cd} value={cd}>
                    {cd}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={loadStats}
              disabled={statsLoading}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${statsLoading ? 'animate-spin' : ''}`} />
              Cập nhật thống kê
            </button>
          </div>

          {statsError && (
            <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-800 dark:text-red-200">
              {statsError}
            </div>
          )}

          {statsLoading && !stats ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-24 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
                />
              ))}
            </div>
          ) : stats ? (
            <>
              {/* Tổng quan */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Tổng số lượt làm bài
                  </div>
                  <div className="text-3xl font-bold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
                    {stats.tongLuotLam}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Điểm trung bình
                  </div>
                  <div className="text-3xl font-bold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
                    {stats.diemTrungBinhChung}
                  </div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Số câu hỏi trong kho
                  </div>
                  <div className="text-3xl font-bold text-slate-900 dark:text-slate-50 mt-1 tabular-nums">
                    {stats.tongSoCauHoi}
                  </div>
                </div>
              </div>

              {/* Điểm trung bình theo lớp */}
              {stats.thongKeTheoLop.length > 0 && (
                <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
                    Số lượt & Điểm trung bình theo lớp
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {stats.thongKeTheoLop.map((c) => (
                      <div
                        key={c.lop}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3.5"
                      >
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          Lớp {c.lop}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                          {c.soLuot} lượt · TB {c.diemTrungBinh} điểm
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Biểu đồ cột Top 10 câu sai nhiều nhất */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-sm">
                <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
                  Biểu đồ Top 10 câu hỏi sai nhiều nhất
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                  Tỉ lệ phần trăm học sinh trả lời sai trên tổng số lượt gặp câu hỏi đó.
                </p>

                {top10Missed.length === 0 ? (
                  <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                    Chưa có dữ liệu trả lời để lập biểu đồ.
                  </p>
                ) : (
                  <div className="space-y-3.5">
                    {top10Missed.map((item, idx) => (
                      <div key={item.idCauHoi} className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-3 text-xs sm:text-sm">
                          <span className="font-medium text-slate-800 dark:text-slate-200 line-clamp-1">
                            {idx + 1}. {item.noiDung}
                          </span>
                          <span className="font-bold text-red-600 dark:text-red-400 shrink-0 tabular-nums">
                            {item.tiLeSai}% ({item.soLuotSai}/{item.soLuotLam})
                          </span>
                        </div>
                        <div className="w-full h-3 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              item.tiLeSai >= 60
                                ? 'bg-red-600 dark:bg-red-500'
                                : item.tiLeSai >= 30
                                ? 'bg-amber-500 dark:bg-amber-400'
                                : 'bg-blue-500'
                            }`}
                            style={{ width: `${Math.max(item.tiLeSai, item.tiLeSai > 0 ? 3 : 0)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Bảng chi tiết câu hỏi sai nhiều */}
              <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
                  <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    Bảng chi tiết câu hỏi sai nhiều nhất
                  </h2>
                </div>

                {stats.cauHoiSaiNhieu.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                    Chưa có lượt làm bài nào khớp với bộ lọc hiện tại.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-400">
                          <th className="py-3 px-4">Nội dung câu hỏi</th>
                          <th className="py-3 px-4 whitespace-nowrap">Số lượt làm</th>
                          <th className="py-3 px-4 whitespace-nowrap">Tỉ lệ sai</th>
                          <th className="py-3 px-4 whitespace-nowrap">Đáp án sai hay chọn</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {stats.cauHoiSaiNhieu.map((q) => (
                          <tr key={q.idCauHoi} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="py-3.5 px-4 max-w-md">
                              <div className="font-medium text-slate-900 dark:text-slate-100 line-clamp-2">
                                {q.noiDung}
                              </div>
                              <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                {q.chuDe} · Đáp án đúng: {q.dapAnDung}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 tabular-nums text-slate-700 dark:text-slate-300">
                              {q.soLuotLam}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums">
                              <span
                                className={`font-bold ${
                                  q.tiLeSai >= 50
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-slate-800 dark:text-slate-200'
                                }`}
                              >
                                {q.tiLeSai}%
                              </span>
                            </td>
                            <td className="py-3.5 px-4 tabular-nums text-slate-700 dark:text-slate-300">
                              {q.dapAnSaiNhieuNhat
                                ? `Đáp án ${q.dapAnSaiNhieuNhat} (${q.soLanChonSaiNhieuNhat} lần)`
                                : 'Không có'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          ) : null}
        </div>
      )}

      {/* TAB 3: KẾT QUẢ HỌC SINH & XUẤT CSV */}
      {activeTab === 'results' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchStudent}
                  onChange={(e) => setSearchStudent(e.target.value)}
                  placeholder="Tìm theo tên học sinh..."
                  className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <select
                aria-label="Lọc kết quả theo lớp"
                value={filterLopResults}
                onChange={(e) => setFilterLopResults(e.target.value)}
                className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100"
              >
                <option value="">Tất cả các lớp</option>
                {resultClasses.map((c) => (
                  <option key={c} value={c}>
                    Lớp {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={loadAttempts}
                disabled={attemptsLoading}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${attemptsLoading ? 'animate-spin' : ''}`} />
                Làm mới
              </button>

              <button
                type="button"
                disabled={filteredAttempts.length === 0}
                onClick={() => downloadAttemptsCsv(filteredAttempts)}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Tải CSV ({filteredAttempts.length})
              </button>
            </div>
          </div>

          {attemptsError && (
            <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 text-sm text-red-800 dark:text-red-200">
              {attemptsError}
            </div>
          )}

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
            {attemptsLoading && attempts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                Đang tải danh sách lượt làm bài...
              </div>
            ) : filteredAttempts.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Chưa có lượt làm bài nào phù hợp với tìm kiếm.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-xs font-semibold text-slate-600 dark:text-slate-400">
                      <th className="py-3 px-4">Họ và tên</th>
                      <th className="py-3 px-4 whitespace-nowrap">Lớp</th>
                      <th className="py-3 px-4 whitespace-nowrap">Điểm</th>
                      <th className="py-3 px-4 whitespace-nowrap">Số câu đúng</th>
                      <th className="py-3 px-4 whitespace-nowrap">Thời gian làm</th>
                      <th className="py-3 px-4 whitespace-nowrap">Thời điểm nộp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredAttempts.map((a) => (
                      <tr key={a.idLuot} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                          {a.hoTen}
                        </td>
                        <td className="py-3.5 px-4 text-slate-700 dark:text-slate-300">{a.lop}</td>
                        <td className="py-3.5 px-4 font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                          {a.diem}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums text-slate-700 dark:text-slate-300">
                          {a.soCauDung} / {a.tongSoCau}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums text-slate-600 dark:text-slate-400">
                          {formatDuration(a.thoiGianLamBai)}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatDateTimeVi(a.thoiGian)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
