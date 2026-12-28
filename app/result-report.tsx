import ReportCharts from "./report-charts";
import { useEffect, useRef, useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  FileSpreadsheet,
  Filter,
  RotateCcw,
  Search,
} from "lucide-react";
import {
  dateLabel,
  reportDay,
  resultLabel,
  filterRows,
  filterError,
  emptyFilters,
  outcomes,
  type ReportFilters,
} from "@/lib/report";
import Guide from "./question-guide";
import { Button, score, type Result } from "./ui";
import "./result-report.css";

export default function ResultReport({ data }: { data: Result[] }) {
  const [filters, setFilters] = useState(emptyFilters);
  const [showDates, show] = useState(false),
    [busy, lock] = useState(false),
    [error, setError] = useState("");
  const dates = useRef<HTMLDivElement>(null);
  const dateButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!showDates) return;
    function outside(e: Event) {
      if (!dates.current?.contains(e.target as Node)) show(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        show(false);
        dateButton.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [showDates]);
  function update(change: Partial<ReportFilters>) {
    setFilters((current) => ({ ...current, ...change }));
    setError("");
  }
  function field(key: keyof ReportFilters) {
    return {
      value: filters[key],
      disabled: busy,
      onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
        update({ [key]: e.target.value }),
    };
  }
  const active = Object.values(filters).some(Boolean);
  const invalid = filterError(filters);
  const matched = invalid ? [] : filterRows(data, filters);
  const { from, to } = filters;
  const range =
    from && to
      ? from === to
        ? dateLabel(from)
        : dateLabel(from) + " – " + dateLabel(to)
      : from
        ? "Từ " + dateLabel(from)
        : to
          ? "Đến " + dateLabel(to)
          : "Mọi ngày";
  async function download() {
    if (!matched.length || busy) return;
    lock(true);
    setError("");
    try {
      const response = await fetch("/api/reports/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...filters, ids: matched.map((row) => row.id) }),
      });
      if (response.status === 401) {
        location.replace("/login?expired=1");
        return;
      }
      if (!response.ok) {
        setError((await response.json()).error || "Không thể xuất Excel.");
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "ket-qua.xlsx";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch {
      setError("Không tải được tệp. Kiểm tra kết nối và thử lại.");
    } finally {
      lock(false);
    }
  }
  return (
    <section className="panel report-panel">
      <div className="report-tools">
        <div role="status">
          <Filter />
          <span>
            <b>{matched.length}</b> / {data.length} kết quả
          </span>
        </div>
        <button
          type="button"
          className="report-reset"
          disabled={!active || busy}
          onClick={() => {
            update(emptyFilters);
            show(false);
          }}
        >
          <RotateCcw />
          Xóa bộ lọc
        </button>
        <Guide results />
        <Button disabled={!matched.length || busy} onClick={download}>
          <FileSpreadsheet />
          {busy ? "Đang xuất…" : "Xuất Excel"}
        </Button>
      </div>
      {(invalid || error) && <p role="alert">{invalid || error}</p>}
      <table className="report-grid">
        <thead>
          <tr>
            <th scope="col">
              <label>
                Bài kiểm tra
                <span className="report-text">
                  <Search />
                  <input
                    aria-label="Tìm bài kiểm tra"
                    type="search"
                    maxLength={2000}
                    placeholder="Tên bài kiểm tra"
                    {...field("exam")}
                  />
                </span>
              </label>
            </th>
            <th scope="col">
              <label>
                Học viên
                <span className="report-text">
                  <Search />
                  <input
                    aria-label="Tìm học viên"
                    type="search"
                    maxLength={2000}
                    placeholder="Tên hoặc mã CSM"
                    {...field("student")}
                  />
                </span>
              </label>
            </th>
            <th scope="col">
              Ngày làm
              <div className="report-dates" ref={dates}>
                <button
                  ref={dateButton}
                  aria-label={"Lọc ngày làm, " + range}
                  aria-expanded={showDates}
                  onClick={() => show(!showDates)}
                  disabled={busy}
                  title={range}
                >
                  <CalendarDays />
                  <span>{range}</span>
                  <ChevronDown />
                </button>
                {showDates && (
                  <div
                    className="date-box"
                    role="group"
                    aria-label="Khoảng ngày làm"
                  >
                    <label>
                      Từ ngày
                      <input type="date" {...field("from")} />
                    </label>
                    <label>
                      Đến ngày
                      <input type="date" {...field("to")} />
                    </label>
                    <div className="row">
                      <button onClick={() => update({ from: "", to: "" })}>
                        Xóa ngày
                      </button>
                      <Button
                        onClick={() => {
                          show(false);
                          dateButton.current?.focus();
                        }}
                      >
                        Xong
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </th>
            <th scope="col">
              Điểm
              <div className="report-marks">
                <input
                  inputMode="decimal"
                  aria-label="Điểm tối thiểu"
                  placeholder="Từ"
                  maxLength={5}
                  {...field("min")}
                />
                <span>–</span>
                <input
                  inputMode="decimal"
                  aria-label="Điểm tối đa"
                  placeholder="Đến"
                  maxLength={5}
                  {...field("max")}
                />
              </div>
            </th>
            <th scope="col">
              <label>
                Kết quả
                <select aria-label="Lọc kết quả" {...field("outcome")}>
                  <option value="">Tất cả</option>
                  {outcomes.map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </label>
            </th>
          </tr>
        </thead>
        <tbody>
          {matched.map((row) => {
            const label = resultLabel(row);
            return (
              <tr key={row.id}>
                <td>{row.title}</td>
                <td>
                  <span>{row.display_name}</span>
                  <small>{row.student_code}</small>
                  {row.exit_count > 0 && (
                    <small
                      className={row.exit_count >= 3 ? "exit-warning" : ""}
                    >
                      {row.exit_count >= 3
                        ? "Cảnh báo nguy cơ gian lận · Tự nộp sau 3 lần rời trang. Cần xem xét."
                        : "Rời trang " + row.exit_count + " lần"}
                    </small>
                  )}
                </td>
                <td>{dateLabel(reportDay(row.started_at))}</td>
                <td>
                  <b>{row.score === null ? "—" : score(row.score)}</b>
                </td>
                <td>
                  <span
                    className={"badge " + (label === "Đạt" ? "" : "neutral")}
                  >
                    {label}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <ReportCharts rows={matched} />
      {!matched.length && !invalid && (
        <p className="py-8 text-center">
          {data.length
            ? "Không có kết quả phù hợp. Hãy điều chỉnh hoặc xóa bộ lọc."
            : "Chưa có bài kiểm tra."}
        </p>
      )}
    </section>
  );
}
