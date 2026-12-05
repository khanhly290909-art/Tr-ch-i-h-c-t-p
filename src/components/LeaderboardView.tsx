import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Award, Medal, RefreshCw, Trophy } from 'lucide-react';
import { fetchLeaderboard, normalizeClass, normalizeName } from '../services/api';
import { LeaderboardEntry, StudentProfile } from '../types';

interface LeaderboardViewProps {
  currentProfile: StudentProfile | null;
}

export function LeaderboardView({ currentProfile }: LeaderboardViewProps) {
  const [sortMode, setSortMode] = useState<'total' | 'best'>('total');
  const [classFilter, setClassFilter] = useState('');
  const [byTotal, setByTotal] = useState<LeaderboardEntry[]>([]);
  const [byBest, setByBest] = useState<LeaderboardEntry[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchLeaderboard(classFilter);
      setByTotal(res.byTotal);
      setByBest(res.byBest);
      if (res.classes && res.classes.length > 0) {
        setClasses(res.classes);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải bảng xếp hạng.');
    } finally {
      setLoading(false);
    }
  }, [classFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const entries = sortMode === 'total' ? byTotal : byBest;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Bảng xếp hạng Top 10
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Vinh danh các học sinh tích cực và đạt điểm cao nhất.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSortMode('total')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sortMode === 'total'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Tổng điểm
            </button>
            <button
              type="button"
              onClick={() => setSortMode('best')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                sortMode === 'best'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              Lượt cao nhất
            </button>
          </div>

          <select
            aria-label="Lọc theo lớp"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
          >
            <option value="">Tất cả các lớp</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                Lớp {c}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            aria-label="Làm mới bảng xếp hạng"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 flex items-center justify-center hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-4 flex items-center justify-between gap-3 text-sm text-red-800 dark:text-red-200">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={loadData}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-red-600 text-white font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            Thử lại
          </button>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((n) => (
            <div
              key={n}
              className="h-16 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
            />
          ))}
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <Trophy className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Chưa có dữ liệu xếp hạng
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Hãy hoàn thành lượt ôn tập đầu tiên để ghi tên lên bảng xếp hạng!
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {entries.map((entry, idx) => {
              const rank = idx + 1;
              const isMe =
                currentProfile &&
                normalizeName(currentProfile.hoTen).toLowerCase() === entry.hoTen.toLowerCase() &&
                normalizeClass(currentProfile.lop) === entry.lop;

              const rankColor =
                rank === 1
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-700'
                  : rank === 2
                  ? 'bg-slate-200 text-slate-800 dark:bg-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                  : rank === 3
                  ? 'bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300 border-orange-300 dark:border-orange-700'
                  : 'bg-slate-50 text-slate-600 dark:bg-slate-800/60 dark:text-slate-400 border-slate-200 dark:border-slate-700';

              return (
                <div
                  key={`${entry.hoTen}_${entry.lop}`}
                  className={`px-4 sm:px-6 py-4 flex items-center justify-between gap-3 ${
                    isMe ? 'bg-blue-50/70 dark:bg-blue-950/30' : ''
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl border font-display font-bold text-sm flex items-center justify-center shrink-0 tabular-nums ${rankColor}`}
                    >
                      {rank <= 3 ? <Medal className="w-4 h-4" /> : rank}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm sm:text-base text-slate-900 dark:text-slate-100 truncate">
                          {entry.hoTen}
                        </span>
                        {isMe && (
                          <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 shrink-0">
                            (Bạn)
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5 tabular-nums">
                        <span>Lớp {entry.lop}</span>
                        <span aria-hidden="true">·</span>
                        <span>{entry.soLuot} lượt</span>
                        {entry.huyHieu.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1">
                              <Award className="w-3.5 h-3.5 text-amber-500" />
                              {entry.huyHieu.length} huy hiệu
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50">
                      {sortMode === 'total' ? entry.tongDiem : entry.diemCaoNhat} điểm
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {sortMode === 'total'
                        ? `Cao nhất: ${entry.diemCaoNhat}`
                        : `Tổng: ${entry.tongDiem}`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
