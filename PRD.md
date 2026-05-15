

---

# TÀI LIỆU YÊU CẦU TÍNH NĂNG & NGHIỆP VỤ (HỆ THỐNG ENGLISH OPEN-SOURCE)

## 1. MÔ TẢ USER STORIES (NGƯỜI DÙNG & ADMIN)

| Tính năng | User Story | Lợi ích |
| --- | --- | --- |
| **Học Flashcard (Leitner)** | Là người học, tôi muốn hệ thống tự nhắc lại các từ khó thường xuyên hơn từ dễ. | Ghi nhớ từ vựng bền vững, khoa học mà không bị quá tải. |
| **Yêu thích & Sổ tay** | Là người học, tôi muốn lưu các từ vựng/cấu trúc hay vào sổ tay riêng. | Dễ dàng ôn tập lại những kiến thức cá nhân đang thiếu sót. |
| **Đóng góp nội dung** | Là cộng tác viên, tôi muốn soạn thảo bộ từ vựng hoặc đề thi để gửi lên hệ thống. | Tạo kho học liệu khổng lồ cho cộng đồng, giúp đỡ các em học sinh nghèo. |
| **Bảng xếp hạng (BXH)** | Là học sinh, tôi muốn thấy tên mình trên BXH đóng góp hoặc điểm thi. | Tạo động lực thi đua và ghi nhận sự đóng góp của cộng đồng. |
| **Cấu hình đề thi** | Là Admin, tôi muốn tùy chỉnh số câu hỏi, loại câu hỏi và thời gian làm bài. | Tạo ra các bài kiểm tra phù hợp với nhiều trình độ từ mất gốc đến IELTS. |
| **Báo cáo lỗi (Report)** | Là người học, tôi muốn báo cáo một câu hỏi có đáp án sai hoặc nội dung xấu. | Đảm bảo chất lượng nội dung sạch và chính xác cho mã nguồn mở. |

---

## 2. PHÂN TÍCH LUỒNG NGHIỆP VỤ (WORKFLOW)

### A. Luồng Đóng góp & Duyệt nội dung (UGC Workflow)

1. **Gửi nội dung:** Người dùng (Contributor) soạn nội dung -> Hệ thống kiểm tra qua bộ lọc từ cấm (Blacklist) -> Nếu sạch, lưu trạng thái `Pending`.
2. **Kiểm duyệt:** Moderator/Admin nhận thông báo bài mới -> Xem chi tiết nội dung -> Quyết định:
* *Phê duyệt:* Chuyển trạng thái `Approved`, công khai trên hệ thống, cộng điểm đóng góp cho người viết.
* *Từ chối:* Chuyển trạng thái `Rejected`, gửi kèm lý do (ví dụ: sai chính tả, nội dung sơ sài).


3. **Hậu kiểm:** Người dùng khác có thể nhấn "Báo cáo" nếu phát hiện sai sót sau khi duyệt.

### B. Luồng Làm bài thi (Exam Workflow)

1. **Khởi tạo:** Người dùng chọn bài thi -> Hệ thống tải danh sách câu hỏi và bắt đầu đếm ngược thời gian.
2. **Làm bài:** Người dùng chọn đáp án -> Hệ thống lưu tạm (Local Storage) để tránh mất bài nếu rớt mạng.
3. **Nộp bài:**
* Người dùng chủ động nhấn "Nộp bài".
* Hết thời gian: Hệ thống tự động thu bài và khóa tương tác.


4. **Kết quả:** Hệ thống tính điểm dựa trên Config -> Hiển thị số câu đúng/sai -> Lưu điểm vào BXH bài thi đó.

---

## 3. RÀNG BUỘC NGHIỆP VỤ (BUSINESS RULES)

* **Ràng buộc nội dung xấu:** Nếu một nội dung (từ vựng/bài viết) nhận đủ **5 lượt báo cáo (Report)** từ 5 người dùng khác nhau, hệ thống sẽ tự động chuyển trạng thái về `Hidden` (Ẩn) và gửi thông báo khẩn cấp cho Admin.
* **Ràng buộc đóng góp:** Chỉ những người dùng đã xác thực Email mới được quyền đóng góp nội dung để tránh Spam.
* **Ràng buộc làm bài thi:** Một bài thi chỉ được ghi nhận kết quả vào BXH ở lần làm đầu tiên (hoặc tính điểm cao nhất tùy cấu hình) để đảm bảo tính công bằng.
* **Ràng buộc thuật toán Flashcard:** Một từ vựng chỉ được coi là "Đã thuộc" khi người dùng trả lời đúng 3 lần liên tiếp ở các khoảng thời gian khác nhau theo logic Leitner.
* **Ràng buộc xếp hạng:** BXH "Đại sứ tri thức" chỉ tính những nội dung đã được trạng thái `Approved`. Nếu nội dung bị xóa sau đó, điểm đóng góp sẽ bị trừ tương ứng.

---

## 4. TÍNH NĂNG MỞ RỘNG (MÃ NGUỒN MỞ)

1. **Module Xuất bản (Export):** Tự động chuyển đổi các bộ từ vựng "Yêu thích" thành file PDF theo mẫu sẵn (dàn trang đẹp) để học sinh in ra học offline.
2. **Đấu trường 1vs1 (Socket.io):** Hệ thống tìm ghép cặp ngẫu nhiên 2 người đang online để thi nối từ trong 60 giây.
3. **Thống kê cá nhân (Learning Analytics):** Biểu đồ cột thể hiện số lượng từ vựng đã học được theo từng tuần/tháng để học sinh tự theo dõi sự tiến bộ.
4. **Hệ thống phân cấp (Achievement):** Danh hiệu ảo như "Mầm non" -> "Chiến binh" -> "Thông thái" dựa trên tổng điểm tích lũy.

---
## 4. YÊU CẦU GIAO DIỆN
1. Giao diện sinh động đẹp mắt dựa theo notbookllm và tainwind.config và file /frontend/DESIGN.md, có animation phục vụ các độ tuổi từ 6 tuổi -> người đi làm. 
2. Có phân cấp ra user (người dùng cuối), trang quản trị admin. Trang nào cần authen trang nào cần public và trang nào loại user nào được vào.
## 5. YÊU CẦU VỀ TÍNH NĂNG VÀ TECH
1. Đọc các file .md để đọc cấu trúc source và các thư viện cần dùng, nếu thiếu có thể tự bổ sung và cập nahatj lại vào file .md tương ứng 
2. Thiết kế UI như 1 designer và tổ chức các cấu trúc source, components có thể tại sử dụng để clean architechture và sử dụng lâu dài, Không để cùng 1 chức năng mà nằm rải rác nhiều nơi. 
3. Code gọn sạch sẽ tổ chức tối ưu để dễ chỉnh sửa