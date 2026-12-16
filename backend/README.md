# backend/

API server của UIT Connect (Node.js 20.6+, Express 5, Supabase). Đồng thời phục vụ thư mục `frontend/`.

Code chia theo **vai trò → màn hình → chức năng**. Mỗi chức năng có hai file:
`<chức-năng>.routes.js` (kiểm tra đầu vào, gọi service) và `<chức-năng>.service.js` (nghiệp vụ, truy vấn Supabase).
Thư mục màn hình đặt theo số trang trong `frontend/pages/<vai trò>/`; nhiều màn dùng chung một API thì gộp (vd `09-13-bai-toan-rd`).

```
backend/
├── src/
│   ├── server.js                  # khởi động, gắn route, phục vụ frontend/, xử lý lỗi chung
│   ├── config.js                  # đọc biến môi trường
│   ├── db.js                      # kết nối Supabase (secret key – chỉ dùng ở máy chủ)
│   ├── shared/                    # dùng chung mọi vai trò
│   │   ├── authMiddleware.js      # napPhien (đọc phiên), chiChoVaiTro (chặn sai vai trò)
│   │   ├── errors.js              # AppError(status, code, message)
│   │   ├── validation.js          # kiểm tra số nguyên, chuỗi
│   │   ├── resourceOwnership.js   # quy tắc SV sở hữu tài nguyên (nhóm đang tham gia / cá nhân)
│   │   ├── rdFiles.js             # bucket "rd-files" của bài toán R&D, thời hạn liên kết ký tạm
│   │   └── taiTepLon.js           # /api/uploads + tepDaTai(): tệp > 4 MB đi thẳng lên Storage (Vercel chặn thân > 4,5 MB)
│   ├── admin/                     # chỉ vai trò Admin (chiAdmin ở server.js)
│   │   ├── 01-tong-quan/              # tong-quan.* – /api/admin/overview
│   │   ├── 02-duyet-bai-toan/         # duyet-bai-toan.* – /api/admin/problems (duyệt / từ chối bài toán R&D)
│   │   ├── 03-duyet-doanh-nghiep/     # duyet-doanh-nghiep.* – /api/admin/businesses (xem giấy phép, xác minh / từ chối)
│   │   └── 04-nhat-ky-duyet/          # nhat-ky.* – /api/admin/moderation-log
│   ├── auth/                      # /api/auth – đăng nhập, đăng xuất, quên mật khẩu (auth/01, 02, 07, 08, 14, 15); dang-ky.* – `/api/auth/register*` (auth/03–06, 09–13); tai-khoan.* – /api/account (Cài đặt tài khoản SV-11, DN-12)
│   ├── public/                    # /api/public – trang tổng quan, trang khách (không cần đăng nhập)
│   ├── sv/
│   │   ├── 04-ho-so-nang-luc-cv/
│   │   │   ├── ky-nang.*              # /api/student-skills
│   │   │   ├── anh-dai-dien.*         # /api/student-avatar (Storage "avatars")
│   │   │   ├── che-do-hien-thi.*      # /api/profile-visibility, /mode
│   │   │   ├── lien-ket.*             # /api/student-profile/links (GitHub, LinkedIn)
│   │   │   ├── thanh-tich.*           # /api/student-achievements (Storage "evidence")
│   │   │   ├── cong-trinh-trung-bay.* # /api/student-showcase
│   │   │   ├── cv.*                   # /api/student-cv (gom dữ liệu CV)
│   │   │   └── cv-pdf.service.js      # dựng PDF của CV bằng trình duyệt chạy ẩn
│   │   ├── 10-hoc-bong-tai-tro/       # hoc-bong.* – /api/student-scholarships (xem, ứng tuyển kèm CV, rút đơn)
│   │   ├── 12-kho-da-luu/             # kho-da-luu.* – /api/student-saved-resources (tìm, lọc, lưu, Đọc sau, bỏ lưu)
│   │   ├── 05-de-tai-cua-toi/         # de-tai.* – /api/student-projects
│   │   ├── 06-quan-tri-nhom/          # don-gia-nhap.* (duyệt đơn xin vào nhóm), ho-so-nhom.* (tab Thông tin nhóm), anh-nhom.* (ảnh nhóm), loi-moi.* (lời mời), thanh-vien.*, tin-tuyen.*, thanh-tich-nhom.* (3 tab còn lại) – /api/student-teams, /api/student-invitations
│   │   ├── 01-trang-chu/             # tim-kiem.* – /api/student-search (tìm gộp ở trang chủ SV)
│   │   ├── 07-cho-ghep-nhom/          # ung-tuyen-lab.* – /api/lab-applications (R1, R2, R3); de-tai-lab.* – /api/lab-topics (tìm kiếm, lọc); tin-tuyen-nhom.* – /api/team-recruitments (tin tuyển quân của nhóm, nộp đơn)
│   │   ├── 08-co-van/                 # danh-ba-giang-vien.* – /api/advisors; yeu-cau-co-van.* – /api/advisor-requests
│   │   └── 09-13-bai-toan-rd/         # bai-toan-rd.* – /api/student-rd-problems
│   └── dn/
│       ├── 02-03-ho-so-doanh-nghiep/  # ho-so.* – /api/business-profile (sửa hồ sơ, tải giấy phép ĐKKD)
│       ├── 10-hoc-bong-tai-tro/       # hoc-bong.* – /api/business-scholarships (đăng chương trình, xem CV ứng viên, trao / từ chối)
│       ├── 01-ban-lam-viec/           # ban-lam-viec.* – /api/business-dashboard
│       ├── 05-dang-bai-toan/          # bai-toan.*, kiem-tra.js – /api/business-problems
│       └── 08-hop-thu-ket-noi/        # hop-thu.* – /api/business-inbox
├── scripts/                       # test:public, test:sv-rd, test:auth, test:team-join, test:team-profile, test:team-invite, test:team-manage, test:lab-topics, test:team-recruitments, test:student-search, test:advisors, test:hoc-bong, test:hoc-bong-dn, test:dn-hop-thu, test:admin, seed:dn-files
├── .env.example                   # mẫu biến môi trường (file .env thật không commit)
└── package.json
```

Chưa có backend: các màn SV khác, DN 04, 06, 07 và 11–15, toàn bộ GV. Admin mới có duyệt bài toán R&D và hồ sơ doanh nghiệp (chưa có duyệt tin tuyển dụng, tài nguyên bị báo cáo, học bổng, quản lý tài khoản). DN-05 đã gọi API khi gửi duyệt bài mới
(DN-04/14/15, bản nháp và sửa bài vẫn lưu tạm ở trình duyệt).
Thư mục của vai trò / màn hình chỉ tạo khi có code.

**Thêm chức năng mới:** tạo `src/<vai trò>/<số>-<tên-màn>/<chức-năng>.routes.js` và `.service.js`,
rồi gắn route trong `server.js` kèm `chiSv` / `chiDn` (hoặc `chiChoVaiTro(...)`). Code dùng cho nhiều vai trò đặt ở `shared/`.
Service của màn khác được phép import (vd DN-01 dùng hộp thư), nhưng không import file `*.routes.js` của màn khác.

## Chạy

```powershell
cd backend
copy .env.example .env   # lần đầu, rồi điền SUPABASE_URL và SUPABASE_SECRET_KEY
npm install              # lần đầu
npm start                # http://localhost:3000   (npm run dev: tự khởi động lại khi sửa code)
```

## API

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| `GET` | `/api/public/overview` | **Không cần đăng nhập.** Trang tổng quan: `{ stats: { openProblems, inProgressProblems, partners, totalFunding }, problems, partners }`. Chỉ bài Open / In_Progress; không có dữ liệu sinh viên, tệp đính kèm, dữ liệu riêng của người xem. Lưu đệm 60 giây |
| `GET` | `/api/public/problems/:code` | **Không cần đăng nhập.** Chi tiết đề bài (mô tả, mốc, quy mô nhóm...) không có tệp đính kèm → 200; chưa công khai / không có → 404 `PROBLEM_NOT_FOUND`; mã sai → 400 |
| `GET` | `/api/public/scholarships` | **Không cần đăng nhập.** Chương trình học bổng / quỹ đề tài đang nhận đơn (`Open`, chưa quá hạn): `{ programs: [{ code, type, providerType, provider: { name, industry, logoUrl, isBusiness }, title, description, field, amount, amountUnit, slots, benefits, requirements, deadline, daysLeft, featured }] }`. Không có dữ liệu cá nhân |
| `GET` | `/api/student-resources/:id` | SV. Chi tiết tài liệu `Published` + `doi, pageCount, hasFile, saved` → 200; không có / chưa công khai → 404 `RESOURCE_NOT_FOUND` |
| `GET` | `/api/student-saved-resources?q=&type=&field=&readLater=1&sort=&page=&pageSize=` | SV. Kho đã lưu của mình. `sort`: `newest`, `oldest`, `title`, `pages` → 200 `{ total, totalAll, readLaterCount, page, totalPages, items, types, fields }`; tham số sai → 400 |
| `PUT` | `/api/student-saved-resources/:id` | SV. Lưu tài liệu (lưu lại vẫn 200) → 200 `{ saved: true }`; không `Published` → 404 `RESOURCE_NOT_FOUND` |
| `PATCH` | `/api/student-saved-resources/:id` | SV. `{ "isReadLater": bool }` → 200; chưa lưu → 404 `NOT_SAVED` |
| `DELETE` | `/api/student-saved-resources` | SV. `{ "resourceIds": [1–200 mã] }` → 200 `{ removed }` |
| `GET` | `/api/student-scholarships` | SV. Như API công khai, thêm `eligibility: { eligible, reasons }` (tính ở máy chủ từ GPA, điểm rèn luyện, năm học, khoa; **không trả GPA / ĐRL**) và `application` (đơn của chính SV hoặc `null`) |
| `GET` | `/api/student-scholarships/:code` | SV. Chi tiết một chương trình (mã không phân biệt hoa thường) + `open`, `eligibility`, `application` → 200; không có → 404 `PROGRAM_NOT_FOUND`; mã sai → 400 |
| `GET` | `/api/student-scholarships/applications` | SV. Đơn của tôi (tab "Đã ứng tuyển"): `{ applications: [{ id, status, appliedAt, proposalTitle, shareScores, program }] }` |
| `POST` | `/api/student-scholarships/:code/applications` | SV. `{ "shareScores": bool (bắt buộc), "message"? (≤ 500), "proposalTitle"? (10–150, bắt buộc với quỹ đề tài) }` → 201 `{ id, status, appliedAt }`. CV được chụp lại lúc nộp (`cv_snapshot`), chỉ gồm phần SV đang công khai; GPA / ĐRL chỉ khi `shareScores`. 400 `INVALID_INPUT` / `SHARE_SCORES_REQUIRED` (chương trình xét GPA / ĐRL mà không đồng ý gửi); 404 `PROGRAM_NOT_FOUND`; 409 `PROGRAM_CLOSED` / `NOT_ELIGIBLE` / `ALREADY_APPLIED` |
| `POST` | `/api/student-scholarships/applications/:id/withdraw` | SV. Rút đơn đang `Submitted` / `Under_Review` → 200 `{ status: "Withdrawn" }`; đơn người khác / không có → 404 `APPLICATION_NOT_FOUND`; đã xử lý hoặc đã rút → 409 `INVALID_STATE`. Nộp lại được nếu còn hạn (dùng lại dòng cũ) |
| `GET` | `/api/business-scholarships/options` | DN. `{ fields, faculties }` cho biểu mẫu đăng chương trình |
| `GET` | `/api/business-scholarships` | DN. Chương trình của chính DN (mọi trạng thái), kèm `applications: { total, pending, awarded }` và `visible` (đang `Open` và chưa quá hạn) |
| `POST` | `/api/business-scholarships` | DN. `{ type (Scholarship/Research_Fund), title (10–200), description (20–3000), amount, amountUnit, deadline (YYYY-MM-DD), status? (Draft/Open, mặc định Open), slots?, fieldId?, benefits? (≤ 6, mỗi mục ≤ 60), minGpa?, minTrainingScore?, minStudyYear?, maxStudyYear?, language?, other?, facultyIds? }` → 201 (mã tự sinh `HB-<năm>-XXXXX`, nhà tài trợ là DN đăng nhập); sai dữ liệu / đăng với hạn nộp đã qua → 400 `INVALID_INPUT` |
| `PUT` | `/api/business-scholarships/:id` | DN. Sửa (cùng thân như POST; `status: "Closed"` để giữ nguyên chương trình đã đóng). Đã có đơn ứng tuyển thì **không đổi** loại, mức hỗ trợ, điều kiện xét, không về nháp → 409 `HAS_APPLICATIONS`; số suất thấp hơn số đã trao → 409 `SLOTS_BELOW_AWARDED`; của DN khác → 404 `PROGRAM_NOT_FOUND` |
| `POST` | `/api/business-scholarships/:id/close` / `reopen` | DN. Đóng nhận đơn / mở lại → 200; sai trạng thái → 409 `INVALID_STATE`; mở lại khi hạn nộp đã qua → 409 `DEADLINE_PASSED` |
| `DELETE` | `/api/business-scholarships/:id` | DN. Chỉ xóa bản nháp chưa có đơn → 204; đã đăng → 409 `INVALID_STATE`; có đơn → 409 `HAS_APPLICATIONS` |
| `GET` | `/api/business-scholarships/:id/applications` | DN. Đơn của chương trình (trừ đơn đã rút): `{ program, applications: [{ id, status, appliedAt, message, proposalTitle, shareScores, cv }] }`; `cv` là bản chụp lúc SV nộp, GPA / ĐRL chỉ có khi SV đồng ý |
| `POST` | `/api/business-scholarships/applications/:applicationId/decision` | DN. `{ "status": "Under_Review" \| "Awarded" \| "Rejected" }` → 200. `Submitted` → `Under_Review` / `Awarded` / `Rejected`; `Awarded` / `Rejected` là cuối. 409 `INVALID_STATE`; trao quá số suất → 409 `SLOTS_FULL`; của DN khác → 404 `APPLICATION_NOT_FOUND` |
| `GET` | `/api/business-profile` | DN. Hồ sơ của chính DN: `{ companyName, taxCode, website, industry, address, description, email, verifiedStatus, hasLicense, submittedAt, reviewedAt, lastReview (khi bị từ chối: lý do), locked: { companyName, license } }`. Không trả đường dẫn tệp |
| `PATCH` | `/api/business-profile` | DN. `{ companyName (3–255), website? (http/https), industry? (≤150), address? (≤255), description? (≤2000) }` → 200. Mã số thuế không sửa qua API; đã `Verified` mà đổi tên → 409 `FIELD_LOCKED` |
| `PUT` / `GET` | `/api/business-profile/license` | DN. PUT: thân là tệp PDF/JPG/PNG ≤ 5 MB (kiểm tra nội dung tệp, sai → 415) → hồ sơ về `Pending`, vào hàng chờ Admin; đã `Verified` → 409 `ALREADY_VERIFIED`. GET: 302 liên kết ký tạm 60 s tới giấy phép của chính DN. Bucket riêng tư `evidence`, thư mục `business-<id>/` |
| `GET` | `/api/account/settings` | SV / GV / DN. Cài đặt tài khoản: `{ email, role, createdAt, lastLoginAt, notifications: { Connection, Review, Team, System: bật/tắt } }` (DN không có `Team`; chưa có dòng = bật) |
| `PUT` | `/api/account/notifications` | `{ category, enabled: boolean }` → 200; loại sai / DN chọn `Team` / không phải boolean → 400 |
| `POST` | `/api/account/password` | `{ currentPassword, newPassword }` → 200, đăng xuất mọi thiết bị khác (giữ phiên đang dùng). Sai mật khẩu hiện tại → 400 `WRONG_CURRENT_PASSWORD` (không dùng 401 để giao diện khỏi hiểu là hết phiên) và phải chờ 30 s (429); yếu → 400 `WEAK_PASSWORD`; trùng cũ → 400 `SAME_PASSWORD` |
| `GET` | `/api/admin/overview` | Admin. `{ problems: { pending, published, rejected }, businesses: { pendingWithLicense, pendingNoLicense, verified, rejected } }` |
| `GET` | `/api/admin/problems?status=&q=` | Admin. Bài toán R&D (tối đa 200, kèm `truncated`); `status`: `Pending_Approval`/`Open`/`In_Progress`/`Closed`/`Rejected`, sai → 400 |
| `GET` | `/api/admin/problems/:id` | Admin. Chi tiết đề bài, kỹ năng, mốc nghiệm thu, doanh nghiệp, lịch sử duyệt → 200 / 404 |
| `POST` | `/api/admin/problems/:id/decision` | Admin. `{ decision: "Approved" | "Rejected", reason? }`; từ chối bắt buộc lý do 10–500 ký tự (400). Chỉ từ `Pending_Approval`: duyệt → `Open`, từ chối → `Rejected`; sai trạng thái / hai Admin cùng lúc → 409 `INVALID_STATE`. Chạy bằng hàm CSDL `admin_duyet_bai_toan` (khóa dòng, ghi `moderation_log`, thông báo cho DN) |
| `GET` | `/api/admin/businesses?status=&q=`, `/api/admin/businesses/:id` | Admin. Hồ sơ doanh nghiệp (`status`: `Pending`/`Verified`/`Rejected`) và chi tiết kèm lịch sử duyệt |
| `GET` | `/api/admin/businesses/:id/license` | Admin. 302 liên kết ký tạm 60 s tới giấy phép → 404 `LICENSE_NOT_FOUND` |
| `POST` | `/api/admin/businesses/:id/decision` | Admin. Cùng thân như duyệt bài toán. Chỉ từ `Pending`; duyệt khi chưa có giấy phép → 409 `NO_LICENSE`; hàm CSDL `admin_duyet_doanh_nghiep` |
| `GET` | `/api/admin/moderation-log` | Admin. 100 quyết định gần nhất, kèm tên đối tượng và Admin |
| `POST` | `/api/uploads` | SV / DN. Tệp lớn (Vercel chặn thân yêu cầu > 4,5 MB): `{ size }` (≤ 25 MB) → 201 `{ key, url }`; trình duyệt PUT tệp lên `url` (Supabase Storage, bucket riêng tư `uploads`), rồi gọi API tải tệp như cũ **không kèm thân**, chỉ kèm header `X-Upload-Key: <key>`. Áp dụng cho minh chứng, PDF SV-05, tệp SV-08, proposal SV-13, Excel DN. Key sai / của người khác / đã dùng → 400 `UPLOAD_NOT_FOUND`; vượt giới hạn của API → 413 `FILE_TOO_LARGE`. Giao diện gọi qua `frontend/assets/js/tai-tep-lon.js` |
| `POST` | `/api/auth/login` | Đăng nhập `{ email, password, remember?, portal: "uit"|"business" }` → 200 `{ user }` + cookie HttpOnly `uitc_session`. 400 `INVALID_INPUT` / `INVALID_EMAIL` (SV phải là MSSV 8 số @gm.uit.edu.vn), 401 `INVALID_CREDENTIALS`, 403 `WRONG_PORTAL` / `ACCOUNT_DISABLED` / `EMAIL_NOT_VERIFIED`, 429 `TOO_MANY_ATTEMPTS` (vừa nhập sai mật khẩu: chờ 30 giây mới nhập lại) |
| `GET` / `POST` | `/api/auth/me`, `/api/auth/logout` | Người dùng của phiên → 200 `{ user }` / 401 `UNAUTHENTICATED`; đăng xuất → 204 (thu hồi phiên) |
| `GET` / `POST` | `/api/auth/register/options`, `/api/auth/register`, `/register/resend`, `/register/verify` | Đăng ký `role: student|lecturer|business`: `options` trả khoa, ngành; `register` tạo tài khoản + hồ sơ (201, 400 `INVALID_INPUT` / `INVALID_EMAIL` / `WEAK_PASSWORD` / `TERMS_REQUIRED`, 409 `EMAIL_TAKEN` / `CODE_TAKEN`) và in mã 6 số ra log; `resend` (202, 429 `RESEND_TOO_SOON`); `verify` (200 `{ role }`, 400 `INVALID_CODE`, 410 `CODE_EXPIRED`, 429 sau 5 lần sai). Chưa xác thực email thì chưa đăng nhập được (403 `EMAIL_NOT_VERIFIED`). |
| `GET` | `/api/business-inbox` | DN-08 (chỉ DN): `{ business, problems, requests }`. Proposal của DN đang đăng nhập (trừ `Cancelled`), kèm tệp đính kèm và thành viên; email liên hệ `MSSV@gm.uit.edu.vn` **chỉ có** khi proposal đã chấp nhận |
| `POST` | `/api/business-inbox/:id/accept`, `/decline`, `/reopen` | Chấp nhận (`Submitted` → `In_Discussion`, nhãn "Đã chấp nhận", không đổi lại được) / từ chối (`{ reason? ≤ 500 }` → `Declined`) / hoàn tác từ chối (`Declined` → `Submitted`). Sai trạng thái → 409 `INVALID_STATE`; proposal của DN khác → 404. Không có API hẹn trao đổi: DN tự email cho SV (`.../meetings` → 404, bỏ 15/12/2026) |
| `GET` | `/api/business-inbox/:id/attachments/:attachmentId[?download=1]` | Liên kết ký tạm 60 giây tới tệp proposal / CV |
| `GET` | `/api/business-problems`, `/api/business-problems/:code` | (chỉ DN) Bài toán R&D của chính doanh nghiệp, mọi trạng thái, kèm số proposal / lời mời / mốc / tệp; `:code` của DN khác → 404 `PROBLEM_NOT_FOUND` |
| `GET` | `/api/account/notifications/unread-count` | Số thông báo chưa đọc của tài khoản đăng nhập → 200 `{ unread }` (giao diện hiện chưa dùng) |
| `PUT` / `DELETE` | `/api/business-problems/:code` | Sửa (cùng thân với POST; chỉ bài `Open` / `Rejected`, sau đó về `Pending_Approval`; 409 `INVALID_STATE`) / xóa mềm `{ reason }` (bài đã duyệt cần lý do ≥ 10 ký tự, 400 `REASON_REQUIRED`; 409 `IN_PROGRESS`). Cần migration 024 |
| `POST` | `/api/auth/password-reset/request|verify|confirm` | Quên mật khẩu: gửi mã 6 số (202, gửi lại sau 60 giây, mã in ra log máy chủ vì chưa có dịch vụ email) → xác thực mã (200 `{ resetToken }`, 400 `INVALID_CODE`, 410 `CODE_EXPIRED`) → đặt mật khẩu mới (204, 400 `WEAK_PASSWORD`, 410 `TOKEN_EXPIRED`; thu hồi mọi phiên cũ) |
| `POST` | `/api/lab-applications` | SV (người đăng nhập; `AUTH_MODE=test` không kèm phiên thì dùng `TEST_STUDENT_ID`) ứng tuyển đề tài `{ "topicId": 9001 }`. 404 `TOPIC_NOT_FOUND`; 409 `TOPIC_CLOSED` (không `Open` hoặc quá hạn) / `ALREADY_APPLIED` / `TOPIC_FULL` |
| `GET` | `/api/student-search?q=&faculty=&field=&limit=` | SV-01: tìm gộp tài nguyên `Published`, đề tài Lab, giảng viên, bài toán R&D công khai. `q` bắt buộc 2–100 ký tự (không phân biệt dấu, mọi từ phải khớp); `limit` 1–10 mỗi nhóm (mặc định 4); `faculty` không áp cho bài toán R&D. → `{ q, total, groups: { resources, topics, lecturers, businesses } }` (mỗi nhóm `{ total, items }`). 400 `INVALID_INPUT` |
| `GET` | `/api/student-search/options` | SV-01: khoa và lĩnh vực cho hai ô lọc → `{ faculties, fields }` |
| `GET` | `/api/team-recruitments?q=&limit=` | SV-07: tin tuyển quân đang nhận đơn của nhóm `Active` (`q` ≤ 100 ký tự, `limit` 1–24, mặc định 12). Kèm `isMyTeam`, `myApplication` của người xem. 400 `INVALID_INPUT` |
| `GET` | `/api/team-recruitments/mine` | SV-07: đơn của chính SV ở mọi tin (tối đa 50, mới nhất trước), kèm trạng thái tin và lý do từ chối |
| `POST` | `/api/team-recruitments/:recruitId/applications` | SV-07: nộp đơn vào tin (hàm CSDL `nop_don_tin_tuyen`, migration 025). Body `{ message?, shareGpa? }` (thư ngỏ ≤ 1000 ký tự). 201; 404 `POST_NOT_FOUND`; 409 `POST_CLOSED` / `ALREADY_MEMBER` / `ALREADY_APPLIED` |
| `GET` | `/api/lab-topics?q=&faculty=&field=&page=&pageSize=` | SV-07: đề tài Lab `Open` / `Filled` còn hạn. `q` ≤ 100 ký tự, tìm theo tên, mô tả, Lab, kỹ năng, GV, đối tác (không phân biệt dấu, mọi từ phải khớp); `faculty` = khoa của Lab (không có Lab thì khoa của GV); `pageSize` 1–24 (mặc định 6); trang vượt quá → trang cuối. → `{ total, page, pageSize, totalPages, items, filters, summary, faculties, fields }`; `fields` có số đề tài tính trước khi áp lĩnh vực; mỗi đề tài có `isFull`, `remaining`, `applied` (người xem đã ứng tuyển). 400 `INVALID_INPUT` |
| `GET` | `/api/advisors?q=&faculty=&field=&accepting=1&sort=relevance\|hindex\|slots\|topics&page=&pageSize=` | SV-08 danh bạ GV (tài khoản đang hoạt động). Tìm không dấu theo tên, hướng nghiên cứu, Lab, lĩnh vực, kỹ năng; `accepting=1` chỉ GV `Open`; `pageSize` 1–24 (mặc định 9). Mỗi GV: `status` `Open` / `Full` / `Closed`, `usedSlots` (nhóm Active có cố vấn là GV + yêu cầu cá nhân `Accepted`), `remaining`, `openTopics`, `myPendingRequests`. 400 |
| `GET` | `/api/advisors/:lecturerId` | Hồ sơ GV: thêm email trường, hướng nghiên cứu, 5 công bố mới nhất, lịch tiếp SV, đề tài đang mở. 404 `LECTURER_NOT_FOUND` |
| `GET` | `/api/advisor-requests` | Yêu cầu cố vấn người xem thấy được (cá nhân của mình + của các nhóm mình là thành viên) và lựa chọn cho biểu mẫu (`options.teams` có `canRequest`, `blockedReason`, công trình đính kèm được) |
| `POST` | `/api/advisor-requests` | `{ lecturerId, type: Individual\|Team, teamId?, title 5–255, description? ≤ 2000, coverLetter 20–500, fieldId?, resourceId? }` → 201 (không nhận `studentId`). 400 `FIELD_NOT_FOUND` / `RESOURCE_NOT_FOUND`; 403 `NOT_TEAM_LEADER`; 404 `TEAM_NOT_FOUND` / `LECTURER_NOT_FOUND`; 409 `TEAM_INACTIVE` / `TEAM_HAS_ADVISOR` / `NOT_ACCEPTING` / `LECTURER_FULL` / `ALREADY_REQUESTED` / `REQUEST_LIMIT` (3 yêu cầu chờ) |
| `POST` | `/api/advisor-requests/:id/withdraw` | Người gửi (cá nhân) hoặc Leader hiện tại (nhóm) → 200 `Cancelled`; 403; 404; 409 `REQUEST_NOT_PENDING` |
| `PUT` / `DELETE` / `GET` | `/api/advisor-requests/:id/files[/:fileId]` | Tệp PDF ≤ 25 MB (thân là tệp, tên ở header `X-File-Name`), tối đa 3 tệp, chỉ khi còn chờ; bucket riêng tư `advisor-files`, GET → 302 liên kết ký 60 s. 409 `FILE_LIMIT` / `REQUEST_NOT_PENDING`; 413; 415 |
| `GET` | `/api/student-skills` | Danh sách kỹ năng trên hồ sơ SV: `{ skills: [{ skillId, name, level, category }] }` |
| `POST` | `/api/student-skills` | Thêm kỹ năng `{ "name", "level": 1-5, "category": "ai"\|"lang"\|"infra" }` → 201; trùng → 409 `ALREADY_EXISTS` |
| `DELETE` | `/api/student-skills/:skillId` | Xóa kỹ năng khỏi hồ sơ → 204; không có → 404 `SKILL_NOT_FOUND` |
| `GET` | `/api/student-avatar` | Ảnh đại diện hiện tại: `{ avatarUrl }` (`null` nếu chưa đặt) |
| `POST` | `/api/student-avatar` | Đổi ảnh: body là nội dung ảnh, `Content-Type: image/jpeg\|png\|webp`, ≤ 2 MB → 200 `{ avatarUrl }`; sai loại → 415, quá lớn → 413 |
| `GET` | `/api/profile-visibility` | Ẩn/công khai từng chỉ số và mục: `{ gpa, drl, projects, education, skills }` (`true` = công khai) |
| `PUT` | `/api/profile-visibility` | Đổi một mục `{ "field": "gpa"\|"drl"\|"projects"\|"education"\|"skills", "isPublic": true\|false }` → 200; sai dữ liệu → 400 `INVALID_INPUT` |
| `GET` | `/api/profile-visibility/mode` | Chế độ hiển thị cả hồ sơ: `{ visibility }` |
| `PUT` | `/api/profile-visibility/mode` | Đổi chế độ `{ "visibility": "Public"\|"Partners_Only"\|"Private" }` → 200; giá trị khác → 400 `INVALID_INPUT` |
| `GET` | `/api/student-profile/links` | Liên kết trên hồ sơ: `{ githubUrl, linkedinUrl }` (`null` = chưa có) |
| `PUT` | `/api/student-profile/links` | Đổi `{ "githubUrl"?, "linkedinUrl"? }` → 200; `null` hoặc `""` để xóa. Chỉ nhận `https` đúng tên miền GitHub / LinkedIn, tối đa 255 ký tự; sai → 400 `INVALID_INPUT` |
| `GET` | `/api/student-cv` | Dữ liệu xem trước CV (hồ sơ, học vấn, kỹ năng, dự án trên CV, kinh nghiệm, giải thưởng, chứng chỉ). Chỉ số và mục đang ẩn không được trả về, tên của chúng nằm ở `hiddenFields`; thành tích bị từ chối không được trả về |
| `GET` | `/api/student-achievements` | Thành tích của SV: `{ achievements: [{ achievementId, category, title, issuedBy, issuedDate, detail, visibility, status, hasEvidence }] }` |
| `POST` | `/api/student-achievements` | Thêm `{ "category": "Award"\|"Publication"\|"Language_Cert"\|"Tech_Cert", "title", "issuedBy", "issuedDate": "YYYY-MM-DD", "detail"?, "visibility"? }` → 201, luôn ở trạng thái `Self_Declared`; sai dữ liệu → 400; trùng tên + tổ chức + ngày → 409 `ALREADY_EXISTS` |
| | | Loại `Publication` (công bố bên ngoài hệ thống) cần `externalUrl` (URL `https://` hoặc mã DOI) hoặc `hasEvidenceFile: true` khi sẽ tải tệp ngay sau đó; thiếu cả hai → 400 `PROOF_REQUIRED`. Phản hồi có `externalUrl`, `missingProof`; mục `missingProof` không lên CV (cần migration 008) |
| `PATCH` | `/api/student-achievements/:id` | Đổi chế độ hiển thị `{ "visibility" }` → 200; không phải mục của mình → 404 `ACHIEVEMENT_NOT_FOUND` |
| `DELETE` | `/api/student-achievements/:id` | Xóa mục và tệp minh chứng → 204; 404 |
| `PUT` | `/api/student-achievements/:id/evidence` | Tải / thay minh chứng: thân là tệp PDF/JPG/PNG ≤ 5 MB → 200; sai loại → 415, quá lớn → 413; mục `Pending`/`Verified` → 409 `ACHIEVEMENT_LOCKED` |
| `GET` | `/api/student-achievements/:id/evidence` | Chuyển hướng 302 tới liên kết ký tạm (60 giây) trong bucket riêng tư `evidence`; chưa có tệp → 404 `EVIDENCE_NOT_FOUND` |
| `POST` | `/api/student-achievements/:id/verification-request` | Gửi xác minh (tùy chọn): `Self_Declared`/`Rejected` → `Pending`; chưa có tệp → 409 `EVIDENCE_REQUIRED`; trạng thái khác → 409 `INVALID_STATUS` |
| `GET` | `/api/student-showcase` | Công trình SV trưng bày trên CV, theo thứ tự: `{ items: [{ resourceId, type, title, venue, trlLevel, reviewerName, reviewedAt, reviewScore, role, highlights, isShownOnCv, displayOrder, eligible, ineligibleReason }] }`. `ineligibleReason`: `NOT_MEMBER` (đã rời nhóm; chỉ còn tên và loại), `NOT_PUBLISHED` (chưa / không còn công khai) , `NOT_REVIEWED` (không có phiếu thẩm định đạt) hoặc `BEFORE_JOIN` (công trình nhóm công bố trước ngày SV vào nhóm) |
| `GET` | `/api/student-showcase/available` | Công trình chọn được mà chưa chọn: của nhóm SV đang tham gia hoặc tài nguyên cá nhân của SV, trạng thái `Published`, có phiếu thẩm định đạt, công trình nhóm công bố từ ngày SV vào nhóm: `{ resources }` |
| `POST` | `/api/student-showcase` | Thêm `{ "resourceId", "role"?, "highlights"?, "isShownOnCv"? }` → 201; không phải của mình → 404 `RESOURCE_NOT_FOUND`; chưa công khai (kể cả `Approved`) → 409 `NOT_PUBLISHED`; không có phiếu thẩm định đạt → 409 `NOT_REVIEWED`; công trình nhóm công bố trước ngày SV vào nhóm → 409 `BEFORE_JOIN`; đã chọn → 409 `ALREADY_EXISTS` |
| `PATCH` | `/api/student-showcase/:resourceId` | Đổi `role`, `highlights`, `isShownOnCv` → 200; đã rời nhóm sở hữu → 403 `NOT_TEAM_MEMBER`; 404 `SHOWCASE_NOT_FOUND` |
| `DELETE` | `/api/student-showcase/:resourceId` | Gỡ khỏi danh sách (giữ nguyên tài nguyên gốc) → 204; 404 `SHOWCASE_NOT_FOUND` |
| `PUT` | `/api/student-showcase/order` | Sắp xếp `{ "resourceIds": [...] }` (đúng đủ các mục đang chọn) → 200 `{ items }`; sai → 400 |
| `GET` | `/api/student-projects` | Đề tài cá nhân của SV và đề tài của nhóm SV đang tham gia (`Project`/`Product`/`Paper`/`Thesis`), mới cập nhật trước: `{ projects: [{ resourceId, type, status, title, abstract, authors, keywords, venue, doi, fieldId, field, team, lecturer, role, hasFile, fileSizeKb, latestReview, canEdit, canDelete, ... }] }`. `role` là vai trò trong nhóm (`Leader`/`Member`); đề tài cá nhân là `Leader` |
| `GET` | `/api/student-projects/options` | Lựa chọn cho biểu mẫu: `{ fields, teams: [{ teamId, name, role }] }` (chỉ nhóm đang hoạt động) |
| `POST` | `/api/student-projects` | Tạo bản nháp `{ "type", "title" (5–255), "teamId"? (bắt buộc với `Paper`), "abstract"?, "authors"?, "keywords"?, "venue"?, "doi"?, "fieldId"?, "sourceCodeUrl"?, "demoUrl"? (https) }` → 201, luôn ở `Draft`; sai dữ liệu → 400 `INVALID_INPUT`; không thuộc nhóm → 403 `NOT_TEAM_MEMBER`; nhóm ngừng hoạt động → 409 `TEAM_INACTIVE` |
| `PATCH` | `/api/student-projects/:id` | Sửa các trường ở trên (trừ `type`, `teamId`; `status` bị bỏ qua) → 200; chỉ khi `Draft`/`Revision_Needed`, ngoài ra → 409 `PROJECT_LOCKED`; không được xem → 404 `PROJECT_NOT_FOUND` |
| `PUT` | `/api/student-projects/:id/file` | Thân yêu cầu là tệp PDF (`Content-Type: application/pdf`) ≤ 10 MB → 200; 404; 409 `PROJECT_LOCKED`; 413 `FILE_TOO_LARGE`; 415 `UNSUPPORTED_TYPE`; mạng quá chậm → 504 `UPLOAD_TIMEOUT` (máy chủ chờ kho tối đa 180 giây) |
| `GET` | `/api/student-projects/:id/file` | 302 sang đường dẫn ký có hạn 60 giây (thành viên nhóm); 404 `PROJECT_NOT_FOUND` / `FILE_NOT_FOUND` |
| `DELETE` | `/api/student-projects/:id` | Leader xóa bản nháp (kèm tệp) → 204; Member → 403 `NOT_TEAM_LEADER`; không được xem → 404; không còn là bản nháp → 409 `NOT_DRAFT` |
| `GET` | `/api/student-teams` | Nhóm SV đang tham gia: `{ teams: [{ teamId, name, shortName, code, semester, status, role, memberCount, maxMembers, pendingCount }] }` |
| `GET` | `/api/student-teams/pending-count` | Số trên chuông ở header trang SV (được gọi định kỳ): `{ pending, applications, invitations }`; `applications` = đơn chờ ở các nhóm SV làm Leader, `invitations` = lời mời gửi cho SV, `pending` = tổng |
| `GET` | `/api/student-teams/:teamId/invite-lookup?student=` | Chỉ Leader: tra **đúng** MSSV (8 số) hoặc email `@gm.uit.edu.vn` → `{ student { fullName, studentCode, major }, canInvite, blockedReason, blockedMessage }`; 400; 403; 404 `TEAM_NOT_FOUND` / `STUDENT_NOT_FOUND` (tài khoản khóa / chưa xác thực coi như không có); 429 `TOO_MANY_ATTEMPTS` khi tra quá 30 người khác nhau trong 10 phút |
| `GET` | `/api/student-teams/:teamId/invitations` | Chỉ Leader: lời mời còn hiệu lực `{ maxPending, invitations }` |
| `POST` | `/api/student-teams/:teamId/invitations` | Chỉ Leader: `{ "student": "<MSSV \| email>", "message"? ≤ 500 }` → 201 (không nhận `studentId`). Thứ tự: 404 `TEAM_NOT_FOUND` → 403 `NOT_TEAM_LEADER` → 409 `TEAM_INACTIVE` → 404 `STUDENT_NOT_FOUND` → 409 `ALREADY_MEMBER` → `TEAM_FULL` → `ALREADY_INVITED` → `HAS_PENDING_APPLICATION` → `DECLINED_RECENTLY` → `INVITE_LIMIT` (10 lời mời chờ) |
| `POST` | `/api/student-teams/:teamId/invitations/:invitationId/cancel` | Leader hiện tại thu hồi → 200 `Cancelled`; 403; 404; 409 `INVITATION_NOT_PENDING` |
| `GET` | `/api/student-invitations` | Lời mời còn hiệu lực gửi cho SV: `{ invitations: [{ invitationId, team, invitedBy, message, createdAt, expiresAt, canAccept, acceptBlockedReason }] }` |
| `POST` | `/api/student-invitations/:invitationId/accept` | Chỉ người được mời → 200 `{ teamId, memberCount, maxMembers, withdrawnApplications }`; 404 `INVITATION_NOT_FOUND`; 409 `INVITATION_NOT_PENDING` / `INVITATION_EXPIRED` / `TEAM_INACTIVE` / `ALREADY_MEMBER` / `TEAM_FULL` |
| `POST` | `/api/student-invitations/:invitationId/decline` | Chỉ người được mời, `{ "reason"? ≤ 500 }` → 200; 400; 404; 409 |
| `GET` | `/api/student-teams/:teamId/members` | Mọi thành viên: `{ viewer { role, canManage, canLeave }, team, members }`; mỗi người có tên, MSSV, email trường, ngành, khóa, vai trò, chức danh, đóng góp, ngày vào và quyền theo dòng (`canEditTitle`, `canEditContribution`, `canRemove`, `canMakeLeader`). Không trả mã tài khoản |
| `PATCH` | `/api/student-teams/:teamId/members/:studentCode` | `{ positionTitle? ≤ 100, contribution? ≤ 255 }` (null = xóa). Leader sửa của mọi người; thành viên chỉ sửa `contribution` của mình (403 `NOT_TEAM_LEADER`); 404 `MEMBER_NOT_FOUND`; 409 `TEAM_INACTIVE` |
| `POST` | `/api/student-teams/:teamId/members/:studentCode/remove` | Chỉ Leader, `{ reason }` 10–500 ký tự → 200 `{ memberCount }`; người bị mời ra nhận thông báo kèm lý do; 409 `CANNOT_REMOVE_SELF` / `TEAM_INACTIVE` |
| `POST` | `/api/student-teams/:teamId/transfer-leader` | Chỉ Leader, `{ "student": "<MSSV>" }` → 200; người chuyển thành Member; 404 `MEMBER_NOT_FOUND`; 409 `ALREADY_LEADER` / `TEAM_INACTIVE` |
| `POST` | `/api/student-teams/:teamId/leave` | Tự rời nhóm → 200 `{ memberCount }`; Leader → 409 `LEADER_MUST_TRANSFER` |
| `GET` | `/api/student-teams/:teamId/recruitments` | Mọi thành viên: `{ viewer, maxOpen, posts, options }`; `state` = `Open` / `Filled` / `Closed` / `Expired`, số đơn chờ / đã nhận, quyền `canEdit` / `canClose` / `canDelete`; `options` (lĩnh vực, đề tài của nhóm) chỉ cho Leader |
| `POST` | `/api/student-teams/:teamId/recruitments` | Chỉ Leader: `{ title 5–255, slots 1–20, requirement? ≤ 4000, deadline? (hôm nay – 365 ngày), fieldId?, isInterdisciplinary?, relatedResourceId?, skills? ≤ 10 }` → 201; 400 `FIELD_NOT_FOUND` / `RESOURCE_NOT_FOUND`; 409 `POST_LIMIT` (5 tin đang mở) / `TEAM_INACTIVE` |
| `PATCH` | `/api/student-teams/:teamId/recruitments/:recruitId` | Chỉ Leader, chỉ gửi trường cần đổi → 200; 409 `POST_CLOSED` / `SLOTS_BELOW_ACCEPTED`. Chỉ tiêu bằng số đã nhận → `Filled`, tăng lên → mở lại |
| `POST` | `/api/student-teams/:teamId/recruitments/:recruitId/close` | Chỉ Leader → 200 `Closed` (đơn đã nộp vẫn xử lý nốt); 409 `POST_CLOSED` |
| `DELETE` | `/api/student-teams/:teamId/recruitments/:recruitId` | Chỉ Leader, tin chưa có đơn nào → 204; 409 `POST_HAS_APPLICATIONS` |
| `GET` | `/api/student-teams/:teamId/portfolio` | Mọi thành viên: `{ viewer { canEdit }, maxAchievements, achievements, works }`; `works` = công trình của nhóm `Published` có phiếu `Approved` (như CV) |
| `POST` | `/api/student-teams/:teamId/achievements` | Chỉ Leader: `{ category: Award\|Publication\|Patent\|Certificate\|Other, title 3–255, issuedBy?, issuedDate? (không ở tương lai), certificateCode?, doi? (10.xxxx/...), externalUrl? (https://), detail? ≤ 500 }` → 201; 409 `ACHIEVEMENT_LIMIT` (50) / `TEAM_INACTIVE` |
| `PATCH` / `DELETE` | `/api/student-teams/:teamId/achievements/:achievementId` | Chỉ Leader → 200 / 204; 404 `ACHIEVEMENT_NOT_FOUND` |
| `GET` | `/api/student-teams/:teamId` | Số liệu đầu trang SV-06: `memberCount`, `applications { pending, newLast24h, responseRate }`, `recruitments { total, open, filled, closed, expired }`, `highestTrl`; không phải thành viên → 404 `TEAM_NOT_FOUND` |
| `GET` | `/api/student-teams/:teamId/applications?status=Pending\|Accepted\|Rejected` | Mọi thành viên xem được: `{ viewer { role, canDecide }, team, counts, applications }` (mặc định `Pending`; đơn đã rút không hiện). Đơn chờ có `response { dueAt, level: normal\|urgent\|overdue }` (hạn 72 giờ từ lúc nộp, gấp khi còn dưới 24 giờ), `gpa` (chỉ khi người nộp đồng ý trên đơn), `skills`, `evidence { reviewed, selfDeclared }`, `canAccept`, `canReject`, `acceptBlockedReason`. Đơn đã xử lý chỉ còn danh tính, kết quả, `responseNote`, `stillMember` |
| `POST` | `/api/student-teams/:teamId/applications/:applyId/accept` | Chỉ Leader → 200 `{ applyId, status, memberCount, maxMembers, recruitmentStatus }`. Thứ tự kiểm tra: 404 `TEAM_NOT_FOUND` → 403 `NOT_TEAM_LEADER` → 404 `APPLICATION_NOT_FOUND` → 409 `APPLICATION_NOT_PENDING` → `TEAM_INACTIVE` → `TEAM_FULL` → `ALREADY_MEMBER` → `APPLICANT_INACTIVE` → `POST_FILLED`. Tin đã đóng / hết hạn vẫn nhận được đơn đã nộp |
| `POST` | `/api/student-teams/:teamId/applications/:applyId/reject` | Chỉ Leader, `{ "reason" }` 10–500 ký tự (400 `INVALID_INPUT`) → 200; 403; 404; 409 `APPLICATION_NOT_PENDING` |
| `GET` | `/api/student-teams/:teamId/profile` | Hồ sơ nhóm (tab "Thông tin nhóm"), mọi thành viên: `{ name, shortName, code, description, semester, status, memberCount, maxMembers, role, canEdit, faculty, memberMajors, fields (lĩnh vực chính đứng đầu), skills, advisor }`; `advisor` = `null` hoặc `{ fullName, academicTitle, positionTitle, email, lab { name, room }, officeHours }`; không phải thành viên → 404 `TEAM_NOT_FOUND` |
| `PATCH` | `/api/student-teams/:teamId/profile` | Chỉ Leader, gửi ít nhất một trong `{ "name" (3–150), "description" (≤ 2000, rỗng = xóa), "facultyId" (hoặc null), "fieldIds" (≤ 3, mục đầu là lĩnh vực chính), "skills" (≤ 15 tên, mỗi tên ≤ 100; chưa có thì thêm vào danh mục) }` → 200 hồ sơ mới; 400 `INVALID_INPUT` / `FACULTY_NOT_FOUND` / `FIELD_NOT_FOUND`; 403 `NOT_TEAM_LEADER`; 404; nhóm ngừng hoạt động → 409 `TEAM_INACTIVE`. Mã nhóm, cố vấn, trạng thái, số thành viên tối đa không sửa được ở đây. Lưu bằng hàm CSDL `cap_nhat_ho_so_nhom` (một transaction, cần migration 010) |
| `PUT` | `/api/student-teams/:teamId/avatar` | Chỉ Leader của nhóm `Active`: thân là ảnh, `Content-Type: image/jpeg\|png\|webp`, ≤ 2 MB (kiểm tra nội dung tệp) → 200 `{ avatarUrl }`; ảnh lưu ở bucket công khai `avatars`, thư mục `team-<id>/`, ảnh cũ bị xóa; 403; 404; 409 `TEAM_INACTIVE`; 413 `FILE_TOO_LARGE`; 415 `UNSUPPORTED_TYPE` (cần migration 011). `profile` trả thêm `avatarUrl` |
| `DELETE` | `/api/student-teams/:teamId/avatar` | Xóa ảnh nhóm → 204 (chưa có ảnh vẫn 204) |
| `GET` | `/api/student-teams/profile-options` | Lựa chọn cho biểu mẫu: `{ faculties, fields, skills }` |
| `GET` | `/api/student-cv/pdf` | Tải CV dạng tệp PDF A4, giống bản xem trước (cùng quy tắc ẩn / riêng tư) → 200 `application/pdf`; đang tạo quá nhiều tệp → 429 `PDF_BUSY`; máy chủ thiếu thư viện hoặc trình duyệt → 503 `PDF_UNAVAILABLE` |
| `GET` | `/api/business-problems/options` | DN-05: lĩnh vực cho biểu mẫu `{ fields: [{ fieldId, name }] }` |
| `POST` | `/api/business-problems/ai-description` | Trợ lý AI (Gemini): `{ title 10–150, fieldId, keywords? ≤ 200, ndaConfirmed: true }` → 200 `{ sections: [{ title, list, items }] (5 mục theo DN-14), description, skillIds, skills, aiGenerated }`; 400 `INVALID_INPUT` / `NDA_CONFIRM_REQUIRED` / `FIELD_NOT_FOUND`; 403 `BUSINESS_NOT_VERIFIED`; 422 `AI_REFUSED`; 429 `AI_RATE_LIMIT` (10/giờ, 30/ngày); 502 `AI_FAILED` / `AI_TRUNCATED` / `AI_BAD_OUTPUT`; 503 `AI_UNAVAILABLE` (chưa có `GEMINI_API_KEY`). Cần migration 017 |
| `POST` | `/api/business-problems/import/preview` | Đăng hàng loạt, bước 1: thân là tệp `.xlsx` theo biểu mẫu (≤ 5 MB, ≤ 20 bài), header `X-Nda-Confirmed: true` → 200 `{ total, valid, invalid, aiError, rows }`, không ghi bài nào. 400 `INVALID_FILE` / `BATCH_SIZE` / `NDA_CONFIRM_REQUIRED`; 403 `BUSINESS_NOT_VERIFIED`; 429 `AI_RATE_LIMIT` (5 lần/24 giờ). Cần migration 017 |
| `POST` | `/api/business-problems/import/confirm` | Bước 2: `{ batchKey, items, confirmed: true }` → 201 `{ created }`; cả lô trong một transaction; 409 `BATCH_DUPLICATE`. Cần migration 018 |
| `POST` | `/api/business-problems` | DN-05 đăng bài toán, gửi duyệt: `{ title 10–150, problemType: Open_Call|Lab_Collaboration|Sponsored, fieldId, requirement (HTML, 50–3000 ký tự chữ), skills (1–10 tên), acceptedPartners (Student|Team|Lab), teamSizeMin/Max 1–20, trlLevel? 1–9, deliverables, selectionCriteria? ≤ 1000, ndaRequired?, budgetNegotiable: true hoặc budgetMin + budgetMax (triệu VNĐ, 1–100000), deadline (sau hôm nay), startDate? (≥ deadline), durationWeeks 1–104, workMode: Onsite|At_UIT|Remote|Hybrid, location? ≤ 150, milestones (1–8 `{ name, week, percent }`, tổng 100), confirmed: true }` → 201 `{ problemId, code, status: "Pending_Approval" }`; 400 `INVALID_INPUT` / `FIELD_NOT_FOUND`; 404 `BUSINESS_NOT_FOUND`. Còn `[CẦN ĐIỀN]` thì 400. Tiền lưu bằng VNĐ. Cần migration 016 |
| `GET` | `/api/student-rd-problems` | Bài toán R&D đã được duyệt công khai (Open / In_Progress) cho SV-09: `{ problems: [{ id, code, title, summary, type, fieldName, status, isOpen, funding, fundingMin, deadline, acceptedPartners, skills, business, saved, myProposal }], saved: [problemId] }` |
| `GET` | `/api/student-rd-problems/:code` | Chi tiết cho SV-13 (thêm mô tả, quy mô nhóm, TRL, sản phẩm, NDA, mốc, tệp đề bài, proposal của tôi, nhóm & GV để chọn) → 200; chưa công khai / không có → 404 `PROBLEM_NOT_FOUND` |
| `PUT` / `DELETE` | `/api/student-rd-problems/:code/saved` | Lưu → 200 `{ saved: true }` (lưu lại vẫn 200) / bỏ lưu → 204; 404 |
| `POST` | `/api/student-rd-problems/proposal-files` | Bước 1: tải tệp proposal, thân là tệp PDF ≤ 5 MB, header `X-File-Name` → 201 `{ uploadId, fileName, sizeBytes }`; không phải PDF (kiểm tra nội dung) → 415; quá lớn → 413. Gọi một lần cho mỗi tệp (proposal, CV) |
| `POST` | `/api/student-rd-problems/:code/proposals` | Bước 2: nộp `{ partnerType: "Student"\|"Team"\|"Lab", teamId?, lecturerId?, title, content, trlLabel, durationWeeks?, coverLetter?, ndaAccepted, confirmed: true, files: [{ uploadId, docType: "Proposal kỹ thuật"\|"CV" }] }` → 201. `files` 1–6 tệp, không trùng `uploadId`, tổng ≤ 20 MB (413 `FILES_TOO_LARGE`); nhóm nộp 1 PDF gộp CV các thành viên hoặc mỗi người một CV; vẫn nhận `uploadId` đơn (= 1 tệp "Proposal kỹ thuật"). Thứ tự kiểm tra: 404 `PROBLEM_NOT_FOUND` → 409 `PROBLEM_CLOSED` → 409 `PARTNER_TYPE_NOT_ACCEPTED` → 404 `TEAM_NOT_FOUND` / 403 `NOT_TEAM_LEADER` / 409 `TEAM_SIZE_MISMATCH` / 400 `LECTURER_NOT_FOUND` → 409 `ALREADY_APPLIED` → 400 `NDA_REQUIRED` → 400 `UPLOAD_NOT_FOUND`. Proposal hiện ngay trong `/api/business-inbox` của DN |
| `POST` | `/api/student-rd-problems/:code/proposals/:id/withdraw` | Rút proposal (chỉ người gửi, chỉ khi `Submitted`) → 200 `Cancelled`; không phải của mình → 404; DN đã phản hồi → 409 `INVALID_STATE`. Proposal đã rút không hiện trong hộp thư DN và SV nộp lại được |
| `GET` | `/api/student-rd-problems/:code/attachments/:attachmentId`, `.../proposals/:id/attachments/:attachmentId` | Liên kết ký tạm 60 giây (`?download=1` để tải về) cho tệp đề bài / tệp proposal của mình |

**Xuất PDF cần:** thư viện `playwright-core` (đã khai báo trong `package.json`: chạy `npm install` sau khi pull; thư viện này không tải kèm trình duyệt) và Microsoft Edge hoặc Google Chrome cài sẵn trên máy chạy máy chủ (đặt `PDF_BROWSER_CHANNEL` trong `.env` nếu muốn chỉ định). Máy chủ cũng cần Internet để tải phông chữ. Thiếu thư viện thì các API khác vẫn chạy, người dùng dùng nút "In" trong bản xem trước.

**Đơn xin gia nhập nhóm (SV-06):** cần migration `009`. Chấp nhận / từ chối chạy bằng hàm CSDL `chap_nhan_don_gia_nhap`, `tu_choi_don_gia_nhap`: một transaction, khóa dòng `student_team` nên hai lần chấp nhận cùng lúc không vượt được số thành viên tối đa; kèm thông báo (`notification`, loại `Team`, không tạo nếu SV đã tắt loại này). Chưa có API cho SV nộp / rút đơn, quản lý tin tuyển và đọc thông báo. Dữ liệu thử: `database/seed_team_applications.sql`. Kiểm thử: `npm run test:team-join` (cần `seed.sql`, `seed_dn.sql`, `seed_auth.sql`; ghi vào CSDL rồi tự dọn).

Hồ sơ nhóm: dữ liệu thử `database/seed_team_profile.sql`; kiểm thử `npm run test:team-profile` (cần migration 010 và 011, `seed.sql`, `seed_dn.sql`, `seed_auth.sql`; ghi vào CSDL rồi tự dọn).

**Lời mời vào nhóm:** cần migration `012`. Gửi, đồng ý / từ chối, thu hồi chạy bằng hàm CSDL (một transaction, khóa dòng nhóm). Hết hạn sau 7 ngày, tính khi đọc. Trigger trên `team_member` tự hủy lời mời đang chờ khi người đó đã vào nhóm. Giới hạn tra cứu đếm trong bộ nhớ máy chủ. Kiểm thử: `npm run test:team-invite` (khởi động lại máy chủ trước khi chạy; ghi vào CSDL rồi tự dọn).

**Thành viên, tin tuyển, thành tích nhóm:** cần migration `013`. Rời nhóm, mời ra, chuyển quyền, lưu / đóng / xóa tin chạy bằng hàm CSDL (khóa dòng nhóm); chỉ mục `ux_team_member_leader` chặn hai Leader. Thành tích nhóm là tự khai, ghi thẳng bằng service. Thành viên được chỉ định bằng MSSV, không nhận `studentId`. `GET /api/student-teams/:teamId` trả thêm `portfolio { achievements, works }`; `.../applications` trả thêm `responseRate`. Kiểm thử: `npm run test:team-manage`.

Sửa / xóa bài toán DN: `npm run test:dn-sua-xoa` (cần migration 024; dùng DN 9511, 9501, Admin 9001).
Danh sách bài toán DN: `npm run test:dn-ds-bai-toan` (máy chủ `AUTH_MODE=session`; tạo và dọn DN `testls.dn@rd-ls.example`).
Đăng ký: `npm run test:dang-ky` (máy chủ chạy `AUTH_MODE=session DANG_NHAP_CHO_MS=800`; tự dọn các email `testdk`, 43 ca).
Cài đặt tài khoản: `npm run test:tai-khoan` (máy chủ chạy `AUTH_MODE=session DANG_NHAP_CHO_MS=800`; cần migration 023 cho ca cuối; đổi mật khẩu DN 9511 rồi đặt lại).

Admin duyệt: cần migration `021` và tài khoản Admin từ `seed_auth.sql`. Kiểm thử: `npm run test:admin` (`AUTH_MODE=session`, khởi động lại máy chủ trước; tạm đổi trạng thái hồ sơ DN 9511 rồi khôi phục, tự dọn bài toán `[TEST ADM]`).

Phân quyền: `/api/student-*`, `/api/lab-applications`, `/api/lab-topics`, `/api/team-recruitments`, `/api/student-search`, `/api/advisors`, `/api/advisor-requests`, `/api/profile-visibility` chỉ cho vai trò `Student`, `/api/business-*` chỉ cho `Business`, `/api/admin/*` chỉ cho `Admin` (sai vai trò → 403 `FORBIDDEN_ROLE`; không có phiên và `AUTH_MODE=session` → 401 `UNAUTHENTICATED`). Kiểm thử API công khai: `npm run test:public` (chỉ đọc). Kiểm thử đăng nhập: `npm run test:auth` (cần migration 007 + `database/seed_auth.sql`; khởi động lại máy chủ trước mỗi lần).

Kiểm thử API bài toán R&D phía SV (cần máy chủ đang chạy, đã chạy migration 006 + `database/seed_sv_rd.sql`): `npm run test:sv-rd` (tự dọn dữ liệu đã tạo).

Hợp đồng chi tiết (mã phản hồi, body mẫu): xem DESIGN.md trong gói nộp bài, mục 3.3.
