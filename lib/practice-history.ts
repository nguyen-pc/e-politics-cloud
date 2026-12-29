import { z } from "zod";
import type { Query } from "./db";
import { fail } from "./manage";

export async function savePractice(
  q: Query,
  uid: string,
  input: unknown,
  lastId: string,
  lastChoice: string,
) {
  const { id, answers } = z
    .object({
      id: z.uuid(),
      answers: z
        .array(
          z.object({
            id: z.uuid().toLowerCase(),
            choice: z.string().regex(/^[A-Z]+$/),
          }),
        )
        .min(1)
        .max(200),
    })
    .parse(input);
  if (
    new Set(answers.map((a) => a.id)).size !== answers.length ||
    !answers.some((a) => a.id === lastId && a.choice === lastChoice)
  )
    fail();
  const rows = await q(
    `select q.id,c.name category_name,q.content,q.options,q.correct_option_id,q.explanation,
 a.item->>'choice' selected_option_id
 from jsonb_array_elements($1::text::jsonb) with ordinality as a(item,pos)
 join quiz.questions q on q.id=(a.item->>'id')::uuid
 join quiz.categories c on c.id=q.category_id
 where q.practice_eligible and exists (
   select 1 from jsonb_array_elements(q.options) opt
   where opt->>'id'=a.item->>'choice'
 ) order by a.pos`,
    [JSON.stringify(answers)],
  );
  if (rows.length !== answers.length) fail();
  const topics = [...new Set(rows.map((r) => r.category_name))];
  const correct = rows.filter(
    (r) => r.selected_option_id === r.correct_option_id,
  ).length;
  const params = [
    uid,
    id,
    JSON.stringify(topics),
    rows.length,
    correct,
    JSON.stringify(rows),
  ];
  const saved = await q(
    `insert into quiz.practice_history(user_id,id,topics,total,correct,questions)
 values($1,$2,array(select jsonb_array_elements_text($3::text::jsonb)),$4,$5,$6::text::jsonb)
 on conflict(user_id,id) do nothing returning id`,
    params,
  );
  if (!saved.length) {
    const [same] = await q(
      "select id from quiz.practice_history where user_id=$1 and id=$2 and questions=$3::text::jsonb",
      [uid, id, JSON.stringify(rows)],
    );
    if (!same) fail("Lượt ôn luyện đã được lưu với đáp án khác.", 409);
  }
}

export async function practiceHistory(
  q: Query,
  uid: string,
  search: URLSearchParams,
) {
  const id = search.get("id");
  if (id) {
    const [row] = await q(
      "select * from quiz.practice_history where user_id=$1 and id=$2",
      [uid, z.uuid().parse(id)],
    );
    return row || fail("Không tìm thấy lượt ôn luyện.", 404);
  }
  const page = z.coerce
    .number()
    .int()
    .min(1)
    .max(1000000)
    .parse(search.get("page") ?? 1);
  const rows = await q(
    "select id,completed_at,topics,total,correct from quiz.practice_history where user_id=$1 order by completed_at desc,id limit 11 offset $2",
    [uid, (page - 1) * 10],
  );
  return { items: rows.slice(0, 10), more: rows.length > 10 };
}
