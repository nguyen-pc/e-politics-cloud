# E-Politics Cloud

[Triển khai Vercel và Supabase](docs/DEPLOY.md) · [Tiến độ và phần còn lại](docs/Bao-cao-tien-do-E-Politics-Cloud-2026-12-28.md)

Ứng dụng ôn tập và kiểm tra tiếng Việt. Dùng Next.js App Router, TypeScript, Tailwind, Supabase Auth SSR và PostgreSQL. Chỉ sử dụng dữ liệu giáo dục công khai và tài khoản giả lập để trình diễn.

## Chạy thử trên Windows

Mở PowerShell mới trong thư mục dự án. Máy đã có Node.js 24.24.0 qua NVM và các thư viện. Dùng `npm.cmd ci` khi cài lại từ package-lock.json.

```powershell
nvm use 24.24.0
npm.cmd run dev -- -H 127.0.0.1
```

## Đăng nhập trên máy cá nhân

Đã khởi tạo tài khoản trên máy này. Khi cài trên máy mới, chạy `npm.cmd run init:local` một lần trước khi khởi động web. Lệnh này tạo cơ sở dữ liệu PGlite trong `.local/postgres` và ghi mật khẩu ngẫu nhiên ban đầu vào `.local/accounts.txt`. Mở tệp trên máy để xem, lưu mật khẩu vào nơi riêng tư và xóa tệp khi đã lưu. Không gửi tệp này hoặc thư mục .local cho người khác. Tệp không tự cập nhật khi đổi mật khẩu.

Mở http://127.0.0.1:3000/login và nhập mã chiến sĩ mới (CSM) hoặc email cùng mật khẩu tương ứng. Máy chủ xác định vai trò từ hồ sơ đang hoạt động.

| Mã hoặc email | Vai trò | Màn hình sau đăng nhập |
| --- | --- | --- |
| admin@example.com | Quản trị viên | /admin |
| CSM0001 | Học viên mẫu, dùng mật khẩu của student@example.com | / |

Quản trị viên có thể nhập mã học tập riêng khi cấp tài khoản. Để trống mã để hệ thống cấp tự động, sau đó xem mã ở **Tài khoản**. Mã gồm 4–32 ký tự chữ và số, có thể dùng dấu gạch ngang hoặc gạch dưới sau ký tự đầu. Email học viên không bắt buộc. Khi không nhập email, máy chủ tạo địa chỉ nội bộ ngẫu nhiên thuộc example.com để dùng với Auth. Tài khoản đã có email vẫn đăng nhập được bằng email. Không nhập mã quân nhân thật vào bản thử nghiệm.

Quản trị viên vào **Tài khoản** để cấp tài khoản học viên, khóa, mở khóa hoặc đặt mật khẩu mới. Khóa hoặc đổi mật khẩu sẽ kết thúc các phiên của tài khoản đó. Thời hạn phiên ứng dụng là 12 giờ. Đăng xuất trước khi chuyển tài khoản. Học viên có thể vào **Tham gia kiểm tra** với mã **EPC2026**. Mở liên kết đề trước khi đăng nhập sẽ giữ lại mã đề.

Chỉ dùng một tiến trình máy chủ cục bộ tại một thời điểm. Tài khoản và kết quả được giữ trên đĩa qua các lần khởi động lại. Chế độ này dùng dữ liệu minh họa và chỉ dành cho máy cá nhân. Mã QR chứa địa chỉ loopback chỉ dùng được trên cùng máy.

Để chạy bản build cục bộ, dừng máy chủ cũ bằng Ctrl+C, sau đó chạy

```powershell
npm.cmd run build
$env:DEMO_MODE='true'
npm.cmd start -- -H 127.0.0.1
```

## Kết nối một dự án Supabase thử nghiệm mới

1. Tắt đăng ký công khai trong Supabase Auth. Trong SQL Editor, chạy lần lượt các tệp trong `supabase/migrations` gồm `001.sql`, `002_sessions.sql`, `003_student_exam.sql`, `004_practice_history.sql`, `005_exam_builder.sql` và `006_flexible_choices.sql`. Chỉ chạy những tệp chưa áp dụng. Cơ sở dữ liệu cục bộ tự áp dụng các bản từ 003 đến 006 khi mở lại. Tài khoản trên máy và tài khoản Supabase độc lập. Schema riêng quiz bật RLS và từ chối truy cập trực tiếp từ anon và authenticated. API máy chủ dùng kết nối có quyền chủ sở hữu schema, kiểm tra danh tính qua getUser và vai trò trong profiles. Không đưa schema quiz vào API công khai.
2. Sao chép .env.example thành .env.local. Đặt DEMO_MODE=false. Điền NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_SERVICE_ROLE_KEY, DATABASE_URL (chuỗi PostgreSQL hỗ trợ SSL, kết nối trực tiếp hoặc pooler), NEXT_PUBLIC_APP_URL (đúng origin, ví dụ http://127.0.0.1:3000, không có dấu / cuối). Chỉ giữ khóa service role và chuỗi kết nối trên máy chủ.
3. Tự đặt ADMIN_PASSWORD và STUDENT_PASSWORD riêng, tối thiểu 12 ký tự. Chạy `npm.cmd run seed` một lần trên dự án trống. Script tạo admin@example.com, student@example.com, ba danh mục, câu hỏi mẫu và đề EPC2026. Xóa hai biến mật khẩu sau khi tạo. Khởi động lại web. Tạo học viên và đặt lại mật khẩu cần Supabase Auth.
4. Khi được phép triển khai, nhập dự án Next.js vào Vercel, khai báo các biến kết nối ở bước 2 theo từng môi trường, dùng origin HTTPS chính xác. Không đưa .env.local hoặc mật khẩu seed vào Git. Kiểm tra lại đăng nhập và phân quyền với tài khoản giả lập trước khi chia sẻ. Chưa triển khai và chưa kiểm thử với Supabase thật.

## Chia sẻ đề bằng mã QR

Trong **Quản trị → Đề kiểm tra**, bấm **Mã QR** ở dòng đề đã xuất bản và chưa hết hạn. Dùng ô **Chọn đề kiểm tra** để chuyển đề ngay trong cửa sổ. Bấm mã tham gia để sao chép mã, **Sao chép liên kết** để lấy đường dẫn, hoặc **Tải mã QR** để lưu ảnh PNG. Đề nháp cần được xuất bản trước. Với đề đã đóng, dùng **Nhân bản**, đặt thời gian mới, lưu rồi xuất bản.

Học viên quét mã hoặc mở liên kết, đăng nhập, chọn **Tìm bài kiểm tra** và **Bắt đầu làm bài** khi đề mở. QR trỏ đến địa chỉ web hiện tại. Địa chỉ 127.0.0.1 hoặc localhost chỉ dùng được trên máy đang chạy web.

## Quy tắc rời màn hình

Trước khi thi, học viên được thông báo về việc ghi nhận trang bị ẩn hoặc bị đóng. Chuyển tab, thu nhỏ, chuyển ứng dụng, khóa màn hình, tải lại hoặc rời trang có thể phát sinh một lần. Việc ôn luyện không áp dụng quy tắc này. Hai lần đầu hiện cảnh báo. Khi máy chủ ghi nhận lần thứ ba trong cùng lượt thi còn hạn, hệ thống chấm các đáp án đã lưu và đóng lượt thi. Kết quả và bảng Excel hiển thị số lần cùng cảnh báo để xem xét. Trang quản trị hiển thị dữ liệu khi mở hoặc tải lại báo cáo.

Chỉ ghi nhận sự kiện rời trang của bài thi, không đọc tab khác, không dùng camera, không ghi màn hình. Mỗi sự kiện dùng một mã ngẫu nhiên để tránh tính trùng khi gửi lại. Trình duyệt có thể mất sự kiện nếu bị buộc tắt, mất mạng hoặc thiết bị tắt đột ngột. Sự kiện chưa gửi được sẽ được thử lại khi mở cùng bài trên cùng trình duyệt. Không coi số lần này là bằng chứng kết luận gian lận. Trước khi dùng thật cần phê duyệt quy trình, thông báo cho người thi và có cơ chế rà soát sự cố.

## Xuất bảng kết quả

Biểu đồ xếp loại dùng ngưỡng minh họa Giỏi từ 8, Khá từ 6,5 đến dưới 8, Trung bình từ 5 đến dưới 6,5 và Dưới trung bình dưới 5. Xếp loại không thay đổi điểm đạt của đề. Biểu đồ câu sai nhóm theo nội dung, gồm câu bỏ trống, lấy tối đa năm câu có số lượt sai lớn nhất. Các kết quả mẫu cũ chỉ có điểm tổng không dùng để tính số câu sai. Hai biểu đồ đi theo bộ lọc và chỉ tính bài đã chấm.

Ở **Quản trị → Kết quả**, có thể kết hợp tên bài, tên học viên, ngày bắt đầu làm bài theo giờ Việt Nam, khoảng điểm và kết quả. Hai ô tên hỗ trợ tìm một phần và bỏ dấu tiếng Việt. Mốc ngày và điểm đều được tính vào kết quả. Để trống một đầu nếu muốn lọc từ một mốc trở lên hoặc trở xuống. Khi lọc theo điểm, các bài chưa có điểm sẽ không được tính.

Đối chiếu số dòng khớp trước khi nhấn **Xuất Excel**. Tệp có thêm số câu đúng, tổng số câu và ngày nộp. Chọn **Xóa bộ lọc** để xuất toàn bộ. Nếu danh sách lượt làm bài thay đổi trong lúc lọc, hãy tải lại trang để xem dữ liệu mới.

## Nhập tài khoản bằng Excel

Trong **Quản trị → Tài khoản**, chọn tab **Học viên** hoặc **Quản trị viên**, sau đó chọn **Tải mẫu Excel**. Hai mẫu có cột khác nhau. Dùng tệp .xlsx tối đa 500 KB và 200 dòng dữ liệu, giữ nguyên tiêu đề và nhập từ dòng 2.

- Học viên cần họ tên, mã CSM hoặc email, và mật khẩu ban đầu. Nếu chỉ nhập email, hệ thống tự cấp mã.
- Quản trị viên cần họ tên, email quản trị và mật khẩu ban đầu. Kiểm tra đúng danh sách rồi tích xác nhận cấp quyền quản trị.
- Dùng mật khẩu riêng cho mỗi người, tối thiểu 12 ký tự, tối đa 72 byte, không có khoảng trắng ở hai đầu. Tệp chứa mật khẩu dạng rõ nên cần lưu riêng và xóa sau khi cấp tài khoản. Không đưa tệp vào Git.

Chọn **Tải lên Excel** để kiểm tra từng dòng. Nếu có lỗi hoặc trùng mã hay email, sửa tệp và chọn lại. Bản xem trước không hiển thị mật khẩu. Chỉ bấm **Xác nhận nhập** khi danh sách hợp lệ. Cơ sở dữ liệu cục bộ dùng một giao dịch cho cả tệp. Với Supabase, tài khoản Auth được tạo ngoài giao dịch, ứng dụng sẽ thử thu hồi các tài khoản vừa tạo nếu giao dịch thất bại. Luồng Supabase chưa được kiểm thử trên máy chủ thật.

## Dùng Excel cho câu hỏi

Trong **Quản trị → Câu hỏi**, chọn **Tải mẫu Excel**. Tệp `mau-cau-hoi.xlsx` có ba trang. Nhập từ dòng 2 của trang **Câu hỏi**. Trang **Hướng dẫn** chứa hai ví dụ không được nhập tự động. Trang **Danh mục** cung cấp lựa chọn cho cột A. Tải mẫu mới sau khi thêm hoặc sửa danh mục trên web.

Chọn **Tải lên Excel** và xem số câu hợp lệ. Nếu có lỗi, sửa theo số dòng rồi bấm **Chọn tệp khác** để tải lại. Chỉ khi bấm **Xác nhận nhập** thì hệ thống mới ghi dữ liệu. Dòng trống được bỏ qua. Không dùng công thức.

Tệp .xlsx dùng trang đầu, tối đa 500 KB và 200 dòng dữ liệu. Dòng 1 gồm Danh mục, Câu hỏi, các lựa chọn A, B, C… rồi Đáp án, Giải thích, Loại. Nhập liên tiếp ít nhất hai lựa chọn khác nhau, bỏ trống các ô cuối không dùng. Nếu cần thêm, chèn cột trước Đáp án và đặt nhãn liên tiếp F, G… Z, AA, AB… Mẫu cũ A–D vẫn dùng được.

Nhập nhãn của một lựa chọn đã điền vào cột Đáp án. Khi nhập vào ngân hàng, chọn danh mục có sẵn và loại Ôn hoặc Thi. Khi nhập trực tiếp vào đề, dùng loại Thi và có thể để trống danh mục. Sửa các dòng lỗi rồi xác nhận nhập. Chỉnh sửa câu hỏi tạo phiên bản mới và lưu trữ bản cũ để giữ nguyên đề đã phát hành.

## Kiểm tra

- `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd test`, `npm.cmd run build`.
- Sau khi build, `npm.cmd run test:browser` dùng Edge headless và tài khoản thử nghiệm ngẫu nhiên trên máy chủ riêng trong bộ nhớ tại 127.0.0.1:3107. Ảnh kiểm tra giao diện nằm trong .demo.
- PGlite xử lý giao dịch tuần tự. Vẫn cần kiểm thử nhiều kết nối PostgreSQL thật đồng thời, phân quyền Supabase, tải, bảo mật và khả năng truy cập trước khi dùng chính thức.

Tài liệu yêu cầu và tiến độ nằm trong docs. Không dùng dữ liệu cá nhân hoặc hồ sơ đơn vị thật.
