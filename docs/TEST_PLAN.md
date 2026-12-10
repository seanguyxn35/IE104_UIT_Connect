# Test plan – UIT Connect (Bài thực hành 5)

## 1. Phạm vi: 3 chức năng
| Chức năng | Lý do chọn |
|---|---|
| **Đăng nhập theo vai trò** (`/api/auth/login`, hai cổng UIT / DN) | Cửa vào của mọi luồng; hỏng là cả hệ thống không dùng được hoặc lộ dữ liệu người khác. |
| **SV-08 Yêu cầu cố vấn** (`/api/advisor-requests`) | Nhiều quy tắc giới hạn (3 yêu cầu chờ, 3 tệp PDF ≤ 25 MB), có tải tệp lên Storage, từng có lỗi chạy đua. |
| **SV-07 Ứng tuyển đề tài Lab** (`/api/lab-applications`) | Luồng SV dùng nhiều nhất; ba quy tắc R1–R3 phải đúng thứ tự, ghi nhầm là SV chiếm chỗ người khác. |

## 2. Bảng rủi ro (rủi ro = tần suất × thiệt hại, thang 1–3)
| Chức năng | Tần suất | Thiệt hại | Rủi ro |
|---|---|---|---|
| Đăng nhập | 3 | 3 | **9** |
| SV-08 Yêu cầu cố vấn | 2 | 3 | **6** |
| SV-07 Ứng tuyển đề tài | 3 | 2 | **6** |

## 3. Chiến lược
| Chức năng | Unit | Integration | E2E | Vì sao |
|---|---|---|---|---|
| Đăng nhập | 5 (định dạng email, cổng, mật khẩu mạnh, băm) | 5 (đúng/sai, trạng thái tài khoản, 401/403, chờ 30 giây sau khi nhập sai) | 2 | Rủi ro cao nhất nên test đủ 3 mức; là luồng người dùng nào cũng đi qua nên đáng làm E2E. |
| SV-08 | 2 (độ dài tiêu đề, thư ngỏ) | 4 (gửi/rút, trùng, giới hạn 3 yêu cầu, giới hạn tệp) | – | Lỗi nằm ở giới hạn đếm trong CSDL và Storage, chỉ integration mới thấy; giao diện không thêm rủi ro riêng. |
| SV-07 | 3 (chuẩn hóa từ khóa, mã số, chuỗi) | 5 (R1, R2, R3 biên, đề tài đã đóng, đầu vào sai) | – | Quy tắc R1–R3 cần dữ liệu thật trong CSDL; luồng giao diện chỉ là một nút bấm. |

Tháp kiểm thử: 10 unit → 14 integration → 2 E2E.

## 4. Ngoài phạm vi
- Quên mật khẩu (mã in ra log máy chủ, chưa có email thật), đăng ký (màn giả lập, chưa có API).
- Phía GV trả lời yêu cầu cố vấn (GV-05 chưa làm), GV duyệt đơn ứng tuyển.
- Hiệu năng, tải đồng thời lớn, bảo mật chuyên sâu (SQL injection do PostgREST tham số hóa sẵn).
- Các màn khác (SV-04/05/06, DN) đã có script kiểm thử riêng trong `backend/scripts/`, không thuộc bài này.

## 5. Môi trường
- Công cụ: `node:test` + `node:assert` (có sẵn trong Node ≥ 20, không thêm thư viện); E2E dùng `playwright-core` (đã có) với Chrome trên máy.
- CSDL test: project Supabase **riêng** `uit-connect-test`, tách khỏi `uit-connect` dùng chung. `npm run test:db-setup` xóa sạch rồi dựng lại từ `database/schema.postgres.sql` + 15 migration + dữ liệu mẫu. Test tự chặn nếu trỏ nhầm CSDL dùng chung.
- Integration / E2E tự bật máy chủ thật (`AUTH_MODE=session`) ở cổng riêng mỗi file; mỗi test tự tạo và dọn dữ liệu của mình.
- Lệnh (thư mục `backend/`, cần `backend/.env.test` theo `.env.test.example`):
  ```
  npm run test:db-setup   # lần đầu / khi muốn làm mới CSDL test
  npm test                # chạy toàn bộ unit + integration + E2E
  npm run test:unit       # chỉ unit, không cần mạng
  ```
