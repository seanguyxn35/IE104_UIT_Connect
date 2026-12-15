// Mục "Học bổng & tài trợ" của trang công khai (index.html) cho người chưa đăng nhập.
// Cần dn-bai-toan-data.js, hoc-bong-data.js, auth.js, cong-khai.js nạp trước.
//   - Khách xem tự do: nhà tài trợ, mức, điều kiện, hạn nộp. Không có "Bạn đủ điều kiện" vì cần hồ sơ riêng.
//   - "Xem chi tiết" của khách đi qua màn đăng nhập UIT SSO, sau đó mở đúng suất đó trên trang Học bổng & tài trợ (?ma=).
//   - Đã đăng nhập: "Xem chi tiết" vào thẳng trang học bổng của vai trò, cũng kèm mã suất.
(function () {
  'use strict';

  var D = window.DnBaiToan;
  var H = window.HocBong;
  var C = window.CongKhai;
  var esc = D.escapeHtml;
  var $ = function (id) { return document.getElementById(id); };
  if (!$('tq-hb-ds')) return;

  var TRANG_HOC_BONG = {
    Student: 'pages/sv/10_hoc-bong-tai-tro.html',
    Lecturer: 'pages/gv/13_hoc-bong-tai-tro.html',
    Business: 'pages/dn/10_hoc-bong-tai-tro.html'
  };
  var NHAN_LOC = [
    ['', 'Tất cả'], ['Business', 'Doanh nghiệp'], ['University', 'Học bổng trường'],
    ['International', 'Trao đổi quốc tế'], ['Research_Fund', 'Quỹ đề tài']
  ];

  var tatCa = [];
  var NGUON_ICON = { University: 'school', International: 'public', Business: 'business' };

  // Đổi một chương trình từ /api/public/scholarships sang dạng hiển thị của trang này
  function tuApi(p) {
    var r = p.requirements, nam = [];
    if (r.minStudyYear != null || r.maxStudyYear != null) {
      for (var n = r.minStudyYear || 1; n <= (r.maxStudyYear || 4); n++) nam.push(n);
    }
    var logo = /^\/assets\/img\/([\w.-]+)$/.exec(p.provider.logoUrl || '');
    return {
      ma: p.code, loai: p.type, nguon: p.providerType, noiBat: p.featured, conLai: p.daysLeft,
      nhaTaiTro: { ten: p.provider.name, nganh: p.provider.industry || H.NGUON[p.providerType].ten, icon: NGUON_ICON[p.providerType], logo: logo ? logo[1] : undefined },
      tieuDe: p.title, moTa: p.description, soTien: p.amount, donVi: p.amountUnit,
      gpaToiThieu: r.minGpa, drlToiThieu: r.minTrainingScore, nam: nam,
      khoa: r.faculties.length ? (r.faculties.length > 2 ? r.faculties.length + ' khoa' : r.faculties.map(function (k) { return k.replace(/^Khoa /, ''); }).join(' & ')) : 'Mọi khoa',
      ngoaiNgu: r.language || undefined
    };
  }
  var loc = '';
  var nguoiDung = null;

  function conNgay(ct) { return ct.conLai; }

  // Nổi bật trước, rồi hạn gần nhất
  function sapXep() { tatCa.sort(function (a, b) { return (b.noiBat ? 1 : 0) - (a.noiBat ? 1 : 0) || conNgay(a) - conNgay(b); }); }

  // Khách: Xem chi tiết → màn đăng nhập → sau khi đăng nhập mở đúng suất này (next có mã suất).
  // Đã đăng nhập: vào thẳng trang học bổng của vai trò, cũng kèm mã suất.
  function lienKetChiTiet(ct) {
    var ma = '?ma=' + encodeURIComponent(ct.ma);
    if (nguoiDung && TRANG_HOC_BONG[nguoiDung.role]) return C.GOC + TRANG_HOC_BONG[nguoiDung.role] + ma;
    return C.LINK.sso + '?next=' + encodeURIComponent('../sv/10_hoc-bong-tai-tro.html' + ma);
  }

  function dong(ct) {
    var nguon = H.NGUON[ct.nguon];
    var han = H.hanNop(ct);
    var gap = ct.conLai <= 14;
    return '<article class="bg-surface-container-lowest rounded-lg border ' + (ct.noiBat ? 'border-primary-container' : 'border-border-color') +
      ' p-5 flex flex-col sm:flex-row gap-4 sm:items-center hover:shadow-md transition-shadow">' +
      '<div class="flex gap-4 min-w-0 grow items-start sm:items-center">' + C.logo(ct.nhaTaiTro, 'size-12') +
      '<div class="min-w-0 grow space-y-1.5">' +
        '<div class="flex flex-wrap items-center gap-x-2 gap-y-1">' +
          '<span class="text-body-sm font-semibold text-text-main">' + esc(ct.nhaTaiTro.ten) + '</span>' +
          '<span class="text-body-xs text-text-secondary">' + esc(ct.nhaTaiTro.nganh) + '</span>' +
          '<span class="inline-flex items-center px-2 py-0.5 rounded-xl text-xs font-semibold border whitespace-nowrap ' + nguon.lop + '">' + esc(nguon.ten) + '</span>' +
          (ct.loai === 'Research_Fund' ? '<span class="inline-flex items-center px-2 py-0.5 rounded-xl text-xs font-semibold border whitespace-nowrap bg-amber-50 text-amber-800 border-amber-200">Quỹ đề tài</span>' : '') +
          (ct.noiBat ? '<span class="inline-flex items-center gap-1 text-xs font-semibold text-primary-container"><span class="material-symbols-outlined text-[14px]">star</span>Nổi bật</span>' : '') +
        '</div>' +
        '<h3 class="text-base font-semibold text-text-main leading-snug">' + esc(ct.tieuDe) + '</h3>' +
        (ct.moTa ? '<p class="text-body-sm text-text-secondary leading-relaxed">' + esc(ct.moTa) + '</p>' : '') +
        '<p class="text-body-sm text-text-secondary"><span class="font-semibold text-primary-container">' + esc(H.chuTien(ct)) + '</span>' +
          (H.dieuKien(ct).length ? ' &nbsp;·&nbsp; ' + H.dieuKien(ct).map(esc).join(' &nbsp;·&nbsp; ') : '') + '</p>' +
      '</div></div>' +
      '<div class="sm:text-right shrink-0 space-y-2 sm:w-56">' +
        '<p class="text-body-xs whitespace-nowrap ' + (gap ? 'text-amber-800 font-semibold' : 'text-text-secondary') + ' flex sm:justify-end items-center gap-1">' +
          '<span class="material-symbols-outlined text-[16px]">schedule</span>Hạn ' + esc(H.dinhDangNgay(han)) + ' · còn ' + ct.conLai + ' ngày</p>' +
        '<a class="inline-flex w-full whitespace-nowrap h-9 px-3 rounded border border-primary-container text-primary-container hover:bg-brand-light text-body-sm font-semibold items-center justify-center gap-1" href="' + esc(lienKetChiTiet(ct)) + '">' +
          'Xem chi tiết<span class="material-symbols-outlined text-[16px]">arrow_forward</span></a>' +
      '</div>' +
    '</article>';
  }

  function veLoc() {
    $('tq-hb-loc').innerHTML = NHAN_LOC.map(function (n) {
      var so = tatCa.filter(function (ct) { return !n[0] || H.nhom(ct) === n[0]; }).length;
      var chon = loc === n[0];
      return '<button class="h-9 px-3 rounded-full border text-body-sm font-semibold ' +
        (chon ? 'bg-primary-container border-primary-container text-white' : 'bg-surface-container-lowest border-border-color text-text-secondary hover:border-primary-container hover:text-primary-container') +
        '" type="button" data-loc="' + n[0] + '" aria-pressed="' + chon + '">' + esc(n[1]) + ' <span class="' + (chon ? 'text-white/80' : 'text-text-secondary') + ' font-normal">' + so + '</span></button>';
    }).join('');
  }

  function ve() {
    var ds = tatCa.filter(function (ct) { return !loc || H.nhom(ct) === loc; });
    $('tq-hb-ds').innerHTML = ds.map(dong).join('');
    $('tq-hb-rong').classList.toggle('hidden', ds.length > 0);
    veLoc();
  }

  $('tq-hb-loc').addEventListener('click', function (e) {
    var nut = e.target.closest('[data-loc]');
    if (!nut) return;
    loc = nut.getAttribute('data-loc');
    ve();
  });

  // Nút đăng nhập ở cột trái cũng đi thẳng tới trang học bổng sau khi đăng nhập
  var dn = $('tq-hb-dang-nhap');
  if (dn) dn.href = C.LINK.sso + '?next=' + encodeURIComponent('../sv/10_hoc-bong-tai-tro.html');

  // Dữ liệu thật từ máy chủ; không có máy chủ (mở bằng tệp, GitHub Pages) hoặc chưa có chương trình thì dùng dữ liệu mẫu
  function dungDuLieuMau() { tatCa = H.MAU.slice(); }
  function taiDuLieu() {
    if (!/^https?:$/.test(window.location.protocol)) { dungDuLieuMau(); return Promise.resolve(); }
    return fetch('/api/public/scholarships').then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (d) {
      if (!d.programs || !d.programs.length) throw new Error('rỗng');
      tatCa = d.programs.map(tuApi);
      var chip = $('tq-hb-nguon');
      if (chip) chip.classList.add('hidden');
    }).catch(dungDuLieuMau);
  }

  // Biết người dùng đã đăng nhập chưa rồi vẽ lại để đổi nút ứng tuyển cho đúng vai trò
  var daTai = taiDuLieu().then(function () { sapXep(); ve(); });
  C.veTaiKhoan().then(function (user) {
    if (!user) return;
    nguoiDung = user;
    daTai.then(ve);
    var cot = $('tq-hb-cta-khach');
    if (cot) cot.classList.add('hidden');
  });
})();
