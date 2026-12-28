import { cookies } from "next/headers";
import { randomBytes, createHash } from "node:crypto";
import { z } from "zod";
import { auth, demo, transaction, type Query } from "./db";
import { matchesPassword } from "./password.mjs";
import { fail } from "./manage";

const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
const lifetime = 12 * 60 * 60;
const key = "ep_session";
const credentials = z
  .object({
    email: z.string().trim().min(1).max(254),
    password: z.string().min(1).max(128),
  })
  .strict();

export async function limit(key: string) {
  const [{ hits }] = await transaction(async (q) => {
    await q("delete from quiz.limits where until_at<now()");
    return q(
      `insert into quiz.limits as l values($1,1,now()+interval '1 minute') on conflict(bucket) do update set hits=l.hits+1 returning hits`,
      [digest(key)],
    );
  });
  if (hits > 12) fail("Thử lại sau một phút.", 429);
}

export async function login(input: unknown) {
  const { email: identifier, password } = credentials.parse(input);
  const byCode = !identifier.includes("@");
  await limit("identifier:" + identifier.toLowerCase());
  const [student] = byCode
    ? await transaction((q) =>
        q(
          "select u.email,p.id from quiz.profiles p join auth.users u on u.id=p.id where p.student_code=$1 and p.role='student'",
          [identifier.toUpperCase()],
        ),
      )
    : [];
  const email: string = byCode
    ? student?.email
    : z.email().parse(identifier.toLowerCase());
  if (!email) fail("Mã chiến sĩ, email hoặc mật khẩu chưa đúng.", 401);
  await limit("login:" + email);
  const client = demo ? null : await auth();
  const jar = await cookies();
  const previous = jar.get(key)?.value;
  const token = randomBytes(32).toString("base64url");
  let verified: string | undefined;
  if (client) {
    const { data, error } = await client.auth.signInWithPassword({
      email,
      password,
    });
    if (error || !data.user)
      fail("Mã chiến sĩ, email hoặc mật khẩu chưa đúng.", 401);
    verified = data.user.id;
  }
  const user = await transaction(async (q) => {
    let uid = verified;
    if (demo) {
      const [account] = await q(
        "select id,password_hash from auth.users where email=$1 for share",
        [email],
      );
      if (!(await matchesPassword(password, account?.password_hash)))
        fail("Mã chiến sĩ, email hoặc mật khẩu chưa đúng.", 401);
      uid = account.id;
    }
    if (!uid || (byCode && student?.id !== uid)) return null;
    const [profile] = await q(
      "select id,role from quiz.profiles where id=$1 and status='active' for share",
      [uid],
    );
    if (!profile) return null;
    await q(
      "delete from quiz.sessions where expires_at<=now() or token_hash=$1",
      [digest(previous || "")],
    );
    await q(
      "insert into quiz.sessions(token_hash,user_id,expires_at) values($1,$2,now()+make_interval(secs=>$3))",
      [digest(token), uid, lifetime],
    );
    return profile;
  });
  if (!user) {
    if (client) await client.auth.signOut({ scope: "local" });
    fail("Tài khoản chưa được cấp quyền hoặc đã bị khóa.", 403);
  }
  jar.set(key, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure: !demo && process.env.NEXT_PUBLIC_APP_URL?.startsWith("https:"),
    maxAge: lifetime,
  });
  return { role: user.role };
}
export async function logout() {
  const jar = await cookies();
  const value = jar.get(key)?.value;
  if (value)
    await transaction((q) =>
      q("delete from quiz.sessions where token_hash=$1", [digest(value)]),
    );
  jar.delete(key);
  if (!demo) await (await auth()).auth.signOut({ scope: "local" });
}
export async function identity() {
  const token = (await cookies()).get(key)?.value;
  if (!token) return null;
  const id = demo ? null : (await (await auth()).auth.getUser()).data.user?.id;
  if (!demo && !id) return null;
  return { hash: digest(token), id: id ?? null };
}
export async function activeProfile(
  q: Query,
  session: NonNullable<Awaited<ReturnType<typeof identity>>>,
) {
  const [user] = await q(
    `select p.id,p.role,p.display_name from quiz.sessions s join quiz.profiles p on p.id=s.user_id
 where s.token_hash=$1 and s.expires_at>now() and p.status='active' and ($2::uuid is null or p.id=$2) for share of p`,
    [session.hash, session.id],
  );
  return user;
}
