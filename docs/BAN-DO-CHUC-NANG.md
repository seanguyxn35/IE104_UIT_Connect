# Bản đồ chức năng

Tra nhanh một chức năng nằm ở file nào. Đường dẫn tính từ gốc repo. Quy tắc nghiệp vụ chỉ ghi ở [CLAUDE.md](../CLAUDE.md), ở đây chỉ trỏ tới.
Khớp với `develop` tại commit `25435a9` (14/12/2026). Thêm, đổi tên hoặc chuyển file thì sửa khối tương ứng.
Cập nhật: `git fetch origin`, rồi `git diff --stat 25435a9 origin/develop` để biết file nào đổi, sửa khối liên quan và ghi mã commit mới vào đây.

- `Bảng`: bảng, view (`v_…`), hàm CSDL (`…()`) và bucket mà backend của chức năng gọi trực tiếp. Số trong ngoặc là migration.
- Trang SV / GV / DN đều nạp `auth.js`, `auth-guard.js`, `app-shell.js`; không lặp lại ở từng khối.
- Mọi route được gắn ở `backend/src/server.js`.

---

## Đăng nhập, quên mật khẩu

- Trang: frontend/pages/auth/01_dang-nhap-email.html, 02_dang-nhap-sso-microsoft365.html, 07 và 08 (quên mật khẩu UIT), 14 và 15 (quên mật khẩu DN)
- JS: frontend/assets/js/dang-nhap.js, quen-mat-khau.js, auth.js, auth-guard.js
- Backend: backend/src/auth/auth.routes.js, auth.service.js; backend/src/shared/authMiddleware.js
- Bảng: account, login_session (007), verification_code (007), student_profile, lecturer_profile, business_profile
- Test: backend/scripts/test-auth-api.js; backend/tests/{unit,integration,e2e}/dang-nhap.test.js
- Quy tắc: CLAUDE.md mục 5 "Đăng nhập theo vai trò"

## Trang công khai cho khách

- Trang: frontend/index.html, frontend/pages/khach/01_chi-tiet-bai-toan-rd.html
- JS: frontend/assets/js/cong-khai.js, tong-quan.js, khach-chi-tiet-bai-toan-rd.js (dữ liệu mẫu: dn-bai-toan-data.js, sv-bai-toan-rd-data.js)
- Backend: backend/src/public/public.routes.js, public.service.js (dùng lại sv/09-13-bai-toan-rd/bai-toan-rd.service.js)
- Bảng: như SV-09
- Test: backend/scripts/test-public-api.js
- Quy tắc: CLAUDE.md mục 5 (API công khai), mục 6 (trang công khai cho khách)

## Trợ giúp & Hỗ trợ

- Trang: frontend/pages/khach/02_tro-giup-ho-tro.html (công khai, dùng chung mọi vai trò; nội dung tĩnh)
- JS: frontend/assets/js/tro-giup.js (ô tìm, link về trang theo vai trò)
- Route, service, bảng, test: không có
- Quy tắc: CLAUDE.md mục 6 (trang công khai cho khách)

## Trang công khai: Học bổng & tài trợ

- Trang: frontend/index.html (mục `#hoc-bong`, có link trên thanh menu)
- JS: frontend/assets/js/hoc-bong-cong-khai.js, hoc-bong-data.js (dữ liệu mẫu và hàm hiển thị dùng chung với SV-10, DN-10; trường khớp bảng scholarship_program)
- Backend: `GET /api/public/scholarships` (backend/src/public/public.routes.js, dùng lại `listPublicPrograms` của SV-10). Không có máy chủ hoặc chưa có chương trình nào thì dùng dữ liệu mẫu và hiện chip "Dữ liệu minh họa"
- Bảng: scholarship_program, scholarship_eligible_faculty, business_profile (logo, tên doanh nghiệp)
- Test: backend/scripts/test-hoc-bong-api.js (mục 6)
- Quy tắc: khách xem điều kiện, không thấy "Bạn đủ điều kiện". Luồng: "Xem chi tiết" → màn đăng nhập UIT SSO (`next` mang mã suất) → SV-10 mở hộp chi tiết đúng chương trình bằng `?ma=<mã>`

## Tải tệp lớn (dùng chung)

- Trang: các trang có tải tệp (SV-04, SV-05, SV-08, SV-13, DN-04)
- JS: frontend/assets/js/tai-tep-lon.js
- Backend: backend/src/shared/taiTepLon.js
- Bảng: bucket `uploads`
- Test: chưa có
- Quy tắc: CLAUDE.md mục 5 "Tệp lớn"

---

## SV-01 Thanh tìm kiếm trang chủ

- Trang: frontend/pages/sv/01_trang-chu.html
- JS: frontend/assets/js/tim-kiem-trang-chu.js (hai ô lọc thay danh sách mẫu qua `window.UitSearchFilters` ở cuối trang)
- Backend: backend/src/sv/01-trang-chu/tim-kiem.routes.js, tim-kiem.service.js (dùng lại de-tai-lab.service.js, danh-ba-giang-vien.service.js, bai-toan-rd.service.js)
- Bảng: academic_resource, lab_topic, lecturer_profile, v_giang_vien_so_lieu (015), business_problem, business_profile, field, faculty
- Test: backend/scripts/test-student-search-api.js
- Quy tắc: CLAUDE.md mục 5 (`GET /api/student-search`), mục 9 (SV-01)

## SV-02 Kho tài nguyên học thuật (tìm kiếm, lọc)

- Trang: frontend/pages/sv/02_kho-tai-nguyen-hoc-thuat.html
- JS: frontend/assets/js/kho-tai-nguyen.js
- Backend: backend/src/sv/02-kho-tai-nguyen/kho-tai-nguyen.routes.js, kho-tai-nguyen.service.js
- Bảng: academic_resource (chỉ `Published`), student_team, lecturer_profile, field, faculty. Lọc "Công nghệ & Kỹ năng" theo cột `keywords`
- Test: backend/scripts/test-student-resources-api.js; backend/tests/unit/kho-tai-nguyen.test.js
- Quy tắc: CLAUDE.md mục 5 (`GET /api/student-resources`), mục 9 (SV-02)

## SV-03 Chi tiết tài liệu, tải PDF gốc, nút lưu

- Trang: frontend/pages/sv/03_chi-tiet-tai-nguyen.html (nhận `?id=<resourceId>` từ SV-01, SV-02, SV-12; không có `?id=` thì là trang mẫu)
- JS: frontend/assets/js/chi-tiet-tai-nguyen.js
- Backend: `GET /api/student-resources/:id` (`getResource`) và `GET /api/student-resources/:id/file` trong backend/src/sv/02-kho-tai-nguyen/kho-tai-nguyen.routes.js, `getResourceFileUrl` ở kho-tai-nguyen.service.js (trả `{ url }` ký 60 giây). Nút lưu gọi API của SV-12
- Bảng: academic_resource (chỉ `Published`, cột `file_url`), saved_resource, bucket `papers`
- Test: backend/scripts/test-student-resources-api.js (mục "Tải PDF gốc"), test-student-saved-api.js (chi tiết, lưu)
- Quy tắc: tải đúng tệp PDF gốc, không dựng lại; tài nguyên không công khai hoặc chưa có tệp thì 404. Khung xem PDF và nút "Trích dẫn" chưa có chức năng

## SV-04 Ảnh đại diện

- Trang: frontend/pages/sv/04_ho-so-nang-luc-cv.html
- JS: frontend/assets/js/student-avatar.js
- Backend: backend/src/sv/04-ho-so-nang-luc-cv/anh-dai-dien.routes.js, anh-dai-dien.service.js
- Bảng: account, bucket `avatars`
- Test: chưa có
- Quy tắc: CLAUDE.md mục 3 "Ảnh đại diện"

## SV-04 Ẩn / công khai và chế độ hồ sơ

- Trang: frontend/pages/sv/04_ho-so-nang-luc-cv.html
- JS: frontend/assets/js/profile-visibility.js, profile-mode.js
- Backend: backend/src/sv/04-ho-so-nang-luc-cv/che-do-hien-thi.routes.js, che-do-hien-thi.service.js
- Bảng: student_profile (001, 003)
- Test: chưa có
- Quy tắc: CLAUDE.md mục 3 "Hồ sơ SV"

## SV-04 Liên kết hồ sơ

- Trang: frontend/pages/sv/04_ho-so-nang-luc-cv.html
- JS: frontend/assets/js/profile-links.js
- Backend: backend/src/sv/04-ho-so-nang-luc-cv/lien-ket.routes.js, lien-ket.service.js
- Bảng: student_profile
- Test: chưa có
- Quy tắc: CLAUDE.md mục 3 "Hồ sơ SV"

## SV-04 Kỹ năng

- Trang: frontend/pages/sv/04_ho-so-nang-luc-cv.html
- JS: viết thẳng trong trang HTML (chưa tách ra assets/js/)
- Backend: backend/src/sv/04-ho-so-nang-luc-cv/ky-nang.routes.js, ky-nang.service.js
- Bảng: skill, student_skill
- Test: chưa có
- Quy tắc: CLAUDE.md mục 3 "Hồ sơ SV"

## SV-04 Thành tích / chứng chỉ

- Trang: frontend/pages/sv/04_ho-so-nang-luc-cv.html
- JS: frontend/assets/js/achievements.js
- Backend: backend/src/sv/04-ho-so-nang-luc-cv/thanh-tich.routes.js, thanh-tich.service.js
- Bảng: student_achievement (002, 008), bucket `evidence`
- Test: chưa có
- Quy tắc: CLAUDE.md mục 3 "Thành tích / chứng chỉ", "Loại Publication"

## SV-04 Công trình trưng bày

- Trang: frontend/pages/sv/04_ho-so-nang-luc-cv.html
- JS: frontend/assets/js/showcase.js
- Backend: backend/src/sv/04-ho-so-nang-luc-cv/cong-trinh-trung-bay.routes.js, cong-trinh-trung-bay.service.js; backend/src/shared/resourceOwnership.js
- Bảng: cv_showcase_item, academic_resource, team_member
- Test: chưa có
- Quy tắc: CLAUDE.md mục 3 "Công trình trưng bày trên CV"

## SV-04 Xem trước CV, xuất PDF

- Trang: frontend/pages/sv/04_ho-so-nang-luc-cv.html
- JS: frontend/assets/js/cv-preview.js
- Backend: backend/src/sv/04-ho-so-nang-luc-cv/cv.routes.js, cv.service.js, cv-pdf.service.js
- Bảng: student_profile, student_skill, student_achievement, profile_timeline; công trình lấy qua cong-trinh-trung-bay.service.js
- Test: chưa có (xuất PDF phải thử tay)
- Quy tắc: CLAUDE.md mục 3 "Hồ sơ SV", "Công trình trưng bày trên CV"; mục 5 (xuất PDF CV)

## SV-05 Đề tài của tôi

- Trang: frontend/pages/sv/05_de-tai-cua-toi.html
- JS: frontend/assets/js/de-tai-cua-toi.js
- Backend: backend/src/sv/05-de-tai-cua-toi/de-tai.routes.js, de-tai.service.js
- Bảng: academic_resource, resource_submission, field, bucket `papers`
- Test: backend/scripts/test-student-projects-api.js (chưa chạy lần nào, chưa có lệnh npm)
- Quy tắc: CLAUDE.md mục 3 "Đề tài của tôi", "Luồng thẩm định bài báo"

## SV-06 Hồ sơ nhóm và ảnh nhóm

- Trang: frontend/pages/sv/06_quan-tri-nhom-portfolio.html
- JS: frontend/assets/js/nhom-thong-tin.js
- Backend: backend/src/sv/06-quan-tri-nhom/ho-so-nhom.routes.js, ho-so-nhom.service.js, anh-nhom.routes.js, anh-nhom.service.js
- Bảng: team_member, student_team (011), team_field (010), team_skill, skill, field, faculty, lecturer_profile, office_hour, cap_nhat_ho_so_nhom() (010), bucket `avatars`
- Test: backend/scripts/test-team-profile-api.js
- Quy tắc: CLAUDE.md mục 3 "Hồ sơ nhóm"

## SV-06 Đơn xin gia nhập nhóm

- Trang: frontend/pages/sv/06_quan-tri-nhom-portfolio.html
- JS: frontend/assets/js/nhom-don-gia-nhap.js
- Backend: backend/src/sv/06-quan-tri-nhom/don-gia-nhap.routes.js, don-gia-nhap.service.js
- Bảng: recruitment_application, team_recruitment, student_team, team_member, student_profile, student_skill, student_achievement, academic_resource, chap_nhan_don_gia_nhap() và tu_choi_don_gia_nhap() (009)
- Test: backend/scripts/test-team-join-api.js
- Quy tắc: CLAUDE.md mục 3 "Đơn xin gia nhập nhóm"

## SV-06 Lời mời vào nhóm

- Trang: frontend/pages/sv/06_quan-tri-nhom-portfolio.html
- JS: frontend/assets/js/nhom-loi-moi.js
- Backend: backend/src/sv/06-quan-tri-nhom/loi-moi.routes.js, loi-moi.service.js
- Bảng: team_invitation, team_member, student_profile, recruitment_application, gui_loi_moi_vao_nhom(), thu_hoi_loi_moi_vao_nhom(), tra_loi_moi_vao_nhom() (012)
- Test: backend/scripts/test-team-invite-api.js
- Quy tắc: CLAUDE.md mục 3 "Lời mời vào nhóm"

## SV-06 Thành viên

- Trang: frontend/pages/sv/06_quan-tri-nhom-portfolio.html
- JS: frontend/assets/js/nhom-thanh-vien.js
- Backend: backend/src/sv/06-quan-tri-nhom/thanh-vien.routes.js, thanh-vien.service.js
- Bảng: team_member, moi_ra_khoi_nhom(), chuyen_quyen_truong_nhom(), roi_nhom() (013)
- Test: backend/scripts/test-team-manage-api.js
- Quy tắc: CLAUDE.md mục 3 "Thành viên, tin tuyển, thành tích nhóm"

## SV-06 Tin tuyển quân

- Trang: frontend/pages/sv/06_quan-tri-nhom-portfolio.html
- JS: frontend/assets/js/nhom-tin-tuyen.js
- Backend: backend/src/sv/06-quan-tri-nhom/tin-tuyen.routes.js, tin-tuyen.service.js
- Bảng: team_recruitment, recruitment_application, team_member, academic_resource, field, luu_tin_tuyen(), dong_tin_tuyen(), xoa_tin_tuyen() (013)
- Test: backend/scripts/test-team-manage-api.js
- Quy tắc: CLAUDE.md mục 3 "Thành viên, tin tuyển, thành tích nhóm"

## SV-06 Portfolio và thành tích nhóm

- Trang: frontend/pages/sv/06_quan-tri-nhom-portfolio.html
- JS: frontend/assets/js/nhom-portfolio.js
- Backend: backend/src/sv/06-quan-tri-nhom/thanh-tich-nhom.routes.js, thanh-tich-nhom.service.js
- Bảng: team_achievement (013), academic_resource, team_member
- Test: backend/scripts/test-team-manage-api.js
- Quy tắc: CLAUDE.md mục 3 "Thành viên, tin tuyển, thành tích nhóm"

## Chuông việc cần xử lý (SV: đơn chờ + lời mời; DN: proposal chờ)

- Trang: mọi trang trong frontend/pages/sv/
- JS: frontend/assets/js/app-shell.js (`UitChuong`), dem-don-nhom.js (SV), dn-menu-so-lieu.js (DN, gọi `/api/business-dashboard`)
- Backend: backend/src/sv/06-quan-tri-nhom/don-gia-nhap.routes.js (`GET /api/student-teams/pending-count`)
- Bảng: như "Đơn xin gia nhập nhóm" và "Lời mời vào nhóm"
- Test: backend/scripts/test-team-profile-api.js
- Quy tắc: CLAUDE.md mục 3 "Số liệu nhóm tự cập nhật"

## SV-07 Tìm đề tài Lab

- Trang: frontend/pages/sv/07_cho-ghep-nhom.html
- JS: frontend/assets/js/cho-ghep-nhom.js
- Backend: backend/src/sv/07-cho-ghep-nhom/de-tai-lab.routes.js, de-tai-lab.service.js
- Bảng: lab_topic, lab_application, field, faculty
- Test: backend/scripts/test-lab-topics-api.js; backend/tests/unit/de-tai-lab.test.js
- Quy tắc: CLAUDE.md mục 5 (`GET /api/lab-topics`), mục 9 (SV-07)

## SV-07 Tin tuyển quân của nhóm (chợ ghép nhóm)

- Trang: frontend/pages/sv/07_cho-ghep-nhom.html (mục "Nhóm đang tuyển thành viên", nút "Đăng tin tuyển quân" chuyển sang SV-06)
- JS: frontend/assets/js/tin-tuyen-cho-ghep.js
- Backend: backend/src/sv/07-cho-ghep-nhom/tin-tuyen-nhom.routes.js, tin-tuyen-nhom.service.js (dùng lại postState của sv/06-quan-tri-nhom/don-gia-nhap.service.js)
- Bảng: team_recruitment, recruitment_skill, recruitment_application, student_team, team_member, field, skill, nop_don_tin_tuyen() (025); chap_nhan_don_gia_nhap() đã sửa ở 025 để rút các đơn chờ khác cùng nhóm
- Test: backend/scripts/test-team-recruitments-api.js (cần migration 025)
- Quy tắc: CLAUDE.md mục 3 "Nộp đơn vào tin tuyển quân của nhóm"; đơn do Leader duyệt ở "SV-06 Đơn xin gia nhập nhóm"

## SV-07 Ứng tuyển đề tài Lab

- Trang: frontend/pages/sv/07_cho-ghep-nhom.html
- JS: frontend/assets/js/lab-application.js
- Backend: backend/src/sv/07-cho-ghep-nhom/ung-tuyen-lab.routes.js, ung-tuyen-lab.service.js
- Bảng: lab_topic, lab_application
- Test: backend/tests/integration/ung-tuyen-lab.test.js
- Quy tắc: CLAUDE.md mục 3 "Ứng tuyển đề tài Lab"

## SV-08 Danh bạ giảng viên

- Trang: frontend/pages/sv/08_danh-ba-giang-vien-co-van.html
- JS: frontend/assets/js/co-van.js
- Backend: backend/src/sv/08-co-van/danh-ba-giang-vien.routes.js, danh-ba-giang-vien.service.js
- Bảng: lecturer_profile, v_giang_vien_so_lieu (015), office_hour, publication, lab_topic, advisor_request, field, faculty
- Test: backend/scripts/test-advisors-api.js
- Quy tắc: CLAUDE.md mục 3 "Yêu cầu cố vấn"

## SV-08 Yêu cầu cố vấn

- Trang: frontend/pages/sv/08_danh-ba-giang-vien-co-van.html
- JS: frontend/assets/js/co-van.js
- Backend: backend/src/sv/08-co-van/yeu-cau-co-van.routes.js, yeu-cau-co-van.service.js
- Bảng: advisor_request, advisor_request_file, student_team, team_member, academic_resource, field, gui_yeu_cau_co_van() và rut_yeu_cau_co_van() (014), bucket `advisor-files`
- Test: backend/scripts/test-advisors-api.js; backend/tests/{unit,integration}/yeu-cau-co-van.test.js
- Quy tắc: CLAUDE.md mục 3 "Yêu cầu cố vấn"

## SV-09 / SV-13 Bài toán R&D phía sinh viên

- Trang: frontend/pages/sv/09_cong-doanh-nghiep-rd.html, 13_chi-tiet-bai-toan-rd.html
- JS: frontend/assets/js/sv-bai-toan-rd.js, sv-chi-tiet-bai-toan-rd.js, sv-bai-toan-rd-data.js (dùng thêm dn-bai-toan-data.js)
- Backend: backend/src/sv/09-13-bai-toan-rd/bai-toan-rd.routes.js, bai-toan-rd.service.js; backend/src/shared/rdFiles.js
- Bảng: business_problem, problem_milestone (006), connection_request (proposal kèm 1–6 PDF: proposal + CV, mỗi tệp ≤ 5 MB, tổng ≤ 20 MB), rd_attachment, saved_opportunity, lecturer_profile, student_skill, team_member, bucket `rd-files`
- Test: backend/scripts/test-sv-rd-api.js
- Quy tắc: CLAUDE.md mục 3 "Bài toán R&D của DN"; mục 5 và 9 (SV-09 / SV-13)

---

## SV-10 Học bổng & tài trợ

- Trang: frontend/pages/sv/10_hoc-bong-tai-tro.html
- JS: frontend/assets/js/hoc-bong.js (lọc, chi tiết, ứng tuyển, rút đơn; nhận `?ma=<mã>` từ trang công khai để mở đúng chương trình)
- Backend: backend/src/sv/10-hoc-bong-tai-tro/hoc-bong.routes.js, hoc-bong.service.js (dùng lại `getCv` của SV-04)
- Bảng: scholarship_program, scholarship_eligible_faculty, scholarship_application (cv_snapshot, share_scores: migration 020), business_profile, student_profile
- Dữ liệu mẫu: database/seed_scholarship.sql (nhà tài trợ là DN có thật trong seed_dn.sql, nội dung minh họa)
- Test: backend/scripts/test-hoc-bong-api.js (`npm run test:hoc-bong`), tests/unit/hoc-bong-dieu-kien.test.js
- Quy tắc: CLAUDE.md mục 3 (Học bổng & tài trợ)

---

## SV-12 Kho tài nguyên đã lưu

- Trang: frontend/pages/sv/12_kho-tai-nguyen-da-luu.html
- JS: frontend/assets/js/kho-da-luu.js
- Backend: backend/src/sv/12-kho-da-luu/kho-da-luu.routes.js, kho-da-luu.service.js (dùng lại `filterResources`, `toItem` của sv/02-kho-tai-nguyen/kho-tai-nguyen.service.js)
- Bảng: saved_resource, academic_resource (chỉ `Published`), field
- Test: backend/scripts/test-student-saved-api.js (`npm run test:student-saved`); backend/tests/unit/kho-da-luu.test.js
- Quy tắc: CLAUDE.md mục 3 "Kho tài nguyên đã lưu"

---

## DN-01 Bàn làm việc

- Trang: frontend/pages/dn/01_ban-lam-viec.html
- JS: frontend/assets/js/dn-ban-lam-viec.js, dn-api.js, dn-bai-toan-data.js
- Backend: backend/src/dn/01-ban-lam-viec/ban-lam-viec.routes.js, ban-lam-viec.service.js (dùng lại service DN-08)
- Bảng: business_problem, cộng các bảng của DN-08
- Test: chưa có
- Quy tắc: CLAUDE.md mục 5 (DN-01)

## SV-11 / DN-12 Cài đặt tài khoản

- Trang: frontend/pages/sv/11_cai-dat-tai-khoan.html, dn/12_cai-dat-tai-khoan.html (nội dung do JS nối API)
- JS: frontend/assets/js/tai-khoan.js
- Backend: backend/src/auth/tai-khoan.routes.js, tai-khoan.service.js (/api/account; dùng lại băm scrypt của auth.service.js)
- Bảng: account (password_hash), login_session, notification_setting; hàm gui_thong_bao (migration 023: thông báo của Admin tôn trọng công tắc)
- Test: backend/scripts/test-tai-khoan-api.js (npm run test:tai-khoan)
- Quy tắc: đổi mật khẩu phải nhập đúng mật khẩu hiện tại, mới ≥ 8 ký tự có chữ hoa, thường, số, ký tự đặc biệt; đổi xong đăng xuất thiết bị khác. Công tắc thông báo theo 4 loại (DN không có Nhóm). Chưa có: màn đọc thông báo (chuông), đổi email, đổi ảnh đại diện ở màn này

---

## DN-02 / DN-03 Hồ sơ doanh nghiệp và giấy tờ xác minh

- Trang: frontend/pages/dn/02_ho-so-doanh-nghiep.html, 03_ho-so-giay-to-xac-minh.html (nội dung do JS dựng); dn/01, 06, 07 đọc trạng thái xác minh thật
- JS: frontend/assets/js/dn-ho-so.js, dn-xac-minh-trang-thai.js
- Backend: backend/src/dn/02-03-ho-so-doanh-nghiep/ho-so.routes.js, ho-so.service.js (dùng lại bucket evidence của SV-04)
- Bảng: business_profile (verification_submitted_at, reviewed_at: migration 021), bucket evidence thư mục business-<id>/
- Test: backend/scripts/test-admin-api.js (npm run test:admin, phần 4 và 5)
- Quy tắc: DN tự sửa thông tin; trạng thái xác minh chỉ Admin đổi; đã Verified thì khóa tên và giấy phép; tải giấy phép thì về Pending. Chưa có: logo, "Lĩnh vực quan tâm hợp tác" (chưa có bảng)

---

## ADM-01..04 Admin duyệt

- Trang: frontend/pages/admin/01_tong-quan.html, 02_duyet-bai-toan.html, 03_duyet-doanh-nghiep.html, 04_nhat-ky-duyet.html
- JS: frontend/assets/js/admin-chung.js, admin-tong-quan.js, admin-duyet-bai-toan.js, admin-duyet-doanh-nghiep.js, admin-nhat-ky.js
- Backend: backend/src/admin/01-tong-quan, 02-duyet-bai-toan, 03-duyet-doanh-nghiep, 04-nhat-ky-duyet (chỉ vai trò Admin)
- Bảng: business_problem (reviewed_at), business_profile, moderation_log, notification; hàm admin_duyet_bai_toan, admin_duyet_doanh_nghiep (migration 021)
- Test: backend/scripts/test-admin-api.js (npm run test:admin)
- Quy tắc: bài Pending_Approval → Open / Rejected; hồ sơ Pending → Verified / Rejected, duyệt cần có giấy phép; từ chối cần lý do 10–500 ký tự; mọi quyết định ghi moderation_log và báo cho DN. Chưa làm: duyệt tin tuyển dụng, tài nguyên bị báo cáo, học bổng, quản lý tài khoản Admin

---

## DN-04 / 15 Danh sách và chi tiết bài toán

- Trang: frontend/pages/dn/04_bai-toan-rd.html, 15_chi-tiet-bai-toan.html
- JS: frontend/assets/js/dn-bai-toan-list.js, dn-chi-tiet-bai-toan.js, dn-bai-toan-data.js
- Backend: chưa có API (dữ liệu mẫu, lưu tạm localStorage)
- Bảng: chưa dùng
- Test: chưa có
- Quy tắc: CLAUDE.md mục 3 "Bài toán R&D của DN"; mục 9

## DN-05 Đăng bài toán

- Trang: frontend/pages/dn/05_dang-bai-toan-moi.html
- JS: frontend/assets/js/dn-dang-bai-toan.js, dn-dang-bai-toan-api.js
- Backend: backend/src/dn/05-dang-bai-toan/bai-toan.routes.js, bai-toan.service.js, kiem-tra.js
- Bảng: field, tao_bai_toan_rd() (016, 018)
- Test: backend/scripts/test-dn-bai-toan-api.js; backend/tests/unit/dn-bai-toan.test.js; backend/tests/integration/dn-dang-bai-toan.test.js
- Quy tắc: CLAUDE.md mục 5 (DN-05), mục 9

## DN-05 AI sinh mô tả

- Trang: frontend/pages/dn/05_dang-bai-toan-moi.html
- JS: frontend/assets/js/dn-dang-bai-toan.js, dn-dang-bai-toan-api.js
- Backend: backend/src/dn/05-dang-bai-toan/bai-toan.routes.js, ai-mo-ta.service.js; backend/src/shared/gemini.js
- Bảng: ai_usage_log, giu_luot_ai() (017), business_profile, field, skill
- Test: backend/tests/unit/dn-ai-mo-ta.test.js
- Quy tắc: CLAUDE.md mục "Tính năng AI cho luồng Doanh nghiệp"; docs/ai/thiet-ke-ai.md

## DN-04 Đăng hàng loạt từ Excel

- Trang: frontend/pages/dn/04_bai-toan-rd.html
- JS: frontend/assets/js/dn-nhap-excel.js
- Backend: backend/src/dn/05-dang-bai-toan/bai-toan.routes.js, nhap-hang-loat.service.js, doc-excel.js, kiem-tra.js; backend/src/shared/gemini.js
- Bảng: ai_usage_log, problem_import_batch (018), giu_luot_ai() (017), tao_lo_bai_toan_rd() (018), field, skill
- Test: backend/tests/unit/dn-nhap-excel.test.js
- Quy tắc: CLAUDE.md mục "Tính năng AI cho luồng Doanh nghiệp"; docs/ai/thiet-ke-ai.md

## DN-08 Hộp thư kết nối

- Trang: frontend/pages/dn/08_hop-thu-ket-noi.html
- JS: frontend/assets/js/dn-hop-thu.js, dn-api.js, dn-bai-toan-data.js
- Backend: backend/src/dn/08-hop-thu-ket-noi/hop-thu.routes.js, hop-thu.service.js; backend/src/shared/rdFiles.js
- Bảng: connection_request, rd_attachment (004), business_problem, business_profile, bucket `rd-files` (migration 026 đã xóa connection_meeting, connection_step, connection_message)
- Test: backend/scripts/test-dn-hop-thu-api.js (xem, từ chối, hoàn tác, chấp nhận), test-sv-rd-api.js (proposal của SV hiện ở hộp thư)
- Quy tắc: CLAUDE.md mục 3 "Kết nối DN" (chỉ Chấp nhận / Từ chối, không hẹn trao đổi, không phòng đàm phán; email liên hệ chỉ hiện sau khi chấp nhận), mục 5 (DN-08), mục 9

## DN-10 Học bổng & tài trợ

- Trang: frontend/pages/dn/10_hoc-bong-tai-tro.html
- JS: frontend/assets/js/dn-hoc-bong.js (đăng / sửa / đóng / mở lại / xóa nháp, xem CV ứng viên, trao hoặc từ chối)
- Backend: backend/src/dn/10-hoc-bong-tai-tro/hoc-bong.routes.js, hoc-bong.service.js (dùng chung `homNayVN`, `soNgayCon` của SV-10)
- Bảng: scholarship_program, scholarship_eligible_faculty, scholarship_application (cv_snapshot, share_scores)
- Test: backend/scripts/test-hoc-bong-dn-api.js (`npm run test:hoc-bong-dn`), tests/unit/hoc-bong-dn-kiem-tra.test.js
- Quy tắc: CLAUDE.md mục 3 (Học bổng & tài trợ)

---

## Màn mới có giao diện (chưa gọi API)

- SV: 01 (trừ thanh tìm kiếm), 02 (trừ tìm kiếm và bộ lọc)
- GV: toàn bộ 01–15
- DN: 06, 07, 11, 13, 14
- Admin: chưa có duyệt tin tuyển dụng, tài nguyên bị báo cáo, học bổng
