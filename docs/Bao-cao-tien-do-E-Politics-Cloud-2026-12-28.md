# Báo cáo tiến độ E-Politics Cloud
Hệ thống kiểm tra chính trị trực tuyến cho chiến sĩ mới năm 2026
Bản bàn giao ngày 28/12/2026  •  Phạm vi đánh giá trên máy cục bộ

> Có thể trình diễn các nghiệp vụ chính trên máy thử. Chưa đủ căn cứ để nghiệm thu vận hành trên Internet. Việc nên làm tiếp theo là cấp mã đề riêng cho từng lượt thi và đưa mã đó vào báo cáo.

## 01   Đối chiếu với đề xuất sáng kiến
| Hạng mục | Kết quả đã xác nhận | Trạng thái |
| --- | --- | --- |
| Tài khoản | Đăng nhập bằng mã CSM hoặc email và mật khẩu. Phân quyền học viên, quản trị viên. Tạo, khóa và đặt lại mật khẩu. | Đã thử |
| Dữ liệu Excel | Có tệp mẫu, xem trước và báo lỗi khi nhập câu hỏi, tài khoản. Tách nhóm học viên và quản trị viên. | Đã thử |
| Ngân hàng đề | Quản lý danh mục, chọn từng câu hoặc cả nhóm, nhân bản, đặt lịch và xuất bản đề. | Đã thử |
| Ôn luyện | Chọn một hoặc nhiều chủ đề, số câu, xem giải thích, làm lại câu sai và xem lịch sử cá nhân. | Đã thử |
| Sát hạch | Giới hạn thời gian, lưu đáp án, chấm trên máy chủ, tùy chọn công bố điểm. Không trả đáp án đúng khi đang thi. | Đã thử |
| Mã đề riêng | Có lượt thi riêng, rút câu ngẫu nhiên và đảo đáp án. Chưa có mã đề hiển thị hoặc kiểm soát trùng nội dung. | Một phần |
| Liên kết và QR | Chọn đề, tải QR, mở liên kết sau đăng nhập. QR dùng địa chỉ cục bộ chưa dùng được từ điện thoại khác. | Một phần |
| Giám sát | Hai lần đầu cảnh báo. Khi máy chủ ghi nhận lần thứ ba, hệ thống tự nộp và đánh dấu để cán bộ xem xét. | Đã mô phỏng |
| Báo cáo | Biểu đồ xếp loại, tối đa 5 câu sai nhiều nhất và xuất Excel theo bộ lọc, kèm số lần rời trang. | Đã thử |

“Đã thử” áp dụng cho dữ liệu giả lập trên máy cục bộ. Chưa kiểm chứng trên hạ tầng Internet của đơn vị hoặc thiết bị thật của học viên.

---

# Mã đề riêng cho từng thí sinh
02   Công việc tiếp theo  •  Chưa triển khai

## Phân biệt ba loại mã
| Loại mã | Phạm vi | Hiện trạng |
| --- | --- | --- |
| Mã tham gia | Dùng chung cho một bài kiểm tra, được gắn vào liên kết và QR. | Đã có |
| ID lượt thi | Định danh nội bộ của lượt làm bài. Giúp mở lại đúng bộ câu hỏi đã cấp. | Đã có |
| Mã đề | Mã ngắn cho cán bộ và thí sinh đối chiếu. Ví dụ 001, 002, 003 trong cùng bài kiểm tra. | Cần bổ sung |

> Hai mã đề khác nhau vẫn có thể chứa cùng bộ câu hỏi. Cần xác định yêu cầu về trùng nội dung độc lập với yêu cầu mã duy nhất.

## Phương án đề xuất
- [ ] Giữ một QR chung. Khi bắt đầu thi, máy chủ cấp mã duy nhất trong từng bài kiểm tra. Hiển thị tối thiểu ba chữ số và cho phép vượt 999.
- [ ] Cấp mã trong giao dịch tạo lượt thi. Ràng buộc duy nhất theo bài kiểm tra và mã đề. Tải lại, vào lại hoặc gửi lại yêu cầu phải trả về cùng mã và cùng đề.
- [ ] Giữ nguyên câu hỏi của chế độ cố định. Với chế độ ngẫu nhiên, thống nhất cách tính trùng theo tập câu hỏi, thứ tự câu hay thứ tự đáp án.
- [ ] Nếu yêu cầu mỗi người nhận một tập câu khác nhau, kiểm tra số tổ hợp trước khi tổ chức. Ví dụ chọn 10 trong 10 câu chỉ có một tập câu hỏi. Báo rõ khi không đủ tổ hợp.
- [ ] Hiển thị mã trên màn hình thi, kết quả, lịch sử, bảng quản trị và Excel. Xuất dưới dạng văn bản để giữ số 0 đầu. Quy định cách hiển thị lượt thi cũ.

## Tiêu chí nghiệm thu
- [ ] Nhiều tài khoản bắt đầu đồng thời qua cùng QR nhận mã khác nhau. Hai yêu cầu của cùng học viên chỉ tạo một lượt và một mã.
- [ ] Tải lại không đổi mã, thứ tự hoặc đáp án đã lưu. Kết quả và Excel khớp với màn hình thi, kể cả khi lọc hoặc tự nộp.
- [ ] Thử cả đề cố định, ngẫu nhiên, kho câu hỏi không đủ tổ hợp và dữ liệu cũ. Điểm số và quyền truy cập vẫn giữ nguyên.

---

# Kế hoạch hoàn thiện và thí điểm
03   Các hạng mục chưa khép lại

## Điều kiện cần kiểm chứng trước khi dùng thật
| Hạng mục | Việc cần làm | Bằng chứng hoàn thành |
| --- | --- | --- |
| Hạ tầng | Cấu hình Supabase và máy chủ web thử nghiệm. Kiểm tra tên miền, HTTPS và đăng nhập bằng từng vai trò. | Biên bản thử trên địa chỉ HTTPS với tài khoản giả lập. |
| Thiết bị và QR | Quét QR từ điện thoại khác qua 4G/5G và Wi-Fi. Thử đăng nhập, bắt đầu, mất mạng, vào lại và nộp bài. | Kết quả khớp giữa thiết bị và trang quản trị. |
| Nội dung | Duyệt ngân hàng câu hỏi theo chương trình CSM. Chỉ đưa nội dung công khai đã được phép sử dụng lên hệ thống. | Danh sách câu đã duyệt và người chịu trách nhiệm. |
| Dữ liệu | Xác định phạm vi dữ liệu được phép dùng, thời hạn lưu, quyền truy cập và lịch sao lưu. | Thử khôi phục dữ liệu mẫu và đối chiếu kết quả. |
| Tải đồng thời | Thử theo quy mô dự kiến của đơn vị trong môi trường thử nghiệm. Đo thời gian phản hồi và lỗi khi bắt đầu, lưu và nộp bài. | Báo cáo số lượt, lỗi và đối chiếu bài đã lưu. |
| Giám sát | Thử chuyển ứng dụng, khóa màn hình, mất kết nối và đóng trình duyệt. Thống nhất cách rà soát sự cố. | Quy trình xử lý trường hợp ghi nhận thiếu hoặc nhầm. |

## Những giới hạn cần nêu khi trình diễn
Trình duyệt có thể không gửi được sự kiện khi bị đóng đột ngột. Một lần rời màn hình cũng có thể do thao tác ngoài ý muốn. Cảnh báo cần được cán bộ rà soát trước khi kết luận.
Biểu đồ hiện dùng ngưỡng minh họa Giỏi từ 8, Khá từ 6,5, Trung bình từ 5 và Dưới trung bình dưới 5. Nhóm câu sai tính cả câu bỏ trống. Cần thống nhất ngưỡng với đơn vị.

## Phát triển sau phần mã đề
- [ ] Bổ sung câu hỏi có âm thanh và video nếu giữ mục tiêu đa phương tiện trong đề xuất.
- [ ] Cân nhắc bảng giám sát trực tiếp, nhật ký quản trị, ngưỡng xếp loại tùy chỉnh và xuất PDF. Đây là các đề xuất mở rộng.

---

# Hướng dẫn tiếp tục dự án
04   Tệp cần mở và cách kiểm tra lại

## Bản đồ mã nguồn
| Thành phần | Tệp hoặc vị trí |
| --- | --- |
| Tạo lượt, lưu đề, chấm điểm | supabase/migrations/001.sql • quiz.begin_exam và quiz.finish |
| Ghi nhận rời trang | supabase/migrations/003_student_exam.sql và app/use-exam-exits.ts |
| Lịch sử ôn luyện | supabase/migrations/004_practice_history.sql và lib/practice-history.ts |
| Thay đổi cơ sở dữ liệu tiếp theo | Đề xuất thêm 005_exam_codes.sql trong supabase/migrations và cập nhật phần nâng cấp trong lib/demo.mjs. |
| API, giao diện thi và kết quả | app/api/[...path]/route.ts, app/ui.tsx, app/runner.tsx, app/portal.tsx và app/result-report.tsx |
| Báo cáo và Excel | lib/report.ts, lib/report-export.ts và app/report-charts.tsx |
| Kiểm thử | tests/quiz.mjs và tests/browser.mjs |

## Kết quả lần rà soát gần nhất
Đã đạt kiểm tra mã nguồn, kiểu dữ liệu, hai bài kiểm thử cơ sở dữ liệu và kịch bản Edge với dữ liệu thử riêng. Kịch bản bao gồm đăng nhập, thi, ôn luyện, QR, Excel, báo cáo và mô phỏng lần rời trang thứ ba. Bản dựng cục bộ đã thành công trước lần rà soát.
Sau khi thay đổi, dùng Node.js theo .nvmrc. Chạy lần lượt npm.cmd run lint, npm.cmd run typecheck, npm.cmd test, npm.cmd run build và npm.cmd run test:browser. Xem README.md để khởi động lại bản thử. Không đưa mật khẩu hoặc thư mục .local vào tài liệu chia sẻ.

## Đo hiệu quả thực tế
Mục tiêu giảm 100% chi phí in đề và 95% thời gian chấm chưa được đo. Khi thí điểm, so sánh hai đợt tương đương về số người và số câu. Ghi riêng chi phí in, thời gian chấm, nhân lực, hosting, tên miền và bảo trì.

## Nội dung có thể gửi cho lần làm việc sau
> Đọc báo cáo tiến độ ngày 28/12/2026 trong docs. Tiếp tục mục 02 về mã đề riêng, giữ QR chung và dữ liệu cũ. Triển khai trên bản cục bộ, kiểm tra cấp mã đồng thời, vào lại, hiển thị và xuất Excel. Báo rõ phần nào đã đạt và phần nào còn cần thống nhất về trùng nội dung.
