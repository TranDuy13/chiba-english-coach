/**
 * Pre-baked section scaffolding for the supported exam formats.
 *
 * When admin picks a format (TOEIC / IELTS / custom) at exam creation time,
 * the corresponding template is materialized into `exam_sections` so the
 * editor has a structured starting point. Templates only seed *empty*
 * sections — questions are authored by the admin afterwards.
 *
 * Modify these to change the seeded structure; existing exams are NOT
 * retroactively updated.
 */
import type { ExamFormat } from "./entities/exam.entity";
import type { ExamSectionKind } from "./entities/exam-section.entity";

export interface SectionTemplate {
  kind: ExamSectionKind;
  code: string | null;
  title: string;
  instructions: string | null;
}

export const EXAM_TEMPLATES: Record<ExamFormat, SectionTemplate[]> = {
  vocab: [],
  custom: [
    {
      kind: "reading",
      code: null,
      title: "Phần 1",
      instructions:
        "Mô tả ngắn cho phần này. Bạn có thể đổi loại phần (Listening / Reading / ...) và thêm câu hỏi.",
    },
  ],
  toeic: [
    {
      kind: "listening",
      code: "Part 1",
      title: "Photographs",
      instructions:
        "Nghe bốn câu mô tả ảnh và chọn câu mô tả đúng nhất nội dung bức ảnh.",
    },
    {
      kind: "listening",
      code: "Part 2",
      title: "Question-Response",
      instructions:
        "Nghe câu hỏi hoặc câu nói và ba câu trả lời, chọn câu trả lời phù hợp nhất.",
    },
    {
      kind: "listening",
      code: "Part 3",
      title: "Conversations",
      instructions:
        "Nghe đoạn hội thoại và trả lời các câu hỏi liên quan. Mỗi đoạn có 3 câu hỏi.",
    },
    {
      kind: "listening",
      code: "Part 4",
      title: "Short Talks",
      instructions:
        "Nghe bài nói ngắn (thông báo, quảng cáo, ...) và trả lời 3 câu hỏi.",
    },
    {
      kind: "grammar",
      code: "Part 5",
      title: "Incomplete Sentences",
      instructions: "Chọn từ hoặc cụm từ thích hợp nhất để hoàn thành câu.",
    },
    {
      kind: "reading",
      code: "Part 6",
      title: "Text Completion",
      instructions:
        "Đọc đoạn văn ngắn và chọn từ / cụm từ / câu thích hợp điền vào chỗ trống.",
    },
    {
      kind: "reading",
      code: "Part 7",
      title: "Reading Comprehension",
      instructions:
        "Đọc đoạn văn (đơn / đôi / ba) và trả lời các câu hỏi liên quan.",
    },
  ],
  ielts: [
    {
      kind: "listening",
      code: "Section 1",
      title: "Listening 1 — Social context",
      instructions:
        "Hội thoại giữa hai người trong bối cảnh xã hội hằng ngày. Trả lời 10 câu hỏi.",
    },
    {
      kind: "listening",
      code: "Section 2",
      title: "Listening 2 — Monologue (xã hội)",
      instructions: "Bài độc thoại trong bối cảnh xã hội. Trả lời 10 câu hỏi.",
    },
    {
      kind: "listening",
      code: "Section 3",
      title: "Listening 3 — Discussion (học thuật)",
      instructions:
        "Hội thoại giữa nhiều người trong bối cảnh học thuật. Trả lời 10 câu hỏi.",
    },
    {
      kind: "listening",
      code: "Section 4",
      title: "Listening 4 — Lecture",
      instructions: "Bài giảng học thuật. Trả lời 10 câu hỏi.",
    },
    {
      kind: "reading",
      code: "Passage 1",
      title: "Reading Passage 1",
      instructions:
        "Đọc đoạn văn 1 và trả lời các câu hỏi (T/F/NG, MCQ, matching, ...).",
    },
    {
      kind: "reading",
      code: "Passage 2",
      title: "Reading Passage 2",
      instructions: "Đọc đoạn văn 2 và trả lời các câu hỏi.",
    },
    {
      kind: "reading",
      code: "Passage 3",
      title: "Reading Passage 3",
      instructions: "Đọc đoạn văn 3 và trả lời các câu hỏi.",
    },
    {
      kind: "writing",
      code: "Task 1",
      title: "Writing Task 1",
      instructions:
        "Mô tả biểu đồ / bảng / quá trình bằng ít nhất 150 từ trong khoảng 20 phút.",
    },
    {
      kind: "writing",
      code: "Task 2",
      title: "Writing Task 2",
      instructions:
        "Viết bài luận về chủ đề được cho, ít nhất 250 từ trong khoảng 40 phút.",
    },
    {
      kind: "speaking",
      code: "Part 1",
      title: "Speaking Part 1 — Introduction",
      instructions:
        "Trả lời các câu hỏi giới thiệu bản thân, sở thích, công việc, ... (4-5 phút).",
    },
    {
      kind: "speaking",
      code: "Part 2",
      title: "Speaking Part 2 — Long turn",
      instructions:
        "Nói về chủ đề được cho trong 1-2 phút, sau 1 phút chuẩn bị.",
    },
    {
      kind: "speaking",
      code: "Part 3",
      title: "Speaking Part 3 — Discussion",
      instructions: "Thảo luận sâu hơn về chủ đề ở Part 2 (4-5 phút).",
    },
  ],
};
