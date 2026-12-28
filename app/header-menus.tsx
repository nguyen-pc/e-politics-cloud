import { useEffect, useRef, useState } from "react";
import {
  Bell,
  BellOff,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  LogOut,
  X,
} from "lucide-react";
import type { Person, Result } from "./ui";
import "./header-menus.css";

export default function HeaderMenus({
  user,
  initials,
  pending,
  logout,
}: {
  user: Person;
  initials: string;
  pending?: Result;
  logout: () => Promise<void>;
}) {
  const [active, setActive] = useState<"user" | "bell" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const role = user.role === "admin" ? "Quản trị viên" : "Học viên";
  const bell = active === "bell";
  const account = active === "user";
  function close() {
    root.current
      ?.querySelector<HTMLButtonElement>('button[aria-expanded="true"]')
      ?.focus();
    setActive(null);
  }
  useEffect(() => {
    if (!active) return;
    function outside(e: Event) {
      if (!root.current?.contains(e.target as Node)) setActive(null);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [active]);
  const identity = (
    <>
      <span className="avatar" aria-hidden="true">
        {initials}
      </span>
      <span className="header-identity">
        {user.display_name}
        <small>{role}</small>
      </span>
    </>
  );
  const dismiss = (
    <button
      type="button"
      className="menu-dismiss"
      onClick={close}
      aria-label="Đóng"
    >
      <X />
    </button>
  );
  return (
    <div className="header-menus" ref={root}>
      <div className="bell-anchor">
        <button
          className="bell"
          aria-label="Thông báo"
          aria-expanded={bell}
          aria-controls={bell ? "notifications" : undefined}
          onClick={() => setActive(bell ? null : "bell")}
        >
          <Bell />
          {pending && <i />}
        </button>
        {bell && (
          <section
            className="popover notifications"
            id="notifications"
            aria-label="Thông báo"
          >
            <div className="menu-heading">
              <b>Thông báo</b>
              {dismiss}
            </div>
            {pending ? (
              <a href={"/exam/" + pending.id} className="pending-notice">
                <ClipboardList />
                <span>
                  <b>{pending.title}</b>
                  <small>Tiếp tục bài kiểm tra đang làm</small>
                </span>
                <ChevronRight />
              </a>
            ) : (
              <div className="empty-notice">
                <span>
                  <BellOff />
                </span>
                Không có thông báo mới
              </div>
            )}
          </section>
        )}
      </div>
      <button
        className="user"
        aria-label={"Tài khoản của " + user.display_name}
        aria-expanded={account}
        aria-controls={account ? "account-menu" : undefined}
        onClick={() => setActive(account ? null : "user")}
      >
        {identity}
        <ChevronDown />
      </button>
      {account && (
        <section className="popover" id="account-menu" aria-label="Tài khoản">
          <div className="menu-heading">
            {identity}
            {dismiss}
          </div>
          <button
            className="menu-logout"
            onClick={() => {
              close();
              void logout();
            }}
          >
            <LogOut />
            Đăng xuất
          </button>
        </section>
      )}
    </div>
  );
}
