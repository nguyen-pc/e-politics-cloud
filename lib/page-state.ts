import type { Query } from "./db";
export async function report(
  q: Query,
  uid: string,
  isAdmin: boolean,
  view = "",
) {
  await q(
    "select quiz.finish(user_id,id,false) from quiz.attempts where status='in_progress' and expires_at<=now() and ($2 or user_id=$1) order by id",
    [uid, isAdmin],
  );
  const detail = !isAdmin && view.startsWith("/results/") ? view.slice(9) : "";
  const home = view === "/" || view === "/admin";
  if (home)
    return q(
      `select a.id,e.title,a.paper_number,a.status,a.started_at,e.passing_score,
      case when $2 or e.release_results then a.score::float end score,
      p.display_name
      from quiz.attempts a join quiz.exams e on e.id=a.exam_id
      join quiz.profiles p on p.id=a.user_id
      where ($2 or a.user_id=$1) and a.status<>'in_progress'
      order by a.started_at desc limit 4`,
      [uid, isAdmin],
    );
  return q(
    `select a.id,a.exam_id,e.title,case when $2 then e.join_code end join_code,
      e.exit_limit,e.auto_submit,a.paper_number,
      (e.show_answers and e.end_at<=now() and a.status<>'in_progress') as can_review,
      p.display_name,p.student_code,cardinality(a.exit_events) as exit_count,
      a.status,a.started_at,a.submitted_at,e.question_count,e.passing_score,
      case when $2 or e.release_results then a.score::float end score,
      case when $2 or e.release_results then a.correct_count end correct_count
      from quiz.attempts a join quiz.exams e on e.id=a.exam_id
      join quiz.profiles p on p.id=a.user_id
      where ($2 or a.user_id=$1) ${detail ? "and a.id=$3" : ""} order by a.started_at desc`,
    detail ? [uid, isAdmin, detail] : [uid, isAdmin],
  );
}

const pendingSql = `select a.id,e.title,a.status from quiz.attempts a join quiz.exams e on e.id=a.exam_id
       where a.user_id=$1 and a.status='in_progress' and a.expires_at>now()
       order by a.started_at desc limit 1`;
const topicsSql = (
  full = false,
) => `select ${full ? "c.*" : "c.id,c.name"},count(q.id)::int available from quiz.categories c
      left join quiz.questions q on q.category_id=c.id and q.practice_eligible and q.archived_at is null
      group by c.id order by c.created_at,c.name desc`;

async function dashboard(q: Query, uid: string, admin: boolean) {
  const [summary] = await q(
    `with scores as (
      select case when $2 or e.release_results then a.score end points,e.passing_score
      from quiz.attempts a join quiz.exams e on e.id=a.exam_id
      where ($2 or a.user_id=$1) and a.status<>'in_progress'
    )
    select count(*)::int completed,count(points)::int graded,
      avg(points)::float average,max(points)::float highest,
      (count(*) filter(where points>=passing_score))::int passed,
      array[
        (count(*) filter(where points<5))::int,
        (count(*) filter(where points>=5 and points<7))::int,
        (count(*) filter(where points>=7 and points<9))::int,
        (count(*) filter(where points>=9))::int
      ] bands
      ${
        admin
          ? `,(select count(*)::int from quiz.profiles) users,
      (select count(*)::int from quiz.questions where archived_at is null) questions,
      (select count(*)::int from quiz.exams) exams`
          : `,(select json_agg(t) from (${topicsSql()} limit 3) t) topics,
             (select row_to_json(p) from (${pendingSql}) p) pending`
      }
    from scores`,
    [uid, admin],
  );
  return summary;
}

export async function pageState(
  q: Query,
  uid: string,
  admin: boolean,
  view: string,
) {
  // Older clients request the complete state without a view.
  const full = !view;
  const home = view === (admin ? "/admin" : "/");
  const detail = /^\/results\/[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i.test(
    view,
  );
  const allResults =
    full ||
    (admin
      ? view === "/admin/results"
      : view === "/history" || view === "/results");
  const history =
    allResults || home || (!admin && detail)
      ? await report(q, uid, admin, view)
      : [];
  if (home) {
    const { topics, pending, ...summary } = await dashboard(q, uid, admin);
    if (pending) history.push(pending);
    return {
      history,
      summary,
      categories: topics ?? [],
      ...(admin ? { questions: [], users: [], exams: [] } : {}),
    };
  }
  if (!admin && !allResults) history.push(...(await q(pendingSql, [uid])));
  const bank =
    admin && (full || view === "/admin/questions" || view === "/admin/editor");
  const categories = full
    ? await q(topicsSql(true))
    : !admin && view === "/practice"
      ? await q(topicsSql())
      : bank || (admin && view === "/admin/categories")
        ? await q("select * from quiz.categories order by created_at,name desc")
        : [];
  if (!admin) return { history, categories };

  const questions = bank
    ? await q(
        "select * from quiz.questions where archived_at is null order by created_at desc",
      )
    : [];
  const users =
    full || view === "/admin/users"
      ? await q(
          "select p.id,p.display_name,p.status,p.role,p.student_code,u.email from quiz.profiles p join auth.users u on u.id=p.id order by p.created_at",
        )
      : [];
  const exams =
    view === "/admin/results"
      ? await q(
          "select id,title,join_code,start_at,status from quiz.exams order by created_at desc",
        )
      : full || view === "/admin/exams" || view === "/admin/editor"
        ? await q(
            `select e.id,e.title,e.join_code,e.duration_minutes,e.question_count,e.passing_score,e.mode,
      e.start_at,e.end_at,e.status,e.release_results,e.revision
      ${full ? ",array(select question_id from quiz.exam_questions where exam_id=e.id) pool" : ""}
      from quiz.exams e order by created_at desc`,
          )
        : [];
  return { history, categories, questions, users, exams };
}
