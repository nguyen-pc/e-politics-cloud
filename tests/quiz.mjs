import test from "node:test";
import assert from "node:assert/strict";
import { demoDB, admin, student } from "../lib/demo.mjs";
test("PostgreSQL permissions, snapshots, scoring and deadline", async () => {
  const db = await demoDB();
  try {
    const run = async (s, ...params) => (await db.query(s, params)).rows;
    const [{ id }] = await run(
      "select id from quiz.exams where join_code='EPC2026'",
    );
    const start = async (uid) =>
      (await run("select quiz.begin_exam($1,$2) id", uid, id))[0].id;
    assert.equal(await start(admin), null);
    await run(
      "update quiz.profiles set status='disabled' where id=$1",
      student,
    );
    assert.equal(await start(student), null);
    await run("update quiz.profiles set status='active'");
    const [a, b] = await Promise.all([start(student), start(student)]);
    assert.equal(a, b);
    const read = () =>
      run(
        "select id,question_snapshot from quiz.attempt_questions where attempt_id=$1 order by position",
        a,
      );
    const questions = await read();
    assert.equal(questions.length, 6);
    assert.deepEqual(await read(), questions);
    const save = async (uid) =>
      (
        await run(
          "select quiz.save_answer($1,$2,$3,$4,true) ok",
          uid,
          a,
          questions[0].id,
          questions[0].question_snapshot.key,
        )
      )[0].ok;
    assert.equal(await save(admin), false);
    assert.equal(await save(student), true);
    await run("select quiz.finish($1,$2,true)", admin, a);
    await run(
      "update quiz.attempts set expires_at=now()-interval '1 minute' where id=$1",
      a,
    );
    assert.equal(await save(student), false);
    const result = () =>
      run(
        "select status,score::float,submitted_at from quiz.attempts where id=$1",
        a,
      );
    const r = await result();
    assert.equal(r[0].status, "expired");
    assert.equal(r[0].score, 1.67);
    await Promise.all(
      [1, 2].map(() => run("select quiz.finish($1,$2,true)", student, a)),
    );
    assert.deepEqual(await result(), r);
    await run("set role authenticated");
    await assert.rejects(run("select * from quiz.questions"));
    await assert.rejects(run("update quiz.profiles set role='admin'"));
  } finally {
    await db.close();
  }
});

test("Departure counting is per owner, idempotent and closes the attempt on event 3", async () => {
  const db = await demoDB();
  try {
    const run = async (s, ...p) => (await db.query(s, p)).rows;
    const [{ id }] = await run(
      "select quiz.begin_exam($1,id) as id from quiz.exams where join_code='EPC2026'",
      student,
    );
    const event = (user, token) =>
      run("select quiz.record_exit($1,$2,$3)", user, id, token);
    const read = async () =>
      (
        await run(
          "select cardinality(exit_events) n,status,score::float,submitted_at from quiz.attempts where id=$1",
          id,
        )
      )[0];
    const first = crypto.randomUUID();
    await event(admin, first);
    assert.equal((await read()).n, 0);
    await event(student, first);
    await event(student, first);
    assert.equal((await read()).n, 1);
    await event(student, crypto.randomUUID());
    assert.equal((await read()).status, "in_progress");
    const [question] = await run(
      "select id,question_snapshot->>'key' as choice from quiz.attempt_questions where attempt_id=$1 limit 1",
      id,
    );
    const save = () =>
      run(
        "select quiz.save_answer($1,$2,$3,$4,false) as ok",
        student,
        id,
        question.id,
        question.choice,
      );
    assert.equal((await save())[0].ok, true);
    await event(student, crypto.randomUUID());
    const result = await read();
    assert.equal(result.n, 3);
    assert.equal(result.score, 1.67);
    assert.equal(result.status, "submitted");
    assert.equal((await save())[0].ok, false);
    await event(student, crypto.randomUUID());
    assert.deepEqual(await read(), result);
  } finally {
    await db.close();
  }
});
