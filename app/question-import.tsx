import { useRef, useState, type ChangeEvent } from "react";
import {
  Download,
  Upload,
  FileSpreadsheet,
  X,
  CircleCheck,
  TriangleAlert,
} from "lucide-react";
import { api, Button } from "./ui";
import type { Card } from "@/lib/exam-draft";
type Preview = Partial<Pick<Card, "answers" | "key" | "explanation">> & {
  line: number;
  content: string;
  error: string;
};

export default function ExcelImport({
  onCards,
  hasCategories = true,
  resource = "questions",
}: {
  onCards?: (cards: Card[]) => void;
  hasCategories?: boolean;
  resource?: "questions" | "users" | "admins";
}) {
  const accounts = resource !== "questions";
  const noun =
    resource === "admins" ? "quản trị viên" : accounts ? "học viên" : "câu hỏi";
  const [approved, approve] = useState(false);
  const firstPicker = useRef<HTMLInputElement>(null),
    nextPicker = useRef<HTMLInputElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(""),
    [data, setData] = useState(""),
    [rows, setRows] = useState<Preview[]>([]),
    [error, setError] = useState(""),
    [stage, setStage] = useState<"reading" | "ready" | "saving" | "done">(
      "ready",
    );
  const busy = stage === "reading" || stage === "saving";
  const invalid = rows.filter((row) => row.error).length;
  function close() {
    if (busy) return;
    modal.current?.close();
    setData("");
    setRows([]);
    approve(false);
    if (stage === "done") location.reload();
  }
  async function upload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    setError("");
    approve(false);
    setName(file.name);
    setRows([]);
    setData("");
    if (!modal.current?.open) modal.current?.showModal();
    if (!/\.xlsx$/i.test(file.name) || !file.size || file.size > 500000) {
      setError("Chọn tệp .xlsx có dữ liệu, tối đa 500 KB.");
      return;
    }
    setStage("reading");
    try {
      const encoded = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = () =>
          reject(Error("Không đọc được tệp. Vui lòng chọn lại."));
        reader.readAsDataURL(file);
      });
      const preview = await api(
        onCards ? "editor/import" : resource + "/import",
        {
          data: encoded,
          confirm: false,
        },
      );
      setData(encoded);
      setRows(preview.rows);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStage("ready");
    }
  }
  async function confirm() {
    if (!rows.length || invalid || busy || !data) return;
    if (onCards) {
      try {
        onCards(
          rows.map((r) => ({
            id: crypto.randomUUID(),
            source: "excel",
            content: r.content,
            answers: r.answers!,
            key: r.key!,
            explanation: r.explanation || "",
          })),
        );
        close();
      } catch (e) {
        setError((e as Error).message);
      }
      return;
    }
    setStage("saving");
    setError("");
    try {
      await api(resource + "/import", {
        data,
        confirm: true,
        approveAdmin: approved,
      });
      setData("");
      setStage("done");
    } catch (e) {
      setError((e as Error).message);
      setStage("ready");
    }
  }
  function picker(label: string, ref: typeof firstPicker) {
    return (
      <>
        <Button
          className="outlineBtn"
          title={label}
          aria-label={label}
          data-short={onCards && ref === firstPicker ? "Nhập Excel" : undefined}
          type="button"
          disabled={busy}
          onClick={() => ref.current?.click()}
        >
          <Upload />
          {label}
        </Button>
        <input ref={ref} hidden type="file" accept=".xlsx" onChange={upload} />
      </>
    );
  }
  return (
    <>
      <a
        className="primary outlineBtn"
        title="Tải mẫu Excel"
        aria-label="Tải mẫu Excel"
        data-short={onCards ? "Tải mẫu" : undefined}
        download
        href={
          "/api/" + resource + "/template" + (onCards ? "?target=exam" : "")
        }
      >
        <Download />
        Tải mẫu Excel
      </a>
      {picker(onCards ? "Nhập Excel" : "Tải lên Excel", firstPicker)}
      <dialog
        ref={modal}
        className="panel question-import"
        aria-labelledby="import-title"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <div className="stack">
          <div className="row">
            <h2 id="import-title">
              {stage === "done"
                ? "Đã nhập " + noun
                : "Nhập " + noun + " từ Excel"}
            </h2>
            <button aria-label="Đóng" disabled={busy} onClick={close}>
              <X />
            </button>
          </div>
          {stage === "done" ? (
            <>
              <p className="flex gap-2 items-center" role="status">
                <CircleCheck />
                Đã thêm {rows.length} {noun}.
              </p>
              <Button onClick={close}>Xem danh sách {noun}</Button>
            </>
          ) : (
            <>
              <div className="flex gap-2 items-center">
                <FileSpreadsheet />
                <b>{name}</b>
              </div>
              {onCards && (
                <p>
                  Chỉ nhập dòng loại Thi vào đề này. Không bắt buộc danh mục và
                  không tự thêm vào ngân hàng.
                </p>
              )}
              {!hasCategories && (
                <p role="alert">
                  Chưa có danh mục.{" "}
                  <a className="underline" href="/admin/categories">
                    Thêm danh mục
                  </a>{" "}
                  trước khi nhập câu hỏi.
                </p>
              )}
              {error && <p role="alert">{error}</p>}
              {stage === "reading" && <p role="status">Đang kiểm tra tệp…</p>}
              {!!rows.length && (
                <>
                  <div role="status" className="flex gap-2 items-center">
                    {invalid ? (
                      <TriangleAlert color="#ab540b" />
                    ) : (
                      <CircleCheck color="#285039" />
                    )}
                    {rows.length - invalid}/{rows.length}{" "}
                    {accounts ? "tài khoản" : "câu"} hợp lệ
                    {invalid
                      ? " · Sửa " + invalid + " dòng lỗi rồi tải lại."
                      : " · Chưa lưu vào hệ thống."}
                  </div>
                  <ol
                    className="preview-list"
                    aria-label={"Xem trước " + noun}
                    tabIndex={0}
                  >
                    {rows.map((row) => (
                      <li key={row.line}>
                        <b>Dòng {row.line}</b>
                        <div>
                          {row.content ||
                            (accounts
                              ? "Thiếu thông tin tài khoản"
                              : "Thiếu nội dung câu hỏi")}
                          {row.error && <p role="alert">{row.error}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              {resource === "admins" && rows.length > 0 && !invalid && (
                <label className="role-confirm">
                  <input
                    type="checkbox"
                    checked={approved}
                    disabled={busy}
                    onChange={(e) => approve(e.target.checked)}
                  />{" "}
                  Tôi xác nhận cấp quyền quản trị cho {rows.length} tài khoản
                  trên.
                </label>
              )}
              <div className="flex gap-3 flex-wrap justify-end">
                {picker("Chọn tệp khác", nextPicker)}
                <Button
                  onClick={confirm}
                  disabled={
                    busy ||
                    !rows.length ||
                    !!invalid ||
                    !hasCategories ||
                    (resource === "admins" && !approved)
                  }
                >
                  {stage === "saving"
                    ? "Đang nhập…"
                    : onCards
                      ? "Thêm vào đề"
                      : "Xác nhận nhập"}
                </Button>
              </div>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
