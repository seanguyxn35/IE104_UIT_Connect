# CLAUDE.md – UIT Connect

Giao diện, chú thích, tài liệu viết **tiếng Việt**. Chỗ ghi `TBD` là chưa chốt: hỏi nhóm, không tự quyết.
Chi tiết: @docs/API.md @docs/SEED-VA-ID.md @docs/KIEM-THU.md @docs/TRANG-THAI.md @docs/BUGS.md @CONTRIBUTING.md @docs/DESIGN.md

## 1. Tổng quan

- Cổng kết nối Sinh viên – Giảng viên – Doanh nghiệp của UIT, phạm vi **một Khoa**. Yêu cầu dữ liệu gốc: `docs/datab.pdf` (8 nhóm luồng, 22 bảng). Actor: **SV** (Student), **GV** (Lecturer), **DN** (Business), **Admin**; `account.role`: `Student|Lecturer|Business|Admin`.
- **Out-of-scope – KHÔNG tự thêm:** hợp đồng điện tử, thanh toán online, escrow, chat realtime, recommendation nâng cao, thông báo realtime nâng cao, analytics nâng cao, SSO UIT, xác minh GPKD nâng cao.

## 2. Quy tắc nghiệp vụ

**Tài khoản**
- Email SV `@gm.uit.edu.vn`, GV `@uit.edu.vn` (CHECK `ck_account_email_domain`); DN/Admin bắt buộc có mật khẩu. Một `account` ↔ đúng một profile theo vai trò.
- **Danh tính lấy ở server** (`req.user.accountId`), không bao giờ nhận `studentId`/`accountId` từ client.
- DN `verified_status` `Pending|Verified|Rejected`, Admin duyệt; DN chưa xác minh **không bị chặn** chức năng nào.
- Tệp: ảnh JPG/PNG/WebP ≤ 2 MB; server kiểm tra nội dung tệp, không tin `Content-Type`; tệp riêng tư chỉ đọc qua liên kết ký tạm 60 s.

**Nhóm (SV-06)** – mọi thành viên xem; **chỉ Leader** ghi, trừ chỗ ghi khác.
- Luôn **đúng một Leader** (`ux_team_member_leader`). Leader sửa chức danh / đóng góp, chuyển quyền, mời ra (lý do 10–500 ký tự, người đó nhận thông báo). Thành viên tự sửa "đóng góp" của mình, tự rời; Leader phải chuyển quyền trước khi rời. Chưa có giải tán nhóm.
- Đơn xin gia nhập (`recruitment_application`, tách khỏi `connection_request`): từ chối bắt buộc lý do 10–500 ký tự. GPA chỉ hiện khi người nộp đồng ý **trên chính đơn** (`share_gpa`, mặc định không); kỹ năng, đề tài theo công tắc ẩn của hồ sơ; minh chứng "Đã thẩm định" và "SV tự cung cấp" tách riêng; đơn đã xử lý không còn chia sẻ hồ sơ. **Không** có quy tắc "mỗi SV một nhóm", chỉ chặn người đã là thành viên nhóm đó. Tin đã đóng / hết hạn vẫn xử lý nốt đơn; tin đủ chỉ tiêu chặn chấp nhận (vẫn từ chối được); nhóm đủ thành viên tối đa luôn chặn. Hạn phản hồi 72 giờ từ lúc nộp, "gấp" khi còn < 24 giờ.
- Hồ sơ nhóm (nhóm phải `Active`): Leader sửa tên, tôn chỉ, khoa, lĩnh vực, kỹ năng; mã định danh và cố vấn chỉ đọc (cố vấn gán qua "Đề xuất cố vấn"). Tối đa **3 lĩnh vực** (`team_field`), mục đầu là lĩnh vực chính (`student_team.field_id`); "Ngành" lấy từ hồ sơ thành viên. Thẻ cố vấn hiện lịch tiếp SV (`office_hour`), CSDL không lưu lịch họp nhóm. "Gửi báo cáo tiến độ tuần" chỉ soạn email, không gửi / lưu. Ảnh nhóm JPG/PNG/WebP ≤ 2 MB, công khai ở `avatars/team-<id>/`.
- Lời mời (`team_invitation`): Leader tra cứu / gửi / xem / thu hồi (kể cả lời mời của Leader trước); **chỉ người được mời** trả lời; không ai vào nhóm khi chưa đồng ý; GV mời: để khi có cổng GV. Tra cứu đúng MSSV / email, chỉ hiện tên, MSSV, ngành; ≤ 30 người khác nhau / 10 phút. Hết hạn 7 ngày; bị từ chối thì 7 ngày sau mới mời lại (thu hồi / hết hạn: mời lại ngay); ≤ 10 lời mời chờ mỗi nhóm; không giữ chỗ; từ chối không cần lý do. Người có đơn chờ vào nhóm thì không mời (duyệt đơn). Đồng ý lời mời → đơn chờ vào nhóm đó `Withdrawn`; vào nhóm đường khác → lời mời chờ tự `Cancelled`. **Bỏ** "đường dẫn tham gia nhanh".
- Tin tuyển: ≤ 5 tin đang mở; không giảm chỉ tiêu dưới số đã nhận; đủ chỉ tiêu → `Filled`, tăng chỉ tiêu → mở lại. Tin đã đóng không sửa ("Mở lại đợt mới" = tạo tin mới chép nội dung). Tin đã có đơn chỉ đóng, không xóa.
- Thành tích nhóm: tự khai, không duyệt, nhãn "Nhóm tự khai"; liên kết `https://`, DOI `10.xxxx/...`; ≤ 50. Tab Portfolio kèm công trình đã công khai của nhóm (như CV). Portfolio công khai cho người ngoài: `TBD`.
- Số thành viên, đơn chờ, huy hiệu menu trái mọi trang SV (đơn chờ ở nhóm mình làm Leader + lời mời chờ mình) tự cập nhật bằng hỏi lại máy chủ ~10 giây (`dem-don-nhom.js`), không dùng Supabase Realtime; dừng khi tab ẩn / hết phiên.

**Ứng tuyển đề tài Lab (SV-07)** – kiểm tra theo thứ tự: tồn tại → R2 → R3 → mới ghi.
- R1: còn chỗ, chưa ứng tuyển → đơn `Pending` (201). R2: đã có đơn (mọi trạng thái) → 409 `ALREADY_APPLIED` (CSDL chặn thêm bằng `uq_lab_application`). R3: số `Accepted` ≥ `slots` → 409 `TOPIC_FULL` (CSDL không chặn, server phải chặn).

**Hồ sơ & CV (SV-04)**
- GPA 0–10, ĐRL 0–100, kỹ năng 1–5. Ẩn / công khai riêng GPA, ĐRL, Đề tài và mục Học vấn, Kỹ năng (`is_*_public`); phần ẩn không lên CV; GPA, ĐRL không phụ thuộc mục Học vấn.
- Thành tích / chứng chỉ: tự khai `Self_Declared`, hiện ngay. Xác minh tùy chọn, cần minh chứng: `Self_Declared`/`Rejected` → `Pending` → `Verified`/`Rejected`. Mỗi mục có chế độ hiển thị riêng; mục `Private` hoặc bị từ chối không lên CV. Minh chứng PDF/JPG/PNG ≤ 5 MB, riêng tư.
- `Publication` = **"Công bố bên ngoài hệ thống"**: bắt buộc DOI/URL `https://` hoặc tệp minh chứng (thiếu cả hai → không lên CV); CV xếp ở "Thành tích", nhãn "SV tự cung cấp", tách khỏi công trình đã thẩm định.
- Công trình trưng bày: chỉ chọn `academic_resource` của nhóm SV **đang là thành viên** hoặc tài nguyên cá nhân do SV tạo (`shared/resourceOwnership.js`). Đã rời nhóm (kể cả người tạo) → không lên CV, không sửa, chỉ gỡ. **Chỉ nhận `Published`** có phiếu `Approved` trong `academic_review_log`; `Approved` (đạt, không cho công bố) → 409 `NOT_PUBLISHED`. Lọc `Published` ngay trong truy vấn. Mục không còn `Published` vẫn hiện mờ, nhãn "Chưa công khai" cho chủ hồ sơ. CV mục "Công trình & Project trưng bày", ghi "Đã thẩm định bởi" GV.

**Đề tài & thẩm định (SV-05)**
- Quyền theo `team_member.role_in_team`, không theo người tạo: mọi thành viên xem / tạo / sửa / tải PDF; chỉ Leader xóa bản nháp, gửi thẩm định. Đề tài cá nhân: chỉ người tạo thấy, quyền như Leader. `Paper` bắt buộc thuộc một nhóm.
- `Draft` → `Pending_Review` → `Published` | `Revision_Needed` (nộp lại → `Pending_Review`) | `Rejected` | `Approved` (đạt nhưng không cho công bố). SV chọn GV khi gửi; **chỉ GV cho công khai**, SV không tự đổi trạng thái. Chỉ sửa / thay tệp khi `Draft`/`Revision_Needed`. PDF ≤ 10 MB, riêng tư (`papers`); tệp đã nằm trong một lần nộp không xóa được.
- Tài nguyên học thuật: GV thẩm định `Approved|Rejected|Revision_Needed`; mọi quyết định của Admin ghi `moderation_log`.

**Cố vấn (SV-08, `advisor_request`)**
- Cá nhân: chính SV gửi / rút. Nhóm: chỉ Leader gửi / rút, mọi thành viên xem; nhóm `Active` và **chưa có cố vấn**.
- GV phải `is_accepting_advisees` và còn suất. Suất đã dùng = nhóm `Active` có `advisor_lecturer_id` là GV + yêu cầu cá nhân `Accepted`; yêu cầu chờ **không giữ suất**.
- 1 yêu cầu chờ mỗi GV, ≤ **3** yêu cầu chờ cùng lúc; rút khi còn chờ → `Cancelled`. Đính kèm 1 công trình + ≤ 3 PDF ≤ 5 MB, riêng tư (`advisor-files`).
- GV nhận (GV-05): gán `student_team.advisor_lecturer_id`, các yêu cầu chờ khác của nhóm tự `Cancelled`.

**Kết nối DN & Bài toán R&D**
- Kết nối chỉ sang `Contracted`/`Completed` khi **cả hai bên** xác nhận (chỉ là trạng thái). Đánh giá đối tác chỉ khi `Completed`, điểm 1.0–5.0.
- Sửa bài đã duyệt → chờ Admin duyệt lại, nhãn "Đã sửa". Xóa bài chưa từng duyệt: chỉ xác nhận; đã duyệt: lý do ≥ 10 ký tự; đang thực hiện (đã ký thỏa thuận): không xóa được.
- SV chỉ thấy bài `Open`/`In_Progress`. Proposal SV cá nhân dùng cột `student_id` của `connection_request` (không coi là nhóm 1 người); nộp thay nhóm chỉ trưởng nhóm (403 `NOT_TEAM_LEADER`).
## 3. Công nghệ & cấu trúc

- Frontend: HTML tĩnh + Tailwind Play CDN + JS thuần, không build. Backend: Node ≥ 20.6, Express 5, `@supabase/supabase-js` 2, ESM. Deploy: GitHub Actions đưa `frontend/` lên GitHub Pages khi push `main` (không chạy backend).
- CSDL: Supabase (PostgreSQL 17), project `uit-connect` (ref `rhqoitsmiuijefglhdoy`). **Chính thức: `database/schema.postgres.sql` + `database/migrations/`**; `schema.sql` (SQL Server) cũ, không cập nhật. `archive/` chỉ tham khảo, không sửa.
- `IE104_UIT_Connect/`: `frontend/` (`index.html` công khai, `pages/{auth,sv,gv,dn,khach}/`, `assets/{css,js,img}/`), `backend/` (`src/{server,config,db}.js`, `src/{shared,auth,public}/`, `src/{sv,dn}/<NN-màn>/`, `scripts/`, `tests/`), `database/`, `docs/`, `design/` (export Stitch, tham khảo), `archive/`, `.claude/agents/`.

## 4. Kiến trúc backend

- `server.js` phục vụ cả `/api/...` và `frontend/` trên cùng cổng (không vướng CORS). Thư mục **vai trò → màn hình → chức năng**: `src/<sv|dn|gv|admin>/<số>-<tên-màn>/<chức-năng>.routes.js` + `.service.js` (sơ đồ: `backend/README.md`); dùng chung ở `shared/` (`authMiddleware`, `errors`, `validation`, `resourceOwnership`, `rdFiles`).
- `*.routes.js` chỉ kiểm tra đầu vào; `*.service.js` nghiệp vụ + truy vấn. Không truy vấn CSDL trong route. Được import service màn khác, không import route màn khác. Route mới gắn ở `server.js` kèm `chiSv` / `chiDn` / `chiChoVaiTro(...)`. Lỗi: ném `AppError(status, code, message)`; phản hồi lỗi luôn `{ code, message }`. Gọi CSDL timeout 10 s, đẩy tệp 180 s (`db.js`).
- Backend dùng **secret key** (bỏ qua RLS); RLS bật mọi bảng nhưng chưa có policy, nên frontend **không** gọi Supabase trực tiếp.
- Storage: công khai `avatars` (`account-<id>/`, `team-<id>/`); riêng tư `evidence`, `papers`, `advisor-files`, `rd-files`. Backend tự tạo bucket lần đầu, trừ `rd-files` (`npm run seed:dn-files`).
- Đăng nhập: cookie HttpOnly `uitc_session` + bảng `login_session` (chỉ lưu SHA-256 token), mật khẩu scrypt. Code: `auth/auth.service.js`, `auth/auth.routes.js`, `shared/authMiddleware.js` (`napPhien`, `chiChoVaiTro`); hợp đồng ở đầu `frontend/assets/js/auth.js`.
  - `AUTH_MODE=session` là chế độ chính; `test` chỉ để chạy test cũ (dùng `TEST_STUDENT_ID` / `TEST_BUSINESS_ID` khi không có phiên). Rủi ro: docs/BUGS.md mục "Bảo mật".
  - Cổng auth/02 "UIT SSO" (chỉ email UIT; SV đúng MSSV 8 số + `@gm.uit.edu.vn`; GV `@uit.edu.vn`, phần trước `@` bắt đầu bằng chữ cái; Admin `admin.uitconnect@uit.edu.vn` cũng dùng cổng này; sai định dạng 400 `INVALID_EMAIL`). Cổng auth/01 cho DN. Sai cổng → 403 `WRONG_PORTAL`.
  - Quên mật khẩu: mã 6 số (`verification_code`, `Password_Reset`) → `Reset_Token`; chưa có dịch vụ email nên mã in ra log máy chủ (`TBD`). Đếm "sai 5 lần / 15 phút", "gửi lại sau 60 s", giới hạn tra cứu lời mời nằm trong bộ nhớ (khởi động lại thì mất).
- `sv/04-ho-so-nang-luc-cv/cv-pdf.service.js` đọc `frontend/assets/` bằng đường dẫn tương đối: đổi độ sâu thư mục thì sửa và thử xuất PDF.
- Đổi lược đồ: migration mới `database/migrations/NNN_*.sql` → chạy trên Supabase → cập nhật `schema.postgres.sql` (số tiếp theo: docs/SEED-VA-ID.md).
- **Bài học bắt buộc nhớ:**
  - Supabase trả **tối đa 1000 dòng** mỗi truy vấn, cắt không báo lỗi: để CSDL đếm (view / hàm SQL, vd `v_giang_vien_so_lieu`).
  - "Kiểm tra rồi mới ghi" dễ chạy đua: viết hàm CSDL khóa dòng (`FOR UPDATE`, như migration 009–014) hoặc kiểm tra lại sau khi ghi rồi hoàn tác.
  - View mới: `WITH (security_invoker = true)`, `REVOKE ALL … FROM PUBLIC, anon, authenticated`, chỉ cấp `service_role`.
  - JS đếm độ dài theo UTF-16, Postgres `length` theo ký tự: giới hạn ở route và CHECK phải đếm cùng kiểu.
  - Bảng nối hai bảng đã có khóa ngoại trực tiếp (như `team_field`) dùng **khóa chính riêng**; khóa chính ghép gây lỗi PostgREST `PGRST201`.

## 5. Giao diện

- Không có template: mỗi trang `pages/{sv,gv,dn}/` tự chứa header, sidebar, footer, `tailwind.config`. Sửa khung chung thì sửa **mọi trang cùng vai trò**; mục sidebar đang chọn viết cứng từng trang.
- Design system "Academic Nexus" (`docs/DESIGN.md`), màu chính `#1F4E78`. Dùng token màu tùy biến thì kiểm tra nó có trong config **của trang đó**.
- Asset dùng chung (`assets/js/`, `assets/css/`):
  - `auth.js` + `auth-guard.js`: nạp trong `<head>` **mọi** trang SV/GV/DN (trang mới phải thêm). Chặn chưa đăng nhập / sai vai trò; đăng xuất gọi `dangXuat()` rồi về `index.html`. Không có máy chủ: chế độ xem thử, vai trò suy từ đuôi email, dải báo "Chế độ xem thử".
  - `dem-don-nhom.js`: **mọi** trang `pages/sv/`, ngay sau `app-shell.js` (cung cấp `UitLive.poll`). `app-shell.js/.css`: sidebar, modal đăng xuất, `data-href`. `ux-effects.js/.css`: ripple, tắt bằng `data-no-ripple`. `router.js`: chỉ `pages/auth/`.
  - `dang-nhap.js` (auth/01, 02, `<form data-cong="business|uit">`; xong vào trang theo vai trò máy chủ trả về, không theo `?role=`); `quen-mat-khau.js` (auth/07→08, 14→15).
  - Trang khách (`index.html`, `pages/khach/`) dùng `cong-khai.js`, không gắn `auth-guard.js`; đã đăng nhập thì có "Vào trang của tôi"; không hiện thông tin cá nhân (tên, MSSV, điểm SV, proposal, email liên hệ).
- JS gọi API đặt ở file riêng `assets/js/<chức-năng>.js`, không nhét vào HTML. Không có máy chủ (`file://`, GitHub Pages) trang vẫn hiển thị và báo rõ "chưa lưu" ("dữ liệu minh họa" ở trang khách). Đường dẫn **tương đối**. Tên file chữ thường, không dấu, nối `-`, đánh số theo màn (`05_dang-bai-toan-moi.html`). Ảnh dùng `assets/img/`, không dùng URL Stitch (`_map.json`).

## 6. Quy ước làm việc

- Quy trình nhánh, PR, commit, cài đặt: [CONTRIBUTING.md](CONTRIBUTING.md); bản từng bước trên VS Code: [HUONGDANGIT.md](HUONGDANGIT.md).
- Tóm tắt: `main` ← `develop` ← `feature/<tên>-<việc>` / `fix/<tên>-<lỗi>`; không push thẳng `main`/`develop`; `main` bảo vệ, cần 1 người khác Approve (`develop` chưa bảo vệ). PR nối tiếp (nhánh B tạo từ nhánh A) gộp theo thứ tự. Bản nộp cuối kỳ: tag `v1.0`. Nhánh `thuc-hanh/...`: không sửa, không gộp. Chưa có kiểm tra tự động trên PR. Commit `type(scope): mô tả` tiếng Việt. Không commit `.env`, khóa Supabase, `node_modules/`.
- Đặt tên: định danh **mới** (biến, hàm, cột, mã lỗi) bằng tiếng Anh; giao diện, chú thích, tài liệu tiếng Việt. Không đổi tên code hiện có.
- Mỗi chức năng có test dương và âm (400 / 401 / 403 / 409); dữ liệu thử dải 9xxx, test xong dọn dữ liệu (docs/KIEM-THU.md, docs/SEED-VA-ID.md).
- Subagent ở `.claude/agents/` (mở phiên mới mới nạp): `logic-reviewer`, `spec-consistency`, `sql-reviewer` (chỉ đọc; `sql-reviewer` chỉ chạy `SELECT`), `test-writer` (viết `backend/scripts/test-*.js` / Playwright), `test-runner` (chạy `npm run test:*`, không chạy `test:auth` trừ khi được yêu cầu).

## 7. Lệnh thường dùng

```powershell
cd backend; copy .env.example .env   # lần đầu: SUPABASE_URL, SUPABASE_SECRET_KEY, TEST_STUDENT_ID=9101
npm install; npm start               # http://localhost:3000 (npm run dev: tự chạy lại)
npm run test:unit; npm test          # CSDL test riêng, cần backend/.env.test (docs/KIEM-THU.md)
```

- Mở trang gọi API qua `http://localhost:3000/pages/...`, không qua `file://` hay Live Preview. Migration / seed: docs/SEED-VA-ID.md.

## 8. Việc đang mở

- Trạng thái từng màn, phần chưa có API (GV, Admin, đăng ký, DN-04/05/14/15): docs/TRANG-THAI.md. `schema.postgres.sql` chưa gộp 004–006, một phần 007, view 015 (docs/SEED-VA-ID.md).
- Lỗi đã biết, mâu thuẫn cần chốt, rủi ro bảo mật (`AUTH_MODE` mặc định, mã reset in log, mật khẩu thử chung): docs/BUGS.md.
- Chủ sở hữu thư mục, mã UC chính thức: `TBD`.
