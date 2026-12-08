# Kiểm thử – UIT Connect

Kế hoạch và ca kiểm thử: [TEST_PLAN.md](TEST_PLAN.md), [TEST_CASES.md](TEST_CASES.md), kết quả [test-results.txt](test-results.txt), lỗi [BUGS.md](BUGS.md).
Dải ID đã dùng: [SEED-VA-ID.md](SEED-VA-ID.md).

## Quy tắc

- Mỗi chức năng phải có test case dương và âm (400 / 401 / 403 / 409).
- 401/403 kiểm thử bằng phiên đăng nhập thật (`npm run test:auth`); ca 401 của API cần `AUTH_MODE=session`.
- Test xong phải dọn dữ liệu đã tạo. Đặt lại dữ liệu thử của chức năng ứng tuyển bằng `database/reset.sql` trước khi test hoặc demo.
- Subagent `test-runner` chạy các bộ ở cổng 3121, đúng `AUTH_MODE`; không chạy `test:auth` trừ khi được yêu cầu.

## Bộ test tự động (Bài thực hành 5) – CSDL test riêng

- `backend/tests/{unit,integration,e2e}/`, `node:test` + `playwright-core`.
- Chạy trên **CSDL test riêng** (project Supabase `uit-connect-test`), không đụng CSDL dùng chung.
- Cần `backend/.env.test` (mẫu `.env.test.example`, có `DATABASE_URL`; không commit).
- `npm run test:db-setup`: xóa và dựng lại CSDL test từ `schema.postgres.sql` + mọi migration + seed (tự chặn nếu trỏ CSDL chung). Thêm seed mới thì thêm vào danh sách trong `backend/scripts/setup-test-db.js`.
- `npm test`: 26 ca, cần Chrome cho E2E. `npm run test:unit`: không cần mạng.
- Kết quả tham chiếu (04/12/2026): 25/26 đạt; TC-19 đỏ do BUG-01.

## Script test cũ (`backend/scripts/test-*.js`) – CSDL dùng chung

Mở máy chủ (`npm start`) ở một terminal, chạy lệnh ở terminal khác trong `backend/`. **Khởi động lại máy chủ trước mỗi lần chạy.** Script tự dọn dữ liệu.

| Lệnh | `AUTH_MODE` | Kiểm tra / lưu ý |
| --- | --- | --- |
| `npm run test:public` | `test` | API công khai, chỉ đọc |
| `npm run test:sv-rd` | `test` | Bài toán R&D phía SV (cần migration 006 + `seed_sv_rd.sql`; `TEST_STUDENT_ID=9101`, giá trị khác làm trượt 9 ca) |
| `npm run test:auth` | `session` | Đăng nhập và phân quyền (cần migration 007 + `seed_auth.sql`); **tạm đổi mật khẩu SV 9102** rồi khôi phục: báo nhóm trước khi chạy |
| `npm run test:team-join` | `session` | Duyệt đơn xin vào nhóm (migration 009, `seed.sql`, `seed_dn.sql`, `seed_auth.sql`) |
| `npm run test:team-profile` | `session` | Hồ sơ nhóm, ảnh nhóm, đếm đơn chờ (migration 010, 011) |
| `npm run test:team-invite` | `session` | Lời mời vào nhóm (migration 012) |
| `npm run test:team-manage` | `session` | Thành viên, tin tuyển, portfolio (migration 013) |
| `npm run test:lab-topics` | `session` | Tìm kiếm / lọc đề tài Lab SV-07 |
| `npm run test:advisors` | `session` | Danh bạ GV và yêu cầu cố vấn SV-08 (migration 014) |

- Kết quả tham chiếu (30/11/2026, commit `5e33dc7`): 9 script, **508/508 ca đạt**.
- `backend/scripts/test-student-projects-api.js` (SV-05) do subagent viết, **chưa chạy lần nào** và chưa có trong `package.json`: chạy thử, sửa kỳ vọng sai rồi mới thêm vào.
- Chưa phủ: xuất PDF của CV (`cv-pdf.service.js`); các API còn lại phải thử bằng tay trên giao diện.
