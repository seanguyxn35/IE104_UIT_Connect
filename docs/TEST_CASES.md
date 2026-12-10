# Bảng test case – UIT Connect (Bài thực hành 5)

Code test: `backend/tests/{unit,integration,e2e}/`; tên mỗi test bắt đầu bằng ID bên dưới. Chạy: `cd backend && npm test`.
Kết quả thực tế lấy từ lần chạy ghi ở [test-results.txt](test-results.txt): **25 Pass, 1 Fail** (lỗi thật, xem [BUGS.md](BUGS.md)).

| ID | Chức năng | Mức | Kỹ thuật | Tiền điều kiện | Dữ liệu vào | Bước thực hiện | Kết quả mong đợi | Kết quả thực tế | Trạng thái |
|---|---|---|---|---|---|---|---|---|---|
| TC-01 | Đăng nhập | Unit | Phân vùng tương đương | – | `"  23529101@GM.UIT.EDU.VN "`, `null` | Gọi `chuanHoaEmail` | `23529101@gm.uit.edu.vn`; `null` → `""` | Như mong đợi | Pass |
| TC-02 | Đăng nhập | Unit | Giá trị biên | Cổng `uit` | MSSV 7 / 8 / 9 chữ số `@gm.uit.edu.vn` | Gọi `kiemTraEmailCong` | 7 và 9 số → 400 `INVALID_EMAIL`; 8 số → hợp lệ | Như mong đợi | Pass |
| TC-03 | Đăng nhập | Unit | Phân vùng tương đương | – | Email SV, GV ở cổng `business`; email DN ở cổng `uit`; chuỗi không phải email | Gọi `kiemTraEmailCong` | Sai cổng → 403 `WRONG_PORTAL`; DN đúng cổng → hợp lệ; không phải email → 400 `INVALID_INPUT` | Như mong đợi | Pass |
| TC-04 | Đăng nhập | Unit | Giá trị biên + bảng quyết định | – | `Mk@1234` (7), `Mk@12345` (8), thiếu hoa / thường / số / ký tự đặc biệt, số `12345678` | Gọi `matKhauDuManh` | Chỉ `Mk@12345` → `true`, còn lại `false` | Như mong đợi | Pass |
| TC-05 | Đăng nhập | Unit | Đoán lỗi | – | `MatKhau@123` băm 2 lần | Gọi `bamMatKhau` | Dạng `scrypt$16384$8$1$…`, không chứa mật khẩu gốc, hai bản băm khác nhau | Như mong đợi | Pass |
| TC-06 | SV-07 | Unit | Phân vùng tương đương | – | `Thị giác Máy tính`, `Điều khiển ĐỘNG CƠ`, `undefined` | Gọi `normalize` | `thi giac may tinh`, `dieu khien dong co`, `""` | Như mong đợi | Pass |
| TC-07 | SV-07 | Unit | Giá trị biên | – | `0`, `1`, `"9001"`, `1.5`, `"abc"` | Gọi `soNguyenDuong` | 0, 1.5, "abc" → 400 `INVALID_INPUT`; 1 → 1; "9001" → 9001 | Như mong đợi | Pass |
| TC-08 | SV-07 | Unit | Giá trị biên | Tối đa 5 ký tự | `undefined`, `"  abcde  "`, `"abcdef"`, `123` | Gọi `chuoiTuyChon` | `""`, `"abcde"`, 400, 400 | Như mong đợi | Pass |
| TC-09 | SV-08 | Unit | Giá trị biên | Thư ngỏ 20–500 ký tự | Chuỗi 19 / 20 / 500 / 501 ký tự | Gọi `text` (route SV-08) | 19, 501 → 400 `INVALID_INPUT`; 20, 500 → nhận | Như mong đợi | Pass |
| TC-10 | SV-08 | Unit | Phân vùng tương đương + biên | Tiêu đề 5–255, bắt buộc | thiếu, `"     "`, `"a   b"`, `"  Thị   giác  máy  "`, `12345` | Gọi `text` | Thiếu / rỗng / `"a b"` (3 ký tự sau khi gộp) / số → 400; chuỗi thừa khoảng trắng → `"Thị giác máy"` | Như mong đợi | Pass |
| TC-11 | Đăng nhập | Integration | Luồng đúng | SV 9101 có mật khẩu `MatKhau@123` | email + mật khẩu đúng, cổng `uit` | `POST /api/auth/login` rồi `GET /api/auth/me` bằng cookie | 200, `role=Student`, `accountId=9101`; cookie `uitc_session` HttpOnly; body không có mật khẩu / bản băm; `login_session` không lưu token gốc; `/me` → 200 đúng email | Như mong đợi | Pass |
| TC-12 | Đăng nhập | Integration | Luồng lỗi | SV 9101 tồn tại; `23599999@…` không tồn tại | Sai mật khẩu; email không tồn tại | `POST /api/auth/login` | Cả hai: 401 `INVALID_CREDENTIALS`, **cùng** thông báo, không đặt cookie | Như mong đợi | Pass |
| TC-13 | Đăng nhập | Integration | Bảng quyết định | 9103 chưa xác thực email, 9104 bị khóa | Mật khẩu đúng | `POST /api/auth/login` | 9103 → 403 `EMAIL_NOT_VERIFIED`; 9104 → 403 `ACCOUNT_DISABLED` | Như mong đợi | Pass |
| TC-14 | Đăng nhập | Integration | Phân vùng tương đương (vai trò) | `AUTH_MODE=session` | Không cookie; cookie của DN 9501 | `GET /api/advisor-requests` | Không phiên → 401; DN → 403 | Như mong đợi | Pass |
| TC-15 | Đăng nhập | Integration | Chuyển trạng thái | SV 9102, máy chủ test đặt thời gian chờ 1,5 giây | 1 mật khẩu sai, rồi mật khẩu đúng ngay, rồi đúng sau khi hết chờ | Gọi login 3 lần | Lần 1 → 401; lần 2 → 429 `TOO_MANY_ATTEMPTS` dù mật khẩu đúng; lần 3 (sau khi chờ) → 200 | Chưa chạy lại sau khi đổi quy tắc | Chưa chạy |
| TC-16 | SV-07 | Integration | Luồng đúng (R1) | Đề tài 9041 Open, 2 chỗ, chưa có đơn | `topicId: 9041` | SV 9101 `POST /api/lab-applications` | 201 `status=Pending`; CSDL có đúng 1 đơn Pending của 9101 | Như mong đợi | Pass |
| TC-17 | SV-07 | Integration | Luồng lỗi (R2) | Đề tài 9042, SV 9101 đã ứng tuyển | `topicId: 9042` lần 2 | Gọi API lần hai | 409 `ALREADY_APPLIED`; CSDL vẫn 1 đơn | Như mong đợi | Pass |
| TC-18 | SV-07 | Integration | Giá trị biên (R3) | 9043: slots 1, 1 Accepted; 9044: slots 2, 1 Accepted | `topicId` 9043, 9044 | Gọi API | 9043 → 409 `TOPIC_FULL`, không ghi đơn; 9044 → 201 | Như mong đợi | Pass |
| TC-19 | SV-07 | Integration | Đoán lỗi | Đề tài 9045 `status=Closed` | `topicId: 9045` | Gọi API | 409, không tạo đơn | **201, tạo đơn Pending** | **Fail** (BUG-01) |
| TC-20 | SV-07 | Integration | Phân vùng tương đương (đầu vào) | – | `topicId` 0 / `"abc"` / thiếu; 9049 không tồn tại | Gọi API | 3 ca đầu → 400 `INVALID_INPUT`; 9049 → 404 `TOPIC_NOT_FOUND` | Như mong đợi | Pass |
| TC-21 | SV-08 | Integration | Luồng đúng + chuyển trạng thái | GV 9704 đang nhận, còn suất; SV 9101 chưa có yêu cầu | Yêu cầu cá nhân hợp lệ | `POST /api/advisor-requests`, rồi `POST …/:id/withdraw` | 201, CSDL `Pending` đúng GV; rút → 200, CSDL `Cancelled` | Như mong đợi | Pass |
| TC-22 | SV-08 | Integration | Luồng lỗi | Đã có yêu cầu chờ GV 9704 | Gửi lại cho 9704 | `POST /api/advisor-requests` | 409 `ALREADY_REQUESTED`; CSDL vẫn 1 yêu cầu | Như mong đợi | Pass |
| TC-23 | SV-08 | Integration | Giá trị biên | GV 9704, 9705, 9707, 9708 đang nhận | Gửi lần lượt 4 yêu cầu | `POST /api/advisor-requests` ×4 | Yêu cầu 1–3 → 201; thứ 4 → 409 `REQUEST_LIMIT` | Như mong đợi | Pass |
| TC-24 | SV-08 | Integration | Giá trị biên + phân vùng tương đương | Yêu cầu đang chờ | 4 tệp PDF nhỏ; tệp không phải PDF; PDF 25 MB + 1 byte | `PUT /api/advisor-requests/:id/files` | Tệp 1–3 → 201; tệp 4 → 409 `FILE_LIMIT`, CSDL đúng 3 tệp; không phải PDF → 415; quá 25 MB → 413 | Như mong đợi | Pass |
| TC-25 | Đăng nhập | E2E | Luồng đúng | Máy chủ chạy, Chrome | `23529101@gm.uit.edu.vn` / `MatKhau@123` | Mở auth/02, nhập form, bấm Đăng nhập | Chuyển sang `pages/sv/01_trang-chu.html`; trang ghi "Phiên làm việc: Sinh viên Thử A (23529101@gm.uit.edu.vn)" lấy từ CSDL; cookie phiên HttpOnly | Như mong đợi | Pass |
| TC-26 | Đăng nhập | E2E | Luồng lỗi | Như TC-25 | Mật khẩu `Sai@12345` | Như TC-25 | Ở lại trang đăng nhập, hiện "Email hoặc mật khẩu không đúng" | Như mong đợi | Pass |

**Tổng:** 26 ca: 10 Unit, 14 Integration, 2 E2E. Mỗi chức năng có ít nhất một ca giá trị biên và một ca lỗi.
