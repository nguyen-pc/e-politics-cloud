import { useState } from "react";
import { ChevronRight, Search, LibraryBig } from "lucide-react";
import { type Card, normalize, searchText } from "@/lib/exam-draft";
import { Button, api, type Category, type Question } from "./ui";
import { EditorDialog } from "./exam-preview";

export function ExamBank({
  cards,
  bank,
  categories,
  close,
  add,
}: {
  cards: Card[];
  bank: Question[];
  categories: Category[];
  close: () => void;
  add: (a: Card[]) => void;
}) {
  const [filter, set] = useState(""),
    [group, pick] = useState(""),
    [selected, select] = useState(new Set<string>()),
    [err, error] = useState("");
  const used = new Set(cards.map((c) => normalize(c.content)));
  const ids = new Set(cards.map((c) => c.bankId));
  const available = bank.filter((q) => !q.practice_eligible);
  const visible = available.filter(
    (q) =>
      (!group || group === q.category_id) &&
      searchText(q.content).includes(searchText(filter)),
  );
  function disabled(q: Question) {
    return used.has(normalize(q.content)) || ids.has(q.id);
  }
  function toggle(items: Question[], checked: boolean) {
    const next = new Set(selected);
    for (const q of items)
      if (!disabled(q)) {
        if (checked) next.add(q.id);
        else next.delete(q.id);
      }
    select(next);
    error("");
  }
  const groups = categories
    .map((c) => ({ c, items: visible.filter((q) => q.category_id === c.id) }))
    .filter((g) => g.items.length);
  return (
    <EditorDialog title="Ngân hàng câu hỏi" close={close} side>
      <div className="ed-search">
        <Search size={18} />
        <input
          type="search"
          aria-label="Tìm câu hỏi"
          placeholder="Tìm câu hỏi…"
          value={filter}
          onChange={(e) => set(e.target.value)}
        />
      </div>
      <select
        aria-label="Lọc danh mục"
        value={group}
        onChange={(e) => pick(e.target.value)}
      >
        <option value="">Tất cả danh mục</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </select>
      <p className="ed-hint">
        Chỉ hiển thị câu kiểm tra. Bản sao trong đề có thể chỉnh sửa độc lập.
      </p>
      <div className="ed-pool">
        {!groups.length && <p>Không có câu kiểm tra phù hợp.</p>}
        {groups.map(({ c, items }, index) => {
          const eligible = items.filter((q) => !disabled(q)),
            count = eligible.filter((q) => selected.has(q.id)).length;
          return (
            <details key={c.id} open={index === 0 || !!filter}>
              <summary>
                <ChevronRight size={17} />
                {c.name}
                <small>
                  {count}/{items.length}
                </small>
              </summary>
              <label className="ed-all">
                <input
                  type="checkbox"
                  disabled={!eligible.length}
                  checked={!!eligible.length && count === eligible.length}
                  ref={(el) => {
                    if (el)
                      el.indeterminate = count > 0 && count < eligible.length;
                  }}
                  onChange={(e) => toggle(items, e.target.checked)}
                />
                Chọn tất cả trong nhóm
              </label>
              {items.map((q) => (
                <div className="ed-bank-row" key={q.id}>
                  <label>
                    <input
                      type="checkbox"
                      disabled={disabled(q)}
                      checked={disabled(q) || selected.has(q.id)}
                      onChange={(e) => toggle([q], e.target.checked)}
                    />
                    <span>
                      {q.content}
                      {disabled(q) && <small>Đã có trong đề</small>}
                    </span>
                  </label>
                  <details>
                    <summary>Xem đáp án</summary>
                    {q.options.map((o) => (
                      <p key={o.id}>
                        {o.id}. {o.text}
                        {q.correct_option_id === o.id ? " ✓" : ""}
                      </p>
                    ))}
                  </details>
                </div>
              ))}
            </details>
          );
        })}
      </div>
      {err && <p role="alert">{err}</p>}
      <div className="row ed-bank-bottom">
        <b>Đã chọn {selected.size} câu</b>
        <Button
          disabled={!selected.size}
          onClick={() => {
            try {
              add(
                available
                  .filter((q) => selected.has(q.id))
                  .map((q) => ({
                    id: crypto.randomUUID(),
                    source: "bank",
                    bankId: q.id,
                    content: q.content,
                    answers: q.options.map((o) => o.text),
                    key: q.correct_option_id as Card["key"],
                    explanation: q.explanation || "",
                  })),
              );
              close();
            } catch (e) {
              error((e as Error).message);
            }
          }}
        >
          Thêm vào đề
        </Button>
      </div>
    </EditorDialog>
  );
}

export function SaveToBank({
  card,
  categories,
  close,
  saved,
}: {
  card: Card;
  categories: Category[];
  close: () => void;
  saved: (c: Category, q: Question) => void;
}) {
  const [category, pick] = useState(categories[0]?.id || "new"),
    [name, set] = useState(""),
    [practice, mode] = useState(false),
    [busy, lock] = useState(false),
    [error, err] = useState("");
  return (
    <EditorDialog
      close={() => {
        if (!busy) close();
      }}
      title="Lưu vào ngân hàng câu hỏi"
    >
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          lock(true);
          try {
            const data = await api("editor/bank", {
              content: card.content,
              answers: card.answers,
              key: card.key,
              explanation: card.explanation,
              category_id: category,
              name: category === "new" ? name.trim() : undefined,
              practice,
            });
            saved(data.category, data.question);
          } catch (e) {
            err((e as Error).message);
            lock(false);
          }
        }}
      >
        <p>{card.content}</p>
        <label>
          Danh mục
          <select value={category} onChange={(e) => pick(e.target.value)}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
            <option value="new">＋ Tạo danh mục mới</option>
          </select>
        </label>
        {category === "new" && (
          <label>
            Tên danh mục
            <input
              required
              maxLength={150}
              value={name}
              onChange={(e) => set(e.target.value)}
            />
          </label>
        )}
        <label>
          Mục đích sử dụng
          <select
            value={practice ? "practice" : "exam"}
            onChange={(e) => mode(e.target.value === "practice")}
          >
            <option value="exam">Kiểm tra</option>
            <option value="practice">Ôn luyện</option>
          </select>
        </label>
        {practice && (
          <label className="ed-risk">
            <input type="checkbox" required /> Tôi hiểu học viên có thể xem đáp
            án câu này trước khi thi.
          </label>
        )}
        {error && <div role="alert">{error}</div>}
        <Button disabled={busy || (category === "new" && !name.trim())}>
          <LibraryBig />
          Lưu câu hỏi
        </Button>
      </form>
    </EditorDialog>
  );
}
