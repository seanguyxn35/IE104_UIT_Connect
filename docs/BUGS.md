# Danh sách lỗi – UIT Connect (Bài thực hành 5)

Lỗi được ghi nguyên trạng, **không sửa test để test xanh**. Test tương ứng vẫn đỏ cho đến khi code được sửa.

## BUG-01: Ứng tuyển được vào đề tài Lab đã đóng
- **Bước tái hiện:**
  1. Có đề tài `status = 'Closed'` (test tạo đề tài 9045), còn chỗ, SV chưa ứng tuyển.
  2. SV 9101 đăng nhập, gọi `POST /api/lab-applications` với `{ "topicId": 9045 }`.
- **Kết quả mong đợi:** 409 và không tạo đơn. Đề tài đã đóng thì GV không còn nhận người.
- **Kết quả thực tế:** 201 và CSDL có thêm một đơn `Pending` (`{"applicationId":8,"topicId":9045,"studentId":9101,"status":"Pending"}`).
- **Nguyên nhân:** `applyToTopic` trong `backend/src/sv/07-cho-ghep-nhom/ung-tuyen-lab.service.js` chỉ đọc `topic_id, slots`. Hàm không kiểm tra `status` hay `deadline`, nên đọc code thì đề tài `Paused` / `Filled` và đề tài quá hạn cũng sẽ nhận đơn. Giao diện SV-07 ẩn nút ứng tuyển, nhưng gọi thẳng API thì vẫn qua.
- **Mức độ nghiêm trọng:** Trung bình. Không lộ dữ liệu, nhưng GV nhận đơn ở đề tài đã đóng và sai quy tắc nghiệp vụ.
- **Phát hiện bởi:** TC-19, `backend/tests/integration/ung-tuyen-lab.test.js`.
- **Hướng sửa (chưa làm):** thêm bước kiểm tra trạng thái `Open` và hạn nộp trước R2, trả 409. Mã lỗi cần nhóm chốt, ví dụ `TOPIC_CLOSED`.

## BUG-02: Lược đồ CSDL không chạy được trên CSDL trống (đã sửa)
- **Bước tái hiện:** chạy `database/schema.postgres.sql` trên một project Supabase mới (`npm run test:db-setup`).
- **Kết quả mong đợi:** tạo đủ bảng, không lỗi.
- **Kết quả thực tế:** `relation "ix_advisor_request_lecturer" already exists`. File khai báo chỉ mục này hai lần (dòng 793–794).
- **Mức độ nghiêm trọng:** Thấp. CSDL đang dùng không bị ảnh hưởng, nhưng thành viên mới không dựng được CSDL từ file chính thức.
- **Phát hiện bởi:** bước chuẩn bị môi trường test (`backend/scripts/setup-test-db.js`), không phải một test case.
- **Đã sửa:** bỏ dòng trùng và giữ bản `(lecturer_id, status)`, khớp `migrations/014_sv_yeu_cau_co_van.sql`.

## Lỗi đã biết, chưa sửa (rà ngày 01/12/2026)

- SV-07: BUG-01 ở trên. Cần nhóm chốt mã lỗi (ví dụ 409 `TOPIC_CLOSED`); sửa xong TC-19 sẽ đạt.
- `schema.postgres.sql`: CHECK `advisor_request_file.file_size_kb <= 25600` (25 MB) trong khi quy tắc là 5 MB; `pending_advisor_requests` chỉ đếm `Pending` (backend coi `Pending` + `Meeting_Scheduled` là đang chờ).
- SV-06: lý do từ chối có emoji qua route nhưng vi phạm CHECK (JS đếm UTF-16, Postgres đếm ký tự); từ chối bị 409 thì giao diện không tải lại danh sách. Thiếu test `APPLICANT_INACTIVE`.
- SV-04: code gọi `/api/student-skills` đang viết thẳng trong HTML, trái quy ước "JS gọi API đặt ở `assets/js/`". Cần tách ra.

## Mâu thuẫn cần nhóm chốt

- SV-05: `Approved` đang hiện "Đã thẩm định", dễ hiểu nhầm là đã được công bố; dữ liệu mẫu ghi "đạt yêu cầu công bố" cho mục `Approved`; JS có tab "Bị từ chối" nhưng HTML không có nút.
- SV-08: `Cancelled` hiện "Đã rút", sẽ sai khi GV-05 tự hủy các yêu cầu chờ khác.
- Schema có `external_login` (`UIT_SSO`, `Microsoft365`) và màn auth 02 "SSO Microsoft 365", nhưng SSO UIT nằm ngoài phạm vi.
- `account.password_hash` cho phép NULL với SV/GV vì giả định có SSO.
- SV-06: thành viên mới (qua đơn hoặc lời mời) có được ghim lên CV công trình nhóm công bố trước khi họ vào hay không (hiện: được).

## Bảo mật (rà ngày 08/12/2026, chưa sửa – nhóm quyết)

- **`AUTH_MODE` mặc định là `test`** (`backend/src/config.js`: `process.env.AUTH_MODE || 'test'`). Thiếu biến này thì mọi API SV/DN chạy không cần đăng nhập, dưới danh nghĩa `TEST_STUDENT_ID` / `TEST_BUSINESS_ID`.
  Đề xuất: mặc định `session`; máy chủ từ chối khởi động khi `NODE_ENV=production` mà `AUTH_MODE=test`. Hiện code không đọc `NODE_ENV` ở đâu cả.
- **Mã quên mật khẩu in ra log** (`backend/src/auth/auth.service.js`, `console.log` mã 6 số kèm email) ở mọi môi trường, không có điều kiện chặn ở production. Ai đọc được log máy chủ là đặt lại được mật khẩu của bất kỳ ai.
- **Mật khẩu thử chung `MatKhau@123`** cho mọi tài khoản trong `seed_auth.sql`, **kể cả Admin 9001** `admin.uitconnect@uit.edu.vn`. Theo hướng dẫn, `seed_auth.sql` chạy trên CSDL dùng chung (`uit-connect`), cũng là CSDL dùng để demo, nên các tài khoản này (gồm Admin) đăng nhập được bằng mật khẩu công khai trong repo. Chưa truy vấn CSDL để xác nhận.
- **R3 (đủ chỗ đề tài Lab) chưa có hàm CSDL khóa dòng.** `applyToTopic` (`sv/07-cho-ghep-nhom/ung-tuyen-lab.service.js`) đếm `Accepted` rồi mới `insert`, không `FOR UPDATE`, không kiểm tra lại sau khi ghi. Hiện tại đơn mới chỉ ở `Pending` nên chưa vượt chỗ được; chỗ thật sự cần khóa là bước GV chấp nhận đơn (GV-04, chưa làm).

## Đã thử nhưng không thấy lỗi
- Đăng nhập: email không tồn tại và sai mật khẩu trả cùng thông báo; sai 5 lần thì bị khóa; tài khoản bị khóa / chưa xác thực bị chặn; người chưa đăng nhập bị 401; sai vai trò bị 403.
- SV-08: giới hạn 3 yêu cầu chờ, 3 tệp, 5 MB, chặn tệp không phải PDF đều đúng.
- SV-07: R1, R2, R3 (kể cả biên `Accepted = slots`) đúng.
