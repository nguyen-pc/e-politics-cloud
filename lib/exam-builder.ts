import { z } from "zod";
import { randomBytes } from "node:crypto";
import { draftSchema, issues, type Draft } from "./exam-draft";
import { fail } from "./excel";
import type { Query } from "./db";

export async function openDraft(q: Query, id: unknown) {
  const [e] = await q("select editor,revision from quiz.exams where id=$1", [
    z.uuid().parse(id),
  ]);
  if (!e) fail("Không tìm thấy đề.", 404);
  if (e.editor) return { ...e, editor: draftSchema.parse(e.editor) };
  const cards = await q(
    `select q.id,q.id as "bankId",'bank' as source,q.content,
 array(select value->>'text' from jsonb_array_elements(q.options)) answers,
 q.correct_option_id as key,coalesce(q.explanation,'') explanation
 from quiz.exam_questions x join quiz.questions q on q.id=x.question_id
 where x.exam_id=$1 order by q.created_at,q.id`,
    [String(id)],
  );
  return { ...e, cards };
}

export async function saveDraft(q: Query, b: Record<string, unknown>) {
  const id = z.uuid().parse(b.id),
    rev = z.int().min(-1).parse(b.revision);
  const d = draftSchema.parse(b.editor);
  if (new Set(d.cards.map((c) => c.id)).size !== d.cards.length)
    fail("Mã câu bị trùng.");
  const publishing = b.publish === true;
  if (publishing) validate(d);
  const start = Number.isFinite(Date.parse(d.start))
    ? new Date(d.start)
    : new Date();
  const end =
    Date.parse(d.end) > start.getTime()
      ? new Date(d.end)
      : new Date(start.getTime() + 86400000);
  const values = [
    id,
    d.title.trim() || "Đề chưa đặt tên",
    d.description,
    d.mode,
    Math.min(
      200,
      Math.max(1, Math.round(d.mode === "fixed" ? d.cards.length : d.count)),
    ),
    Math.max(1, Math.min(1440, Math.round(d.minutes))),
    Math.max(0, Math.min(10, d.pass)),
    start.toISOString(),
    end.toISOString(),
    d.release,
    d.showAnswers,
    d.monitor ? Math.max(0, Math.min(9, Math.round(d.limit))) : null,
    d.autoSubmit,
    JSON.stringify(d),
    publishing ? "published" : "draft",
  ];
  const [saved] =
    rev === -1
      ? await q(
          `insert into quiz.exams
 (id,title,description,mode,question_count,duration_minutes,passing_score,start_at,end_at,release_results,show_answers,exit_limit,auto_submit,editor,status,revision,join_code)
 values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14::text::jsonb,$15,1,$16)
 on conflict(id) do nothing returning revision`,
          [...values, randomBytes(4).toString("hex").toUpperCase()],
        )
      : await q(
          `update quiz.exams set title=$2,description=$3,mode=$4,question_count=$5,duration_minutes=$6,passing_score=$7,start_at=$8,end_at=$9,
 release_results=$10,show_answers=$11,exit_limit=$12,auto_submit=$13,editor=$14::text::jsonb,status=$15,revision=revision+1
 where id=$1 and status='draft' and revision=$16 returning revision`,
          [...values, rev],
        );
  if (!saved)
    fail("Đề đã được thay đổi ở nơi khác. Mở lại đề để xem bản mới.", 409);
  if (rev === 0)
    await q("delete from quiz.exam_questions where exam_id=$1", [id]);
  return { revision: saved.revision };
}
export function validate(d: Draft) {
  const errors = issues(d, Date.now());
  if (errors.length) fail(errors[0]);
}
