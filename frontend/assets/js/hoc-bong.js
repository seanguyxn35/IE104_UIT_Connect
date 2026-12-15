// SV-10 Học bổng & tài trợ: lấy chương trình thật từ /api/student-scholarships, lọc, xem chi tiết, ứng tuyển kèm CV, rút đơn.
// Điều kiện "Bạn đủ điều kiện" do máy chủ tính (không gửi GPA / ĐRL của SV về trình duyệt).
// Trang công khai dẫn tới đúng một chương trình qua ?ma=<mã>: mở luôn hộp chi tiết của chương trình đó.
(function () {
  'use strict';
  var API = '/api/student-scholarships';
  var $ = function (id) { return document.getElementById(id); };
  var oTim = $('hb-tim'), oNam = $('hb-nam'), oGia = $('hb-gia'), oLoai = $('hb-loai'), oHan = $('hb-han');
  var ds = $('hb-ds'), trong = $('hb-trong'), dem = $('hb-dem'), noiBat = $('hb-noi-bat');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-tab]'));
  var vachChon = tabs[0].querySelector('[data-vach]');
  var tab = 'hoc-bong';
  var chuongTrinh = [], donCuaToi = [], loi = '';

  var DON_VI = { Per_Slot: '/ suất', Per_Year: '/ năm', Max_Per_Project: '/ đề tài', Total: 'tổng' };
  var NGUON = {
    Business: { ten: 'Doanh nghiệp', lop: 'bg-blue-50 text-blue-700', loc: 'doanh-nghiep' },
    University: { ten: 'Học bổng trường', lop: 'bg-emerald-50 text-emerald-800', loc: 'truong' },
    International: { ten: 'Trao đổi quốc tế', lop: 'bg-violet-50 text-violet-800', loc: 'quoc-te' }
  };
  var TRANG_THAI_DON = {
    Submitted: { ten: 'Đã nộp', lop: 'bg-blue-50 text-blue-700' },
    Under_Review: { ten: 'Đang xem xét', lop: 'bg-amber-100 text-amber-900' },
    Awarded: { ten: 'Đã được chấp nhận', lop: 'bg-emerald-50 text-emerald-800' },
    Rejected: { ten: 'Không được chọn', lop: 'bg-slate-100 text-slate-700' },
    Withdrawn: { ten: 'Đã rút', lop: 'bg-slate-100 text-slate-700' }
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function tachTu(text) {
    return String(text).normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  }
  function ngay(iso) { return iso.split('-').reverse().join('/'); }
  function tien(ct) {
    var s = ct.amount.toLocaleString('vi-VN') + ' đ';
    return ct.amountUnit === 'Max_Per_Project' ? 'Tối đa ' + s + ' ' + DON_VI.Max_Per_Project : s + ' ' + DON_VI[ct.amountUnit];
  }
  function chipNam(r) {
    if (r.minStudyYear == null && r.maxStudyYear == null) return '';
    if (r.minStudyYear != null && r.maxStudyYear != null) return r.minStudyYear === r.maxStudyYear ? 'Năm ' + r.minStudyYear : 'Năm ' + r.minStudyYear + '–' + r.maxStudyYear;
    return r.minStudyYear != null ? 'Từ năm ' + r.minStudyYear : 'Đến năm ' + r.maxStudyYear;
  }
  // Các điều kiện dạng chip ngắn cho thẻ
  function chipDieuKien(ct) {
    var r = ct.requirements, c = [];
    if (r.minGpa != null) c.push('GPA ≥ ' + r.minGpa);
    if (r.minTrainingScore != null) c.push('ĐRL ≥ ' + r.minTrainingScore);
    if (chipNam(r)) c.push(chipNam(r));
    if (r.language) c.push(r.language);
    c.push(r.faculties.length ? r.faculties.length > 2 ? r.faculties.length + ' khoa' : r.faculties.map(function (k) { return k.replace(/^Khoa /, ''); }).join(' & ') : 'Mọi khoa');
    return c;
  }
  function hanChip(ct) {
    var n = ct.daysLeft;
    var lop = n <= 10 ? 'bg-amber-100 text-amber-900' : 'bg-surface-container-high text-on-surface-variant';
    return '<span class="px-2 py-0.5 rounded-xl ' + lop + ' font-label-sm text-label-sm font-semibold">' + (n === 0 ? 'Hạn hôm nay' : 'Còn ' + n + ' ngày') + '</span>';
  }

  // Logo đúng nhà tài trợ: ảnh logo của doanh nghiệp nếu có, không thì chữ cái đầu (doanh nghiệp) hoặc biểu tượng trường
  function logo(p, kich) {
    kich = kich || 'w-12 h-12';
    var url = p.logoUrl && /^\/assets\/img\/[\w.-]+$/.test(p.logoUrl) ? '../..' + p.logoUrl : '';
    if (url) return '<img src="' + esc(url) + '" alt="Logo ' + esc(p.name) + '" class="' + kich + ' rounded-lg object-cover flex-shrink-0 border border-slate-100">';
    if (!p.isBusiness) return '<div class="' + kich + ' rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0"><span class="material-symbols-outlined text-[24px]">school</span></div>';
    return '<div class="' + kich + ' rounded-lg bg-brand-light-blue text-primary flex items-center justify-center flex-shrink-0 font-bold text-lg" aria-hidden="true">' + esc(p.name.trim().charAt(0).toUpperCase()) + '</div>';
  }

  function trangThaiDuDieuKien(ct) {
    if (ct.application) {
      var t = TRANG_THAI_DON[ct.application.status];
      return '<div class="flex items-center gap-1.5 text-primary font-title-md text-title-md pt-space-xs"><span class="material-symbols-outlined text-[18px]">task_alt</span><span>' + t.ten + '</span></div>';
    }
    if (ct.eligibility.eligible) return '<div class="flex items-center gap-1.5 text-emerald-700 font-title-md text-title-md pt-space-xs"><span class="material-symbols-outlined text-[18px]">check_circle</span><span>Bạn đủ điều kiện</span></div>';
    return '<div class="flex items-start gap-1.5 text-amber-800 font-body-sm text-body-sm pt-space-xs"><span class="material-symbols-outlined text-[18px] shrink-0">info</span><span>Chưa đủ điều kiện: ' + esc(ct.eligibility.reasons.join('; ')) + '</span></div>';
  }

  function theChuongTrinh(ct) {
    var nguon = NGUON[ct.providerType];
    var nut = ct.application ? 'Xem đơn đã nộp' : 'Xem chi tiết';
    return '<article data-ma="' + esc(ct.code) + '" class="bg-surface-container-lowest rounded-xl p-space-lg shadow-xs hover:-translate-y-1 hover:shadow-md transition flex flex-col justify-between h-full group">' +
      '<div class="flex flex-col gap-space-md">' +
      '<div class="flex items-start justify-between gap-space-sm"><div class="flex items-center gap-space-sm min-w-0">' + logo(ct.provider) +
      '<div class="flex flex-col min-w-0"><span class="font-title-md text-title-md text-on-surface truncate">' + esc(ct.provider.name) + '</span>' +
      '<span class="font-label-sm text-label-sm text-text-muted truncate">' + esc(ct.provider.industry || nguon.ten) + '</span></div></div>' +
      '<span class="px-2.5 py-1 rounded-xl ' + nguon.lop + ' font-label-sm text-label-sm font-semibold flex-shrink-0">' + (ct.type === 'Research_Fund' ? 'Quỹ đề tài' : nguon.ten) + '</span></div>' +
      '<h3 class="font-headline-sm text-headline-sm text-brand-hero-dark line-clamp-2">' + esc(ct.title) + '</h3>' +
      '<p class="font-body-sm text-body-sm text-text-muted line-clamp-2">' + esc(ct.description || '') + '</p>' +
      '<div class="text-primary font-headline-md text-headline-md font-semibold">' + esc(tien(ct)) + '</div>' +
      '<div class="flex flex-wrap gap-1.5">' + chipDieuKien(ct).map(function (c) { return '<span class="px-2.5 py-1 rounded-xl bg-surface-container-low text-on-surface-variant font-code-sm text-code-sm">' + esc(c) + '</span>'; }).join('') + '</div>' +
      trangThaiDuDieuKien(ct) +
      '<div class="flex items-center justify-between text-body-sm font-body-sm text-text-muted pt-space-xs"><div class="flex items-center gap-1"><span class="material-symbols-outlined text-[16px]">calendar_today</span><span>Hạn: ' + ngay(ct.deadline) + '</span></div>' + hanChip(ct) + '</div>' +
      '</div>' +
      '<div class="pt-space-lg mt-space-md"><button data-xem="' + esc(ct.code) + '" class="w-full h-10 rounded-xl bg-primary-container text-on-primary font-title-md text-title-md hover:bg-brand-navy-dark transition-colors flex items-center justify-center gap-1 shadow-xs" type="button"><span>' + nut + '</span><span class="material-symbols-outlined text-[18px]">arrow_outward</span></button></div>' +
      '</article>';
  }

  function theDon(d) {
    var ct = d.program, t = TRANG_THAI_DON[d.status], coRut = d.status === 'Submitted' || d.status === 'Under_Review';
    return '<article data-ma="' + esc(ct.code) + '" class="bg-surface-container-lowest rounded-xl p-space-lg shadow-xs flex flex-col justify-between h-full">' +
      '<div class="flex flex-col gap-space-md"><div class="flex items-start justify-between gap-space-sm"><div class="flex items-center gap-space-sm min-w-0">' + logo(ct.provider) +
      '<div class="flex flex-col min-w-0"><span class="font-title-md text-title-md text-on-surface truncate">' + esc(ct.provider.name) + '</span><span class="font-label-sm text-label-sm text-text-muted">Nộp ngày ' + ngay(d.appliedAt.slice(0, 10)) + '</span></div></div>' +
      '<span class="px-2.5 py-1 rounded-xl ' + t.lop + ' font-label-sm text-label-sm font-semibold flex-shrink-0">' + t.ten + '</span></div>' +
      '<h3 class="font-headline-sm text-headline-sm text-brand-hero-dark line-clamp-2">' + esc(ct.title) + '</h3>' +
      (d.proposalTitle ? '<p class="font-body-sm text-body-sm text-on-surface-variant">Đề tài: ' + esc(d.proposalTitle) + '</p>' : '') +
      '<p class="font-body-sm text-body-sm text-text-muted">' + (d.shareScores ? 'Đã gửi kèm GPA và điểm rèn luyện.' : 'Không gửi GPA / điểm rèn luyện.') + ' CV được chụp tại thời điểm nộp.</p></div>' +
      '<div class="flex items-center gap-space-sm pt-space-lg mt-space-md"><button data-xem="' + esc(ct.code) + '" class="flex-1 h-10 rounded-xl bg-surface-container-low hover:bg-surface-container text-primary font-title-md text-title-md transition-colors" type="button">Xem chương trình</button>' +
      (coRut ? '<button data-rut="' + d.id + '" class="h-10 px-space-lg rounded-xl border border-red-200 text-[#DC2626] hover:bg-red-50 font-title-md text-title-md transition-colors" type="button">Rút đơn</button>' : '') + '</div></article>';
  }

  // ---------- Lọc, sắp xếp, hiển thị ----------
  function thuocTab(ct, ten) {
    return ten === 'hoc-bong' ? ct.type === 'Scholarship' : ten === 'quy' ? ct.type === 'Research_Fund' : false;
  }
  function khop(ct) {
    var tuKhoa = tachTu(oTim.value);
    var tu = tachTu([ct.provider.name, ct.provider.industry, ct.title, ct.field, ct.description].join(' '));
    var r = ct.requirements, nam = Number(oNam.value);
    return tuKhoa.every(function (k) { return tu.some(function (t) { return t.indexOf(k) === 0; }); }) &&
      (!oLoai.value || NGUON[ct.providerType].loc === oLoai.value) &&
      (!nam || ((r.minStudyYear == null || nam >= r.minStudyYear) && (r.maxStudyYear == null || nam <= r.maxStudyYear))) &&
      (!oGia.value || ({ 'duoi-30': ct.amount < 30e6, '30-50': ct.amount >= 30e6 && ct.amount <= 50e6, 'tren-50': ct.amount > 50e6 })[oGia.value]);
  }

  function capNhatSoTab() {
    tabs.forEach(function (t) {
      var n = t.dataset.tab === 'da-ung-tuyen' ? donCuaToi.length : t.dataset.tab === 'chien-dich' ? 0 : chuongTrinh.filter(function (c) { return thuocTab(c, t.dataset.tab); }).length;
      t.querySelector('[data-so]').textContent = n;
    });
  }

  function hienTrong(tieuDe, goiY, coXoaLoc) {
    trong.classList.remove('hidden');
    $('hb-trong-tieu-de').textContent = tieuDe;
    $('hb-trong-goi-y').textContent = goiY || '';
    $('hb-trong-goi-y').classList.toggle('hidden', !goiY);
    $('hb-xoa-loc').classList.toggle('hidden', !coXoaLoc);
  }

  function veNoiBat() {
    var ct = chuongTrinh.filter(function (c) { return c.featured; })[0];
    var hien = tab === 'hoc-bong' || tab === 'quy';
    if (!ct || !hien || oTim.value || oLoai.value || oNam.value || oGia.value) { noiBat.classList.add('hidden'); return; }
    noiBat.classList.remove('hidden');
    noiBat.innerHTML = '<div class="w-full rounded-xl overflow-hidden bg-surface-container-lowest shadow-sm p-space-xl flex flex-col md:flex-row md:items-center gap-space-lg">' +
      logo(ct.provider, 'w-16 h-16') +
      '<div class="flex-1 min-w-0"><div class="flex flex-wrap items-center gap-space-xs mb-1"><span class="inline-flex items-center gap-1.5 px-space-sm py-1 rounded-xl bg-amber-100/90 text-amber-900 font-label-sm text-label-sm"><span class="w-2 h-2 rounded-xl bg-status-warning"></span>Nổi bật · Còn ' + ct.daysLeft + ' ngày</span>' +
      '<span class="px-space-sm py-1 rounded-xl bg-surface-container-low text-primary font-code-sm text-code-sm">Mã: ' + esc(ct.code) + '</span></div>' +
      '<h2 class="font-headline-lg text-headline-lg text-brand-hero-dark leading-tight">' + esc(ct.title) + '</h2>' +
      '<p class="font-body-lg text-body-lg text-on-surface-variant mt-1">' + esc(ct.provider.name) + ' · ' + esc(tien(ct)) + '</p></div>' +
      '<button data-xem="' + esc(ct.code) + '" class="h-10 px-space-xl rounded-xl bg-primary-container text-on-primary font-title-md text-title-md hover:bg-brand-navy-dark shadow-xs transition-colors flex items-center gap-space-xs justify-center" type="button"><span>Xem chi tiết</span><span class="material-symbols-outlined text-[18px]">arrow_forward</span></button></div>';
  }

  function ve() {
    capNhatSoTab();
    veNoiBat();
    trong.classList.add('hidden');
    var danhSach, html;
    if (loi) {
      ds.innerHTML = ''; dem.parentElement.classList.add('hidden');
      hienTrong('Không tải được học bổng', loi, false);
      return;
    }
    if (tab === 'chien-dich') {
      ds.innerHTML = ''; dem.parentElement.classList.add('hidden');
      hienTrong('Chưa có chiến dịch gây quỹ', 'Chiến dịch gây quỹ do nhóm sinh viên tạo sẽ hiện ở đây khi chức năng được mở.', false);
      return;
    }
    if (tab === 'da-ung-tuyen') {
      ds.innerHTML = donCuaToi.map(theDon).join('');
      dem.textContent = 'Bạn đã ứng tuyển ' + donCuaToi.length + ' chương trình';
      dem.parentElement.classList.toggle('hidden', !donCuaToi.length);
      if (!donCuaToi.length) hienTrong('Bạn chưa ứng tuyển chương trình nào', 'Chọn một học bổng ở tab "Học bổng" rồi bấm "Xem chi tiết" để ứng tuyển.', false);
      return;
    }
    var chieu = oHan.value === 'xa' ? -1 : 1;
    var trongTab = chuongTrinh.filter(function (c) { return thuocTab(c, tab); });
    danhSach = trongTab.filter(khop).sort(function (a, b) { return chieu * a.deadline.localeCompare(b.deadline); });
    html = danhSach.map(theChuongTrinh).join('');
    ds.innerHTML = html;
    dem.textContent = 'Hiển thị ' + danhSach.length + ' trên tổng số ' + trongTab.length + (tab === 'quy' ? ' quỹ tài trợ' : ' học bổng');
    dem.parentElement.classList.toggle('hidden', !danhSach.length);
    if (!danhSach.length) {
      if (trongTab.length) hienTrong('Không tìm thấy học bổng phù hợp', 'Thử từ khóa hoặc bộ lọc khác', true);
      else hienTrong('Chưa có chương trình nào đang mở', 'Các chương trình mới của doanh nghiệp sẽ hiện ở đây.', false);
    }
  }

  function chonTab(nut) {
    tab = nut.dataset.tab;
    tabs.forEach(function (t) {
      var chon = t === nut;
      t.setAttribute('aria-pressed', String(chon));
      t.classList.toggle('text-primary', chon);
      t.classList.toggle('text-text-muted', !chon);
      t.classList.toggle('hover:text-on-surface', !chon);
      var so = t.querySelector('[data-so]');
      ['bg-brand-light-blue', 'text-primary'].forEach(function (c) { so.classList.toggle(c, chon); });
      ['bg-surface-container-high', 'text-on-surface-variant'].forEach(function (c) { so.classList.toggle(c, !chon); });
    });
    nut.appendChild(vachChon);
    ve();
  }

  // ---------- Gọi API ----------
  function goi(duongDan, tuyChon) {
    tuyChon = tuyChon || {};
    tuyChon.credentials = 'same-origin';
    if (tuyChon.json !== undefined) {
      tuyChon.body = JSON.stringify(tuyChon.json);
      tuyChon.headers = { 'Content-Type': 'application/json' };
      delete tuyChon.json;
    }
    return fetch(duongDan, tuyChon).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) { var e = new Error(data.message || 'Máy chủ trả lỗi ' + res.status); e.status = res.status; e.code = data.code; throw e; }
        return data;
      });
    }, function () { var e = new Error('Không kết nối được máy chủ.'); e.status = 0; throw e; });
  }

  function tai() {
    if (!/^https?:$/.test(window.location.protocol)) {
      loi = 'Trang đang mở trực tiếp từ tệp. Hãy mở qua máy chủ (http://localhost:3000/pages/sv/10_hoc-bong-tai-tro.html).';
      ve();
      return Promise.resolve();
    }
    return Promise.all([goi(API), goi(API + '/applications')]).then(function (kq) {
      chuongTrinh = kq[0].programs;
      donCuaToi = kq[1].applications.filter(function (d) { return d.status !== 'Withdrawn'; });
      loi = '';
    }).catch(function (e) {
      loi = e.status === 404 ? 'Máy chủ chưa có API học bổng.' : e.message;
    }).then(ve);
  }

  // ---------- Hộp thoại chi tiết và ứng tuyển ----------
  var hop = document.createElement('div');
  hop.className = 'fixed inset-0 z-50 hidden items-center justify-center p-4 bg-slate-900/40';
  hop.innerHTML = '<div class="absolute inset-0" data-dong></div><div class="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-xl shadow-md p-6" role="dialog" aria-modal="true" aria-labelledby="hb-hop-tieu-de" id="hb-hop"></div>';
  document.body.appendChild(hop);
  var noiDungHop = hop.querySelector('#hb-hop');
  var nutMo = null;

  function moHop(html) {
    noiDungHop.innerHTML = html;
    hop.classList.remove('hidden'); hop.classList.add('flex');
    noiDungHop.scrollTop = 0;
    var dau = noiDungHop.querySelector('[data-dong]'); if (dau) dau.focus();
  }
  function dongHop() {
    hop.classList.add('hidden'); hop.classList.remove('flex');
    if (nutMo && document.body.contains(nutMo)) nutMo.focus();
  }
  hop.addEventListener('click', function (e) { if (e.target.closest('[data-dong]')) dongHop(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !hop.classList.contains('hidden')) dongHop(); });

  function dongNut() { return '<button type="button" data-dong aria-label="Đóng" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100"><span class="material-symbols-outlined text-[20px]">close</span></button>'; }

  function dongDieuKien(ten, giaTri) { return '<li class="flex gap-2"><span class="material-symbols-outlined text-[18px] text-primary shrink-0">check</span><span><b>' + ten + ':</b> ' + esc(giaTri) + '</span></li>'; }

  function moChiTiet(code) {
    return goi(API + '/' + encodeURIComponent(code)).then(function (ct) {
      var r = ct.requirements, dk = [];
      if (r.minGpa != null) dk.push(dongDieuKien('GPA', 'tối thiểu ' + r.minGpa));
      if (r.minTrainingScore != null) dk.push(dongDieuKien('Điểm rèn luyện', 'tối thiểu ' + r.minTrainingScore));
      if (chipNam(r)) dk.push(dongDieuKien('Năm học', chipNam(r).toLowerCase()));
      dk.push(dongDieuKien('Khoa', r.faculties.length ? r.faculties.join(', ') : 'mọi khoa'));
      if (r.language) dk.push(dongDieuKien('Ngoại ngữ', r.language));
      if (r.other) dk.push(dongDieuKien('Khác', r.other));
      var daNop = ct.application;
      var hanhDong;
      if (daNop) {
        hanhDong = '<div class="rounded-lg bg-blue-50 text-blue-800 p-3 text-sm">Bạn đã ứng tuyển chương trình này (' + TRANG_THAI_DON[daNop.status].ten + ', ' + ngay(daNop.appliedAt.slice(0, 10)) + '). Nhà tài trợ nhận bản CV bạn đã gửi tại thời điểm nộp.</div>';
      } else if (!ct.open) {
        hanhDong = '<div class="rounded-lg bg-slate-100 text-slate-700 p-3 text-sm">Chương trình đã đóng nhận đơn.</div>';
      } else if (!ct.eligibility.eligible) {
        hanhDong = '<div class="rounded-lg bg-amber-50 text-amber-900 p-3 text-sm">Bạn chưa đủ điều kiện: ' + esc(ct.eligibility.reasons.join('; ')) + '. Cập nhật hồ sơ ở <a class="underline" href="04_ho-so-nang-luc-cv.html">Hồ sơ năng lực & CV</a> nếu thông tin chưa đúng.</div>';
      } else {
        hanhDong = '<button type="button" data-ung-tuyen class="h-11 px-space-xl rounded-xl bg-primary-container text-on-primary font-title-md text-title-md hover:bg-brand-navy-dark shadow-xs transition-colors">Ứng tuyển bằng CV của tôi</button>';
      }
      moHop('<div class="flex items-start justify-between gap-3"><div class="flex items-center gap-3 min-w-0">' + logo(ct.provider, 'w-14 h-14') +
        '<div class="min-w-0"><p class="text-sm text-slate-500">' + esc(ct.provider.name) + (ct.provider.industry ? ' · ' + esc(ct.provider.industry) : '') + '</p><h2 id="hb-hop-tieu-de" class="font-headline-sm text-headline-sm text-brand-hero-dark">' + esc(ct.title) + '</h2></div></div>' + dongNut() + '</div>' +
        '<div class="mt-4 flex flex-wrap items-center gap-2"><span class="px-2.5 py-1 rounded-xl ' + NGUON[ct.providerType].lop + ' text-xs font-semibold">' + (ct.type === 'Research_Fund' ? 'Quỹ tài trợ đề tài' : 'Học bổng · ' + NGUON[ct.providerType].ten) + '</span>' +
        (ct.field ? '<span class="px-2.5 py-1 rounded-xl bg-surface-container-low text-xs">' + esc(ct.field) + '</span>' : '') + '<span class="px-2.5 py-1 rounded-xl bg-surface-container-low text-xs">Mã ' + esc(ct.code) + '</span></div>' +
        '<p class="mt-4 text-primary font-headline-md text-headline-md font-semibold">' + esc(tien(ct)) + (ct.slots ? ' <span class="text-sm font-normal text-slate-500">· ' + ct.slots + ' suất</span>' : '') + '</p>' +
        '<p class="mt-3 text-sm leading-relaxed text-on-surface-variant">' + esc(ct.description || '') + '</p>' +
        (ct.benefits.length ? '<h3 class="mt-5 font-title-md text-title-md">Quyền lợi</h3><ul class="mt-2 space-y-1 text-sm">' + ct.benefits.map(function (b) { return '<li class="flex gap-2"><span class="material-symbols-outlined text-[18px] text-emerald-600 shrink-0">redeem</span><span>' + esc(b) + '</span></li>'; }).join('') + '</ul>' : '') +
        '<h3 class="mt-5 font-title-md text-title-md">Yêu cầu</h3><ul class="mt-2 space-y-1 text-sm">' + dk.join('') + '</ul>' +
        '<p class="mt-4 text-sm text-slate-600">Hạn nộp: <b>' + ngay(ct.deadline) + '</b> (' + (ct.daysLeft === 0 ? 'hôm nay' : 'còn ' + ct.daysLeft + ' ngày') + ')</p>' +
        '<div class="mt-5 flex flex-col gap-3">' + hanhDong + '</div>');
      var nut = noiDungHop.querySelector('[data-ung-tuyen]');
      if (nut) nut.addEventListener('click', function () { moMauUngTuyen(ct); });
    }).catch(function (e) {
      moHop('<div class="flex justify-between"><h2 id="hb-hop-tieu-de" class="font-title-md">Không mở được chương trình</h2>' + dongNut() + '</div><p class="mt-3 text-sm text-slate-600">' + esc(e.status === 404 ? 'Chương trình không còn tồn tại.' : e.message) + '</p>');
    });
  }

  function moMauUngTuyen(ct) {
    var canDiem = ct.requirements.minGpa != null || ct.requirements.minTrainingScore != null;
    moHop('<div class="flex justify-between gap-3"><h2 id="hb-hop-tieu-de" class="font-headline-sm text-headline-sm text-brand-hero-dark">Ứng tuyển: ' + esc(ct.title) + '</h2>' + dongNut() + '</div>' +
      '<div id="hb-cv" class="mt-4 rounded-lg border border-slate-200 p-4 text-sm text-slate-500">Đang tải CV của bạn...</div>' +
      '<form id="hb-form" class="mt-4 flex flex-col gap-4" novalidate>' +
      (ct.type === 'Research_Fund' ? '<label class="flex flex-col gap-1 text-sm font-medium">Tên đề tài đề xuất <span class="text-red-600">*</span><input id="hb-de-tai" maxlength="150" class="h-10 px-3 rounded-lg border border-slate-300 font-normal" placeholder="Từ 10 đến 150 ký tự"></label>' : '') +
      '<label class="flex flex-col gap-1 text-sm font-medium">Lời nhắn gửi nhà tài trợ (không bắt buộc)<textarea id="hb-loi-nhan" maxlength="500" rows="4" class="px-3 py-2 rounded-lg border border-slate-300 font-normal" placeholder="Giới thiệu ngắn về động lực và định hướng của bạn"></textarea><span class="text-xs text-slate-500 font-normal"><span id="hb-dem-ky-tu">0</span>/500 ký tự</span></label>' +
      '<label class="flex items-start gap-2 text-sm"><input type="checkbox" id="hb-chia-diem" class="mt-1"><span>Tôi đồng ý gửi <b>GPA và điểm rèn luyện</b> kèm CV cho nhà tài trợ' + (canDiem ? ' <b class="text-red-600">(bắt buộc vì chương trình xét hai chỉ số này)</b>' : ' (không bắt buộc; mặc định không gửi)') + '.</span></label>' +
      '<p class="text-xs text-slate-500">Nhà tài trợ nhận bản CV tại thời điểm bạn nộp, chỉ gồm các mục bạn đang để công khai trên CV. Bạn có thể rút đơn khi đơn chưa được xử lý.</p>' +
      '<p id="hb-form-loi" role="alert" class="hidden text-sm text-red-700 bg-red-50 rounded-lg p-3"></p>' +
      '<div class="flex justify-end gap-3"><button type="button" data-dong class="h-10 px-space-lg rounded-xl bg-surface-container-low hover:bg-surface-container font-title-md text-title-md">Hủy</button>' +
      '<button type="submit" id="hb-nop" class="h-10 px-space-xl rounded-xl bg-primary-container text-on-primary font-title-md text-title-md hover:bg-brand-navy-dark">Gửi đơn ứng tuyển</button></div></form>');
    veCv();
    var loiNhan = $('hb-loi-nhan');
    loiNhan.addEventListener('input', function () { $('hb-dem-ky-tu').textContent = loiNhan.value.length; });
    $('hb-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var bao = $('hb-form-loi'), nut = $('hb-nop');
      var deTai = $('hb-de-tai') ? $('hb-de-tai').value.trim() : '';
      bao.classList.add('hidden');
      var sai = '';
      if (ct.type === 'Research_Fund' && (deTai.length < 10 || deTai.length > 150)) sai = 'Tên đề tài cần từ 10 đến 150 ký tự.';
      else if (canDiem && !$('hb-chia-diem').checked) sai = 'Chương trình xét GPA / điểm rèn luyện nên bạn cần đồng ý gửi hai chỉ số này.';
      if (sai) { bao.textContent = sai; bao.classList.remove('hidden'); return; }
      nut.disabled = true; nut.textContent = 'Đang gửi...';
      goi(API + '/' + encodeURIComponent(ct.code) + '/applications', { method: 'POST', json: { message: loiNhan.value.trim(), shareScores: $('hb-chia-diem').checked, proposalTitle: deTai || undefined } })
        .then(function () { dongHop(); return tai().then(function () { thongBao('Đã gửi đơn ứng tuyển. Theo dõi ở tab "Đã ứng tuyển".'); }); })
        .catch(function (err) {
          nut.disabled = false; nut.textContent = 'Gửi đơn ứng tuyển';
          bao.textContent = err.message; bao.classList.remove('hidden');
          if (err.code === 'ALREADY_APPLIED' || err.code === 'PROGRAM_CLOSED') tai();
        });
    });
  }

  function veCv() {
    var o = $('hb-cv');
    goi('/api/student-cv').then(function (cv) {
      var u = cv.university || {};
      o.className = 'mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm';
      o.innerHTML = '<p class="font-semibold text-on-surface flex items-center gap-2"><span class="material-symbols-outlined text-[18px] text-primary">description</span>CV sẽ gửi đi</p>' +
        '<p class="mt-2"><b>' + esc(cv.fullName) + '</b> · ' + esc(cv.studentCode) + (u.major ? ' · ' + esc(u.major) : '') + '</p>' +
        (cv.headline ? '<p class="text-slate-600">' + esc(cv.headline) + '</p>' : '') +
        '<p class="mt-2 text-slate-600">' + cv.skills.length + ' kỹ năng · ' + cv.projects.length + ' công trình · ' + (cv.awards.length + cv.certificates.length) + ' thành tích / chứng chỉ' + '</p>' +
        '<p class="mt-2"><a class="text-primary underline" href="04_ho-so-nang-luc-cv.html">Chỉnh sửa CV</a> trước khi nộp nếu cần.</p>';
    }).catch(function (e) { o.textContent = 'Không tải được CV: ' + e.message; });
  }

  function thongBao(noiDung) {
    var t = document.createElement('div');
    t.setAttribute('role', 'status');
    t.className = 'fixed bottom-6 right-6 z-[60] bg-slate-900 text-white text-sm rounded-lg px-4 py-3 shadow-lg';
    t.textContent = noiDung;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 4500);
  }

  function rutDon(id, nut) {
    if (!window.confirm('Rút đơn ứng tuyển này? Bạn có thể nộp lại nếu chương trình còn hạn.')) return;
    nut.disabled = true;
    goi(API + '/applications/' + id + '/withdraw', { method: 'POST' })
      .then(function () { return tai(); })
      .then(function () { thongBao('Đã rút đơn.'); })
      .catch(function (e) { nut.disabled = false; thongBao(e.message); if (e.status === 409) tai(); });
  }

  // ---------- Sự kiện ----------
  document.addEventListener('click', function (e) {
    var xem = e.target.closest('[data-xem]'), rut = e.target.closest('[data-rut]');
    if (xem) { nutMo = xem; moChiTiet(xem.dataset.xem); }
    else if (rut) rutDon(rut.dataset.rut, rut);
  });
  tabs.forEach(function (t) { t.addEventListener('click', function () { chonTab(t); }); });
  oTim.addEventListener('input', ve);
  oTim.addEventListener('keydown', function (e) { if (e.key === 'Escape') { oTim.value = ''; ve(); } });
  [oNam, oGia, oLoai, oHan].forEach(function (o) { o.addEventListener('change', ve); });
  $('hb-xoa-loc').addEventListener('click', function () { oTim.value = oNam.value = oGia.value = oLoai.value = ''; ve(); oTim.focus(); });
  capNhatSoTab();
  dem.textContent = 'Đang tải...';

  tai().then(function () {
    var ma = new URLSearchParams(window.location.search).get('ma');
    if (ma && /^[\w-]{3,30}$/.test(ma) && !loi) moChiTiet(ma);
  });
})();
