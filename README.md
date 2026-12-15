# UIT Connect

Cổng kết nối **Sinh viên – Giảng viên – Doanh nghiệp** của UIT, phạm vi một Khoa (đồ án IE104).

- Sinh viên (SV) tìm tài nguyên học thuật, lập hồ sơ năng lực và CV, ghép nhóm, xin giảng viên cố vấn, nộp proposal cho bài toán R&D của doanh nghiệp, ứng tuyển học bổng.
- Giảng viên (GV) đăng đề tài, thẩm định tài nguyên, hướng dẫn sinh viên (các trang GV hiện là giao diện tĩnh).
- Doanh nghiệp (DN) đăng bài toán R&D, nhận proposal của sinh viên / nhóm, săn nhân tài, đăng học bổng.
- Admin duyệt hồ sơ doanh nghiệp, bài toán R&D, học bổng và xem nhật ký duyệt.

## Hiện trạng

| Phần | Trạng thái |
|---|---|
| Frontend | HTML tĩnh + Tailwind CDN + JS thuần, không build. Đủ 3 vai trò và Admin (5 màn), trang tổng quan công khai `index.html`. |
| Backend | Node.js ≥ 20.6, Express 5, Supabase (PostgreSQL 17). Đã có đăng nhập theo vai trò, đăng ký SV / GV / DN, quên mật khẩu, cài đặt tài khoản. |
| Trang đã gọi API | SV-04 đến SV-08, SV-09, SV-10, SV-13; DN-01, DN-02, DN-03, DN-04, DN-05, DN-08, DN-10, DN-15; các màn Admin; trang công khai. Trang GV còn dữ liệu tĩnh. |
| Chưa có | GV xử lý yêu cầu cố vấn và thẩm định, thông báo thật trên chuông, dịch vụ gửi email (mã xác thực in ra log máy chủ). |

Luồng kết nối doanh nghiệp (chốt 15/12/2026): DN đăng bài toán → Admin duyệt → SV / nhóm nộp proposal kèm 1–6 PDF (proposal và CV, mỗi tệp ≤ 5 MB, tổng ≤ 20 MB) →
DN xem ở **Hộp thư kết nối** và chọn **Chấp nhận** hoặc **Từ chối** → khi chấp nhận, DN thấy email liên hệ và tự liên hệ sinh viên ngoài hệ thống.
Không có phòng đàm phán, lịch hẹn, chat hay ký hợp đồng trong hệ thống.

Với `AUTH_MODE=test` (mặc định), gọi API không kèm phiên thì máy chủ dùng tài khoản thử `TEST_STUDENT_ID` / `TEST_BUSINESS_ID` trong `backend/.env`; `AUTH_MODE=session` bắt buộc đăng nhập.

## Tài liệu cho thành viên nhóm

| Cần gì | Đọc |
|---|---|
| Quy ước, bối cảnh, quy tắc nghiệp vụ, phạm vi (đọc đầu tiên) | [CLAUDE.md](CLAUDE.md) |
| Quy trình nhánh, Pull Request, cài đặt, quy tắc dữ liệu dùng chung | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Dùng Git từng bước trên VS Code | [HUONGDANGIT.md](HUONGDANGIT.md) |
| API, cấu trúc backend | [backend/README.md](backend/README.md) |
| Lược đồ, migration, dữ liệu thử | [database/README.md](database/README.md) |
| Bản đồ chức năng (trang, JS, route, bảng, test) | [docs/BAN-DO-CHUC-NANG.md](docs/BAN-DO-CHUC-NANG.md) |
| Design system "Academic Nexus" | [docs/DESIGN.md](docs/DESIGN.md) |
| Kế hoạch / ca / kết quả kiểm thử, lỗi đã biết | [docs/TEST_PLAN.md](docs/TEST_PLAN.md), [docs/TEST_CASES.md](docs/TEST_CASES.md), [docs/test-results.txt](docs/test-results.txt), [docs/BUGS.md](docs/BUGS.md) |

## Cấu trúc thư mục

```
├── frontend/                  # Giao diện web (không build)
│   ├── index.html             # Trang tổng quan công khai (không cần đăng nhập)
│   ├── SV.html, GV.html, DN.html   # Lối vào theo vai trò → màn đăng nhập
│   ├── pages/
│   │   ├── auth/              # Đăng nhập, đăng ký (SV/GV: 03–06, DN: 09–13), quên mật khẩu (15 màn)
│   │   ├── sv/                # Không gian Sinh viên (13 màn)
│   │   ├── gv/                # Không gian Giảng viên (15 màn)
│   │   ├── dn/                # Không gian Doanh nghiệp (14 màn)
│   │   ├── admin/             # Quản trị (5 màn)
│   │   └── khach/             # Trang cho khách: chi tiết bài toán R&D (1 màn)
│   └── assets/                # css/, js/ (mỗi chức năng một file), img/
├── backend/                   # API server (Express 5 + Supabase), đồng thời phục vụ frontend/
│   ├── src/                   # theo vai trò → màn hình → chức năng: sv/, dn/, admin/, auth/, public/, shared/
│   ├── scripts/               # kiểm thử API (test-*.js) và nạp tệp minh họa
│   └── tests/                 # unit, integration, e2e (CSDL test riêng)
├── database/                  # schema.postgres.sql, migrations/ (001–026), seed*.sql
├── docs/                      # thiết kế, kiểm thử, yêu cầu dữ liệu (datab.pdf), docs/ai/
├── design/                    # export Google Stitch và ảnh chụp màn (tham khảo)
├── archive/                   # bản cũ, chỉ tham khảo – không sửa
└── .github/workflows/         # tự động deploy frontend/ lên GitHub Pages
```

## Chạy trên máy

Cần Node.js 20.6 trở lên.

```powershell
cd backend
copy .env.example .env   # lần đầu: điền SUPABASE_URL, SUPABASE_SECRET_KEY, giữ TEST_STUDENT_ID=9101
npm install
npm start                # http://localhost:3000   (npm run dev: tự chạy lại khi sửa code)
```

- Giá trị `.env` xin qua kênh riêng của nhóm, **không commit**.
- Trang có gọi API phải mở qua máy chủ, ví dụ `http://localhost:3000/pages/sv/04_ho-so-nang-luc-cv.html`.
  Mở bằng `file://` hay Live Server thì trang vẫn hiển thị (dữ liệu mẫu, báo "chưa lưu") nhưng không lưu được.
- Xuất CV ra PDF cần Microsoft Edge hoặc Google Chrome trên máy chạy máy chủ (xem `backend/README.md`).
- Sửa code backend thì khởi động lại máy chủ; nạp CSDL theo [database/README.md](database/README.md).

Lối vào đăng nhập theo vai trò:

| Vai trò | Lối vào | Màn đăng nhập | Trang chủ |
|---|---|---|---|
| Sinh viên | `frontend/SV.html` | `pages/auth/02_...` (UIT SSO) | `pages/sv/01_trang-chu.html` |
| Giảng viên | `frontend/GV.html` | `pages/auth/02_...` (UIT SSO) | `pages/gv/01_trang-chu.html` |
| Doanh nghiệp | `frontend/DN.html` | `pages/auth/01_...` (email và mật khẩu) | `pages/dn/01_ban-lam-viec.html` |
| Admin | cổng UIT SSO | `pages/auth/02_...` | `pages/admin/01_tong-quan.html` |

Đăng nhập xong, trang đích theo **vai trò máy chủ trả về**, không theo tham số `?role=` (tham số này chỉ đổi giao diện màn auth).

## Tài khoản thử

Mật khẩu chung: `MatKhau@123` (dữ liệu giả). Dùng được ở bản chạy thử trên Vercel <https://ie-104-uit-connect.vercel.app>
và khi chạy máy chủ trên máy. Hai nơi dùng chung một CSDL: **đừng nhập thông tin thật, đừng đổi mật khẩu các tài khoản này**.

| Vai trò | Email | Đăng nhập tại | Ghi chú |
|---|---|---|---|
| Sinh viên | `23529101@gm.uit.edu.vn` | `/SV.html` | `TEST_STUDENT_ID`; trưởng nhóm thử 9821 |
| Sinh viên | `23529102@gm.uit.edu.vn` | `/SV.html` | thử "Đề tài của tôi" |
| Giảng viên | `test.gv@uit.edu.vn` | `/GV.html` | trang GV còn dữ liệu tĩnh |
| Doanh nghiệp | `test.dn@vtech-global.example` | `/DN.html` | V-Tech Global, **đã xác minh**, có proposal mẫu trong Hộp thư |
| Doanh nghiệp | `test.dn9525@rd-partner.example` | `/DN.html` | **đã xác minh**: thử Trợ lý AI (cần `GEMINI_API_KEY`) và đăng bài từ Excel |
| Admin | `admin.uitconnect@uit.edu.vn` | cổng UIT SSO | |

- Nhập sai mật khẩu thì phải chờ **30 giây** mới được nhập lại (nhập đúng trong lúc chờ cũng bị chặn).
- Chỉ DN đã xác minh dùng được Trợ lý AI và đăng bài từ Excel (403 `BUSINESS_NOT_VERIFIED`).
- SV, GV, Admin vào cổng UIT SSO (auth/02), DN vào auth/01; vào sai cổng → 403 `WRONG_PORTAL`.

<details>
<summary>Danh sách đầy đủ tài khoản trên CSDL chung</summary>

Đăng nhập thử ngày 10/12/2026: 73 tài khoản, 65 đăng nhập được, 8 không (9103, 9104, 9704–9709).
Nguồn: `seed.sql`, `seed_dn.sql`, `seed_sv_rd.sql`, `seed_advisors.sql`, `seed_auth.sql`. Mật khẩu `MatKhau@123` chỉ có sau khi chạy `seed_auth.sql`
(chạy lại seed khác thì chạy lại file này).

| ID | Vai trò | Email | Ghi chú |
|---|---|---|---|
| 9001 | Admin | `admin.uitconnect@uit.edu.vn` | |
| 9101, 9102 | SV | `23529101@gm.uit.edu.vn`, `23529102@gm.uit.edu.vn` | 9101 là `TEST_STUDENT_ID` |
| 9103 | SV | `23529103@gm.uit.edu.vn` | chưa xác thực email → 403 `EMAIL_NOT_VERIFIED` |
| 9104 | SV | `23529104@gm.uit.edu.vn` | bị khóa → 403 `ACCOUNT_DISABLED` |
| 9201 | GV | `test.gv@uit.edu.vn` | |
| 9701–9703 | GV | `test.dn.gv9701@uit.edu.vn` … `test.dn.gv9703@uit.edu.vn` | |
| 9501 | DN | `test.dn@vtech-global.example` | `TEST_BUSINESS_ID`, đã xác minh |
| 9511–9525 | DN / Lab | `test.dn9511@rd-partner.example` … `test.dn9525@rd-partner.example` | đã xác minh |
| 9601–9639 | SV | `<MSSV>@gm.uit.edu.vn` | SV của dữ liệu DN (MSSV trong `seed_dn.sql`) |
| 9111 | SV | `23529111@gm.uit.edu.vn` | công trình trưng bày mẫu (`seed_showcase.sql`) |
| 9211 | GV | `test.gv.dev1@uit.edu.vn` | |
| 9531 | DN | `test.dn.dev1@dev1-test.example` | **chưa xác minh**: bị chặn Trợ lý AI và đăng Excel |

- 9111, 9211, 9531 không có seed nào trong repo đặt mật khẩu, nhưng trên CSDL chung hiện đăng nhập được bằng `MatKhau@123`; dựng CSDL mới từ seed thì chưa chắc có.
- GV mẫu 9704–9709 (`pham.thi.e.mau`, `do.minh.f.mau`, `hoang.van.d.mau`, `vu.thanh.g.mau`, `ngo.bao.h.mau`, `dinh.quang.k.mau`, đều `@uit.edu.vn`) chỉ để hiện trong danh bạ cố vấn, không đăng nhập được.
- Tài khoản tạm do các script `test-*.js` tạo (GV 9441–9446…) tự xóa sau khi test.

</details>

## Kiểm thử

**Script API** (`backend/scripts/test-*.js`, chạy trên CSDL **dùng chung**, tự dọn dữ liệu): máy chủ phải đang chạy, khởi động lại trước mỗi bộ.

```powershell
cd backend
npm run test:public      # AUTH_MODE=test
npm run test:sv-rd       # AUTH_MODE=test, TEST_STUDENT_ID=9101
npm run test:dn-bai-toan # AUTH_MODE=session; còn test:auth, test:team-*, test:advisors, test:hoc-bong... (xem package.json)
```

Đọc [CONTRIBUTING.md](CONTRIBUTING.md) mục 6 trước khi chạy: một số bộ ghi vào CSDL chung (`test:auth` tạm đổi mật khẩu SV 9102).

**Bộ test tự động** (unit + integration + E2E, `node:test` và `playwright-core`) chạy trên **CSDL test riêng**, không đụng CSDL chung:

```powershell
cd backend
copy .env.test.example .env.test   # lần đầu: điền khóa + DATABASE_URL của project Supabase dành cho test
npm run test:db-setup               # lần đầu / khi muốn làm mới: xóa và dựng lại CSDL test
npm test                            # tests/unit, tests/integration, tests/e2e (E2E cần Chrome)
npm run test:unit                   # chỉ unit, không cần mạng
```

## Deploy

- **GitHub Pages:** mỗi lần push `main` có thay đổi trong `frontend/`, workflow `.github/workflows/deploy-pages.yml` đưa `frontend/` lên Pages. Bản này **chỉ xem được giao diện** (không có backend).
  Bật một lần: Settings → Pages → Source: GitHub Actions.
- **Vercel:** bản chạy thử có backend, dùng chung CSDL Supabase của nhóm.

## Quy ước

- Viết code, chú thích, tài liệu, giao diện bằng **tiếng Việt**.
- Đường dẫn giữa các trang là **đường dẫn tương đối** (`../../assets/css/app-shell.css`), không dùng `/...`.
- Thư mục và trang trong `pages/` đặt tên **chữ thường, không dấu, nối bằng `-`**, đánh số theo màn (`05_dang-bai-toan-moi.html`).
  GitHub Pages phân biệt chữ hoa / thường, Windows thì không: sai chữ hoa / thường chạy được trên máy nhưng lỗi khi deploy.
- Mỗi trang SV / GV / DN tự chứa header, sidebar, footer; sửa khung chung thì sửa **mọi trang cùng vai trò**.
  Nội dung trang nằm giữa `<!-- ===== NỘI DUNG TRANG ... ===== -->` và `<!-- ===== HẾT NỘI DUNG TRANG ===== -->`.
- Code gọi API đặt trong `frontend/assets/js/<chức-năng>.js`, không viết thẳng trong HTML.
- Không commit `.env`, khóa Supabase, `node_modules/`. Commit theo `type(scope): mô tả`.
