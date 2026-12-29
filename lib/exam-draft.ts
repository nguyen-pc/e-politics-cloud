import { z } from "zod";
import { choiceIndex, normalize } from "./choices";
export { normalize } from "./choices";
const str = z.string().max(2000);
export const cardSchema = z.object({
  id: z.uuid(),
  source: z.enum(["bank", "manual", "excel"]),
  bankId: z.uuid().optional(),
  content: str,
  answers: z.array(str).min(2),
  key: z.string().regex(/^[A-Z]*$/),
  explanation: str,
});
export type Card = z.infer<typeof cardSchema>;
export const draftSchema = z.object({
  title: str,
  description: str,
  cards: z.array(cardSchema).max(2000),
  mode: z.enum(["fixed", "random"]),
  count: z.number(),
  minutes: z.number(),
  pass: z.number(),
  start: z.string().max(40),
  end: z.string().max(40),
  release: z.boolean(),
  showAnswers: z.boolean(),
  shuffle: z.boolean(),
  mixOptions: z.boolean(),
  paperCodes: z.boolean().default(true),
  monitor: z.boolean(),
  limit: z.number(),
  autoSubmit: z.boolean(),
});
export type Draft = z.infer<typeof draftSchema>;
export function blankCard(): Card {
  return {
    id: crypto.randomUUID(),
    source: "manual",
    content: "",
    answers: ["", "", "", ""],
    key: "",
    explanation: "",
  };
}
export const searchText = (s: string) =>
  normalize(s).normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
export function cardError(c: Card) {
  if (!c.content.trim()) return "Chưa nhập nội dung";
  if (c.answers.length < 2) return "Cần ít nhất 2 lựa chọn";
  if (c.answers.some((a) => !a.trim()))
    return "Nhập hoặc xóa lựa chọn đang trống";
  if (new Set(c.answers.map(normalize)).size !== c.answers.length)
    return "Có lựa chọn trùng nhau";
  if (!c.key || choiceIndex(c.key) >= c.answers.length)
    return "Chưa chọn đáp án đúng";
  return "";
}
export function issues(d: Draft, now: number) {
  const errors: string[] = [];
  if (!d.title.trim()) errors.push("Nhập tên bài kiểm tra.");
  const count = d.mode === "fixed" ? d.cards.length : d.count;
  if (
    !Number.isInteger(count) ||
    count < 1 ||
    count > 200 ||
    count > d.cards.length
  )
    errors.push("Cần từ 1 đến 200 câu mỗi lượt, không vượt số câu đã soạn.");
  if (!Number.isInteger(d.minutes) || d.minutes < 1 || d.minutes > 1440)
    errors.push("Thời gian làm bài từ 1 đến 1.440 phút.");
  if (d.pass < 0 || d.pass > 10) errors.push("Điểm đạt từ 0 đến 10.");
  if (d.monitor && (!Number.isInteger(d.limit) || d.limit < 0 || d.limit > 9))
    errors.push("Số lần được phép rời trang từ 0 đến 9.");
  if (!(Date.parse(d.end) > Math.max(now, Date.parse(d.start))))
    errors.push("Giờ đóng phải sau giờ mở và sau hiện tại.");
  const seen = new Map<string, number>();
  d.cards.forEach((c, i) => {
    const key = normalize(c.content);
    const error =
      cardError(c) ||
      (seen.has(key) ? "Trùng nội dung với câu " + seen.get(key) : "");
    if (error) errors.push("Câu " + (i + 1) + " · " + error);
    seen.set(key, i + 1);
  });
  return errors;
}
