import { useCallback, useEffect, useState } from 'react';
import { Award, BookOpen, Lock, Moon, Sun, Trophy } from 'lucide-react';
import { APP_CONFIG } from './config';
import { BadgesPanel } from './components/BadgeArtwork';
import { LeaderboardView } from './components/LeaderboardView';
import { QuizCompletedData, QuizView } from './components/QuizView';
import { ResultView } from './components/ResultView';
import { SetupGuideModal } from './components/SetupGuideModal';
import { TeacherView } from './components/TeacherView';
import { WelcomeView } from './components/WelcomeView';
import {
  fetchQuestions,
  fetchStudentBadges,
  getPendingSubmissions,
  isDemoMode,
  loadSoundPreference,
  loadStudentProfile,
  queuePendingSubmission,
  removePendingSubmission,
  saveSoundPreference,
  saveStudentProfile,
  submitAttempt,
} from './services/api';
import {
  BadgeId,
  Question,
  StudentProfile,
  SubmitAttemptPayload,
  SubmitAttemptResponse,
} from './types';

type AppView = 'welcome' | 'quiz' | 'result' | 'leaderboard' | 'badges' | 'teacher';

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createAttemptId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `L_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('ontaptinhoc_theme');
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  });

  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => loadSoundPreference());
  const [view, setView] = useState<AppView>('welcome');
  const [guideOpen, setGuideOpen] = useState(false);

  // Dữ liệu học sinh & ngân hàng câu hỏi
  const [profile, setProfile] = useState<StudentProfile | null>(() => loadStudentProfile());
  const [questionBank, setQuestionBank] = useState<Question[]>([]);
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [questionsError, setQuestionsError] = useState<string | null>(null);

  const [earnedBadges, setEarnedBadges] = useState<BadgeId[]>([]);
  const [loadingBadges, setLoadingBadges] = useState(false);

  // Trạng thái lượt làm bài hiện tại
  const [roundQuestions, setRoundQuestions] = useState<Question[]>([]);
  const [currentAttemptId, setCurrentAttemptId] = useState<string>('');
  const [isReviewRound, setIsReviewRound] = useState(false);

  // Trạng thái kết quả & nộp bài
  const [lastResult, setLastResult] = useState<QuizCompletedData | null>(null);
  const [lastPayload, setLastPayload] = useState<SubmitAttemptPayload | null>(null);
  const [submitResponse, setSubmitResponse] = useState<SubmitAttemptResponse | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Hàng đợi các lượt bị lỗi mạng cần gửi lại
  const [pendingSubmissions, setPendingSubmissions] = useState<SubmitAttemptPayload[]>(() =>
    getPendingSubmissions()
  );
  const [retryingPending, setRetryingPending] = useState(false);

  // Đồng bộ class .dark lên thẻ <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      localStorage.setItem('ontaptinhoc_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('ontaptinhoc_theme', 'light');
    }
  }, [darkMode]);

  const loadBank = useCallback(async () => {
    setLoadingQuestions(true);
    setQuestionsError(null);
    try {
      const list = await fetchQuestions();
      setQuestionBank(list);
    } catch (err) {
      setQuestionsError(err instanceof Error ? err.message : 'Lỗi kết nối khi tải câu hỏi.');
    } finally {
      setLoadingQuestions(false);
    }
  }, []);

  useEffect(() => {
    loadBank();
  }, [loadBank]);

  const refreshBadges = useCallback(async (student: StudentProfile | null) => {
    if (!student) {
      setEarnedBadges([]);
      return;
    }
    setLoadingBadges(true);
    try {
      const list = await fetchStudentBadges(student.hoTen, student.lop);
      setEarnedBadges(list);
    } catch {
      // Giữ danh sách huy hiệu hiện có nếu mất mạng
    } finally {
      setLoadingBadges(false);
    }
  }, []);

  useEffect(() => {
    refreshBadges(profile);
  }, [profile, refreshBadges]);

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      saveSoundPreference(next);
      return next;
    });
  };

  const startRoundWithQuestions = (
    student: StudentProfile,
    questionsList: Question[],
    reviewMode: boolean
  ) => {
    const count = reviewMode
      ? questionsList.length
      : Math.min(APP_CONFIG.QUESTIONS_PER_ROUND, questionsList.length);
    const picked = shuffleArray(questionsList).slice(0, count);

    setRoundQuestions(picked);
    setCurrentAttemptId(createAttemptId());
    setIsReviewRound(reviewMode);
    setLastResult(null);
    setSubmitResponse(null);
    setSubmitError(null);
    setView('quiz');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartQuiz = (student: StudentProfile) => {
    saveStudentProfile(student);
    setProfile(student);
    startRoundWithQuestions(student, questionBank, false);
  };

  const sendPayload = async (payload: SubmitAttemptPayload) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const res = await submitAttempt(payload);
      setSubmitResponse(res);
      setEarnedBadges(res.allBadges);
      removePendingSubmission(payload.attempt.idLuot);
      setPendingSubmissions(getPendingSubmissions());
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể gửi kết quả lên máy chủ.';
      setSubmitError(msg);
      queuePendingSubmission(payload);
      setPendingSubmissions(getPendingSubmissions());
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuizComplete = async (result: QuizCompletedData) => {
    setLastResult(result);
    setView('result');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (result.isReviewMode || !profile) {
      setSubmitResponse(null);
      setLastPayload(null);
      return;
    }

    const payload: SubmitAttemptPayload = {
      attempt: {
        idLuot: currentAttemptId,
        thoiGian: new Date().toISOString(),
        hoTen: profile.hoTen,
        lop: profile.lop,
        diem: result.score,
        soCauDung: result.correctCount,
        tongSoCau: result.totalCount,
        thoiGianLamBai: result.durationSeconds,
      },
      answers: result.answers,
      maxStreakInRound: result.maxStreak,
    };

    setLastPayload(payload);
    await sendPayload(payload);
  };

  const handleRetryPendingSubmissions = async () => {
    const queue = getPendingSubmissions();
    if (queue.length === 0) return;
    setRetryingPending(true);
    for (const item of queue) {
      try {
        const res = await submitAttempt(item);
        removePendingSubmission(item.attempt.idLuot);
        if (
          profile &&
          item.attempt.hoTen.toLowerCase() === profile.hoTen.toLowerCase() &&
          item.attempt.lop.toUpperCase() === profile.lop.toUpperCase()
        ) {
          setEarnedBadges(res.allBadges);
        }
      } catch {
        // Dừng lại nếu vẫn mất mạng
        break;
      }
    }
    setPendingSubmissions(getPendingSubmissions());
    setRetryingPending(false);
  };

  const showBottomNav = view !== 'quiz';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Thanh điều hướng trên cùng (3 vùng chuẩn gọn 1 dòng) */}
      <header className="sticky top-0 z-30 h-14 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setView('welcome')}
            className="text-base sm:text-lg font-display font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {APP_CONFIG.APP_NAME}
          </button>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600 dark:text-slate-400">
            <button
              type="button"
              onClick={() => setView('welcome')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'welcome' || view === 'quiz' || view === 'result'
                  ? 'text-blue-600 dark:text-blue-400 font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Luyện tập
            </button>
            <button
              type="button"
              onClick={() => setView('leaderboard')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'leaderboard'
                  ? 'text-blue-600 dark:text-blue-400 font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Bảng xếp hạng
            </button>
            <button
              type="button"
              onClick={() => setView('badges')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'badges'
                  ? 'text-blue-600 dark:text-blue-400 font-semibold underline underline-offset-8 decoration-2'
                  : 'hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Huy hiệu
            </button>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              aria-label={darkMode ? 'Chuyển sang chế độ sáng' : 'Chuyển sang chế độ tối'}
              title={darkMode ? 'Chế độ sáng' : 'Chế độ tối'}
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              <span className="hidden sm:inline">{darkMode ? 'Sáng' : 'Tối'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Nội dung chính */}
      <main className={`flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 ${showBottomNav ? 'pb-24 md:pb-10' : ''}`}>
        {view === 'welcome' && (
          <WelcomeView
            initialProfile={profile}
            questionCount={questionBank.length}
            earnedBadges={earnedBadges}
            isDemo={isDemoMode()}
            loadingQuestions={loadingQuestions}
            questionsError={questionsError}
            pendingSubmissions={pendingSubmissions}
            retryingPending={retryingPending}
            onRetryPending={handleRetryPendingSubmissions}
            onReloadQuestions={loadBank}
            onStartQuiz={handleStartQuiz}
            onOpenGuide={() => setGuideOpen(true)}
          />
        )}

        {view === 'quiz' && profile && (
          <QuizView
            key={currentAttemptId}
            profile={profile}
            questions={roundQuestions}
            attemptId={currentAttemptId}
            isReviewMode={isReviewRound}
            soundEnabled={soundEnabled}
            onToggleSound={handleToggleSound}
            onExit={() => setView('welcome')}
            onComplete={handleQuizComplete}
          />
        )}

        {view === 'result' && profile && lastResult && (
          <ResultView
            profile={profile}
            result={lastResult}
            submitResponse={submitResponse}
            submitting={submitting}
            submitError={submitError}
            soundEnabled={soundEnabled}
            onRetrySubmit={() => {
              if (lastPayload) sendPayload(lastPayload);
            }}
            onRestart={() => startRoundWithQuestions(profile, questionBank, false)}
            onReviewWrong={(wrongQuestions) =>
              startRoundWithQuestions(profile, wrongQuestions, true)
            }
            onGoLeaderboard={() => setView('leaderboard')}
          />
        )}

        {view === 'leaderboard' && <LeaderboardView currentProfile={profile} />}

        {view === 'badges' && (
          <BadgesPanel
            earnedBadges={earnedBadges}
            studentName={profile?.hoTen}
            studentClass={profile?.lop}
            loading={loadingBadges}
          />
        )}

        {view === 'teacher' && (
          <TeacherView
            onQuestionsUpdated={loadBank}
            onOpenGuide={() => setGuideOpen(true)}
            onBackToStudent={() => setView('welcome')}
          />
        )}
      </main>

      {/* Chân trang gọn với nút nhỏ Giáo viên */}
      <footer className={`border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 ${showBottomNav ? 'mb-16 md:mb-0' : ''}`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>
            {APP_CONFIG.APP_NAME} · Khối {APP_CONFIG.GRADE_LEVEL}
          </span>
          <button
            type="button"
            onClick={() => {
              setView('teacher');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[36px] px-2.5 py-1 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5" />
            Giáo viên
          </button>
        </div>
      </footer>

      {/* Thanh điều hướng dưới đáy cho điện thoại (ẩn trong lúc làm bài để nhường chỗ ngón tay cái) */}
      {showBottomNav && (
        <nav
          aria-label="Điều hướng chính trên điện thoại"
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
        >
          <div className="grid grid-cols-3 h-14">
            <button
              type="button"
              onClick={() => setView('welcome')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                view === 'welcome' || view === 'result'
                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <BookOpen className="w-5 h-5" />
              <span>Luyện tập</span>
            </button>

            <button
              type="button"
              onClick={() => setView('leaderboard')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                view === 'leaderboard'
                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Trophy className="w-5 h-5" />
              <span>Xếp hạng</span>
            </button>

            <button
              type="button"
              onClick={() => setView('badges')}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                view === 'badges'
                  ? 'text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Award className="w-5 h-5" />
              <span>Huy hiệu</span>
            </button>
          </div>
        </nav>
      )}

      <SetupGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
    </div>
  );
}
