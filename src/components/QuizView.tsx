import { useEffect, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, Flame, Lightbulb, Volume2, VolumeX, X, XCircle } from 'lucide-react';
import { SCORE_RULES } from '../config';
import { AnswerKey, AnswerRecord, Question, StudentProfile } from '../types';
import { playCorrectSound, playWrongSound } from '../utils/sound';

export interface QuizQuestionResult {
  question: Question;
  selectedAnswer: AnswerKey;
  isCorrect: boolean;
}

export interface QuizCompletedData {
  score: number;
  correctCount: number;
  totalCount: number;
  durationSeconds: number;
  maxStreak: number;
  answers: AnswerRecord[];
  details: QuizQuestionResult[];
  isReviewMode: boolean;
}

interface QuizViewProps {
  profile: StudentProfile;
  questions: Question[];
  attemptId: string;
  isReviewMode?: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onExit: () => void;
  onComplete: (result: QuizCompletedData) => void;
}

const OPTION_KEYS: AnswerKey[] = ['A', 'B', 'C', 'D'];

export function QuizView({
  profile,
  questions,
  attemptId,
  isReviewMode = false,
  soundEnabled,
  onToggleSound,
  onExit,
  onComplete,
}: QuizViewProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<AnswerKey | null>(null);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [lastBonus, setLastBonus] = useState(0);
  const [shakeWrong, setShakeWrong] = useState(false);

  const answersRef = useRef<AnswerRecord[]>([]);
  const detailsRef = useRef<QuizQuestionResult[]>([]);
  const startedAtRef = useRef<number>(Date.now());
  const isLockedRef = useRef<boolean>(false);

  useEffect(() => {
    startedAtRef.current = Date.now();
    answersRef.current = [];
    detailsRef.current = [];
    isLockedRef.current = false;
  }, [attemptId]);

  const currentQuestion = questions[currentIndex];
  const totalCount = questions.length;
  const progressPercent = totalCount > 0 ? Math.round(((currentIndex + (selectedOption ? 1 : 0)) / totalCount) * 100) : 0;

  if (!currentQuestion) {
    return null;
  }

  const handleSelectOption = (optionKey: AnswerKey) => {
    // Chống bấm đúp và khóa không cho đổi đáp án sau khi đã chọn
    if (isLockedRef.current || selectedOption !== null) return;
    isLockedRef.current = true;

    const isCorrect = optionKey === currentQuestion.dapAn;
    setSelectedOption(optionKey);

    let earnedPoints = 0;
    let bonusPoints = 0;

    if (isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setMaxStreak((prev) => Math.max(prev, nextStreak));
      setCorrectCount((prev) => prev + 1);

      if (nextStreak === 3) {
        bonusPoints = SCORE_RULES.STREAK_3_BONUS;
      } else if (nextStreak === 5 || (nextStreak > 5 && nextStreak % 5 === 0)) {
        bonusPoints = SCORE_RULES.STREAK_5_BONUS;
      }
      earnedPoints = SCORE_RULES.BASE_POINTS_PER_CORRECT + bonusPoints;
      setScore((prev) => prev + earnedPoints);
      setLastBonus(bonusPoints);
      playCorrectSound(soundEnabled, bonusPoints > 0);
    } else {
      setStreak(0);
      setLastBonus(0);
      setShakeWrong(true);
      window.setTimeout(() => setShakeWrong(false), 420);
      playWrongSound(soundEnabled);
    }

    answersRef.current.push({
      idLuot: attemptId,
      idCauHoi: currentQuestion.id,
      dapAnChon: optionKey,
      dungSai: isCorrect,
    });

    detailsRef.current.push({
      question: currentQuestion,
      selectedAnswer: optionKey,
      isCorrect,
    });
  };

  const handleNext = () => {
    if (selectedOption === null) return;
    if (currentIndex + 1 < totalCount) {
      isLockedRef.current = false;
      setSelectedOption(null);
      setLastBonus(0);
      setCurrentIndex((prev) => prev + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      const durationSeconds = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      onComplete({
        score,
        correctCount,
        totalCount,
        durationSeconds,
        maxStreak,
        answers: answersRef.current,
        details: detailsRef.current,
        isReviewMode,
      });
    }
  };

  const isAnswered = selectedOption !== null;
  const isCurrentCorrect = selectedOption === currentQuestion.dapAn;

  return (
    <div className="max-w-2xl mx-auto pb-24 sm:pb-6">
      {/* Thanh thông tin lượt chơi & tiến độ */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 shadow-sm mb-4">
        <div className="flex items-center justify-between gap-3 mb-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                {profile.hoTen}
              </span>
              <span aria-hidden="true">·</span>
              <span className="shrink-0">Lớp {profile.lop}</span>
              {isReviewMode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-blue-600 dark:text-blue-400 font-semibold shrink-0">Ôn câu sai</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-3 mt-1 text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              <span>
                Câu {currentIndex + 1} / {totalCount}
              </span>
              <span className="text-slate-300 dark:text-slate-700">|</span>
              <span className="text-blue-600 dark:text-blue-400">{score} điểm</span>
              {streak >= 2 && (
                <>
                  <span className="text-slate-300 dark:text-slate-700">|</span>
                  <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                    <Flame className="w-4 h-4" />
                    Chuỗi {streak}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleSound}
              aria-label={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              title={soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={onExit}
              aria-label="Thoát lượt làm bài"
              title="Thoát về màn hình chính"
              className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Thanh tiến độ */}
        <div
          className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
          role="progressbar"
          aria-valuenow={progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full bg-blue-600 dark:bg-blue-500 rounded-full transition-all duration-300 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      {/* Thẻ câu hỏi chính */}
      <article
        className={`bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7 shadow-sm ${
          shakeWrong ? 'animate-shake' : ''
        }`}
      >
        <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
          Chủ đề: {currentQuestion.chuDe}
        </div>

        <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-50 leading-snug whitespace-pre-line">
          {currentQuestion.noiDung}
        </h2>

        {/* 4 lựa chọn A / B / C / D */}
        <div className="mt-5 space-y-3">
          {OPTION_KEYS.map((key) => {
            const optionText = currentQuestion[key];
            const isSelected = selectedOption === key;
            const isCorrectOption = currentQuestion.dapAn === key;

            let cardStyle =
              'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:border-blue-400 dark:hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/30 text-slate-900 dark:text-slate-100';
            let badgeStyle =
              'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200';
            let statusLabel: string | null = null;

            if (isAnswered) {
              if (isCorrectOption) {
                cardStyle =
                  'border-emerald-500 dark:border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-950 dark:text-emerald-100 animate-pop';
                badgeStyle = 'bg-emerald-600 border-emerald-600 text-white';
                statusLabel = 'Đáp án đúng';
              } else if (isSelected) {
                cardStyle =
                  'border-red-500 dark:border-red-500 bg-red-50 dark:bg-red-950/50 text-red-950 dark:text-red-100';
                badgeStyle = 'bg-red-600 border-red-600 text-white';
                statusLabel = 'Bạn đã chọn';
              } else {
                cardStyle =
                  'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 text-slate-500 dark:text-slate-500 opacity-75';
                badgeStyle =
                  'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400';
              }
            }

            return (
              <button
                key={key}
                type="button"
                disabled={isAnswered}
                onClick={() => handleSelectOption(key)}
                className={`w-full min-h-[56px] p-3.5 sm:p-4 rounded-xl border-2 text-left transition-all flex items-start gap-3.5 ${cardStyle} ${
                  isAnswered ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                }`}
              >
                <span
                  className={`w-8 h-8 rounded-lg border font-display font-bold text-sm flex items-center justify-center shrink-0 mt-0.5 transition-colors ${badgeStyle}`}
                >
                  {key}
                </span>

                <div className="flex-1 min-w-0 pt-0.5">
                  <span className="text-base leading-relaxed block break-words">{optionText}</span>
                  {statusLabel && (
                    <span
                      className={`mt-1 inline-flex items-center gap-1 text-xs font-semibold ${
                        isCorrectOption
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-red-700 dark:text-red-300'
                      }`}
                    >
                      {isCorrectOption ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {statusLabel}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Phản hồi đúng/sai + Giải thích ngay sau khi chọn */}
        {isAnswered && (
          <div className="mt-5 space-y-3">
            <div
              className={`rounded-xl border p-4 flex items-start gap-3 ${
                isCurrentCorrect
                  ? 'bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100'
                  : 'bg-red-50/80 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-100'
              }`}
            >
              {isCurrentCorrect ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              )}
              <div className="text-sm leading-relaxed">
                {isCurrentCorrect ? (
                  <p className="font-semibold">
                    Chính xác! +{SCORE_RULES.BASE_POINTS_PER_CORRECT} điểm
                    {lastBonus > 0 && (
                      <span className="ml-1.5 text-amber-700 dark:text-amber-300">
                        (Thưởng chuỗi {streak} câu đúng liên tiếp: +{lastBonus} điểm!)
                      </span>
                    )}
                  </p>
                ) : (
                  <p className="font-semibold">
                    Chưa đúng rồi. Đáp án đúng là <span className="underline">{currentQuestion.dapAn}</span>.
                  </p>
                )}
              </div>
            </div>

            {currentQuestion.giaiThich && currentQuestion.giaiThich.trim() !== '' && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-4 flex items-start gap-3">
                <Lightbulb className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                  <span className="font-semibold text-slate-900 dark:text-slate-100 block mb-0.5">
                    Giải thích
                  </span>
                  {currentQuestion.giaiThich}
                </div>
              </div>
            )}
          </div>
        )}
      </article>

      {/* Nút Câu tiếp theo ở vùng ngón tay cái (cố định gọn dưới đáy trên mobile) */}
      {isAnswered && (
        <div className="fixed bottom-0 left-0 right-0 sm:static p-4 sm:p-0 sm:mt-5 bg-white/95 dark:bg-slate-950/95 sm:bg-transparent backdrop-blur-md sm:backdrop-blur-none border-t border-slate-200 dark:border-slate-800 sm:border-t-0 z-30 pb-safe">
          <div className="max-w-2xl mx-auto">
            <button
              type="button"
              onClick={handleNext}
              className="w-full min-h-[52px] px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-semibold text-base shadow-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{currentIndex + 1 < totalCount ? 'Câu tiếp theo' : 'Xem kết quả'}</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
