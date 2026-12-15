# UIT Connect

Nền tảng kết nối Sinh viên – Giảng viên – Doanh nghiệp của UIT, phạm vi một Khoa (đồ án IE104).

Hiện trạng:

- Frontend: prototype giao diện đủ 3 vai trò (SV, GV, DN); Admin có 4 màn (tổng quan, duyệt bài toán R&D, duyệt doanh nghiệp, nhật ký duyệt).
- Backend: Node.js + Express + Supabase (PostgreSQL). Trang đã gọi API: SV-04, SV-05, SV-07, SV-09, SV-10, SV-13
  và DN-01, DN-02, DN-03, DN-08, DN-09, DN-10, DN-16 cùng các màn Admin; trang tổng quan công khai `index.html`. Các trang GV còn dữ liệu tĩnh.
- Đã có đăng nhập theo vai trò (phiên phía máy chủ). Với `AUTH_MODE=test` (mặc định), gọi API không kèm phiên
  thì máy chủ dùng tài khoản thử `TEST_STUDENT_ID` / `TEST_BUSINESS_ID` trong `backend/.env`.

Hướng dẫn cho thành viên nhóm:

- Mới dùng Git: [HUONGDANGIT.md](HUONGDANGIT.md) (các bước trên VS Code, từ clone đến Pull Request).
- Quy ước đầy đủ (nhánh, Pull Request, code, CSDL): [CONTRIBUTING.md](CONTRIBUTING.md).

## Cấu trúc thư mục

```
├── frontend/                  # Giao diện web (HTML + Tailwind CDN + JS thuần, không build)
│   ├── index.html             # Trang tổng quan công khai (không cần đăng nhập)
│   ├── SV.html, GV.html, DN.html   # Lối vào theo vai trò -> màn đăng nhập
│   ├── pages/
│   │   ├── auth/              # Đăng nhập, đăng ký (SV/GV: 03–06, DN: 09–13), quên mật khẩu (15 màn)
│   │   ├── sv/                # Không gian Sinh viên (13 màn)
│   │   ├── gv/                # Không gian Giảng viên (15 màn)
│   │   ├── dn/                # Không gian Doanh nghiệp (16 màn)
│   │   └── khach/             # Trang cho khách chưa đăng nhập: chi tiết bài toán R&D (1 màn)
│   └── assets/
│       ├── css/               # app-shell.css, ux-effects.css, cv-preview.css, dn-bai-toan.css
│       ├── js/                # app-shell.js, ux-effects.js, router.js (màn auth) và các file gọi API theo chức năng
│       └── img/               # Ảnh dùng trong các màn
├── backend/                   # API server (Express 5 + Supabase), đồng thời phục vụ frontend/ – xem backend/README.md
│   ├── src/                   # chia theo vai trò → màn hình → chức năng: sv/, dn/, auth/, public/, shared/
│   └── scripts/               # kiểm thử API và nạp tệp minh họa
├── database/                  # Lược đồ PostgreSQL (Supabase), migration, dữ liệu thử – xem database/README.md
├── docs/
│   ├── DESIGN.md              # Design system "Academic Nexus" (màu, chữ, bo góc, thành phần)
│   └── datab.pdf              # Requirement Draft (yêu cầu dữ liệu)
├── design/
│   ├── stitch/                # Export gốc từ Google Stitch (code.html + screen.png từng màn)
│   └── screenshots/           # Ảnh chụp các màn (auth, sv, gv)
├── archive/                   # Bản cũ, chỉ để tham khảo – không sửa
└── .github/workflows/         # Tự động deploy frontend/ lên GitHub Pages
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
  Mở bằng `file://` hay Live Server thì trang vẫn hiển thị nhưng không lưu được dữ liệu.
- Xuất CV ra PDF cần Microsoft Edge hoặc Google Chrome cài trên máy chạy máy chủ (xem `backend/README.md`).
- CSDL và dữ liệu thử: xem [database/README.md](database/README.md).

Trang chính: `http://localhost:3000/` (trang tổng quan công khai). Lối vào đăng nhập theo vai trò:

| Vai trò | Lối vào | Màn đăng nhập | Trang chủ của vai trò |
|---|---|---|---|
| Sinh viên | `frontend/SV.html` | `pages/auth/02_...` (UIT SSO) | `pages/sv/01_trang-chu.html` |
| Giảng viên | `frontend/GV.html` | `pages/auth/02_...` (UIT SSO) | `pages/gv/01_trang-chu.html` |
| Doanh nghiệp | `frontend/DN.html` | `pages/auth/01_...` (email và mật khẩu) | `pages/dn/01_ban-lam-viec.html` |

- Đăng nhập xong, trang đích theo **vai trò của tài khoản do máy chủ trả về**, không theo tham số `?role=`.
  Tham số `?role=gv` / `?role=dn` trên các màn `pages/auth/` chỉ dùng cho giao diện (không có tham số = sinh viên).
- Đăng nhập (auth/01, auth/02) và quên mật khẩu đã gọi API; đăng ký SV / GV / DN cũng đã gọi API (`/api/auth/register*`, mã xác thực email in ra log máy chủ khi chưa có dịch vụ email).

## Tài khoản thử

Mật khẩu chung: `MatKhau@123`. Đây là dữ liệu giả, dùng được ở bản chạy thử trên Vercel
<https://ie-104-uit-connect.vercel.app> và khi chạy máy chủ trên máy (`npm start`, `http://localhost:3000`,
cần khóa Supabase của nhóm trong `backend/.env`). Hai nơi dùng chung một CSDL: đừng nhập thông tin thật.

| Vai trò | Email | Đăng nhập tại | Ghi chú |
|---|---|---|---|
| Sinh viên | `23529101@gm.uit.edu.vn` | `/SV.html` (UIT SSO) | |
| Sinh viên | `23529102@gm.uit.edu.vn` | `/SV.html` (UIT SSO) | Dùng để thử "Đề tài của tôi" |
| Giảng viên | `test.gv@uit.edu.vn` | `/GV.html` (UIT SSO) | Trang giảng viên còn dữ liệu tĩnh |
| Doanh nghiệp | `test.dn@vtech-global.example` | `/DN.html` (email và mật khẩu) | V-Tech Global, **đã xác minh**: dùng được Trợ lý AI và đăng bài từ Excel |
| Doanh nghiệp | `test.dn9525@rd-partner.example` | `/DN.html` (email và mật khẩu) | **Đã xác minh**: dùng để thử Trợ lý AI (cần `GEMINI_API_KEY` trong `.env`) và đăng bài từ Excel |

- **Nhập sai mật khẩu thì phải chờ 30 giây** mới được nhập lại (trang hiện số giây còn lại); trong lúc chờ nhập đúng cũng bị chặn.
- Hai tài khoản doanh nghiệp ở trên đều **đã xác minh**, nên dùng được Trợ lý AI và đăng bài từ Excel. Chỉ doanh nghiệp đã xác minh mới dùng được hai chức năng này; doanh nghiệp chưa xác minh bị chặn (403 `BUSINESS_NOT_VERIFIED`).
- Không đổi mật khẩu các tài khoản này vì cả nhóm dùng chung một CSDL.

### Danh sách đầy đủ tài khoản trên CSDL chung

Đăng nhập thử từng tài khoản ngày 10/12/2026: có 73 tài khoản, **65 đăng nhập được** bằng `MatKhau@123`, 8 không (9103, 9104, 9704–9709). Nguồn: `seed.sql`, `seed_dn.sql`, `seed_sv_rd.sql`, `seed_advisors.sql`, `seed_auth.sql`.
Mật khẩu `MatKhau@123` chỉ có sau khi chạy `seed_auth.sql`; chạy lại seed khác thì chạy lại file này. SV, GV, Admin vào cổng UIT SSO (auth/02), DN vào auth/01; vào sai cổng → 403 `WRONG_PORTAL`.

| ID | Vai trò | Email | Ghi chú |
|---|---|---|---|
| 9001 | Admin | `admin.uitconnect@uit.edu.vn` | vào `pages/admin/01_tong-quan.html` sau khi đăng nhập |
| 9101, 9102 | SV | `23529101@gm.uit.edu.vn`, `23529102@gm.uit.edu.vn` | 9101 là `TEST_STUDENT_ID` |
| 9103 | SV | `23529103@gm.uit.edu.vn` | chưa xác thực email → 403 `EMAIL_NOT_VERIFIED` |
| 9104 | SV | `23529104@gm.uit.edu.vn` | bị khóa → 403 `ACCOUNT_DISABLED` |
| 9201 | GV | `test.gv@uit.edu.vn` | |
| 9701–9703 | GV | `test.dn.gv9701@uit.edu.vn` … `test.dn.gv9703@uit.edu.vn` | |
| 9501 | DN | `test.dn@vtech-global.example` | V-Tech Global, `TEST_BUSINESS_ID`, đã xác minh |
| 9511–9525 | DN / Lab | `test.dn9511@rd-partner.example` … `test.dn9525@rd-partner.example` | đã xác minh |
| 9601–9639 | SV | `<MSSV>@gm.uit.edu.vn` (danh sách dưới) | SV của dữ liệu DN |
| 9111 | SV | `23529111@gm.uit.edu.vn` | có công trình trưng bày mẫu (`seed_showcase.sql`) |
| 9211 | GV | `test.gv.dev1@uit.edu.vn` | |
| 9531 | DN | `test.dn.dev1@dev1-test.example` | **chưa xác minh**: đăng nhập được, bị chặn Trợ lý AI và đăng Excel |

- 9111, 9211, 9531 không có seed nào trong repo đặt mật khẩu, nhưng trên CSDL chung hiện đăng nhập được bằng `MatKhau@123`. Dựng CSDL mới từ seed thì chưa chắc có.
- SV 9601–9639 (ID → MSSV): 9601 `21521544`, 9602 `21521560`, 9603 `21521602`, 9604 `21521619`, 9605 `21520733`, 9606 `21520781`, 9607 `21522210`, 9608 `21522245`, 9609 `21522288`, 9610 `20520412`, 9611 `21520530`, 9612 `21520561`, 9613 `21520890`, 9614 `21521415`, 9615 `21521877`, 9616 `21520001`, 9617 `21520342`, 9618 `21520678`, 9619 `21521960`, 9620 `21521977`, 9621 `22520845`, 9622 `21521655`, 9623 `21521802`, 9624 `21520915`, 9625 `21522040`, 9626 `21522118`, 9627 `21522231`, 9628 `21522306`, 9629 `20521140`, 9630 `21521322`, 9631 `22521077`, 9632 `22521090`, 9633 `22521104`, 9634 `21521789`, 9635 `21521811`, 9636 `21521836`, 9637 `20521560`, 9638 `20521588`, 9639 `20521603`.
- Không đăng nhập được (chỉ để hiện trong danh bạ cố vấn): GV mẫu 9704–9709 (`pham.thi.e.mau`, `do.minh.f.mau`, `hoang.van.d.mau`, `vu.thanh.g.mau`, `ngo.bao.h.mau`, `dinh.quang.k.mau`, đều `@uit.edu.vn`).
- Tài khoản tạm do các script `test-*.js` tạo (GV 9441–9446…) tự xóa sau khi test, không liệt kê.

Kiểm thử API (máy chủ đang chạy, chạy ở terminal khác trong `backend/`): `npm run test:public`,
`npm run test:sv-rd`, `npm run test:auth`. Đọc [CONTRIBUTING.md](CONTRIBUTING.md) mục 6 trước khi chạy,
vì hai bộ sau ghi vào CSDL dùng chung.

## Kiểm thử tự động (unit + integration + E2E)

Chạy trên **CSDL test riêng**, không đụng CSDL dùng chung. Test plan, bảng test case, kết quả, lỗi: [docs/TEST_PLAN.md](docs/TEST_PLAN.md),
[docs/TEST_CASES.md](docs/TEST_CASES.md), [docs/test-results.txt](docs/test-results.txt), [docs/BUGS.md](docs/BUGS.md).

```powershell
cd backend
copy .env.test.example .env.test   # lần đầu: điền khóa + DATABASE_URL của project Supabase dành cho test
npm run test:db-setup               # lần đầu / khi muốn làm mới: xóa và dựng lại CSDL test
npm test                            # chạy toàn bộ: tests/unit, tests/integration, tests/e2e (E2E cần Chrome)
npm run test:unit                   # chỉ unit, không cần mạng
```

## Deploy (GitHub Pages)

Mỗi lần push lên `main` có thay đổi trong `frontend/`, workflow `.github/workflows/deploy-pages.yml`
sẽ đưa thư mục `frontend/` lên GitHub Pages. Backend không chạy trên GitHub Pages, nên bản deploy
chỉ xem được giao diện.
Bật một lần: **Settings → Pages → Source: GitHub Actions**.

## Quy ước

- Đường dẫn giữa các trang luôn là **đường dẫn tương đối** (`../../assets/css/app-shell.css`),
  không dùng đường dẫn tuyệt đối `/...`.
- Thư mục và trang trong `pages/` đặt tên **chữ thường, không dấu, nối bằng `-`**; trang đánh số theo thứ tự màn
  (`05_dang-bai-toan-moi.html`). GitHub Pages phân biệt chữ hoa/thường, Windows thì không –
  sai chữ hoa/thường sẽ chạy được trên máy nhưng lỗi khi deploy.
- Phần nội dung của mỗi trang SV / GV / DN nằm giữa `<!-- ===== NỘI DUNG TRANG ... ===== -->` và
  `<!-- ===== HẾT NỘI DUNG TRANG ===== -->`; header, sidebar, footer dùng chung giữa các trang
  cùng vai trò, sửa ở một trang thì sửa đồng loạt.
- Code gọi API đặt trong `frontend/assets/js/<chức-năng>.js`, không viết thẳng trong HTML.
