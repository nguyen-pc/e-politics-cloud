import { useExamExits } from "./use-exam-exits";
import { choiceLabel } from "@/lib/choices";
import { ConfirmDialog } from "./confirm-dialog";
import { useEffect, useRef, useState } from "react";
import { Flag, Clock3, ChevronLeft, ChevronRight } from "lucide-react";
import { api, Button, type Question } from "./ui";
type Feedback = {
  correct: boolean;
  correct_option_id: string;
  explanation: string;
};
type Change = { questionId: string; optionId: string | null; flagged: boolean };
export default function Runner({
  aid,
  config,
}: {
  aid?: string;
  config?: { ids: string[]; count: number };
}) {
  const [priorExits, loadExits] = useState<string[] | null>(null);
  const [policy, configure] = useState({
    threshold: 3,
    auto: true,
    enabled: true,
  });
  const { threshold, auto, enabled } = policy;
  const exits = useExamExits(enabled ? aid : undefined, priorExits, threshold);
  const [confirming, ask] = useState(false);
  const [qs, set] = useState<Question[]>([]),
    [i, go] = useState(0),
    [title, name] = useState("Ôn luyện"),
    [feedback, show] = useState<Record<string, Feedback>>({}),
    [done, end] = useState(false),
    [remaining, time] = useState<number>(),
    [status, notify] = useState(""),
    [busy, lock] = useState(false);
  const practiceId = useRef<string | null>(null);
  const queue = useRef<Change[]>([]),
    sending = useRef(false);
  const url = "attempts/" + aid,
    key = "pending-" + aid;
  async function flush() {
    if (sending.current || !queue.current.length) return;
    sending.current = true;
    notify("Đang lưu…");
    try {
      while (queue.current.length) {
        await api(url + "/answers", queue.current[0]);
        queue.current.shift();
        localStorage.setItem(key, JSON.stringify(queue.current));
      }
      notify("Đã lưu");
    } catch {
      notify("Chưa lưu được · Đang thử lại");
    } finally {
      sending.current = false;
    }
  }
  useEffect(() => {
    let live = true,
      timer: ReturnType<typeof setInterval>;
    async function load() {
      const before = Date.now();
      const data = await api(config ? "practice" : url, config);
      if (!live) return;
      if (config) {
        if (config.ids.length > 1) name("Ôn luyện tổng hợp");
        if (!data.length) notify("Không có câu hỏi.");
        set(data);
        return;
      }
      if (data.status !== "in_progress") {
        localStorage.removeItem(key);
        location.replace("/results/" + aid);
        return;
      }
      name(
        data.title +
          (data.paper_number
            ? " · Mã đề " + String(data.paper_number).padStart(3, "0")
            : ""),
      );
      configure({
        threshold: data.exit_limit + 1,
        enabled: data.exit_limit !== null,
        auto: data.auto_submit,
      });
      loadExits(data.exit_events);
      queue.current = JSON.parse(localStorage.getItem(key) || "[]");
      for (const item of queue.current) {
        const q = data.questions.find(
          (v: Question) => v.id === item.questionId,
        );
        if (q)
          Object.assign(q, {
            selected_option_id: item.optionId,
            flagged: item.flagged,
          });
      }
      set(data.questions);
      const deadline =
        before + Date.parse(data.expires_at) - Date.parse(data.server_time);
      let checking = false;
      async function tick() {
        const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        time(left);
        if (left) {
          void flush();
          return;
        }
        if (checking) return;
        checking = true;
        try {
          const r = await api(url);
          if (r.status !== "in_progress") {
            localStorage.removeItem(key);
            location.replace("/results/" + aid);
          }
        } catch {
          notify("Hết giờ · Đang kết nối lại");
        } finally {
          checking = false;
        }
      }
      void tick();
      timer = setInterval(tick, 1000);
    }
    load().catch((e) => notify(e.message));
    return () => {
      live = false;
      clearInterval(timer);
    };
    // The route and practice settings remain fixed during each session.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aid, config]);
  const q = qs[i],
    answered = qs.filter((x) => x.selected_option_id).length,
    wrong = qs.filter((x) => !feedback[x.id]?.correct);
  async function select(optionId: string | null, flagged = false) {
    if (config) {
      if (busy || feedback[q.id]) return;
      lock(true);
      try {
        const finishing = answered + 1 === qs.length;
        if (finishing) practiceId.current ??= crypto.randomUUID();
        const r = await api("feedback", {
          id: q.id,
          choice: optionId,
          completion: finishing
            ? {
                id: practiceId.current,
                answers: qs.map((x) => ({
                  id: x.id,
                  choice: x === q ? optionId : x.selected_option_id,
                })),
              }
            : undefined,
        });
        show({ ...feedback, [q.id]: r });
        notify("");
      } catch (e) {
        notify((e as Error).message);
        return;
      } finally {
        lock(false);
      }
    } else {
      queue.current.push({ questionId: q.id, optionId, flagged });
      localStorage.setItem(key, JSON.stringify(queue.current));
      void flush();
    }
    set(
      qs.map((x) =>
        x === q ? { ...x, selected_option_id: optionId, flagged } : x,
      ),
    );
  }
  async function submit() {
    ask(false);
    await flush();
    if (queue.current.length) {
      notify("Vui lòng chờ lưu hết đáp án trước khi nộp.");
      return;
    }
    lock(true);
    try {
      await api(url + "/submit", {});
      loadExits(null);
      localStorage.removeItem(key);
      location.replace("/results/" + aid);
    } catch (e) {
      notify((e as Error).message);
      lock(false);
    }
  }
  if (!q)
    return (
      <div className="panel">
        {status || "Đang tải câu hỏi…"}
        {config && status && (
          <p>
            <a href="/practice">Chọn lại chủ đề</a>
          </p>
        )}
      </div>
    );
  if (aid && enabled && auto && exits.count >= threshold)
    return (
      <section className="panel stack" role="alert">
        <h2>Đã rời màn hình {threshold} lần</h2>
        <p>
          Đang gửi yêu cầu tự nộp bài. Nếu mất mạng, hãy giữ trang mở để hệ
          thống kết nối lại.
        </p>
      </section>
    );
  if (done)
    return (
      <div className="panel compact stack">
        <h2>Hoàn thành ôn luyện</h2>
        <p>
          Đúng {qs.length - wrong.length}/{qs.length} câu
        </p>
        {!!wrong.length && (
          <Button
            onClick={() => {
              set(wrong.map((x) => ({ ...x, selected_option_id: null })));
              go(0);
              practiceId.current = null;
              show({});
              end(false);
            }}
          >
            Làm lại câu sai
          </Button>
        )}
        <a href="/history?tab=practice">Xem lịch sử ôn luyện</a>
        <a href="/practice">Chọn chủ đề</a>
      </div>
    );
  const f = feedback[q.id];
  return (
    <>
      <section className="panel sticky top-0 z-10">
        <div className="row">
          <b>{title}</b>
          {remaining !== undefined && (
            <strong className="flex gap-2">
              <Clock3 />
              {Math.floor(remaining / 60)}:
              {String(remaining % 60).padStart(2, "0")}
            </strong>
          )}
        </div>
        <progress className="w-full" value={answered} max={qs.length} />
        <div className="row">
          <p>
            Đã trả lời {answered}/{qs.length}
          </p>
          <span aria-live="polite">{status}</span>
        </div>
        {aid && enabled && (
          <p
            role="status"
            className={exits.count ? "exam-warning" : "exam-notice"}
          >
            {exits.count
              ? "Cảnh báo · Đã rời màn hình " +
                exits.count +
                " / " +
                threshold +
                " lần. "
              : ""}
            {!auto
              ? "Chỉ ghi nhận số lần rời trang đến ngưỡng cảnh báo."
              : exits.count === threshold - 1
                ? "Rời trang thêm một lần sẽ tự nộp bài."
                : "Bài thi tự nộp khi rời màn hình lần thứ " + threshold + "."}
            {exits.pending ? " Đang đồng bộ…" : ""}
          </p>
        )}
      </section>
      <div className="columns">
        <section className="panel stack">
          <div className="row">
            <b>
              Câu {i + 1} / {qs.length}
            </b>
            {aid && (
              <button
                disabled={!remaining || busy}
                onClick={() => select(q.selected_option_id, !q.flagged)}
              >
                <Flag fill={q.flagged ? "gold" : "none"} />{" "}
                {q.flagged ? "Bỏ đánh dấu" : "Xem lại"}
              </button>
            )}
          </div>
          {config && q.category_name && <small>{q.category_name}</small>}
          <h2>{q.content}</h2>
          {q.options.map((o, j) => (
            <label
              className={
                "choice " + (f?.correct_option_id === o.id ? "good" : "")
              }
              key={q.id + o.id}
            >
              <input
                type="radio"
                name="option"
                disabled={busy || !!f || (!!aid && !remaining)}
                checked={q.selected_option_id === o.id}
                onChange={() => select(o.id, !!q.flagged)}
              />
              {choiceLabel(j)}. {o.text}
            </label>
          ))}
          {f && (
            <p role="status">
              {f.correct
                ? "Chính xác!"
                : "Chưa đúng. Đáp án đúng được tô xanh."}{" "}
              {f.explanation}
            </p>
          )}
          <div className="row">
            <button disabled={!i || busy} onClick={() => go(i - 1)}>
              <ChevronLeft />
              Câu trước
            </button>
            <Button
              disabled={i === qs.length - 1 || busy}
              onClick={() => go(i + 1)}
            >
              Câu sau
              <ChevronRight />
            </Button>
          </div>
        </section>
        <section className="panel stack">
          <b>Danh sách câu hỏi</b>
          <div className="flex flex-wrap gap-2">
            {qs.map((x, j) => (
              <button
                key={x.id}
                disabled={busy}
                className={
                  "num " +
                  (x.selected_option_id ? "active " : "") +
                  (x.flagged ? "flag " : "") +
                  (j === i ? "current" : "")
                }
                onClick={() => go(j)}
              >
                {j + 1}
              </button>
            ))}
          </div>
          <Button
            disabled={
              busy ||
              (aid ? !remaining || exits.pending : answered !== qs.length)
            }
            onClick={() => (config ? end(true) : ask(true))}
          >
            {aid ? "Nộp bài" : "Xem kết quả"}
          </Button>
        </section>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Nộp bài kiểm tra?"
          action="Nộp bài"
          busy={busy}
          onCancel={() => ask(false)}
          onConfirm={submit}
          detail={`Bạn đã trả lời ${answered}/${qs.length} câu. Sau khi nộp, bạn không thể thay đổi đáp án.`}
        />
      )}
    </>
  );
}
