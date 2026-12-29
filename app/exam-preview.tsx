import { useState, type ReactNode } from "react";
import { choiceLabel } from "@/lib/choices";
import { X, Clock3, ChevronLeft, ChevronRight, Eye } from "lucide-react";
import type { Draft, Card } from "@/lib/exam-draft";
import { Button, api, type Option } from "./ui";

export function EditorDialog({
  title,
  close,
  children,
  side = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  side?: boolean;
}) {
  return (
    <dialog
      aria-label={title}
      className={"panel ed-dialog " + (side ? "ed-side" : "")}
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="row ed-heading">
        <h2>{title}</h2>
        <button type="button" aria-label="Đóng" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function shuffle<T>(arr: T[]) {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}
export function ExamPreview({ d, close }: { d: Draft; close: () => void }) {
  const [items] = useState(() => {
    const source =
      d.mode === "random"
        ? new Set(shuffle(d.cards).slice(0, d.count))
        : new Set(d.cards);
    const cards = d.cards.filter((c) => source.has(c));
    return (d.shuffle ? shuffle(cards) : cards).map((c) => ({
      ...c,
      answers: d.mixOptions ? shuffle(c.answers) : c.answers,
    }));
  });
  const [index, go] = useState(0);
  const [choices, set] = useState<Record<string, number>>({});
  const item = items[index];
  return (
    <EditorDialog title="Xem trước bài kiểm tra" close={close}>
      <div className="stack">
        <div className="row">
          <b>{d.title || "Đề chưa đặt tên"}</b>
          <span className="ed-inline">
            <Clock3 size={17} />
            {d.minutes} phút
          </span>
        </div>
        <p className="whitespace-pre-wrap">{d.description}</p>
        <small>Chế độ xem thử · Không tính giờ, không lưu kết quả</small>
        {item ? (
          <>
            <progress
              className="w-full"
              max={items.length}
              value={Object.keys(choices).length}
            />
            <b>
              Câu {index + 1}/{items.length} ·{" "}
              {item.content || "Chưa nhập nội dung"}
            </b>
            {item.answers.map((a, i) => (
              <label className="choice" key={i}>
                <input
                  type="radio"
                  name="preview"
                  checked={choices[item.id] === i}
                  onChange={() => set({ ...choices, [item.id]: i })}
                />
                {choiceLabel(i)}. {a || "…"}
              </label>
            ))}
            <div className="row">
              <button disabled={!index} onClick={() => go(index - 1)}>
                <ChevronLeft />
                Câu trước
              </button>
              {index + 1 === items.length ? (
                <Button onClick={close}>Kết thúc xem thử</Button>
              ) : (
                <Button onClick={() => go(index + 1)}>
                  Câu sau
                  <ChevronRight />
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {items.map((c, i) => (
                <button
                  key={c.id}
                  className={
                    "num " +
                    (choices[c.id] !== undefined ? "active " : "") +
                    (index === i ? "current" : "")
                  }
                  onClick={() => go(i)}
                >
                  {i + 1}
                </button>
              ))}
            </div>
          </>
        ) : (
          <p>Chưa có câu hỏi để xem trước.</p>
        )}
      </div>
    </EditorDialog>
  );
}
type Answer = {
  position: number;
  selected_option_id: string | null;
  question_snapshot: Pick<Card, "content" | "key" | "explanation"> & {
    options: Option[];
  };
};
export function ExamReview({ id }: { id: string }) {
  const [rows, set] = useState<Answer[]>(),
    [error, err] = useState("");
  return (
    <div>
      <button
        onClick={async () => {
          try {
            err("");
            set(await api("attempts/" + id + "/review", {}));
          } catch (e) {
            err((e as Error).message);
          }
        }}
      >
        <Eye />
        Xem đáp án
      </button>
      {error && <p role="alert">{error}</p>}
      {rows && (
        <EditorDialog
          title="Đáp án sau khi đóng đề"
          close={() => set(undefined)}
        >
          <div className="stack text-left">
            {rows.map(
              ({ position, selected_option_id, question_snapshot: q }) => (
                <div key={position}>
                  <b>
                    Câu {position}. {q.content}
                  </b>
                  {q.options.map((o, i) => (
                    <p
                      className={
                        q.key === o.id ? "font-semibold text-green-800" : ""
                      }
                      key={o.id}
                    >
                      {choiceLabel(i)}. {o.text} {q.key === o.id && "✓ Đúng"}{" "}
                      {selected_option_id === o.id && " · Bạn chọn"}
                    </p>
                  ))}
                  {!selected_option_id && <small>Bỏ trống</small>}
                  <small>{q.explanation}</small>
                </div>
              ),
            )}
          </div>
        </EditorDialog>
      )}
    </div>
  );
}
