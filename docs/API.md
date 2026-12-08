# API hiện có – UIT Connect

Danh sách rút gọn theo màn hình. Mã phản hồi, body và thứ tự kiểm tra đầy đủ: bảng API trong [backend/README.md](../backend/README.md).
Thêm API mới: các bước ở [CONTRIBUTING.md](../CONTRIBUTING.md) mục 6, nhớ cập nhật cả `backend/README.md` và file này.

## Phân quyền

- Route lấy danh tính từ `req.user.accountId`.
- `/api/student-*`, `/api/lab-applications`, `/api/lab-topics`, `/api/advisors`, `/api/advisor-requests`, `/api/profile-visibility` chỉ cho `Student`; `/api/business-*` chỉ cho `Business`.
  Sai vai trò → 403 `FORBIDDEN_ROLE`; không có phiên và `AUTH_MODE=session` → 401 `UNAUTHENTICATED`.
- `AUTH_MODE=test`: gọi API không kèm phiên thì dùng `TEST_STUDENT_ID` / `TEST_BUSINESS_ID` (xem [BUGS.md](BUGS.md) mục "Bảo mật").

## Đăng nhập (`auth/auth.routes.js`, `/api/auth/*`)

- `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`
- `POST /api/auth/password-reset/request|verify|confirm`
- Hợp đồng ở đầu `frontend/assets/js/auth.js`.

## Công khai, không cần đăng nhập (`public/public.routes.js`, `public/public.service.js`)

- `GET /api/public/overview`, `GET /api/public/problems/:code`
- Chỉ bài Open/In_Progress; không trả tệp đính kèm, dữ liệu sinh viên, dữ liệu riêng của người xem. Dùng chung `tomTatCongKhai` / `chiTietCongKhai` với API SV.
- Frontend: hợp đồng ở đầu `cong-khai.js`.

## Sinh viên

- SV-07:
  - `POST /api/lab-applications`
  - `GET /api/lab-topics?q=&faculty=&field=&page=` (tìm kiếm, lọc, phân trang đề tài Lab; `sv/07-cho-ghep-nhom/de-tai-lab.service.js`)
- SV-08 (`sv/08-co-van/`):
  - `GET /api/advisors`, `GET .../:lecturerId` (danh bạ GV)
  - `GET|POST /api/advisor-requests`, `POST .../:id/withdraw`, `PUT|DELETE|GET .../:id/files[/:fileId]` (yêu cầu cố vấn)
- SV-04:
  - `GET|POST /api/student-skills`, `DELETE /api/student-skills/:skillId`
  - `GET|POST /api/student-avatar`
  - `GET|PUT /api/profile-visibility`, `GET|PUT /api/profile-visibility/mode`
  - `GET|PUT /api/student-profile/links`
  - `GET /api/student-cv`, `GET /api/student-cv/pdf` (cần `playwright-core` và Edge/Chrome trên máy chủ)
  - `GET|POST /api/student-showcase`, `GET .../available`, `PUT .../order`, `PATCH|DELETE /api/student-showcase/:resourceId`
  - `GET|POST /api/student-achievements`, `PATCH|DELETE /api/student-achievements/:id`, `GET|PUT .../:id/evidence`, `POST .../:id/verification-request`
- SV-05:
  - `GET|POST /api/student-projects`, `GET .../options`, `PATCH|DELETE /api/student-projects/:id`, `GET|PUT .../:id/file`
- SV-06:
  - `GET /api/student-teams`, `GET .../:teamId`, `GET .../:teamId/applications`, `POST .../:teamId/applications/:applyId/accept|reject`
  - `GET /api/student-teams/profile-options`, `GET|PATCH /api/student-teams/:teamId/profile` (hồ sơ nhóm)
  - `GET /api/student-teams/pending-count`, `PUT|DELETE /api/student-teams/:teamId/avatar` (đếm đơn chờ, ảnh nhóm)
  - `GET /api/student-teams/:teamId/invite-lookup`, `GET|POST .../:teamId/invitations`, `POST .../invitations/:invitationId/cancel`; `GET /api/student-invitations`, `POST .../:invitationId/accept|decline` (lời mời)
  - `GET .../:teamId/members`, `PATCH .../members/:studentCode`, `POST .../members/:studentCode/remove`, `POST .../:teamId/transfer-leader|leave` (thành viên)
  - `GET|POST .../:teamId/recruitments`, `PATCH|DELETE .../recruitments/:recruitId`, `POST .../recruitments/:recruitId/close` (tin tuyển)
  - `GET .../:teamId/portfolio`, `POST .../:teamId/achievements`, `PATCH|DELETE .../achievements/:achievementId` (thành tích nhóm)
- SV-09 / SV-13 Bài toán R&D phía SV (`sv/09-13-bai-toan-rd/bai-toan-rd.service.js`):
  - `GET /api/student-rd-problems`, `GET .../:code`, `PUT|DELETE .../:code/saved`
  - `POST .../proposal-files` (tải PDF, bước 1) → `POST .../:code/proposals` (nộp, bước 2), `POST .../:code/proposals/:id/withdraw`
  - `GET .../:code/attachments/:id`, `GET .../:code/proposals/:id/attachments/:aid`
  - SV chỉ thấy bài `Open`/`In_Progress`. Proposal ghi vào `connection_request` nên hiện ngay ở `/api/business-inbox`; proposal đã rút (`Cancelled`) bị ẩn khỏi hộp thư DN.
  - Frontend gọi qua `sv-bai-toan-rd-data.js`; không có máy chủ thì dùng dữ liệu mẫu và báo "chưa lưu".

## Doanh nghiệp

Frontend gọi các API DN qua `assets/js/dn-api.js`. Mở bằng `file://` hoặc máy chủ lỗi thì dùng dữ liệu mẫu và báo "chưa lưu".

- DN-01 Bàn làm việc: `GET /api/business-dashboard`.
- DN-08 Hộp thư kết nối (danh tính DN từ phiên đăng nhập; `AUTH_MODE=test` thì dùng `TEST_BUSINESS_ID`):
  - `GET /api/business-inbox`
  - `POST /api/business-inbox/:id/decline|reopen|accept`, `POST .../:id/meetings`
  - `GET .../:id/attachments/:attachmentId[?download=1]` (liên kết ký tạm 60 s, bucket riêng tư `rd-files`)
  - `accept` mở phòng đàm phán (id phòng = id proposal).
- DN-09 / DN-16 Không gian đàm phán:
  - `GET /api/business-negotiations`, `GET .../:id` (đánh dấu đã đọc mục Trao đổi)
  - `POST|DELETE .../:id/steps/:step/confirm` (`step` = `Technical|NDA_IP|Contract`)
  - `POST .../:id/messages`, `POST .../:id/meetings`, `GET .../:id/documents/:attachmentId[?download=1]`
- DN-04/05/14/15 (bài toán R&D) chưa có API.

## Chưa có API

GV, Admin, đăng ký tài khoản, SV nộp / rút đơn vào nhóm (SV-07), đọc thông báo. Chi tiết: [TRANG-THAI.md](TRANG-THAI.md).
