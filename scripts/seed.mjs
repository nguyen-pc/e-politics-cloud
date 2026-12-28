import { createClient } from "@supabase/supabase-js";
import postgres from "postgres";
import { fixtures } from "../lib/demo.mjs";
const env = process.env;
if (![env.ADMIN_PASSWORD, env.STUDENT_PASSWORD].every((p) => p?.length >= 12))
  throw Error("Cần hai mật khẩu dài ít nhất 12 ký tự");
const sql = postgres(env.DATABASE_URL, { ssl: "require", prepare: false });
const api = createClient(
  env.NEXT_PUBLIC_SUPABASE_URL,
  env.SUPABASE_SERVICE_ROLE_KEY,
).auth.admin;
const created = [];
try {
  await sql.begin(async (tx) => {
    if (
      (
        await tx.unsafe(
          "select id from quiz.profiles union all select id from quiz.categories limit 1",
        )
      ).length
    )
      throw Error("Chỉ dùng trên cơ sở dữ liệu mới");
    for (const role of ["admin", "student"]) {
      const { data, error } = await api.createUser({
        email: role + "@example.com",
        password: env[role.toUpperCase() + "_PASSWORD"],
        email_confirm: true,
      });
      if (error) throw error;
      created.push(data.user.id);
      await tx.unsafe(
        "insert into quiz.profiles(id,display_name,role) values($1,$2,$3)",
        [
          data.user.id,
          role === "admin" ? "Quản trị mẫu" : "Học viên mẫu",
          role,
        ],
      );
    }
    await fixtures((s, p) => tx.unsafe(s, p));
  });
} catch (e) {
  for (const id of created) await api.deleteUser(id);
  throw e;
} finally {
  await sql.end();
}
