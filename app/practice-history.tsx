import { useState, useEffect, type ReactNode } from "react";
import { BookOpen, ClipboardList, ChevronRight, ArrowLeft } from "lucide-react";
import { api, date, score, type Question } from "./ui";
import "./practice-history.css";

type Entry = {
  id: string;
  completed_at: string;
  topics: string[];
  correct: number;
  total: number;
};
type Review = Entry & { questions: Question[] };
const url = "/history?tab=practice";
function Summary({ entry }: { entry: Entry }) {
  return (
    <div className="ph-summary">
      <div>
        <b>{entry.topics.join(" · ")}</b>
        <small>
          {date(entry.completed_at)} lúc{" "}
          {new Date(entry.completed_at).toLocaleTimeString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
          })}
        </small>
      </div>
      <div>
        <strong>{score((entry.correct * 10) / entry.total)}/10</strong>
        <small>
          Đúng {entry.correct}/{entry.total} câu
        </small>
      </div>
    </div>
  );
}
export default function PracticeHistory({ children }: { children: ReactNode }) {
  const params = new URLSearchParams(location.search);
  const practice = params.get("tab") === "practice";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const id = params.get("id");
  const [list, setList] = useState<{ items: Entry[]; more: boolean }>();
  const [detail, setDetail] = useState<Review>();
  const [error, setError] = useState("");
  const [onlyWrong, filter] = useState(false);
  useEffect(() => {
    if (!practice) return;
    let live = true;
    api(
      "practice/history?" +
        (id ? "id=" + encodeURIComponent(id) : "page=" + page),
    )
      .then((data) => {
        if (live) {
          if (id) setDetail(data);
          else setList(data);
        }
      })
      .catch((e) => {
        if (live) setError(e.message);
      });
    return () => {
      live = false;
    };
  }, [practice, page, id]);
  return (
    <>
      <div className="ph-tabs">
        <a href="/history" aria-current={!practice ? "page" : undefined}>
          <ClipboardList size={18} />
          Kiểm tra
        </a>
        <a href={url} aria-current={practice ? "page" : undefined}>
          <BookOpen size={18} />
          Ôn luyện
        </a>
      </div>
      {!practice ? (
        children
      ) : (
        <div className="stack ph-view">
          {id && (
            <a
              className="inline-flex gap-2 items-center"
              href={url + "&page=" + page}
            >
              <ArrowLeft size={17} />
              Lịch sử ôn luyện
            </a>
          )}
          {error ? (
            <p role="alert">{error}</p>
          ) : !list && !detail ? (
            <p role="status">Đang tải lịch sử…</p>
          ) : null}
          {list && (
            <>
              <div className="row">
                <h2>Lịch sử ôn luyện</h2>
                <a href="/practice">Ôn luyện ngay</a>
              </div>
              {!list.items.length && (
                <p>
                  Chưa có lượt ôn luyện nào. Khi bạn trả lời hết các câu hỏi,
                  kết quả sẽ được lưu tại đây.
                </p>
              )}
              <div>
                {list.items.map((entry) => (
                  <a
                    className="ph-item"
                    key={entry.id}
                    href={url + "&page=" + page + "&id=" + entry.id}
                  >
                    <Summary entry={entry} />
                    <ChevronRight size={18} />
                  </a>
                ))}
              </div>
              {(page > 1 || list.more) && (
                <div className="row">
                  <span>
                    {page > 1 && (
                      <a href={url + "&page=" + (page - 1)}>Trang trước</a>
                    )}
                  </span>
                  Trang {page}
                  <span>
                    {list.more && (
                      <a href={url + "&page=" + (page + 1)}>Trang sau</a>
                    )}
                  </span>
                </div>
              )}
            </>
          )}
          {detail && (
            <>
              <Summary entry={detail} />
              {detail.correct < detail.total && (
                <label className="flex gap-2 items-center">
                  <input
                    type="checkbox"
                    checked={onlyWrong}
                    onChange={(e) => filter(e.target.checked)}
                  />
                  Chỉ xem câu sai ({detail.total - detail.correct})
                </label>
              )}
              {detail.questions.map((q, i) => {
                const good = q.selected_option_id === q.correct_option_id;
                if (onlyWrong && good) return null;
                const answer = (id: string | null) =>
                  q.options.find((o) => o.id === id)?.text;
                return (
                  <article className="ph-question" key={q.id}>
                    <div className="row">
                      <small>
                        Câu {i + 1} · {q.category_name}
                      </small>
                      <b className={good ? "" : "ph-wrong"}>
                        {good ? "Đúng" : "Sai"}
                      </b>
                    </div>
                    <h3>{q.content}</h3>
                    <p className={good ? "" : "ph-wrong"}>
                      Bạn chọn {q.selected_option_id}.{" "}
                      {answer(q.selected_option_id)}
                    </p>
                    {!good && (
                      <p>
                        Đáp án đúng là {q.correct_option_id}.{" "}
                        {answer(q.correct_option_id)}
                      </p>
                    )}
                    {q.explanation && <small>{q.explanation}</small>}
                  </article>
                );
              })}
              <a href="/practice">Tiếp tục ôn luyện</a>
            </>
          )}
        </div>
      )}
    </>
  );
}
