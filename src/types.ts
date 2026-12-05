export type AnswerKey = 'A' | 'B' | 'C' | 'D';

export interface Question {
  id: string;
  chuDe: string;
  noiDung: string;
  A: string;
  B: string;
  C: string;
  D: string;
  dapAn: AnswerKey;
  giaiThich?: string;
  ngayTao?: string;
}

export interface StudentProfile {
  hoTen: string;
  lop: string;
}

export interface AnswerRecord {
  idLuot: string;
  idCauHoi: string;
  dapAnChon: AnswerKey;
  dungSai: boolean;
}

export interface AttemptRecord {
  idLuot: string;
  thoiGian: string;
  hoTen: string;
  lop: string;
  diem: number;
  soCauDung: number;
  tongSoCau: number;
  thoiGianLamBai: number; // tính bằng giây
}

export type BadgeId = 'khoi_dong' | 'tia_chop' | 'hoan_hao' | 'cham_chi';

export interface BadgeDefinition {
  id: BadgeId;
  ten: string;
  moTa: string;
}

export interface EarnedBadge {
  hoTen: string;
  lop: string;
  maHuyHieu: BadgeId;
  ngayNhan: string;
}

export interface LeaderboardEntry {
  hoTen: string;
  lop: string;
  tongDiem: number;
  diemCaoNhat: number;
  soLuot: number;
  huyHieu: BadgeId[];
}

export interface QuestionStat {
  idCauHoi: string;
  noiDung: string;
  chuDe: string;
  dapAnDung: AnswerKey;
  soLuotLam: number;
  soLuotSai: number;
  tiLeSai: number;
  dapAnSaiNhieuNhat: AnswerKey | null;
  soLanChonSaiNhieuNhat: number;
}

export interface ClassStat {
  lop: string;
  soLuot: number;
  diemTrungBinh: number;
}

export interface TeacherStats {
  tongLuotLam: number;
  diemTrungBinhChung: number;
  tongSoCauHoi: number;
  thongKeTheoLop: ClassStat[];
  cauHoiSaiNhieu: QuestionStat[];
  danhSachLop: string[];
  danhSachChuDe: string[];
}

export interface SubmitAttemptPayload {
  attempt: AttemptRecord;
  answers: AnswerRecord[];
  maxStreakInRound: number;
}

export interface SubmitAttemptResponse {
  ok: boolean;
  newBadges: BadgeId[];
  allBadges: BadgeId[];
  rankByTotal: number;
  rankByBest: number;
  totalStudents: number;
  message?: string;
}

export interface ParsedQuestionError {
  blockIndex: number;
  rawPreview: string;
  error: string;
}

export interface ParseResult {
  questions: Omit<Question, 'id' | 'ngayTao'>[];
  errors: ParsedQuestionError[];
}
