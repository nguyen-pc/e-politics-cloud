import { useEffect, useId, useRef, useState } from "react";
import {
  CircleHelp,
  FileSpreadsheet,
  SquarePen,
  ListFilter,
} from "lucide-react";

export default function Guide({
  results = false,
  accounts,
}: {
  results?: boolean;
  accounts?: "admin" | "student";
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div
      className="question-guide"
      ref={root}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setOpen(true);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setOpen(false);
      }}
      onBlur={() => setOpen(false)}
    >
      <button
        type="button"
        aria-controls={id}
        aria-expanded={open}
        aria-describedby={open ? id : undefined}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) setOpen(true);
        }}
        onClick={(e) =>
          setOpen(
            e.detail > 0 && matchMedia("(hover: hover)").matches ? true : !open,
          )
        }
      >
        <CircleHelp />
        Hướng dẫn
      </button>
      <div id={id} className="guide-layer" hidden={!open} role="tooltip">
        <div className="guide-card">
          {accounts ? (
            <>
              <h3>
                <SquarePen />
                Thêm {accounts === "admin" ? "quản trị viên" : "học viên"}
              </h3>
              <p>
                {accounts === "admin"
                  ? "Mỗi quản trị viên cần một email riêng. Kiểm tra kỹ quyền trước khi xác nhận."
                  : "Dùng mã CSM hoặc email riêng cho từng học viên. Hệ thống tự cấp mã nếu chỉ có email."}
              </p>
              <h3>
                <FileSpreadsheet />
                Nhập từ Excel
              </h3>
              <ol>
                <li>Tải mẫu Excel của tab đang chọn.</li>
                <li>
                  Điền từ dòng 2, giữ nguyên tiêu đề. Mỗi người dùng một mật
                  khẩu ban đầu riêng từ 12 ký tự, tối đa 72 byte.
                </li>
                <li>
                  Tải lên, kiểm tra các dòng rồi bấm <b>Xác nhận nhập</b>. Giữ
                  kín tệp chứa mật khẩu.
                </li>
              </ol>
              <small>Tệp .xlsx · Tối đa 200 tài khoản · 500 KB</small>
            </>
          ) : results ? (
            <>
              <h3>
                <ListFilter />
                Lọc kết quả
              </h3>
              <p>
                Bấm ô <b>Bài kiểm tra</b> để chọn một đề theo tên và mã tham
                gia. Gõ tên không dấu hoặc mã để tìm nhanh. Nếu chỉ gõ mà chưa
                chọn, bảng hiển thị tất cả đề khớp từ khóa.
              </p>
              <p>Có thể lọc thêm theo học viên, ngày làm, điểm và kết quả.</p>
              <p>
                Ngày làm tính theo giờ Việt Nam. Khoảng ngày và điểm bao gồm cả
                hai đầu. Bài chưa có điểm sẽ được bỏ qua khi lọc điểm.
              </p>
              <h3>
                <FileSpreadsheet />
                Xuất Excel
              </h3>
              <p>
                Kiểm tra số dòng đang hiển thị rồi bấm <b>Xuất Excel</b>. Tệp
                chỉ chứa các dòng khớp với bộ lọc.
              </p>
              <small>
                Muốn xuất toàn bộ? Chọn <b>Xóa bộ lọc</b> rồi xuất lại.
              </small>
            </>
          ) : (
            <>
              <h3>
                <SquarePen />
                Tạo từng câu hỏi
              </h3>
              <p>
                Chọn <b>Thêm câu hỏi</b>, chọn danh mục và nhập nội dung. Bấm
                <b> Thêm lựa chọn</b> hoặc dấu × để xóa một dòng. Giữ ít nhất
                hai lựa chọn khác nhau, chọn một đáp án đúng và bấm <b>Lưu</b>.
                Tích “Chỉ dùng cho ôn luyện” nếu câu hỏi không dùng để thi.
              </p>
              <h3>
                <FileSpreadsheet />
                Nhập từ Excel
              </h3>
              <ol>
                <li>
                  Chọn <b>Tải mẫu Excel</b>. Xem ví dụ ở trang Hướng dẫn trong
                  tệp.
                </li>
                <li>
                  Điền từ dòng 2 ở trang <b>Câu hỏi</b>. Chọn danh mục có sẵn,
                  nhập liên tiếp từ A, B và để trống các lựa chọn cuối không
                  dùng. Muốn thêm lựa chọn, chèn cột F, G… trước cột Đáp án.
                  Nhập nhãn đúng và chọn loại Ôn hoặc Thi.
                </li>
                <li>
                  Chọn <b>Tải lên Excel</b>, kiểm tra từng dòng và sửa lỗi nếu
                  có. Bấm <b>Xác nhận nhập</b> để lưu.
                </li>
              </ol>
              <small>Tệp .xlsx · Tối đa 200 câu · 500 KB</small>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
