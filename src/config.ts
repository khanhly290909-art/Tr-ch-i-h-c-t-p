/**
 * TỆP CẤU HÌNH TRUNG TÂM CỦA ỨNG DỤNG
 * Thầy/Cô có thể chỉnh sửa trực tiếp các thông số bên dưới cho phù hợp với lớp học.
 */

export const APP_CONFIG: {
  APP_NAME: string;
  GRADE_LEVEL: string;
  QUESTIONS_PER_ROUND: number;
  APPS_SCRIPT_URL: string;
  SUGGESTED_CLASSES: string[];
} = {
  /** Tên hiển thị của ứng dụng */
  APP_NAME: 'Ôn Tập Tin Học',

  /** Khối lớp đang giảng dạy (VD: '10', '11', '12', '8', '9'...) */
  GRADE_LEVEL: '10',

  /** Số lượng câu hỏi ngẫu nhiên trong mỗi lượt luyện tập */
  QUESTIONS_PER_ROUND: 10,

  /**
   * URL Web App sau khi triển khai Google Apps Script (Deploy > Web app > Anyone).
   * - Để chuỗi rỗng '' để chạy ở CHẾ ĐỘ THỬ (dữ liệu lưu tạm trên trình duyệt bằng localStorage).
   * - Dán đường link https://script.google.com/macros/s/.../exec vào đây để kết nối Google Sheets thật.
   */
  APPS_SCRIPT_URL: '',

  /** Gợi ý nhanh danh sách lớp học (học sinh vẫn có thể tự nhập tên lớp khác) */
  SUGGESTED_CLASSES: ['10A1', '10A2', '10A3', '10A4', '10A5', '10A6'],

  /**
   * LƯU Ý BẢO MẬT VỀ MẬT KHẨU GIÁO VIÊN:
   * Mật khẩu giáo viên KHÔNG đặt trực tiếp trong mã nguồn giao diện để tránh lộ mật khẩu.
   * - Khi kết nối Google Sheets: mật khẩu được lưu và kiểm tra phía Apps Script (Script Properties -> TEACHER_PASSWORD).
   * - Khi ở Chế độ thử (APPS_SCRIPT_URL trống): thầy/cô tự tạo mật khẩu tạm ngay lần đầu mở mục Giáo viên.
   */
};

export const SCORE_RULES = {
  BASE_POINTS_PER_CORRECT: 10,
  STREAK_3_BONUS: 5,
  STREAK_5_BONUS: 10,
  CONFETTI_THRESHOLD_PERCENT: 80,
} as const;
