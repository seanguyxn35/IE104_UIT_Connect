// Cài đặt tài khoản (SV-11, DN-12): đổi mật khẩu và bật / tắt từng loại thông báo (nối /api/account/*).
// Gốc hiển thị: <main id="tk-goc">. Không có máy chủ (file://, GitHub Pages): báo rõ chưa lưu được.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var API = '/api/account';

  function goi(url, tuyChon) {
    tuyChon = tuyChon || {};
    tuyChon.credentials = 'same-origin';
    if (tuyChon.json !== undefined) { tuyChon.body = JSON.stringify(tuyChon.json); tuyChon.headers = { 'Content-Type': 'application/json' }; delete tuyChon.json; }
    if (!/^https?:$/.test(location.protocol)) {
      var e0 = new Error('Trang đang mở trực tiếp từ tệp nên chưa lưu được. Hãy mở qua máy chủ (http://localhost:3000).'); e0.status = 0; return Promise.reject(e0);
    }
    return fetch(url, tuyChon).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) {
        if (!res.ok) { var e = new Error(d.message || 'Máy chủ trả lỗi ' + res.status); e.status = res.status; e.code = d.code; throw e; }
        return d;
      });
    }, function () { var e = new Error('Không kết nối được máy chủ.'); e.status = 0; throw e; });
  }

  function thongBao(noiDung, loi) {
    var t = document.createElement('div');
    t.setAttribute('role', loi ? 'alert' : 'status');
    t.className = 'fixed bottom-6 left-1/2 -translate-x-1/2 z-[60] max-w-[90vw] rounded-lg px-4 py-3 text-sm shadow-lg ' + (loi ? 'bg-red-600 text-white' : 'bg-slate-900 text-white');
    t.textContent = noiDung; document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, loi ? 6000 : 3500);
  }

  // ---------- Đổi mật khẩu ----------
  var YEU_CAU = {
    len: function (m) { return m.length >= 8; },
    case: function (m) { return /[a-z]/.test(m) && /[A-Z]/.test(m); },
    num: function (m) { return /\d/.test(m); },
    sym: function (m) { return /[^A-Za-z0-9]/.test(m); }
  };
  var MUC = [['', 'bg-slate-200', 'text-slate-400'], ['Yếu', 'bg-red-500', 'text-red-600'], ['Trung bình', 'bg-amber-500', 'text-amber-600'], ['Khá', 'bg-lime-500', 'text-lime-600'], ['Mạnh', 'bg-emerald-500', 'text-emerald-600']];

  function capNhatDoManh() {
    var m = $('tk-moi').value, dat = 0;
    Object.keys(YEU_CAU).forEach(function (k) {
      var ok = YEU_CAU[k](m); if (ok) dat++;
      var dong = document.querySelector('[data-yc="' + k + '"]');
      dong.className = 'flex items-center gap-1.5 text-xs font-medium ' + (ok ? 'text-emerald-600' : 'text-slate-400');
      dong.querySelector('.material-symbols-outlined').textContent = ok ? 'check_circle' : 'radio_button_unchecked';
    });
    var muc = m ? MUC[dat] : MUC[0];
    $('tk-do-manh-nhan').textContent = m ? muc[0] : '';
    $('tk-do-manh-nhan').className = 'font-semibold ' + muc[2];
    Array.prototype.forEach.call(document.querySelectorAll('#tk-thanh-manh > div'), function (o, i) { o.className = 'h-full rounded-xl ' + (m && i < dat ? muc[1] : 'bg-slate-200'); });
    var nl = $('tk-nhap-lai').value, kh = $('tk-khop');
    kh.hidden = !nl;
    if (nl) { var khop = nl === m; kh.className = 'flex items-center gap-1.5 text-xs font-medium ' + (khop ? 'text-emerald-600' : 'text-red-600'); kh.lastElementChild.textContent = khop ? 'Mật khẩu khớp' : 'Mật khẩu chưa khớp'; kh.firstElementChild.textContent = khop ? 'check' : 'close'; }
  }
  function loiMk(nd) { var o = $('tk-loi'); o.textContent = nd || ''; o.hidden = !nd; }

  // Bắt gõ tay: giá trị do tự điền (Google), dán, kéo thả, hoàn tác bị xóa, để nút mắt không lộ mật khẩu đã lưu.
  // Chỉ là rào ở giao diện. Phải đăng ký trước capNhatDoManh.
  var O_MK = ['tk-cu', 'tk-moi', 'tk-nhap-lai'], daGo = {};
  var GO_TAY = /^(insertText|insertCompositionText|delete)/;
  function chiGoTay(id) { if ($(id).value !== (daGo[id] || '')) $(id).value = daGo[id] = ''; }
  function xoaForm() { $('tk-doi-mk').reset(); daGo = {}; capNhatDoManh(); }
  O_MK.forEach(function (id) {
    $(id).addEventListener('beforeinput', function (e) {
      if (e.inputType === 'insertLineBreak') return; // Enter gửi form
      if (!GO_TAY.test(e.inputType)) return e.preventDefault();
      chiGoTay(id);
    });
    $(id).addEventListener('input', function (e) {
      if (GO_TAY.test(e.inputType || '')) daGo[id] = this.value; else this.value = daGo[id] = '';
    });
  });
  $('tk-moi').addEventListener('input', capNhatDoManh);
  $('tk-nhap-lai').addEventListener('input', capNhatDoManh);
  Array.prototype.forEach.call(document.querySelectorAll('[data-hien]'), function (n) {
    n.addEventListener('click', function () {
      var id = n.getAttribute('data-hien'), o = $(id), an = o.type === 'password';
      chiGoTay(id); capNhatDoManh();
      // Không dùng firstElementChild: ux-effects.js chèn span ripple vào đầu nút.
      o.type = an ? 'text' : 'password'; n.setAttribute('aria-pressed', an); n.querySelector('.material-symbols-outlined').textContent = an ? 'visibility_off' : 'visibility';
    });
  });
  $('tk-huy').addEventListener('click', function () { xoaForm(); loiMk(''); });
  $('tk-doi-mk').addEventListener('submit', function (e) {
    e.preventDefault(); loiMk('');
    O_MK.forEach(chiGoTay); capNhatDoManh();
    var cu = $('tk-cu').value, moi = $('tk-moi').value;
    if (!cu) return loiMk('Hãy nhập mật khẩu hiện tại.');
    if (!Object.keys(YEU_CAU).every(function (k) { return YEU_CAU[k](moi); })) return loiMk('Mật khẩu mới cần ít nhất 8 ký tự, có chữ hoa, chữ thường, chữ số và ký tự đặc biệt.');
    if (moi !== $('tk-nhap-lai').value) return loiMk('Mật khẩu xác nhận chưa khớp.');
    if (moi === cu) return loiMk('Mật khẩu mới phải khác mật khẩu hiện tại.');
    var nut = $('tk-gui'); nut.disabled = true;
    goi(API + '/password', { method: 'POST', json: { currentPassword: cu, newPassword: moi } }).then(function () {
      xoaForm(); thongBao('Đã đổi mật khẩu. Các thiết bị khác đã bị đăng xuất.');
    }).catch(function (er) { loiMk(er.message); }).then(function () { nut.disabled = false; });
  });

  // ---------- Thông báo ----------
  var cong = Array.prototype.slice.call(document.querySelectorAll('[data-loai]'));
  function datCong(o, bat) { o.checked = bat; }
  function veTrangThaiLuu(nd) { var s = $('tk-luu'); if (s) s.textContent = nd; }
  cong.forEach(function (o) {
    o.addEventListener('change', function () {
      var bat = o.checked; o.disabled = true; veTrangThaiLuu('Đang lưu...');
      goi(API + '/notifications', { method: 'PUT', json: { category: o.getAttribute('data-loai'), enabled: bat } }).then(function () {
        veTrangThaiLuu('Đã lưu tự động');
      }).catch(function (er) { datCong(o, !bat); veTrangThaiLuu('Chưa lưu được'); thongBao(er.message, true); }).then(function () { o.disabled = false; });
    });
  });

  // ---------- Tải cài đặt hiện tại ----------
  goi(API + '/settings').then(function (d) {
    if ($('tk-email')) $('tk-email').textContent = d.email;
    cong.forEach(function (o) { var v = d.notifications[o.getAttribute('data-loai')]; datCong(o, v !== false); o.disabled = false; });
    veTrangThaiLuu('Thay đổi được lưu tự động');
  }).catch(function (er) {
    veTrangThaiLuu('Không tải được cài đặt');
    if (er.status !== 401) thongBao(er.message, true);
  });
  capNhatDoManh();
})();
