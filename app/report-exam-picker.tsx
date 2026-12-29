import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";
import { dateLabel, normalize, reportDay } from "@/lib/report";
import type { Exam, Result } from "./ui";

export default function ReportExamPicker({
  exams,
  data,
  examId,
  query,
  disabled,
  change,
}: {
  exams: Exam[];
  data: Result[];
  examId: string;
  query: string;
  disabled: boolean;
  change: (next: { examId: string; exam: string }) => void;
}) {
  const [open, show] = useState(false);
  const [cursor, move] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const list = useId();
  const counts = new Map<string, number>();
  for (const row of data)
    counts.set(row.exam_id, (counts.get(row.exam_id) ?? 0) + 1);
  const selected = exams.find((e) => e.id === examId);
  const term = normalize(query);
  const matches = exams.filter(
    (e) =>
      e.status !== "draft" &&
      normalize(e.title + " " + e.join_code).includes(term),
  );
  const options = term ? matches : [null, ...matches];
  const expanded = open && !disabled;
  const active =
    expanded && cursor >= 0 && cursor < options.length
      ? list + "-" + cursor
      : undefined;

  useEffect(() => {
    if (!expanded) return;
    function dismiss(e: Event) {
      if (!root.current?.contains(e.target as Node)) show(false);
    }
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [expanded]);
  useEffect(() => {
    if (active)
      document.getElementById(active)?.scrollIntoView({ block: "nearest" });
  }, [active]);
  function expand() {
    move(options.findIndex((e) => (e?.id ?? "") === examId));
    show(true);
  }
  function choose(exam: Exam | null) {
    change({ examId: exam?.id ?? "", exam: "" });
    input.current?.focus();
    show(false);
    move(-1);
  }
  return (
    <div
      ref={root}
      className="report-picker"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
    >
      <label htmlFor={list + "-search"}>Bài kiểm tra</label>
      <div className="rp-input">
        <Search aria-hidden />
        <input
          id={list + "-search"}
          ref={input}
          role="combobox"
          autoComplete="off"
          aria-label="Tìm bài kiểm tra"
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-controls={expanded ? list : undefined}
          aria-activedescendant={active}
          disabled={disabled}
          maxLength={2000}
          placeholder="Chọn bài hoặc tìm theo tên, mã tham gia…"
          value={selected?.title ?? query}
          title={selected?.title}
          onFocus={(e) => {
            if (selected) e.target.select();
            expand();
          }}
          onClick={(e) => {
            if (selected) e.currentTarget.select();
            if (!open) expand();
          }}
          onChange={(e) => {
            change({ exam: e.target.value, examId: "" });
            move(-1);
            show(true);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Escape") {
              show(false);
              return;
            }
            if (e.key === "ArrowDown" || e.key === "ArrowUp") {
              e.preventDefault();
              show(true);
              if (options.length)
                move((index) =>
                  e.key === "ArrowDown"
                    ? (index + 1) % options.length
                    : index <= 0
                      ? options.length - 1
                      : index - 1,
                );
            } else if (e.key === "Enter" && expanded) {
              e.preventDefault();
              if (active) choose(options[cursor]);
              else if (options.length === 1) choose(options[0]);
              else show(false);
            }
          }}
        />
        {selected && <span className="rp-code">{selected.join_code}</span>}
        {(selected || query) && (
          <button
            disabled={disabled}
            type="button"
            aria-label="Bỏ lọc bài kiểm tra"
            onClick={() => choose(null)}
          >
            <X />
          </button>
        )}
        <button
          type="button"
          disabled={disabled}
          aria-label="Danh sách bài kiểm tra"
          aria-expanded={expanded}
          onClick={() => {
            if (open) show(false);
            else {
              input.current?.focus();
              expand();
            }
          }}
        >
          <ChevronDown />
        </button>
      </div>
      {expanded && (
        <div
          className="rp-menu"
          id={list}
          role="listbox"
          aria-label="Chọn bài kiểm tra"
        >
          {options.map((exam, i) => {
            const checked = (exam?.id ?? "") === examId && !term;
            return (
              <div
                key={exam?.id ?? "all"}
                role="option"
                id={list + "-" + i}
                aria-selected={checked}
                className={i === cursor ? "rp-active" : ""}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(exam)}
              >
                <div>
                  <b>{exam?.title ?? "Tất cả bài kiểm tra"}</b>
                  {exam && (
                    <small>
                      {exam.join_code} · Mở ngày{" "}
                      {dateLabel(reportDay(exam.start_at))}
                    </small>
                  )}
                </div>
                <span>
                  {exam ? (counts.get(exam.id) ?? 0) : data.length} lượt
                </span>
                {checked && <Check />}
              </div>
            );
          })}
          {!options.length && <p>Không tìm thấy bài kiểm tra phù hợp.</p>}
        </div>
      )}
    </div>
  );
}
