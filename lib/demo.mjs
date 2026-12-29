import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
export const student = "11111111-1111-4111-8111-111111111111",
  admin = "22222222-2222-4222-8222-222222222222";
import { hashPassword } from "./password.mjs";
import { existsSync } from "node:fs";
export async function localDB(passwords, volatile = false) {
  const path = ".local/postgres";
  if (!passwords && !existsSync(path))
    throw Error("Run npm run init:local first");
  const db = await demoDB(volatile ? undefined : path);
  if (passwords) {
    await db.transaction(async (tx) => {
      for (const [role, id] of [
        ["admin", admin],
        ["student", student],
      ]) {
        await tx.query(
          "update auth.users set email=$1,password_hash=$2 where id=$3 and password_hash is null",
          [role + "@example.com", await hashPassword(passwords[role]), id],
        );
      }
    });
  }
  return db;
}
export async function ensureExamBuilder(db) {
  const result = await db.query(
    "select to_regprocedure('quiz.begin_legacy_exam(uuid,uuid)') as ready",
  );
  if (!result.rows[0].ready)
    await db.exec(
      await readFile("supabase/migrations/005_exam_builder.sql", "utf8"),
    );
  const choices = await db.query(
    "select to_regprocedure('quiz.choice_label(integer)') as ready",
  );
  if (!choices.rows[0].ready)
    await db.exec(
      await readFile("supabase/migrations/006_flexible_choices.sql", "utf8"),
    );
}
export async function demoDB(path) {
  const db = new PGlite(path);
  async function upgrade() {
    const r = await db.query(
      "select to_regclass('quiz.student_numbers') as ready",
    );
    if (!r.rows[0].ready)
      await db.exec(
        await readFile("supabase/migrations/003_student_exam.sql", "utf8"),
      );
    if (
      !(await db.query("select to_regclass('quiz.practice_history') as ready"))
        .rows[0].ready
    )
      await db.exec(
        await readFile("supabase/migrations/004_practice_history.sql", "utf8"),
      );
    await ensureExamBuilder(db);
    return db;
  }
  if (
    (await db.query("select to_regclass('quiz.sessions') as ready")).rows[0]
      .ready
  )
    return upgrade();
  await db.exec(
    "create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text unique,password_hash text);",
  );
  await db.exec(await readFile("supabase/migrations/001.sql", "utf8"));
  await db.exec(`insert into auth.users(id) values ('${student}'),('${admin}');
insert into quiz.profiles(id,display_name,role) values ('${student}','Nguyễn Minh Anh','student'),('${admin}','Trần Đức Minh','admin');`);
  await fixtures(async (s, p) => (await db.query(s, p)).rows, student);
  await db.exec(await readFile("supabase/migrations/002_sessions.sql", "utf8"));
  return upgrade();
}
export async function fixtures(run, uid) {
  const sets = [
    [
      "Lịch sử Việt Nam",
      "Những dấu mốc và nhân vật lịch sử",
      [
        "Quốc khánh Việt Nam là ngày nào?",
        "2 tháng 9",
        "1 tháng 5",
        "30 tháng 4",
        "20 tháng 11",
        "Ngày 2/9/1945, Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập.",
      ],
      [
        "Ai dời đô về Thăng Long năm 1010?",
        "Lý Công Uẩn",
        "Đinh Bộ Lĩnh",
        "Ngô Quyền",
        "Lê Lợi",
        "Lý Công Uẩn ban Chiếu dời đô năm 1010.",
      ],
      [
        "Chiến thắng Điện Biên Phủ diễn ra năm nào?",
        "1954",
        "1945",
        "1968",
        "1975",
        "Chiến dịch kết thúc ngày 7/5/1954.",
      ],
      [
        "Văn Miếu ở thành phố nào?",
        "Hà Nội",
        "Huế",
        "Đà Nẵng",
        "Cần Thơ",
        "Văn Miếu – Quốc Tử Giám ở Hà Nội.",
      ],
    ],
    [
      "Pháp luật đại cương",
      "Kiến thức cơ bản về nhà nước và pháp luật",
      [
        "Văn bản nào có hiệu lực pháp lý cao nhất tại Việt Nam?",
        "Hiến pháp",
        "Nghị định",
        "Thông tư",
        "Quyết định",
        "Hiến pháp là luật cơ bản của Nhà nước.",
      ],
      [
        "Cơ quan nào thực hiện quyền lập pháp tại Việt Nam?",
        "Quốc hội",
        "Tòa án",
        "Ủy ban nhân dân",
        "Bộ Giáo dục và Đào tạo",
        "Quốc hội thực hiện quyền lập hiến và quyền lập pháp.",
      ],
      [
        "Đâu là một văn bản luật?",
        "Luật Giáo dục",
        "Sách giáo khoa",
        "Từ điển",
        "Báo cáo",
        "Luật Giáo dục do Quốc hội ban hành.",
      ],
      [
        "Biểu tượng nào là quốc kỳ Việt Nam?",
        "Cờ đỏ sao vàng",
        "Cờ trắng",
        "Cờ xanh",
        "Cờ tím",
        "Quốc kỳ có nền đỏ với ngôi sao vàng năm cánh.",
      ],
    ],
    [
      "Văn hóa và xã hội",
      "Di sản, phong tục và đời sống cộng đồng",
      [
        "Hội An nổi tiếng với di sản nào?",
        "Phố cổ",
        "Thành nhà Hồ",
        "Hồ Gươm",
        "Kinh thành Huế",
        "Phố cổ Hội An là di sản văn hóa thế giới.",
      ],
      [
        "Tết Trung thu diễn ra vào ngày nào âm lịch?",
        "15/8",
        "1/1",
        "5/5",
        "10/3",
        "Trung thu là dịp rằm tháng tám.",
      ],
      [
        "Nhã nhạc cung đình gắn với địa danh nào?",
        "Huế",
        "Hà Nội",
        "Hội An",
        "Hạ Long",
        "Nhã nhạc gắn với cung đình Huế.",
      ],
      [
        "Đâu là nhạc cụ truyền thống Việt Nam?",
        "Đàn bầu",
        "Piano",
        "Violin",
        "Saxophone",
        "Đàn bầu còn gọi là độc huyền cầm.",
      ],
    ],
  ];
  for (const [name, desc, ...items] of sets) {
    const [{ id }] = await run(
      "insert into quiz.categories(name,description) values($1,$2) returning id",
      [name, desc],
    );
    for (const [i, [content, ...rest]] of items.entries()) {
      const exp = rest.pop(),
        answer = rest[0];
      rest.push(...rest.splice(0, i));
      await run(
        "insert into quiz.questions(category_id,content,options,correct_option_id,explanation,practice_eligible) values($1,$2,$3::text::jsonb,$4,$5,$6)",
        [
          id,
          content,
          JSON.stringify(rest.map((text, j) => ({ id: "ABCD"[j], text }))),
          "ABCD"[rest.indexOf(answer)],
          exp,
          i < 2,
        ],
      );
    }
  }
  await run(
    `insert into quiz.exams(title,mode,question_count,duration_minutes,passing_score,join_code,start_at,end_at,status) values('Kiểm tra kiến thức tổng hợp','random',6,15,5,'EPC2026',now()-interval '1 day',now()+interval '90 days','published')`,
    [],
  );
  await run(
    "insert into quiz.exam_questions select e.id,q.id from quiz.exams e,quiz.questions q where not practice_eligible and join_code=$1",
    ["EPC2026"],
  );
  if (uid)
    for (const [i, title] of [
      "Kiến thức pháp luật cơ bản",
      "Lịch sử Việt Nam hiện đại",
      "Văn hóa Việt Nam",
      "Kiến thức xã hội",
    ].entries()) {
      const [{ id }] = await run(
        `insert into quiz.exams(title,mode,question_count,duration_minutes,passing_score,join_code,start_at,end_at,status) values($1,'fixed',10,15,5,$2,now()-interval '30 days',now()-interval '1 day','closed') returning id`,
        [title, "OLD" + i],
      );
      await run(
        `insert into quiz.attempts(user_id,exam_id,started_at,expires_at,submitted_at,status,score,correct_count) select $1,$2,t-interval '10 minutes',t,t,'submitted',$4::int,$4::int from (select now()-make_interval(days=>$3) t) d`,
        [uid, id, i + 1, [9, 8, 10, 7][i]],
      );
    }
}
