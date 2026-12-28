import { useEffect, useRef, useState, type FormEvent } from "react";
import ExamQr from "./exam-qr";
import {
  Users,
  ShieldCheck,
  UserPlus,
  LockKeyhole,
  LockKeyholeOpen,
  KeyRound,
  Plus,
  X,
  Search,
  Pencil,
  Trash2,
  ListFilter,
  QrCode,
  CopyPlus,
  Send,
} from "lucide-react";
import { api, Button, fields, type State } from "./ui";
import QuestionGuide from "./question-guide";
import { ConfirmDialog, type Confirmation } from "./confirm-dialog";
import ExamFields from "./exam-fields";
import ExcelImport from "./question-import";
function normalize(text: string) {
  return text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d");
}
type Pending = Confirmation & { op: string; id: string };
const names: Record<string, string> = {
  questions: "câu hỏi",
  categories: "danh mục",
  users: "tài khoản",
  exams: "đề kiểm tra",
};
export default function Admin({ s, page }: { s: State; page: string }) {
  const usersPage = page === "users";
  const [role, setRole] = useState<"student" | "admin">(() =>
    usersPage && new URLSearchParams(location.search).get("role") === "admin"
      ? "admin"
      : "student",
  );
  const adminTab = usersPage && role === "admin";
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (page !== "exams") return;
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, [page]);
  const canShare = (e: State["exams"][number]) =>
    e.status === "published" && Date.parse(e.end_at) > now;
  const searchBox = useRef<HTMLInputElement>(null);
  const [kind, setKind] = useState("all"),
    [category, setCategory] = useState("");
  const [pending, ask] = useState<Pending | null>(null);
  const [search, filter] = useState(""),
    [p, jump] = useState(0),
    [mode, open] = useState(""),
    [id, edit] = useState(""),
    [error, err] = useState(""),
    [busy, lock] = useState(false),
    [notice, setNotice] = useState("");
  const cat = s.categories.find((x) => x.id === id),
    q = s.questions.find((x) => x.id === id),
    exam = s.exams.find((x) => x.id === id);
  function dialog(m = "", key = "") {
    edit(key);
    open(m);
    err("");
  }
  async function save(op: string, body: object) {
    if (busy) return;
    lock(true);
    err("");
    try {
      await api(op, body);
      setNotice("Đã cập nhật thành công");
      location.reload();
    } catch (e) {
      err((e as Error).message);
    } finally {
      lock(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = e.currentTarget,
      b = fields(f),
      key = mode === "clone" ? "" : id;
    if (page === "exams") {
      const pool = new FormData(f).getAll("pool");
      const limit = b.mode === "fixed" ? 200 : 2000;
      if (pool.length > limit)
        return err("Vui lòng chọn tối đa " + limit + " câu hỏi.");
      return void save("exam", {
        ...b,
        id: key,
        count: +b.count,
        pass: +b.pass,
        minutes: +b.minutes,
        start: new Date(b.start).toISOString(),
        end: new Date(b.end).toISOString(),
        pool,
        release: !!b.release,
      });
    }
    if (page === "questions")
      return void save("question", {
        ...b,
        id: key,
        answers: Array.from("ABCD", (k) => b[k]),
        practice: !!b.practice,
      });
    if (adminTab && !id)
      return void save("admins/create", {
        ...b,
        approveAdmin: b.approveAdmin === "on",
      });
    void save(usersPage ? "user" : "category", { ...b, id: key });
  }
  function request(action: Pending | null) {
    err("");
    ask(action);
  }
  const list: {
    id: string;
    title: string;
    sub: string;
    kind?: string;
    categoryId?: string;
    email?: string;
    disabled?: boolean;
    canShare?: boolean;
  }[] =
    page === "questions"
      ? s.questions.map((a) => ({
          id: a.id,
          title: a.content,
          categoryId: a.category_id,
          kind: a.practice_eligible ? "practice" : "exam",
          sub:
            (s.categories.find((x) => x.id === a.category_id)?.name || "") +
            (a.practice_eligible ? " · Ôn luyện" : " · Kiểm tra"),
        }))
      : page === "categories"
        ? s.categories.map((a) => ({
            id: a.id,
            title: a.name,
            sub: a.description,
          }))
        : page === "users"
          ? s.users.map((a) => ({
              id: a.id,
              title: a.display_name,
              kind: a.role,
              disabled: a.status === "disabled",
              sub: a.student_code || a.email || "",
              email: /^csm-[a-f0-9]{24}@example\.com$/.test(a.email ?? "")
                ? ""
                : a.email,
            }))
          : s.exams.map((a) => ({
              canShare: canShare(a),
              id: a.id,
              title: a.title,
              sub:
                a.status === "draft"
                  ? "Bản nháp"
                  : a.status === "closed" || Date.parse(a.end_at) <= now
                    ? "Đã đóng"
                    : "Đã xuất bản · " + a.join_code,
            }));
  const term = normalize(search);
  const matches = list.filter(
    (a) =>
      (!category || ("categoryId" in a && a.categoryId === category)) &&
      normalize(
        a.title + " " + a.sub + ("email" in a ? " " + (a.email ?? "") : ""),
      ).includes(term),
  );
  const rows = matches.filter((a) =>
    usersPage
      ? "kind" in a && a.kind === role
      : kind === "all" || ("kind" in a && a.kind === kind),
  );
  return (
    <section
      className={
        usersPage
          ? "panel question-bank user-bank"
          : page === "questions"
            ? "panel question-bank"
            : "panel stack"
      }
    >
      <div className="admin-tools">
        <div className="admin-search">
          <Search aria-hidden="true" />
          <input
            ref={searchBox}
            type="search"
            placeholder={
              usersPage ? "Tìm tài khoản…" : "Tìm " + names[page] + "…"
            }
            aria-label="Tìm kiếm"
            value={search}
            onChange={(e) => {
              filter(e.target.value);
              jump(0);
            }}
          />
          {search && (
            <button
              aria-label="Xóa từ khóa"
              onClick={() => {
                filter("");
                jump(0);
                searchBox.current?.focus();
              }}
            >
              <X />
            </button>
          )}
        </div>
        {page === "questions" && (
          <>
            <QuestionGuide />
            <ExcelImport hasCategories={s.categories.length > 0} />
          </>
        )}
        {usersPage && (
          <>
            <QuestionGuide accounts={role} />
            <ExcelImport key={role} resource={adminTab ? "admins" : "users"} />
          </>
        )}
        <Button className="add-item" onClick={() => dialog("edit")}>
          {usersPage ? <UserPlus /> : <Plus />}
          Thêm {adminTab ? "quản trị viên" : names[page]}
        </Button>
      </div>
      {usersPage && (
        <div className="question-filters user-tabs">
          <div role="tablist" aria-label="Vai trò tài khoản">
            {(["student", "admin"] as const).map((key) => {
              const active = key === role;
              return (
                <button
                  key={key}
                  type="button"
                  id={"tab-" + key}
                  role="tab"
                  aria-selected={active}
                  tabIndex={active ? 0 : -1}
                  aria-controls="account-panel"
                  onKeyDown={(e) => {
                    if (
                      ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
                    ) {
                      e.preventDefault();
                      const next =
                        e.key === "Home"
                          ? "student"
                          : e.key === "End"
                            ? "admin"
                            : adminTab
                              ? "student"
                              : "admin";
                      const target = document.getElementById("tab-" + next);
                      target?.focus();
                      target?.click();
                    }
                  }}
                  onClick={() => {
                    if (active) return;
                    setRole(key);
                    jump(0);
                    filter("");
                    err("");
                    window.history.replaceState(
                      null,
                      "",
                      key === "admin"
                        ? "/admin/users?role=admin"
                        : "/admin/users",
                    );
                  }}
                >
                  {key === "admin" ? <ShieldCheck /> : <Users />}
                  {key === "admin" ? "Quản trị viên" : "Học viên"}
                  <span>{s.users.filter((u) => u.role === key).length}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {page === "questions" && (
        <div className="question-filters">
          <div role="group" aria-label="Loại câu hỏi">
            {Object.entries({
              all: "Tất cả",
              practice: "Ôn luyện",
              exam: "Kiểm tra",
            }).map(([value, label]) => (
              <button
                key={value}
                aria-pressed={value === kind}
                onClick={() => {
                  setKind(value);
                  jump(0);
                }}
              >
                {label}
                <span>
                  {value === "all"
                    ? matches.length
                    : matches.filter((a) => "kind" in a && a.kind === value)
                        .length}
                </span>
              </button>
            ))}
          </div>
          <label>
            <ListFilter />
            <select
              aria-label="Lọc theo danh mục"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                jump(0);
              }}
            >
              <option value="">Tất cả danh mục</option>
              {s.categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      {pending && (
        <ConfirmDialog
          {...pending}
          busy={busy}
          error={error}
          onCancel={() => request(null)}
          onConfirm={() => save(pending.op, { id: pending.id })}
        />
      )}
      {notice && <p role="status">{notice}</p>}
      {!mode && !pending && error && <p role="alert">{error}</p>}

      <div
        className={usersPage ? "account-list" : "contents"}
        role={usersPage ? "tabpanel" : undefined}
        id={usersPage ? "account-panel" : undefined}
        aria-labelledby={usersPage ? "tab-" + role : undefined}
      >
        {!rows.length && (
          <p className="py-6">
            Chưa có dữ liệu phù hợp.{" "}
            {page === "questions" && (
              <button
                onClick={() => {
                  setCategory("");
                  setKind("all");
                  filter("");
                  jump(0);
                }}
              >
                Xóa bộ lọc
              </button>
            )}
          </p>
        )}
        {rows.slice(p * 8, p * 8 + 8).map((a) => (
          <div className="row item flex-wrap" key={a.id}>
            {usersPage && "disabled" in a ? (
              <div className="account-person">
                <span
                  className={"account-avatar" + (adminTab ? " is-admin" : "")}
                >
                  {adminTab ? (
                    <ShieldCheck />
                  ) : (
                    a.title
                      .split(/\s+/)
                      .slice(-2)
                      .map((v) => v[0])
                      .join("")
                      .toUpperCase()
                  )}
                </span>
                <div>
                  <div className="account-name">
                    {a.title}
                    <span className={"badge" + (a.disabled ? " neutral" : "")}>
                      {a.disabled ? "Đã khóa" : "Hoạt động"}
                    </span>
                  </div>
                  <small>
                    {a.sub}
                    {a.email && a.email !== a.sub ? " · " + a.email : ""}
                  </small>
                </div>
              </div>
            ) : (
              <div>
                {a.title}
                <small>{a.sub}</small>
              </div>
            )}
            <div
              className={
                page === "questions"
                  ? "question-actions"
                  : page === "exams"
                    ? "exam-actions"
                    : usersPage
                      ? "account-actions"
                      : "flex flex-wrap gap-4"
              }
            >
              {usersPage && "disabled" in a ? (
                <>
                  {a.id !== s.user.id && (
                    <button
                      onClick={() =>
                        request({
                          op: "toggle",
                          id: a.id,
                          subject: a.title,
                          title: a.disabled
                            ? "Mở khóa tài khoản?"
                            : "Khóa tài khoản?",
                          action: a.disabled ? "Mở khóa" : "Khóa",
                          detail: a.disabled
                            ? "Người dùng có thể đăng nhập trở lại."
                            : "Các phiên đăng nhập của tài khoản này sẽ kết thúc.",
                        })
                      }
                    >
                      {a.disabled ? <LockKeyholeOpen /> : <LockKeyhole />}
                      {a.disabled ? "Mở khóa" : "Khóa"}
                    </button>
                  )}
                  <button onClick={() => dialog("edit", a.id)}>
                    <KeyRound />
                    Đặt mật khẩu
                  </button>
                </>
              ) : page === "exams" ? (
                <>
                  {a.sub === "Bản nháp" ? (
                    <>
                      <button onClick={() => dialog("edit", a.id)} title="Sửa">
                        <Pencil />
                        <span>Sửa</span>
                      </button>
                      <button
                        onClick={() =>
                          request({
                            op: "publish",
                            id: a.id,
                            subject: a.title,
                            title: "Xuất bản đề kiểm tra?",
                            action: "Xuất bản",
                            detail:
                              "Sau khi xuất bản, bạn cần nhân bản đề nếu muốn thay đổi cấu hình.",
                          })
                        }
                      >
                        <Send />
                        Xuất bản
                      </button>
                      <button
                        onClick={() =>
                          request({
                            op: "deleteExam",
                            id: a.id,
                            subject: a.title,
                            title: "Xóa đề kiểm tra?",
                            action: "Xóa đề",
                            danger: true,
                            detail: "Bản nháp này sẽ bị xóa vĩnh viễn.",
                          })
                        }
                      >
                        <Trash2 />
                        Xóa
                      </button>
                    </>
                  ) : (
                    "canShare" in a &&
                    a.canShare && (
                      <button
                        className="qr-open"
                        aria-haspopup="dialog"
                        onClick={() => dialog("qr", a.id)}
                      >
                        <QrCode />
                        Mã QR
                      </button>
                    )
                  )}
                  <button onClick={() => dialog("clone", a.id)}>
                    <CopyPlus />
                    Nhân bản
                  </button>
                </>
              ) : (
                <>
                  <button onClick={() => dialog("edit", a.id)} title="Sửa">
                    <Pencil />
                    <span>Sửa</span>
                  </button>
                  <button
                    className="remove-item"
                    title="Xóa"
                    onClick={() =>
                      request({
                        op: page === "questions" ? "archive" : "deleteCategory",
                        id: a.id,
                        subject: a.title,
                        title: "Xóa " + names[page] + "?",
                        action: "Xóa " + names[page],
                        danger: true,
                        detail:
                          page === "questions"
                            ? "Câu hỏi sẽ được lưu trữ và không còn trong danh sách. Các đề đã xuất bản vẫn giữ nguyên."
                            : "Danh mục này sẽ bị xóa nếu chưa được sử dụng.",
                      })
                    }
                  >
                    <Trash2 />
                    <span>Xóa</span>
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="row">
        <button disabled={!p} onClick={() => jump(p - 1)}>
          Trang trước
        </button>
        {p + 1} / {Math.max(1, Math.ceil(rows.length / 8))}
        <button
          disabled={(p + 1) * 8 >= rows.length}
          onClick={() => jump(p + 1)}
        >
          Trang sau
        </button>
      </div>
      {mode === "qr" && (
        <ExamQr
          selected={id}
          now={now}
          exams={s.exams.filter(canShare)}
          onClose={() => dialog()}
        />
      )}
      {mode && mode !== "qr" && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => dialog()}
          className="panel"
        >
          <form className="stack" onSubmit={submit}>
            <div className="row">
              <h2>
                {usersPage
                  ? id
                    ? "Đặt lại mật khẩu"
                    : adminTab
                      ? "Thêm quản trị viên"
                      : "Thêm học viên"
                  : (mode === "clone"
                      ? "Nhân bản "
                      : id
                        ? "Cập nhật "
                        : "Thêm ") + names[page]}
              </h2>
              <button type="button" aria-label="Đóng" onClick={() => dialog()}>
                <X />
              </button>
            </div>
            {page === "categories" ? (
              <>
                <label>
                  Tên danh mục
                  <input required name="name" defaultValue={cat?.name} />
                </label>
                <label>
                  Mô tả
                  <textarea
                    name="description"
                    defaultValue={cat?.description}
                  />
                </label>
              </>
            ) : page === "users" ? (
              <>
                {!id && (
                  <>
                    <label>
                      {adminTab ? "Tên quản trị viên" : "Tên học viên"}
                      <input name="name" required />
                    </label>
                    {!adminTab && (
                      <label>
                        Mã chiến sĩ mới
                        <input
                          name="student_code"
                          minLength={4}
                          maxLength={32}
                          placeholder="Để trống để cấp mã tự động"
                        />
                        <small>
                          4–32 ký tự gồm chữ, số, dấu gạch ngang hoặc gạch dưới.
                        </small>
                      </label>
                    )}
                    <label>
                      {adminTab ? "Email quản trị" : "Email (không bắt buộc)"}
                      <input type="email" name="email" required={adminTab} />
                    </label>
                    {adminTab && (
                      <label className="role-confirm">
                        <input type="checkbox" name="approveAdmin" required />{" "}
                        Tôi xác nhận cấp quyền quản trị cho tài khoản này.
                      </label>
                    )}
                  </>
                )}
                <label>
                  Mật khẩu mới (từ 12 ký tự)
                  <input
                    name="password"
                    type="password"
                    required
                    minLength={12}
                    maxLength={72}
                    autoComplete="new-password"
                  />
                </label>
              </>
            ) : page === "questions" ? (
              <>
                <label>
                  Danh mục
                  <select
                    name="category_id"
                    required
                    defaultValue={q?.category_id}
                  >
                    {s.categories.map((c) => (
                      <option value={c.id} key={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Nội dung
                  <textarea required name="content" defaultValue={q?.content} />
                </label>
                {Array.from("ABCD", (k, i) => (
                  <label key={k}>
                    Lựa chọn {k}
                    <input
                      name={k}
                      required
                      defaultValue={q?.options[i].text}
                    />
                  </label>
                ))}
                <label>
                  Đáp án đúng
                  <select name="key" defaultValue={q?.correct_option_id}>
                    {Array.from("ABCD", (k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Giải thích
                  <textarea name="explanation" defaultValue={q?.explanation} />
                </label>
                <label>
                  <input
                    type="checkbox"
                    name="practice"
                    defaultChecked={q?.practice_eligible}
                  />{" "}
                  Chỉ dùng cho ôn luyện
                </label>
                {q && <p>Bản cũ được lưu trữ để giữ nguyên đề đã xuất bản.</p>}
              </>
            ) : (
              <ExamFields
                exam={exam}
                clone={mode === "clone"}
                categories={s.categories}
                questions={s.questions}
              />
            )}
            {error && <p role="alert">{error}</p>}
            <Button disabled={busy}>{busy ? "Đang xử lý…" : "Lưu"}</Button>
          </form>
        </dialog>
      )}
    </section>
  );
}
