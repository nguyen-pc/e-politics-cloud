import { openDraft, saveDraft, validate } from "./exam-builder";
import { draftSchema, normalize } from "./exam-draft";
import {
  choiceIndex,
  choiceLabel,
  duplicateChoices,
  duplicateMessage,
} from "./choices";
import { hashPassword } from "./password.mjs";
import { z } from "zod";
import { demo, provisioning, type Query } from "./db";
import { randomBytes } from "node:crypto";
import { readUpload, fail } from "./excel";
export { fail } from "./excel";
const text = z.string().trim().min(1).max(2000),
  uuid = z.uuid();
const questionBody = z
  .object({
    content: text,
    answers: z
      .array(text)
      .min(2)
      .superRefine((answers, ctx) => {
        for (const group of duplicateChoices(answers))
          ctx.addIssue({
            code: "custom",
            path: [group[1]],
            message: duplicateMessage(group),
          });
      }),
    key: z.string().regex(/^[A-Z]+$/),
    explanation: z.string().max(2000),
    practice: z.boolean(),
  })
  .refine((item) => choiceIndex(item.key) < item.answers.length);
const question = questionBody.safeExtend({ category_id: uuid });
async function insert(q: Query, b: z.infer<typeof question>) {
  const [row] = await q(
    "insert into quiz.questions(category_id,content,options,correct_option_id,explanation,practice_eligible) values($1,$2,$3::text::jsonb,$4,$5,$6) returning *",
    [
      b.category_id,
      b.content,
      JSON.stringify(
        b.answers.map((text, i) => ({ id: choiceLabel(i), text })),
      ),
      b.key,
      b.explanation,
      b.practice,
    ],
  );
  return row;
}
export async function manage(
  q: Query,
  op: string,
  b: Record<string, unknown>,
  uid: string,
) {
  const id = b.id ? uuid.parse(b.id) : null;
  if (op === "editor/open") return openDraft(q, id);
  if (op === "editor/save") return saveDraft(q, b);
  if (op === "editor/bank") {
    const name = b.name ? text.parse(b.name) : null;
    const [category] = name
      ? await q("insert into quiz.categories(name) values($1) returning *", [
          name,
        ])
      : await q("select * from quiz.categories where id=$1", [
          uuid.parse(b.category_id),
        ]);
    if (!category) fail("Chọn danh mục hợp lệ.");
    const input = question.parse({ ...b, category_id: category.id });
    if (
      (
        await q(
          "select id from quiz.questions where category_id=$1 and archived_at is null and lower(trim(content))=lower(trim($2))",
          [category.id, input.content],
        )
      ).length
    )
      fail("Danh mục đã có câu hỏi này.");
    return { category, question: await insert(q, input) };
  }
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
    if (op === "question") {
      const parsed = question.safeParse(b);
      if (!parsed.success) {
        const issue = parsed.error.issues[0];
        const [field, index] = issue.path;
        if (field === "category_id") fail("Hãy chọn một danh mục hợp lệ.");
        if (field === "content")
          fail("Nội dung câu hỏi cần từ 1 đến 2.000 ký tự.");
        if (field === "explanation")
          fail("Giải thích không được vượt quá 2.000 ký tự.");
        if (field === "answers") {
          if (issue.code === "custom") fail(issue.message);
          if (typeof index === "number")
            fail(
              "Lựa chọn " + choiceLabel(index) + " cần từ 1 đến 2.000 ký tự.",
            );
          fail("Cần ít nhất 2 lựa chọn.");
        }
        fail("Hãy đánh dấu một đáp án đúng trong các lựa chọn.");
      }
      await insert(q, parsed.data);
    }
  } else if (op === "questions/import" || op === "editor/import") {
    const direct = op === "editor/import";
    const sheet = await readUpload(b.data);
    if (!sheet || sheet.rowCount < 2 || sheet.rowCount > 201)
      fail("Cần 1–200 dòng câu hỏi.");
    const header = sheet.getRow(1);
    let options = 0;
    while (
      options + 3 <= sheet.columnCount &&
      header
        .getCell(options + 3)
        .text.trim()
        .toUpperCase() === choiceLabel(options)
    )
      options++;
    const columns = options + 5;
    if (
      options < 2 ||
      sheet.columnCount !== columns ||
      ["Đáp án", "Giải thích", "Loại"].some(
        (name, i) =>
          normalize(header.getCell(options + 3 + i).text) !== normalize(name),
      )
    )
      fail(
        "Giữ các cột lựa chọn liên tiếp A, B, C… trước cột Đáp án của mẫu Excel.",
      );
    const cats = await q("select id,name from quiz.categories"),
      rows = [];
    for (let i = 2; i <= sheet.rowCount; i++) {
      const row = sheet.getRow(i);
      let formula = false;
      const values = Array.from({ length: columns }, (_, k) => {
        const cell = row.getCell(k + 1);
        if (cell.formula) formula = true;
        return cell.text.trim();
      });
      if (!formula && values.every((v) => !v)) continue;
      const [name, content] = values;
      const [key, exp, mode] = values.slice(-3);
      const answers = values.slice(2, -3);
      while (answers.length && !answers[answers.length - 1]) answers.pop();
      const category_id = cats.find((x) => x.name === name)?.id;
      const item = questionBody.safeParse({
        content,
        answers,
        key: key.toUpperCase(),
        explanation: exp,
        practice: mode === "Ôn",
      });
      const error = formula
        ? "Chỉ nhập văn bản, không dùng công thức"
        : direct && mode !== "Thi"
          ? "Chỉ nhập dòng có loại Thi"
          : !direct && !category_id
            ? "Không tìm thấy danh mục"
            : !item.success
              ? "Nhập câu hỏi, ít nhất 2 lựa chọn khác nhau liền nhau từ A và chọn đáp án có nội dung."
              : !["Ôn", "Thi"].includes(mode)
                ? "Loại phải là Ôn hoặc Thi"
                : "";
      rows.push({
        line: i,
        content,
        error,
        ...(direct && item.success
          ? {
              answers: item.data.answers,
              key: item.data.key,
              explanation: item.data.explanation,
            }
          : {}),
      });
      if (!direct && b.confirm === true) {
        if (error || !item.success) fail("Dòng " + i + " không hợp lệ");
        await insert(q, { ...item.data, category_id: uuid.parse(category_id) });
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
      "insert into quiz.exam_questions select $1,id from quiz.questions where id in (select value::uuid from jsonb_array_elements_text($2::text::jsonb)) and not practice_eligible and archived_at is null",
      [e.id, JSON.stringify(v.pool)],
    );
  } else if (op === "publish") {
    const [draft] = await q(
      "select editor,revision from quiz.exams where id=$1 and status='draft' for update",
      [id],
    );
    if (draft?.editor) {
      if (b.revision !== draft.revision)
        fail("Bản nháp đã thay đổi. Hãy tải lại trang.", 409);
      validate(draftSchema.parse(draft.editor));
      await q("update quiz.exams set status='published' where id=$1", [id]);
      return { ok: true };
    }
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
