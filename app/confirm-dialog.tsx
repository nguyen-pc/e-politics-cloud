import { useEffect, useId, useRef } from "react";
import { CircleHelp, Trash2, X } from "lucide-react";
import { Button } from "./ui";

export type Confirmation = {
  title: string;
  action: string;
  detail: string;
  subject?: string;
  danger?: boolean;
};
export function ConfirmDialog({
  title,
  action,
  detail,
  subject,
  danger,
  busy,
  error,
  onCancel,
  onConfirm,
}: Confirmation & {
  busy: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={"panel confirm-box" + (danger ? " destructive" : "")}
      aria-labelledby={id}
      aria-describedby={id + "-info"}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <div className="row">
        <span className="confirm-symbol">
          {danger ? <Trash2 /> : <CircleHelp />}
        </span>
        <button
          type="button"
          aria-label="Đóng"
          disabled={busy}
          onClick={onCancel}
        >
          <X />
        </button>
      </div>
      <h2 id={id}>{title}</h2>
      <div id={id + "-info"}>
        {subject && <div className="confirm-subject">{subject}</div>}
        <p>{detail}</p>
      </div>
      {error && <p role="alert">{error}</p>}
      <div className="confirm-actions">
        <Button className="outlineBtn" disabled={busy} onClick={onCancel}>
          Hủy
        </Button>
        <Button onClick={onConfirm} disabled={busy}>
          {busy ? "Đang xử lý…" : action}
        </Button>
      </div>
    </dialog>
  );
}
