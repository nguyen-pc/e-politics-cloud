import { z } from "zod";
import {
  exitWarning,
  emptyFilters,
  filterRows,
  filterError,
  reportDay,
  resultLabel,
  outcomes,
  type ReportRow,
} from "./report";
import { fail } from "./manage";

const day = z.union([z.literal(""), z.iso.date()]);
const request = z
  .object({
    exam: z.string().max(2000),
    examId: z.union([z.literal(""), z.uuid()]),
    student: z.string().max(2000),
    from: day,
    to: day,
    min: z.string().max(5),
    max: z.string().max(5),
    outcome: z.union([z.literal(""), z.enum(outcomes)]),
    ids: z.array(z.uuid()).optional(),
  })
  .strict();
function safeText(value: string) {
  return value.replace(/^(?=\s*[=+@-])/, "'");
}
export async function exportResults(
  rows: ReportRow[],
  input: Record<string, unknown>,
) {
  const filters = request.parse({ ...emptyFilters, ...input });
  const error = filterError(filters);
  if (error) fail(error);
  const matched = filterRows(rows, filters);
  if (filters.ids) {
    const selected = new Set(filters.ids);
    if (
      matched.length !== selected.size ||
      matched.some((row) => !selected.has(row.id))
    ) {
      fail(
        "Kết quả đã thay đổi. Tải lại trang để kiểm tra trước khi xuất.",
        409,
      );
    }
  }
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Kết quả", {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  sheet.columns = [
    "Bài kiểm tra",
    "Học viên",
    "Ngày làm",
    "Điểm",
    "Kết quả",
    "Số câu đúng",
    "Tổng câu",
    "Ngày nộp",
    "Mã chiến sĩ",
    "Lần rời trang",
    "Cảnh báo",
    "Mã đề",
    "Mã tham gia",
  ].map((header, i) => ({
    header,
    width: [46, 31, 17, 13, 17, 17, 14, 24, 22, 18, 46, 14, 22][i],
  }));
  const header = sheet.getRow(1);
  header.height = 26;
  header.font = { bold: true, color: { argb: "FFFFFFFF" } };
  header.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF285039" },
  };
  header.alignment = { vertical: "middle" };
  sheet.autoFilter = "A1:M1";
  sheet.getColumn(3).numFmt = "dd/mm/yyyy";
  sheet.getColumn(4).numFmt = "0.00";
  sheet.getColumn(8).numFmt = "dd/mm/yyyy hh:mm";
  for (const row of matched) {
    // Excel stores local wall times without a timezone. Display submissions in Vietnam time.
    const submitted = row.submitted_at
      ? new Date(new Date(row.submitted_at).getTime() + 7 * 3600000)
      : null;
    sheet.addRow([
      safeText(row.title),
      safeText(row.display_name),
      new Date(reportDay(row.started_at) + "T00:00:00Z"),
      row.score,
      resultLabel(row),
      row.correct_count,
      row.question_count,
      submitted,
      row.student_code ?? "",
      row.exit_count,
      exitWarning(row),
      row.paper_number ? String(row.paper_number).padStart(3, "0") : "",
      safeText(row.join_code ?? ""),
    ]);
  }
  return new Response(new Uint8Array(await book.xlsx.writeBuffer()), {
    headers: {
      "Content-Disposition": "attachment; filename=ket-qua.xlsx",
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Cache-Control": "private, no-store",
    },
  });
}
