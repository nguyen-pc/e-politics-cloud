import { hashPassword } from "./password.mjs";
import { z } from "zod";
import { demo, provisioning, type Query } from "./db";
import { randomBytes } from "node:crypto";
import { readUpload, fail } from "./excel";
export { fail } from "./excel";
const text = z.string().trim().min(1).max(2000),
  uuid = z.uuid();
const question = z.object({
  category_id: uuid,
  content: text,
  answers: z
    .array(text)
    .length(4)
    .refine((a) => new Set(a).size === 4),
  key: z.enum(["A", "B", "C", "D"]),
  explanation: z.string().max(2000),
  practice: z.boolean(),
});
async function insert(q: Query, b: z.infer<typeof question>) {
  await q(
    "insert into quiz.questions(category_id,content,options,correct_option_id,explanation,practice_eligible) values($1,$2,$3,$4,$5,$6)",
    [
      b.category_id,
      b.content,
      JSON.stringify(b.answers.map((text, i) => ({ id: "ABCD"[i], text }))),
      b.key,
      b.explanation,
      b.practice,
    ],
  );
}
export async function manage(
  q: Query,
  op: string,
  b: Record<string, unknown>,
  uid: string,
) {
  const id = b.id ? uuid.parse(b.id) : null;
  if (op === "category") {
    const p = [text.parse(b.name), z.string().max(500).parse(b.description)];
    await q(
      id
        ? "update quiz.categories set name=$1,description=$2,updated_at=now() where id=$3"
        : "insert into quiz.categories(name,description) values($1,$2)",
      id ? [...p, id] : p,
    );
  } else if (op === "deleteCategory")
    await q("delete from quiz.categories where id=$1", [id]);
  else if (op === "archive" || op === "question") {
    if (id)
      await q("update quiz.questions set archived_at=now() where id=$1", [id]);
    if (op === "question") await insert(q, question.parse(b));
  } else if (op === "questions/import") {
    const sheet = await readUpload(b.data);
    if (
      !sheet ||
      sheet.rowCount < 2 ||
      sheet.rowCount > 201 ||
      sheet.columnCount > 9
    )
      fail("Cần 1–200 dòng và 9 cột.");
    const cats = await q("select id,name from quiz.categories"),
      rows = [];
    for (let i = 2; i <= sheet.rowCount; i++) {
      const row = sheet.getRow(i);
      let formula = false;
      const values = Array.from({ length: 9 }, (_, k) => {
        const cell = row.getCell(k + 1);
        if (cell.formula) formula = true;
        return cell.text.trim();
      });
      if (!formula && values.every((v) => !v)) continue;
      const [name, content, a, c, d, e, key, exp, mode] = values;
      const category_id = cats.find((x) => x.name === name)?.id;
      const item = question.safeParse({
        category_id,
        content,
        answers: [a, c, d, e],
        key,
        explanation: exp,
        practice: mode === "Ôn",
      });
      const error = formula
        ? "Chỉ nhập văn bản, không dùng công thức"
        : !category_id
          ? "Không tìm thấy danh mục"
          : !item.success
            ? "Kiểm tra câu hỏi, 4 lựa chọn khác nhau và đáp án A–D"
            : !["Ôn", "Thi"].includes(mode)
              ? "Loại phải là Ôn hoặc Thi"
              : "";
      rows.push({ line: i, content, error });
      if (b.confirm === true) {
        if (error || !item.success) fail("Dòng " + i + " không hợp lệ");
        await insert(q, item.data);
      }
    }
    if (!rows.length)
      fail("Chưa có câu hỏi. Hãy nhập vào trang Câu hỏi từ dòng 2.");
    return { rows };
  } else if (op === "exam") {
    const v = z
      .object({
        title: text,
        mode: z.enum(["fixed", "random"]),
        count: z.int().min(1).max(200),
        minutes: z.int().positive().max(1440),
        pass: z.number().min(0).max(10),
        start: z.iso.datetime(),
        end: z.iso.datetime(),
        release: z.boolean(),
        pool: z.array(uuid).max(2000),
      })
      .parse(b);
    if (v.start >= v.end) fail("Thời gian đóng phải sau thời gian mở.");
    if (
      id &&
      !(
        await q(
          "delete from quiz.exams where id=$1 and status='draft' returning id",
          [id],
        )
      ).length
    )
      fail();
    const [e] = await q(
      "insert into quiz.exams(title,mode,question_count,duration_minutes,passing_score,start_at,end_at,release_results,join_code) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id",
      [
        v.title,
        v.mode,
        v.count,
        v.minutes,
        v.pass,
        v.start,
        v.end,
        v.release,
        randomBytes(4).toString("hex").toUpperCase(),
      ],
    );
    await q(
      "insert into quiz.exam_questions select $1,id from quiz.questions where id in (select value::uuid from jsonb_array_elements_text($2)) and not practice_eligible and archived_at is null",
      [e.id, JSON.stringify(v.pool)],
    );
  } else if (op === "publish") {
    if (
      !(
        await q(
          `update quiz.exams e set status='published' where id=$1 and status='draft' and end_at>now() and (select count(*) from quiz.exam_questions x join quiz.questions q on q.id=x.question_id where x.exam_id=e.id and q.archived_at is null)>=question_count and (mode='random' or question_count=(select count(*) from quiz.exam_questions where exam_id=e.id)) and not exists(select from quiz.exam_questions x join quiz.questions q on q.id=x.question_id where x.exam_id=e.id and q.archived_at is not null) returning id`,
          [id],
        )
      ).length
    )
      fail(
        "Kiểm tra hạn thi và số câu. Đề cố định cần chọn đúng số lượng, đề ngẫu nhiên cần chọn ít nhất số lượng yêu cầu.",
      );
  } else if (op === "deleteExam")
    await q("delete from quiz.exams where id=$1 and status='draft'", [id]);
  else if (op === "toggle") {
    if (id === uid) fail();
    await q(
      "update quiz.profiles set status=case when status='active' then 'disabled' else 'active' end where id=$1",
      [id],
    );
    await q("delete from quiz.sessions where user_id=$1", [id]);
  } else if (op === "user") {
    const password = z.string().min(12).max(72).parse(b.password);
    if (id) {
      if (!(await q("select id from quiz.profiles where id=$1", [id])).length)
        fail();
      if (demo)
        await q("update auth.users set password_hash=$1 where id=$2", [
          await hashPassword(password),
          id,
        ]);
      else if ((await provisioning().updateUserById(id, { password })).error)
        fail("Không đặt được mật khẩu.");
      await q("delete from quiz.sessions where user_id=$1", [id]);
    } else fail();
  } else fail("Không tìm thấy", 404);
  return { ok: true };
}
