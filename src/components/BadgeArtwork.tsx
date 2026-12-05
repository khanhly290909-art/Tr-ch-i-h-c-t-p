import { Award, Flame, Rocket, Star, Zap } from 'lucide-react';
import { BADGE_DEFINITIONS } from '../data/sampleQuestions';
import { BadgeId } from '../types';

interface BadgeIconProps {
  badgeId: BadgeId;
  earned: boolean;
  size?: 'sm' | 'md';
}

export function BadgeMedallion({ badgeId, earned, size = 'md' }: BadgeIconProps) {
  const iconSize = size === 'sm' ? 'w-4 h-4' : 'w-6 h-6';
  const boxSize = size === 'sm' ? 'w-9 h-9' : 'w-12 h-12';

  const colorMap: Record<BadgeId, string> = {
    khoi_dong: earned
      ? 'bg-sky-50 text-sky-600 border-sky-200 dark:bg-sky-950/60 dark:text-sky-400 dark:border-sky-800'
      : 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800/70 dark:text-slate-600 dark:border-slate-700',
    tia_chop: earned
      ? 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800'
      : 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800/70 dark:text-slate-600 dark:border-slate-700',
    hoan_hao: earned
      ? 'bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800'
      : 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800/70 dark:text-slate-600 dark:border-slate-700',
    cham_chi: earned
      ? 'bg-blue-50 text-blue-600 border-blue-200 dark:bg-blue-950/60 dark:text-blue-400 dark:border-blue-800'
      : 'bg-slate-100 text-slate-400 border-slate-200 dark:bg-slate-800/70 dark:text-slate-600 dark:border-slate-700',
  };

  const Icon =
    badgeId === 'khoi_dong'
      ? Rocket
      : badgeId === 'tia_chop'
      ? Zap
      : badgeId === 'hoan_hao'
      ? Star
      : Flame;

  return (
    <div
      className={`${boxSize} rounded-xl border flex items-center justify-center shrink-0 transition-colors ${colorMap[badgeId]}`}
    >
      <Icon className={iconSize} />
    </div>
  );
}

interface BadgesPanelProps {
  earnedBadges: BadgeId[];
  studentName?: string;
  studentClass?: string;
  loading?: boolean;
}

export function BadgesPanel({ earnedBadges, studentName, studentClass, loading }: BadgesPanelProps) {
  const earnedSet = new Set(earnedBadges);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Bộ sưu tập huy hiệu
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {studentName && studentClass
              ? `Thành tích của ${studentName} · Lớp ${studentClass}`
              : 'Nhập họ tên và lớp ở mục Luyện tập để lưu và xem huy hiệu của bạn.'}
          </p>
        </div>
        <div className="text-sm font-medium text-slate-600 dark:text-slate-400 tabular-nums">
          Đã đạt {earnedSet.size} / {BADGE_DEFINITIONS.length} huy hiệu
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {BADGE_DEFINITIONS.map((badge) => {
            const earned = earnedSet.has(badge.id);
            return (
              <div
                key={badge.id}
                className={`p-5 rounded-2xl border transition-colors flex items-start gap-4 ${
                  earned
                    ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 shadow-sm'
                    : 'bg-slate-100/60 dark:bg-slate-900/40 border-slate-200/70 dark:border-slate-800/70 opacity-75'
                }`}
              >
                <BadgeMedallion badgeId={badge.id} earned={earned} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-base text-slate-900 dark:text-slate-100">
                      {badge.ten}
                    </h3>
                    <span
                      className={`text-xs font-medium shrink-0 ${
                        earned
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-500 dark:text-slate-500'
                      }`}
                    >
                      {earned ? 'Đã mở khóa' : 'Chưa đạt'}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {badge.moTa}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex items-start gap-3">
        <Award className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <div className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          <span className="font-semibold text-slate-900 dark:text-slate-100">Cách tính điểm thưởng: </span>
          Mỗi câu trả lời đúng được <span className="font-medium text-slate-900 dark:text-slate-100">+10 điểm</span>.
          Trả lời đúng 3 câu liên tiếp được thưởng thêm <span className="font-medium text-slate-900 dark:text-slate-100">+5 điểm</span>,
          đúng 5 câu liên tiếp được thưởng thêm <span className="font-medium text-slate-900 dark:text-slate-100">+10 điểm</span>.
        </div>
      </div>
    </div>
  );
}
