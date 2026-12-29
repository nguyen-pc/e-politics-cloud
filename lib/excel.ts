import { z } from "zod";
export function fail(message = "Dữ liệu không hợp lệ.", status = 400): never {
  throw Response.json({ error: message }, { status });
}
export async function readUpload(input: unknown) {
  const data = z.string().max(700000).parse(input);
  const bytes = Buffer.from(data, "base64");
  if (bytes.length > 500000) fail("Tệp Excel vượt quá 500 KB.");
  if (bytes.length < 4 || bytes.readUInt16LE(0) !== 0x4b50)
    fail("Cần tệp Excel .xlsx");
  let size = 0;
  for (let i = 0; i < bytes.length - 46; i++)
    if (bytes.readUInt32LE(i) === 0x02014b50)
      size += bytes.readUInt32LE(i + 24);
  if (!size || size > 5000000) fail("Tệp quá lớn hoặc không hợp lệ.");
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  try {
    await book.xlsx.load(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    );
  } catch {
    fail(
      "Không đọc được tệp. Hãy lưu lại ở định dạng .xlsx không đặt mật khẩu.",
    );
  }
  const sheet = book.worksheets[0];

  if (!sheet) fail("Tệp không có trang dữ liệu.");
  return sheet;
}
