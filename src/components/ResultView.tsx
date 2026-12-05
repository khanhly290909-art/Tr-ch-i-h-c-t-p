import { useEffect } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  RefreshCw,
  RotateCcw,
  Target,
  Trophy,
  XCircle,
} from 'lucide-react';
import { SCORE_RULES } from '../config';
import { BADGE_DEFINITIONS } from '../data/sampleQuestions';
import { Question, StudentProfile, SubmitAttemptResponse } from '../types';
import { formatDuration } from '../utils/csv';
import { playVictorySound } from '../utils/sound';
import { BadgeMedallion } from './BadgeArtwork';
import { ConfettiCanvas } from './ConfettiCanvas';
import { QuizCompletedData } from './QuizView';

interface ResultViewProps {
  profile: StudentProfile;
  result: QuizCompletedData;
  submitResponse: SubmitAttemptResponse | null;
  submitting: boolean;
  submitError: string | null;
  soundEnabled: boolean;
  onRetrySubmit: () => void;
  onRestart: () => void;
  onReviewWrong: (wrongQuestions: Question[]) => void;
  onGoLeaderboard: () => void;
}

export function ResultView({
  profile,
  result,
  submitResponse,
  submitting,
  submitError,
  soundEnabled,
  onRetrySubmit,
  onRestart,
  onReviewWrong,
  onGoLeaderboard,
}: ResultViewProps) {
  const accuracy =
    result.totalCount > 0 ? Math.round((result.correctCount / result.totalCount) * 100) : 0;
  const showConfetti = accuracy >= SCORE_RULES.CONFETTI_THRESHOLD_PERCENT;
  const wrongDetails = result.details.filter((d) => !d.isCorrect);

  useEffect(() => {
    if (showConfetti) {
      playVictorySound(soundEnabled);
    }
  }, [showConfetti, soundEnabled]);

  const unlockedBadges = submitResponse?.newBadges || [];
  const allEarnedBadges = submitResponse?.allBadges || [];

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <ConfettiCanvas active={showConfetti} />

      {/* Thẻ tổng kết kết quả */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {profile.hoTen} · Lớp {profile.lop}
              {result.isReviewMode ? ' · Ôn lại câu sai' : ''}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 mt-1">
              {accuracy >= 80
                ? 'Xuất sắc! Kết quả rất ấn tượng'
                : accuracy >= 50
                ? 'Hoàn thành lượt ôn tập!'
                : 'Cố gắng hơn ở lượt sau nhé!'}
            </h1>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <div className="text-xs text-slate-500 dark:text-slate-400">Điểm lượt này</div>
            <div className="text-3xl sm:text-4xl font-extrabold font-display text-blue-600 dark:text-blue-400 tabular-nums">
              +{result.score}
            </div>
          </div>
        </div>

        {/* 4 chỉ số chính */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5" />
              Số câu đúng
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {result.correctCount} / {result.totalCount}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" />
              Tỉ lệ đúng
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {accuracy}%
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              Thời gian làm
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {formatDuration(result.durationSeconds)}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              Xếp hạng hiện tại
            </div>
            <div className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-1 tabular-nums">
              {submitting
                ? 'Đang cập nhật...'
                : submitResponse?.rankByTotal
                ? `#${submitResponse.rankByTotal} / ${submitResponse.totalStudents}`
                : '—'}
            </div>
          </div>
        </div>

        {/* Trạng thái lưu kết quả */}
        {!result.isReviewMode && (
          <div className="mt-5">
            {submitting && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 px-4 py-3 text-sm text-slate-600 dark:text-slate-300 flex items-center gap-2.5">
                <RefreshCw className="w-4 h-4 animate-spin text-blue-600 dark:text-blue-400 shrink-0" />
                <span>Đang lưu kết quả và cập nhật bảng xếp hạng...</span>
              </div>
            )}

            {submitError && (
              <div className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 text-sm text-red-800 dark:text-red-200">
                  <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Chưa gửi được kết quả lên máy chủ</p>
                    <p className="mt-0.5">{submitError}. Kết quả đã được lưu tạm trên máy.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onRetrySubmit}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Thử gửi lại
                </button>
              </div>
            )}
          </div>
        )}

        {/* Huy hiệu vừa đạt / đang sở hữu */}
        {(unlockedBadges.length > 0 || allEarnedBadges.length > 0) && (
          <div className="mt-6 pt-5 border-t border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              {unlockedBadges.length > 0
                ? 'Huy hiệu mới mở khóa trong lượt này'
                : 'Huy hiệu đã đạt được'}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(unlockedBadges.length > 0 ? unlockedBadges : allEarnedBadges).map((bId) => {
                const def = BADGE_DEFINITIONS.find((d) => d.id === bId);
                if (!def) return null;
                return (
                  <div
                    key={bId}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex items-center gap-3"
                  >
                    <BadgeMedallion badgeId={bId} earned={true} size="sm" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {def.ten}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {def.moTa}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Các nút hành động chính */}
        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Làm lại lượt mới
          </button>

          {wrongDetails.length > 0 && (
            <button
              type="button"
              onClick={() => onReviewWrong(wrongDetails.map((d) => d.question))}
              className="flex-1 min-h-[48px] px-5 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Ôn lại {wrongDetails.length} câu sai
            </button>
          )}

          <button
            type="button"
            onClick={onGoLeaderboard}
            className="min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trophy className="w-4 h-4 text-amber-500" />
            Bảng xếp hạng
          </button>
        </div>
      </section>

      {/* Danh sách các câu làm sai */}
      {wrongDetails.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Xem lại các câu trả lời chưa đúng ({wrongDetails.length} câu)
          </h2>

          <div className="space-y-3">
            {wrongDetails.map((item, idx) => (
              <article
                key={`${item.question.id}_${idx}`}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm space-y-3"
              >
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {item.question.chuDe}
                </div>
                <h3 className="font-semibold text-base text-slate-900 dark:text-slate-100 whitespace-pre-line">
                  {item.question.noiDung}
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
                  <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 flex items-start gap-2 text-red-900 dark:text-red-200">
                    <XCircle className="w-4 h-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold block text-xs">Em đã chọn ({item.selectedAnswer})</span>
                      <span>{item.question[item.selectedAnswer]}</span>
                    </div>
                  </div>

                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 p-3 flex items-start gap-2 text-emerald-900 dark:text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold block text-xs">Đáp án đúng ({item.question.dapAn})</span>
                      <span>{item.question[item.question.dapAn]}</span>
                    </div>
                  </div>
                </div>

                {item.question.giaiThich && (
                  <p className="text-sm text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50 rounded-xl p-3 border border-slate-200/80 dark:border-slate-700/80">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">Giải thích: </span>
                    {item.question.giaiThich}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-5 flex items-center gap-3 text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <p className="text-sm sm:text-base font-medium">
            Tuyệt vời! Em đã trả lời đúng toàn bộ câu hỏi trong lượt này, không có câu nào làm sai.
          </p>
        </section>
      )}
    </div>
  );
}
