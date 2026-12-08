# Trạng thái từng màn – UIT Connect

Cập nhật khi nối xong API hoặc thêm màn. Danh sách API: [API.md](API.md). Lỗi và mâu thuẫn: [BUGS.md](BUGS.md).

## Tổng quan

- Frontend prototype đủ 3 vai trò; backend đã có đăng nhập và nối một phần trang SV, DN.
- Trang gọi API: SV-04, SV-05, SV-06, SV-07, SV-08, SV-09, SV-13 và DN-01, DN-08, DN-09, DN-16; trang GV còn dữ liệu tĩnh.
- Chưa có: policy RLS, API đăng ký tài khoản, dịch vụ gửi email, màn hình và API Admin.

## Nhánh (kiểm tra 08/12/2026)

- `main` = tag `v1.0` (commit `0fa7c4d`, merge PR #6), **đã có backend**; là bản nộp cuối kỳ. `develop` đi trước `main` 8 commit.
- Nhánh `thuc-hanh/ung-tuyen-de-tai` (commit `bea23cb`) là bản nộp bài cá nhân: không sửa, không gộp.

## Danh sách UC theo màn

Suy ra từ `datab.pdf` + màn hình trong `frontend/pages/`; mã UC chính thức: `TBD`.

- Chung: đăng nhập email, đăng ký (SV/GV: auth 03–06, DN: auth 09–13), xác thực email, quên mật khẩu (UIT: auth 07–08, DN: auth 14–15), cài đặt tài khoản.
- SV: xem/tìm tài nguyên học thuật (sv/02–03), hồ sơ năng lực & CV (sv/04), đề tài của tôi (sv/05), quản trị nhóm & portfolio (sv/06), chợ ghép nhóm + ứng tuyển đề tài Lab (sv/07), xin GV cố vấn (sv/08), cổng DN & bài toán R&D (sv/09, chi tiết + nộp proposal sv/13), học bổng & tài trợ (sv/10), kho đã lưu (sv/12).
- GV: hồ sơ khoa học (gv/02), đăng đề tài & hướng dẫn (gv/03), tuyển SV vào đề tài (gv/04), xử lý yêu cầu hướng dẫn (gv/05), thẩm định tài nguyên học thuật (gv/06–08), kho tài liệu (gv/09–10), nhóm nghiên cứu & Lab (gv/11), bài toán DN (gv/12), học bổng (gv/13), kho đã lưu (gv/14).
- DN: hồ sơ DN + giấy tờ xác minh (dn/02–03), đăng/quản lý bài toán R&D (dn/04–05, biểu mẫu đề bài dn/14, chi tiết bài toán + hồ sơ dự án dn/15), săn nhân tài + gửi lời mời (dn/06–07), hộp thư kết nối + không gian đàm phán (dn/08–09, trong phòng đàm phán dn/16), học bổng & tài trợ (dn/10), kho đã lưu (dn/11).
- Khách: trang tổng quan `index.html`, chi tiết bài toán `pages/khach/01_chi-tiet-bai-toan-rd.html`.
- Admin: duyệt hồ sơ DN, bài toán R&D, tin tuyển dụng, tài nguyên bị báo cáo; ghi `moderation_log` (theo `datab.pdf`). **Chưa có màn hình Admin** – `TBD`.

## Đăng nhập / đăng ký

- Đăng nhập (auth/01, 02), đăng xuất, quên mật khẩu (auth/07–08, 14–15) đã nối API. Mã 6 chữ số; nút "Gửi lại email (60s)" đếm ngược, hết giờ mới gửi lại được.
- Màn đăng ký (03–06, 09–13) vẫn là giả lập, chưa gọi API. "UIT SSO" thực chất là đăng nhập email + mật khẩu giới hạn email UIT (SSO thật nằm ngoài phạm vi).

## Khách (`cong-khai.js`)

- `index.html` (`tong-quan.js`): giới thiệu, số liệu, tiêu điểm, bài toán R&D công khai (lọc khi bấm "Lọc"), cách hoạt động, đối tác, tin tức.
- `pages/khach/01_chi-tiet-bai-toan-rd.html` (`khach-chi-tiet-bai-toan-rd.js`): xem đề bài; ẩn tệp đính kèm và nút nộp; "Đăng nhập để ứng tuyển" → UIT SSO rồi vào thẳng SV-13.
- Không có máy chủ thì dùng dữ liệu mẫu và báo "dữ liệu minh họa".

## Sinh viên

- SV-04: đã nối kỹ năng, ảnh đại diện, ẩn/công khai, liên kết, thành tích, công trình trưng bày, CV + PDF. Popup "Xem trước CV" lấy dữ liệu thật (`/api/student-cv`); chưa có API thêm học vấn, kinh nghiệm nên các mục đó còn trống.
  - Công trình trưng bày: chưa có chức năng SV nộp tài nguyên và GV thẩm định, nên dữ liệu thử lấy từ `database/seed_showcase.sql`.
  - Thành tích: SV gửi xác minh được nhưng **chưa có ai duyệt** (chưa có API/màn hình duyệt; người duyệt: `TBD`).
- SV-05: đã có tạo, xem, sửa bản nháp và tải PDF. **Chưa có** chọn GV, gửi thẩm định, lịch sử nộp và API thẩm định cho GV (GV-06, GV-07).
- SV-06: cả 5 tab đã nối API (`nhom-thong-tin.js`, `nhom-thanh-vien.js`, `nhom-don-gia-nhap.js`, `nhom-tin-tuyen.js`, `nhom-portfolio.js`), lời mời ở `nhom-loi-moi.js`.
  - Đã bỏ nút "Xem Portfolio công khai" (chưa có trang công khai, `TBD`) và nút "Nhắn tin" / "Xem Portfolio cá nhân" trên thẻ đơn (chat ngoài phạm vi).
  - Chưa có API cho SV nộp / rút đơn vào nhóm và đọc thông báo.
- SV-07: thanh tìm kiếm, lọc khoa / lĩnh vực, phân trang đã nối `GET /api/lab-topics` (`cho-ghep-nhom.js`; bộ lọc ghi lên địa chỉ trang). Không có máy chủ thì lọc trên 6 thẻ mẫu.
  - Chưa hiện tin tuyển của nhóm. Thẻ thống kê đầu trang, "Đề tài đã lưu", "Đăng tin tuyển quân", "Chi tiết Lab" chưa có chức năng.
- SV-08: danh bạ (tìm, lọc khoa / lĩnh vực / đang nhận, sắp xếp, phân trang), popup hồ sơ GV, gửi / rút yêu cầu cố vấn kèm tệp PDF đã nối API (`co-van.js`). Không có máy chủ thì lọc thẻ mẫu và báo "chưa gửi". **Chưa có GV-05** (GV trả lời) nên yêu cầu dừng ở "Chờ phản hồi".
- SV-09 / SV-13 (bài toán R&D) đã có API. Khi không có máy chủ:
  - Dữ liệu mẫu: bài DN (`dn-bai-toan-data.js`) ở trạng thái Đang mở / Đang thực hiện cộng 15 bài của DN/Lab khác (`sv-bai-toan-rd-data.js`).
  - Lưu bài và proposal lưu tạm trong `localStorage` (`uitc.sv.baiToanDaLuu.v1`, `uitc.sv.proposal.v1`), hiện trong Hộp thư DN-08 cùng trình duyệt.
  - Bài DN mới đăng ở DN-05 chưa lên CSDL (DN-05 chưa có API) và cần Admin duyệt (chưa có màn Admin) mới hiện cho SV.
- SV-02, 03, 10, 11, 12: dữ liệu tĩnh.

## Doanh nghiệp

- DN-01, DN-08, DN-09, DN-16 đã có API. DN-04, 05, 14, 15 (bài toán R&D) **chưa có API**; DN-02, 03, 06, 07, 10–13 dữ liệu tĩnh.
- Phòng đàm phán (dn/16): 3 bước Trao đổi kỹ thuật → NDA & IP → Hợp đồng, mỗi bước xong khi cả hai bên xác nhận. "Hợp đồng" chỉ ghi nhận đã ký ngoài hệ thống. "Nhắn tin" là trao đổi theo lượt, không phải chat realtime.
- Chưa có phía đối tác (SV/GV) để xác nhận, nên phòng mới mở sẽ dừng ở "Chờ đối tác".
- Dữ liệu mẫu dùng chung ở `assets/js/dn-bai-toan-data.js` (5 bài toán, 15 proposal).
- Bài DN tạo / sửa và thao tác Từ chối / Hẹn / Chấp nhận proposal (khi không có máy chủ) chỉ lưu tạm trong `localStorage`; trang báo "chưa lưu lên máy chủ".
- Chỉ bài toán đã công khai (Đang mở, Đang thực hiện) mới có proposal; tệp đính kèm là PDF minh họa tạo trên trình duyệt. Proposal và phòng đàm phán của bài đã xóa bị ẩn.

## Giảng viên

- Toàn bộ trang GV còn dữ liệu tĩnh, chưa có API. Việc chờ GV: GV-04 (chấp nhận đơn Lab), GV-05 (trả lời yêu cầu cố vấn), GV-06/07 (thẩm định).

## Admin

- Chưa có màn hình và API. Tài khoản Admin 9001 đã có trong `seed_auth.sql`.

## Chưa giao người

- Chủ sở hữu thư mục, mã UC chính thức: `TBD`.
