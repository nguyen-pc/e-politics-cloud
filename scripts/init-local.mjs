import { randomBytes } from "node:crypto";
import { mkdir, writeFile, access } from "node:fs/promises";
import { localDB } from "../lib/demo.mjs";
await mkdir(".local", { recursive: true });
const target = ".local/accounts.txt";
if (
  await access(".local/postgres").then(
    () => true,
    () => false,
  )
) {
  throw Error(
    "Đã có dữ liệu trên máy. Không khởi tạo lại hoặc ghi đè tài khoản.",
  );
}
const passwords = {
  admin: randomBytes(18).toString("base64url"),
  student: randomBytes(18).toString("base64url"),
};
await writeFile(
  target,
  Object.entries(passwords)
    .map(([role, pw]) => role + "@example.com    " + pw)
    .join("\n") + "\n",
  { flag: "wx", mode: 0o600 },
);
const db = await localDB(passwords);
await db.close();
console.log(
  "Đã tạo tài khoản cục bộ. Mở .local/accounts.txt để xem thông tin đăng nhập lần đầu.",
);
