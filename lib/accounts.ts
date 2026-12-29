import { randomBytes } from "node:crypto";
import { z } from "zod";
import { demo, provisioning, type Query } from "./db";
import { hashPassword } from "./password.mjs";
import { fail, readUpload } from "./excel";

type Role = "admin" | "student";
const labels = { student: "Học viên", admin: "Quản trị viên" };
const columns = {
  student: ["Họ và tên", "Mã CSM", "Email", "Mật khẩu ban đầu"],
  admin: ["Họ và tên", "Email quản trị", "Mật khẩu ban đầu"],
};
const passwordRule = z
  .string()
  .min(12)
  .max(72)
  .refine((p) => p.trim() === p && Buffer.byteLength(p) <= 72);
const codeRule = z.string().regex(/^[A-Z0-9][A-Z0-9_-]{3,31}$/);
const emailRule = z.email().max(254);
const nameRule = z.string().trim().min(1).max(150);
type Account = { name: string; code: string; email: string; password: string };

export async function accountTemplate(role: Role) {
  const { default: ExcelJS } = await import("exceljs");
  const book = new ExcelJS.Workbook();
  const admin = role === "admin";
  const sheet = book.addWorksheet(labels[role], {
    views: [{ state: "frozen", ySplit: 1 }],
  });
  const heading = sheet.addRow(columns[role]);
  heading.height = 32;
  heading.eachCell((cell, i) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: admin ? "FF374761" : "FF285039" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    const col = sheet.getColumn(i);
    col.width = cell.text === "Mã CSM" ? 22 : 36;
    col.numFmt = "@";
  });
  const help = book.addWorksheet("Hướng dẫn");
  help.getColumn(1).width = 108;
  const notes = [
    "Nhập tài khoản " + labels[role] + " · E-Politics Cloud",
    "Điền từ dòng 2 trên trang đầu, mỗi dòng một người. Không đổi tiêu đề, không dùng công thức.",
    admin
      ? "Email quản trị phải duy nhất. Tất cả tài khoản trong tệp này sẽ có quyền quản trị."
      : "Cần mã CSM hoặc email. Nếu chỉ có email, hệ thống tự cấp mã CSM.",
    admin
      ? "Chỉ nhập người được phép quản lý tài khoản, đề kiểm tra và báo cáo."
      : "Mã CSM dài 4–32 ký tự, bắt đầu bằng chữ hoặc số, có thể có dấu gạch ngang và gạch dưới.",
    "Dùng mật khẩu ban đầu riêng cho từng người, từ 12 ký tự đến 72 byte, không có khoảng trắng ở hai đầu.",
    "Giữ kín tệp chứa mật khẩu. Xóa tệp sau khi cấp tài khoản. Không nhập thông tin quân nhân thật vào bản thử.",
    "Tối đa 200 tài khoản, 500 KB. Kiểm tra bản xem trước trước khi xác nhận.",
  ];
  notes.forEach((t, i) => {
    const r = help.addRow([t]);
    r.height = 32;
    r.alignment = { vertical: "middle", wrapText: true, indent: 1 };
    if (!i) r.font = { bold: true, size: 14, color: { argb: "FF285039" } };
  });
  return new Response(new Uint8Array(await book.xlsx.writeBuffer()), {
    headers: {
      "Content-Disposition":
        'attachment; filename="mau-' +
        (admin ? "quan-tri-vien" : "hoc-vien") +
        '.xlsx"',
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Cache-Control": "private, no-store",
    },
  });
}

async function create(
  q: Query,
  role: Role,
  account: Account,
  created: string[],
) {
  const { name, code, password } = account;
  const email =
    account.email || "csm-" + randomBytes(12).toString("hex") + "@example.com";
  let id: string;
  if (demo) {
    const [user] = await q(
      "insert into auth.users(id,email,password_hash) values(gen_random_uuid(),$1,$2) returning id",
      [email, await hashPassword(password)],
    );
    id = user.id;
  } else {
    const { data, error } = await provisioning().createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error)
      fail("Không thể tạo tài khoản. Kiểm tra email và chính sách mật khẩu.");
    id = data.user.id;
    created.push(id);
  }
  await q(
    "insert into quiz.profiles(id,display_name,role,student_code) values($1,$2,$3,$4)",
    [id, name, role, code || null],
  );
}
export async function createAccount(
  q: Query,
  role: Role,
  b: Record<string, unknown>,
  created: string[],
) {
  if (role === "admin" && b.approveAdmin !== true)
    fail("Vui lòng xác nhận cấp quyền quản trị.");
  const code =
    role === "student" && b.student_code
      ? codeRule.parse(z.string().parse(b.student_code).trim().toUpperCase())
      : "";
  const email =
    role === "admin" || b.email ? emailRule.parse(b.email).toLowerCase() : "";
  if (
    code &&
    (await q("select id from quiz.profiles where student_code=$1", [code]))
      .length
  )
    fail("Mã chiến sĩ đã được sử dụng.");
  await create(
    q,
    role,
    {
      code,
      email,
      name: nameRule.parse(b.name),
      password: passwordRule.parse(b.password),
    },
    created,
  );
  return { ok: true };
}

export async function importAccounts(
  q: Query,
  role: Role,
  b: Record<string, unknown>,
  created: string[],
) {
  const { default: ExcelJS } = await import("exceljs");
  const sheet = await readUpload(b.data);
  const headers = columns[role];
  if (
    sheet.columnCount !== headers.length ||
    headers.some((h, i) => sheet.getCell(1, i + 1).text.trim() !== h)
  )
    fail("Sai mẫu. Hãy dùng tệp mẫu của tab " + labels[role] + ".");
  if (sheet.rowCount > 201) fail("Tối đa 200 tài khoản mỗi tệp.");
  const rows: { line: number; content: string; error: string }[] = [];
  const accounts: Account[] = [];
  const codes = new Map<string, number>(),
    emails = new Map<string, number>();
  for (let line = 2; line <= sheet.rowCount; line++) {
    const cells = headers.map((_, i) => sheet.getCell(line, i + 1));
    if (cells.every((cell) => !cell.formula && !cell.text.trim())) continue;
    const name = cells[0].text.trim();
    const code = role === "student" ? cells[1].text.trim().toUpperCase() : "";
    const email = cells[cells.length - 2].text.trim().toLowerCase();
    const password = cells[cells.length - 1].text;
    const errors: string[] = [];
    if (cells.some((c) => c.formula || c.type === ExcelJS.ValueType.Error))
      errors.push("Không dùng công thức hoặc ô lỗi");
    if (!nameRule.safeParse(name).success)
      errors.push("Họ tên cần 1–150 ký tự");
    if (role === "student" && !code && !email)
      errors.push("Cần mã CSM hoặc email");
    if (code && !codeRule.safeParse(code).success)
      errors.push("Mã CSM không hợp lệ");
    if ((role === "admin" || email) && !emailRule.safeParse(email).success)
      errors.push("Email không hợp lệ");
    if (!passwordRule.safeParse(password).success)
      errors.push(
        "Mật khẩu cần ít nhất 12 ký tự, tối đa 72 byte và không có khoảng trắng ở hai đầu",
      );
    if (code && codes.has(code))
      errors.push("Mã CSM trùng dòng " + codes.get(code));
    else if (code) codes.set(code, line);
    if (email && emails.has(email))
      errors.push("Email trùng dòng " + emails.get(email));
    else if (email) emails.set(email, line);
    accounts.push({ name, code, email, password });
    rows.push({
      line,
      content: [name, code, email].filter(Boolean).join(" · "),
      error: errors.join(". "),
    });
  }
  if (!rows.length) fail("Hãy điền tài khoản từ dòng 2.");
  const usedCodes = new Set(
    (
      await q(
        "select student_code from quiz.profiles where student_code in (select value from jsonb_array_elements_text($1::text::jsonb))",
        [JSON.stringify([...codes.keys()])],
      )
    ).map((x) => x.student_code),
  );
  const usedEmails = new Set(
    (
      await q(
        "select lower(email) email from auth.users where lower(email) in (select value from jsonb_array_elements_text($1::text::jsonb))",
        [JSON.stringify([...emails.keys()])],
      )
    ).map((x) => x.email),
  );
  accounts.forEach(({ code, email }, i) => {
    rows[i].error = [
      rows[i].error,
      usedCodes.has(code) && "Mã CSM đã tồn tại",
      usedEmails.has(email) && "Email đã tồn tại",
    ]
      .filter(Boolean)
      .join(". ");
  });
  if (b.confirm === true) {
    if (role === "admin" && b.approveAdmin !== true)
      fail("Vui lòng xác nhận cấp quyền quản trị.");
    const invalid = rows.find((r) => r.error);
    if (invalid) fail("Dòng " + invalid.line + " · " + invalid.error);
    // Reserve explicit codes before the database assigns missing ones.
    for (const account of accounts.sort(
      (a, b) => Number(!!b.code) - Number(!!a.code),
    ))
      await create(q, role, account, created);
  }
  return { rows };
}

// Auth creation occurs outside the PostgreSQL transaction.
export async function undoProvisioning(ids: string[]) {
  if (!ids.length) return true;
  const admin = provisioning();
  let ok = true;
  for (const id of ids) {
    try {
      if ((await admin.deleteUser(id)).error) ok = false;
    } catch {
      ok = false;
    }
  }
  return ok;
}
