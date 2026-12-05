/**
 * ============================================================================
 * GOOGLE APPS SCRIPT - CẦU NỐI GOOGLE SHEETS CHO WEB APP ÔN TẬP TIN HỌC
 * ============================================================================
 * Hướng dẫn nhanh:
 * 1. Tạo một Google Sheet mới trên Google Drive.
 * 2. Vào menu: Tiện ích mở rộng (Extensions) > Apps Script.
 * 3. Xóa hết mã mặc định, dán toàn bộ nội dung file này vào và nhấn Lưu (Ctrl+S).
 * 4. Thiết lập mật khẩu giáo viên:
 *    - Cách 1: Vào Cài đặt dự án (Project Settings - biểu tượng bánh răng bên trái)
 *      > Thuộc tính tập lệnh (Script Properties) > Thêm thuộc tính:
 *      Tên thuộc tính: TEACHER_PASSWORD | Giá trị: <Mật khẩu thầy/cô muốn đặt>
 *    - Cách 2: Chạy hàm setupTeacherPassword() ở thanh công cụ phía trên (sửa mật khẩu bên dưới trước khi chạy).
 * 5. Nhấn Triển khai (Deploy) > Tùy chọn triển khai mới (New deployment):
 *    - Loại: Ứng dụng web (Web app)
 *    - Thực thi dưới tư cách (Execute as): Tôi (Me)
 *    - Ai có quyền truy cập (Who has access): Bất kỳ ai (Anyone)
 * 6. Sao chép URL Web App (/exec) và dán vào biến APPS_SCRIPT_URL trong file src/config.ts.
 */

var SHEET_NAMES = {
  QUESTIONS: 'Questions',
  ATTEMPTS: 'Attempts',
  ANSWERS: 'Answers',
  BADGES: 'Badges',
};

/**
 * Hàm chạy 1 lần nếu thầy/cô muốn đặt mật khẩu giáo viên bằng code thay vì vào Project Settings.
 * Hãy đổi 'MatKhauGiaoVien123' thành mật khẩu riêng trước khi bấm Run!
 */
function setupTeacherPassword() {
  PropertiesService.getScriptProperties().setProperty('TEACHER_PASSWORD', 'MatKhauGiaoVien123');
  Logger.log('Đã lưu TEACHER_PASSWORD thành công!');
}

/**
 * Tự động tạo các sheet và dòng tiêu đề nếu chưa tồn tại
 */
function ensureSheets_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var specs = [
    {
      name: SHEET_NAMES.QUESTIONS,
      headers: ['id', 'chu_de', 'noi_dung', 'A', 'B', 'C', 'D', 'dap_an', 'giai_thich', 'ngay_tao'],
    },
    {
      name: SHEET_NAMES.ATTEMPTS,
      headers: ['id_luot', 'thoi_gian', 'ho_ten', 'lop', 'diem', 'so_cau_dung', 'tong_so_cau', 'thoi_gian_lam_bai'],
    },
    {
      name: SHEET_NAMES.ANSWERS,
      headers: ['id_luot', 'id_cau_hoi', 'dap_an_chon', 'dung_sai'],
    },
    {
      name: SHEET_NAMES.BADGES,
      headers: ['ho_ten', 'lop', 'ma_huy_hieu', 'ngay_nhan'],
    },
  ];

  var sheets = {};
  specs.forEach(function (spec) {
    var sheet = ss.getSheetByName(spec.name);
    if (!sheet) {
      sheet = ss.insertSheet(spec.name);
      sheet.appendRow(spec.headers);
      sheet.getRange(1, 1, 1, spec.headers.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    } else if (sheet.getLastRow() === 0) {
      sheet.appendRow(spec.headers);
      sheet.getRange(1, 1, 1, spec.headers.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    sheets[spec.name] = sheet;
  });

  return sheets;
}

/**
 * Trả về JSON chuẩn cho frontend (hỗ trợ CORS)
 */
function jsonResponse_(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Kiểm tra mật khẩu giáo viên từ Script Properties
 */
function verifyTeacherPassword_(password) {
  var saved = PropertiesService.getScriptProperties().getProperty('TEACHER_PASSWORD');
  if (!saved || String(saved).trim() === '') {
    return {
      ok: false,
      error: 'Chưa thiết lập TEACHER_PASSWORD trong Script Properties của Apps Script.',
    };
  }
  if (!password || String(password) !== String(saved)) {
    return {
      ok: false,
      error: 'Mật khẩu giáo viên không chính xác.',
    };
  }
  return { ok: true };
}

function normalizeName_(str) {
  return String(str || '').trim().replace(/\s+/g, ' ');
}

function normalizeClass_(str) {
  return String(str || '').trim().toUpperCase();
}

function studentKey_(hoTen, lop) {
  return normalizeName_(hoTen).toLowerCase() + '||' + normalizeClass_(lop);
}

/**
 * Đọc toàn bộ dữ liệu một sheet (bỏ dòng tiêu đề)
 */
function readSheetRows_(sheet) {
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol === 0) {
    return [];
  }
  return sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();
}

/**
 * Xử lý GET requests (lấy câu hỏi, bảng xếp hạng, huy hiệu học sinh)
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) ? e.parameter : {};
    var action = params.action || 'ping';
    var sheets = ensureSheets_();

    if (action === 'ping') {
      return jsonResponse_({ ok: true, message: 'Apps Script đang hoạt động.' });
    }

    if (action === 'getQuestions') {
      return jsonResponse_(handleGetQuestions_(sheets));
    }

    if (action === 'getLeaderboard') {
      var lopFilter = params.lop ? normalizeClass_(params.lop) : '';
      return jsonResponse_(handleGetLeaderboard_(sheets, lopFilter));
    }

    if (action === 'getStudentBadges') {
      var hoTen = normalizeName_(params.hoTen || '');
      var lop = normalizeClass_(params.lop || '');
      return jsonResponse_(handleGetStudentBadges_(sheets, hoTen, lop));
    }

    return jsonResponse_({ ok: false, error: 'Hành động GET không hợp lệ: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: 'Lỗi máy chủ Apps Script: ' + err.message });
  }
}

/**
 * Xử lý POST requests (dùng Content-Type: text/plain từ client để tránh CORS preflight)
 */
function doPost(e) {
  try {
    var bodyText = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var payload = JSON.parse(bodyText);
    var action = payload.action || '';
    var sheets = ensureSheets_();

    if (action === 'submitAttempt') {
      return jsonResponse_(handleSubmitAttempt_(payload));
    }

    // Các tác vụ dành cho giáo viên đều yêu cầu mật khẩu
    var auth = verifyTeacherPassword_(payload.password);
    if (!auth.ok) {
      return jsonResponse_({ ok: false, error: auth.error, unauthorized: true });
    }

    if (action === 'verifyTeacher') {
      return jsonResponse_({ ok: true });
    }

    if (action === 'saveQuestions') {
      return jsonResponse_(handleSaveQuestions_(payload));
    }

    if (action === 'getStats') {
      return jsonResponse_(handleGetStats_(sheets, payload));
    }

    if (action === 'getAttempts') {
      return jsonResponse_(handleGetAttempts_(sheets));
    }

    return jsonResponse_({ ok: false, error: 'Hành động POST không hợp lệ: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: 'Lỗi xử lý POST: ' + err.message });
  }
}

function handleGetQuestions_(sheets) {
  var rows = readSheetRows_(sheets[SHEET_NAMES.QUESTIONS]);
  var questions = [];
  rows.forEach(function (r) {
    var noiDung = String(r[2] || '').trim();
    var dapAn = String(r[7] || '').trim().toUpperCase();
    if (!noiDung || ['A', 'B', 'C', 'D'].indexOf(dapAn) === -1) return;
    questions.push({
      id: String(r[0] || ''),
      chuDe: String(r[1] || 'Chung'),
      noiDung: noiDung,
      A: String(r[3] || ''),
      B: String(r[4] || ''),
      C: String(r[5] || ''),
      D: String(r[6] || ''),
      dapAn: dapAn,
      giaiThich: String(r[8] || ''),
      ngayTao: String(r[9] || ''),
    });
  });
  return { ok: true, questions: questions };
}

function handleGetStudentBadges_(sheets, hoTen, lop) {
  if (!hoTen || !lop) {
    return { ok: true, badges: [] };
  }
  var key = studentKey_(hoTen, lop);
  var badgeRows = readSheetRows_(sheets[SHEET_NAMES.BADGES]);
  var map = {};
  badgeRows.forEach(function (r) {
    if (studentKey_(r[0], r[1]) === key) {
      var code = String(r[2] || '').trim();
      if (code) map[code] = true;
    }
  });
  return { ok: true, badges: Object.keys(map) };
}

function handleGetLeaderboard_(sheets, lopFilter) {
  var attemptRows = readSheetRows_(sheets[SHEET_NAMES.ATTEMPTS]);
  var badgeRows = readSheetRows_(sheets[SHEET_NAMES.BADGES]);

  var badgeMap = {};
  badgeRows.forEach(function (r) {
    var key = studentKey_(r[0], r[1]);
    var code = String(r[2] || '').trim();
    if (!badgeMap[key]) badgeMap[key] = {};
    if (code) badgeMap[key][code] = true;
  });

  var studentMap = {};
  var classSet = {};

  attemptRows.forEach(function (r) {
    var hoTen = normalizeName_(r[2]);
    var lop = normalizeClass_(r[3]);
    var diem = Number(r[4]) || 0;
    if (!hoTen || !lop) return;
    classSet[lop] = true;

    if (lopFilter && lop !== lopFilter) return;

    var key = studentKey_(hoTen, lop);
    if (!studentMap[key]) {
      studentMap[key] = {
        hoTen: hoTen,
        lop: lop,
        tongDiem: 0,
        diemCaoNhat: 0,
        soLuot: 0,
        huyHieu: badgeMap[key] ? Object.keys(badgeMap[key]) : [],
      };
    }
    studentMap[key].tongDiem += diem;
    if (diem > studentMap[key].diemCaoNhat) {
      studentMap[key].diemCaoNhat = diem;
    }
    studentMap[key].soLuot += 1;
  });

  var list = Object.keys(studentMap).map(function (k) { return studentMap[k]; });
  var byTotal = list.slice().sort(function (a, b) {
    return b.tongDiem - a.tongDiem || b.diemCaoNhat - a.diemCaoNhat;
  }).slice(0, 10);

  var byBest = list.slice().sort(function (a, b) {
    return b.diemCaoNhat - a.diemCaoNhat || b.tongDiem - a.tongDiem;
  }).slice(0, 10);

  return {
    ok: true,
    byTotal: byTotal,
    byBest: byBest,
    classes: Object.keys(classSet).sort(),
  };
}

/**
 * Lưu lượt làm bài + từng câu trả lời + tính huy hiệu mới + xếp hạng hiện tại
 * Sử dụng LockService để chống ghi đè khi nhiều học sinh nộp bài cùng lúc.
 */
function handleSubmitAttempt_(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var sheets = ensureSheets_();
    var attempt = payload.attempt || {};
    var answers = Array.isArray(payload.answers) ? payload.answers : [];
    var maxStreak = Number(payload.maxStreakInRound) || 0;

    var idLuot = String(attempt.idLuot || Utilities.getUuid());
    var thoiGian = String(attempt.thoiGian || new Date().toISOString());
    var hoTen = normalizeName_(attempt.hoTen);
    var lop = normalizeClass_(attempt.lop);
    var diem = Number(attempt.diem) || 0;
    var soCauDung = Number(attempt.soCauDung) || 0;
    var tongSoCau = Number(attempt.tongSoCau) || answers.length || 10;
    var thoiGianLamBai = Number(attempt.thoiGianLamBai) || 0;

    if (!hoTen || !lop) {
      return { ok: false, error: 'Thiếu họ tên hoặc lớp của học sinh.' };
    }

    // 1. Ghi vào sheet Attempts
    sheets[SHEET_NAMES.ATTEMPTS].appendRow([
      idLuot,
      thoiGian,
      hoTen,
      lop,
      diem,
      soCauDung,
      tongSoCau,
      thoiGianLamBai,
    ]);

    // 2. Ghi hàng loạt vào sheet Answers (hiệu năng cao hơn appendRow từng dòng)
    if (answers.length > 0) {
      var answerRows = answers.map(function (ans) {
        return [
          idLuot,
          String(ans.idCauHoi || ''),
          String(ans.dapAnChon || ''),
          ans.dungSai ? 'Đúng' : 'Sai',
        ];
      });
      var ansSheet = sheets[SHEET_NAMES.ANSWERS];
      ansSheet.getRange(ansSheet.getLastRow() + 1, 1, answerRows.length, 4).setValues(answerRows);
    }

    // 3. Kiểm tra và cấp huy hiệu mới
    var key = studentKey_(hoTen, lop);
    var allAttemptRows = readSheetRows_(sheets[SHEET_NAMES.ATTEMPTS]);
    var studentAttemptsCount = 0;
    allAttemptRows.forEach(function (r) {
      if (studentKey_(r[2], r[3]) === key) studentAttemptsCount += 1;
    });

    var existingBadgeRows = readSheetRows_(sheets[SHEET_NAMES.BADGES]);
    var existingBadges = {};
    existingBadgeRows.forEach(function (r) {
      if (studentKey_(r[0], r[1]) === key) {
        existingBadges[String(r[2])] = true;
      }
    });

    var earnedNow = [];
    if (studentAttemptsCount >= 1) earnedNow.push('khoi_dong');
    if (maxStreak >= 5) earnedNow.push('tia_chop');
    if (tongSoCau > 0 && soCauDung === tongSoCau) earnedNow.push('hoan_hao');
    if (studentAttemptsCount >= 5) earnedNow.push('cham_chi');

    var newBadges = [];
    var nowIso = new Date().toISOString();
    earnedNow.forEach(function (badgeId) {
      if (!existingBadges[badgeId]) {
        existingBadges[badgeId] = true;
        newBadges.push(badgeId);
      }
    });

    if (newBadges.length > 0) {
      var badgeRowsToAdd = newBadges.map(function (bId) {
        return [hoTen, lop, bId, nowIso];
      });
      var bSheet = sheets[SHEET_NAMES.BADGES];
      bSheet.getRange(bSheet.getLastRow() + 1, 1, badgeRowsToAdd.length, 4).setValues(badgeRowsToAdd);
    }

    // 4. Tính thứ hạng hiện tại toàn trường/khối
    var scoreMap = {};
    allAttemptRows.forEach(function (r) {
      var k = studentKey_(r[2], r[3]);
      var sc = Number(r[4]) || 0;
      if (!scoreMap[k]) scoreMap[k] = { total: 0, best: 0 };
      scoreMap[k].total += sc;
      if (sc > scoreMap[k].best) scoreMap[k].best = sc;
    });

    var keys = Object.keys(scoreMap);
    var byTotal = keys.slice().sort(function (a, b) { return scoreMap[b].total - scoreMap[a].total; });
    var byBest = keys.slice().sort(function (a, b) { return scoreMap[b].best - scoreMap[a].best; });

    return {
      ok: true,
      newBadges: newBadges,
      allBadges: Object.keys(existingBadges),
      rankByTotal: byTotal.indexOf(key) + 1,
      rankByBest: byBest.indexOf(key) + 1,
      totalStudents: keys.length,
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Thêm mới hoặc thay thế toàn bộ kho câu hỏi
 */
function handleSaveQuestions_(payload) {
  var lock = LockService.getScriptLock();
  lock.waitLock(15000);

  try {
    var sheets = ensureSheets_();
    var qSheet = sheets[SHEET_NAMES.QUESTIONS];
    var questions = Array.isArray(payload.questions) ? payload.questions : [];
    var mode = payload.mode === 'replace' ? 'replace' : 'append';

    if (questions.length === 0) {
      return { ok: false, error: 'Danh sách câu hỏi trống.' };
    }

    if (mode === 'replace') {
      var lastRow = qSheet.getLastRow();
      if (lastRow > 1) {
        qSheet.deleteRows(2, lastRow - 1);
      }
    }

    var today = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    var rowsToInsert = questions.map(function (q, idx) {
      var id = q.id || ('Q_' + Date.now() + '_' + (idx + 1));
      return [
        id,
        String(q.chuDe || 'Chung').trim(),
        String(q.noiDung || '').trim(),
        String(q.A || '').trim(),
        String(q.B || '').trim(),
        String(q.C || '').trim(),
        String(q.D || '').trim(),
        String(q.dapAn || 'A').trim().toUpperCase(),
        String(q.giaiThich || '').trim(),
        today,
      ];
    });

    qSheet.getRange(qSheet.getLastRow() + 1, 1, rowsToInsert.length, 10).setValues(rowsToInsert);

    return {
      ok: true,
      count: rowsToInsert.length,
      totalInBank: qSheet.getLastRow() - 1,
    };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Tổng hợp thống kê cho giáo viên (lọc theo lớp và chủ đề)
 */
function handleGetStats_(sheets, payload) {
  var lopFilter = payload.lop ? normalizeClass_(payload.lop) : '';
  var chuDeFilter = payload.chuDe ? String(payload.chuDe).trim() : '';

  var qRows = readSheetRows_(sheets[SHEET_NAMES.QUESTIONS]);
  var attemptRows = readSheetRows_(sheets[SHEET_NAMES.ATTEMPTS]);
  var answerRows = readSheetRows_(sheets[SHEET_NAMES.ANSWERS]);

  var questionMap = {};
  var chuDeSet = {};
  qRows.forEach(function (r) {
    var id = String(r[0] || '');
    var chuDe = String(r[1] || 'Chung').trim();
    if (!id) return;
    chuDeSet[chuDe] = true;
    questionMap[id] = {
      idCauHoi: id,
      chuDe: chuDe,
      noiDung: String(r[2] || ''),
      dapAnDung: String(r[7] || '').toUpperCase(),
    };
  });

  var classSet = {};
  var validAttemptIds = {};
  var filteredAttemptsCount = 0;
  var totalScoreSum = 0;
  var classAgg = {};

  attemptRows.forEach(function (r) {
    var idLuot = String(r[0] || '');
    var lop = normalizeClass_(r[3]);
    var diem = Number(r[4]) || 0;
    if (!idLuot || !lop) return;
    classSet[lop] = true;

    if (lopFilter && lop !== lopFilter) return;

    validAttemptIds[idLuot] = true;
    filteredAttemptsCount += 1;
    totalScoreSum += diem;

    if (!classAgg[lop]) classAgg[lop] = { lop: lop, soLuot: 0, sum: 0 };
    classAgg[lop].soLuot += 1;
    classAgg[lop].sum += diem;
  });

  var thongKeTheoLop = Object.keys(classAgg).sort().map(function (lop) {
    var item = classAgg[lop];
    return {
      lop: lop,
      soLuot: item.soLuot,
      diemTrungBinh: item.soLuot > 0 ? Math.round((item.sum / item.soLuot) * 10) / 10 : 0,
    };
  });

  // Thống kê từng câu hỏi dựa trên Answers
  var qStatsMap = {};
  answerRows.forEach(function (r) {
    var idLuot = String(r[0] || '');
    var idCauHoi = String(r[1] || '');
    var dapAnChon = String(r[2] || '').trim().toUpperCase();
    var dungSaiRaw = String(r[3] || '').trim().toLowerCase();
    var isCorrect = (dungSaiRaw === 'đúng' || dungSaiRaw === 'true' || dungSaiRaw === '1');

    if (!validAttemptIds[idLuot]) return;
    var qInfo = questionMap[idCauHoi];
    if (!qInfo) return;
    if (chuDeFilter && qInfo.chuDe !== chuDeFilter) return;

    if (!qStatsMap[idCauHoi]) {
      qStatsMap[idCauHoi] = {
        idCauHoi: idCauHoi,
        noiDung: qInfo.noiDung,
        chuDe: qInfo.chuDe,
        dapAnDung: qInfo.dapAnDung,
        soLuotLam: 0,
        soLuotSai: 0,
        wrongChoiceCounts: { A: 0, B: 0, C: 0, D: 0 },
      };
    }

    var stat = qStatsMap[idCauHoi];
    stat.soLuotLam += 1;
    if (!isCorrect) {
      stat.soLuotSai += 1;
      if (['A', 'B', 'C', 'D'].indexOf(dapAnChon) !== -1) {
        stat.wrongChoiceCounts[dapAnChon] += 1;
      }
    }
  });

  var cauHoiSaiNhieu = Object.keys(qStatsMap).map(function (id) {
    var s = qStatsMap[id];
    var tiLeSai = s.soLuotLam > 0 ? Math.round((s.soLuotSai / s.soLuotLam) * 1000) / 10 : 0;
    var bestWrong = null;
    var bestWrongCount = 0;
    ['A', 'B', 'C', 'D'].forEach(function (opt) {
      if (s.wrongChoiceCounts[opt] > bestWrongCount) {
        bestWrongCount = s.wrongChoiceCounts[opt];
        bestWrong = opt;
      }
    });

    return {
      idCauHoi: s.idCauHoi,
      noiDung: s.noiDung,
      chuDe: s.chuDe,
      dapAnDung: s.dapAnDung,
      soLuotLam: s.soLuotLam,
      soLuotSai: s.soLuotSai,
      tiLeSai: tiLeSai,
      dapAnSaiNhieuNhat: bestWrong,
      soLanChonSaiNhieuNhat: bestWrongCount,
    };
  }).sort(function (a, b) {
    return b.tiLeSai - a.tiLeSai || b.soLuotSai - a.soLuotSai;
  });

  return {
    ok: true,
    stats: {
      tongLuotLam: filteredAttemptsCount,
      diemTrungBinhChung: filteredAttemptsCount > 0 ? Math.round((totalScoreSum / filteredAttemptsCount) * 10) / 10 : 0,
      tongSoCauHoi: qRows.length,
      thongKeTheoLop: thongKeTheoLop,
      cauHoiSaiNhieu: cauHoiSaiNhieu,
      danhSachLop: Object.keys(classSet).sort(),
      danhSachChuDe: Object.keys(chuDeSet).sort(),
    },
  };
}

function handleGetAttempts_(sheets) {
  var rows = readSheetRows_(sheets[SHEET_NAMES.ATTEMPTS]);
  var attempts = rows.map(function (r) {
    return {
      idLuot: String(r[0] || ''),
      thoiGian: String(r[1] || ''),
      hoTen: normalizeName_(r[2]),
      lop: normalizeClass_(r[3]),
      diem: Number(r[4]) || 0,
      soCauDung: Number(r[5]) || 0,
      tongSoCau: Number(r[6]) || 10,
      thoiGianLamBai: Number(r[7]) || 0,
    };
  }).reverse(); // Mới nhất lên đầu
  return { ok: true, attempts: attempts };
}
