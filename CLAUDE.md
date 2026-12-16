# CLAUDE.md – Bối cảnh cố định cho UIT Connect

Đọc file này trước mọi việc. Viết code, chú thích, tài liệu, giao diện bằng **tiếng Việt**.
Chỗ ghi `TBD` là chưa chốt: hỏi nhóm, không tự quyết.
Quy trình nhánh, Pull Request, cách cài đặt và quy tắc dữ liệu dùng chung: [CONTRIBUTING.md](CONTRIBUTING.md).
Bản hướng dẫn từng bước trên VS Code cho thành viên mới dùng Git: [HUONGDANGIT.md](HUONGDANGIT.md). Sửa quy trình thì sửa cả hai file.

## 1. Tổng quan

- UIT Connect: cổng kết nối Sinh viên – Giảng viên – Doanh nghiệp của UIT, phạm vi **một Khoa**.
- Yêu cầu dữ liệu gốc: `docs/datab.pdf` (Requirement Draft, 8 nhóm luồng, 22 bảng).
- Hiện trạng: frontend đủ 3 vai trò + Admin (5 màn) + trang công khai; backend có đăng nhập, đăng ký, cài đặt tài khoản và nối nhiều trang SV, DN, Admin (xem mục 5, 9); trang GV còn dữ liệu tĩnh.
- Bản đồ chức năng (mỗi chức năng: trang, JS, route, service, bảng, test, mục quy tắc): [docs/BAN-DO-CHUC-NANG.md](docs/BAN-DO-CHUC-NANG.md). Thêm hoặc đổi chức năng thì cập nhật file này.

## 2. Vai trò và phạm vi

- Actor: **SV** (Student), **GV** (Lecturer), **DN** (Business), **Admin**. Giá trị `account.role`: `Student|Lecturer|Business|Admin`.
- Danh sách UC (suy ra từ `datab.pdf` + màn hình trong `frontend/pages/`; mã UC: dùng mã theo màn như SV-06, DN-08, không có mã UC riêng):
  - Chung: đăng nhập email, đăng ký (SV/GV: auth 03–06, DN: auth 09–13), xác thực email, quên mật khẩu (UIT: auth 07–08, DN: auth 14–15), cài đặt tài khoản.
  - SV: xem/tìm tài nguyên học thuật (sv/02–03), hồ sơ năng lực & CV (sv/04), đề tài của tôi (sv/05), quản trị nhóm & portfolio (sv/06), chợ ghép nhóm + ứng tuyển đề tài Lab (sv/07), xin GV cố vấn (sv/08), cổng DN & bài toán R&D (sv/09, chi tiết + nộp proposal sv/13), học bổng & tài trợ (sv/10), kho đã lưu (sv/12).
  - GV: hồ sơ khoa học (gv/02), đăng đề tài & hướng dẫn (gv/03), tuyển SV vào đề tài (gv/04), xử lý yêu cầu hướng dẫn (gv/05), thẩm định tài nguyên học thuật (gv/06–08), kho tài liệu (gv/09–10), nhóm nghiên cứu & Lab (gv/11), bài toán DN (gv/12), học bổng (gv/13), kho đã lưu (gv/14).
  - DN: hồ sơ DN + giấy tờ xác minh (dn/02–03), đăng/quản lý bài toán R&D (dn/04–05, hướng dẫn viết đề bài dn/14, chi tiết bài toán + hồ sơ dự án dn/15), săn nhân tài + gửi lời mời (dn/06–07), hộp thư kết nối (dn/08), học bổng & tài trợ (dn/10), kho đã lưu (dn/11).
  - Admin: duyệt hồ sơ DN, bài toán R&D, tin tuyển dụng, tài nguyên bị báo cáo; ghi `moderation_log` (theo `datab.pdf`). Đã làm: duyệt hồ sơ DN, duyệt bài toán R&D, nhật ký duyệt (`frontend/pages/admin/`, `backend/src/admin/`, migration 021). **Chưa làm:** duyệt tin tuyển dụng, tài nguyên bị báo cáo, quản lý tài khoản Admin. Duyệt học bổng đã có (migration 022).
- **Out-of-scope – KHÔNG tự thêm:** hợp đồng điện tử, thanh toán online, escrow, chat realtime, recommendation nâng cao,
  thông báo realtime nâng cao, phòng đàm phán / 3 bước xác nhận hai bên (đã bỏ 15/12/2026), analytics nâng cao, SSO UIT, xác minh GPKD nâng cao.

## 3. Quy tắc nghiệp vụ cốt lõi

- Email: SV bắt buộc `@gm.uit.edu.vn`, GV bắt buộc `@uit.edu.vn` (CHECK `ck_account_email_domain`). Mọi tài khoản bắt buộc có `password_hash` (`'!'` = chưa đặt mật khẩu, không đăng nhập được; migration 019). Không có SSO.
- Một `account` ↔ đúng một profile theo vai trò (quan hệ 1-1).
- DN có `verified_status` `Pending|Verified|Rejected`, do Admin duyệt. DN chưa xác minh **không bị chặn** thêm chức năng nào trong luồng DN (chốt 26/11/2026).
- Bài toán R&D của DN (chốt 26/11/2026):
  - Sửa bài đã được duyệt → quay về chờ Admin duyệt, gắn nhãn "Đã sửa".
  - Xóa bài chưa từng được duyệt: chỉ cần xác nhận. Xóa bài đã được duyệt: bắt buộc nêu lý do (≥ 10 ký tự). Bài đang thực hiện (đã ký thỏa thuận): không xóa được.
  - Proposal của SV cá nhân: thêm cột `student_id` vào `connection_request` (không coi là nhóm 1 người).
- Ứng tuyển đề tài Lab (đã làm, `sv/07-cho-ghep-nhom/ung-tuyen-lab.service.js`):
  - R1: còn chỗ và chưa ứng tuyển → tạo một đơn `Pending` (201).
  - R2: đã có đơn cho đề tài (mọi trạng thái) → 409 `ALREADY_APPLIED`; CSDL chặn thêm bằng `uq_lab_application`.
  - R3: số đơn `Accepted` ≥ `slots` → 409 `TOPIC_FULL`. CSDL không chặn R3, server phải chặn.
  - Đề tài phải `Open` và chưa quá hạn, không thì 409 `TOPIC_CLOSED` (BUG-01, chốt 09/12/2026).
  - Kiểm tra theo thứ tự: tồn tại → còn nhận đơn → R2 → R3 → mới ghi.
- Nộp đơn vào tin tuyển quân của nhóm (SV-07, `sv/07-cho-ghep-nhom/tin-tuyen-nhom.service.js`; tin do Leader đăng ở SV-06):
  - Chợ ghép nhóm chỉ hiện tin thật sự đang nhận đơn (`Open`, chưa quá hạn, chưa đủ chỉ tiêu) của nhóm `Active`. Danh tính lấy ở server.
  - Kiểm tra theo thứ tự: tồn tại (404 `POST_NOT_FOUND`) → còn nhận đơn (409 `POST_CLOSED`) → chưa là thành viên nhóm (409 `ALREADY_MEMBER`) → chưa nộp (409 `ALREADY_APPLIED`) → mới ghi.
  - Mỗi SV một đơn cho mỗi tin (`uq_recruitment_application`): đơn đã rút hoặc bị từ chối cũng không nộp lại được. Thư ngỏ ≤ 1000 ký tự (không bắt buộc); `shareGpa` mặc định không, đúng quy tắc GPA của đơn gia nhập bên dưới.
  - Không chặn khi nhóm đã đủ thành viên tối đa lúc nộp; việc chặn nằm ở bước Leader chấp nhận (SV-06). Chưa có API rút đơn của SV.
  - Ghi bằng hàm CSDL `nop_don_tin_tuyen` (migration 025, khóa dòng nhóm rồi tin) nên không đua với Leader chấp nhận / đóng / xóa tin hay với lời mời. Một SV nộp được nhiều tin của cùng nhóm; Leader chấp nhận một đơn thì các đơn chờ khác của người đó ở nhóm này tự `Withdrawn` (không treo Pending).
  - SV xem đơn của mình ở mọi tin (kể cả tin đã đủ / đóng / hết hạn) qua `GET /api/team-recruitments/mine`, hiện ở mục "Đơn tin tuyển của tôi" của SV-07.
- Đơn xin gia nhập nhóm (SV-06, `recruitment_application`, tách khỏi `connection_request`; chốt 27/11/2026):
  - Mọi thành viên xem được; **chỉ Leader** chấp nhận / từ chối. Từ chối bắt buộc có lý do 10–500 ký tự.
  - GPA chỉ hiện cho nhóm khi người nộp **đồng ý trên chính đơn đó** (`share_gpa`, mặc định không), không theo công tắc GPA trên hồ sơ. Kỹ năng, đề tài vẫn theo công tắc ẩn của hồ sơ; minh chứng "Đã thẩm định" và "SV tự cung cấp" tách riêng. Đơn đã xử lý không còn chia sẻ hồ sơ.
  - **Không** có quy tắc "mỗi SV một nhóm"; chỉ chặn người đã là thành viên của chính nhóm đó.
  - Tin tuyển đã đóng / hết hạn vẫn xử lý nốt đơn đã nộp; tin đủ chỉ tiêu thì chặn chấp nhận, vẫn từ chối được. Nhóm đủ thành viên tối đa luôn chặn.
  - Hạn phản hồi 72 giờ tính từ lúc nộp; "gấp" khi còn dưới 24 giờ.
- Hồ sơ nhóm (SV-06 tab "Thông tin nhóm", chốt 27/11/2026):
  - Mọi thành viên xem; **chỉ Leader** cập nhật tên, tôn chỉ, khoa, lĩnh vực, kỹ năng (nhóm phải `Active`). Mã định danh và cố vấn chỉ đọc (cố vấn gán qua luồng "Đề xuất cố vấn").
  - Tối đa **3 lĩnh vực** (`team_field`); lĩnh vực chọn đầu tiên là lĩnh vực chính ở `student_team.field_id`. "Ngành" lấy từ hồ sơ thành viên.
  - CSDL không lưu lịch họp riêng của nhóm: thẻ cố vấn hiện **lịch tiếp sinh viên** (`office_hour`).
  - "Gửi báo cáo tiến độ tuần" chỉ **soạn email** cho cố vấn; hệ thống không gửi, không lưu báo cáo.
  - Ảnh nhóm: **chỉ Leader** đổi / xóa; JPG/PNG/WebP ≤ 2 MB, server kiểm tra nội dung tệp; ảnh công khai trong bucket `avatars/team-<id>/`.
- Lời mời vào nhóm (`team_invitation`, chốt 27/11/2026):
  - **Chỉ Leader** tra cứu, gửi, xem, thu hồi (kể cả lời mời của Leader trước); **chỉ người được mời** trả lời. Không ai bị thêm vào nhóm khi chưa đồng ý. GV mời: để khi có cổng GV.
  - Tra cứu bằng đúng MSSV / email, chỉ hiện tên, MSSV, ngành; tối đa 30 người khác nhau / 10 phút.
  - Hết hạn 7 ngày; bị từ chối thì 7 ngày sau mới mời lại (đã thu hồi / hết hạn: mời lại ngay); tối đa 10 lời mời chờ mỗi nhóm; lời mời không giữ chỗ; từ chối không bắt buộc lý do.
  - Người đang có đơn chờ vào nhóm thì không gửi lời mời (duyệt đơn). Đồng ý lời mời thì đơn chờ vào nhóm đó chuyển `Withdrawn`; ai vào nhóm bằng đường khác thì lời mời chờ tự `Cancelled`.
  - **Bỏ** "đường dẫn tham gia nhanh, duyệt tức thời" (bỏ qua quyền Leader và giới hạn thành viên).
- Thành viên, tin tuyển, thành tích nhóm (SV-06, chốt 27/11/2026):
  - Mỗi nhóm luôn có **đúng một Leader** (chỉ mục `ux_team_member_leader`). Leader sửa chức danh / đóng góp, chuyển quyền Leader, mời thành viên ra khỏi nhóm (bắt buộc lý do 10–500 ký tự, người đó nhận thông báo). Thành viên tự sửa "đóng góp" của mình và tự rời nhóm; Leader phải chuyển quyền trước khi rời. Chưa có giải tán nhóm.
  - Tin tuyển: **chỉ Leader** đăng / sửa / đóng / xóa; tối đa 5 tin đang mở; không giảm chỉ tiêu dưới số đã nhận; đủ chỉ tiêu thì `Filled`, tăng chỉ tiêu thì mở lại. Tin đã đóng không sửa: "Mở lại đợt mới" = tạo tin mới chép nội dung. Tin đã có đơn chỉ đóng được, không xóa.
  - Thành tích nhóm: **chỉ Leader** khai, không duyệt, luôn gắn nhãn "Nhóm tự khai"; liên kết `https://`, DOI `10.xxxx/...`; tối đa 50. Tab Portfolio kèm công trình đã công khai của nhóm (cùng quy tắc với CV). Không làm trang Portfolio công khai cho người ngoài (chốt 09/12/2026).
- Số liệu nhóm **tự cập nhật** (chốt 27/11/2026): số thành viên, đơn chờ trên SV-06 và số trên chuông ở header mọi trang SV (đơn chờ duyệt ở nhóm mình làm Leader + lời mời chờ mình trả lời). **Menu trái không hiện số**; mọi số việc cần xử lý nằm ở chuông (chốt 16/12/2026, thay huy hiệu ở menu trái). Làm bằng **hỏi lại máy chủ ~10 giây một lần** (`assets/js/dem-don-nhom.js`), không dùng Supabase Realtime vì frontend không gọi Supabase trực tiếp. Tạm dừng khi tab ẩn, dừng khi hết phiên.
- Kết nối DN (chốt 15/12/2026, **bỏ phòng đàm phán**): DN chấp nhận proposal → `In_Discussion` (nhãn "Đã chấp nhận"); hai bên tiếp tục trao đổi, thỏa thuận NDA & IP và ký hợp đồng **ngoài hệ thống**. Không có bước xác nhận hai bên, tin nhắn trong hệ thống hay lịch sử ký. Giá trị `Contracted` / `Completed` (CHECK vẫn đòi cả hai bên chốt) hiện chưa có đường chuyển nào; migration 026 xóa `connection_step`, `connection_message`, `connection_meeting` và các cột phòng đàm phán. Không có hẹn trao đổi trong hệ thống: DN tự gửi email cho SV sau khi chấp nhận.
- Đánh giá đối tác chỉ khi kết nối `Completed`, điểm 1.0–5.0.
- Tài nguyên học thuật: GV thẩm định `Approved|Rejected|Revision_Needed`; mọi quyết định của Admin ghi vào `moderation_log`.
- Tải PDF ở chi tiết tài liệu (SV-03): tải đúng tệp PDF gốc đã công khai, không dựng lại thành PDF khác; tài nguyên không `Published` hoặc chưa có tệp thì 404.
- Kho tài nguyên đã lưu (SV-12, `saved_resource`, chốt 15/12/2026):
  - Chỉ lưu tài nguyên `Published` (404 `RESOURCE_NOT_FOUND`); lưu lại lần nữa không báo lỗi, giữ ngày lưu và "Đọc sau". Tài nguyên bị ẩn sau khi lưu thì tạm không hiện, công khai lại thì hiện lại.
  - Chỉ có "Tất cả đã lưu" và "Đọc sau". **Không làm bộ sưu tập** (bảng `collection`, `collection_item` chưa dùng), không nén ZIP: tải nhiều = tải lần lượt từng PDF gốc.
  - Chọn nhiều: giữ lựa chọn khi sang trang, bỏ khi đổi bộ lọc; bỏ lưu tối đa 200 mục một lần.
- Hồ sơ SV: GPA 0–10, điểm rèn luyện 0–100, kỹ năng mức 1–5, ẩn/công khai riêng GPA / DRL / Đề tài và mục Học vấn / Kỹ năng (`is_*_public`). Phần đang ẩn không đưa lên CV; GPA và DRL có công tắc riêng, không phụ thuộc mục Học vấn.
- Thành tích / chứng chỉ: SV tự khai, lưu ở `Self_Declared` và hiện ngay, không cần duyệt. Xác minh là tùy chọn (cần tệp minh chứng): `Self_Declared`/`Rejected` → `Pending` → `Verified`/`Rejected`; người duyệt: GV cố vấn, SV chưa có cố vấn thì Admin (chốt 09/12/2026, chưa có API duyệt). Mỗi mục có chế độ hiển thị riêng; mục `Private` và mục bị từ chối không đưa lên CV. Minh chứng PDF/JPG/PNG ≤ 5 MB, lưu riêng tư.
- Loại `Publication` là **"Công bố bên ngoài hệ thống"** (SV tự cung cấp, ví dụ bài ở hội nghị / tạp chí ngoài): **bắt buộc** có liên kết DOI/URL `https://` hoặc tệp minh chứng; thiếu cả hai thì không lên CV. CV xếp ở mục "Thành tích", luôn gắn nhãn "SV tự cung cấp", tách khỏi công trình đã thẩm định.
- Công trình trưng bày trên CV: SV chỉ chọn từ `academic_resource` có sẵn của nhóm SV **đang là thành viên**, hoặc tài nguyên cá nhân (không nhóm) do SV tạo. SV đã rời nhóm không được ghi sở hữu / tác quyền trên hồ sơ và CV, kể cả khi là người tạo: mục đã chọn không lên CV, không sửa được, chỉ gỡ được (quy tắc dùng chung ở `backend/src/shared/resourceOwnership.js`). Thành viên vào nhóm sau ngày nhóm công bố một công trình thì không ghim được công trình đó (409 `BEFORE_JOIN`, chốt 09/12/2026). **CV chỉ nhận công trình `Published`** (và có phiếu `Approved` trong `academic_review_log`); `Approved` nghĩa là đạt nhưng không cho công bố nên không được chọn (409 `NOT_PUBLISHED`) và không lên CV. Khi đọc CV, lọc `Published` ngay trong truy vấn. Mục đã chọn mà không còn `Published` vẫn hiện (mờ, nhãn "Chưa công khai") cho chủ hồ sơ. CV xếp ở mục "Công trình & Project trưng bày", ghi "Đã thẩm định bởi" GV.
- "Đề tài của tôi" (SV-05): quyền theo **vai trò trong nhóm** (`team_member.role_in_team`), không theo người tạo. Mọi thành viên được xem, tạo, sửa, tải PDF; chỉ **Leader** được xóa bản nháp và gửi thẩm định. Đề tài cá nhân (không nhóm) chỉ người tạo thấy và có quyền như Leader. Bài báo (`Paper`) bắt buộc thuộc một nhóm.
- Luồng thẩm định bài báo (đã chốt): `Draft` → `Pending_Review` → `Published` hoặc `Revision_Needed` (nộp lại → `Pending_Review`). SV chọn GV khi gửi. GV từ chối → `Rejected`; duyệt nhưng không cho công bố → `Approved` (nhãn "Đạt, chưa cho công bố"). **Chỉ GV thẩm định được cho công khai**, SV không có đường tự đổi trạng thái. Chỉ sửa / thay tệp khi `Draft` hoặc `Revision_Needed`. Tệp PDF ≤ 10 MB, lưu riêng tư (bucket `papers`), server kiểm tra nội dung tệp; tệp đã nằm trong một lần nộp không được xóa.
- Yêu cầu cố vấn (SV-08, `advisor_request`, chốt 28/11/2026):
  - Cá nhân: chính SV gửi / rút. Theo nhóm: **chỉ Leader** gửi / rút, mọi thành viên xem; nhóm phải `Active` và **chưa có cố vấn**.
  - GV phải đang nhận (`is_accepting_advisees`) và còn suất. Suất đã dùng = nhóm `Active` có `advisor_lecturer_id` là GV + yêu cầu cá nhân `Accepted`; yêu cầu đang chờ **không giữ suất**.
  - Mỗi nhóm / SV: 1 yêu cầu chờ cho mỗi GV, tối đa **3** yêu cầu chờ cùng lúc. Rút được khi còn chờ (`Cancelled`, nhãn "Đã hủy").
  - Đính kèm: 1 công trình của nhóm (hoặc tài nguyên cá nhân) + tối đa 3 tệp PDF ≤ 25 MB (khớp CHECK `file_size_kb <= 25600`), lưu riêng tư (bucket `advisor-files`).
  - GV nhận (GV-05, chưa làm): gán `student_team.advisor_lecturer_id`, các yêu cầu chờ khác của nhóm tự `Cancelled`.
- Ảnh đại diện: JPG/PNG/WebP ≤ 2 MB, server kiểm tra nội dung tệp, không tin `Content-Type`.
- Học bổng & tài trợ (SV-10, chốt 15/12/2026):
  - Chương trình là `scholarship_program`; nhà tài trợ doanh nghiệp lấy tên, ngành, logo từ `business_profile`. Chỉ hiện chương trình `Open` và chưa quá hạn (so theo ngày giờ Việt Nam).
  - "Bạn đủ điều kiện" tính ở máy chủ (GPA, điểm rèn luyện, năm học = năm nhập học, khoa); thiếu số liệu trong hồ sơ thì coi là chưa đủ. Không bao giờ trả GPA / ĐRL của SV về trình duyệt.
  - Ứng tuyển bằng CV: lưu bản chụp CV tại lúc nộp (`cv_snapshot`), chỉ gồm phần SV đang công khai trên CV. GPA / ĐRL chỉ gửi khi SV tích đồng ý trên đúng đơn đó (`share_scores`); chương trình có điều kiện GPA / ĐRL thì bắt buộc đồng ý (400 `SHARE_SCORES_REQUIRED`).
  - Mỗi SV một đơn cho mỗi chương trình (chỉ mục duy nhất); rút đơn (`Submitted`/`Under_Review` → `Withdrawn`) rồi nộp lại thì dùng lại dòng cũ. Quỹ đề tài cần tên đề tài. 
  - Doanh nghiệp (DN-10): chỉ đăng / sửa / đóng chương trình của chính mình (nhà tài trợ lấy từ phiên). **Chỉ DN đã `Verified` mới gửi đăng** (403 `BUSINESS_NOT_VERIFIED`; bản nháp thì ai cũng lưu được). Gửi đăng hoặc sửa chương trình đã đăng → `Pending_Approval`, Admin duyệt (`Open`) hoặc từ chối kèm lý do (`Rejected`, DN sửa rồi gửi lại hoặc xóa); đóng / mở lại không cần duyệt lại (chốt 15/12/2026, migration 022). Bản nháp, chờ duyệt, bị từ chối: SV không thấy. Đã có đơn ứng tuyển thì không đổi loại, mức hỗ trợ, điều kiện xét, không về nháp, không xóa (chỉ đóng): SV đã nộp theo điều kiện cũ. Xử lý đơn: `Submitted` → `Under_Review` / `Awarded` / `Rejected`, `Awarded` / `Rejected` là cuối; không trao quá số suất (kiểm tra lại sau khi ghi để chặn hai yêu cầu cùng lúc). Chưa có thông báo cho SV khi đơn đổi trạng thái (SV thấy ở tab "Đã ứng tuyển").
- **Danh tính lấy ở server**, không bao giờ nhận `studentId`/`accountId` từ client.

## 4. Công nghệ và cấu trúc

- Frontend: HTML tĩnh + Tailwind Play CDN + JS thuần, không build.
- Backend: Node ≥ 20.6, Express 5, `@supabase/supabase-js` 2, ESM.
- CSDL: Supabase (PostgreSQL 17), project `uit-connect`, ref `rhqoitsmiuijefglhdoy`.
  - **Bản chính thức: `database/schema.postgres.sql` + `database/migrations/`.**
  - `database/schema.sql` là bản SQL Server cũ, chỉ tham khảo, không cập nhật.
  - `archive/` chỉ tham khảo, không sửa.
- Deploy: GitHub Actions đưa `frontend/` lên GitHub Pages khi push `main` (không chạy backend).

```
IE104_UIT_Connect/         (chủ sở hữu từng thư mục: TBD)
├── frontend/   index.html (trang tổng quan công khai), pages/{auth,sv,gv,dn,khach}/, assets/{css,js,img}/
├── backend/    src/{server,config,db}.js, src/{shared,auth,public}/, src/{sv,dn}/<NN-màn>/, scripts/, tests/
├── database/   schema.postgres.sql, migrations/, seed*.sql, reset.sql, test_supabase.sql
├── docs/       DESIGN.md (design system), datab.pdf (yêu cầu dữ liệu), BUGS.md, TEST_*.md, ai/ (thiết kế AI)
├── design/     export Google Stitch + ảnh chụp màn (tham khảo)
├── archive/    prototype cũ (không sửa)
├── .claude/agents/  subagent dùng chung (mục 7)
├── .github/workflows/deploy-pages.yml
├── CONTRIBUTING.md
├── HUONGDANGIT.md   hướng dẫn Git từng bước trên VS Code
└── README.md
```

## 5. Kiến trúc backend

- `server.js` phục vụ cả API (`/api/...`) và thư mục `frontend/` trên cùng cổng, nên không vướng CORS.
- Thư mục theo **vai trò → màn hình → chức năng**: `src/<sv|dn|gv|admin>/<số>-<tên-màn>/<chức-năng>.routes.js` + `.service.js` (sơ đồ đầy đủ ở `backend/README.md`). Đăng nhập ở `auth/`, API khách ở `public/`, code dùng chung ở `shared/` (`authMiddleware`, `errors`, `validation`, `resourceOwnership`, `rdFiles`).
- Tách lớp: `*.routes.js` kiểm tra đầu vào → `*.service.js` nghiệp vụ + truy vấn Supabase. Không truy vấn CSDL trong route. Được import service của màn khác, không import route của màn khác.
- Lỗi: ném `AppError(status, code, message)`; trả về luôn có dạng `{ code, message }`.
- Mọi lệnh gọi CSDL có timeout 10 s; riêng đẩy tệp lên kho lưu trữ 180 s (`db.js`).
- Backend dùng **secret key**, nên bỏ qua RLS. RLS bật trên mọi bảng nhưng chưa có policy, nên frontend không gọi Supabase trực tiếp.
- Storage: bucket công khai `avatars` (ảnh đại diện `account-<id>/`, ảnh nhóm `team-<id>/`); bucket riêng tư `evidence` (minh chứng), `papers` (PDF đề tài SV-05), `advisor-files` (tệp yêu cầu cố vấn SV-08), `rd-files` (tệp đề bài và proposal R&D), đọc qua liên kết ký tạm 60 s. Backend tự tạo `avatars`, `evidence`, `papers`, `advisor-files` lần đầu; `rd-files` do `npm run seed:dn-files` tạo.
- **Đăng nhập theo vai trò:**
  - Phiên phía máy chủ: cookie HttpOnly `uitc_session` + bảng `login_session` (chỉ lưu SHA-256 của token). Mật khẩu băm scrypt.
  - `auth/auth.service.js`, `auth/auth.routes.js` (`/api/auth/*`), `shared/authMiddleware.js` (`napPhien`, `chiChoVaiTro`). Hợp đồng ở đầu `frontend/assets/js/auth.js`.
  - Route lấy danh tính từ `req.user.accountId`. `/api/student-*`, `/api/lab-applications`, `/api/lab-topics`, `/api/student-search`, `/api/advisors`, `/api/advisor-requests`, `/api/profile-visibility` chỉ cho `Student`; `/api/business-*` chỉ cho `Business`.
  - `AUTH_MODE=test` (mặc định): gọi API không kèm phiên thì dùng `TEST_STUDENT_ID` / `TEST_BUSINESS_ID` (script test cũ vẫn chạy). `AUTH_MODE=session`: bắt buộc đăng nhập (401).
  - Quên mật khẩu: mã 6 số trong `verification_code` (`Password_Reset`), sau đó `Reset_Token`. Chưa có dịch vụ email nên mã **in ra log máy chủ**, trừ khi `NODE_ENV=production` (khi đó quên mật khẩu chưa dùng được). Dịch vụ email: `TBD`.
  - Nhập sai mật khẩu thì phải chờ **30 giây** mới được nhập lại (nhập lại sớm bị 429 `TOO_MANY_ATTEMPTS`, kể cả mật khẩu đúng; `DANG_NHAP_CHO_MS` chỉ để test rút ngắn) và "gửi lại sau 60 giây" nằm trong bộ nhớ máy chủ (khởi động lại thì xóa).
  - Hai cổng đăng nhập:
    - auth/02 "UIT SSO": chỉ email UIT.
      - SV: đúng 8 chữ số MSSV + `@gm.uit.edu.vn` (vd `24521228@gm.uit.edu.vn`).
      - GV: `@uit.edu.vn`, phần trước `@` bắt đầu bằng chữ cái, không toàn số.
      - Admin: dùng cổng này.
      - Sai định dạng: 400 `INVALID_EMAIL`.
    - Email SV thử đã đổi sang dạng MSSV: 9101 → `23529101@gm.uit.edu.vn`, 9102 → `23529102@…`, 9601–9639 → `<student_code>@gm.uit.edu.vn`. `seed_auth.sql` tự sửa CSDL đã nạp bản cũ.
    - auth/01 "Email và mật khẩu": Doanh nghiệp, email không thuộc UIT.
    - Email sai cổng thì báo chuyển cổng; máy chủ trả 403 `WRONG_PORTAL`.
  - Admin là tài khoản riêng `admin.uitconnect@uit.edu.vn` (role `Admin`, đăng nhập qua UIT SSO). Đã seed trong `seed_auth.sql` (ID 9001).
- API hiện có:
  - `POST /api/lab-applications`
  - `GET /api/student-search?q=&faculty=&field=&limit=`, `GET .../options` (SV-01 tìm gộp tài nguyên `Published`, đề tài Lab, giảng viên, bài toán R&D công khai; `q` 2–100 ký tự, `limit` 1–10 mỗi nhóm; `sv/01-trang-chu/`)
  - `GET /api/student-resources?q=&type=&faculty=&field=&keywords=&trlMin=&trlMax=&sort=&page=` (SV-02 kho tài nguyên: tìm, lọc loại / khoa / lĩnh vực / công nghệ / TRL, sắp xếp, phân trang; chỉ `Published`, không trả đường dẫn tệp; lọc công nghệ theo cột `keywords`, nhiều từ = VÀ; `sv/02-kho-tai-nguyen/`)
  - `GET /api/student-resources/:id` (SV-03 chi tiết tài liệu `Published`, kèm `saved`, `hasFile`; không trả đường dẫn tệp)
  - `GET /api/student-saved-resources?q=&type=&field=&readLater=1&sort=&page=`, `PUT|PATCH .../:id`, `DELETE /api/student-saved-resources { resourceIds }` (SV-12 xem / lọc, lưu, "Đọc sau", bỏ lưu một hoặc nhiều; `sv/12-kho-da-luu/`, lọc dùng chung `filterResources` của SV-02)
  - `GET /api/student-resources/:id/file` (SV-03 tải PDF gốc: trả `{ url }` ký 60 giây tới bucket `papers`; chỉ `Published`, 404 `RESOURCE_NOT_FOUND` / `FILE_NOT_FOUND`; `sv/02-kho-tai-nguyen/`)
  - `GET /api/team-recruitments?q=&limit=`, `GET .../mine`, `POST .../:recruitId/applications` (SV-07 tin tuyển quân của nhóm, đơn của tôi, nộp đơn; `sv/07-cho-ghep-nhom/tin-tuyen-nhom.*`)
  - `GET /api/lab-topics?q=&faculty=&field=&page=` (SV-07 tìm kiếm, lọc, phân trang đề tài Lab; `sv/07-cho-ghep-nhom/de-tai-lab.service.js`)
  - `GET /api/advisors`, `GET .../:lecturerId` (SV-08 danh bạ GV); `GET|POST /api/advisor-requests`, `POST .../:id/withdraw`, `PUT|DELETE|GET .../:id/files[/:fileId]` (yêu cầu cố vấn; `sv/08-co-van/`)
  - `GET|POST /api/student-skills`, `DELETE /api/student-skills/:skillId`
  - `GET|POST /api/student-avatar`
  - `GET|PUT /api/profile-visibility`, `GET|PUT /api/profile-visibility/mode`
  - `GET|PUT /api/student-profile/links`
  - `GET /api/student-cv`, `GET /api/student-cv/pdf` (cần `playwright-core` và Edge/Chrome trên máy chủ)
  - `GET|POST /api/student-showcase`, `GET .../available`, `PUT .../order`, `PATCH|DELETE /api/student-showcase/:resourceId`
  - `GET|POST /api/student-projects`, `GET .../options`, `PATCH|DELETE /api/student-projects/:id`, `GET|PUT .../:id/file`
  - `GET /api/student-teams`, `GET .../:teamId`, `GET .../:teamId/applications`, `POST .../:teamId/applications/:applyId/accept|reject` (SV-06)
  - `GET /api/student-teams/profile-options`, `GET|PATCH /api/student-teams/:teamId/profile` (SV-06 hồ sơ nhóm)
  - `GET /api/student-teams/pending-count`, `PUT|DELETE /api/student-teams/:teamId/avatar` (SV-06 đếm đơn chờ, ảnh nhóm)
  - `GET /api/student-teams/:teamId/invite-lookup`, `GET|POST .../:teamId/invitations`, `POST .../invitations/:invitationId/cancel`; `GET /api/student-invitations`, `POST .../:invitationId/accept|decline` (lời mời)
  - `GET .../:teamId/members`, `PATCH .../members/:studentCode`, `POST .../members/:studentCode/remove`, `POST .../:teamId/transfer-leader|leave` (thành viên)
  - `GET|POST .../:teamId/recruitments`, `PATCH|DELETE .../recruitments/:recruitId`, `POST .../recruitments/:recruitId/close` (tin tuyển)
  - `GET .../:teamId/portfolio`, `POST .../:teamId/achievements`, `PATCH|DELETE .../achievements/:achievementId` (thành tích nhóm)
  - `GET|POST /api/student-achievements`, `PATCH|DELETE /api/student-achievements/:id`, `GET|PUT .../:id/evidence`, `POST .../:id/verification-request`
  - DN-08 Hộp thư kết nối (danh tính DN từ phiên đăng nhập; `AUTH_MODE=test` thì dùng `TEST_BUSINESS_ID`):
    - `GET /api/business-inbox`
    - `POST /api/business-inbox/:id/decline|reopen|accept`
    - `GET .../:id/attachments/:attachmentId[?download=1]` (liên kết ký tạm 60 s, bucket riêng tư `rd-files`)
    - `accept` chuyển proposal sang `In_Discussion` ("Đã chấp nhận"), không tạo phòng, không có API hẹn trao đổi (DN tự email SV). Email liên hệ `MSSV@gm.uit.edu.vn` của thành viên chỉ có trong `GET /api/business-inbox` khi proposal đã chấp nhận.
  - DN-01 Bàn làm việc: `GET /api/business-dashboard`.
  - Tệp lớn (bản deploy Vercel chặn thân yêu cầu > 4,5 MB): `POST /api/uploads` cấp liên kết ký để trình duyệt đẩy tệp thẳng lên bucket riêng tư `uploads`, rồi API tải tệp cũ nhận header `X-Upload-Key` thay cho thân (`shared/taiTepLon.js`, `tepDaTai(giới hạn)` đặt sau `express.raw`). Giao diện gửi tệp qua `TaiTepLon.fetch` (`assets/js/tai-tep-lon.js`, tệp ≤ 4 MB vẫn gửi thẳng). API nhận tệp mới cũng phải làm vậy.
  - DN-04 / DN-15 Bài toán của tôi: `GET /api/business-problems` (mọi bài của DN đang đăng nhập, kèm số proposal), `GET .../:code` (404 nếu là bài của DN khác); `dn/05-dang-bai-toan/danh-sach.service.js`, frontend `DnApi.napBaiToan()`. Có máy chủ thì DN-04/15 chỉ hiện bài trong CSDL của chính DN (tài khoản mới thì trống); `PUT .../:code` (sửa bài đang mở hoặc bị từ chối → `Pending_Approval`, giữ `approved_at` nên là bài "Đã sửa"; 409 `INVALID_STATE` với bài khác), `DELETE .../:code { reason }` (xóa mềm `deleted_at`, bài đã duyệt cần lý do ≥ 10 ký tự, 400 `REASON_REQUIRED`; bài đang thực hiện / đã ký 409 `IN_PROGRESS`; proposal đang xử lý chuyển `Declined`); hàm CSDL `sua_bai_toan_rd`, `xoa_bai_toan_rd` (migration 024). `npm run test:dn-ds-bai-toan`, `test:dn-sua-xoa`. Chưa có lưu nháp và sửa tệp đính kèm trên máy chủ.
  - DN-05 Đăng bài toán: `POST /api/business-problems` (`dn/05-dang-bai-toan/`, hàm CSDL `tao_bai_toan_rd`), `GET /api/business-problems/options`; DN-05 gọi qua `dn-dang-bai-toan-api.js`.
  - DN-10 Học bổng & tài trợ: `GET|POST /api/business-scholarships`, `GET .../options`, `PUT|DELETE .../:id`, `POST .../:id/close|reopen`, `GET .../:id/applications`, `POST .../applications/:applicationId/decision` (`dn/10-hoc-bong-tai-tro/`).
  - SV-10 Học bổng & tài trợ: `GET /api/student-scholarships`, `GET .../:code`, `GET .../applications`, `POST .../:code/applications`, `POST .../applications/:id/withdraw` (`sv/10-hoc-bong-tai-tro/`).
  - Công khai, không cần đăng nhập (`public/public.routes.js`, `public/public.service.js`): `GET /api/public/overview`, `GET /api/public/problems/:code`, `GET /api/public/scholarships`.
    Chỉ bài Open/In_Progress; không trả tệp đính kèm, dữ liệu sinh viên, dữ liệu riêng của người xem. Dùng chung `tomTatCongKhai` / `chiTietCongKhai` với API SV.
  - SV-09 / SV-13 Bài toán R&D phía SV (`sv/09-13-bai-toan-rd/bai-toan-rd.service.js`):
    - `GET /api/student-rd-problems`, `GET .../:code`, `PUT|DELETE .../:code/saved`
    - `POST .../proposal-files` (tải PDF, bước 1) → `POST .../:code/proposals` (nộp, bước 2), `POST .../:code/proposals/:id/withdraw`
    - Proposal kèm **1–6 PDF** (`files: [{ uploadId, docType: 'Proposal kỹ thuật'|'CV' }]`): mỗi tệp ≤ 5 MB, tổng ≤ 20 MB (413 `FILES_TOO_LARGE`); nhóm nộp 1 PDF gộp CV các thành viên hoặc mỗi người một CV; vẫn nhận `uploadId` đơn (cũ). Bỏ "mức phù hợp" (migration 027).
    - `GET .../:code/attachments/:id`, `GET .../:code/proposals/:id/attachments/:aid`
    - SV chỉ thấy bài `Open`/`In_Progress`. Proposal ghi vào `connection_request` nên hiện ngay ở `/api/business-inbox`; proposal đã rút (`Cancelled`) bị ẩn khỏi hộp thư DN.
    - Frontend gọi qua `sv-bai-toan-rd-data.js`; không có máy chủ thì dùng dữ liệu mẫu và báo "chưa lưu".
  - Frontend gọi các API DN qua `assets/js/dn-api.js`. Mở bằng `file://` hoặc máy chủ lỗi thì dùng dữ liệu mẫu và báo "chưa lưu".
    DN-04/14/15 chưa có API; DN-05 mới có API đăng bài (chưa có lưu nháp, sửa, xóa, tệp đính kèm).
- Thêm API mới: tạo file trong thư mục màn hình, gắn route ở `server.js` kèm `chiSv` / `chiDn` / `chiChoVaiTro(...)`, cập nhật `backend/README.md` (các bước ở `CONTRIBUTING.md` mục 6).
- Xuất PDF CV trên Vercel (biến `VERCEL` có sẵn) dùng `@sparticuz/chromium-min`, tải Chromium về `/tmp` ở lần đầu; đổi phiên bản gói thì đổi cả `SERVERLESS_CHROMIUM`.
- `sv/04-ho-so-nang-luc-cv/cv-pdf.service.js` đọc `frontend/assets/` bằng đường dẫn tương đối: đổi độ sâu thư mục thì phải sửa và thử xuất PDF (chưa bộ test nào phủ phần này).
- Đổi lược đồ: viết file mới trong `database/migrations/NNN_*.sql` (số tiếp theo: `028`), chạy trên Supabase, rồi cập nhật `schema.postgres.sql`.
- Bài học kỹ thuật (đã gặp lỗi thật):
  - Supabase trả **tối đa 1000 dòng mỗi truy vấn**, cắt bớt không báo lỗi. Không tải cả bảng về để tự đếm; để CSDL đếm (view, hàm SQL), ví dụ `v_giang_vien_so_lieu` (migration 015).
  - "Kiểm tra rồi mới ghi" dễ chạy đua khi hai yêu cầu đến cùng lúc: viết thành hàm CSDL khóa dòng (`FOR UPDATE`) như migration 009–014, hoặc kiểm tra lại sau khi ghi rồi hoàn tác (ví dụ tệp đính kèm SV-08).
  - View mới: `WITH (security_invoker = true)` và `REVOKE ALL … FROM PUBLIC, anon, authenticated`, chỉ cấp cho `service_role`.
  - JS đếm độ dài chuỗi theo đơn vị UTF-16, Postgres `length` đếm theo ký tự: chuỗi có emoji có thể qua route nhưng vi phạm CHECK. Giới hạn độ dài ở route và CHECK phải đếm cùng một kiểu.
  - Bảng nối hai bảng đã có khóa ngoại trực tiếp (như `team_field`) dùng **khóa chính riêng**: khóa chính ghép hai khóa ngoại làm PostgREST thấy hai đường quan hệ và truy vấn cũ lỗi `PGRST201`.

## 6. Giao diện

- Không có template: mỗi trang trong `pages/{sv,gv,dn}/` là HTML đầy đủ, tự chứa header, sidebar, footer và `tailwind.config`.
  - Sửa khung chung thì sửa **mọi trang cùng vai trò**.
  - Mục sidebar đang chọn được viết cứng ở từng trang.
- Design system "Academic Nexus" ở `docs/DESIGN.md`, màu chính `#1F4E78`.
  - Trước khi dùng token màu tùy biến, kiểm tra nó có trong config **của trang đó**.
- Asset dùng chung:
  - `dem-don-nhom.js`: nạp ở **mọi** trang `pages/sv/` ngay sau `app-shell.js` (số đơn chờ + lời mời trên chuông; cung cấp `UitLive.poll`).
  - `app-shell.js/.css`: sidebar, modal đăng xuất, `data-href`, chuông trên header (`UitChuong.dat([{ so, chu, href }])`: tổng việc cần xử lý + bảng từng loại kèm link). Không thêm huy hiệu số vào menu trái; không cộng "thông báo chưa đọc" vào chuông (chưa có chỗ đánh dấu đã đọc).
  - `ux-effects.js/.css`: hiệu ứng ripple; tắt bằng `data-no-ripple`.
  - `router.js`: chỉ dùng cho `pages/auth/`.
  - `auth.js` + `auth-guard.js`: nạp trong `<head>` của **mọi** trang SV/GV/DN (trang mới phải thêm).
    - Chặn người chưa đăng nhập hoặc sai vai trò; nút trong hộp thoại đăng xuất gọi `dangXuat()`, đăng xuất xong về `index.html`.
    - Không có máy chủ đăng nhập: chế độ xem thử, vai trò suy ra từ đuôi email, hiện dải báo "Chế độ xem thử".
  - `dang-nhap.js`: màn auth/01 và auth/02 (`<form data-cong="business|uit">`). Đăng nhập xong vào trang theo vai trò máy chủ trả về, không theo `?role=`.
  - `quen-mat-khau.js`: quên mật khẩu UIT (auth/07 → 08) và DN (auth/14 → 15).
  - Trang công khai cho khách (không gắn `auth-guard.js`), dùng `cong-khai.js`:
    - `index.html` (`tong-quan.js`): giới thiệu, số liệu, tiêu điểm, bài toán R&D công khai (lọc khi bấm "Lọc"), cách hoạt động, đối tác, tin tức.
    - `pages/khach/01_chi-tiet-bai-toan-rd.html` (`khach-chi-tiet-bai-toan-rd.js`): xem đề bài; ẩn tệp đính kèm và nút nộp; "Đăng nhập để ứng tuyển" → UIT SSO rồi vào thẳng SV-13.
    - `pages/khach/02_tro-giup-ho-tro.html` (`tro-giup.js`): Trợ giúp & Hỗ trợ dùng chung mọi vai trò, nội dung tĩnh, giao diện theo sv-11. Menu trái SV/GV/DN và link footer (FAQ, TRL, SHTT, Quy trình công bố) trỏ vào đây. Email hỗ trợ chốt là `support@uit.edu.vn` (16/12/2026); đã bỏ "Hướng dẫn sử dụng API" khỏi footer.
    - Đã đăng nhập: thanh trên cùng có "Vào trang của tôi". Không hiện thông tin cá nhân (tên, MSSV, điểm SV, proposal, email liên hệ).
    - Gọi `/api/public/overview`, `/api/public/problems/:code` (hợp đồng ở đầu `cong-khai.js`); không có máy chủ thì dùng dữ liệu mẫu và báo "dữ liệu minh họa".
    - Mã 6 chữ số; nút "Gửi lại email (60s)" đếm ngược, hết giờ mới gửi lại được.
- JS gọi API đặt ở file riêng `assets/js/<chức-năng>.js` (ví dụ `lab-application.js`, `student-avatar.js`), không nhét vào HTML.
- Khi không có máy chủ (`file://`, GitHub Pages), trang phải hiển thị được và báo rõ "chưa lưu".
- Luôn dùng **đường dẫn tương đối**. Tên file chữ thường, không dấu, nối bằng `-`, đánh số theo màn (`05_dang-bai-toan-moi.html`).
- Ảnh dùng file trong `assets/img/`, không dùng URL Stitch (`_map.json`).

## 7. Quy ước làm việc

- Nhánh:
  - `main` không push trực tiếp; `main` ← `develop` ← `feature/<tên>-<việc>` hoặc `fix/<tên>-<lỗi>`.
  - `feature/...`, `fix/...` tạo từ `develop`, gộp bằng PR (**Squash and merge**). `develop` → `main`: **Create a merge commit**.
  - Sửa lỗi cho bản chính thức: xem `CONTRIBUTING.md` mục 5.
- GitHub: `main` đã bật bảo vệ, PR vào `main` cần **1 người khác Approve** (người tạo PR không tự duyệt được); `develop` chưa bật bảo vệ. Bản nộp cuối kỳ là tag `v1.0` (commit `0fa7c4d`, merge PR #6).
- PR nối tiếp nhau (nhánh B tạo từ nhánh A) phải gộp theo thứ tự. Sau khi squash, xóa nhánh trên máy bằng `git branch -D`.
- Chưa có kiểm tra tự động trên PR.
- Subagent dùng chung ở `.claude/agents/` (cần mở phiên Claude Code mới mới nạp):
  - `logic-reviewer`: rà logic nghiệp vụ một màn / chức năng, chỉ đọc.
  - `test-writer`: sinh ca test dương / âm và viết `backend/scripts/test-*.js` hoặc test Playwright.
  - `spec-consistency`: dò mâu thuẫn giới hạn, nhãn trạng thái, phạm vi giữa các trang, chỉ đọc.
  - `test-runner`: chạy các `npm run test:*` (mỗi bộ khởi động lại máy chủ ở cổng 3121, đúng `AUTH_MODE`), báo số ca đạt / trượt. Không chạy `test:auth` trừ khi được yêu cầu.
  - `sql-reviewer`: rà migration / seed trước khi chạy trên CSDL chung (khóa dòng, quyền, dải ID, chạy lại được); với CSDL chỉ chạy `SELECT`.
- Commit `type(scope): mô tả` (`feat`, `fix`, `docs`, `refactor`, `test`, `chore`). PR cần ít nhất 1 người review.
- Không commit `.env`, khóa Supabase, `node_modules/`.
- Mỗi chức năng phải có test case dương và âm (400 / 401 / 403 / 409).
  - 401/403: kiểm thử bằng phiên đăng nhập thật (`npm run test:auth`); ca 401 của API cần `AUTH_MODE=session`.
- Dữ liệu thử dùng ID dải 9xxx; không đụng dữ liệu ngoài dải khi test. Test xong phải dọn dữ liệu đã tạo.
- Đặt lại dữ liệu thử của chức năng ứng tuyển bằng `database/reset.sql` trước khi test hoặc demo.

## 8. Lệnh thường dùng

```powershell
cd backend
copy .env.example .env   # lần đầu: điền SUPABASE_URL, SUPABASE_SECRET_KEY, TEST_STUDENT_ID=9101
npm install
npm start                # http://localhost:3000  (npm run dev: tự chạy lại khi sửa code)
```

- Mở trang có gọi API qua `http://localhost:3000/pages/...`, không mở bằng `file://` hay Live Preview.
- CSDL: chạy trong Supabase → SQL Editor:
  - `seed.sql` (lần đầu)
  - `reset.sql` (trước mỗi ca test)
  - `seed_student_skills.sql` (kỹ năng mẫu SV 9101)
  - `seed_showcase.sql` (tài nguyên 9301–9306 cho công trình trưng bày; mặc định gắn SV **9111**, sửa `v_student` thành `TEST_STUDENT_ID` của mình)
  - `test_supabase.sql` (bảng PASS/FAIL tầng CSDL)
  - Đăng bài toán (DN-05): `migrations/016_dn_dang_bai_toan.sql` (một lần, sau 004, 006).
  - Luồng DN: `migrations/004_dn_hop_thu_ket_noi.sql` → `005_dn_khong_gian_dam_phan.sql` (một lần; sau đó chạy `026_dn_bo_dam_phan_hen_trao_doi.sql` để bỏ phòng đàm phán và hẹn trao đổi, rồi `027_bo_muc_phu_hop.sql` để bỏ cột `fit_score`) → `seed_dn.sql` (lần đầu và mỗi khi cần đặt lại dữ liệu thử DN) → `cd backend && npm run seed:dn-files` (tải PDF minh họa cho tệp đính kèm).
  - Bài toán R&D phía SV: `migrations/006_sv_bai_toan_rd.sql` (một lần) → `seed_sv_rd.sql` (sau `seed_dn.sql`; chạy lại `seed_dn.sql` thì chạy lại file này) → `npm run seed:dn-files`.
  - Đơn xin gia nhập nhóm: `migrations/009_sv_don_gia_nhap_nhom.sql` (một lần) → `seed_team_applications.sql` (sau `seed_dn.sql`, `seed_showcase.sql`).
  - Lời mời vào nhóm: `migrations/012_sv_loi_moi_vao_nhom.sql` (một lần, sau 009).
  - Thành viên, tin tuyển, thành tích nhóm: `migrations/013_sv_thanh_vien_tin_tuyen_thanh_tich.sql` (một lần, sau 009, 010).
  - Hồ sơ nhóm: `migrations/010_sv_ho_so_nhom.sql`, `011_sv_anh_nhom.sql` (một lần) → `seed_team_profile.sql` (sau `seed_showcase.sql`).
  - Nộp đơn vào tin tuyển quân (SV-07): `migrations/025_sv_nop_don_tin_tuyen.sql` (một lần, sau 009, 012, 013; thay hàm `chap_nhan_don_gia_nhap`, thêm `nop_don_tin_tuyen`, dọn đơn chờ đã treo).
  - Chợ ghép nhóm (SV-07): `seed_lab_topics.sql` (đề tài Lab mẫu 9011–9022, sau `seed.sql`, `seed_dn.sql`).
  - Danh bạ cố vấn (SV-08): `migrations/014_sv_yeu_cau_co_van.sql` (một lần) → `seed_advisors.sql` (sau `seed_auth.sql`; GV mẫu 9704–9709 không có mật khẩu, `'!'`) → `migrations/015_sv_so_lieu_giang_vien.sql` (view số liệu GV, backend SV-08 cần).
  - Học bổng & tài trợ (SV-10): `migrations/020_sv_hoc_bong_ung_tuyen.sql` (một lần) → `seed_scholarship.sql` (sau `seed_dn.sql`; ID 9051–9061, chạy lại để làm mới hạn nộp) → `npm run test:hoc-bong`, `npm run test:hoc-bong-dn`.
  - Admin duyệt: `migrations/021_admin_duyet.sql` → `022_admin_duyet_hoc_bong.sql` → `023_thong_bao_ton_trong_cai_dat.sql` (một lần) → `npm run test:admin`, `test:tai-khoan`.
  - Bỏ SSO: `migrations/019_bo_sso_bat_buoc_mat_khau.sql` (một lần, sau 007): xóa `external_login`, `password_hash` NOT NULL.
  - Đăng nhập: `migrations/007_dang_nhap.sql` (một lần) → `seed_auth.sql` (sau `seed_sv_rd.sql`; chạy lại seed khác thì chạy lại file này).
    Mật khẩu chung các tài khoản thử: `MatKhau@123`. Admin 9001 `admin.uitconnect@uit.edu.vn`; GV `test.gv@uit.edu.vn` (UIT SSO); SV 9103 chưa xác thực email, 9104 bị khóa.
    SV 9101 không có đề tài nào (`seed_showcase.sql` gắn cho 9111); thử SV-05 bằng SV 9102.
    ID: DN/Lab khác 9511–9525; bài toán 9301–9315 (RD-2026-101..115); nhóm thử 9821 (SV 9101 trưởng nhóm), 9822 (9101 là thành viên), 9823 (5 người); tệp đề bài 9931–9950.
    `seed_dn.sql` được sinh từ dữ liệu mẫu của giao diện (`dn-bai-toan-data.js`). ID dùng:
    - DN 9501; SV 9601–9639; GV 9701–9703; nhóm 9801–9813
    - Bài toán 9084/9079/9071/9091/9904; proposal 9901–9915
    - Tệp 9961–9981
- Bộ test tự động (Bài thực hành 5, `backend/tests/{unit,integration,e2e}/`, `node:test` + `playwright-core`): chạy trên **CSDL test riêng** (project Supabase `uit-connect-test`), không đụng CSDL dùng chung.
  - Cần `backend/.env.test` (mẫu `.env.test.example`, có `DATABASE_URL`; không commit). `npm run test:db-setup`: xóa và dựng lại CSDL test từ `schema.postgres.sql` + migration + seed (tự chặn nếu trỏ CSDL chung). `npm test`: 50 ca (gồm unit), cần Chrome cho E2E; `npm run test:unit`: không cần mạng.
  - Kết quả tham chiếu (09/12/2026, đã sửa BUG-01, có migration 019): **50/50 đạt**. Tài liệu: `docs/TEST_PLAN.md`, `TEST_CASES.md`, `test-results.txt`, `BUGS.md`. Thêm migration / seed mới thì thêm vào danh sách trong `backend/scripts/setup-test-db.js`.
- Script test cũ (`backend/scripts/test-*.js`) chạy trên **CSDL dùng chung**. Riêng bài toán R&D phía SV: `cd backend && npm run test:sv-rd`; đăng nhập: `npm run test:auth`; đơn xin vào nhóm: `npm run test:team-join`; hồ sơ nhóm: `npm run test:team-profile`; lời mời: `npm run test:team-invite`; thành viên / tin tuyển / thành tích: `npm run test:team-manage`; tìm kiếm đề tài Lab: `npm run test:lab-topics`; tin tuyển quân ở chợ ghép nhóm: `npm run test:team-recruitments`; tìm gộp trang chủ: `npm run test:student-search`; kho đã lưu: `npm run test:student-saved`; danh bạ / yêu cầu cố vấn: `npm run test:advisors`; API công khai: `npm run test:public`; học bổng: `npm run test:hoc-bong`, `npm run test:hoc-bong-dn` (máy chủ đang chạy, khởi động lại trước mỗi lần; tự dọn dữ liệu).
  - Kết quả tham chiếu (30/11/2026, commit `5e33dc7`): 9 script, **508/508 ca đạt**. `test:public`, `test:sv-rd` chạy ở `AUTH_MODE=test`; các script còn lại chạy ở `session` để có ca 401. Mỗi script cần máy chủ vừa khởi động lại.
  - Hộp thư kết nối DN-08: `npm run test:dn-hop-thu` (`AUTH_MODE=session`, proposal tạm 9990–9991), 27/27 đạt ngày 16/12/2026.
  - Đăng bài toán DN-05: `npm run test:dn-bai-toan` (`AUTH_MODE=session`), 14/14 đạt ngày 08/12/2026. Bộ `tests/integration/dn-dang-bai-toan.test.js` đạt trên CSDL test (09/12/2026).
  - `test:sv-rd` cần `TEST_STUDENT_ID=9101` (giá trị khác làm trượt 9 ca). `test:auth` tạm đổi mật khẩu SV 9102 rồi khôi phục: báo nhóm trước khi chạy.
  - Dải ID đã dùng (script mới chọn dải khác): `test:student-resources` 9340–9344, `test:student-saved` 9345–9348, `seed_team_applications` 9401–9417, test SV-05 9430–9439, `test:advisors` 9441–9452, `test:team-manage` 9460–9463, `test:team-invite` 9470–9472, `test:team-profile` 9480–9481, `test:team-join` 9490–9501.
  - `backend/scripts/test-student-projects-api.js` (SV-05) do subagent viết, **chưa chạy lần nào**: chạy thử, sửa kỳ vọng sai rồi mới thêm vào `package.json`.

## 9. Việc đang mở / lưu ý

- `main` = tag `v1.0` (đã có backend); việc mới ghép trên `develop`.
- `schema.sql` (SQL Server) đã lệch `schema.postgres.sql` (ví dụ thiếu các cột của migration 001).
- CSDL chung đã có các cột / bảng chính của migration 001, 003 – 016 (theo ghi chép của nhóm) và đã chạy **`025`, `026`, `027`** (kiểm tra 16/12/2026). **Chưa chạy `019`** (bỏ SSO): báo nhóm rồi chạy một lần. Migration xóa bảng / cột chỉ chạy **sau khi** code bỏ dùng chúng đã lên `develop`: 026, 027 chạy trước nên SV-09 và DN-08 bản deploy từng lỗi 500.
- Đã có đăng nhập + phân quyền theo vai trò ở backend (mục 5); chưa có policy RLS, chưa có dịch vụ gửi email.
- Đăng ký tài khoản (SV, GV, DN) đã nối API `/api/auth/register*` (`auth/dang-ky.*`, `assets/js/dang-ky.js`, `npm run test:dang-ky`):
  - SV / GV: auth/04 (GV dùng lại với `?role=gv`: mã giảng viên, chọn khoa, không chọn ngành) → 05 (mã email) → 06. DN: 09 → 10 → 11 → 12 → 13; tài khoản DN chỉ được tạo ở bước 11, `verified_status` mặc định `Pending`.
  - Giấy phép kinh doanh **không** tải lúc đăng ký: DN tải ở dn/03 sau khi đăng nhập.
  - Email chưa xác thực mà đăng ký lại thì xóa tài khoản cũ tạo lại; email đã xác thực thì 409 `EMAIL_TAKEN`; trùng MSSV / mã GV / mã số thuế thì 409 `CODE_TAKEN` (không để lại tài khoản dở dang). Nhập sai mã 5 lần thì khóa (429), gửi lại sau 60 giây.
  - Bản nháp DN (kể cả mật khẩu) nằm trong `sessionStorage` của tab giữa bước 09–11, xóa khi tài khoản đã tạo. Chưa giới hạn số lần đăng ký theo IP.
  - Không có máy chủ thì màn đăng ký báo lỗi, không giả lập. "UIT SSO" thực chất là đăng nhập email + mật khẩu giới hạn email UIT (SSO thật nằm ngoài phạm vi).
- Cài đặt tài khoản (SV-11, DN-12): `/api/account/*` (`auth/tai-khoan.*`, `assets/js/tai-khoan.js`): đổi mật khẩu (phải đúng mật khẩu hiện tại, đăng xuất thiết bị khác; cả 3 ô bắt gõ tay: giá trị tự điền, dán, kéo thả bị xóa ở giao diện, chốt 16/12/2026), công tắc 4 loại thông báo (DN không có Nhóm); thông báo của Admin tôn trọng công tắc (`gui_thong_bao`, migration 023). Chưa có màn đọc thông báo: chuông trên header chỉ hiện việc cần xử lý, không hiện thông báo.
- Admin: có 5 màn (thêm duyệt học bổng) (tổng quan, duyệt bài toán, duyệt DN, nhật ký) và API `/api/admin/*` (chỉ vai trò Admin); **cần chạy migration 021 trên CSDL chung**. DN-02/03 đã nối `/api/business-profile`: DN tự sửa thông tin, đã Verified thì khóa tên; tải giấy phép thì về `Pending`; chỉ Admin đổi `verified_status`.
- SV-06: cả 5 tab đã nối API (`nhom-thong-tin.js`, `nhom-thanh-vien.js`, `nhom-don-gia-nhap.js`, `nhom-tin-tuyen.js`, `nhom-portfolio.js`), lời mời ở `nhom-loi-moi.js`. Đã bỏ nút "Xem Portfolio công khai" (nhóm chốt không làm trang công khai) và nút "Nhắn tin" / "Xem Portfolio cá nhân" trên thẻ đơn (chat ngoài phạm vi). Tin tuyển hiện ở Chợ ghép nhóm (SV-07, mục dưới). Chưa có API cho SV rút đơn và đọc thông báo.
- SV-07: thanh tìm kiếm, lọc khoa / lĩnh vực, phân trang đã nối `GET /api/lab-topics` (`cho-ghep-nhom.js`; bộ lọc ghi lên địa chỉ trang). Không có máy chủ thì lọc trên 6 thẻ mẫu. Mục "Nhóm đang tuyển thành viên" (`tin-tuyen-cho-ghep.js`, dùng chung ô tìm) hiện tin tuyển của nhóm qua `GET /api/team-recruitments` và có form nộp đơn (thư ngỏ + chia sẻ GPA); không có máy chủ thì ẩn mục này. Mục "Đơn tin tuyển của tôi" liệt kê đơn ở mọi tin. Thẻ "Nhóm đang tuyển" lấy tổng số tin thật khi có máy chủ; nút "Đăng tin tuyển quân" chuyển sang SV-06 (chỉ Leader đăng được). Các thẻ thống kê còn lại, "Đề tài đã lưu", "Chi tiết Lab" chưa có chức năng. Chưa lọc tin tuyển theo khoa / lĩnh vực, chưa phân trang (tối đa 12 tin, chỉnh bằng `limit`).
- SV-08: danh bạ (tìm, lọc khoa / lĩnh vực / đang nhận, sắp xếp, phân trang), popup hồ sơ GV, gửi / rút yêu cầu cố vấn kèm tệp PDF đã nối API (`co-van.js`). Không có máy chủ thì lọc thẻ mẫu và báo "chưa gửi". **Chưa có GV-05** (GV trả lời) nên yêu cầu dừng ở "Chờ phản hồi".
- SV-02: ô tìm, chip "Xu hướng", bộ lọc (loại, khoa, lĩnh vực, công nghệ, TRL), sắp xếp, lưới / danh sách, phân trang đã nối `GET /api/student-resources` (`kho-tai-nguyen.js`; bộ lọc ghi lên địa chỉ trang). Không có máy chủ thì báo "chưa kết nối", không có dữ liệu mẫu. Đã bỏ hai nút "Tải lên hàng loạt" và "Thêm bài báo" (SV không nộp thẳng vào kho; bài công khai qua thẩm định của GV, xem SV-05). Lọc công nghệ dựa vào cột `keywords` (nhóm đã chọn); `schema.postgres.sql` có bảng `resource_skill` (thẻ công nghệ) nhưng chưa dùng, chưa rõ CSDL chung có dữ liệu không. `npm run test:student-resources` đạt 31/31 trên CSDL chung (15/12/2026).
- SV-03: mở với `?id=` thì hiện đúng tên, tác giả, tóm tắt, từ khóa của tài liệu, tải PDF gốc, lưu / bỏ lưu vào SV-12 (`chi-tiet-tai-nguyen.js`). Không có `?id=` thì vẫn là trang mẫu. Khung xem PDF chỉ là hình minh họa của bài mẫu nên bị ẩn với tài liệu thật; "Trích dẫn" chưa có chức năng.
- SV-12: đã nối `/api/student-saved-resources` (`kho-da-luu.js`): tìm, lọc loại / lĩnh vực / "Đọc sau", sắp xếp, phân trang, chọn nhiều để tải PDF hoặc bỏ lưu; bộ lọc ghi lên địa chỉ trang. Không có máy chủ thì báo "chưa kết nối", không có dữ liệu mẫu. Chưa có: ghi chú riêng (cột `saved_resource.note`), nút lưu ngay trên thẻ SV-02.
- SV-01: thanh tìm kiếm trang chủ đã nối `GET /api/student-search` (`tim-kiem-trang-chu.js`; hai ô lọc nạp khoa / lĩnh vực thật; lọc Lab chưa có). Bảng kết quả dẫn sang SV-03, SV-07, SV-08, SV-13. Các thẻ còn lại của trang chủ (xu hướng, cơ hội, thống kê) vẫn tĩnh.
- Trang gọi API: SV-01 (chỉ thanh tìm kiếm), SV-02 (tìm kiếm và bộ lọc), SV-03 đến SV-10, SV-12, SV-13 và DN-01 đến DN-05, DN-08, DN-10, DN-15, các màn Admin; trang GV còn dữ liệu tĩnh.
- SV-05: đã có tạo, xem, sửa bản nháp và tải PDF. **Chưa có** chọn GV, gửi thẩm định, lịch sử nộp và API thẩm định cho GV (GV-06, GV-07).
- Nhóm trang Bài toán R&D của DN (dn/04, 05, 08, 14, 15): dn/08 đã có API (mục 5), dn/05 gửi duyệt bài mới qua API (nháp, sửa, tệp đính kèm chưa có); dn/04, 15, 05 (sửa) đã nối API bài toán của DN (`GET|PUT|DELETE /api/business-problems`; chưa có nháp và tệp đính kèm); dn/14 **chưa có API**; chuông ở header các trang DN hiện số proposal chờ phản hồi (`assets/js/dn-menu-so-lieu.js`: `/api/business-dashboard`; ẩn khi bằng 0 hoặc không có máy chủ). Chuông trang GV chưa có số (chưa có API):
  - Dữ liệu mẫu dùng chung ở `assets/js/dn-bai-toan-data.js` (5 bài toán, 15 proposal).
  - Bài DN tạo / sửa và thao tác Chấp nhận / Từ chối proposal chỉ lưu tạm trong `localStorage`; trang báo "chưa lưu lên máy chủ".
  - Chỉ bài toán đã công khai (Đang mở, Đang thực hiện) mới có proposal; tệp đính kèm là PDF minh họa tạo trên trình duyệt.
  - Sửa / xóa bài đăng theo quy tắc ở mục 3. Proposal của bài đã xóa bị ẩn.

- Bài toán R&D phía SV (sv/09, sv/13) đã có API (mục 5). Khi không có máy chủ:
  - Dữ liệu mẫu: bài DN (`dn-bai-toan-data.js`) ở trạng thái Đang mở / Đang thực hiện cộng 15 bài của DN/Lab khác (`sv-bai-toan-rd-data.js`).
  - Lưu bài và proposal lưu tạm trong `localStorage` (`uitc.sv.baiToanDaLuu.v1`, `uitc.sv.proposal.v1`), hiện trong Hộp thư DN-08 cùng trình duyệt.
  - Bài DN gửi duyệt ở DN-05 đã lên CSDL nhưng cần Admin duyệt (chưa có màn Admin) mới hiện cho SV.
  - Chỉ trưởng nhóm nộp proposal thay nhóm (403 `NOT_TEAM_LEADER`).

- `schema.postgres.sql` đã gộp đến 003, cột `external_url` của 008, bảng `login_session` (007) và 009–024 (021–023: cột `reviewed_at` / `verification_submitted_at`, trạng thái học bổng; 024: `deleted_at` / `delete_reason`; các hàm duyệt, sửa, xóa chỉ ghi chú, nằm trong migration); **chưa gộp** bảng / chỉ mục của `004_dn`, `005`, `006`, chỉ mục `ix_login_session_account` (007) và view `v_giang_vien_so_lieu` (015).
- Code gọi `/api/student-skills` đang viết thẳng trong HTML của SV-04, trái quy ước ở mục 6. Cần tách ra `assets/js/`.
- Popup "Xem trước CV" ở SV-04 đã lấy dữ liệu thật (`/api/student-cv`); chưa có API thêm học vấn, kinh nghiệm nên các mục đó còn trống.
- Công trình trưng bày: chưa có chức năng SV nộp tài nguyên và GV thẩm định, nên dữ liệu thử lấy từ `database/seed_showcase.sql`.
- Thành tích: SV gửi xác minh được nhưng **chưa có ai duyệt** (chưa có API/màn hình duyệt; người duyệt đã chốt ở mục 3).
- Lỗi đã biết, chưa sửa (rà ngày 01/12/2026):
  - View `vw_lecturer_pending_task.pending_advisor_requests` chỉ đếm `Pending`, backend coi `Pending` + `Meeting_Scheduled` là đang chờ. Chưa code nào dùng view. Hướng sửa: khi làm trang chủ GV / GV-05, viết migration `CREATE OR REPLACE VIEW` đếm `status IN ('Pending','Meeting_Scheduled')`.
  - `AUTH_MODE` mặc định `test` (`config.js`): thiếu biến thì API SV/DN chạy không cần đăng nhập. Hướng sửa (file dùng chung, báo nhóm trước): mặc định `session`, `.env.example` ghi `AUTH_MODE=session`; từ chối khởi động khi `NODE_ENV=production` mà `AUTH_MODE=test`. `tests/` đã tự đặt `session`; `test:public`, `test:sv-rd` vẫn cần máy chủ chạy `AUTH_MODE=test`.
  - SV-06: lý do từ chối có emoji qua route nhưng vi phạm CHECK (xem "Bài học kỹ thuật" ở mục 5); từ chối bị 409 thì giao diện không tải lại danh sách. Thiếu test `APPLICANT_INACTIVE`.

- Chủ sở hữu thư mục, dải ID riêng từng thành viên: `TBD`.

## Tính năng AI cho luồng Doanh nghiệp (đang làm, nhánh feature/ai-\*)

Thiết kế đầy đủ: `docs/ai/thiet-ke-ai.md`. Đọc trước khi sửa code liên quan, và làm từng bước nhỏ theo mục 4.5 của file đó.

Quyết định đã chốt:

- Chỉ doanh nghiệp `verified_status = Verified` dùng được hai chức năng AI (sinh mô tả, nhập hàng loạt): route trả 403 `BUSINESS_NOT_VERIFIED`. Chỉ hai chức năng này bị chặn; các màn DN khác vẫn theo quyết định 26/11/2026 (không chặn DN chưa duyệt).
- Request gửi AI phải có `ndaConfirmed: true`, thiếu thì 400 `NDA_CONFIRM_REQUIRED`.
- Hạn mức: sinh mô tả 10 lần/giờ và 30 lần/ngày; preview nhập hàng loạt 5 lần/ngày; tối đa 20 dòng và 5 MB mỗi file; xử lý từng file một.
- AI chỉ soạn nháp; doanh nghiệp xem và xác nhận. Giữ nguyên văn bản gốc `requirement` bằng code.
- Mốc nghiệm thu bắt buộc; template Excel có sheet "Mốc".
- Đổi từ Claude sang **Gemini** (08/12/2026): `GEMINI_API_KEY` chỉ ở `backend/.env`, không commit, không gọi AI từ frontend. Model đặt ở `GEMINI_MODEL` (mặc định `gemini-3.1-flash-lite`).
- Migration 016 là API đăng bài, 017 là hạn mức AI; nhập hàng loạt dùng 018. Test dùng `fetch` giả, không gọi Gemini thật trong `npm test`.
- Sinh mô tả (chức năng 1) đã làm: `shared/gemini.js`, `dn/05-dang-bai-toan/ai-mo-ta.service.js`. Đăng hàng loạt (chức năng 2, giai đoạn 1) đã làm: `doc-excel.js`, `nhap-hang-loat.service.js`, `dn-nhap-excel.js`, migration 018. Kỹ năng lạ được thêm vào danh mục (không gửi AI); sai thì sửa trong file rồi tải lại, chưa sửa trực tiếp trên bảng xem trước. `exceljs` bị `npm audit` cảnh báo ở phần đọc dạng luồng (`unzipper`), code không dùng phần đó.
