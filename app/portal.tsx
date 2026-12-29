"use client";
import { ExamReview } from "./exam-preview";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  BookOpen,
  Eye,
  EyeOff,
  IdCard,
  ArrowUpRight,
  LayoutDashboard,
  ClipboardList,
  ChartColumn,
  History,
  LogOut,
  Menu,
  Users,
  LibraryBig,
  FolderOpen,
  CalendarDays,
  ArrowRight,
  ChevronRight,
  Target,
  Trophy,
  CircleCheckBig,
  Landmark,
  Scale,
  Globe2,
  KeyRound,
  Plus,
} from "lucide-react";
import {
  api,
  Button,
  fields,
  date,
  score,
  type State,
  type Result,
  type Category,
  type Exam,
} from "./ui";
import Runner from "./runner";
import HeaderMenus from "./header-menus";
import PracticeHistory from "./practice-history";
import Practice from "./practice";
import { exitWarning, resultLabel } from "@/lib/report";
import dynamic from "next/dynamic";
const Admin = dynamic(() => import("./admin"));
const ResultReport = dynamic(() => import("./result-report"));
const ExamEditor = dynamic(() => import("./exam-editor"));
const studentNav = [
  ["/", "Tổng quan", LayoutDashboard],
  ["/practice", "Ôn luyện", BookOpen],
  ["/join", "Tham gia kiểm tra", ClipboardList],
  ["/results", "Kết quả", ChartColumn],
  ["/history", "Lịch sử", History],
] as const;
const adminNav = [
  ["/admin", "Tổng quan", LayoutDashboard],
  ["/admin/questions", "Câu hỏi", LibraryBig],
  ["/admin/categories", "Danh mục", FolderOpen],
  ["/admin/exams", "Đề kiểm tra", ClipboardList],
  ["/admin/users", "Tài khoản", Users],
  ["/admin/results", "Kết quả", ChartColumn],
] as const;
function Brand() {
  return (
    <div className="brand">
      <span>
        <BookOpen size={29} />
      </span>
      <div>
        E-Politics<small>CLOUD</small>
      </div>
    </div>
  );
}
export default function Portal() {
  const [s, set] = useState<State>(),
    [error, err] = useState(""),
    [mini, toggle] = useState(false),
    [path, route] = useState(""),
    [busy, lock] = useState(false),
    [visible, reveal] = useState(false);
  useEffect(() => {
    function refreshOnRestore(event: PageTransitionEvent) {
      if (event.persisted) location.reload();
    }
    window.addEventListener("pageshow", refreshOnRestore);
    const params = new URLSearchParams(location.search);
    const path = location.pathname;
    const editor =
      path === "/admin/exams" && (params.get("clone") || params.get("edit"));
    const view = editor ? "/admin/editor" : path;
    if (editor) void import("./exam-editor");
    else if (path === "/admin/results") void import("./result-report");
    else if (path.startsWith("/admin/")) void import("./admin");
    api("state?view=" + encodeURIComponent(view))
      .then((data) => {
        if (data.user) {
          const admin = data.user.role === "admin";
          if (path === "/login" || admin !== path.startsWith("/admin")) {
            location.replace(admin ? "/admin" : "/");
            return;
          }
        } else if (path !== "/login") {
          const next =
            path === "/join"
              ? "&code=" +
                encodeURIComponent(
                  new URLSearchParams(location.search).get("code") || "",
                )
              : "";
          location.replace(
            "/login?expired=" + (data.expired ? "1" : "0") + next,
          );
          return;
        }
        route(path);
        set(data);
      })
      .catch((e) => err(e.message));
    return () => window.removeEventListener("pageshow", refreshOnRestore);
  }, []);
  if (!s)
    return (
      <div className="center">
        <Brand />
        {error ? (
          <button onClick={() => location.reload()}>{error} · Thử lại</button>
        ) : (
          <div className="animate-pulse">Đang tải dữ liệu…</div>
        )}
      </div>
    );
  async function login(data: object) {
    if (busy) return;
    lock(true);
    err("");
    try {
      const { role } = await api("login", data);
      const code = new URLSearchParams(location.search).get("code");
      location.replace(
        role === "admin"
          ? "/admin"
          : code !== null
            ? "/join?code=" + encodeURIComponent(code)
            : "/",
      );
    } catch (e) {
      err((e as Error).message);
      lock(false);
    }
  }
  async function logout() {
    try {
      await api("logout", {});
      location.replace("/login");
    } catch {
      err("Chưa đăng xuất được. Vui lòng thử lại.");
    }
  }
  if (!s.user)
    return (
      <div className="access">
        <section className="accessArt">
          <Brand />
          <div>
            <div className="eyebrow">
              <span /> NỀN TẢNG HỌC TẬP
            </div>
            <h1>
              Ôn luyện kiến thức.
              <br />
              Theo dõi tiến bộ.
            </h1>
            <p>Học tập, kiểm tra và xem kết quả trên cùng một hệ thống.</p>
          </div>
        </section>
        <div className="accessPanel">
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              login(fields(e.currentTarget));
            }}
          >
            <Brand />
            <div>
              <h1>Đăng nhập</h1>
              <p>Chiến sĩ mới dùng mã được cấp. Quản trị viên dùng email.</p>
            </div>
            {s.setup ? (
              <p role="alert">
                Vui lòng cấu hình kết nối Supabase trên máy chủ.
              </p>
            ) : (
              <>
                {(s.expired ||
                  new URLSearchParams(location.search).get("expired") ===
                    "1") &&
                  !error && (
                    <p role="status">
                      Phiên đăng nhập đã kết thúc. Vui lòng đăng nhập lại.
                    </p>
                  )}
                <label>
                  Mã chiến sĩ mới hoặc email
                  <span className="accessField">
                    <IdCard />
                    <input
                      type="text"
                      required
                      name="email"
                      autoComplete="username"
                      maxLength={254}
                      placeholder="CSM0001 hoặc email"
                    />
                  </span>
                </label>
                <label>
                  Mật khẩu
                  <span className="accessField">
                    <KeyRound />
                    <input
                      type={visible ? "text" : "password"}
                      name="password"
                      required
                      maxLength={128}
                      autoComplete="current-password"
                      placeholder="Nhập mật khẩu"
                    />
                    <button
                      type="button"
                      aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                      onClick={() => reveal(!visible)}
                    >
                      {visible ? <EyeOff /> : <Eye />}
                    </button>
                  </span>
                </label>
                {error && <p role="alert">{error}</p>}
                <Button disabled={busy}>
                  {busy ? "Đang đăng nhập…" : "Đăng nhập"}
                  <ArrowUpRight />
                </Button>
                <small>
                  Quên mật khẩu? Liên hệ quản trị viên để được cấp lại.
                </small>
              </>
            )}
          </form>
        </div>
      </div>
    );
  const admin = s.user.role === "admin",
    nav = admin ? adminNav : studentNav;
  const page =
    admin && path === "/" ? "/admin" : path === "/exams" ? "/join" : path;
  const title =
    nav.find(([href]) => href === page)?.[1] ??
    (page.startsWith("/exam/") ? "Làm bài kiểm tra" : "Chi tiết kết quả");
  const done = s.history.filter((a) => a.status !== "in_progress");
  const summary = s.summary;
  const avg = summary?.average == null ? "—" : score(summary.average);
  const pass = summary?.graded
    ? Math.round((100 * summary.passed) / summary.graded) + "%"
    : "—";
  const stats = admin
    ? ([
        ["Tài khoản", summary?.users ?? 0, Users],
        ["Câu hỏi", summary?.questions ?? 0, LibraryBig],
        ["Bài kiểm tra", summary?.exams ?? 0, ClipboardList],
        ["Điểm trung bình", avg, Target],
      ] as const)
    : ([
        ["Bài đã hoàn thành", summary?.completed ?? 0, ClipboardList],
        ["Điểm trung bình", avg, Target],
        ["Tỷ lệ đạt", pass, CircleCheckBig],
        [
          "Điểm cao nhất",
          summary?.highest == null ? "—" : score(summary.highest),
          Trophy,
        ],
      ] as const);
  const cards = (
    <div className="stats">
      {stats.map(([label, value, Icon], i) => (
        <div key={label} className="panel stat">
          <span className={"icon c" + i}>
            <Icon />
          </span>
          <div>
            <p>{label}</p>
            <strong>{value}</strong>
            {((i === 1 && !admin) || i === 3) && <small> /10</small>}
          </div>
        </div>
      ))}
    </div>
  );
  const first = s.user.display_name.split(" ").slice(-2);
  const params = new URLSearchParams(location.search);
  const source = params.get("clone") || params.get("edit");
  const result = s.history.find((a) => page === "/results/" + a.id);
  const pending = s.history.find((a) => a.status === "in_progress");
  let body: ReactNode = (
    <div className="panel">
      Trang này không khả dụng. <a href="/">Về tổng quan</a>
    </div>
  );
  if (page === nav[0][0])
    body = (
      <>
        {!admin && (
          <section className="hero">
            <div className="eyebrow">
              <span /> KHÔNG GIAN HỌC TẬP
            </div>
            <h1>Xin chào, {first.join(" ")}!</h1>
            <p>Tiếp tục ôn luyện và củng cố kiến thức mỗi ngày.</p>
            <div className="flex gap-3 flex-wrap">
              <Button asChild className="gold">
                <a href="/practice">
                  <BookOpen />
                  Ôn luyện ngay
                </a>
              </Button>
              <Button asChild className="glass">
                <a href={pending ? "/exam/" + pending.id : "/join"}>
                  <ClipboardList />
                  {pending ? "Tiếp tục làm bài" : "Tham gia kiểm tra"}
                </a>
              </Button>
            </div>
          </section>
        )}
        {cards}
        {admin ? (
          <section className="panel">
            <div className="row">
              <h2>Phân bố điểm</h2>
              <b>Tỷ lệ đạt {pass}</b>
            </div>
            {["0 – < 5", "5 – < 7", "7 – < 9", "9 – 10"].map((v, i) => {
              const n = summary?.bands[i] ?? 0;
              return (
                <div className="bar" key={v}>
                  {v}
                  <progress max={summary?.graded || 1} value={n} />
                  {n}
                </div>
              );
            })}
          </section>
        ) : null}
        <div className={admin ? "" : "columns"}>
          <section className="panel">
            <Heading
              title="Kết quả gần đây"
              url={admin ? "/admin/results" : "/results"}
            />
            <Results data={done.slice(0, 4)} admin={admin} />
          </section>
          {!admin && (
            <section className="panel">
              <Heading title="Ôn luyện theo chủ đề" url="/practice" />
              <Topics cats={s.categories.slice(0, 3)} />
            </section>
          )}
        </div>
      </>
    );
  else if (admin && page === "/admin/results")
    body = <ResultReport data={s.history} exams={s.exams} />;
  else if (admin && page === "/admin/exams" && source)
    body = <ExamEditor s={s} source={source} clone={params.has("clone")} />;
  else if (admin && nav.some(([href]) => page === href))
    body = <Admin s={s} page={page.split("/")[2]} />;
  else if (!admin) {
    if (page === "/practice") body = <Practice cats={s.categories} />;
    if (page === "/join") body = <Join demo={s.demo} />;
    if (page.startsWith("/exam/")) body = <Runner aid={page.split("/")[2]} />;
    if (page === "/history" || page === "/results")
      body = (
        <section className="panel">
          {page === "/history" ? (
            <PracticeHistory>
              <Results data={s.history} />
            </PracticeHistory>
          ) : (
            <Results data={done} />
          )}
        </section>
      );
    if (result)
      body = (
        <div className="panel center compact">
          <Trophy size={52} color="#bc8d22" />
          <h2>{result.title}</h2>
          {result.paper_number && (
            <p>Mã đề {String(result.paper_number).padStart(3, "0")}</p>
          )}
          {exitWarning(result) && (
            <p className="exam-warning" role="alert">
              {exitWarning(result)}
            </p>
          )}
          {result.status === "in_progress" ? (
            <a className="primary" href={"/exam/" + result.id}>
              Tiếp tục làm bài
            </a>
          ) : result.score === null ? (
            <p>Chưa công bố điểm.</p>
          ) : (
            <>
              <h1>{result.score} / 10</h1>
              <b>
                {result.correct_count}/{result.question_count} câu đúng ·{" "}
                {result.score >= result.passing_score ? "Đạt" : "Chưa đạt"}
              </b>
            </>
          )}
          {result.can_review && <ExamReview id={result.id} />}
          <a href="/history">Xem lịch sử</a>
        </div>
      );
  }
  return (
    <div className={"shell " + (mini ? "mini" : "")}>
      <aside>
        <Brand />
        <div className="navlabel">ĐIỀU HƯỚNG</div>
        <nav>
          {nav.map(([url, label, Icon]) => (
            <a
              key={url}
              title={label}
              className={page === url ? "active" : ""}
              href={url}
            >
              <Icon />
              <span>{label}</span>
            </a>
          ))}
        </nav>
        <div className="bottom">
          {s.demo && (
            <div className="demo">
              <BookOpen />
              <span>
                Dữ liệu cục bộ<small>Chỉ trên máy này</small>
              </span>
            </div>
          )}
          <button title="Đăng xuất" onClick={logout}>
            <LogOut />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <div className="flex items-center gap-4">
            <button
              aria-label="Thu gọn menu"
              className="collapseBtn"
              onClick={() => toggle(!mini)}
            >
              <Menu />
            </button>
            <h2>{title}</h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="today">
              <CalendarDays />
              {new Date().toLocaleDateString("vi-VN", {
                weekday: "long",
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              })}
            </div>
            <HeaderMenus
              user={s.user}
              initials={first.map((w) => w[0]).join("")}
              pending={admin ? undefined : pending}
              logout={logout}
            />
          </div>
        </header>
        <main>
          {error && <p role="alert">{error}</p>}
          {body}
        </main>
      </div>
    </div>
  );
}
function Heading({ title, url }: { title: string; url: string }) {
  return (
    <div className="row">
      <h2>{title}</h2>
      <a href={url}>
        Xem tất cả <ArrowRight size={16} />
      </a>
    </div>
  );
}
function Results({ data, admin = false }: { data: Result[]; admin?: boolean }) {
  return data.length ? (
    <div className="table">
      <table>
        <thead>
          <tr>
            <th>Bài kiểm tra</th>
            {admin && <th>Học viên</th>}
            <th>Ngày làm</th>
            <th>Điểm</th>
            <th>Kết quả</th>
          </tr>
        </thead>
        <tbody>
          {data.map((a) => (
            <tr key={a.id}>
              <td>
                {admin ? a.title : <a href={"/results/" + a.id}>{a.title}</a>}
                {a.paper_number && (
                  <small>Mã đề {String(a.paper_number).padStart(3, "0")}</small>
                )}
              </td>
              {admin && <td>{a.display_name}</td>}
              <td>{date(a.started_at)}</td>
              <td>
                <b>{a.score === null ? "—" : score(a.score)}</b>
              </td>
              <td>
                <span
                  className={
                    "badge " +
                    (a.score === null || a.score < a.passing_score
                      ? "neutral"
                      : "")
                  }
                >
                  {resultLabel(a)}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  ) : (
    <p className="py-8">Chưa có bài kiểm tra.</p>
  );
}
function Topics({ cats }: { cats: Category[] }) {
  return cats.length ? (
    cats.map((c, i) => {
      const Icon = [Landmark, Scale, Globe2][i % 3];
      return (
        <a key={c.id} href={"/practice?id=" + c.id} className="topic">
          <span className={"icon c" + [3, 1, 0][i % 3]}>
            <Icon />
          </span>
          <div>
            {c.name}
            <small>{c.available} câu hỏi</small>
          </div>
          <ChevronRight size={18} />
        </a>
      );
    })
  ) : (
    <p>Chưa có chủ đề.</p>
  );
}
function Join({ demo }: { demo: boolean }) {
  const [code, set] = useState(
      new URLSearchParams(location.search).get("code") || "",
    ),
    [exam, show] = useState<Exam>(),
    [error, err] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    err("");
    try {
      if (!exam) show(await api("exams/join", { code }));
      else
        location.href =
          "/exam/" +
          (await api("attempts/start", { code, examId: exam.id })).id;
    } catch (e) {
      err((e as Error).message);
    }
  }
  return (
    <form className="panel compact stack" onSubmit={submit}>
      <KeyRound />
      <h2>{exam ? exam.title : "Nhập mã kiểm tra"}</h2>
      {exam ? (
        <>
          <p>
            {exam.description && (
              <span className="block whitespace-pre-wrap">
                {exam.description}
              </span>
            )}
            {exam.question_count} câu hỏi · {exam.duration_minutes} phút · Điểm
            đạt {exam.passing_score}/10
          </p>
          <p>
            Đóng lúc {new Date(exam.end_at).toLocaleString("vi-VN")}. Bạn có một
            lượt làm bài.
          </p>
          <p className="exam-warning">
            <b>Quy định khi thi</b>
            <br />
            {exam.exit_limit === null
              ? "Bài này không ghi nhận việc chuyển tab."
              : "Chuyển tab, thu nhỏ, tải lại hoặc rời trang sẽ được ghi nhận. Từ lần thứ " +
                (exam.exit_limit + 1) +
                ", hệ thống " +
                (exam.auto_submit
                  ? "tự nộp các đáp án đã lưu và cảnh báo quản trị viên."
                  : "cảnh báo quản trị viên.")}
          </p>
        </>
      ) : (
        <>
          <input
            aria-label="Mã kiểm tra"
            value={code}
            required
            onChange={(e) => set(e.target.value)}
            placeholder="Mã do quản trị viên cung cấp"
          />
          {demo && (
            <button type="button" onClick={() => set("EPC2026")}>
              <Plus /> Dùng mã mẫu EPC2026
            </button>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <Button>
        {exam ? "Bắt đầu làm bài" : "Tìm bài kiểm tra"}
        <ArrowRight />
      </Button>
    </form>
  );
}
