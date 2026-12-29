import type ExcelJS from "exceljs";

const headers = [
  "Danh mục",
  "Câu hỏi",
  "A",
  "B",
  "C",
  "D",
  "E",
  "Đáp án",
  "Giải thích",
  "Loại",
];
const widths = [28, 46, 22, 22, 22, 22, 22, 14, 44, 14];
const hints = [
  "Chọn danh mục có sẵn trong danh sách.",
  "Mỗi dòng nhập một câu hỏi.",
  ...["A", "B", "C", "D", "E"].map(
    (k) => "Lựa chọn " + k + ". Nhập từ A, B trở đi, bỏ trống các ô cuối nếu không dùng.",
  ),
  "Nhập nhãn đáp án đúng. Có thể gõ thêm F, G… nếu đã chèn cột.",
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
export async function questionTemplate(categories: string[], direct = false) {
  const { default: ExcelJS } = await import("exceljs");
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
    cell.note =
      direct && col === 1
        ? "Có thể để trống"
        : direct && col === 10
          ? "Chọn Thi"
          : hints[col - 1];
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
    ["H", '"A,B,C,D,E"'],
    ["J", direct ? '"Thi"' : '"Ôn,Thi"'],
  ]);
  if (categories.length) choices.set("A", "DanhMuc");
  for (const [col, source] of choices) {
    const rule: ExcelJS.DataValidation = {
      type: "list",
      allowBlank: true,
      formulae: [source],
      showErrorMessage: col !== "H",
      errorStyle: "stop",
      errorTitle: "Giá trị không hợp lệ",
      error: "Hãy chọn một mục trong danh sách.",
    };
    for (let row = 2; row <= 201; row++)
      sheet.getCell(col + row).dataValidation = rule;
  }
  help.mergeCells("A1:J1");
  help.getCell("A1").value = "E-Politics Cloud   •   Hướng dẫn nhập câu hỏi";
  heading(help.getRow(1));
  const instructions = [
    "1. Nhập vào trang Câu hỏi từ dòng 2. Điền liên tiếp ít nhất A và B, để trống các lựa chọn cuối không dùng. Tối đa 200 câu, 500 KB.",
    direct
      ? "2. Cột danh mục có thể để trống. Nhập trực tiếp vào đề sẽ không tạo câu hỏi trong ngân hàng."
      : categories.length
        ? "2. Chọn danh mục ở cột A. Nếu vừa tạo thêm danh mục trên web, tải lại tệp mẫu để cập nhật danh sách."
        : "2. Chưa có danh mục. Hãy tạo danh mục trên web rồi tải lại mẫu.",
    "3. Cần thêm lựa chọn thì chèn cột trước Đáp án, đặt tên F, G… Z, AA, AB… Nhập nhãn đúng vào Đáp án. Giải thích có thể để trống.",
    direct
      ? "4. Cột Loại chọn Thi. Chỉ nhập văn bản."
      : "4. Cột Loại chọn Ôn cho ôn luyện hoặc Thi cho kiểm tra. Nhập văn bản, không dùng công thức.",
    "5. Lưu dạng .xlsx, chọn Tải lên Excel trên web, kiểm tra bản xem trước và xác nhận nhập.",
    "Ví dụ minh họa dưới đây không được nhập tự động.",
  ];
  instructions.forEach((text, i) => {
    const row = help.getRow(i + 2);
    help.mergeCells(i + 2, 1, i + 2, headers.length);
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
      "",
      "B",
      "Ngày Quốc khánh Việt Nam là ngày 2 tháng 9.",
      direct ? "Thi" : "Ôn",
    ],
    [
      sample,
      "Thủ đô của Việt Nam là thành phố nào?",
      "Hà Nội",
      "Đà Nẵng",
      "Huế",
      "Cần Thơ",
      "Đà Lạt",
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
