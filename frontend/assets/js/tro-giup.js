// Trang Trợ giúp & Hỗ trợ (pages/khach/02): ô tìm câu hỏi và link về trang theo vai trò khi đã đăng nhập.
(function () {
  'use strict';

  function chuan(s) {
    return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  }

  var o = document.getElementById('tg-tim');
  function loc() {
    var q = chuan(o.value.trim());
    var tong = 0;
    document.querySelectorAll('.tg-nhom').forEach(function (nhom) {
      var tenKhop = chuan(nhom.querySelector('h2').textContent).indexOf(q) >= 0;
      var so = 0;
      nhom.querySelectorAll('.tg-muc').forEach(function (muc) {
        muc.hidden = !tenKhop && chuan(muc.textContent).indexOf(q) < 0;
        if (!muc.hidden) so++;
      });
      nhom.hidden = !so;
      tong += so;
    });
    document.getElementById('tg-trong').hidden = tong > 0;
  }
  o.addEventListener('input', loc);
  // Bấm mục ở menu / footer khi đang lọc thì bỏ lọc, nếu không mục đích có thể đang bị ẩn
  window.addEventListener('hashchange', function () {
    o.value = '';
    loc();
    var dich = document.getElementById(location.hash.slice(1));
    if (dich) dich.scrollIntoView();
  });

  var A = window.UitAuth;
  A.layPhien().then(function (kq) {
    var v = kq.user && A.VAI_TRO[kq.user.role];
    if (!v || !v.trangChu) return;
    document.querySelectorAll('[data-ve-trang]').forEach(function (a) { a.href = '../' + v.trangChu; });
  }, function () {});
})();
