import postgres from "postgres";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { createClient } from "@supabase/supabase-js";
const env = process.env;
export const demo =
  !env.VERCEL &&
  !env.DATABASE_URL &&
  !env.NEXT_PUBLIC_SUPABASE_URL &&
  (env.DEMO_MODE === "true" ||
    (env.NODE_ENV === "development" && env.DEMO_MODE !== "false"));
const testing = env.LOCAL_TEST_DB === "memory";
async function openLocal() {
  const { localDB } = await import("./demo.mjs");
  if (testing) {
    if (!env.TEST_ADMIN_PASSWORD || !env.TEST_STUDENT_PASSWORD)
      throw Error("Missing test configuration");
    return localDB(
      { admin: env.TEST_ADMIN_PASSWORD, student: env.TEST_STUDENT_PASSWORD },
      true,
    );
  }
  return localDB(undefined);
}
const cache = globalThis as typeof globalThis & {
  localDb?: ReturnType<typeof openLocal>;
  choicesReady?: Promise<void>;
  sqlClient?: ReturnType<typeof postgres>;
};
// Bind JSON.stringify output as $n::text::jsonb. If PostgreSQL infers jsonb
// directly, postgres.js serializes the JSON string a second time.
export type Query = (
  sql: string,
  params?: (string | boolean | number | null)[],
) => Promise<postgres.Row[]>;
export async function transaction<T>(fn: (q: Query) => Promise<T>): Promise<T> {
  if (demo) {
    const db = await (cache.localDb ??= openLocal());
    // Hot reload can reuse a database opened before the editor was added.
    await (cache.choicesReady ??= import("./demo.mjs").then(
      ({ ensureExamBuilder }) => ensureExamBuilder(db),
    ));
    return db.transaction((tx) =>
      fn(async (s, p) => (await tx.query<postgres.Row>(s, p)).rows),
    );
  }
  if (!env.DATABASE_URL) throw Error("Missing configuration");
  const sql = (cache.sqlClient ??= postgres(env.DATABASE_URL, {
    prepare: false,
    max: 4,
    ssl: "require",
  }));
  return (await sql.begin((tx) =>
    fn(async (s, p) => Array.from(await tx.unsafe(s, p))),
  )) as T;
}
export async function auth() {
  const jar = await cookies();
  return createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => jar.getAll(),
        setAll: (list) =>
          list.forEach(({ name, value, options }) =>
            jar.set(name, value, {
              ...options,
              httpOnly: true,
              sameSite: "lax",
              secure: env.NEXT_PUBLIC_APP_URL?.startsWith("https:"),
            }),
          ),
      },
    },
  );
}
export function provisioning() {
  return createClient(
    env.NEXT_PUBLIC_SUPABASE_URL!,
    env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  ).auth.admin;
}
