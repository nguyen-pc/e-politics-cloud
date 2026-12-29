import {
  CalendarDays,
  Shuffle,
  ShieldCheck,
  ClipboardCheck,
  TriangleAlert,
  CircleCheck,
} from "lucide-react";
import { type Draft } from "@/lib/exam-draft";

function local(value: string) {
  if (!value) return "";
  const date = new Date(value);
  return new Date(+date - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
}
export function EditorSettings({
  d,
  change,
}: {
  d: Draft;
  change: (update: Partial<Draft>) => void;
}) {
  function toggle(
    key:
      | "release"
      | "showAnswers"
      | "shuffle"
      | "mixOptions"
      | "paperCodes"
      | "monitor"
      | "autoSubmit",
    title: string,
  ) {
    return (
      <label className="ed-toggle">
        {title}
        <input
          type="checkbox"
          role="switch"
          checked={d[key]}
          onChange={(e) => change({ [key]: e.target.checked })}
        />
      </label>
    );
  }
  function numeric(
    key: "minutes" | "pass" | "count" | "limit",
    label: string,
    min: number,
    max: number,
  ) {
    return (
      <label>
        {label}
        <input
          type="number"
          name={key}
          min={min}
          max={max}
          step={key === "pass" ? 0.1 : 1}
          value={d[key]}
          onChange={(e) => change({ [key]: Number(e.target.value) })}
        />
      </label>
    );
  }
  return (
    <div className="ed-settings stack">
      <section className="panel stack">
        <h2>
          <CalendarDays />
          Thời gian và điểm
        </h2>
        <div className="ed-pair">
          {numeric("minutes", "Thời gian (phút)", 1, 1440)}
          {numeric("pass", "Điểm đạt / 10", 0, 10)}
          {(["start", "end"] as const).map((key) => (
            <label key={key}>
              {key === "start" ? "Mở lúc" : "Đóng lúc"}
              <input
                type="datetime-local"
                name={key}
                value={local(d[key])}
                onChange={(e) =>
                  change({
                    [key]: e.target.value
                      ? new Date(e.target.value).toISOString()
                      : "",
                  })
                }
              />
            </label>
          ))}
        </div>
        <small>
          Giờ trên thiết bị của bạn ·{" "}
          {Intl.DateTimeFormat().resolvedOptions().timeZone}
        </small>
      </section>
      <section className="panel stack">
        <h2>
          <Shuffle />
          Cấu hình đề thi
        </h2>
        <div className="ed-pair">
          <label>
            Cách lấy câu hỏi
            <select
              value={d.mode}
              name="mode"
              onChange={(e) =>
                change({ mode: e.target.value as Draft["mode"] })
              }
            >
              <option value="fixed">Dùng toàn bộ câu hỏi</option>
              <option value="random">Lấy ngẫu nhiên</option>
            </select>
          </label>
          {d.mode === "random" ? (
            numeric(
              "count",
              "Số câu mỗi lượt (có " + d.cards.length + " câu)",
              1,
              Math.min(200, d.cards.length),
            )
          ) : (
            <div className="ed-note">{d.cards.length} câu mỗi lượt</div>
          )}
        </div>
        {toggle("shuffle", "Trộn thứ tự câu hỏi")}
        {toggle("mixOptions", "Trộn thứ tự đáp án")}
        {toggle("paperCodes", "Cấp mã đề riêng cho từng thí sinh")}
        <p className="ed-note">
          Các thí sinh dùng chung mã tham gia và QR.{" "}
          {d.mode === "random"
            ? "Khi đã dùng hết các tổ hợp, bộ câu hỏi có thể lặp lại."
            : "Đề cố định giữ cùng bộ câu hỏi cho mọi thí sinh."}
        </p>
      </section>
      <section className="panel stack">
        <h2>
          <ShieldCheck />
          Giám sát khi thi
        </h2>
        {toggle("monitor", "Ghi nhận khi rời màn hình")}
        {d.monitor && (
          <>
            {numeric("limit", "Số lần rời trang được phép", 0, 9)}
            {toggle("autoSubmit", "Tự động nộp khi vượt giới hạn")}
            <p>
              Từ lần thứ {d.limit + 1}, hệ thống{" "}
              {d.autoSubmit ? "tự nộp và cảnh báo" : "chỉ cảnh báo"}. Chỉ ghi
              nhận đến ngưỡng này.
            </p>
          </>
        )}
      </section>
      <section className="panel stack">
        <h2>
          <ClipboardCheck />
          Công bố kết quả
        </h2>
        {toggle("release", "Hiển thị điểm sau khi nộp")}
        {toggle("showAnswers", "Cho xem đáp án sau giờ đóng đề")}
        {d.showAnswers && (
          <small>
            Học viên chỉ xem lại các câu đã được cấp cho mình sau giờ đóng đề.
          </small>
        )}
      </section>
    </div>
  );
}
export function EditorOverview({
  d,
  errors,
  select,
}: {
  d: Draft;
  errors: string[];
  select: (tab: number) => void;
}) {
  const entries = [
    ["Tổng số câu", d.cards.length],
    ["Tự soạn", d.cards.filter((c) => c.source === "manual").length],
    ["Từ ngân hàng", d.cards.filter((c) => c.source === "bank").length],
    ["Từ Excel", d.cards.filter((c) => c.source === "excel").length],
    [
      "Mỗi lượt",
      (d.mode === "fixed" ? d.cards.length : d.count) +
        " câu · " +
        d.minutes +
        " phút",
    ],
    ["Điểm đạt", d.pass + " / 10"],
    ["Mã đề", d.paperCodes ? "Riêng từng lượt" : "Tắt"],
    [
      "Giám sát",
      d.monitor
        ? (d.autoSubmit ? "Tự nộp" : "Cảnh báo") + " lần thứ " + (d.limit + 1)
        : "Tắt",
    ],
    [
      "Mở đề",
      d.start ? new Date(d.start).toLocaleString("vi-VN") : "Chưa chọn",
    ],
    ["Đóng đề", d.end ? new Date(d.end).toLocaleString("vi-VN") : "Chưa chọn"],
    ["Hiển thị điểm", d.release ? "Sau khi nộp" : "Ẩn"],
    ["Hiển thị đáp án", d.showAnswers ? "Sau giờ đóng đề" : "Ẩn"],
  ];
  return (
    <div className="ed-settings stack">
      <section className="panel stack">
        <h2>
          {errors.length ? (
            <>
              <TriangleAlert />
              {errors.length} mục cần chỉnh trước khi xuất bản
            </>
          ) : (
            <>
              <CircleCheck />
              Đề đã sẵn sàng xuất bản
            </>
          )}
        </h2>
        {!!errors.length && (
          <ul className="ed-errors" role="alert">
            {errors.map((msg) => (
              <li key={msg}>{msg}</li>
            ))}
          </ul>
        )}
        <div className="flex gap-4">
          <button onClick={() => select(0)}>Sửa câu hỏi</button>
          <button onClick={() => select(1)}>Sửa cài đặt</button>
        </div>
      </section>
      <section className="panel stack">
        <h2>{d.title || "Đề chưa đặt tên"}</h2>
        <dl>
          {entries.map(([label, value]) => (
            <div className="row" key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
