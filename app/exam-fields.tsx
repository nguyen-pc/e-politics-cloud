import { useEffect, useRef, useState } from "react";
import { ChevronRight, FolderOpen, Check, X } from "lucide-react";
import { Button, type Category, type Exam, type Question } from "./ui";
import "./exam-fields.css";

type Group = { category: Category; questions: Question[] };
function groupQuestions(categories: Category[], questions: Question[]) {
  const byCategory = new Map<string, Question[]>();
  for (const question of questions) {
    if (question.practice_eligible) continue;
    const items = byCategory.get(question.category_id) ?? [];
    items.push(question);
    byCategory.set(question.category_id, items);
  }
  return categories
    .map((category) => ({
      category,
      questions: byCategory.get(category.id) ?? [],
    }))
    .filter((group) => group.questions.length);
}

function CategoryPicker({
  group,
  selected,
  onCancel,
  onApply,
}: {
  group: Group;
  selected: Set<string>;
  onCancel: () => void;
  onApply: (choices: Set<string>) => void;
}) {
  const { category, questions } = group;
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(
    () => new Set(questions.filter((q) => selected.has(q.id)).map((q) => q.id)),
  );
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const all = draft.size === questions.length;
  function toggle(id: string) {
    setDraft((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function close(apply: boolean) {
    dialog.current?.close();
    if (apply) onApply(draft);
    else onCancel();
  }
  return (
    <dialog
      className="panel category-picker"
      ref={dialog}
      aria-labelledby="category-heading"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close(false);
      }}
    >
      <div className="picker-body">
        <div className="picker-heading">
          <span className="folder-mark">
            <FolderOpen />
          </span>
          <div>
            <small>Chọn câu hỏi</small>
            <h2 id="category-heading">{category.name}</h2>
          </div>
          <button
            type="button"
            aria-label="Đóng danh mục"
            onClick={() => close(false)}
          >
            <X />
          </button>
        </div>
        <div className="picker-all">
          <label>
            <input
              type="checkbox"
              checked={all}
              ref={(el) => {
                if (el) el.indeterminate = !all && draft.size > 0;
              }}
              onChange={(e) =>
                setDraft(
                  new Set(e.target.checked ? questions.map((q) => q.id) : []),
                )
              }
            />
            Chọn tất cả
          </label>
          <span role="status">
            {draft.size}/{questions.length} đã chọn
          </span>
        </div>
        <div className="picker-questions">
          {questions.map((q) => (
            <label key={q.id}>
              <input
                type="checkbox"
                checked={draft.has(q.id)}
                onChange={() => toggle(q.id)}
              />
              <span>{q.content}</span>
            </label>
          ))}
        </div>
        <div className="picker-footer">
          <Button
            type="button"
            className="outlineBtn"
            onClick={() => close(false)}
          >
            Hủy
          </Button>
          <Button type="button" onClick={() => close(true)}>
            <Check />
            Áp dụng
          </Button>
        </div>
      </div>
    </dialog>
  );
}

const local = (d: Date) =>
  new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
export default function ExamFields({
  categories,
  questions,
  exam,
  clone,
}: {
  categories: Category[];
  questions: Question[];
  exam?: Exam;
  clone: boolean;
}) {
  const groups = groupQuestions(categories, questions);
  const [group, setGroup] = useState<Group | null>(null);
  const [selected, setSelected] = useState(() => {
    const pool = new Set(exam?.pool);
    return new Set(
      groups.flatMap((g) =>
        g.questions.filter((q) => pool.has(q.id)).map((q) => q.id),
      ),
    );
  });
  const [mode, setMode] = useState(exam?.mode ?? "fixed");
  const [count, setCount] = useState(String(exam?.question_count ?? 1));
  const [start] = useState(() =>
    local(exam && !clone ? new Date(exam.start_at) : new Date()),
  );
  const [end] = useState(() =>
    local(
      exam && !clone ? new Date(exam.end_at) : new Date(Date.now() + 86400000),
    ),
  );
  const fixed = mode === "fixed";
  const limit = fixed ? 200 : 2000;
  function apply(choices: Set<string>) {
    if (!group) return;
    const next = new Set(selected);
    for (const question of group.questions) next.delete(question.id);
    for (const id of choices) next.add(id);
    setSelected(next);
    setGroup(null);
  }
  return (
    <>
      <label>
        Tên đề
        <input required name="title" defaultValue={exam?.title} />
      </label>
      <div className="exam-pair">
        <label>
          Cách chọn
          <select
            name="mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="fixed">Cố định</option>
            <option value="random">Ngẫu nhiên</option>
          </select>
        </label>
        <label>
          Số câu
          <input
            type="number"
            name="count"
            min={1}
            max={200}
            required
            readOnly={fixed && selected.size > 0}
            value={fixed && selected.size ? selected.size : count}
            onChange={(e) => setCount(e.target.value)}
          />
        </label>
        <label>
          Thời gian (phút)
          <input
            name="minutes"
            required
            type="number"
            min={1}
            defaultValue={exam?.duration_minutes ?? 15}
          />
        </label>
        <label>
          Điểm đạt
          <input
            name="pass"
            required
            type="number"
            min={0}
            max={10}
            step=".01"
            defaultValue={exam?.passing_score ?? 5}
          />
        </label>
      </div>
      <label>
        Mở lúc
        <input
          type="datetime-local"
          required
          name="start"
          defaultValue={start}
        />
      </label>
      <label>
        Đóng lúc
        <input type="datetime-local" required name="end" defaultValue={end} />
      </label>
      <label>
        <input
          type="checkbox"
          name="release"
          defaultChecked={exam?.release_results ?? true}
        />{" "}
        Công bố điểm sau khi nộp
      </label>
      <section className="exam-pool">
        <div className="row">
          <b>Chọn câu hỏi cho đề</b>
          <span className="pool-total" role="status">
            Đã chọn {selected.size} câu
          </span>
        </div>
        <p>
          {fixed
            ? "Số câu của đề cố định tự cập nhật theo lựa chọn."
            : "Đề sẽ lấy ngẫu nhiên " +
              (count || 0) +
              " câu từ các danh mục đã chọn."}
        </p>
        {!groups.length && (
          <p>
            Chưa có câu hỏi kiểm tra. Hãy thêm câu hỏi không đánh dấu ôn luyện.
          </p>
        )}
        {groups.map((g) => {
          const n = g.questions.filter((q) => selected.has(q.id)).length;
          return (
            <button
              key={g.category.id}
              type="button"
              className="pool-group"
              aria-haspopup="dialog"
              onClick={() => setGroup(g)}
            >
              <span className="folder-mark">
                <FolderOpen />
              </span>
              <span className="pool-name">{g.category.name}</span>
              <span className={n ? "pool-count chosen" : "pool-count"}>
                {n}/{g.questions.length}
              </span>
              <ChevronRight className="pool-arrow" />
            </button>
          );
        })}
        {Array.from(selected, (id) => (
          <input key={id} type="hidden" name="pool" value={id} />
        ))}
        {selected.size > limit && (
          <p role="alert">
            Vượt giới hạn {limit} câu. Vui lòng bỏ chọn bớt câu hỏi.
          </p>
        )}
        {!fixed && selected.size < Number(count) && (
          <p>
            Cần chọn thêm {Number(count) - selected.size} câu trước khi xuất
            bản.
          </p>
        )}
      </section>
      {group && (
        <CategoryPicker
          group={group}
          selected={selected}
          onCancel={() => setGroup(null)}
          onApply={apply}
        />
      )}
    </>
  );
}
