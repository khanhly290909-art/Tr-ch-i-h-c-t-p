import { APP_CONFIG } from '../config';
import { SAMPLE_QUESTIONS } from '../data/sampleQuestions';
import {
  AnswerKey,
  AnswerRecord,
  AttemptRecord,
  BadgeId,
  ClassStat,
  EarnedBadge,
  LeaderboardEntry,
  Question,
  QuestionStat,
  StudentProfile,
  SubmitAttemptPayload,
  SubmitAttemptResponse,
  TeacherStats,
} from '../types';

const STORAGE_KEYS = {
  STUDENT_PROFILE: 'ontaptinhoc_student_profile',
  SOUND_ENABLED: 'ontaptinhoc_sound_enabled',
  THEME: 'ontaptinhoc_theme',
  DEMO_QUESTIONS: 'ontaptinhoc_demo_questions',
  DEMO_ATTEMPTS: 'ontaptinhoc_demo_attempts',
  DEMO_ANSWERS: 'ontaptinhoc_demo_answers',
  DEMO_BADGES: 'ontaptinhoc_demo_badges',
  DEMO_TEACHER_HASH: 'ontaptinhoc_demo_teacher_hash',
  PENDING_SUBMISSIONS: 'ontaptinhoc_pending_submissions',
} as const;

export function isDemoMode(): boolean {
  return !APP_CONFIG.APPS_SCRIPT_URL || APP_CONFIG.APPS_SCRIPT_URL.trim() === '';
}

export function normalizeName(str: string): string {
  return str.trim().replace(/\s+/g, ' ');
}

export function normalizeClass(str: string): string {
  return str.trim().toUpperCase();
}

function studentKey(hoTen: string, lop: string): string {
  return `${normalizeName(hoTen).toLowerCase()}||${normalizeClass(lop)}`;
}

// ---------- Profile & Preferences ----------

export function loadStudentProfile(): StudentProfile | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.STUDENT_PROFILE);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.hoTen && parsed?.lop) {
      return { hoTen: String(parsed.hoTen), lop: String(parsed.lop) };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveStudentProfile(profile: StudentProfile): void {
  try {
    localStorage.setItem(
      STORAGE_KEYS.STUDENT_PROFILE,
      JSON.stringify({
        hoTen: normalizeName(profile.hoTen),
        lop: normalizeClass(profile.lop),
      })
    );
  } catch {
    // Bỏ qua lỗi bộ nhớ đầy
  }
}

export function loadSoundPreference(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SOUND_ENABLED);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function saveSoundPreference(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SOUND_ENABLED, String(enabled));
  } catch {
    // ignore
  }
}

// ---------- Pending Submissions Queue (Offline / Network Error Resilience) ----------

export function getPendingSubmissions(): SubmitAttemptPayload[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.PENDING_SUBMISSIONS);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function queuePendingSubmission(payload: SubmitAttemptPayload): void {
  try {
    const current = getPendingSubmissions();
    if (!current.some((item) => item.attempt.idLuot === payload.attempt.idLuot)) {
      current.push(payload);
      localStorage.setItem(STORAGE_KEYS.PENDING_SUBMISSIONS, JSON.stringify(current));
    }
  } catch {
    // ignore
  }
}

export function removePendingSubmission(idLuot: string): void {
  try {
    const current = getPendingSubmissions().filter((item) => item.attempt.idLuot !== idLuot);
    localStorage.setItem(STORAGE_KEYS.PENDING_SUBMISSIONS, JSON.stringify(current));
  } catch {
    // ignore
  }
}

// ---------- Demo Storage Helpers ----------

function getDemoQuestions(): Question[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEMO_QUESTIONS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.DEMO_QUESTIONS, JSON.stringify(SAMPLE_QUESTIONS));
      return SAMPLE_QUESTIONS;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return SAMPLE_QUESTIONS;
  } catch {
    return SAMPLE_QUESTIONS;
  }
}

function getDemoAttempts(): AttemptRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEMO_ATTEMPTS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getDemoAnswers(): AnswerRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEMO_ANSWERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function getDemoBadges(): EarnedBadge[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DEMO_BADGES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function sha256Hex(text: string): Promise<string> {
  const encoded = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function hasDemoTeacherPassword(): boolean {
  return Boolean(localStorage.getItem(STORAGE_KEYS.DEMO_TEACHER_HASH));
}

export async function setupDemoTeacherPassword(password: string): Promise<void> {
  const hash = await sha256Hex(password);
  localStorage.setItem(STORAGE_KEYS.DEMO_TEACHER_HASH, hash);
}

// ---------- Apps Script HTTP Helpers ----------

async function gasGet<T>(action: string, params: Record<string, string> = {}): Promise<T> {
  const baseUrl = APP_CONFIG.APPS_SCRIPT_URL.trim();
  const url = new URL(baseUrl);
  url.searchParams.set('action', action);
  Object.entries(params).forEach(([k, v]) => {
    if (v) url.searchParams.set(k, v);
  });

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url.toString(), {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Máy chủ phản hồi mã lỗi ${res.status}`);
    }
    const data = await res.json();
    if (data && data.ok === false) {
      throw new Error(data.error || 'Apps Script trả về lỗi không xác định.');
    }
    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Kết nối tới Google Sheets bị quá thời gian (15 giây). Vui lòng kiểm tra mạng.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Gửi POST dưới dạng text/plain để tránh trình duyệt gửi preflight OPTIONS (Apps Script không hỗ trợ OPTIONS).
 */
async function gasPost<T>(body: Record<string, unknown>): Promise<T> {
  const baseUrl = APP_CONFIG.APPS_SCRIPT_URL.trim();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 18000);

  try {
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Máy chủ phản hồi mã lỗi ${res.status}`);
    }
    const data = await res.json();
    if (data && data.ok === false) {
      throw new Error(data.error || 'Yêu cầu tới Google Sheets thất bại.');
    }
    return data as T;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('Kết nối tới Google Sheets bị quá thời gian. Vui lòng thử lại.');
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

// ---------- Public API Functions ----------

export async function fetchQuestions(): Promise<Question[]> {
  if (isDemoMode()) {
    return getDemoQuestions();
  }
  const data = await gasGet<{ ok: boolean; questions: Question[] }>('getQuestions');
  return data.questions || [];
}

export async function fetchStudentBadges(hoTen: string, lop: string): Promise<BadgeId[]> {
  if (!hoTen.trim() || !lop.trim()) return [];
  if (isDemoMode()) {
    const key = studentKey(hoTen, lop);
    const badges = getDemoBadges()
      .filter((b) => studentKey(b.hoTen, b.lop) === key)
      .map((b) => b.maHuyHieu);
    return Array.from(new Set(badges));
  }
  const data = await gasGet<{ ok: boolean; badges: BadgeId[] }>('getStudentBadges', {
    hoTen: normalizeName(hoTen),
    lop: normalizeClass(lop),
  });
  return data.badges || [];
}

export async function fetchLeaderboard(lopFilter = ''): Promise<{
  byTotal: LeaderboardEntry[];
  byBest: LeaderboardEntry[];
  classes: string[];
}> {
  if (isDemoMode()) {
    const attempts = getDemoAttempts();
    const badges = getDemoBadges();
    const badgeMap: Record<string, Set<BadgeId>> = {};
    badges.forEach((b) => {
      const k = studentKey(b.hoTen, b.lop);
      if (!badgeMap[k]) badgeMap[k] = new Set();
      badgeMap[k].add(b.maHuyHieu);
    });

    const classSet = new Set<string>();
    const studentMap: Record<string, LeaderboardEntry> = {};
    const normFilter = lopFilter ? normalizeClass(lopFilter) : '';

    attempts.forEach((a) => {
      const lop = normalizeClass(a.lop);
      const hoTen = normalizeName(a.hoTen);
      classSet.add(lop);
      if (normFilter && lop !== normFilter) return;

      const k = studentKey(hoTen, lop);
      if (!studentMap[k]) {
        studentMap[k] = {
          hoTen,
          lop,
          tongDiem: 0,
          diemCaoNhat: 0,
          soLuot: 0,
          huyHieu: badgeMap[k] ? Array.from(badgeMap[k]) : [],
        };
      }
      studentMap[k].tongDiem += a.diem;
      if (a.diem > studentMap[k].diemCaoNhat) {
        studentMap[k].diemCaoNhat = a.diem;
      }
      studentMap[k].soLuot += 1;
    });

    const list = Object.values(studentMap);
    const byTotal = [...list].sort((a, b) => b.tongDiem - a.tongDiem || b.diemCaoNhat - a.diemCaoNhat).slice(0, 10);
    const byBest = [...list].sort((a, b) => b.diemCaoNhat - a.diemCaoNhat || b.tongDiem - a.tongDiem).slice(0, 10);

    return {
      byTotal,
      byBest,
      classes: Array.from(classSet).sort(),
    };
  }

  return gasGet<{
    ok: boolean;
    byTotal: LeaderboardEntry[];
    byBest: LeaderboardEntry[];
    classes: string[];
  }>('getLeaderboard', lopFilter ? { lop: normalizeClass(lopFilter) } : {});
}

export async function submitAttempt(payload: SubmitAttemptPayload): Promise<SubmitAttemptResponse> {
  if (isDemoMode()) {
    const attempts = getDemoAttempts();
    const answers = getDemoAnswers();
    const badges = getDemoBadges();

    const cleanAttempt: AttemptRecord = {
      ...payload.attempt,
      hoTen: normalizeName(payload.attempt.hoTen),
      lop: normalizeClass(payload.attempt.lop),
    };

    attempts.push(cleanAttempt);
    answers.push(...payload.answers);

    const key = studentKey(cleanAttempt.hoTen, cleanAttempt.lop);
    const studentAttemptsCount = attempts.filter((a) => studentKey(a.hoTen, a.lop) === key).length;
    const existing = new Set<BadgeId>(
      badges.filter((b) => studentKey(b.hoTen, b.lop) === key).map((b) => b.maHuyHieu)
    );

    const candidateBadges: BadgeId[] = [];
    if (studentAttemptsCount >= 1) candidateBadges.push('khoi_dong');
    if (payload.maxStreakInRound >= 5) candidateBadges.push('tia_chop');
    if (cleanAttempt.tongSoCau > 0 && cleanAttempt.soCauDung === cleanAttempt.tongSoCau) {
      candidateBadges.push('hoan_hao');
    }
    if (studentAttemptsCount >= 5) candidateBadges.push('cham_chi');

    const newBadges: BadgeId[] = [];
    const nowIso = new Date().toISOString();
    candidateBadges.forEach((bId) => {
      if (!existing.has(bId)) {
        existing.add(bId);
        newBadges.push(bId);
        badges.push({
          hoTen: cleanAttempt.hoTen,
          lop: cleanAttempt.lop,
          maHuyHieu: bId,
          ngayNhan: nowIso,
        });
      }
    });

    localStorage.setItem(STORAGE_KEYS.DEMO_ATTEMPTS, JSON.stringify(attempts));
    localStorage.setItem(STORAGE_KEYS.DEMO_ANSWERS, JSON.stringify(answers));
    localStorage.setItem(STORAGE_KEYS.DEMO_BADGES, JSON.stringify(badges));

    // Tính xếp hạng
    const scoreMap: Record<string, { total: number; best: number }> = {};
    attempts.forEach((a) => {
      const k = studentKey(a.hoTen, a.lop);
      if (!scoreMap[k]) scoreMap[k] = { total: 0, best: 0 };
      scoreMap[k].total += a.diem;
      if (a.diem > scoreMap[k].best) scoreMap[k].best = a.diem;
    });
    const keys = Object.keys(scoreMap);
    const byTotal = [...keys].sort((a, b) => scoreMap[b].total - scoreMap[a].total);
    const byBest = [...keys].sort((a, b) => scoreMap[b].best - scoreMap[a].best);

    return {
      ok: true,
      newBadges,
      allBadges: Array.from(existing),
      rankByTotal: byTotal.indexOf(key) + 1,
      rankByBest: byBest.indexOf(key) + 1,
      totalStudents: keys.length,
    };
  }

  return gasPost<SubmitAttemptResponse>({
    action: 'submitAttempt',
    ...payload,
  });
}

// ---------- Teacher Authenticated API Functions ----------

export async function verifyTeacherPassword(password: string): Promise<boolean> {
  if (isDemoMode()) {
    const savedHash = localStorage.getItem(STORAGE_KEYS.DEMO_TEACHER_HASH);
    if (!savedHash) return false;
    const inputHash = await sha256Hex(password);
    if (inputHash !== savedHash) {
      throw new Error('Mật khẩu giáo viên không chính xác.');
    }
    return true;
  }

  await gasPost<{ ok: boolean }>({
    action: 'verifyTeacher',
    password,
  });
  return true;
}

export async function saveQuestionsToBank(
  password: string,
  questions: Omit<Question, 'id' | 'ngayTao'>[],
  mode: 'append' | 'replace'
): Promise<{ count: number; totalInBank: number }> {
  const today = new Date().toISOString().slice(0, 10);
  if (isDemoMode()) {
    await verifyTeacherPassword(password);
    const current = mode === 'replace' ? [] : getDemoQuestions();
    const added: Question[] = questions.map((q, idx) => ({
      ...q,
      id: `Q_${Date.now()}_${idx + 1}`,
      ngayTao: today,
    }));
    const updated = [...current, ...added];
    localStorage.setItem(STORAGE_KEYS.DEMO_QUESTIONS, JSON.stringify(updated));
    return { count: added.length, totalInBank: updated.length };
  }

  return gasPost<{ ok: boolean; count: number; totalInBank: number }>({
    action: 'saveQuestions',
    password,
    mode,
    questions,
  });
}

export async function fetchTeacherStats(
  password: string,
  filters: { lop?: string; chuDe?: string } = {}
): Promise<TeacherStats> {
  if (isDemoMode()) {
    await verifyTeacherPassword(password);
    const questions = getDemoQuestions();
    const attempts = getDemoAttempts();
    const answers = getDemoAnswers();

    const lopFilter = filters.lop ? normalizeClass(filters.lop) : '';
    const chuDeFilter = filters.chuDe ? filters.chuDe.trim() : '';

    const qMap: Record<string, Question> = {};
    const chuDeSet = new Set<string>();
    questions.forEach((q) => {
      qMap[q.id] = q;
      chuDeSet.add(q.chuDe);
    });

    const classSet = new Set<string>();
    const validAttemptIds = new Set<string>();
    const classAgg: Record<string, { lop: string; soLuot: number; sum: number }> = {};
    let totalSum = 0;
    let filteredCount = 0;

    attempts.forEach((a) => {
      const lop = normalizeClass(a.lop);
      classSet.add(lop);
      if (lopFilter && lop !== lopFilter) return;

      validAttemptIds.add(a.idLuot);
      filteredCount += 1;
      totalSum += a.diem;

      if (!classAgg[lop]) classAgg[lop] = { lop, soLuot: 0, sum: 0 };
      classAgg[lop].soLuot += 1;
      classAgg[lop].sum += a.diem;
    });

    const thongKeTheoLop: ClassStat[] = Object.values(classAgg)
      .sort((a, b) => a.lop.localeCompare(b.lop))
      .map((item) => ({
        lop: item.lop,
        soLuot: item.soLuot,
        diemTrungBinh: item.soLuot > 0 ? Math.round((item.sum / item.soLuot) * 10) / 10 : 0,
      }));

    const qStatsMap: Record<
      string,
      {
        q: Question;
        soLuotLam: number;
        soLuotSai: number;
        wrongCounts: Record<AnswerKey, number>;
      }
    > = {};

    answers.forEach((ans) => {
      if (!validAttemptIds.has(ans.idLuot)) return;
      const q = qMap[ans.idCauHoi];
      if (!q) return;
      if (chuDeFilter && q.chuDe !== chuDeFilter) return;

      if (!qStatsMap[q.id]) {
        qStatsMap[q.id] = {
          q,
          soLuotLam: 0,
          soLuotSai: 0,
          wrongCounts: { A: 0, B: 0, C: 0, D: 0 },
        };
      }
      qStatsMap[q.id].soLuotLam += 1;
      if (!ans.dungSai) {
        qStatsMap[q.id].soLuotSai += 1;
        if (ans.dapAnChon in qStatsMap[q.id].wrongCounts) {
          qStatsMap[q.id].wrongCounts[ans.dapAnChon] += 1;
        }
      }
    });

    const cauHoiSaiNhieu: QuestionStat[] = Object.values(qStatsMap)
      .map((entry) => {
        let bestWrong: AnswerKey | null = null;
        let bestCount = 0;
        (['A', 'B', 'C', 'D'] as AnswerKey[]).forEach((k) => {
          if (entry.wrongCounts[k] > bestCount) {
            bestCount = entry.wrongCounts[k];
            bestWrong = k;
          }
        });
        const tiLeSai =
          entry.soLuotLam > 0 ? Math.round((entry.soLuotSai / entry.soLuotLam) * 1000) / 10 : 0;
        return {
          idCauHoi: entry.q.id,
          noiDung: entry.q.noiDung,
          chuDe: entry.q.chuDe,
          dapAnDung: entry.q.dapAn,
          soLuotLam: entry.soLuotLam,
          soLuotSai: entry.soLuotSai,
          tiLeSai,
          dapAnSaiNhieuNhat: bestWrong,
          soLanChonSaiNhieuNhat: bestCount,
        };
      })
      .sort((a, b) => b.tiLeSai - a.tiLeSai || b.soLuotSai - a.soLuotSai);

    return {
      tongLuotLam: filteredCount,
      diemTrungBinhChung: filteredCount > 0 ? Math.round((totalSum / filteredCount) * 10) / 10 : 0,
      tongSoCauHoi: questions.length,
      thongKeTheoLop,
      cauHoiSaiNhieu,
      danhSachLop: Array.from(classSet).sort(),
      danhSachChuDe: Array.from(chuDeSet).sort(),
    };
  }

  const data = await gasPost<{ ok: boolean; stats: TeacherStats }>({
    action: 'getStats',
    password,
    lop: filters.lop || '',
    chuDe: filters.chuDe || '',
  });
  return data.stats;
}

export async function fetchTeacherAttempts(password: string): Promise<AttemptRecord[]> {
  if (isDemoMode()) {
    await verifyTeacherPassword(password);
    return [...getDemoAttempts()].reverse();
  }
  const data = await gasPost<{ ok: boolean; attempts: AttemptRecord[] }>({
    action: 'getAttempts',
    password,
  });
  return data.attempts || [];
}
