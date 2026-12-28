import { useEffect, useState } from "react";
import { ChartColumn, ListChecks } from "lucide-react";
import { api, type Result } from "./ui";
type Miss = { content: string; missed: number; total: number };
const bands = [
  { label: "Giỏi", range: "8 – 10", min: 8 },
  { label: "Khá", range: "6,5 – <8", min: 6.5 },
  { label: "Trung bình", range: "5 – <6,5", min: 5 },
  { label: "Dưới trung bình", range: "<5", min: 0 },
];
export default function ReportCharts({ rows }: { rows: Result[] }) {
  const graded = rows.filter((row) => row.score !== null);
  const ids = JSON.stringify(graded.map((r) => r.id));
  const [data, setData] = useState<{
    ids: string;
    questions: Miss[];
    error?: string;
  }>();
  useEffect(() => {
    if (ids === "[]") return;
    let live = true;
    const timer = setTimeout(async () => {
      try {
        const questions = await api("reports/missed", { ids: JSON.parse(ids) });
        if (live) setData({ ids, questions });
      } catch {
        if (live)
          setData({
            ids,
            questions: [],
            error: "Không tải được thống kê câu hỏi.",
          });
      }
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [ids]);
  if (!graded.length) return null;
  return (
    <div className="report-charts">
      <section>
        <h2>
          <ChartColumn />
          Tỷ lệ xếp loại
        </h2>
        <p>Tính trên {graded.length} bài đã chấm trong bộ lọc.</p>
        {bands.map(({ label, range, min }, index) => {
          const count = graded.filter(
            (row) =>
              row.score! >= min &&
              (index === 0 || row.score! < bands[index - 1].min),
          ).length;
          return (
            <div className="chart-entry" key={label}>
              <div>
                <span>
                  {label} <small>({range})</small>
                </span>
                <b>
                  {count} bài ·{" "}
                  {(count / graded.length).toLocaleString("vi-VN", {
                    style: "percent",
                    maximumFractionDigits: 1,
                  })}
                </b>
              </div>
              <progress aria-label={label} value={count} max={graded.length} />
            </div>
          );
        })}
      </section>
      <section>
        <h2>
          <ListChecks />
          Câu hỏi sai nhiều nhất
        </h2>
        <p>
          Tối đa 5 câu theo số lượt sai, gồm cả lượt bỏ trống. Chỉ tính bài có
          dữ liệu từng câu.
        </p>
        {data?.ids !== ids ? (
          <p>Đang tổng hợp…</p>
        ) : data.questions.length ? (
          data.questions.map((item) => (
            <div className="chart-entry" key={item.content}>
              <div>
                <span>{item.content}</span>
                <b>
                  {item.missed}/{item.total} sai
                </b>
              </div>
              <progress
                aria-label={item.content}
                value={item.missed}
                max={data.questions[0].missed}
              />
            </div>
          ))
        ) : (
          <p>{data.error || "Chưa ghi nhận câu sai trong dữ liệu chi tiết."}</p>
        )}
      </section>
    </div>
  );
}
