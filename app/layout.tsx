import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/500.css";
import "@fontsource/be-vietnam-pro/600.css";
import "@fontsource/be-vietnam-pro/700.css";
import "./style.css";
import "./access.css";
import "./admin.css";
import "./select.css";
export const metadata = {
  title: "E-Politics Cloud | Học tập và kiểm tra",
  description:
    "Ôn luyện kiến thức, tham gia kiểm tra và theo dõi kết quả học tập.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
