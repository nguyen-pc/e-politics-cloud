import { practiceHistory, savePractice } from "@/lib/practice-history";
import {
  accountTemplate,
  createAccount,
  importAccounts,
  undoProvisioning,
} from "@/lib/accounts";
import { questionTemplate } from "@/lib/question-template";
import { login, logout, limit, activeProfile, identity } from "@/lib/session";
import { demo, transaction, type Query } from "@/lib/db";
import { manage, fail } from "@/lib/manage";
import { z } from "zod";
import { exportResults } from "@/lib/report-export";
import type { ReportRow } from "@/lib/report";
const json = (value: unknown, init?: ResponseInit) =>
  Response.json(value, {
    ...init,
    headers: { "Cache-Control": "private, no-store" },
  });
async function report(q: Query, uid: string, isAdmin: boolean) {
  await q(
    "select quiz.finish(user_id,id,false) from quiz.attempts where status='in_progress' and expires_at<=now() and ($2 or user_id=$1) order by id",
    [uid, isAdmin],
  );
  return q(
    `select a.id,a.exam_id,e.title,p.display_name,p.student_code,cardinality(a.exit_events) as exit_count,a.status,a.started_at,a.submitted_at,e.question_count,e.passing_score,case when $2 or e.release_results then a.score::float end score,case when $2 or e.release_results then a.correct_count end correct_count from quiz.attempts a join quiz.exams e on e.id=a.exam_id join quiz.profiles p on p.id=a.user_id where $2 or user_id=$1 order by started_at desc`,
    [uid, isAdmin],
  );
}
async function handle(req: Request) {
  const provisioned: string[] = [];
  try {
    const url = new URL(req.url),
      op = url.pathname.slice(5);
    if (
      demo &&
      !["localhost", "127.0.0.1", "[::1]"].includes(
        (req.headers.get("host") || "").replace(/:\d+$/, ""),
      )
    )
      fail("Demo chỉ dùng trên máy cá nhân", 403);
    if (
      req.method !== "GET" &&
      req.headers.get("origin") !==
        (demo
          ? "http://" + req.headers.get("host")
          : process.env.NEXT_PUBLIC_APP_URL || url.origin)
    )
      fail("Nguồn yêu cầu không hợp lệ", 403);
    if (
      req.method === "GET" &&
      ![
        "state",
        "practice/history",
        "reports/export",
        "questions/template",
        "users/template",
        "admins/template",
      ].includes(op) &&
      !/^attempts\/[a-f0-9-]{36}$/.test(op)
    )
      fail();
    if (Number(req.headers.get("content-length")) > 800000) fail();
    const raw = await req.text();
    if (raw.length > 800000) fail();
    const b = z.record(z.string(), z.unknown()).parse(JSON.parse(raw || "{}"));
    if (
      !demo &&
      !(
        process.env.DATABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_URL &&
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
      )
    ) {
      if (op === "state") return json({ demo: false, user: null, setup: true });
      fail("Chưa cấu hình Supabase.", 503);
    }
    if (op === "logout") {
      await logout();
      return json({ ok: true });
    }
    if (op === "login") return json(await login(b));
    const session = await identity();
    if (!session) {
      if (op === "state") return json({ demo, user: null });
      fail("Cần đăng nhập", 401);
    }
    if (op === "exams/join" || op === "attempts/start")
      await limit(session.hash + op);
    return await transaction(async (q) => {
      const user = await activeProfile(q, session);
      if (!user) {
        if (op === "state") return json({ demo, user: null, expired: true });
        fail("Phiên đăng nhập đã kết thúc.", 401);
      }
      const uid = user.id;
      const isAdmin = user.role === "admin";
      if (op === "state") {
        const history = await report(q, uid, isAdmin);
        const categories = await q(
          "select c.*,count(q.id)::int available from quiz.categories c left join quiz.questions q on q.category_id=c.id and q.practice_eligible and q.archived_at is null group by c.id order by c.created_at,c.name desc",
        );
        if (!isAdmin) return json({ user, demo, history, categories });
        return json({
          user,
          demo,
          history,
          categories,
          questions: await q(
            "select * from quiz.questions where archived_at is null order by created_at desc",
          ),
          users: await q(
            "select p.id,p.display_name,p.status,p.role,p.student_code,u.email from quiz.profiles p join auth.users u on u.id=p.id order by p.created_at",
          ),
          exams: await q(
            "select e.*,array(select question_id from quiz.exam_questions where exam_id=e.id) pool from quiz.exams e order by created_at desc",
          ),
        });
      }
      if (isAdmin) {
        if (op === "users/template" || op === "admins/template")
          return accountTemplate(
            op === "admins/template" ? "admin" : "student",
          );
        if (op === "users/import" || op === "admins/import")
          return json(
            await importAccounts(
              q,
              op === "admins/import" ? "admin" : "student",
              b,
              provisioned,
            ),
          );
        if ((op === "user" && !b.id) || op === "admins/create")
          return json(
            await createAccount(
              q,
              op === "admins/create" ? "admin" : "student",
              b,
              provisioned,
            ),
          );
        if (op === "questions/template") {
          const categories = await q(
            "select name from quiz.categories order by name",
          );
          return questionTemplate(categories.map((c) => c.name));
        }
        if (op === "reports/missed") {
          const ids = z.array(z.uuid()).parse(b.ids);
          return json(
            await q(
              `select aq.question_snapshot->>'content' as content,
           count(*) filter(where aq.selected_option_id is distinct from aq.question_snapshot->>'key')::int as missed,
           count(*)::int as total
           from quiz.attempt_questions aq join quiz.attempts a on a.id=aq.attempt_id
           where a.status<>'in_progress' and a.id in(select value::uuid from jsonb_array_elements_text($1))
           group by aq.question_snapshot->>'content'
           having count(*) filter(where aq.selected_option_id is distinct from aq.question_snapshot->>'key')>0
           order by missed desc,content limit 5`,
              [JSON.stringify(ids)],
            ),
          );
        }
        if (op === "reports/export") {
          const filters =
            req.method === "GET" ? Object.fromEntries(url.searchParams) : b;
          return exportResults(
            (await report(q, uid, true)) as ReportRow[],
            filters,
          );
        }
        return json(await manage(q, op, b, uid));
      }
      if (op === "practice/history" && req.method === "GET")
        return json(await practiceHistory(q, uid, url.searchParams));
      if (op === "practice") {
        const ids = [
          ...new Set(
            z
              .array(z.uuid())
              .min(1)
              .parse(b.ids ?? [b.id])
              .map((id) => id.toLowerCase()),
          ),
        ];
        const count = z.int().min(1).max(200).parse(b.count);
        // Sample one question per available topic each round, then shuffle the result.
        const questions = await q(
          `with ranked as (
            select q.id,q.category_id,c.name as category_name,q.content,q.options,
                   row_number() over (partition by q.category_id order by random()) as round_no
            from quiz.questions q join quiz.categories c on c.id=q.category_id
            where q.practice_eligible and q.archived_at is null
              and q.category_id in (select value::uuid from jsonb_array_elements_text($1::jsonb))
          ), picked as (
            select * from ranked order by round_no,random() limit $2
          )
          select id,category_id,category_name,content,options from picked
          where (select count(distinct category_id) from ranked)=$3
          order by random()`,
          [JSON.stringify(ids), count, ids.length],
        );
        if (questions.length !== count)
          fail(
            "Số câu có sẵn đã thay đổi. Vui lòng chọn lại chủ đề và số câu.",
            409,
          );
        return json(questions);
      }
      if (op === "feedback") {
        const [r] = await q(
          "select correct_option_id=$2 correct,correct_option_id,explanation from quiz.questions where practice_eligible and id=$1",
          [z.uuid().parse(b.id), z.enum(["A", "B", "C", "D"]).parse(b.choice)],
        );
        if (!r) fail();
        if (b.completion)
          await savePractice(
            q,
            uid,
            b.completion,
            String(b.id),
            String(b.choice),
          );
        return json(r);
      }
      const code = () =>
        z.string().trim().toUpperCase().min(4).max(20).parse(b.code);
      if (op === "exams/join") {
        const [e] = await q(
          "select id,title,duration_minutes,question_count,end_at,passing_score from quiz.exams where join_code=$1 and status='published' and now()>=start_at and now()<end_at",
          [code()],
        );
        return json(e || fail("Mã không đúng hoặc ngoài thời gian thi.", 404));
      }
      if (op === "attempts/start") {
        const [r] = await q(
          "select quiz.begin_exam($1,id) id from quiz.exams where join_code=$2 and id=$3",
          [uid, code(), z.uuid().parse(b.examId)],
        );
        return json(r?.id ? r : fail("Không thể bắt đầu bài thi.", 409));
      }
      const [prefix, aid, act] = op.split("/");
      if (prefix !== "attempts") fail("Không có quyền", 403);
      z.uuid().parse(aid);
      if (act === "exit") {
        if (req.method !== "POST") fail();
        const eventId = z.uuid().parse(b.eventId);
        await q("select quiz.record_exit($1,$2,$3)", [uid, aid, eventId]);
        const [r] = await q(
          "select exit_events,cardinality(exit_events) exit_count,status from quiz.attempts where user_id=$1 and id=$2",
          [uid, aid],
        );
        if (!r) fail("Không tìm thấy bài thi", 404);
        return json(r);
      }
      if (act === "answers") {
        const [r] = await q("select quiz.save_answer($1,$2,$3,$4,$5) ok", [
          uid,
          aid,
          z.uuid().parse(b.questionId),
          z.enum(["A", "B", "C", "D"]).nullable().parse(b.optionId),
          z.boolean().parse(b.flagged),
        ]);
        return json(r.ok ? r : { error: "Bài thi đã đóng." }, {
          status: r.ok ? 200 : 409,
        });
      }
      await q("select quiz.finish($1,$2,$3)", [uid, aid, act === "submit"]);
      const [a] = await q(
        "select a.id,title,expires_at,a.exit_events,cardinality(a.exit_events) exit_count,a.status,clock_timestamp() as server_time from quiz.attempts a join quiz.exams e on a.exam_id=e.id where a.id=$1 and user_id=$2",
        [aid, uid],
      );
      if (!a) fail("Không tìm thấy bài thi", 404);
      return json({
        ...a,
        questions:
          a.status === "in_progress"
            ? await q(
                "select id,question_snapshot->>'content' content,question_snapshot->'options' options,selected_option_id,flagged from quiz.attempt_questions where attempt_id=$1 order by position",
                [aid],
              )
            : [],
      });
    });
  } catch (e) {
    if (provisioned.length && !(await undoProvisioning(provisioned)))
      return json(
        {
          error:
            "Giao dịch thất bại. Hãy kiểm tra tài khoản chưa có hồ sơ trong Supabase Auth trước khi thử lại.",
        },
        { status: 500 },
      );
    if (e instanceof Response) return e;
    if (e instanceof z.ZodError || e instanceof SyntaxError)
      return json(
        { error: "Vui lòng kiểm tra các trường đã nhập." },
        { status: 400 },
      );
    const code = (e as { code?: string }).code;
    return json(
      {
        error:
          code === "23503"
            ? "Dữ liệu đang được sử dụng."
            : code === "23505"
              ? "Dữ liệu đã tồn tại."
              : "Không thể xử lý yêu cầu. Kiểm tra kết nối và dữ liệu.",
      },
      { status: 409 },
    );
  }
}
export { handle as POST, handle as GET, handle as PUT };
