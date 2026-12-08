# Migration, seed, dải ID và tài khoản thử – UIT Connect

Quy tắc dữ liệu dùng chung (không chạy lại `schema.postgres.sql` trên CSDL chung, báo nhóm trước khi chạy `reset.sql`...): [CONTRIBUTING.md](../CONTRIBUTING.md) mục 7.

## Đổi lược đồ

- Viết file mới `database/migrations/NNN_*.sql`. **Số tiếp theo: `016`.**
- Chạy trên Supabase, cập nhật `schema.postgres.sql`, thêm file vào danh sách trong `backend/scripts/setup-test-db.js` nếu là seed (migration được nạp tự động theo thứ tự tên).

## Trạng thái lược đồ

- `schema.postgres.sql` đã có đến 003, cột `external_url` của 008 và các bảng của 009–014.
  **Chưa gộp** bảng / chỉ mục của `004_dn`, `005`, `006`, một phần `007` (`ix_login_session_account`) và view `v_giang_vien_so_lieu` của `015`.
- `schema.sql` (SQL Server) đã lệch `schema.postgres.sql` (ví dụ thiếu các cột của migration 001).
- CSDL chung đã có các cột / bảng chính của migration 001, 003 – 015 (theo ghi chép của nhóm, chưa kiểm lại trên CSDL).
- `TBD`: chưa ai chạy thử trọn quy trình dựng CSDL trống bằng tay trong SQL Editor (bộ test tự động có làm qua `npm run test:db-setup`, xem [KIEM-THU.md](KIEM-THU.md)).

## Thứ tự chạy (Supabase → SQL Editor)

- `seed.sql` (lần đầu)
- `reset.sql` (trước mỗi ca test hoặc demo chức năng ứng tuyển)
- `seed_student_skills.sql` (kỹ năng mẫu SV 9101)
- `seed_showcase.sql` (tài nguyên 9301–9306 cho công trình trưng bày; mặc định gắn SV **9111**, sửa `v_student` thành `TEST_STUDENT_ID` của mình)
- `test_supabase.sql` (bảng PASS/FAIL tầng CSDL)
- Luồng DN: `migrations/004_dn_hop_thu_ket_noi.sql` → `005_dn_khong_gian_dam_phan.sql` (một lần) → `seed_dn.sql` (lần đầu và mỗi khi cần đặt lại dữ liệu thử DN) → `cd backend && npm run seed:dn-files` (tải PDF minh họa cho tệp đính kèm, tạo bucket `rd-files`).
- Bài toán R&D phía SV: `migrations/006_sv_bai_toan_rd.sql` (một lần) → `seed_sv_rd.sql` (sau `seed_dn.sql`; chạy lại `seed_dn.sql` thì chạy lại file này) → `npm run seed:dn-files`.
- Đăng nhập: `migrations/007_dang_nhap.sql` (một lần) → `seed_auth.sql` (sau `seed_sv_rd.sql`; chạy lại seed khác thì chạy lại file này).
- Đơn xin gia nhập nhóm: `migrations/009_sv_don_gia_nhap_nhom.sql` (một lần) → `seed_team_applications.sql` (sau `seed_dn.sql`, `seed_showcase.sql`).
- Hồ sơ nhóm: `migrations/010_sv_ho_so_nhom.sql`, `011_sv_anh_nhom.sql` (một lần) → `seed_team_profile.sql` (sau `seed_showcase.sql`).
- Lời mời vào nhóm: `migrations/012_sv_loi_moi_vao_nhom.sql` (một lần, sau 009).
- Thành viên, tin tuyển, thành tích nhóm: `migrations/013_sv_thanh_vien_tin_tuyen_thanh_tich.sql` (một lần, sau 009, 010).
- Chợ ghép nhóm (SV-07): `seed_lab_topics.sql` (đề tài Lab mẫu 9011–9022, sau `seed.sql`, `seed_dn.sql`).
- Danh bạ cố vấn (SV-08): `migrations/014_sv_yeu_cau_co_van.sql` (một lần) → `seed_advisors.sql` (sau `seed_auth.sql`; GV mẫu 9704–9709 không có mật khẩu) → `migrations/015_sv_so_lieu_giang_vien.sql` (view số liệu GV, backend SV-08 cần).

## Tài khoản thử (`seed_auth.sql`)

- Mật khẩu chung các tài khoản thử: `MatKhau@123` (xem [BUGS.md](BUGS.md) mục "Bảo mật").
- Admin 9001 `admin.uitconnect@uit.edu.vn` (UIT SSO).
- GV `test.gv@uit.edu.vn` (UIT SSO).
- SV `23529101@gm.uit.edu.vn` (9101), `23529102@gm.uit.edu.vn` (9102): UIT SSO (auth/02). SV 9601–9639 → `<student_code>@gm.uit.edu.vn`. `seed_auth.sql` tự sửa CSDL đã nạp bản email cũ.
- SV 9103 chưa xác thực email, 9104 bị khóa.
- DN `test.dn@vtech-global.example`: đăng nhập ở auth/01.
- SV 9101 không có đề tài nào (`seed_showcase.sql` gắn cho 9111); thử SV-05 bằng SV 9102.
- `.env`: `TEST_STUDENT_ID=9101` (bắt buộc cho `test:sv-rd`).

## Dải ID

Dữ liệu thử dùng ID dải 9xxx; không đụng dữ liệu ngoài dải. Script / seed mới chọn dải chưa dùng. Dải riêng cho từng thành viên: `TBD`.

| Nguồn | ID |
| --- | --- |
| Tài khoản thử | 9101, 9102, 9103, 9104, 9111, 9201, Admin 9001 |
| `seed_auth.sql` | DN/Lab khác 9511–9525; bài toán 9301–9315 (RD-2026-101..115); nhóm thử 9821 (SV 9101 trưởng nhóm), 9822 (9101 là thành viên), 9823 (5 người); tệp đề bài 9931–9950 |
| `seed_dn.sql` (sinh từ `dn-bai-toan-data.js`) | DN 9501; SV 9601–9639; GV 9701–9703; nhóm 9801–9813; bài toán 9084/9079/9071/9091/9904; proposal 9901–9915; lịch 9951–9957; tin 9001–9014; tệp 9961–9989 |
| `seed.sql` | đề tài 9001–9003 |
| `seed_showcase.sql` | tài nguyên học thuật 9301–9306, nhóm 9301 |
| `seed_team_applications.sql` | tin tuyển 9401–9402, đơn 9411–9417 |
| `seed_lab_topics.sql` | đề tài Lab 9011–9022 |
| `seed_advisors.sql` | GV 9704–9709 |
| Test cũ (CSDL chung) | SV-05 9430–9439; `test:advisors` 9441–9446 (GV), 9450–9452 (nhóm), tài nguyên 9450; `test:team-manage` 9460–9463; `test:team-invite` 9470–9472; `test:team-profile` 9480–9481 (lịch tiếp SV 9480 của GV 9201); `test:team-join` 9490–9501; `test:lab-topics` 9031–9038 |
| Test tự động (CSDL test riêng) | đề tài 9045 (TC-19) |
