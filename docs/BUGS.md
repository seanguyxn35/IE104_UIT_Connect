# Danh sách lỗi – UIT Connect (Bài thực hành 5)

Lỗi được ghi nguyên trạng, **không sửa test để test xanh**. Test tương ứng vẫn đỏ cho đến khi code được sửa.

## BUG-01: Ứng tuyển được vào đề tài Lab đã đóng (đã sửa)
- **Bước tái hiện:**
  1. Có đề tài `status = 'Closed'` (test tạo đề tài 9045), còn chỗ, SV chưa ứng tuyển.
  2. SV 9101 đăng nhập, gọi `POST /api/lab-applications` với `{ "topicId": 9045 }`.
- **Kết quả mong đợi:** 409 và không tạo đơn. Đề tài đã đóng thì GV không còn nhận người.
- **Kết quả thực tế:** 201 và CSDL có thêm một đơn `Pending` (`{"applicationId":8,"topicId":9045,"studentId":9101,"status":"Pending"}`).
- **Nguyên nhân:** `applyToTopic` trong `backend/src/sv/07-cho-ghep-nhom/ung-tuyen-lab.service.js` chỉ đọc `topic_id, slots`. Hàm không kiểm tra `status` hay `deadline`, nên đọc code thì đề tài `Paused` / `Filled` và đề tài quá hạn cũng sẽ nhận đơn. Giao diện SV-07 ẩn nút ứng tuyển, nhưng gọi thẳng API thì vẫn qua.
- **Mức độ nghiêm trọng:** Trung bình. Không lộ dữ liệu, nhưng GV nhận đơn ở đề tài đã đóng và sai quy tắc nghiệp vụ.
- **Phát hiện bởi:** TC-19, `backend/tests/integration/ung-tuyen-lab.test.js`.
- **Đã sửa (09/12/2026):** `applyToTopic` kiểm tra đề tài `Open` và chưa quá hạn (ngày Việt Nam, như `/api/lab-topics`) trước R2, không thì 409 `TOPIC_CLOSED`. TC-19 kiểm tra cả mã lỗi.

## BUG-02: Lược đồ CSDL không chạy được trên CSDL trống (đã sửa)
- **Bước tái hiện:** chạy `database/schema.postgres.sql` trên một project Supabase mới (`npm run test:db-setup`).
- **Kết quả mong đợi:** tạo đủ bảng, không lỗi.
- **Kết quả thực tế:** `relation "ix_advisor_request_lecturer" already exists`. File khai báo chỉ mục này hai lần (dòng 793–794).
- **Mức độ nghiêm trọng:** Thấp. CSDL đang dùng không bị ảnh hưởng, nhưng thành viên mới không dựng được CSDL từ file chính thức.
- **Phát hiện bởi:** bước chuẩn bị môi trường test (`backend/scripts/setup-test-db.js`), không phải một test case.
- **Đã sửa:** bỏ dòng trùng và giữ bản `(lecturer_id, status)`, khớp `migrations/014_sv_yeu_cau_co_van.sql`.

## Đã thử nhưng không thấy lỗi
- Đăng nhập: email không tồn tại và sai mật khẩu trả cùng thông báo; sai mật khẩu thì phải chờ 30 giây mới nhập lại; tài khoản bị khóa / chưa xác thực bị chặn; người chưa đăng nhập bị 401; sai vai trò bị 403.
- SV-08: giới hạn 3 yêu cầu chờ, 3 tệp, kích thước tệp (khi đó 5 MB), chặn tệp không phải PDF đều đúng.
- SV-07: R1, R2, R3 (kể cả biên `Accepted = slots`) đúng.
