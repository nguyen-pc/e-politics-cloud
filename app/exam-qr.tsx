import { useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Copy, Download, Link2, QrCode, X, Info } from "lucide-react";
import { Button, type Exam } from "./ui";
import "./exam-qr.css";

export default function ExamQr({
  exams,
  selected,
  now,
  onClose,
}: {
  exams: Exam[];
  selected: string;
  now: number;
  onClose: () => void;
}) {
  const [id, choose] = useState(selected);
  const [message, notify] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const exam = exams.find((e) => e.id === id);
  const code = exam?.join_code ?? "";
  const link = location.origin + "/join?code=" + encodeURIComponent(code);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const scheduled = !!exam && Date.parse(exam.start_at) > now;
  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      notify("Đã sao chép " + label + ".");
    } catch {
      notify("Hãy chọn và sao chép " + label + " thủ công.");
    }
  }
  function download() {
    if (!canvas.current) return;
    const anchor = document.createElement("a");
    anchor.download = "QR-" + code + ".png";
    anchor.href = canvas.current.toDataURL("image/png");
    anchor.click();
  }
  return (
    <dialog
      className="panel exam-qr"
      aria-labelledby="share-heading"
      ref={(el) => {
        if (el && !el.open) el.showModal();
      }}
      onCancel={onClose}
    >
      <div className="row">
        <h2 id="share-heading">
          <QrCode />
          Chia sẻ đề kiểm tra
        </h2>
        <button type="button" aria-label="Đóng" onClick={onClose}>
          <X />
        </button>
      </div>
      <label>
        Chọn đề kiểm tra
        <select
          disabled={!exams.length}
          value={exam ? id : ""}
          onChange={(e) => {
            choose(e.target.value);
            notify("");
          }}
        >
          {!exam && (
            <option value="" disabled>
              Đề đã đóng
            </option>
          )}
          {exams.map((item) => (
            <option key={item.id} value={item.id}>
              {item.title} · {item.join_code}
            </option>
          ))}
        </select>
      </label>
      {!exam ? (
        <p>Đề này đã đóng. Hãy chọn đề khác còn hạn.</p>
      ) : (
        <>
          <div className="qr-preview">
            <QRCodeCanvas
              key={link}
              ref={canvas}
              value={link}
              title={"Mã QR cho " + exam.title}
              size={768}
              level="M"
              marginSize={4}
              style={{ width: "min(100%,214px)", height: "auto" }}
            />
            <div>
              <span>Mã tham gia</span>
              <button
                onClick={() => copy(code, "mã tham gia")}
                aria-label="Sao chép mã tham gia"
              >
                <strong>{code}</strong>
                <Copy />
              </button>
            </div>
          </div>
          <p className="qr-time">
            {scheduled ? "Mở từ " : "Đóng lúc "}
            {new Date(scheduled ? exam.start_at : exam.end_at).toLocaleString(
              "vi-VN",
              {
                hour: "2-digit",
                minute: "2-digit",
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
              },
            )}
          </p>
          <input
            aria-label="Liên kết tham gia"
            readOnly
            value={link}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="qr-actions">
            <Button
              className="outlineBtn"
              onClick={() => copy(link, "liên kết")}
            >
              <Link2 />
              Sao chép liên kết
            </Button>
            <Button onClick={download}>
              <Download />
              Tải mã QR
            </Button>
          </div>
          <div role="status">{message}</div>
          <p className="qr-info">
            <Info />
            {local
              ? "Liên kết và mã QR này chỉ dùng được trên máy đang chạy web. Để quét từ điện thoại, hãy mở web qua địa chỉ mà điện thoại truy cập được."
              : "Học viên quét mã, đăng nhập và chọn Tìm bài kiểm tra. Thời gian chỉ bắt đầu khi bấm Bắt đầu làm bài."}
          </p>
        </>
      )}
    </dialog>
  );
}
