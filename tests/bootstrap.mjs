import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("Fresh database accepts exactly one confirmed first admin", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
    `);
    for (const file of [
      "001.sql",
      "002_sessions.sql",
      "003_student_exam.sql",
      "004_practice_history.sql",
    ]) {
      await db.exec(await readFile("supabase/migrations/" + file, "utf8"));
    }
    const sql = await readFile("supabase/bootstrap-admin.sql", "utf8");
    await assert.rejects(db.exec(sql), /Set the Auth user ID/);
    const id = randomUUID();
    const setup = sql
      .replace("00000000-0000-0000-0000-000000000000", id)
      .replace("REPLACE_ADMIN_NAME", "Quản trị");
    await db.query("insert into auth.users(id,email) values ($1,$2)", [
      id,
      "test@example.com",
    ]);
    await assert.rejects(db.exec(setup), /Confirmed Auth user not found/);
    await db.exec("update auth.users set email_confirmed_at=now()");
    await db.exec(setup);
    await assert.rejects(db.exec(setup), /Profiles already exist/);
    assert.deepEqual(
      (await db.query("select id,role,status from quiz.profiles")).rows,
      [{ id, role: "admin", status: "active" }],
    );
  } finally {
    await db.close();
  }
});
