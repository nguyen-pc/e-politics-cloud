import { useState } from "react";
import {
  History,
  Landmark,
  Scale,
  Globe2,
  Minus,
  Plus,
  ArrowRight,
} from "lucide-react";
import Runner from "./runner";
import { Button, type Category } from "./ui";
import "./practice.css";

export default function Practice({ cats }: { cats: Category[] }) {
  const available = cats.filter((c) => c.available > 0);
  const [selected, select] = useState<string[]>(() => {
    const id = new URLSearchParams(location.search).get("id");
    return available.filter((c) => c.id === id).map((c) => c.id);
  });
  const [custom, setCustom] = useState<string>();
  const [config, start] = useState<{ ids: string[]; count: number }>();
  if (config) return <Runner config={config} />;
  if (!available.length)
    return (
      <section className="panel compact">
        <h2>Ôn luyện</h2>
        <p>Chưa có câu hỏi ôn luyện.</p>
        <a href="/history?tab=practice">Lịch sử ôn luyện</a>
      </section>
    );
  const chosen = available.filter((c) => selected.includes(c.id));
  const ids = chosen.map((c) => c.id);
  const total = chosen.reduce((sum, c) => sum + c.available, 0);
  const limit = Math.min(200, total);
  const all = chosen.length === available.length;
  const value = custom ?? (limit ? String(Math.min(10, limit)) : "");
  const count = Number(value);
  const valid = Number.isInteger(count) && count >= 1 && count <= limit;
  function changeTopics(next: string[]) {
    select(next);
    const max = Math.min(
      200,
      available.reduce(
        (n, c) => (next.includes(c.id) ? n + c.available : n),
        0,
      ),
    );
    if (!max || !valid) setCustom(undefined);
    else if (count > max) setCustom(String(max));
  }
  return (
    <form
      className="panel compact stack practice-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) start({ ids, count });
      }}
    >
      <div>
        <div className="practice-top">
          <h2>Chọn chủ đề ôn luyện</h2>
          <a
            className="inline-flex items-center gap-1"
            href="/history?tab=practice"
          >
            <History size={18} />
            Lịch sử ôn luyện
          </a>
        </div>
        <p>Chọn một chủ đề hoặc chọn nhiều chủ đề để trộn câu hỏi.</p>
      </div>
      <div className="practice-top">
        <label>
          <input
            type="checkbox"
            checked={all}
            ref={(el) => {
              if (el) el.indeterminate = !!ids.length && !all;
            }}
            onChange={() => changeTopics(all ? [] : available.map((c) => c.id))}
          />
          Chọn tất cả
        </label>
        <span aria-live="polite">
          {ids.length} chủ đề · {total} câu
        </span>
      </div>
      <div className="practice-list">
        {cats.map((c, i) => {
          const Icon = [Landmark, Scale, Globe2][i % 3];
          const checked = ids.includes(c.id);
          return (
            <label key={c.id} className="practice-topic">
              <span className={"icon c" + [3, 1, 0][i % 3]}>
                <Icon />
              </span>
              <span>
                {c.name}
                <small>
                  {c.available ? c.available + " câu hỏi" : "Chưa có câu hỏi"}
                </small>
              </span>
              <input
                type="checkbox"
                disabled={!c.available}
                checked={checked}
                onChange={() =>
                  changeTopics(
                    checked ? ids.filter((id) => id !== c.id) : [...ids, c.id],
                  )
                }
              />
            </label>
          );
        })}
      </div>
      <div>
        <div className="practice-count">
          <label htmlFor="practice-count">
            Số câu hỏi{limit > 0 && <small>Tối đa {limit} câu</small>}
          </label>
          <div>
            <button
              type="button"
              aria-label="Giảm số câu"
              disabled={!limit || count <= 1}
              onClick={() =>
                setCustom(String(Math.min(limit, Math.ceil(count) - 1)))
              }
            >
              <Minus />
            </button>
            <input
              type="number"
              id="practice-count"
              name="count"
              required
              disabled={!limit}
              min={1}
              max={limit || 1}
              placeholder="–"
              value={value}
              onChange={(e) => setCustom(e.target.value)}
            />
            <button
              type="button"
              aria-label="Tăng số câu"
              disabled={!limit || count >= limit}
              onClick={() =>
                setCustom(String(Math.max(1, Math.floor(count) + 1)))
              }
            >
              <Plus />
            </button>
          </div>
        </div>
        {limit > 0 && !valid ? (
          <small role="alert">Nhập số nguyên từ 1 đến {limit}.</small>
        ) : valid && count < ids.length ? (
          <small role="status">
            Bài này sẽ lấy ngẫu nhiên {count} trong {ids.length} chủ đề. Chọn ít
            nhất {ids.length} câu để có đủ chủ đề.
          </small>
        ) : null}
      </div>
      <Button disabled={!valid}>
        Bắt đầu ôn luyện <ArrowRight />
      </Button>
    </form>
  );
}
