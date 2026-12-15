// DN-02 Hồ sơ doanh nghiệp và DN-03 Giấy tờ xác minh (nối API /api/business-profile).
// Gốc hiển thị: <main id="hs-goc" data-trang="thong-tin|giay-to">. Trạng thái xác minh do Admin quyết định, DN chỉ xem.
(function () {
  'use strict';
  var goc = document.getElementById('hs-goc');
  if (!goc) return;
  var trang = goc.getAttribute('data-trang');
  var API = '/api/business-profile';
  var hoSo = null;

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ngayGio(iso) {
    return iso ? new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  }

  function goi(url, tuyChon) {
    tuyChon = tuyChon || {};
    tuyChon.credentials = 'same-origin';
    if (tuyChon.json !== undefined) { tuyChon.body = JSON.stringify(tuyChon.json); tuyChon.headers = { 'Content-Type': 'application/json' }; delete tuyChon.json; }
    if (!/^https?:$/.test(location.protocol)) {
      var e0 = new Error('Trang đang mở trực tiếp từ tệp, chưa lưu được. Hãy mở qua máy chủ (http://localhost:3000).'); e0.status = 0; return Promise.reject(e0);
    }
    var gui = (tuyChon.body instanceof Blob && window.TaiTepLon) ? TaiTepLon.fetch : fetch;
    return gui(url, tuyChon).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) {
        if (!res.ok) { var e = new Error(d.message || 'Máy chủ trả lỗi ' + res.status); e.status = res.status; e.code = d.code; throw e; }
        return d;
      });
    }, function () { var e = new Error('Không kết nối được máy chủ.'); e.status = 0; throw e; });
  }

  var TRANG_THAI = {
    Verified: { ten: 'Đã xác minh', icon: 'verified', lop: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
    Pending: { ten: 'Đang chờ xác minh', icon: 'hourglass_top', lop: 'bg-amber-50 text-amber-800 border-amber-200' },
    Rejected: { ten: 'Bị từ chối', icon: 'cancel', lop: 'bg-red-50 text-red-800 border-red-200' }
  };
  function huyHieu(st) {
    var t = TRANG_THAI[st] || TRANG_THAI.Pending;
    return '<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-sm font-semibold ' + t.lop + '"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">' + t.icon + '</span>' + t.ten + '</span>';
  }

  function thongBao(noiDung, loi) {
    var o = document.getElementById('hs-thong-bao');
    if (!o) return;
    o.className = 'mb-4 rounded-lg border px-4 py-3 text-sm ' + (loi ? 'bg-red-50 border-red-200 text-red-800' : 'bg-emerald-50 border-emerald-200 text-emerald-800');
    o.textContent = noiDung; o.hidden = false;
    o.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function tabs() {
    var t = function (href, ten, icon, dang) {
      return '<a href="' + href + '" ' + (dang ? 'aria-current="page"' : '') + ' class="pb-3 pt-2 flex items-center gap-2 text-[15px] font-semibold border-b-2 ' + (dang ? 'text-[#1F4E78] border-[#1F4E78]' : 'text-slate-500 border-transparent hover:text-slate-800') + '"><span class="material-symbols-outlined text-[20px]" aria-hidden="true">' + icon + '</span>' + ten + '</a>';
    };
    return '<div class="flex items-center gap-8 border-b border-slate-200 mb-6 bg-white px-6 rounded-t-xl pt-2">' +
      t('02_ho-so-doanh-nghiep.html', 'Thông tin doanh nghiệp', 'business', trang === 'thong-tin') +
      t('03_ho-so-giay-to-xac-minh.html', 'Giấy tờ xác minh', 'verified_user', trang === 'giay-to') + '</div>';
  }

  function khung(noiDung) {
    goc.innerHTML = '<div class="max-w-[960px] mx-auto"><h1 class="text-2xl font-bold text-[#1F4E78]">Hồ sơ doanh nghiệp</h1>' +
      '<p class="mt-1 mb-4 text-slate-600">Thông tin hiển thị với sinh viên và giảng viên. Trạng thái xác minh do quản trị viên quyết định.</p>' +
      tabs() + '<div id="hs-thong-bao" role="status" hidden></div>' + noiDung + '</div>';
  }

  function oNhap(id, nhan, giaTri, thuocTinh, goiY) {
    return '<div><label for="' + id + '" class="block text-sm font-semibold text-slate-700 mb-1">' + nhan + '</label>' +
      '<input id="' + id + '" value="' + esc(giaTri) + '" ' + (thuocTinh || '') + ' class="w-full h-11 px-3 rounded-lg border border-slate-300 bg-white text-sm disabled:bg-slate-100 disabled:text-slate-500">' +
      (goiY ? '<p class="mt-1 text-xs text-slate-500">' + goiY + '</p>' : '') + '</div>';
  }

  function veThongTin() {
    var p = hoSo, khoa = p.locked.companyName;
    khung('<div class="bg-white rounded-b-xl rounded-tr-xl border border-slate-200 p-6">' +
      '<div class="flex flex-wrap items-center justify-between gap-3 mb-5"><div><h2 class="text-lg font-semibold">' + esc(p.companyName) + '</h2><p class="text-sm text-slate-500">' + esc(p.email || '') + '</p></div>' + huyHieu(p.verifiedStatus) + '</div>' +
      '<form id="hs-form" class="grid grid-cols-1 sm:grid-cols-2 gap-4" novalidate>' +
      oNhap('hs-ten', 'Tên doanh nghiệp *', p.companyName, 'maxlength="255" required ' + (khoa ? 'disabled' : ''), khoa ? 'Đã xác minh nên không đổi tên được. Cần đổi, hãy liên hệ quản trị viên.' : '') +
      oNhap('hs-mst', 'Mã số thuế', p.taxCode || '', 'disabled', 'Không tự đổi được vì gắn với giấy phép đã nộp.') +
      oNhap('hs-nganh', 'Lĩnh vực hoạt động', p.industry || '', 'maxlength="150"') +
      oNhap('hs-web', 'Website', p.website || '', 'maxlength="255" placeholder="https://..." inputmode="url"') +
      '<div class="sm:col-span-2">' + oNhap('hs-diachi', 'Địa chỉ', p.address || '', 'maxlength="255"') + '</div>' +
      '<div class="sm:col-span-2"><label for="hs-mota" class="block text-sm font-semibold text-slate-700 mb-1">Giới thiệu</label><textarea id="hs-mota" rows="5" maxlength="2000" class="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm">' + esc(p.description || '') + '</textarea><p class="mt-1 text-xs text-slate-500"><span id="hs-dem">0</span>/2000 ký tự</p></div>' +
      '<div class="sm:col-span-2 flex flex-wrap items-center gap-3"><button type="submit" id="hs-luu" class="h-11 px-6 rounded-lg bg-[#1F4E78] hover:bg-[#163A59] text-white text-sm font-semibold">Lưu thay đổi</button>' +
      '<a href="03_ho-so-giay-to-xac-minh.html" class="text-sm text-[#1F4E78] underline">Xem giấy tờ xác minh</a></div>' +
      '</form></div>');
    var mo = document.getElementById('hs-mota'), dem = document.getElementById('hs-dem');
    function capNhatDem() { dem.textContent = mo.value.length; }
    mo.addEventListener('input', capNhatDem); capNhatDem();
    document.getElementById('hs-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var ten = document.getElementById('hs-ten').value.trim();
      var web = document.getElementById('hs-web').value.trim();
      if (!khoa && ten.length < 3) return thongBao('Tên doanh nghiệp cần từ 3 ký tự.', true);
      if (web && !/^https?:\/\/\S+$/i.test(web)) return thongBao('Website phải bắt đầu bằng http:// hoặc https://.', true);
      var body = {
        industry: document.getElementById('hs-nganh').value.trim(), website: web,
        address: document.getElementById('hs-diachi').value.trim(), description: mo.value.trim()
      };
      body.companyName = khoa ? p.companyName : ten;
      var nut = document.getElementById('hs-luu'); nut.disabled = true;
      goi(API, { method: 'PATCH', json: body }).then(function () { return tai(); }).then(function () { thongBao('Đã lưu thông tin doanh nghiệp.'); })
        .catch(function (er) { thongBao(er.message, true); })
        .then(function () { nut.disabled = false; });
    });
  }

  function veGiayTo() {
    var p = hoSo, st = p.verifiedStatus, daXacMinh = st === 'Verified';
    var thongDiep = '';
    if (st === 'Verified') thongDiep = '<div class="rounded-lg bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-900">Doanh nghiệp đã được xác minh' + (p.reviewedAt ? ' lúc ' + esc(ngayGio(p.reviewedAt)) : '') + '. Tên doanh nghiệp và giấy phép được khóa.</div>';
    else if (st === 'Rejected') thongDiep = '<div class="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-900"><p class="font-semibold">Hồ sơ bị từ chối' + (p.reviewedAt ? ' lúc ' + esc(ngayGio(p.reviewedAt)) : '') + '.</p>' +
      (p.lastReview && p.lastReview.reason ? '<p class="mt-1">Lý do: ' + esc(p.lastReview.reason) + '</p>' : '') + '<p class="mt-1">Hãy sửa theo lý do rồi tải giấy phép mới để gửi duyệt lại.</p></div>';
    else if (p.hasLicense) thongDiep = '<div class="rounded-lg bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">Giấy phép đã gửi' + (p.submittedAt ? ' lúc ' + esc(ngayGio(p.submittedAt)) : '') + ', đang chờ quản trị viên xác minh.</div>';
    else thongDiep = '<div class="rounded-lg bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700">Chưa có giấy phép. Tải giấy phép đăng ký kinh doanh để gửi quản trị viên xác minh.</div>';

    var vungTai = daXacMinh ? '' :
      '<form id="hs-giayto" class="mt-5" novalidate><label for="hs-tep" class="block text-sm font-semibold text-slate-700 mb-1">' + (p.hasLicense ? 'Thay giấy phép (gửi lại để duyệt)' : 'Tải giấy phép đăng ký kinh doanh') + '</label>' +
      '<input id="hs-tep" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" class="block w-full text-sm file:mr-3 file:h-10 file:px-4 file:rounded-lg file:border-0 file:bg-[#E6F0F7] file:text-[#1F4E78] file:font-semibold">' +
      '<p class="mt-1 text-xs text-slate-500">PDF, JPG hoặc PNG, tối đa 5 MB. Tệp được lưu riêng tư, chỉ quản trị viên xem được.</p>' +
      '<button type="submit" id="hs-gui" class="mt-3 h-11 px-6 rounded-lg bg-[#1F4E78] hover:bg-[#163A59] text-white text-sm font-semibold">Gửi xác minh</button></form>';

    khung('<div class="bg-white rounded-b-xl rounded-tr-xl border border-slate-200 p-6">' +
      '<div class="flex flex-wrap items-center justify-between gap-3 mb-4"><h2 class="text-lg font-semibold">Giấy phép đăng ký kinh doanh</h2>' + huyHieu(st) + '</div>' + thongDiep +
      (p.hasLicense ? '<p class="mt-4 text-sm"><a href="' + API + '/license" target="_blank" rel="noopener" class="inline-flex items-center gap-1 text-[#1F4E78] underline"><span class="material-symbols-outlined text-[18px]" aria-hidden="true">description</span>Xem giấy phép đã nộp</a></p>' : '') +
      vungTai + '</div>');

    var f = document.getElementById('hs-giayto');
    if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var tep = document.getElementById('hs-tep').files[0];
      if (!tep) return thongBao('Hãy chọn một tệp giấy phép.', true);
      if (tep.size > 5 * 1024 * 1024) return thongBao('Tệp vượt quá 5 MB.', true);
      if (!/^(application\/pdf|image\/jpeg|image\/png)$/.test(tep.type)) return thongBao('Chỉ nhận PDF, JPG hoặc PNG.', true);
      var nut = document.getElementById('hs-gui'); nut.disabled = true; nut.textContent = 'Đang gửi...';
      goi(API + '/license', { method: 'PUT', headers: { 'Content-Type': tep.type }, body: tep })
        .then(function () { return tai(); }).then(function () { thongBao('Đã gửi giấy phép, chờ quản trị viên xác minh.'); })
        .catch(function (er) { thongBao(er.message, true); nut.disabled = false; nut.textContent = 'Gửi xác minh'; });
    });
  }

  function ve() { if (trang === 'giay-to') veGiayTo(); else veThongTin(); }

  function tai() {
    return goi(API).then(function (d) { hoSo = d; ve(); });
  }

  khung('<p class="text-slate-500" role="status">Đang tải hồ sơ...</p>');
  tai().catch(function (er) {
    khung('<div class="rounded-lg bg-red-50 border border-red-200 p-4 text-sm text-red-800" role="alert">' + esc(er.message) + '</div>');
  });
})();
