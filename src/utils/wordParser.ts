import { AnswerKey, ParseResult, ParsedQuestionError, Question } from '../types';

const QUESTION_START_RE = /^\s*(?:Câu|Cau)\s*(\d+)\s*[:.\-)]\s*(.*)$/i;
const OPTION_LINE_RE = /^\s*([A-Da-d])\s*[.)]\s*(.*)$/;
const ANSWER_LINE_RE = /^\s*(?:Đáp\s*án|Dap\s*an|ĐA|DA)(?:\s*(?:đúng|dung))?\s*[:.\-]\s*(.*)$/i;
const EXPLANATION_LINE_RE = /^\s*(?:Giải\s*thích|Giai\s*thich|GT)\s*[:.\-]\s*(.*)$/i;

/**
 * Tách văn bản dán từ Word thành các khối câu hỏi riêng biệt.
 * Chịu được khoảng trắng thừa, tách theo "Câu N:" hoặc dòng trống sau khi kết thúc câu.
 */
function splitIntoBlocks(rawText: string): { label: string; lines: string[] }[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawLines = normalized.split('\n');

  const blocks: { label: string; lines: string[] }[] = [];
  let currentLines: string[] = [];
  let currentLabel = '';
  let sawAnswerInCurrent = false;

  const pushCurrent = () => {
    const trimmed = currentLines.filter((l, idx) => {
      if (idx === 0 || idx === currentLines.length - 1) return l.trim().length > 0;
      return true;
    });
    if (trimmed.some((l) => l.trim().length > 0)) {
      blocks.push({
        label: currentLabel || `Khối ${blocks.length + 1}`,
        lines: trimmed,
      });
    }
    currentLines = [];
    currentLabel = '';
    sawAnswerInCurrent = false;
  };

  for (let i = 0; i < rawLines.length; i++) {
    const line = rawLines[i];
    const trimmedLine = line.trim();

    const qMatch = trimmedLine.match(QUESTION_START_RE);
    if (qMatch) {
      if (currentLines.some((l) => l.trim().length > 0)) {
        pushCurrent();
      }
      currentLabel = `Câu ${qMatch[1]}`;
      currentLines.push(line);
      continue;
    }

    if (trimmedLine === '') {
      // Nếu đã gặp dòng "Đáp án:" thì dòng trống chắc chắn kết thúc câu hiện tại
      if (sawAnswerInCurrent) {
        // Kiểm tra xem dòng kế tiếp có phải "Giải thích:" không
        let nextNonEmpty = '';
        for (let j = i + 1; j < rawLines.length; j++) {
          if (rawLines[j].trim() !== '') {
            nextNonEmpty = rawLines[j].trim();
            break;
          }
        }
        if (nextNonEmpty && EXPLANATION_LINE_RE.test(nextNonEmpty)) {
          continue;
        }
        pushCurrent();
        continue;
      }

      // Nếu chưa có "Đáp án:", kiểm tra xem có phải đang tách giữa hai khối thiếu đáp án không
      if (currentLines.length > 0) {
        let nextNonEmpty = '';
        for (let j = i + 1; j < rawLines.length; j++) {
          if (rawLines[j].trim() !== '') {
            nextNonEmpty = rawLines[j].trim();
            break;
          }
        }
        const currentHasOptions = currentLines.some((l) => OPTION_LINE_RE.test(l.trim()));
        const nextIsContinuation =
          OPTION_LINE_RE.test(nextNonEmpty) ||
          ANSWER_LINE_RE.test(nextNonEmpty) ||
          EXPLANATION_LINE_RE.test(nextNonEmpty);

        if (currentHasOptions && nextNonEmpty && !nextIsContinuation) {
          pushCurrent();
          continue;
        }
      }

      if (currentLines.length > 0) {
        currentLines.push('');
      }
      continue;
    }

    if (ANSWER_LINE_RE.test(trimmedLine)) {
      sawAnswerInCurrent = true;
    }

    currentLines.push(line);
  }

  if (currentLines.some((l) => l.trim().length > 0)) {
    pushCurrent();
  }

  return blocks;
}

/**
 * Phân tích văn bản dán từ Word thành danh sách câu hỏi kèm danh sách lỗi chi tiết.
 */
export function parseWordQuestions(rawText: string, chuDe: string): ParseResult {
  const cleanChuDe = chuDe.trim() || 'Tin học chung';
  const blocks = splitIntoBlocks(rawText);

  const questions: Omit<Question, 'id' | 'ngayTao'>[] = [];
  const errors: ParsedQuestionError[] = [];

  blocks.forEach((block, idx) => {
    const stemLines: string[] = [];
    const options: Partial<Record<AnswerKey, string>> = {};
    let currentSection: 'stem' | AnswerKey | 'explanation' = 'stem';
    let answerRaw = '';
    const explanationLines: string[] = [];

    block.lines.forEach((rawLine, lineIdx) => {
      const line = rawLine.trim();

      if (lineIdx === 0) {
        const qMatch = line.match(QUESTION_START_RE);
        if (qMatch) {
          if (qMatch[2].trim()) {
            stemLines.push(qMatch[2].trim());
          }
          return;
        }
      }

      const expMatch = line.match(EXPLANATION_LINE_RE);
      if (expMatch) {
        currentSection = 'explanation';
        if (expMatch[1].trim()) {
          explanationLines.push(expMatch[1].trim());
        }
        return;
      }

      const ansMatch = line.match(ANSWER_LINE_RE);
      if (ansMatch) {
        answerRaw = ansMatch[1].trim();
        currentSection = 'explanation'; // tránh nuốt nhầm các dòng sau vào D
        return;
      }

      const optMatch = line.match(OPTION_LINE_RE);
      if (optMatch) {
        const key = optMatch[1].toUpperCase() as AnswerKey;
        currentSection = key;
        options[key] = optMatch[2].trim();
        return;
      }

      if (currentSection === 'stem') {
        if (line || stemLines.length > 0) {
          stemLines.push(rawLine.trimEnd());
        }
      } else if (currentSection === 'explanation') {
        if (line) {
          explanationLines.push(line);
        }
      } else {
        // Tiếp nối nội dung của lựa chọn A/B/C/D nếu xuống dòng
        if (line) {
          options[currentSection] = `${options[currentSection] || ''} ${line}`.trim();
        }
      }
    });

    const noiDung = stemLines.join('\n').trim();
    const missingOptions: AnswerKey[] = (['A', 'B', 'C', 'D'] as AnswerKey[]).filter(
      (k) => !options[k] || !options[k]!.trim()
    );

    const parsedAnsMatch = answerRaw.toUpperCase().match(/^([A-D])(?:[.)\s].*)?$/);
    const dapAn = parsedAnsMatch ? (parsedAnsMatch[1] as AnswerKey) : null;

    const blockErrors: string[] = [];
    if (!noiDung) {
      blockErrors.push('Thiếu nội dung câu hỏi');
    }
    if (missingOptions.length > 0) {
      blockErrors.push(`Thiếu hoặc rỗng đáp án ${missingOptions.join(', ')}`);
    }
    if (!answerRaw) {
      blockErrors.push('Thiếu dòng "Đáp án: ..."');
    } else if (!dapAn) {
      blockErrors.push(`Đáp án "${answerRaw}" không hợp lệ (chỉ nhận A, B, C hoặc D)`);
    }

    if (blockErrors.length > 0) {
      errors.push({
        blockIndex: idx + 1,
        rawPreview: `${block.label}: ${block.lines.find((l) => l.trim())?.slice(0, 70) || ''}`,
        error: blockErrors.join('; '),
      });
      return;
    }

    questions.push({
      chuDe: cleanChuDe,
      noiDung,
      A: options.A!.trim(),
      B: options.B!.trim(),
      C: options.C!.trim(),
      D: options.D!.trim(),
      dapAn: dapAn!,
      giaiThich: explanationLines.join(' ').trim(),
    });
  });

  return { questions, errors };
}

export const WORD_SAMPLE_TEMPLATE = `Câu 1: Trong tin học, 1 Byte bằng bao nhiêu Bit?
A. 4 Bit
B. 8 Bit
C. 16 Bit
D. 1024 Bit
Đáp án: B
Giải thích: Theo quy ước chuẩn, mỗi Byte gồm 8 Bit, đủ để mã hóa 256 giá trị khác nhau.

Câu 2: Thiết bị nào sau đây là thiết bị ra (Output)?
A) Bàn phím
B) Chuột máy tính
C) Màn hình
D) Máy quét (Scanner)
đáp án: C
giải thích: Màn hình hiển thị thông tin từ máy tính ra cho người dùng quan sát.`;
