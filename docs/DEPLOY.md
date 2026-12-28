# Triển khai E-Politics Cloud trên Vercel và Supabase

Mục tiêu của lần triển khai đầu là kiểm tra trên HTTPS với dữ liệu giả lập. Dữ liệu PGlite trên máy không tự đồng bộ lên Supabase. Không đưa thư mục .local, tài khoản thật, tài liệu nội bộ hay tệp chứa khóa lên GitHub.

## 1. Chuẩn bị Supabase

1. Tạo dự án riêng, lưu mật khẩu cơ sở dữ liệu trong trình quản lý mật khẩu và tắt tự đăng ký công khai trong Auth. Giữ đăng nhập email và mật khẩu.
2. Trong SQL Editor, chạy theo thứ tự [001](../supabase/migrations/001.sql), [002](../supabase/migrations/002_sessions.sql), [003](../supabase/migrations/003_student_exam.sql) và [004](../supabase/migrations/004_practice_history.sql). Chỉ chạy các bản chưa áp dụng. Không đưa schema quiz vào danh sách schema công khai.
3. Tạo một người dùng quản trị đã xác nhận email trong Authentication → Users. Sao chép UUID của người dùng.
4. Mở [bootstrap-admin.sql](../supabase/bootstrap-admin.sql) trong SQL Editor. Chỉ thay UUID toàn số 0 và tên mẫu ở hai dòng khai báo biến trong bản sao trên SQL Editor. Giữ các điều kiện kiểm tra bên dưới. Chạy một lần khi bảng hồ sơ còn trống. Không commit thông tin cá nhân. Không chạy npm run seed trên cơ sở dữ liệu vận hành vì lệnh đó tạo tài khoản và bài thi mẫu.
5. Dùng ứng dụng để tạo các tài khoản tiếp theo. Không cấp quyền quản trị bằng thông tin người dùng tự nhập.

## 2. Chuẩn bị Vercel

Nhập kho nguyen-pc/e-politics-cloud từ GitHub, chọn nhánh main, thư mục gốc của kho và Next.js. Dùng Node.js 24.x theo package.json. Giữ cấu hình build mặc định của Next.js, dùng npm ci để cài gói và npm run build để dựng. Không chọn xuất trang tĩnh.

Đặt các biến sau trong môi trường Production. Chọn miền HTTPS chính thức trước khi chạy thử. Nếu tên miền được cấp sau lần dựng đầu, cập nhật NEXT_PUBLIC_APP_URL và triển khai lại. Dùng dự án Supabase độc lập cho Preview nếu cần chạy thử các nhánh khác.

| Biến | Giá trị |
| --- | --- |
| NEXT_PUBLIC_APP_URL | Origin HTTPS đúng với tên miền đang mở, ví dụ https://ten-du-an.vercel.app, không có dấu / cuối. |
| NEXT_PUBLIC_SUPABASE_URL | Project URL của Supabase. |
| NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY | Publishable key của đúng dự án. |
| SUPABASE_SERVICE_ROLE_KEY | Khóa quản trị phía máy chủ của cùng dự án. Đặt dạng Sensitive, không dùng tiền tố NEXT_PUBLIC_. |
| DATABASE_URL | Chuỗi PostgreSQL từ Connect → Transaction pooler, cổng 6543. Mã hóa ký tự đặc biệt của phần mật khẩu theo URL. Đặt dạng Sensitive. |
| DEMO_MODE | false |

Không đặt ADMIN_PASSWORD, STUDENT_PASSWORD, LOCAL_TEST_DB hoặc các biến TEST_* trên Vercel. Không gửi khóa vào chat. Mã máy chủ dùng kết nối SSL và prepare: false trong lib/db.ts.

## 3. Nghiệm thu bản triển khai

- [ ] Kiểm tra build và đăng nhập quản trị bằng miền chính thức. Cập nhật Site URL của Supabase Auth khớp với miền đó.
- [ ] Tạo học viên giả lập, tạo danh mục, thêm câu hỏi ôn luyện và thi riêng biệt. Xuất bản đề ngắn.
- [ ] Từ điện thoại dùng mạng khác, quét QR, đăng nhập bằng mã CSM, làm bài và kiểm tra kết quả sau khi tải lại.
- [ ] Với lượt thử khác, kiểm tra cảnh báo và tự nộp khi máy chủ nhận lần rời trang thứ ba. Đối chiếu biểu đồ, bộ lọc, Excel và lịch sử ôn luyện.
- [ ] Trước khi dùng dữ liệu thật, duyệt nội dung, kiểm tra phân quyền, tải đồng thời, sao lưu và thử khôi phục. Nếu có lỗi, tạm ngừng chia sẻ đề. Quay lại bản Vercel ổn định gần nhất nếu tương thích với schema. Việc quay lại mã nguồn không hoàn tác thay đổi cơ sở dữ liệu.

Tham khảo [kết nối PostgreSQL của Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres), [phiên bản Node.js trên Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions) và [GitHub trên Vercel](https://vercel.com/docs/deployments/git/vercel-for-github).
