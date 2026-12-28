import ExcelJS from "exceljs";

const headers = [
  "Danh mục",
  "Câu hỏi",
  "A",
  "B",
  "C",
  "D",
  "Đáp án",
  "Giải thích",
  "Loại",
];
const widths = [28, 46, 22, 22, 22, 22, 14, 44, 14];
const hints = [
  "Chọn danh mục có sẵn trong danh sách.",
  "Mỗi dòng nhập một câu hỏi.",
  ...["A", "B", "C", "D"].map(
    (k) => "Nhập nội dung lựa chọn " + k + ". Bốn lựa chọn phải khác nhau.",
  ),
  "Chọn một chữ cái A, B, C hoặc D.",
  "Có thể để trống.",
  "Chọn Ôn cho ôn luyện hoặc Thi cho kiểm tra.",
];
function heading(row: ExcelJS.Row) {
  row.height = 32;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF285039" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });
}
export async function questionTemplate(categories: string[]) {
  const book = new ExcelJS.Workbook();
  book.creator = "E-Politics Cloud";
  const sheet = book.addWorksheet("Câu hỏi", {
    views: [{ state: "frozen", xSplit: 1, ySplit: 1 }],
  });
  const help = book.addWorksheet("Hướng dẫn");
  const list = book.addWorksheet("Danh mục");
  for (const tab of [sheet, help]) {
    widths.forEach((width, i) => {
      tab.getColumn(i + 1).width = width;
    });
  }
  sheet.properties.defaultRowHeight = 30;
  const first = sheet.addRow(headers);
  heading(first);
  first.eachCell((cell, col) => {
    cell.note = hints[col - 1];
  });
  sheet.columns.forEach((column) => {
    column.numFmt = "@";
    column.alignment = { vertical: "middle", wrapText: true };
  });
  list.getColumn(1).width = 52;
  heading(list.addRow(["Danh mục có sẵn khi tải mẫu"]));
  categories.forEach((name) => list.addRow([name]));
  if (categories.length) {
    book.definedNames.add(
      "'Danh mục'!$A$2:$A$" + (categories.length + 1),
      "DanhMuc",
    );
  }
  const choices = new Map<string, string>([
    ["G", '"A,B,C,D"'],
    ["I", '"Ôn,Thi"'],
  ]);
  if (categories.length) choices.set("A", "DanhMuc");
  for (const [col, source] of choices) {
    const rule: ExcelJS.DataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [source],
      showErrorMessage: true,
      errorStyle: "stop",
      errorTitle: "Giá trị không hợp lệ",
      error: "Hãy chọn một mục trong danh sách.",
    };
    for (let row = 2; row <= 201; row++)
      sheet.getCell(col + row).dataValidation = rule;
  }
  help.mergeCells("A1:I1");
  help.getCell("A1").value = "E-Politics Cloud   •   Hướng dẫn nhập câu hỏi";
  heading(help.getRow(1));
  const instructions = [
    "1. Nhập vào trang Câu hỏi từ dòng 2. Giữ nguyên thứ tự 9 cột và hàng tiêu đề. Mỗi tệp tối đa 200 câu, 500 KB.",
    categories.length
      ? "2. Chọn danh mục ở cột A. Nếu vừa tạo thêm danh mục trên web, tải lại tệp mẫu để cập nhật danh sách."
      : "2. Chưa có danh mục. Hãy tạo danh mục trên web rồi tải lại mẫu.",
    "3. Nhập bốn lựa chọn khác nhau ở cột C–F. Cột G chọn A, B, C hoặc D. Cột H có thể để trống.",
    "4. Cột I chọn Ôn cho ôn luyện hoặc Thi cho kiểm tra. Nhập văn bản, không dùng công thức.",
    "5. Lưu dạng .xlsx, chọn Tải lên Excel trên web, kiểm tra bản xem trước và xác nhận nhập.",
    "Ví dụ minh họa dưới đây không được nhập tự động.",
  ];
  instructions.forEach((text, i) => {
    const row = help.getRow(i + 2);
    help.mergeCells(i + 2, 1, i + 2, 9);
    row.getCell(1).value = text;
    row.height = 25;
    row.getCell(1).alignment = { vertical: "middle", indent: 1 };
    row.getCell(1).font = { bold: i === 5, color: { argb: "FF285039" } };
  });
  heading(help.addRow(headers));
  const sample = categories[0] || "Tên danh mục";
  for (const values of [
    [
      sample,
      "Quốc khánh Việt Nam là ngày nào?",
      "30/4",
      "2/9",
      "1/5",
      "20/11",
      "B",
      "Ngày Quốc khánh Việt Nam là ngày 2 tháng 9.",
      "Ôn",
    ],
    [
      sample,
      "Thủ đô của Việt Nam là thành phố nào?",
      "Hà Nội",
      "Đà Nẵng",
      "Huế",
      "Cần Thơ",
      "A",
      "",
      "Thi",
    ],
  ]) {
    const row = help.addRow(values);
    row.height = 48;
    row.alignment = { vertical: "middle", wrapText: true };
  }
  return new Response(new Uint8Array(await book.xlsx.writeBuffer()), {
    headers: {
      "Content-Disposition": 'attachment; filename="mau-cau-hoi.xlsx"',
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Cache-Control": "private, no-store",
    },
  });
}
