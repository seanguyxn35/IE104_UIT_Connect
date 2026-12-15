// DN-10 Học bổng & tài trợ: doanh nghiệp đăng chương trình kèm yêu cầu học vấn, xem CV ứng viên và xử lý đơn.
// Gọi /api/business-scholarships (danh tính DN lấy từ phiên đăng nhập). Không có máy chủ thì báo lỗi, không giả lập dữ liệu.
(function () {
  'use strict';
  var API = '/api/business-scholarships';
  var $ = function (id) { return document.getElementById(id); };
  var ds = $('hb-ds'), trong = $('hb-trong'), soLieu = $('hb-so-lieu');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('#hb-tab [data-tab]'));
  var tab = 'dang-mo', chuongTrinh = [], danhMuc = { fields: [], faculties: [] }, loi = '';

  var DON_VI = { Per_Slot: '/ suất', Per_Year: '/ năm', Max_Per_Project: '/ đề tài', Total: 'tổng' };
  var DON_VI_TEN = { Per_Slot: 'Mỗi suất', Per_Year: 'Mỗi năm', Max_Per_Project: 'Tối đa mỗi đề tài', Total: 'Tổng giá trị' };
  var TT_DON = {
    Submitted: { ten: 'Mới nộp', lop: 'bg-blue-50 text-blue-700' },
    Under_Review: { ten: 'Đang xem xét', lop: 'bg-amber-100 text-amber-900' },
    Awarded: { ten: 'Đã chấp nhận', lop: 'bg-emerald-50 text-emerald-800' },
    Rejected: { ten: 'Đã từ chối', lop: 'bg-slate-100 text-slate-700' }
  };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ngay(iso) { return iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : ''; }
  function tien(ct) {
    var s = ct.amount.toLocaleString('vi-VN') + ' đ ' + DON_VI[ct.amountUnit];
    return ct.amountUnit === 'Max_Per_Project' ? 'Tối đa ' + s : s;
  }
  function chuNam(r) {
    var a = r.minStudyYear, b = r.maxStudyYear;
    if (a == null && b == null) return '';
    if (a != null && b != null) return a === b ? 'Năm ' + a : 'Năm ' + a + '–' + b;
    return a != null ? 'Từ năm ' + a : 'Đến năm ' + b;
  }
  function chipYeuCau(ct) {
    var r = ct.requirements, c = [];
    if (r.minGpa != null) c.push('GPA ≥ ' + r.minGpa);
    if (r.minTrainingScore != null) c.push('ĐRL ≥ ' + r.minTrainingScore);
    if (chuNam(r)) c.push(chuNam(r));
    if (r.language) c.push(r.language);
    c.push(r.faculties.length ? r.faculties.map(function (k) { return k.replace(/^Khoa /, ''); }).join(', ') : 'Mọi khoa');
    return c;
  }
  function nhom(ct) { return ['Draft', 'Pending_Approval', 'Rejected'].indexOf(ct.status) >= 0 ? 'nhap' : ct.visible ? 'dang-mo' : 'dong'; }
  var chuaDang = function (ct) { return ['Draft', 'Pending_Approval', 'Rejected'].indexOf(ct.status) >= 0; };

  // ---------- Gọi API ----------
  function goi(duongDan, tuyChon) {
    tuyChon = tuyChon || {};
    tuyChon.credentials = 'same-origin';
    if (tuyChon.json !== undefined) { tuyChon.body = JSON.stringify(tuyChon.json); tuyChon.headers = { 'Content-Type': 'application/json' }; delete tuyChon.json; }
    return fetch(duongDan, tuyChon).then(function (res) {
      if (res.status === 204) return {};
      return res.json().catch(function () { return {}; }).then(function (d) {
        if (!res.ok) { var e = new Error(d.message || 'Máy chủ trả lỗi ' + res.status); e.status = res.status; e.code = d.code; throw e; }
        return d;
      });
    }, function () { var e = new Error('Không kết nối được máy chủ.'); e.status = 0; throw e; });
  }

  function tai() {
    if (!/^https?:$/.test(window.location.protocol)) {
      loi = 'Trang đang mở trực tiếp từ tệp. Hãy mở qua máy chủ (http://localhost:3000/pages/dn/10_hoc-bong-tai-tro.html).';
      ve(); return Promise.resolve();
    }
    return Promise.all([goi(API), goi(API + '/options')]).then(function (kq) {
      chuongTrinh = kq[0].programs; danhMuc = kq[1]; loi = '';
    }).catch(function (e) { loi = e.status === 404 ? 'Máy chủ chưa có API học bổng cho doanh nghiệp.' : e.message; }).then(ve);
  }

  // ---------- Danh sách ----------
  function ve() {
    tabs.forEach(function (t) { t.querySelector('[data-so]').textContent = chuongTrinh.filter(function (c) { return nhom(c) === t.dataset.tab; }).length; });
    var dangMo = chuongTrinh.filter(function (c) { return nhom(c) === 'dang-mo'; });
    var tong = function (k) { return chuongTrinh.reduce(function (a, c) { return a + c.applications[k]; }, 0); };
    soLieu.innerHTML = [['Đang nhận đơn', dangMo.length, 'campaign'], ['Tổng đơn ứng tuyển', tong('total'), 'inbox'], ['Đơn chờ xử lý', tong('pending'), 'pending_actions'], ['Suất đã chấp nhận', tong('awarded'), 'workspace_premium']].map(function (x) {
      return '<div class="bg-surface-container-lowest rounded-xl shadow-xs p-space-md flex items-center gap-3"><span class="material-symbols-outlined text-primary">' + x[2] + '</span><div><p class="font-headline-sm text-headline-sm text-on-surface">' + x[1] + '</p><p class="font-label-sm text-label-sm text-text-muted">' + x[0] + '</p></div></div>';
    }).join('');
    trong.classList.add('hidden');
    if (loi) { ds.innerHTML = ''; hienTrong('Không tải được chương trình', loi); return; }
    var hien = chuongTrinh.filter(function (c) { return nhom(c) === tab; });
    ds.innerHTML = hien.map(the).join('');
    if (!hien.length) {
      hienTrong(tab === 'dang-mo' ? 'Chưa có chương trình nào đang nhận đơn' : tab === 'nhap' ? 'Không có bản nháp hay chương trình chờ duyệt' : 'Chưa có chương trình nào đóng',
        tab === 'dang-mo' ? 'Bấm "Đăng chương trình mới" để sinh viên UIT có thể ứng tuyển bằng CV.' : '');
    }
  }
  function hienTrong(t, g) { trong.classList.remove('hidden'); $('hb-trong-tieu-de').textContent = t; $('hb-trong-goi-y').textContent = g || ''; $('hb-trong-goi-y').classList.toggle('hidden', !g); }

  function the(ct) {
    var n = ct.applications, nhan = ct.status === 'Draft' ? 'Bản nháp' : ct.status === 'Pending_Approval' ? 'Chờ quản trị viên duyệt' : ct.status === 'Rejected' ? 'Bị từ chối' : ct.status === 'Closed' ? 'Đã đóng' : ct.visible ? 'Đang nhận đơn' : 'Hết hạn nộp';
    var lopNhan = ct.visible ? 'bg-emerald-50 text-emerald-800' : ct.status === 'Draft' || ct.status === 'Pending_Approval' ? 'bg-amber-100 text-amber-900' : ct.status === 'Rejected' ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-700';
    var nutPhu = 'h-9 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container text-primary font-title-md text-title-md transition-colors';
    return '<article class="bg-surface-container-lowest rounded-xl p-space-lg shadow-xs flex flex-col justify-between gap-space-md" data-id="' + ct.id + '">' +
      '<div class="flex flex-col gap-space-sm"><div class="flex items-start justify-between gap-3"><div class="min-w-0">' +
      '<p class="font-label-sm text-label-sm text-text-muted">' + (ct.type === 'Research_Fund' ? 'Quỹ tài trợ đề tài' : 'Học bổng') + ' · Mã ' + esc(ct.code) + '</p>' +
      '<h3 class="font-headline-sm text-headline-sm text-brand-hero-dark">' + esc(ct.title) + '</h3></div>' +
      '<span class="px-2.5 py-1 rounded-xl ' + lopNhan + ' font-label-sm text-label-sm font-semibold flex-shrink-0">' + nhan + '</span></div>' +
      '<p class="text-primary font-headline-md text-headline-md font-semibold">' + esc(tien(ct)) + (ct.slots ? ' <span class="font-body-md text-body-md text-text-muted font-normal">· ' + ct.slots + ' suất</span>' : '') + '</p>' +
      '<div class="flex flex-wrap gap-1.5">' + chipYeuCau(ct).map(function (c) { return '<span class="px-2.5 py-1 rounded-xl bg-surface-container-low text-on-surface-variant font-code-sm text-code-sm">' + esc(c) + '</span>'; }).join('') + '</div>' +
      '<p class="font-body-sm text-body-sm text-text-muted flex items-center gap-1"><span class="material-symbols-outlined text-[16px]">calendar_today</span>Hạn nộp ' + ngay(ct.deadline) + (ct.visible ? ' (còn ' + ct.daysLeft + ' ngày)' : '') + '</p>' +
      (ct.status === 'Rejected' ? '<p class="font-body-sm text-body-sm text-red-700 bg-red-50 rounded-lg p-2">Lý do từ chối: ' + esc(ct.rejectReason || 'Quản trị viên không nêu lý do.') + ' Hãy sửa rồi gửi duyệt lại.</p>' : '') +
      (ct.status === 'Pending_Approval' ? '<p class="font-body-sm text-body-sm text-amber-900">Sinh viên sẽ thấy chương trình sau khi được quản trị viên duyệt.</p>' : '') +
      (chuaDang(ct) && !n.total ? '' : '<p class="font-body-sm text-body-sm text-on-surface"><b>' + n.total + '</b> đơn · <b>' + n.pending + '</b> chờ xử lý · <b>' + n.awarded + '</b> đã chấp nhận' + (ct.slots ? '/' + ct.slots : '') + '</p>') +
      '</div><div class="flex flex-wrap gap-2 pt-space-sm border-t border-slate-100">' +
      (chuaDang(ct) && !n.total ? '' : '<button type="button" data-act="don" class="h-9 px-3 rounded-lg bg-primary-container text-on-primary font-title-md text-title-md hover:bg-brand-navy-dark transition-colors">Xem ứng viên (' + n.total + ')</button>') +
      '<button type="button" data-act="sua" class="' + nutPhu + '">Sửa</button>' +
      (ct.status === 'Open' && ct.visible ? '<button type="button" data-act="dong" class="' + nutPhu + '">Đóng nhận đơn</button>' : '') +
      (ct.status === 'Closed' || (ct.status === 'Open' && !ct.visible) ? '<button type="button" data-act="mo" class="' + nutPhu + '">Mở lại</button>' : '') +
      (ct.status === 'Draft' || ct.status === 'Rejected' ? '<button type="button" data-act="xoa" class="h-9 px-3 rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50 font-title-md text-title-md transition-colors">' + (ct.status === 'Draft' ? 'Xóa nháp' : 'Xóa') + '</button>' : '') +
      '</div></article>';
  }

  // ---------- Hộp thoại ----------
  var hop = document.createElement('div');
  hop.className = 'fixed inset-0 z-50 hidden items-start justify-center p-4 bg-slate-900/40 overflow-y-auto';
  hop.innerHTML = '<div class="absolute inset-0" data-dong></div><div class="relative w-full bg-white rounded-xl shadow-md p-6 my-8" role="dialog" aria-modal="true" aria-labelledby="hb-hop-tieu-de" id="hb-hop"></div>';
  document.body.appendChild(hop);
  var noiDung = hop.querySelector('#hb-hop'), nutMo = null;
  function moHop(html, rong) {
    noiDung.className = 'relative w-full bg-white rounded-xl shadow-md p-6 my-8 ' + (rong || 'max-w-3xl');
    noiDung.innerHTML = html; hop.classList.remove('hidden'); hop.classList.add('flex'); hop.scrollTop = 0;
  }
  function dongHop() { hop.classList.add('hidden'); hop.classList.remove('flex'); if (nutMo && document.body.contains(nutMo)) nutMo.focus(); }
  hop.addEventListener('click', function (e) { if (e.target.closest('[data-dong]')) dongHop(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !hop.classList.contains('hidden')) dongHop(); });
  function nutDong() { return '<button type="button" data-dong aria-label="Đóng" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 shrink-0"><span class="material-symbols-outlined text-[20px]">close</span></button>'; }
  function thongBao(nd) {
    var t = document.createElement('div'); t.setAttribute('role', 'status');
    t.className = 'fixed bottom-6 right-6 z-[60] bg-slate-900 text-white text-sm rounded-lg px-4 py-3 shadow-lg'; t.textContent = nd;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 4500);
  }

  // ---------- Biểu mẫu đăng / sửa ----------
  var inp = 'h-10 px-3 rounded-lg border border-slate-300 font-normal w-full';
  function truong(nhan, html, ghiChu) { return '<label class="flex flex-col gap-1 text-sm font-medium">' + nhan + html + (ghiChu ? '<span class="text-xs text-slate-500 font-normal">' + ghiChu + '</span>' : '') + '</label>'; }
  function giaTri(v) { return v == null ? '' : esc(v); }

  function moForm(ct) {
    var sua = !!ct, r = ct ? ct.requirements : { facultyIds: [] };
    var khoaHtml = danhMuc.faculties.map(function (k) {
      return '<label class="flex items-center gap-2 text-sm"><input type="checkbox" name="khoa" value="' + k.id + '"' + (r.facultyIds.indexOf(k.id) !== -1 ? ' checked' : '') + '> ' + esc(k.name) + '</label>';
    }).join('');
    var lvHtml = '<option value="">— Không giới hạn —</option>' + danhMuc.fields.map(function (f) { return '<option value="' + f.id + '"' + (ct && ct.fieldId === f.id ? ' selected' : '') + '>' + esc(f.name) + '</option>'; }).join('');
    var donViHtml = Object.keys(DON_VI_TEN).map(function (k) { return '<option value="' + k + '"' + (ct && ct.amountUnit === k ? ' selected' : '') + '>' + DON_VI_TEN[k] + '</option>'; }).join('');
    var nam = function (id, v) { return '<select id="' + id + '" class="' + inp + '"><option value="">—</option>' + [1, 2, 3, 4, 5, 6].map(function (n) { return '<option value="' + n + '"' + (v === n ? ' selected' : '') + '>Năm ' + n + '</option>'; }).join('') + '</select>'; };
    moHop('<div class="flex justify-between gap-3"><h2 id="hb-hop-tieu-de" class="font-headline-sm text-headline-sm text-brand-hero-dark">' + (sua ? 'Sửa chương trình' : 'Đăng chương trình mới') + '</h2>' + nutDong() + '</div>' +
      (sua && ct.applications.total > 0 ? '<p class="mt-3 text-sm rounded-lg bg-amber-50 text-amber-900 p-3">Chương trình đã có ' + ct.applications.total + ' đơn ứng tuyển nên không đổi được loại, mức hỗ trợ và điều kiện xét. Bạn vẫn sửa được tên, mô tả, quyền lợi, số suất và hạn nộp.</p>' : '') +
      '<form id="hb-form" class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4" novalidate>' +
      '<div class="sm:col-span-2">' + truong('Loại chương trình <span class="text-red-600">*</span>', '<select id="f-loai" class="' + inp + '"><option value="Scholarship"' + (ct && ct.type === 'Scholarship' ? ' selected' : '') + '>Học bổng (cho sinh viên)</option><option value="Research_Fund"' + (ct && ct.type === 'Research_Fund' ? ' selected' : '') + '>Quỹ tài trợ đề tài (nhóm / sinh viên đề xuất đề tài)</option></select>') + '</div>' +
      '<div class="sm:col-span-2">' + truong('Tên chương trình <span class="text-red-600">*</span>', '<input id="f-ten" maxlength="200" class="' + inp + '" value="' + giaTri(ct && ct.title) + '" placeholder="VD: Học bổng Tài năng AI 2027">', '10–200 ký tự') + '</div>' +
      '<div class="sm:col-span-2">' + truong('Mô tả <span class="text-red-600">*</span>', '<textarea id="f-mo-ta" maxlength="3000" rows="5" class="px-3 py-2 rounded-lg border border-slate-300 font-normal" placeholder="Mục tiêu, đối tượng, hình thức làm việc, quy trình xét chọn...">' + giaTri(ct && ct.description) + '</textarea>', '20–3000 ký tự. Sinh viên đọc phần này trước khi ứng tuyển.') + '</div>' +
      truong('Mức hỗ trợ (đồng) <span class="text-red-600">*</span>', '<input id="f-tien" type="number" min="1" step="1000" class="' + inp + '" value="' + giaTri(ct && ct.amount) + '" placeholder="35000000">') +
      truong('Tính theo', '<select id="f-don-vi" class="' + inp + '">' + donViHtml + '</select>') +
      truong('Số suất', '<input id="f-suat" type="number" min="1" max="1000" class="' + inp + '" value="' + giaTri(ct && ct.slots) + '">', 'Để trống nếu không giới hạn') +
      truong('Hạn nộp hồ sơ <span class="text-red-600">*</span>', '<input id="f-han" type="date" class="' + inp + '" value="' + giaTri(ct && ct.deadline) + '">') +
      '<div class="sm:col-span-2">' + truong('Lĩnh vực', '<select id="f-linh-vuc" class="' + inp + '">' + lvHtml + '</select>') + '</div>' +
      '<fieldset class="sm:col-span-2 rounded-lg border border-slate-200 p-4"><legend class="px-2 text-sm font-semibold">Yêu cầu học vấn (so với hồ sơ / CV của sinh viên)</legend><div class="grid grid-cols-2 sm:grid-cols-4 gap-4">' +
      truong('GPA tối thiểu', '<input id="f-gpa" type="number" min="0" max="10" step="0.1" class="' + inp + '" value="' + giaTri(r.minGpa) + '" placeholder="8.0">') +
      truong('Điểm rèn luyện tối thiểu', '<input id="f-drl" type="number" min="0" max="100" step="1" class="' + inp + '" value="' + giaTri(r.minTrainingScore) + '" placeholder="80">') +
      truong('Từ năm học', nam('f-nam-tu', r.minStudyYear)) + truong('Đến năm học', nam('f-nam-den', r.maxStudyYear)) +
      '</div><div class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">' + truong('Ngoại ngữ', '<input id="f-ngoai-ngu" maxlength="100" class="' + inp + '" value="' + giaTri(r.language) + '" placeholder="IELTS ≥ 6.5">') +
      truong('Yêu cầu khác', '<input id="f-khac" maxlength="255" class="' + inp + '" value="' + giaTri(r.other) + '" placeholder="Có đồ án về thị giác máy tính">') + '</div>' +
      '<div class="mt-4"><p class="text-sm font-medium">Khoa được nhận <span class="text-xs text-slate-500 font-normal">(không chọn = mọi khoa)</span></p><div class="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">' + khoaHtml + '</div></div>' +
      '<p class="mt-3 text-xs text-slate-500">GPA, điểm rèn luyện và năm học lấy từ hồ sơ sinh viên; sinh viên chưa đạt sẽ thấy "Chưa đủ điều kiện" và không nộp được. GPA / điểm rèn luyện chỉ đến tay bạn khi sinh viên đồng ý gửi.</p></fieldset>' +
      '<div class="sm:col-span-2">' + truong('Quyền lợi (mỗi dòng một mục, tối đa 6)', '<textarea id="f-quyen-loi" rows="3" class="px-3 py-2 rounded-lg border border-slate-300 font-normal" placeholder="Thực tập có lương&#10;Mentor kỹ sư">' + esc(ct ? ct.benefits.join('\n') : '') + '</textarea>', 'Mỗi mục tối đa 60 ký tự') + '</div>' +
      '<p id="hb-form-loi" role="alert" class="hidden sm:col-span-2 text-sm text-red-700 bg-red-50 rounded-lg p-3"></p>' +
      '<div class="sm:col-span-2 flex flex-wrap justify-end gap-3"><button type="button" data-dong class="h-10 px-space-lg rounded-xl bg-surface-container-low hover:bg-surface-container font-title-md text-title-md">Hủy</button>' +
      (!sua || ct.status === 'Draft' ? '<button type="submit" data-trang-thai="Draft" class="h-10 px-space-lg rounded-xl border border-primary-container text-primary-container font-title-md text-title-md hover:bg-brand-light-blue">Lưu nháp</button>' : '') +
      '<button type="submit" data-trang-thai="Open" class="h-10 px-space-xl rounded-xl bg-primary-container text-on-primary font-title-md text-title-md hover:bg-brand-navy-dark">' + (sua && ct.status !== 'Draft' ? (ct.status === 'Pending_Approval' || ct.status === 'Rejected' ? 'Gửi duyệt lại' : 'Lưu thay đổi') : 'Gửi duyệt đăng') + '</button></div></form>');

    var khoa = function () { return Array.prototype.slice.call(noiDung.querySelectorAll('input[name=khoa]:checked')).map(function (c) { return Number(c.value); }); };
    var so = function (id) { var v = $(id).value.trim(); return v === '' ? undefined : Number(v); };
    var trangThaiGui = 'Open';
    noiDung.querySelectorAll('[data-trang-thai]').forEach(function (n) { n.addEventListener('click', function () { trangThaiGui = n.dataset.trangThai; }); });
    $('hb-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var bao = $('hb-form-loi'); bao.classList.add('hidden');
      var thanDuLieu = {
        type: $('f-loai').value, title: $('f-ten').value.trim(), description: $('f-mo-ta').value.trim(), amount: so('f-tien'), amountUnit: $('f-don-vi').value,
        slots: so('f-suat'), deadline: $('f-han').value, fieldId: so('f-linh-vuc'), minGpa: so('f-gpa'), minTrainingScore: so('f-drl'),
        minStudyYear: so('f-nam-tu'), maxStudyYear: so('f-nam-den'), language: $('f-ngoai-ngu').value.trim(), other: $('f-khac').value.trim(), facultyIds: khoa(),
        benefits: $('f-quyen-loi').value.split('\n').map(function (s) { return s.trim(); }).filter(Boolean), status: sua && ct.status !== 'Draft' ? (ct.status === 'Closed' ? 'Closed' : 'Open') : trangThaiGui
      };
      var sai = '';
      if (thanDuLieu.title.length < 10) sai = 'Tên chương trình cần từ 10 ký tự.';
      else if (thanDuLieu.description.length < 20) sai = 'Mô tả cần từ 20 ký tự.';
      else if (!thanDuLieu.amount || thanDuLieu.amount <= 0) sai = 'Nhập mức hỗ trợ lớn hơn 0.';
      else if (!thanDuLieu.deadline) sai = 'Chọn hạn nộp hồ sơ.';
      else if (thanDuLieu.minStudyYear && thanDuLieu.maxStudyYear && thanDuLieu.minStudyYear > thanDuLieu.maxStudyYear) sai = 'Năm học "từ" không được lớn hơn "đến".';
      else if (thanDuLieu.benefits.length > 6) sai = 'Tối đa 6 quyền lợi.';
      if (sai) { bao.textContent = sai; bao.classList.remove('hidden'); return; }
      var nut = noiDung.querySelectorAll('button[type=submit]'); nut.forEach(function (n) { n.disabled = true; });
      goi(sua ? API + '/' + ct.id : API, { method: sua ? 'PUT' : 'POST', json: thanDuLieu }).then(function () {
        dongHop(); return tai().then(function () { thongBao(thanDuLieu.status === 'Draft' ? 'Đã lưu bản nháp.' : thanDuLieu.status === 'Closed' ? 'Đã lưu thay đổi.' : 'Đã gửi chương trình, đang chờ quản trị viên duyệt. Sinh viên sẽ thấy sau khi được duyệt.'); });
      }).catch(function (err) { nut.forEach(function (n) { n.disabled = false; }); bao.textContent = err.message; bao.classList.remove('hidden'); });
    });
  }

  // ---------- Ứng viên và CV ----------
  var ungVien = { ct: null, ds: [] };
  function link(url) { return /^https:\/\//i.test(url || '') ? '<a class="text-primary underline" target="_blank" rel="noopener noreferrer" href="' + esc(url) + '">' + esc(url.replace(/^https:\/\//i, '')) + '</a>' : ''; }
  function mucCv(tieuDe, html) { return html ? '<div class="mt-3"><p class="text-xs font-semibold uppercase tracking-wide text-slate-500">' + tieuDe + '</p>' + html + '</div>' : ''; }
  function veCv(cv) {
    var u = cv.university || {}, d = [];
    d.push('<p class="text-sm"><b>' + esc(cv.fullName) + '</b> · ' + esc(cv.studentCode) + (cv.className ? ' · ' + esc(cv.className) : '') + '</p>');
    if (cv.headline) d.push('<p class="text-sm text-slate-600">' + esc(cv.headline) + '</p>');
    d.push('<p class="text-sm text-slate-600">' + [u.major, u.faculty, u.enrollmentYear ? 'Nhập học ' + u.enrollmentYear : ''].filter(Boolean).map(esc).join(' · ') + '</p>');
    d.push('<p class="text-sm mt-1">GPA: <b>' + (u.gpa != null ? esc(u.gpa) : 'không chia sẻ') + '</b> · Điểm rèn luyện: <b>' + (u.trainingScore != null ? esc(u.trainingScore) : 'không chia sẻ') + '</b></p>');
    if (cv.email) d.push('<p class="text-sm">Email: <a class="text-primary underline" href="mailto:' + esc(cv.email) + '">' + esc(cv.email) + '</a></p>');
    var lk = [link(cv.githubUrl), link(cv.linkedinUrl)].filter(Boolean).join(' · '); if (lk) d.push('<p class="text-sm">' + lk + '</p>');
    d.push(mucCv('Kỹ năng', (cv.skills || []).length ? '<div class="flex flex-wrap gap-1.5 mt-1">' + cv.skills.map(function (k) { return '<span class="px-2 py-0.5 rounded-xl bg-slate-100 text-xs">' + esc(k.name) + ' · ' + esc(k.level) + '/5</span>'; }).join('') + '</div>' : ''));
    var dong = function (arr, f) { return arr && arr.length ? '<ul class="mt-1 space-y-1 text-sm">' + arr.map(function (x) { return '<li>' + f(x) + '</li>'; }).join('') + '</ul>' : ''; };
    d.push(mucCv('Học vấn', dong(cv.education, function (x) { return '<b>' + esc(x.title) + '</b>' + (x.organization ? ' – ' + esc(x.organization) : ''); })));
    d.push(mucCv('Kinh nghiệm', dong(cv.experience, function (x) { return '<b>' + esc(x.title) + '</b>' + (x.organization ? ' – ' + esc(x.organization) : '') + (x.description ? '<br><span class="text-slate-600">' + esc(x.description) + '</span>' : ''); })));
    d.push(mucCv('Công trình & dự án (đã thẩm định)', dong(cv.projects, function (x) { return '<b>' + esc(x.title) + '</b>' + (x.role ? ' · ' + esc(x.role) : '') + (x.reviewerName ? ' · Thẩm định bởi ' + esc(x.reviewerName) : ''); })));
    var tt = function (x) { return '<b>' + esc(x.title) + '</b>' + (x.issuedBy ? ' – ' + esc(x.issuedBy) : '') + (x.status === 'Verified' ? ' <span class="text-emerald-700">(đã xác minh)</span>' : ' <span class="text-slate-500">(SV tự khai)</span>'); };
    d.push(mucCv('Giải thưởng & công bố', dong(cv.awards, tt)));
    d.push(mucCv('Chứng chỉ', dong(cv.certificates, tt)));
    return d.join('');
  }

  function dongUngVien(a) {
    var t = TT_DON[a.status], cv = a.cv || {}, u = cv.university || {};
    var xuLy = '';
    if (a.status === 'Submitted') xuLy += '<button type="button" data-qd="Under_Review" class="h-9 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container text-primary font-title-md text-title-md">Đánh dấu đang xem xét</button>';
    if (a.status === 'Submitted' || a.status === 'Under_Review') xuLy += '<button type="button" data-qd="Awarded" class="h-9 px-3 rounded-lg bg-primary-container text-on-primary font-title-md text-title-md hover:bg-brand-navy-dark">Chấp nhận ứng viên</button><button type="button" data-qd="Rejected" class="h-9 px-3 rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50 font-title-md text-title-md">Từ chối</button>';
    return '<li class="rounded-lg border border-slate-200 p-4" data-don="' + a.id + '"><div class="flex flex-wrap items-start justify-between gap-2"><div><p class="font-title-md text-title-md">' + esc(cv.fullName || 'Sinh viên') + ' <span class="text-sm font-normal text-slate-500">' + esc(cv.studentCode || '') + '</span></p>' +
      '<p class="text-sm text-slate-600">' + [u.major, u.gpa != null ? 'GPA ' + u.gpa : 'GPA không chia sẻ'].filter(Boolean).map(esc).join(' · ') + ' · Nộp ' + ngay(a.appliedAt) + '</p></div>' +
      '<span class="px-2.5 py-1 rounded-xl ' + t.lop + ' text-xs font-semibold">' + t.ten + '</span></div>' +
      (a.proposalTitle ? '<p class="mt-2 text-sm"><b>Đề tài đề xuất:</b> ' + esc(a.proposalTitle) + '</p>' : '') +
      (a.message ? '<p class="mt-2 text-sm rounded-lg bg-slate-50 p-3">' + esc(a.message) + '</p>' : '') +
      '<details class="mt-2"><summary class="cursor-pointer text-sm text-primary font-medium">Xem CV đã nộp</summary><div class="mt-2 border-t border-slate-100 pt-2">' + veCv(cv) + '<p class="mt-3 text-xs text-slate-500">Bản CV chụp lúc sinh viên nộp đơn; sinh viên sửa hồ sơ về sau không làm đổi bản này.</p></div></details>' +
      (xuLy ? '<div class="mt-3 flex flex-wrap gap-2">' + xuLy + '</div>' : '') + '</li>';
  }

  function veUngVien() {
    var ct = ungVien.ct, list = ungVien.ds;
    var thang = list.filter(function (a) { return a.status === 'Awarded'; }).length;
    moHop('<div class="flex justify-between gap-3"><div><p class="text-sm text-slate-500">Ứng viên · Mã ' + esc(ct.code) + '</p><h2 id="hb-hop-tieu-de" class="font-headline-sm text-headline-sm text-brand-hero-dark">' + esc(ct.title) + '</h2>' +
      '<p class="text-sm text-slate-600 mt-1">' + list.length + ' đơn · đã chấp nhận ' + thang + (ct.slots ? '/' + ct.slots + ' suất' : ' suất') + '</p></div>' + nutDong() + '</div>' +
      '<p id="hb-ung-vien-loi" role="alert" class="hidden mt-3 text-sm text-red-700 bg-red-50 rounded-lg p-3"></p>' +
      (list.length ? '<ul class="mt-4 space-y-3">' + list.map(dongUngVien).join('') + '</ul>' : '<p class="mt-6 text-sm text-slate-600">Chưa có sinh viên nào ứng tuyển.</p>'), 'max-w-4xl');
  }

  function moUngVien(ct) {
    return goi(API + '/' + ct.id + '/applications').then(function (d) { ungVien = { ct: ct, ds: d.applications }; veUngVien(); })
      .catch(function (e) { thongBao(e.message); });
  }

  function quyetDinh(id, status, nut) {
    var nhan = { Awarded: 'Chấp nhận sinh viên này nhận học bổng / tài trợ? Không đổi lại được.', Rejected: 'Từ chối đơn này? Không đổi lại được.' };
    if (nhan[status] && !window.confirm(nhan[status])) return;
    nut.disabled = true;
    goi(API + '/applications/' + id + '/decision', { method: 'POST', json: { status: status } }).then(function () {
      return Promise.all([goi(API + '/' + ungVien.ct.id + '/applications'), tai()]);
    }).then(function (kq) { ungVien.ds = kq[0].applications; veUngVien(); }).catch(function (e) {
      nut.disabled = false;
      var o = $('hb-ung-vien-loi'); if (o) { o.textContent = e.message; o.classList.remove('hidden'); }
      if (e.status === 409) goi(API + '/' + ungVien.ct.id + '/applications').then(function (d) { ungVien.ds = d.applications; });
    });
  }

  // ---------- Hành động trên thẻ ----------
  function hanhDong(ct, act, nut) {
    if (act === 'sua') return moForm(ct);
    if (act === 'don') return moUngVien(ct);
    var tt = { dong: ['POST', '/close', 'Đóng nhận đơn chương trình này? Sinh viên sẽ không còn thấy và không nộp được.', 'Đã đóng nhận đơn.'], mo: ['POST', '/reopen', null, 'Đã mở lại chương trình.'], xoa: ['DELETE', '', 'Xóa bản nháp này?', 'Đã xóa bản nháp.'] }[act];
    if (tt[2] && !window.confirm(tt[2])) return;
    nut.disabled = true;
    goi(API + '/' + ct.id + tt[1], { method: tt[0] }).then(function () { return tai(); }).then(function () { thongBao(tt[3]); })
      .catch(function (e) { nut.disabled = false; thongBao(e.message); tai(); });
  }

  document.addEventListener('click', function (e) {
    var qd = e.target.closest('[data-qd]');
    if (qd) { quyetDinh(Number(qd.closest('[data-don]').dataset.don), qd.dataset.qd, qd); return; }
    var nut = e.target.closest('[data-act]');
    if (!nut) return;
    var ct = chuongTrinh.filter(function (c) { return c.id === Number(nut.closest('[data-id]').dataset.id); })[0];
    if (ct) { nutMo = nut; hanhDong(ct, nut.dataset.act, nut); }
  });
  tabs.forEach(function (t) {
    t.addEventListener('click', function () {
      tab = t.dataset.tab;
      tabs.forEach(function (x) {
        var chon = x === t, so = x.querySelector('[data-so]');
        x.setAttribute('aria-pressed', String(chon));
        x.classList.toggle('text-primary', chon); x.classList.toggle('text-text-muted', !chon);
        ['bg-brand-light-blue', 'text-primary'].forEach(function (c) { so.classList.toggle(c, chon); });
        ['bg-surface-container-high', 'text-on-surface-variant'].forEach(function (c) { so.classList.toggle(c, !chon); });
      });
      ve();
    });
  });
  $('hb-tao').addEventListener('click', function (e) { nutMo = e.currentTarget; moForm(null); });
  tai();
})();
