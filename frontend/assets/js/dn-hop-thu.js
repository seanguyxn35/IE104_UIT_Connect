// DN-08 Hộp thư kết nối: SV / nhóm SV quan tâm bài toán R&D của doanh nghiệp.
//   - Doanh nghiệp xem hồ sơ (proposal, CV đính kèm, thành viên) rồi CHẤP NHẬN hoặc TỪ CHỐI.
//   - Sau khi chấp nhận, hộp thư hiện email liên hệ để doanh nghiệp tự liên hệ ngoài hệ thống (không có lịch hẹn, phòng trao đổi).
//   - 3 tab: Chờ phản hồi / Đã chấp nhận / Đã từ chối; bộ lọc áp dụng ngay khi chọn / gõ.
//   ?bai-toan=<mã>  lọc sẵn theo bài toán (nút "Xem proposal" ở DN-04 / DN-15)
//   ?proposal=<id>  chọn sẵn một proposal (tự chuyển sang tab chứa nó); ?tab=<trạng thái> mở sẵn một tab
// Có máy chủ: dùng /api/business-inbox. Không có máy chủ: dữ liệu mẫu, thao tác lưu tạm bằng DnBaiToan.capNhatProposal().
// Cần dn-bai-toan-data.js và dn-api.js nạp trước.
(function () {
  'use strict';
  var D = window.DnBaiToan;
  var dsEl = document.getElementById('ds-proposal');
  var chiTietEl = document.getElementById('chi-tiet-proposal');
  var thanhNut = document.getElementById('thanh-nut-proposal');
  var formLoc = document.getElementById('form-loc-hop-thu');
  if (!D || !dsEl || !chiTietEl || !formLoc) return;
  var esc = D.escapeHtml;
  var $ = function (id) { return document.getElementById(id); };

  var oTim = $('loc-tim');
  var chonBaiToan = $('loc-bai-toan');
  var chonNguon = $('loc-nguon');
  var chonSapXep = $('loc-sap-xep');
  var cacTab = Array.prototype.slice.call(document.querySelectorAll('[data-tab-ht]'));

  var TEN_TAB = { 'cho-phan-hoi': 'Chờ phản hồi', 'dam-phan': 'Đã chấp nhận', 'tu-choi': 'Đã từ chối' };

  // ---------- Nguồn dữ liệu ----------
  var API = '/api/business-inbox';
  var A = window.DnApi;
  var goiApi = A.goi;
  var nguon = { api: false, ds: [], loi: '' };
  var tatCaBaiToan = [];
  function baiToan(ma) { return tatCaBaiToan.filter(function (b) { return b.ma === ma; })[0] || null; }
  function dsProposal() { return nguon.api ? nguon.ds : D.layDanhSachProposal(); }
  function layP(id) { return dsProposal().filter(function (p) { return p.id === id; })[0] || null; }

  function napApi() {
    return goiApi(API).then(function (data) {
      nguon.api = true;
      nguon.ds = data.requests.map(A.proposalTuApi);
      tatCaBaiToan = data.problems.map(A.baiToanTuApi);
    });
  }
  function napNguon() {
    var thu = A.coMayChu() ? napApi() : Promise.reject(null);
    return thu.catch(function (err) {
      nguon.api = false;
      nguon.loi = A.lyDoDuLieuMau(err);
      tatCaBaiToan = D.layTatCa();
    });
  }
  function veNguon() {
    A.veNguon(document.querySelector('[role="tablist"]').parentNode, nguon.api, nguon.loi,
      'thao tác Chấp nhận / Từ chối được lưu vào CSDL.');
  }

  // ---------- Trạng thái trang ----------
  var thamSo = new URLSearchParams(window.location.search);
  var boLoc = { q: '', baiToan: thamSo.get('bai-toan') || '', nguon: '', sapXep: 'moi-nhat' };
  var tab = TEN_TAB[thamSo.get('tab')] ? thamSo.get('tab') : 'cho-phan-hoi';
  var idChon = thamSo.get('proposal') || '';

  function doDanhMuc() {
    chonBaiToan.innerHTML = '<option value="">Mọi bài toán</option>' + tatCaBaiToan.map(function (b) {
      var ghiChu = b.trangThai === 'nhap' ? ' (bản nháp)' : (b.trangThai === 'cho-duyet' ? ' (chờ duyệt)' : '');
      var ten = b.tieuDe.length > 44 ? b.tieuDe.slice(0, 42) + '…' : b.tieuDe;
      return '<option value="' + esc(b.ma) + '">' + esc(b.ma + ' · ' + ten + ghiChu) + '</option>';
    }).join('');
  }
  function apThamSoUrl() {
    if (boLoc.baiToan && !baiToan(boLoc.baiToan)) boLoc.baiToan = '';
    var pChon = idChon ? layP(idChon) : null;
    if (pChon) tab = pChon.trangThai;
  }
  function dongBoOLoc() {
    oTim.value = boLoc.q;
    chonBaiToan.value = boLoc.baiToan;
    chonNguon.value = boLoc.nguon;
    chonSapXep.value = boLoc.sapXep;
  }
  function docOLoc() {
    return { q: oTim.value.trim(), baiToan: chonBaiToan.value, nguon: chonNguon.value, sapXep: chonSapXep.value };
  }
  function khopBoLoc(p) {
    var bt = baiToan(p.baiToan);
    if (boLoc.baiToan && p.baiToan !== boLoc.baiToan) return false;
    if (boLoc.nguon && p.nguon !== boLoc.nguon) return false;
    if (!boLoc.q) return true;
    var chu = D.chuanHoa([p.nguoiGui, p.nhom, p.tieuDe, p.baiToan, bt ? bt.tieuDe : '', (p.the || []).join(' ')].join(' '));
    return D.chuanHoa(boLoc.q).split(/\s+/).filter(Boolean).every(function (tu) { return chu.indexOf(tu) !== -1; });
  }
  function sapXep(ds) {
    return ds.sort(function (a, b) {
      if (boLoc.sapXep === 'uu-tien') {
        if (a.moi !== b.moi) return a.moi ? -1 : 1;
        return b.phutTruoc - a.phutTruoc;
      }
      return a.phutTruoc - b.phutTruoc;
    });
  }
  function dsDaLoc() { return dsProposal().filter(khopBoLoc); }
  function dsTrongTab() { return sapXep(dsDaLoc().filter(function (p) { return p.trangThai === tab; })); }

  // ---------- Vẽ ----------
  function veThongKe() {
    var tatCa = dsProposal();
    var dem = function (tt) { return tatCa.filter(function (p) { return p.trangThai === tt; }).length; };
    $('ht-tong').textContent = tatCa.length;
    $('ht-cho').textContent = dem('cho-phan-hoi');
    $('ht-chap-nhan').textContent = dem('dam-phan');
    $('ht-tu-choi').textContent = dem('tu-choi');
  }

  function veTab() {
    var ds = dsDaLoc();
    cacTab.forEach(function (t) {
      var ma = t.getAttribute('data-tab-ht');
      var bat = ma === tab;
      t.setAttribute('aria-selected', bat ? 'true' : 'false');
      t.className = 'px-4 py-2 rounded-lg text-sm flex items-center gap-2 transition-colors cursor-pointer ' +
        (bat ? 'bg-white text-primary font-semibold shadow-sm' : 'text-text-muted font-medium hover:text-on-surface');
      var dem = t.querySelector('[data-dem]');
      dem.textContent = ds.filter(function (p) { return p.trangThai === ma; }).length;
      dem.className = 'px-1.5 min-w-5 text-center text-[11px] font-semibold rounded-full ' +
        (bat ? 'bg-primary-container text-white' : 'bg-white/70 text-on-surface-variant');
    });
  }

  function chipNguon(p) {
    var ten = p.nguon === 'ca-nhan' ? 'Cá nhân' : (p.nguon === 'lab' ? 'Phòng Lab' : p.quyMo);
    return '<span class="inline-flex items-center gap-1 bg-slate-100 text-slate-600 text-[11px] px-2 py-0.5 rounded-full font-medium">' + esc(ten) + '</span>';
  }

  function veDanhSach() {
    var ds = dsTrongTab();
    var html = '';
    if (boLoc.baiToan) {
      var bt = baiToan(boLoc.baiToan);
      var chuaCongKhai = bt && (bt.trangThai === 'nhap' || bt.trangThai === 'cho-duyet');
      html += '<div class="rounded-xl border px-4 py-3 flex items-start justify-between gap-3 ' + (chuaCongKhai ? 'bg-amber-50 border-amber-200' : 'bg-blue-50 border-blue-200') + '">' +
        '<div class="min-w-0 text-xs text-on-surface"><span class="block font-semibold">Đang lọc bài toán ' + esc(bt.ma) + '</span>' +
        '<span class="block mt-0.5 text-on-surface-variant line-clamp-2">' + esc(bt.tieuDe) + '</span>' +
        (chuaCongKhai ? '<span class="block mt-1">Bài toán chưa công khai nên chưa nhận proposal.</span>' : '') +
        '<a class="inline-flex items-center gap-1 mt-1 text-primary font-semibold hover:underline" href="15_chi-tiet-bai-toan.html?ma=' + encodeURIComponent(bt.ma) + '">Xem chi tiết bài toán</a></div>' +
        '<button class="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-border-subtle text-xs font-semibold hover:bg-surface-container" type="button" data-bo-loc-bai-toan>' +
        '<span class="material-symbols-outlined text-[14px]">close</span>Bỏ lọc</button></div>';
    }
    html += ds.map(function (p) {
      var chon = p.id === idChon;
      var soTep = (p.tep || []).length;
      return '<button class="w-full text-left rounded-xl p-4 border transition cursor-pointer ' +
        (chon ? 'bg-blue-50/80 border-primary shadow-sm ring-1 ring-primary/20' : 'bg-surface-container-lowest border-border-subtle hover:border-primary-fixed-dim hover:shadow-sm') +
        '" type="button" data-proposal="' + esc(p.id) + '"' + (chon ? ' aria-current="true"' : '') + '>' +
        '<div class="flex items-start gap-3"><div class="size-10 shrink-0 rounded-full ' + p.mau + ' font-semibold flex items-center justify-center text-sm">' + esc(p.kyHieu) + '</div>' +
        '<div class="min-w-0 flex-1"><div class="flex items-center justify-between gap-2"><span class="text-sm font-semibold text-on-surface truncate">' + esc(p.nhom === 'Cá nhân' ? p.nguoiGui : p.nhom) + '</span>' +
        (p.moi && p.trangThai === 'cho-phan-hoi' ? '<span class="bg-emerald-100 text-emerald-700 text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0">Mới</span>' : '') + '</div>' +
        '<p class="text-xs text-on-surface mt-0.5 line-clamp-1">' + esc(p.tieuDe.replace(/^Proposal:\s*/, '')) + '</p>' +
        '<div class="flex items-center flex-wrap gap-2 mt-2">' + chipNguon(p) +
        '<span class="text-[11px] text-text-muted font-mono">' + esc(p.baiToan) + '</span>' +
        '<span class="text-[11px] text-text-muted flex items-center gap-0.5"><span class="material-symbols-outlined text-[14px]">attach_file</span>' + soTep + '</span>' +
        '<span class="text-[11px] text-text-muted ml-auto">' + esc(p.thoiGian) + '</span></div></div></div></button>';
    }).join('');
    if (!ds.length) {
      html += '<div class="bg-surface-container-lowest border border-dashed border-border-subtle rounded-xl p-8 text-center text-sm text-text-muted">' +
        '<span class="material-symbols-outlined text-[36px] block mb-1">inbox</span>Không có proposal nào ở tab "' + esc(TEN_TAB[tab]) + '"' + (dsDaLoc().length !== dsProposal().length ? ' khớp bộ lọc' : '') + '.</div>';
    }
    dsEl.innerHTML = html;
  }

  function emailLienHe(tv) { return tv.email || (tv.mssv ? tv.mssv + '@gm.uit.edu.vn' : ''); }

  function khoiTrangThai(p) {
    if (p.trangThai === 'tu-choi') {
      return '<div class="mt-5 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm flex items-start gap-2.5">' +
        '<span class="material-symbols-outlined text-[20px] text-red-600">block</span><div><p class="font-semibold text-on-surface">Đã từ chối proposal này</p>' +
        '<p class="text-on-surface-variant mt-0.5">' + esc(p.lyDoTuChoi || 'Không nêu lý do.') + '</p></div></div>';
    }
    if (p.trangThai === 'dam-phan') {
      var tvs = (p.thanhVien || []).filter(function (t) { return emailLienHe(t); });
      var dong = tvs.map(function (t) {
        return '<li class="flex items-center justify-between gap-2"><span class="truncate">' + esc(t.ten) + (t.truongNhom ? ' <span class="text-text-muted">(đại diện)</span>' : '') + '</span>' +
          '<span class="flex items-center gap-1 shrink-0"><a class="text-primary font-medium hover:underline" href="mailto:' + esc(emailLienHe(t)) + '">' + esc(emailLienHe(t)) + '</a>' +
          '<button class="p-1 rounded hover:bg-white text-text-muted" type="button" title="Sao chép email" data-chep="' + esc(emailLienHe(t)) + '"><span class="material-symbols-outlined text-[16px]">content_copy</span></button></span></li>';
      }).join('');
      return '<div class="mt-5 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm space-y-2">' +
        '<div class="flex items-start gap-2.5"><span class="material-symbols-outlined text-[20px] text-emerald-700">mark_email_read</span><div>' +
        '<p class="font-semibold text-on-surface">Đã chấp nhận proposal này</p>' +
        '<p class="text-on-surface-variant mt-0.5">Hãy gửi email để hẹn trao đổi với ' + (tvs.length > 1 ? 'nhóm' : 'sinh viên') + '. Hệ thống không lưu trao đổi tiếp theo.</p></div></div>' +
        (dong ? '<ul class="space-y-1 text-xs pl-8">' + dong + '</ul>' : '') + '</div>';
    }
    return '';
  }

  function dongTep(p, t, i) {
    return '<div class="flex items-center justify-between gap-2 p-3 rounded-lg border border-border-subtle bg-slate-50/60 hover:bg-slate-50 transition-colors">' +
      '<div class="flex items-center gap-3 min-w-0"><div class="size-9 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0"><span class="material-symbols-outlined text-[20px]">picture_as_pdf</span></div>' +
      '<div class="min-w-0"><p class="text-sm font-medium text-on-surface truncate" title="' + esc(t.ten) + '">' + esc(t.ten) + '</p>' +
      '<p class="text-[11px] text-text-muted">' + esc(t.kichThuoc) + '</p></div></div>' +
      '<div class="flex items-center gap-0.5 shrink-0">' +
      '<button class="p-1.5 text-text-muted hover:text-primary rounded hover:bg-white" type="button" title="Xem" aria-label="Xem ' + esc(t.ten) + '" data-xem-tep="' + i + '"><span class="material-symbols-outlined text-[18px]">visibility</span></button>' +
      '<button class="p-1.5 text-text-muted hover:text-primary rounded hover:bg-white" type="button" title="Tải xuống" aria-label="Tải ' + esc(t.ten) + '" data-tai-tep="' + i + '"><span class="material-symbols-outlined text-[18px]">download</span></button></div></div>';
  }

  function nhomTep(p) {
    var cv = [], ho = [];
    (p.tep || []).forEach(function (t, i) { (t.loai === 'CV' ? cv : ho).push({ t: t, i: i }); });
    var khoi = function (ten, ds) {
      if (!ds.length) return '';
      return '<div class="space-y-2"><p class="text-xs font-semibold text-text-muted">' + ten + ' (' + ds.length + ')</p><div class="grid grid-cols-1 md:grid-cols-2 gap-2">' +
        ds.map(function (x) { return dongTep(p, x.t, x.i); }).join('') + '</div></div>';
    };
    return khoi('Proposal kỹ thuật', ho) + khoi('CV đính kèm', cv) ||
      '<p class="text-sm text-text-muted">Không có tệp đính kèm.</p>';
  }

  function tieuDeMuc(icon, chu, phu) {
    return '<div class="flex items-center justify-between gap-2"><h3 class="text-sm font-semibold text-on-surface flex items-center gap-1.5">' +
      '<span class="material-symbols-outlined text-[18px] text-primary">' + icon + '</span>' + chu + '</h3>' + (phu || '') + '</div>';
  }

  function veChiTiet() {
    var p = layP(idChon);
    if (!p || p.trangThai !== tab || !khopBoLoc(p)) p = null;
    if (!p) {
      chiTietEl.innerHTML = '<div class="py-20 text-center text-sm text-text-muted flex flex-col items-center gap-2">' +
        '<span class="material-symbols-outlined text-[40px]">mark_email_unread</span>Chọn một proposal ở danh sách để xem hồ sơ.</div>';
      thanhNut.classList.add('hidden');
      return;
    }
    var bt = baiToan(p.baiToan);
    var laGV = !p.mssv;
    var thanhVien = (p.thanhVien || []).map(function (tv, i) {
      return '<div class="flex items-center justify-between gap-3 p-3 rounded-lg border border-border-subtle">' +
        '<div class="flex items-center gap-3 min-w-0"><div class="size-8 rounded-full ' + (i === 0 ? p.mau : 'bg-slate-100 text-slate-600') + ' font-semibold flex items-center justify-center text-xs shrink-0">' + (i + 1) + '</div>' +
        '<div class="min-w-0"><p class="text-sm font-medium text-on-surface truncate">' + esc(tv.ten) + (tv.truongNhom ? ' <span class="text-primary font-normal text-xs">(Trưởng nhóm)</span>' : '') + '</p>' +
        '<p class="text-[11px] text-text-muted truncate">' + (tv.mssv ? 'MSSV ' + esc(tv.mssv) + ' · ' : '') + esc(tv.vaiTro || '') + '</p></div></div>' +
        (tv.gpa ? '<span class="text-xs font-semibold text-secondary shrink-0">GPA ' + esc(tv.gpa) + '</span>' : '') + '</div>';
    }).join('');

    chiTietEl.innerHTML =
      '<div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4">' +
      '<div class="flex items-start gap-4 min-w-0"><div class="size-14 rounded-full ' + p.mau + ' font-semibold flex items-center justify-center text-lg shrink-0">' + esc(p.kyHieu) + '</div>' +
      '<div class="min-w-0"><h2 class="text-lg font-semibold text-on-surface leading-tight">' + esc(p.nhom === 'Cá nhân' ? p.nguoiGui : p.nhom) + '</h2>' +
      '<p class="text-sm text-text-muted mt-0.5">' + esc(laGV ? p.gioiThieu : (p.nhom === 'Cá nhân' ? '' : 'Trưởng nhóm ' + p.nguoiGui + ' · ') + 'MSSV ' + p.mssv + ' · ' + p.khoa) + '</p>' +
      (laGV ? '' : '<p class="text-xs text-text-muted mt-1">GPA <b class="text-on-surface">' + esc(p.gpa) + '</b> / 10 · Điểm rèn luyện <b class="text-on-surface">' + esc(p.drl) + '</b></p>') + '</div></div>' +
      '<div class="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">' + chipNguon(p) +
      '</div></div>' +

      khoiTrangThai(p) +

      '<div class="mt-6 space-y-2.5">' + tieuDeMuc('description', 'Proposal giải pháp',
        '<a class="text-xs font-semibold text-primary bg-blue-50 px-2.5 py-1 rounded-full hover:underline" href="15_chi-tiet-bai-toan.html?ma=' + encodeURIComponent(p.baiToan) + '" title="' + esc(bt ? bt.tieuDe : '') + '">Bài toán ' + esc(p.baiToan) + '</a>') +
      '<h4 class="text-base font-semibold text-on-surface leading-snug">' + esc(p.tieuDe.replace(/^Proposal:\s*/, '')) + '</h4>' +
      '<p class="text-sm text-on-surface-variant leading-relaxed whitespace-pre-line">' + esc(p.noiDung) + '</p>' +
      '<div class="flex flex-wrap gap-2 pt-1">' + (p.the || []).map(function (t) {
        return '<span class="px-2.5 py-1 bg-slate-100 text-slate-700 text-xs rounded-full">' + esc(t) + '</span>';
      }).join('') + (p.trl ? '<span class="px-2.5 py-1 bg-amber-50 text-amber-800 text-xs font-semibold rounded-full border border-amber-200">' + esc(p.trl) + '</span>' : '') + '</div></div>' +

      ((p.thu || []).length ? '<div class="mt-6 space-y-2.5">' + tieuDeMuc('mail', 'Thư giới thiệu') +
        '<div class="rounded-lg bg-slate-50 border border-border-subtle p-4 text-sm text-on-surface-variant leading-relaxed space-y-2">' +
        p.thu.map(function (dong) { return '<p>' + esc(dong) + '</p>'; }).join('') + '</div></div>' : '') +

      '<div class="mt-6 space-y-3">' + tieuDeMuc('attach_file', 'Hồ sơ đính kèm (' + (p.tep || []).length + ')',
        '<span class="text-[11px] text-text-muted">' + (nguon.api ? 'Liên kết xem / tải có hiệu lực 60 giây' : 'Tệp minh họa (bản demo)') + '</span>') +
      nhomTep(p) + '</div>' +

      '<div class="mt-6 space-y-2.5">' + tieuDeMuc('groups', (p.thanhVien || []).length > 1 ? 'Thành viên (' + p.thanhVien.length + ')' : 'Người gửi') +
      '<div class="space-y-2">' + thanhVien + '</div></div>';

    veThanhNut(p);
  }

  var LOP_NUT = 'h-10 px-5 rounded-lg text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ';
  function nutHtml(lop, icon, chu, hanhDong) {
    return '<button class="' + LOP_NUT + lop + '" type="button" data-hanh-dong-ht="' + hanhDong + '"><span class="material-symbols-outlined text-[18px]">' + icon + '</span><span>' + esc(chu) + '</span></button>';
  }
  function veThanhNut(p) {
    var trai = '', phai = '';
    if (p.trangThai === 'cho-phan-hoi') {
      trai = nutHtml('bg-white border border-red-200 text-red-600 hover:bg-red-50', 'close', 'Từ chối', 'tu-choi');
      phai = nutHtml('bg-primary-container hover:bg-brand-navy-dark text-white shadow-xs', 'check', 'Chấp nhận', 'chap-nhan');
    } else if (p.trangThai === 'tu-choi') {
      phai = nutHtml('bg-white border border-border-subtle text-on-surface hover:bg-surface-container', 'undo', 'Hoàn tác từ chối', 'hoan-tac');
    } else {
      trai = '<span class="text-xs text-text-muted flex items-center gap-1"><span class="material-symbols-outlined text-[16px]">info</span>Đã chấp nhận, không đổi lại được.</span>';
    }
    thanhNut.innerHTML = '<div class="flex items-center gap-2.5">' + trai + '</div><div class="flex flex-wrap items-center justify-end gap-2.5">' + phai + '</div>';
    thanhNut.classList.toggle('hidden', !trai && !phai);
  }

  function veLai() {
    var ds = dsTrongTab();
    if (!ds.some(function (p) { return p.id === idChon; })) idChon = ds.length ? ds[0].id : '';
    veThongKe();
    veTab();
    veDanhSach();
    veChiTiet();
  }
  function ghiUrl() {
    if (!history.replaceState) return;
    var q = new URLSearchParams();
    if (boLoc.baiToan) q.set('bai-toan', boLoc.baiToan);
    if (idChon) q.set('proposal', idChon);
    var s = q.toString();
    history.replaceState(null, '', window.location.pathname + (s ? '?' + s : ''));
  }

  // ---------- Thao tác ----------
  function canhBaoKhongLuu() { D.thongBao('Không lưu được: trình duyệt đang chặn lưu dữ liệu cục bộ.', 'loi'); }

  var dangGui = false;
  function goiHanhDong(duongDan, body) {
    if (dangGui) return Promise.reject(new Error('Đang xử lý thao tác trước, vui lòng chờ.'));
    dangGui = true;
    thanhNut.classList.add('opacity-60', 'pointer-events-none');
    return goiApi(API + duongDan, { method: 'POST', body: JSON.stringify(body || {}) })
      .then(function (kq) { return napApi().then(function () { return kq; }); })
      .finally(function () { dangGui = false; thanhNut.classList.remove('opacity-60', 'pointer-events-none'); });
  }
  function baoLoiApi(err) {
    D.thongBao(err.message || 'Không thực hiện được thao tác.', 'loi');
    if (nguon.api) napApi().then(veLai).catch(function () {});
  }

  function tuChoi(p, lyDo) {
    var xong = function (hoanTacFn) {
      veLai();
      ghiUrl();
      D.thongBao('Đã từ chối proposal của ' + p.nhom + ' cho bài toán ' + p.baiToan + '.', null, { chu: 'Hoàn tác', lam: hoanTacFn });
    };
    if (nguon.api) {
      goiHanhDong('/' + p.id + '/decline', lyDo ? { reason: lyDo } : {}).then(function () {
        xong(function () {
          goiHanhDong('/' + p.id + '/reopen').then(function () { idChon = p.id; tab = layP(p.id).trangThai; veLai(); ghiUrl(); }).catch(baoLoiApi);
        });
      }).catch(baoLoiApi);
      return;
    }
    var truoc = p.trangThai;
    if (!D.capNhatProposal(p.id, { trangThai: 'tu-choi', trangThaiTruoc: truoc, lyDoTuChoi: lyDo || '' })) { canhBaoKhongLuu(); return; }
    xong(function () { D.capNhatProposal(p.id, { trangThai: truoc }); idChon = p.id; veLai(); ghiUrl(); });
  }

  function hoanTac(p) {
    var xong = function () {
      var moi = layP(p.id);
      tab = moi ? moi.trangThai : 'cho-phan-hoi';
      idChon = p.id;
      veLai();
      ghiUrl();
      D.thongBao('Đã đưa proposal của ' + p.nhom + ' về tab "' + TEN_TAB[tab] + '".');
    };
    if (nguon.api) { goiHanhDong('/' + p.id + '/reopen').then(xong).catch(baoLoiApi); return; }
    if (!D.capNhatProposal(p.id, { trangThai: p.trangThaiTruoc || 'cho-phan-hoi' })) { canhBaoKhongLuu(); return; }
    xong();
  }

  function chapNhan(p) {
    var xong = function () {
      tab = 'dam-phan';
      idChon = p.id;
      veLai();
      ghiUrl();
      D.thongBao('Đã chấp nhận proposal của ' + p.nhom + '. Email liên hệ hiển thị trong chi tiết.');
    };
    if (nguon.api) { goiHanhDong('/' + p.id + '/accept').then(xong).catch(baoLoiApi); return; }
    if (!D.capNhatProposal(p.id, { trangThai: 'dam-phan', trangThaiTruoc: p.trangThai })) { canhBaoKhongLuu(); return; }
    xong();
  }

  // ---------- Hộp thoại từ chối (lý do không bắt buộc) ----------
  var hop = null;
  var pDangTuChoi = null;
  function taoHop() {
    hop = document.createElement('div');
    hop.className = 'fixed inset-0 z-50 hidden items-center justify-center p-4 bg-slate-900/40';
    hop.innerHTML = '<form class="w-full max-w-md bg-white rounded-xl shadow-md border border-border-subtle p-6 space-y-4" role="dialog" aria-modal="true" aria-labelledby="hop-tc-tieu-de" novalidate>' +
      '<div class="flex items-start justify-between gap-3"><div><h3 class="text-base font-semibold text-on-surface" id="hop-tc-tieu-de">Từ chối proposal</h3>' +
      '<p class="text-xs text-text-muted mt-0.5" data-tc-voi></p></div>' +
      '<button class="w-8 h-8 rounded-lg flex items-center justify-center text-text-muted hover:bg-surface-container" type="button" aria-label="Đóng" data-dong-hop><span class="material-symbols-outlined text-[20px]">close</span></button></div>' +
      '<label class="block text-sm font-medium text-on-surface space-y-1"><span>Lý do (không bắt buộc, tối đa 500 ký tự)</span>' +
      '<textarea class="w-full px-3 py-2 text-sm bg-white border border-border-subtle rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/30" name="lyDo" rows="3" maxlength="500" placeholder="Ví dụ: Hồ sơ chưa phù hợp với yêu cầu kỹ thuật của bài toán."></textarea></label>' +
      '<div class="flex justify-end gap-2"><button class="h-10 px-4 rounded-lg border border-border-subtle text-sm font-semibold hover:bg-surface-container" type="button" data-dong-hop>Hủy</button>' +
      '<button class="h-10 px-5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-semibold" type="submit">Từ chối</button></div></form>';
    document.body.appendChild(hop);
    hop.addEventListener('click', function (e) { if (e.target === hop || e.target.closest('[data-dong-hop]')) dongHop(); });
    hop.addEventListener('keydown', function (e) { if (e.key === 'Escape') dongHop(); });
    hop.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var p = pDangTuChoi;
      var lyDo = hop.querySelector('[name="lyDo"]').value.trim();
      dongHop();
      if (p) tuChoi(p, lyDo);
    });
  }
  function moHop(p) {
    if (!hop) taoHop();
    pDangTuChoi = p;
    hop.querySelector('[data-tc-voi]').textContent = p.nhom + ' · ' + p.baiToan;
    hop.querySelector('[name="lyDo"]').value = '';
    hop.classList.remove('hidden');
    hop.classList.add('flex');
    hop.querySelector('[name="lyDo"]').focus();
  }
  function dongHop() {
    if (!hop) return;
    hop.classList.add('hidden');
    hop.classList.remove('flex');
    pDangTuChoi = null;
  }

  thanhNut.addEventListener('click', function (e) {
    var nut = e.target.closest('[data-hanh-dong-ht]');
    if (!nut) return;
    var p = layP(idChon);
    if (!p) return;
    var h = nut.getAttribute('data-hanh-dong-ht');
    if (h === 'tu-choi') moHop(p);
    else if (h === 'chap-nhan') chapNhan(p);
    else if (h === 'hoan-tac') hoanTac(p);
  });

  chiTietEl.addEventListener('click', function (e) {
    var nutChep = e.target.closest('[data-chep]');
    if (nutChep) {
      var mail = nutChep.getAttribute('data-chep');
      if (navigator.clipboard) navigator.clipboard.writeText(mail).then(function () { D.thongBao('Đã sao chép ' + mail); }, function () {});
      return;
    }
    var nutXem = e.target.closest('[data-xem-tep]');
    var nutTai = e.target.closest('[data-tai-tep]');
    if (!nutXem && !nutTai) return;
    var p = layP(idChon);
    var t = p && p.tep[Number((nutXem || nutTai).getAttribute(nutXem ? 'data-xem-tep' : 'data-tai-tep'))];
    if (!t) return;
    if (nguon.api) {
      A.moTep(API + '/' + p.id + '/attachments/' + t.id, !!nutTai).catch(function (err) { D.thongBao(err.message, 'loi'); });
      return;
    }
    var blob = D.taoPdfMau([
      'UIT Connect - Tai lieu minh hoa (ban demo)', '',
      'Ten tep: ' + t.ten,
      'Loai: ' + t.loai + ' - ' + t.kichThuoc,
      'Proposal: ' + p.tieuDe,
      'Nguoi gui: ' + p.nguoiGui + ' (' + p.nhom + ')',
      'Bai toan: ' + p.baiToan, '',
      'Chua co kho tep that tren may chu, day la tep tao tu dong de minh hoa.'
    ]);
    var url = URL.createObjectURL(blob);
    if (nutXem) {
      var w = window.open(url, '_blank');
      if (!w) D.thongBao('Trình duyệt chặn cửa sổ mới. Hãy cho phép cửa sổ bật lên hoặc dùng nút Tải xuống.', 'canh-bao');
    } else {
      var a = document.createElement('a');
      a.href = url;
      a.download = t.ten;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
  });

  cacTab.forEach(function (t) {
    t.addEventListener('click', function () {
      tab = t.getAttribute('data-tab-ht');
      veLai();
      ghiUrl();
    });
  });

  dsEl.addEventListener('click', function (e) {
    if (e.target.closest('[data-bo-loc-bai-toan]')) {
      boLoc.baiToan = '';
      dongBoOLoc();
      veLai();
      ghiUrl();
      return;
    }
    var nut = e.target.closest('[data-proposal]');
    if (!nut) return;
    idChon = nut.getAttribute('data-proposal');
    veDanhSach();
    veChiTiet();
    ghiUrl();
    if (window.innerWidth < 1024) chiTietEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  // Bộ lọc áp dụng ngay khi gõ / chọn
  formLoc.addEventListener('submit', function (e) { e.preventDefault(); });
  function apDungLoc() { boLoc = docOLoc(); veLai(); ghiUrl(); }
  oTim.addEventListener('input', apDungLoc);
  [chonBaiToan, chonNguon, chonSapXep].forEach(function (o) { o.addEventListener('change', apDungLoc); });
  $('nut-dat-lai-loc').addEventListener('click', function () {
    boLoc = { q: '', baiToan: '', nguon: '', sapXep: 'moi-nhat' };
    dongBoOLoc();
    veLai();
    ghiUrl();
  });

  // ---------- Bắt đầu ----------
  dsEl.innerHTML = '<div class="p-6 text-center text-sm text-text-muted">Đang tải hộp thư…</div>';
  napNguon().then(function () {
    veNguon();
    doDanhMuc();
    apThamSoUrl();
    dongBoOLoc();
    veLai();
  });
})();
