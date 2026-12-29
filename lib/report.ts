export type ReportRow = {
  id: string;
  exam_id: string;
  join_code?: string;
  title: string;
  display_name: string;
  student_code?: string;
  paper_number?: number | null;
  exit_limit?: number | null;
  auto_submit?: boolean;
  exit_count: number;
  started_at: string | Date;
  submitted_at: string | Date | null;
  score: number | null;
  correct_count: number | null;
  question_count: number;
  passing_score: number;
  status: string;
};
export const emptyFilters = {
  exam: "",
  examId: "",
  student: "",
  from: "",
  to: "",
  min: "",
  max: "",
  outcome: "",
};
export type ReportFilters = typeof emptyFilters;
export const outcomes = ["Đạt", "Chưa đạt", "Đang làm", "Chờ điểm"] as const;

const formatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export function reportDay(value: string | Date) {
  return formatter.format(new Date(value));
}
export function dateLabel(day: string) {
  return day.split("-").reverse().join("/");
}
export function resultLabel(row: ReportRow) {
  if (row.status === "in_progress") return "Đang làm";
  if (row.score === null) return "Chờ điểm";
  return row.score >= row.passing_score ? "Đạt" : "Chưa đạt";
}
export function normalize(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d");
}
const numberFrom = (s: string) => Number(s.replace(",", "."));
export function filterError(f: ReportFilters) {
  if (f.from && f.to && f.from > f.to)
    return "Ngày bắt đầu phải trước hoặc trùng ngày kết thúc.";
  for (const bound of [f.min, f.max]) {
    if (
      bound &&
      (!/^\d{1,2}([.,]\d{1,2})?$/.test(bound) || numberFrom(bound) > 10)
    )
      return "Nhập điểm từ 0 đến 10, tối đa hai chữ số thập phân.";
  }
  if (f.min && f.max && numberFrom(f.min) > numberFrom(f.max))
    return "Điểm tối thiểu không được lớn hơn điểm tối đa.";
  return "";
}
export function filterRows<T extends ReportRow>(rows: T[], f: ReportFilters) {
  const exam = normalize(f.exam),
    student = normalize(f.student);
  return rows.filter((row) => {
    if (f.examId && row.exam_id !== f.examId) return false;
    if (
      exam &&
      !normalize(row.title + " " + (row.join_code ?? "")).includes(exam)
    )
      return false;
    if (
      student &&
      !normalize(row.display_name + " " + (row.student_code ?? "")).includes(
        student,
      )
    )
      return false;
    if (f.outcome && resultLabel(row) !== f.outcome) return false;
    if (f.from || f.to) {
      const day = reportDay(row.started_at);
      if ((f.from && day < f.from) || (f.to && day > f.to)) return false;
    }
    if (f.min && (row.score === null || row.score < numberFrom(f.min)))
      return false;
    if (f.max && (row.score === null || row.score > numberFrom(f.max)))
      return false;
    return true;
  });
}

export function exitWarning(row: {
  exit_count: number;
  exit_limit?: number | null;
  auto_submit?: boolean;
}) {
  const limit = row.exit_limit === undefined ? 2 : row.exit_limit;
  if (limit === null || row.exit_count <= limit) return "";
  return row.auto_submit === false
    ? "Vượt giới hạn rời trang · Cần xem xét"
    : "Tự nộp sau " + row.exit_count + " lần rời trang · Cần xem xét";
}
