import { useState, useEffect, useRef, useCallback } from "react";
import {
  ArrowLeft,
  Eye,
  Cloud,
  FileText,
  Settings2,
  ChartNoAxesColumn,
  Plus,
  LibraryBig,
  Send,
  Save,
  ChevronDown,
  CopyPlus,
  Trash2,
  GripVertical,
  ArrowUp,
  ArrowDown,
  Check,
  Lightbulb,
  ChevronsDownUp,
} from "lucide-react";
import {
  type Draft,
  type Card,
  issues,
  cardError,
  blankCard,
  normalize,
} from "@/lib/exam-draft";
import { type State, type Exam, Button, api } from "./ui";
import { ConfirmDialog } from "./confirm-dialog";
import { ExamPreview } from "./exam-preview";
import { ExamBank, SaveToBank } from "./exam-bank";
import { AnswerFields } from "./answer-fields";
import ExcelImport from "./question-import";
import { EditorSettings, EditorOverview } from "./editor-settings";
import "./exam-editor.css";

const home = "/admin/exams";
function initial(exam?: Exam, cards: Card[] = []): Draft {
  const start = new Date();
  start.setSeconds(0, 0);
  return {
    title: exam?.title || "",
    description: "",
    cards,
    mode: exam?.mode === "random" ? "random" : "fixed",
    count: exam?.question_count || 1,
    minutes: exam?.duration_minutes || 15,
    pass: Number(exam?.passing_score ?? 5),
    start: exam?.start_at || start.toISOString(),
    end: exam?.end_at || new Date(+start + 86400000).toISOString(),
    release: exam?.release_results ?? true,
    showAnswers: false,
    shuffle: exam?.mode === "random",
    mixOptions: true,
    paperCodes: true,
    monitor: true,
    limit: 2,
    autoSubmit: true,
  };
}
type Seed = { draft: Draft; id: string; revision: number };
export default function ExamEditor({
  s,
  source,
  clone,
}: {
  s: State;
  source: string;
  clone: boolean;
}) {
  const [seed, set] = useState<Seed>(),
    [error, err] = useState("");
  useEffect(() => {
    let live = true;
    async function load() {
      const existing = s.exams.find((e) => e.id === source);
      if (
        source !== "new" &&
        (!existing || (!clone && existing.status !== "draft"))
      )
        throw Error("Đề không tồn tại hoặc đã xuất bản.");
      const data = existing ? await api("editor/open", { id: source }) : null;
      if (!live) return;
      const draft: Draft = data?.editor ?? initial(existing, data?.cards);
      if (clone) {
        draft.title = ("Bản sao · " + draft.title).slice(0, 2000);
        const dates = initial();
        draft.start = dates.start;
        draft.end = dates.end;
      }
      set({
        draft,
        revision: !clone && existing ? data.revision : -1,
        id: !clone && existing ? source : crypto.randomUUID(),
      });
    }
    load().catch((e) => {
      if (live) err(e.message);
    });
    return () => {
      live = false;
    };
  }, [s, source, clone]);
  if (!seed)
    return (
      <div className="panel stack">
        {error || "Đang mở trình soạn đề…"}
        <a href={home}>Quay lại danh sách</a>
      </div>
    );
  return <Builder s={s} seed={seed} clone={clone} />;
}
function Builder({ s, seed, clone }: { s: State; seed: Seed; clone: boolean }) {
  const [d, set] = useState(seed.draft),
    [tab, select] = useState(0);
  const [bank, setBank] = useState(s.questions),
    [cats, setCats] = useState(s.categories);
  const [folded, fold] = useState(
    () => new Set(seed.draft.cards.slice(1).map((c) => c.id)),
  );
  const [modal, open] = useState(""),
    [target, focus] = useState("");
  const [status, notify] = useState(
    clone ? "Chưa lưu bản sao" : seed.revision < 0 ? "Bản nháp mới" : "Đã lưu",
  );
  const [error, err] = useState(""),
    [busy, lock] = useState(false);
  const [now, clock] = useState(() => Date.now());
  const revision = useRef(seed.revision),
    last = useRef<Draft | null>(clone ? null : seed.draft);
  const queue = useRef(Promise.resolve()),
    finished = useRef(false);
  const errors = issues(d, now);
  const cards = d.cards;
  const chosen = cards.find((c) => c.id === target);
  const expanded = cards.every((card) => !folded.has(card.id));
  const count = d.mode === "fixed" ? cards.length : d.count;
  useEffect(() => {
    const timer = setInterval(() => clock(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const persist = useCallback(
    (draft: Draft, action: "save" | "auto" | "publish" | "back") => {
      const publish = action === "publish",
        leave = action === "back";
      if (action !== "auto") lock(true);
      queue.current = queue.current
        .then(async () => {
          if (finished.current) return;
          if (!publish && action !== "save" && draft === last.current) {
            if (leave) location.assign(home);
            return;
          }
          notify("Đang lưu…");
          err("");
          const result = await api("editor/save", {
            id: seed.id,
            revision: revision.current,
            editor: draft,
            publish,
          });
          last.current = draft;
          revision.current = result.revision;
          if (publish || leave) {
            finished.current = true;
            location.assign(home);
            return;
          }
          history.replaceState(history.state, "", home + "?edit=" + seed.id);
          notify(
            "Đã lưu lúc " +
              new Date().toLocaleTimeString("vi-VN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              }),
          );
        })
        .catch((e) => {
          err(e.message);
          notify("Chưa lưu được");
          if (publish) open("");
        })
        .finally(() => {
          if (action !== "auto") lock(false);
        });
    },
    [seed.id],
  );
  useEffect(() => {
    if (busy || last.current === d) return;
    const timer = setTimeout(() => persist(d, "auto"), 900);
    const warn = (event: BeforeUnloadEvent) => {
      if (last.current !== d) {
        event.preventDefault();
        event.returnValue = true;
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("beforeunload", warn);
    };
  }, [d, persist, busy]);
  function change(p: Partial<Draft>) {
    set({ ...d, ...p });
    notify("Có thay đổi");
    err("");
  }
  function patch(id: string, p: Partial<Card>) {
    change({ cards: cards.map((c) => (c.id === id ? { ...c, ...p } : c)) });
  }
  function insert(newCards: Card[], at = cards.length, allowDuplicate = false) {
    if (cards.length + newCards.length > 2000)
      throw Error("Kho của mỗi đề tối đa 2.000 câu.");
    const seen = new Set(cards.map((c) => normalize(c.content)));
    for (const card of newCards) {
      const key = normalize(card.content);
      if (!allowDuplicate && key && seen.has(key))
        throw Error(
          "Trùng câu hỏi “" +
            card.content.slice(0, 68) +
            "”. Hãy bỏ câu trùng trước khi thêm.",
        );
      seen.add(key);
    }
    const next = cards.slice();
    next.splice(at, 0, ...newCards);
    change({ cards: next });
    if (newCards.length > 1)
      fold(new Set([...folded, ...newCards.slice(1).map((c) => c.id)]));
    requestAnimationFrame(() =>
      document
        .getElementById(newCards[0].id)
        ?.scrollIntoView({ block: "center" }),
    );
  }
  function move(from: number, to: number) {
    if (from < 0 || from === to || to < 0 || to >= cards.length) return;
    const next = cards.slice();
    next.splice(to, 0, ...next.splice(from, 1));
    change({ cards: next });
  }
  function toggle(id: string) {
    const next = new Set(folded);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    fold(next);
  }
  function show(id: string, m: string) {
    focus(id);
    open(m);
  }
  function close() {
    open("");
  }
  return (
    <div className="editor">
      <div className="ed-bar">
        <button
          title="Danh sách đề"
          disabled={busy}
          onClick={() => persist(d, "back")}
        >
          <ArrowLeft />
          Danh sách đề
        </button>
        <span role="status" className="ed-inline">
          <Cloud size={17} />
          {status}
        </span>
        <button
          title="Xem trước"
          disabled={!cards.length}
          onClick={() => open("preview")}
        >
          <Eye />
          Xem trước
        </button>
        <Button
          disabled={busy}
          className="outlineBtn"
          onClick={() => persist(d, "save")}
        >
          <Save />
          Lưu nháp
        </Button>
        <Button
          disabled={busy}
          onClick={() => {
            if (errors.length) select(2);
            else open("publish");
          }}
        >
          <Send />
          Xuất bản
        </Button>
      </div>
      {error && (
        <div role="alert">
          {error} <button onClick={() => persist(d, "save")}>Thử lại</button>
        </div>
      )}
      <div className="ed-tabs">
        {[
          ["Câu hỏi", FileText],
          ["Cài đặt", Settings2],
          ["Tổng quan", ChartNoAxesColumn],
        ].map(([title, Icon], i) => (
          <button key={i} aria-pressed={tab === i} onClick={() => select(i)}>
            <Icon />
            {String(title)}
            {i === 0 && <span>{cards.length}</span>}
          </button>
        ))}
      </div>
      <fieldset disabled={busy} className="ed-work">
        {tab === 0 ? (
          <>
            <div className="ed-main">
              <section className="panel ed-title">
                <span className="ed-eyebrow">
                  Bài kiểm tra · {count} câu · {d.minutes} phút
                </span>
                <input
                  aria-label="Tên bài kiểm tra"
                  maxLength={2000}
                  value={d.title}
                  placeholder="Đặt tên bài kiểm tra"
                  onChange={(e) => change({ title: e.target.value })}
                />
                <textarea
                  aria-label="Mô tả"
                  maxLength={2000}
                  rows={2}
                  placeholder="Mô tả và hướng dẫn làm bài…"
                  value={d.description}
                  onChange={(e) => change({ description: e.target.value })}
                />
              </section>
              {cards.length > 0 && (
                <div className="row">
                  <b>{cards.length} câu đã soạn</b>
                  <button
                    onClick={() =>
                      fold(
                        expanded ? new Set(cards.map((c) => c.id)) : new Set(),
                      )
                    }
                  >
                    <ChevronsDownUp />
                    {expanded ? "Thu gọn tất cả" : "Mở tất cả"}
                  </button>
                </div>
              )}
              {!cards.length && (
                <div className="panel ed-empty">
                  <LibraryBig />
                  <h2>Thêm câu hỏi đầu tiên</h2>
                  <p>Tự soạn, chọn từ ngân hàng hoặc nhập tệp Excel.</p>
                </div>
              )}
              {cards.map((c, i) => {
                const bad = cardError(c),
                  collapsed = folded.has(c.id);
                const original = bank.find((q) => q.id === c.bankId);
                const same =
                  original &&
                  original.content === c.content.trim() &&
                  original.correct_option_id === c.key &&
                  (original.explanation || "") === c.explanation &&
                  original.options.length === c.answers.length &&
                  original.options.every(
                    (o, j) => o.text === c.answers[j].trim(),
                  );
                return (
                  <section
                    id={c.id}
                    className="panel ed-card"
                    key={c.id}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      move(
                        cards.findIndex(
                          (x) =>
                            x.id ===
                            e.dataTransfer.getData("application/x-exam-card"),
                        ),
                        i,
                      );
                    }}
                  >
                    <div className="ed-line">
                      <span
                        draggable
                        title="Kéo để sắp xếp"
                        onDragStart={(e) =>
                          e.dataTransfer.setData(
                            "application/x-exam-card",
                            c.id,
                          )
                        }
                      >
                        <GripVertical size={19} />
                      </span>
                      <button
                        className="ed-label"
                        onClick={() => toggle(c.id)}
                        aria-expanded={!collapsed}
                      >
                        <b>Câu {i + 1}</b>
                        <span>
                          {collapsed
                            ? c.content || "Chưa nhập nội dung"
                            : c.source === "bank"
                              ? "Ngân hàng"
                              : c.source === "excel"
                                ? "Excel"
                                : "Tự soạn"}
                        </span>
                      </button>
                      {bad ? (
                        <span className="ed-dot" title={bad}>
                          !
                        </span>
                      ) : (
                        <Check size={17} />
                      )}
                      <button
                        title="Đưa lên"
                        disabled={!i}
                        onClick={() => move(i, i - 1)}
                      >
                        <ArrowUp />
                      </button>
                      <button
                        title="Đưa xuống"
                        disabled={i === cards.length - 1}
                        onClick={() => move(i, i + 1)}
                      >
                        <ArrowDown />
                      </button>
                      <button
                        title={collapsed ? "Mở câu hỏi" : "Thu gọn"}
                        onClick={() => toggle(c.id)}
                      >
                        <ChevronDown
                          className={collapsed ? "" : "rotate-180"}
                        />
                      </button>
                    </div>
                    {!collapsed && (
                      <>
                        <textarea
                          className="ed-stem"
                          aria-label={"Nội dung câu " + (i + 1)}
                          placeholder="Nhập nội dung câu hỏi…"
                          maxLength={2000}
                          value={c.content}
                          onChange={(e) =>
                            patch(c.id, { content: e.target.value })
                          }
                        />
                        <AnswerFields
                          group={c.id}
                          value={c}
                          change={(next) => patch(c.id, next)}
                        />
                        <details open={c.explanation ? true : undefined}>
                          <summary>
                            <Lightbulb size={17} />
                            Giải thích đáp án
                          </summary>
                          <textarea
                            aria-label="Giải thích đáp án"
                            maxLength={2000}
                            value={c.explanation}
                            onChange={(e) =>
                              patch(c.id, { explanation: e.target.value })
                            }
                          />
                        </details>
                        <div className="ed-card-foot">
                          <button
                            title={bad || "Lưu bản sao vào ngân hàng"}
                            disabled={!!bad || !!same}
                            onClick={() => show(c.id, "bank-save")}
                          >
                            <LibraryBig />
                            {same
                              ? "Đã có trong ngân hàng"
                              : "Lưu vào ngân hàng"}
                          </button>
                          <button
                            title="Nhân bản câu hỏi"
                            disabled={cards.length >= 2000}
                            onClick={() =>
                              insert(
                                [
                                  {
                                    ...c,
                                    id: crypto.randomUUID(),
                                    source: "manual",
                                    bankId: undefined,
                                  },
                                ],
                                i + 1,
                                true,
                              )
                            }
                          >
                            <CopyPlus />
                            Nhân bản
                          </button>
                          <button
                            className="ed-remove"
                            title="Xóa câu hỏi"
                            onClick={() => show(c.id, "delete")}
                          >
                            <Trash2 />
                            Xóa
                          </button>
                        </div>
                      </>
                    )}
                  </section>
                );
              })}
              <div className="ed-actions">
                <Button
                  disabled={cards.length >= 2000}
                  onClick={() => insert([blankCard()])}
                >
                  <Plus />
                  Thêm câu hỏi
                </Button>
                <Button className="outlineBtn" onClick={() => open("bank")}>
                  <LibraryBig />
                  Chọn từ ngân hàng
                </Button>
              </div>
            </div>
            <div className="ed-tools" role="group" aria-label="Công cụ soạn đề">
              <button
                disabled={cards.length >= 2000}
                aria-label="Thêm câu hỏi"
                data-short="Thêm câu"
                title="Thêm câu hỏi"
                onClick={() => insert([blankCard()])}
              >
                <Plus />
                Thêm câu hỏi
              </button>
              <button
                aria-label="Chọn từ ngân hàng"
                data-short="Ngân hàng"
                title="Chọn từ ngân hàng"
                onClick={() => open("bank")}
              >
                <LibraryBig />
                Ngân hàng
              </button>
              <ExcelImport onCards={(newCards) => insert(newCards)} />
            </div>
          </>
        ) : tab === 1 ? (
          <EditorSettings d={d} change={change} />
        ) : (
          <EditorOverview d={d} errors={errors} select={select} />
        )}
      </fieldset>
      {modal === "preview" && <ExamPreview d={d} close={close} />}
      {modal === "bank" && (
        <ExamBank
          categories={cats}
          cards={cards}
          bank={bank}
          add={(a) => insert(a)}
          close={close}
        />
      )}
      {modal === "bank-save" && chosen && (
        <SaveToBank
          categories={cats}
          card={chosen}
          close={close}
          saved={(cat, q) => {
            if (!cats.some((c) => c.id === cat.id)) setCats([...cats, cat]);
            setBank([q, ...bank]);
            patch(chosen.id, { bankId: q.id });
            close();
          }}
        />
      )}
      {modal === "delete" && chosen && (
        <ConfirmDialog
          busy={busy}
          onCancel={close}
          onConfirm={() => {
            change({ cards: cards.filter((c) => c !== chosen) });
            close();
          }}
          title="Xóa câu khỏi đề?"
          detail="Câu trong ngân hàng vẫn được giữ nguyên."
          subject={chosen.content}
          action="Xóa câu"
          danger
        />
      )}
      {modal === "publish" && (
        <ConfirmDialog
          title="Xuất bản bài kiểm tra?"
          subject={d.title}
          detail={
            count +
            " câu · " +
            d.minutes +
            " phút. Sau khi xuất bản, chỉ có thể chỉnh sửa bằng cách nhân bản đề."
          }
          action="Xuất bản"
          busy={busy}
          onCancel={close}
          onConfirm={() => persist(d, "publish")}
        />
      )}
    </div>
  );
}
