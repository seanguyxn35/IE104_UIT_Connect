// Đăng ký tài khoản thật, nối API /api/auth/register* (cần auth.js nạp trước).
//   SV / GV: auth/04 (thông tin) → auth/05 (mã email) → auth/06 (thành công). GV dùng lại 04–06 với ?role=gv.
//   DN:      auth/09 (email, mật khẩu) → 10 (thông tin) → 11 (xác nhận, gửi đăng ký) → 12 (mã email) → 13.
// Trạng thái giữa các bước nằm trong sessionStorage của tab:
//   - bản nháp DN (gồm mật khẩu, vì tài khoản chỉ được tạo ở bước 11): xóa ngay khi đăng ký xong hoặc đóng tab;
//   - email, lúc gửi mã, thời gian chờ gửi lại: để màn nhập mã vẫn đếm đúng khi tải lại trang.
// Giấy phép kinh doanh của DN không tải lúc đăng ký; DN tải ở màn hồ sơ (dn/03) sau khi đăng nhập.
// Không có máy chủ (file://, GitHub Pages): báo rõ chưa đăng ký được, không giả lập.
(function () {
  'use strict';

  var A = window.UitAuth;
  var API = '/api/auth/register';
  var KHOA = 'uitc.dangKy.v1';
  var KHOA_DN = 'uitc.dangKy.dn.v1';

  function $(id) { return document.getElementById(id); }
  function coMayChu() { return /^https?:$/.test(window.location.protocol); }

  // ---------- sessionStorage ----------
  function doc(khoa) {
    try { return JSON.parse(window.sessionStorage.getItem(khoa) || 'null'); } catch (e) { return null; }
  }
  function ghi(khoa, v) {
    try {
      if (v) window.sessionStorage.setItem(khoa, JSON.stringify(v));
      else window.sessionStorage.removeItem(khoa);
    } catch (e) { /* trình duyệt chặn lưu: chỉ còn trong trang hiện tại */ }
  }

  // ---------- gọi API ----------
  function goi(duong, tuyChon) {
    var opt = { method: 'GET', credentials: 'same-origin' };
    if (tuyChon && tuyChon.json !== undefined) {
      opt.method = 'POST';
      opt.headers = { 'Content-Type': 'application/json' };
      opt.body = JSON.stringify(tuyChon.json);
    }
    if (!coMayChu()) {
      var e0 = new Error('Chưa kết nối máy chủ nên chưa thể đăng ký. Hãy mở trang qua http://localhost:3000 (npm start trong thư mục backend).');
      e0.status = 0;
      return Promise.reject(e0);
    }
    return fetch(API + duong, opt).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) {
          var e = new Error(data.message || 'Máy chủ trả lỗi ' + res.status + '.');
          e.status = res.status;
          e.code = data.code;
          throw e;
        }
        return data;
      });
    }, function () {
      var e = new Error('Không kết nối được máy chủ. Kiểm tra máy chủ đang chạy rồi thử lại.');
      e.status = 0;
      throw e;
    });
  }

  // ---------- giao diện dùng chung ----------
  var MAU = {
    loi: 'bg-red-50 border-red-200 text-red-700',
    'canh-bao': 'bg-amber-50 border-amber-200 text-amber-900',
    'thanh-cong': 'bg-emerald-50 border-emerald-200 text-emerald-800',
    'thong-tin': 'bg-blue-50 border-blue-200 text-blue-900'
  };
  var ICON = { loi: 'error', 'canh-bao': 'warning', 'thanh-cong': 'check_circle', 'thong-tin': 'info' };

  // Hộp báo: tạo một lần, chèn trước hàng nút ở cuối biểu mẫu.
  function hopBao(form, truoc) {
    var el = form.querySelector('[data-dk-bao]');
    if (el) return el;
    el = document.createElement('div');
    el.setAttribute('data-dk-bao', '1');
    el.setAttribute('role', 'alert');
    el.className = 'hidden';
    (truoc && truoc.parentNode ? truoc.parentNode : form).insertBefore(el, truoc || null);
    return el;
  }
  function bao(el, loai, chu) {
    if (!el) return;
    if (!chu) { el.className = 'hidden'; el.textContent = ''; return; }
    el.className = 'flex items-start gap-2 rounded-lg border px-3 py-2 text-[13px] leading-[1.5] text-left ' + MAU[loai];
    el.innerHTML = '<span class="material-symbols-outlined text-[18px] shrink-0">' + ICON[loai] + '</span><span class="flex-1"></span>';
    el.lastChild.textContent = chu;
  }
  function nutBan(nut, ban, chuBan) {
    if (!nut) return;
    if (!nut.dataset.chuGoc) nut.dataset.chuGoc = nut.innerHTML;
    nut.disabled = ban;
    nut.innerHTML = ban
      ? '<span class="material-symbols-outlined animate-spin text-[20px]">progress_activity</span><span>' + chuBan + '</span>'
      : nut.dataset.chuGoc;
  }
  function hangNut(form) {
    var nut = form.querySelector('button[type="submit"]');
    return nut ? nut.parentNode : null;
  }
  function an(el) { if (el) el.classList.add('hidden'); }

  // ---------- mật khẩu: thanh độ mạnh + danh sách điều kiện (trang 09) ----------
  function veDoManh(mk) {
    var d = A.doManhMatKhau(mk);
    var khung = $('company-password').closest('.space-y-space-xs');
    var segs = khung.querySelectorAll('.grid.grid-cols-4 > div');
    var nhan = ['', 'Yếu', 'Trung bình', 'Khá', 'Mạnh'];
    segs.forEach(function (s, i) {
      var sang = mk && i < d.diem;
      s.classList.toggle('bg-tertiary-fixed-dim', !!sang);
      s.classList.toggle('bg-surface-variant', !sang);
    });
    var nhanEl = segs.length ? segs[0].parentNode.previousElementSibling.lastElementChild : null;
    if (nhanEl) nhanEl.textContent = mk ? nhan[d.diem] : '—';
    var dk = [d.du8, d.hoaThuong, d.so, d.dacBiet];
    var ds = khung.querySelectorAll('.p-space-sm.bg-surface-container-low > div');
    ds.forEach(function (row, i) {
      var ok = mk && dk[i];
      var ic = row.querySelector('.material-symbols-outlined');
      if (ic) { ic.textContent = ok ? 'check_circle' : 'radio_button_unchecked'; ic.classList.toggle('text-tertiary', !!ok); }
      row.classList.toggle('text-tertiary', !!ok);
      row.classList.toggle('text-on-surface-variant', !ok);
    });
  }

  // ---------- ô nhập mã 6 số ----------
  function khoiTaoOMa(oMa) {
    oMa.forEach(function (o, i) {
      o.value = '';
      o.setAttribute('inputmode', 'numeric');
      o.classList.add('border', 'border-outline-variant', 'focus:border-primary');
      o.addEventListener('input', function () {
        o.value = o.value.replace(/\D/g, '').slice(-1);
        if (o.value && i < oMa.length - 1) oMa[i + 1].focus();
      });
      o.addEventListener('keydown', function (e) {
        if (e.key === 'Backspace' && !o.value && i > 0) { oMa[i - 1].focus(); oMa[i - 1].value = ''; }
        if (e.key === 'ArrowLeft' && i > 0) oMa[i - 1].focus();
        if (e.key === 'ArrowRight' && i < oMa.length - 1) oMa[i + 1].focus();
      });
      o.addEventListener('paste', function (e) {
        var s = ((e.clipboardData || window.clipboardData).getData('text') || '').replace(/\D/g, '').slice(0, oMa.length);
        if (!s) return;
        e.preventDefault();
        oMa.forEach(function (x, k) { x.value = s[k] || ''; });
        oMa[Math.min(s.length, oMa.length - 1)].focus();
      });
    });
  }
  function docMa(oMa) { return oMa.map(function (o) { return o.value; }).join(''); }

  // ---------- đếm ngược gửi lại ----------
  // veCon(giây còn lại): trang tự vẽ. Trả về { bat() } để bắt đầu / bắt đầu lại.
  function boDem(veCon) {
    var h = null;
    function tick() {
      var tt = doc(KHOA);
      var con = tt ? Math.ceil((tt.guiLuc + tt.choGuiLai * 1000 - Date.now()) / 1000) : 0;
      veCon(Math.max(con, 0));
      if (con <= 0 && h) { clearInterval(h); h = null; }
    }
    return { bat: function () { clearInterval(h); tick(); h = setInterval(tick, 1000); } };
  }

  // Gửi mã xác thực qua /verify; xong thì gọi khiXong(role)
  function xacThucMa(tt, ma, hop, nut, khiXong) {
    if (!/^\d{6}$/.test(ma)) { bao(hop, 'loi', 'Nhập đủ 6 chữ số của mã xác thực.'); return; }
    bao(hop);
    nutBan(nut, true, 'Đang xác thực...');
    goi('/verify', { json: { email: tt.email, code: ma } }).then(function (d) {
      ghi(KHOA, null);
      ghi(KHOA_DN, null);
      khiXong(d.role);
    }, function (err) {
      nutBan(nut, false);
      bao(hop, 'loi', err.message);
    });
  }
  function guiLai(tt, hop) {
    bao(hop);
    return goi('/resend', { json: { email: tt.email } }).then(function (d) {
      tt.guiLuc = Date.now();
      tt.choGuiLai = d.resendAfter || 60;
      ghi(KHOA, tt);
      bao(hop, 'thanh-cong', 'Đã gửi mã mới tới ' + tt.email + '.');
    }, function (err) {
      if (err.code === 'RESEND_TOO_SOON') {
        // Máy chủ còn đang chờ: đồng bộ lại đồng hồ để nút không báo sai
        tt.guiLuc = Date.now();
        ghi(KHOA, tt);
      }
      bao(hop, 'loi', err.message);
    });
  }

  // ======================= Trang 04: SV / GV nhập thông tin =======================
  function trangThongTin() {
    var form = $('studentRegistrationForm');
    var laGv = /[?&]role=gv\b/.test(window.location.search);
    var vaiTro = laGv ? 'lecturer' : 'student';
    var hop = hopBao(form, hangNut(form));
    var nutGui = form.querySelector('button[type="submit"]');
    var tuyChon = { faculties: [], majors: [] };

    // Xóa dữ liệu minh họa và lỗi tĩnh của bản prototype
    ['fullName', 'studentEmail', 'studentId', 'password', 'confirmPassword'].forEach(function (id) { $(id).value = ''; });
    $('terms').checked = false;
    $('studentEmail').removeAttribute('aria-invalid');
    $('studentEmail').className = $('studentEmail').className.replace(/bg-error-container\/20|border-error/g, 'bg-surface-container-low');
    an($('email-error'));
    var bieuTuongLoi = $('studentEmail').parentNode.querySelector('.material-symbols-outlined');
    an(bieuTuongLoi);
    $('email-helper').textContent = laGv ? 'Email giảng viên dạng ten@uit.edu.vn.' : 'Email sinh viên dạng MSSV@gm.uit.edu.vn.';

    function doiNhan(forId, chu) {
      var s = form.querySelector('label[for="' + forId + '"] span');
      if (s) s.textContent = chu;
    }
    if (laGv) {
      doiNhan('fullName', 'Họ và tên giảng viên');
      doiNhan('studentEmail', 'Email giảng viên');
      doiNhan('studentId', 'Mã giảng viên');
      $('studentId').placeholder = 'Ví dụ: GV0123';
      $('fullName').placeholder = 'Nhập đúng họ tên tiếng Việt có dấu';
      $('studentEmail').placeholder = 'ten@uit.edu.vn';
      var oNganh = $('majorSelect').parentNode.parentNode;
      oNganh.classList.add('hidden');
      $('majorSelect').required = false;
      var h1 = document.querySelector('h1');
      if (h1) h1.textContent = 'Thông tin giảng viên';
      var mota = h1 && h1.nextElementSibling;
      if (mota) mota.textContent = 'Nhập thông tin giảng viên để mở hồ sơ khoa học và quyền hướng dẫn đề tài.';
      document.querySelectorAll('span').forEach(function (s) {
        if (s.textContent.trim() === '2. Thông tin sinh viên') s.textContent = '2. Thông tin giảng viên';
      });
      document.title = document.title.replace('Sinh viên', 'Giảng viên');
    } else {
      $('studentEmail').placeholder = '24521228@gm.uit.edu.vn';
      $('studentId').placeholder = 'Đủ 8 chữ số, trùng phần trước @ của email';
    }

    // Danh sách khoa, ngành lấy từ CSDL (không dùng mã giả của bản prototype)
    function veNganh() {
      var khoa = Number($('facultySelect').value);
      var ds = tuyChon.majors.filter(function (m) { return m.facultyId === khoa; });
      $('majorSelect').innerHTML = '<option value="" disabled selected>' + (ds.length ? 'Chọn ngành...' : 'Khoa này chưa có ngành') + '</option>' +
        ds.map(function (m) { return '<option value="' + m.id + '">' + m.name.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</option>'; }).join('');
    }
    $('facultySelect').innerHTML = '<option value="" disabled selected>Đang tải...</option>';
    $('majorSelect').innerHTML = '<option value="" disabled selected>Chọn khoa trước</option>';
    goi('/options').then(function (d) {
      tuyChon = d;
      $('facultySelect').innerHTML = '<option value="" disabled selected>Chọn khoa...</option>' +
        d.faculties.map(function (k) { return '<option value="' + k.id + '">' + k.name.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</option>'; }).join('');
    }, function (err) {
      $('facultySelect').innerHTML = '<option value="" disabled selected>Không tải được danh sách khoa</option>';
      bao(hop, 'loi', err.message);
    });
    $('facultySelect').addEventListener('change', veNganh);

    var hauToDung = laGv ? /^[^@\s]+@uit\.edu\.vn$/i : /^\d{8}@gm\.uit\.edu\.vn$/i;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = $('studentEmail').value.trim().toLowerCase();
      var ma = $('studentId').value.trim();
      var mk = $('password').value;
      if (!hauToDung.test(email)) {
        bao(hop, 'loi', laGv ? 'Giảng viên bắt buộc dùng email @uit.edu.vn.' : 'Sinh viên bắt buộc dùng email dạng MSSV@gm.uit.edu.vn (8 chữ số).');
        return $('studentEmail').focus();
      }
      if (!laGv && ma !== email.split('@')[0]) {
        bao(hop, 'loi', 'MSSV phải trùng phần trước @ của email.');
        return $('studentId').focus();
      }
      if (!A.doManhMatKhau(mk).dat) {
        bao(hop, 'loi', 'Mật khẩu cần ít nhất 8 ký tự, có chữ hoa, chữ thường, chữ số và ký tự đặc biệt.');
        return $('password').focus();
      }
      if (mk !== $('confirmPassword').value) {
        bao(hop, 'loi', 'Mật khẩu nhập lại chưa khớp.');
        return $('confirmPassword').focus();
      }
      if (!$('terms').checked) return bao(hop, 'loi', 'Bạn cần đồng ý với quy chế để tạo tài khoản.');
      var khoaId = parseInt($('facultySelect').value, 10);
      var nganhId = parseInt($('majorSelect').value, 10);
      if (!khoaId) return bao(hop, 'loi', 'Hãy chọn khoa.');
      if (!laGv && !nganhId) return bao(hop, 'loi', 'Hãy chọn ngành.');

      var thanBody = { role: vaiTro, email: email, password: mk, termsAccepted: true, fullName: $('fullName').value.trim() };
      if (laGv) { thanBody.lecturerCode = ma; thanBody.facultyId = khoaId; }
      else { thanBody.studentCode = ma; thanBody.majorId = nganhId; }

      bao(hop);
      nutBan(nutGui, true, 'Đang tạo tài khoản...');
      goi('', { json: thanBody }).then(function (d) {
        ghi(KHOA, { role: vaiTro, email: d.email, guiLuc: Date.now(), choGuiLai: d.resendAfter || 60 });
        window.location.href = '05_dang-ky-b3-xac-thuc-email.html' + (laGv ? '?role=gv' : '');
      }, function (err) {
        nutBan(nutGui, false);
        bao(hop, 'loi', err.message);
      });
    });
  }

  // ======================= Trang 05: SV / GV nhập mã =======================
  function trangMaSv() {
    var form = $('otpVerificationForm');
    var laGv = /[?&]role=gv\b/.test(window.location.search);
    var tt = doc(KHOA);
    if (!tt || tt.role === 'business') { window.location.replace('04_dang-ky-b2-thong-tin-sinh-vien.html' + (laGv ? '?role=gv' : '')); return; }
    var oMa = Array.prototype.slice.call(form.querySelectorAll('input[autocomplete="one-time-code"]'));
    khoiTaoOMa(oMa);
    oMa[0].focus();
    var hop = hopBao(form, hangNut(form));
    var nut = form.querySelector('button[type="submit"]');

    // Bỏ lỗi tĩnh, đưa email thật lên khung
    an(oMa[0].parentNode.nextElementSibling);
    document.querySelectorAll('main span').forEach(function (s) {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.textContent.trim())) s.textContent = tt.email;
    });
    if (laGv) {
      document.querySelectorAll('main a[href*="mail.google.com"]').forEach(an);
      var h1 = document.querySelector('h1');
      if (h1) h1.textContent = 'Xác thực email giảng viên';
    }

    // Dòng "Gửi lại mã sau Ns" thành nút khi hết giờ
    var dong = null;
    form.querySelectorAll('span').forEach(function (s) { if (/Gửi lại mã sau/.test(s.textContent)) dong = s; });
    var dem = boDem(function (con) {
      if (!dong) return;
      if (con > 0) { dong.textContent = 'Gửi lại mã sau ' + con + 's'; return; }
      dong.innerHTML = '<button type="button" class="font-semibold text-primary hover:underline">Gửi lại mã</button>';
      dong.firstChild.addEventListener('click', function () {
        dong.textContent = 'Đang gửi...';
        guiLai(tt, hop).then(dem.bat);
      });
    });
    dem.bat();

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      xacThucMa(tt, docMa(oMa), hop, nut, function () {
        window.location.href = '06_dang-ky-b4-kich-hoat-thanh-cong.html' + (laGv ? '?role=gv' : '');
      });
    });
  }

  // ======================= DN trang 09: email + mật khẩu =======================
  function trangDn1() {
    var form = $('dn-form-tai-khoan');
    var hop = hopBao(form, hangNut(form));
    var nap = doc(KHOA_DN) || {};
    $('company-email').value = nap.email || '';
    $('company-password').value = nap.password || '';
    $('company-confirm-password').value = nap.password || '';
    veDoManh($('company-password').value);

    // Trạng thái "trùng khớp" bên dưới ô nhập lại
    var dong = $('company-confirm-password').parentNode.nextElementSibling;
    function veKhop() {
      var mk = $('company-password').value, nl = $('company-confirm-password').value;
      if (!dong) return;
      dong.classList.toggle('hidden', !nl);
      var ok = mk === nl;
      dong.classList.toggle('text-tertiary', ok);
      dong.classList.toggle('text-error', !ok);
      dong.lastElementChild.textContent = ok ? 'Mật khẩu trùng khớp' : 'Mật khẩu chưa khớp';
      dong.firstElementChild.textContent = ok ? 'task_alt' : 'cancel';
      dong.firstElementChild.classList.toggle('text-tertiary', ok);
      dong.firstElementChild.classList.toggle('text-error', !ok);
    }
    veKhop();
    $('company-password').addEventListener('input', function () { veDoManh(this.value); veKhop(); });
    $('company-confirm-password').addEventListener('input', veKhop);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var email = $('company-email').value.trim().toLowerCase();
      var mk = $('company-password').value;
      if (!A.laEmail(email)) return bao(hop, 'loi', 'Nhập email doanh nghiệp hợp lệ.');
      if (/@(gm\.)?uit\.edu\.vn$/i.test(email)) return bao(hop, 'loi', 'Email UIT dành cho Sinh viên / Giảng viên. Doanh nghiệp dùng email của công ty.');
      if (!A.doManhMatKhau(mk).dat) return bao(hop, 'loi', 'Mật khẩu cần ít nhất 8 ký tự, có chữ hoa, chữ thường, chữ số và ký tự đặc biệt.');
      if (mk !== $('company-confirm-password').value) return bao(hop, 'loi', 'Mật khẩu nhập lại chưa khớp.');
      nap.email = email;
      nap.password = mk;
      ghi(KHOA_DN, nap);
      window.location.href = '10_dang-ky-dn-b2-thong-tin.html?role=dn';
    });
  }

  // ======================= DN trang 10: thông tin doanh nghiệp =======================
  function trangDn2() {
    var form = $('org-registration-form');
    var nap = doc(KHOA_DN);
    if (!nap || !nap.email) { window.location.replace('09_dang-ky-dn-b1-tai-khoan.html?role=dn'); return; }
    var hop = hopBao(form, hangNut(form));
    $('company-name').value = nap.companyName || '';
    $('tax-code').value = nap.taxCode || '';
    $('company-website').value = nap.website || '';
    $('headquarter-address').value = nap.address || '';
    $('company-bio').value = nap.description || '';
    $('char-counter').textContent = $('company-bio').value.length + '/500';
    if (nap.industry) {
      Array.prototype.forEach.call($('industry-sector').options, function (o) { if (o.text === nap.industry) o.selected = true; });
    }
    // Logo chưa lưu được lúc đăng ký (tải sau ở hồ sơ): ẩn ô tải để không gây hiểu nhầm
    var oLogo = $('drop-zone');
    if (oLogo) {
      var khung = oLogo.parentNode;
      oLogo.classList.add('hidden');
      var ghiChu = document.createElement('p');
      ghiChu.className = 'text-[12px] text-on-surface-variant';
      ghiChu.textContent = 'Logo doanh nghiệp được tải lên ở màn Hồ sơ doanh nghiệp sau khi đăng nhập.';
      khung.appendChild(ghiChu);
    }

    function luu() {
      var sel = $('industry-sector');
      nap.companyName = $('company-name').value.trim();
      nap.taxCode = $('tax-code').value.trim();
      nap.website = $('company-website').value.trim();
      nap.address = $('headquarter-address').value.trim();
      nap.description = $('company-bio').value.trim();
      nap.industry = sel.value ? sel.options[sel.selectedIndex].text.trim() : '';
      ghi(KHOA_DN, nap);
    }
    // Nút "Quay lại" cũng giữ lại những gì đã nhập
    form.querySelectorAll('[data-path="dang-ky-dn-1"]').forEach(function (b) { b.addEventListener('click', luu); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      luu();
      if (nap.companyName.length < 3) return bao(hop, 'loi', 'Tên doanh nghiệp cần ít nhất 3 ký tự.');
      if (!/^(\d{10}(-\d{3})?|\d{13})$/.test(nap.taxCode)) return bao(hop, 'loi', 'Mã số thuế gồm 10 chữ số (hoặc 10 số-3 số chi nhánh, hoặc 13 số).');
      if (nap.website && !/^https?:\/\/\S+$/i.test(nap.website)) return bao(hop, 'loi', 'Website phải bắt đầu bằng http:// hoặc https://.');
      bao(hop);
      window.location.href = '11_dang-ky-dn-b3-giay-to-xac-minh.html?role=dn';
    });
  }

  // ======================= DN trang 11: xác nhận và gửi đăng ký =======================
  function trangDn3() {
    var form = $('verification-form');
    var nap = doc(KHOA_DN);
    if (!nap || !nap.email) { window.location.replace('09_dang-ky-dn-b1-tai-khoan.html?role=dn'); return; }
    if (!nap.taxCode) { window.location.replace('10_dang-ky-dn-b2-thong-tin.html?role=dn'); return; }
    var hop = hopBao(form, hangNut(form));
    var nut = form.querySelector('button[type="submit"]');

    // Giấy phép tải sau khi đăng nhập: ẩn khối tải tệp, thay bằng giải thích
    an(form.children[0]);
    an($('file-preview-card'));
    var tb = document.createElement('div');
    tb.className = 'rounded-xl border border-blue-200 bg-blue-50 p-4 text-[13px] leading-[1.6] text-blue-900 space-y-1.5';
    tb.innerHTML = '<div class="flex items-center gap-2 font-semibold"><span class="material-symbols-outlined text-[18px]">info</span>Giấy phép kinh doanh tải lên sau</div>' +
      '<p>Bạn không cần tải giấy phép ở bước này. Sau khi xác thực email và đăng nhập, hãy vào <strong>Hồ sơ doanh nghiệp → Giấy tờ xác minh</strong> để tải Giấy phép ĐKKD; Ban quản trị sẽ duyệt trong 1–3 ngày làm việc và cấp dấu xác minh.</p>' +
      '<p>Trước khi được xác minh, bạn vẫn đăng nhập và xem Bàn làm việc, nhưng chưa đăng được bài toán R&amp;D và học bổng.</p>';
    form.insertBefore(tb, form.children[0]);
    var tomTat = document.createElement('dl');
    tomTat.className = 'rounded-xl bg-surface-container-low p-4 text-[13px] grid grid-cols-[110px_1fr] gap-x-3 gap-y-1';
    function dong(k, v) {
      var dt = document.createElement('dt'); dt.className = 'text-on-surface-variant'; dt.textContent = k;
      var dd = document.createElement('dd'); dd.className = 'font-medium text-on-surface break-words'; dd.textContent = v || '—';
      tomTat.appendChild(dt); tomTat.appendChild(dd);
    }
    dong('Email đăng nhập', nap.email);
    dong('Doanh nghiệp', nap.companyName);
    dong('Mã số thuế', nap.taxCode);
    dong('Lĩnh vực', nap.industry);
    dong('Địa chỉ', nap.address);
    form.insertBefore(tomTat, tb.nextSibling);

    $('agreement-checkbox').checked = false;
    if (nut) {
      nut.dataset.chuGoc = '';
      nut.innerHTML = 'Đăng ký & gửi mã xác thực email<span class="material-symbols-outlined text-[18px]">arrow_forward</span>';
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!$('agreement-checkbox').checked) return bao(hop, 'loi', 'Bạn cần cam kết thông tin chính xác và đồng ý quy chế để tiếp tục.');
      bao(hop);
      nutBan(nut, true, 'Đang tạo tài khoản...');
      goi('', { json: {
        role: 'business', email: nap.email, password: nap.password, termsAccepted: true,
        companyName: nap.companyName, taxCode: nap.taxCode, website: nap.website,
        industry: nap.industry, address: nap.address, description: nap.description
      } }).then(function (d) {
        ghi(KHOA, { role: 'business', email: d.email, guiLuc: Date.now(), choGuiLai: d.resendAfter || 60 });
        ghi(KHOA_DN, null); // xóa mật khẩu khỏi sessionStorage ngay khi tài khoản đã tạo
        window.location.href = '12_dang-ky-dn-b4-xac-thuc-email.html?role=dn';
      }, function (err) {
        nutBan(nut, false);
        bao(hop, 'loi', err.message);
      });
    });
  }

  // ======================= DN trang 12: nhập mã =======================
  function trangDn4() {
    var tt = doc(KHOA);
    if (!tt || tt.role !== 'business') { window.location.replace('09_dang-ky-dn-b1-tai-khoan.html?role=dn'); return; }
    var cont = $('otp-container');
    var oMa = Array.prototype.slice.call(cont.querySelectorAll('input'));
    khoiTaoOMa(oMa);
    oMa[0].focus();
    var goc = cont.parentNode;
    var hop = document.createElement('div');
    hop.className = 'hidden';
    goc.appendChild(hop);
    var nut = $('dk-xac-nhan');

    document.querySelectorAll('main p').forEach(function (p) {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.textContent.trim())) p.textContent = tt.email;
    });
    // "Sửa email" quay lại bước nhập tài khoản
    document.querySelectorAll('main button').forEach(function (b) {
      if (b.querySelector('.material-symbols-outlined') && b.querySelector('.material-symbols-outlined').textContent.trim() === 'edit') {
        b.addEventListener('click', function () { window.location.href = '09_dang-ky-dn-b1-tai-khoan.html?role=dn'; });
      }
    });

    var nutLai = $('resend-btn'), dongHo = $('countdown-timer');
    var dem = boDem(function (con) {
      if (con > 0) {
        nutLai.disabled = true;
        dongHo.textContent = '(' + con + 's)';
        nutLai.classList.remove('text-secondary', 'font-semibold');
      } else {
        nutLai.disabled = false;
        dongHo.textContent = '';
        nutLai.classList.add('text-secondary', 'font-semibold');
      }
    });
    dem.bat();
    nutLai.addEventListener('click', function () {
      nutLai.disabled = true;
      guiLai(tt, hop).then(dem.bat);
    });
    nut.addEventListener('click', function () {
      xacThucMa(tt, docMa(oMa), hop, nut, function () {
        window.location.href = '13_dang-ky-dn-thanh-cong.html?role=dn';
      });
    });
    cont.addEventListener('keydown', function (e) { if (e.key === 'Enter') nut.click(); });
  }

  function khoiDong() {
    if (!A) return;
    if ($('studentRegistrationForm')) trangThongTin();
    else if ($('otpVerificationForm')) trangMaSv();
    else if ($('dn-form-tai-khoan')) trangDn1();
    else if ($('org-registration-form')) trangDn2();
    else if ($('verification-form')) trangDn3();
    else if ($('dk-xac-nhan')) trangDn4();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', khoiDong);
  else khoiDong();
})();
