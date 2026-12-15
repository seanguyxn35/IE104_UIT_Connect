// ADM-03 Duyệt hồ sơ doanh nghiệp: xem thông tin, mở giấy phép ĐKKD, xác minh hoặc từ chối (kèm lý do).
(function () {
  'use strict';
  var A = window.Admin, $ = function (id) { return document.getElementById(id); };
  var TAB = [['Pending', 'Chờ xác minh'], ['Verified', 'Đã xác minh'], ['Rejected', 'Đã từ chối'], ['', 'Tất cả']];
  var NHAN_LS = { Approved: 'Đã xác minh', Rejected: 'Đã từ chối' };
  var tham = new URLSearchParams(window.location.search);
  var trangThai = TAB.some(function (t) { return t[0] === tham.get('status'); }) ? tham.get('status') : 'Pending';
  var tuKhoa = '', hen;

  function veTab() {
    $('ad-tab').innerHTML = TAB.map(function (t) {
      var chon = t[0] === trangThai;
      return '<button type="button" data-tt="' + t[0] + '" aria-pressed="' + chon + '" class="h-9 px-4 rounded-full border text-sm font-semibold ' + (chon ? 'bg-[#1F4E78] border-[#1F4E78] text-white' : 'bg-white border-slate-300 text-slate-600 hover:border-[#1F4E78]') + '">' + t[1] + '</button>';
    }).join('');
  }
  var giayTo = function (b) { return b.hasLicense ? '<span class="text-emerald-700 text-sm">Đã nộp</span>' : '<span class="text-amber-700 text-sm">Chưa nộp</span>'; };

  function tai() {
    veTab();
    var qs = (trangThai ? 'status=' + trangThai : '') + (tuKhoa ? (trangThai ? '&' : '') + 'q=' + encodeURIComponent(tuKhoa) : '');
    $('ad-ds').innerHTML = '<tr><td colspan="6" class="py-8 text-center text-slate-500">Đang tải...</td></tr>';
    return A.goi('/api/admin/businesses' + (qs ? '?' + qs : '')).then(function (d) {
      $('ad-dem').textContent = d.total + ' doanh nghiệp' + (d.truncated ? ' (hiện ' + d.businesses.length + ', hãy lọc hoặc tìm kiếm)' : '');
      $('ad-ds').innerHTML = d.businesses.length ? d.businesses.map(function (b) {
        return '<tr class="border-t border-slate-100 hover:bg-slate-50 cursor-pointer" data-id="' + b.id + '" tabindex="0">' +
          '<td class="py-3 pr-3"><p class="font-semibold text-slate-800">' + A.esc(b.companyName) + '</p><p class="text-xs text-slate-500">' + A.esc(b.industry || '') + '</p></td>' +
          '<td class="py-3 pr-3 font-mono text-xs">' + A.esc(b.taxCode) + '</td><td class="py-3 pr-3 text-sm">' + A.esc(b.email || '') + '</td><td class="py-3 pr-3">' + giayTo(b) + '</td>' +
          '<td class="py-3 pr-3 text-sm whitespace-nowrap">' + (A.ngay(b.submittedAt) || '—') + '</td><td class="py-3">' + A.huyHieu(b.status) + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="py-10 text-center text-slate-500">' + (trangThai === 'Pending' && !tuKhoa ? 'Không còn hồ sơ nào chờ xác minh.' : 'Không có doanh nghiệp phù hợp.') + '</td></tr>';
    }).catch(function (e) { $('ad-ds').innerHTML = '<tr><td colspan="6" class="py-6"><p role="alert" class="text-sm text-red-700 bg-red-50 rounded-lg p-3">' + A.esc(e.message) + '</p></td></tr>'; });
  }

  function dong(nhan, giaTri) { return giaTri ? '<div><dt class="text-xs text-slate-500">' + nhan + '</dt><dd class="text-sm font-medium break-words">' + A.esc(giaTri) + '</dd></div>' : ''; }
  var laHttp = function (u) { return /^https?:\/\//i.test(u || ''); };

  function moChiTiet(id) {
    return A.goi('/api/admin/businesses/' + id).then(function (b) {
      var cho = b.status === 'Pending';
      A.hop.mo('<div class="flex justify-between gap-3"><div class="min-w-0"><p class="text-sm text-slate-500">MST ' + A.esc(b.taxCode) + '</p><h2 class="text-xl font-semibold text-slate-900">' + A.esc(b.companyName) + '</h2><div class="mt-2">' + A.huyHieu(b.status) + '</div></div>' + A.hop.nutDong() + '</div>' +
        '<dl class="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">' + dong('Email đăng nhập', b.email) + dong('Lĩnh vực', b.industry) + dong('Địa chỉ', b.address) + dong('Đăng ký lúc', A.ngayGio(b.registeredAt)) + dong('Nộp giấy phép lúc', A.ngayGio(b.submittedAt)) + dong('Duyệt lúc', A.ngayGio(b.reviewedAt)) + '</dl>' +
        (laHttp(b.website) ? '<p class="mt-3 text-sm">Website: <a class="text-[#1F4E78] underline break-all" target="_blank" rel="noopener noreferrer" href="' + A.esc(b.website) + '">' + A.esc(b.website) + '</a></p>' : '') +
        (b.description ? '<h3 class="mt-4 text-sm font-semibold">Giới thiệu</h3><p class="mt-1 text-sm whitespace-pre-line">' + A.esc(b.description) + '</p>' : '') +
        '<h3 class="mt-4 text-sm font-semibold">Giấy phép đăng ký kinh doanh</h3>' + (b.hasLicense
          ? '<a class="mt-1 inline-flex items-center gap-1 text-sm text-[#1F4E78] underline" target="_blank" rel="noopener noreferrer" href="/api/admin/businesses/' + b.id + '/license"><span class="material-symbols-outlined text-[18px]">description</span>Mở giấy phép (liên kết tạm 60 giây)</a>'
          : '<p class="mt-1 text-sm text-amber-700">Doanh nghiệp chưa tải giấy phép lên nên chưa thể xác minh.</p>') +
        (b.history.length ? '<h3 class="mt-4 text-sm font-semibold">Lịch sử duyệt</h3><ul class="mt-1 text-sm space-y-1">' + b.history.map(function (h) { return '<li><b>' + (NHAN_LS[h.action] || h.action) + '</b> · ' + A.esc(A.ngayGio(h.at)) + (h.admin ? ' · ' + A.esc(h.admin) : '') + (h.reason ? '<br><span class="text-slate-600">' + A.esc(h.reason) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '') +
        (cho ? '<div class="mt-5 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4"><button type="button" data-qd="Rejected" class="h-10 px-5 rounded-xl border border-red-300 text-red-700 hover:bg-red-50 font-semibold text-sm">Từ chối…</button>' +
          '<button type="button" data-qd="Approved"' + (b.hasLicense ? '' : ' disabled title="Cần giấy phép ĐKKD"') + ' class="h-10 px-5 rounded-xl bg-[#1F4E78] hover:bg-[#163A59] text-white font-semibold text-sm disabled:opacity-40 disabled:cursor-not-allowed">Xác minh doanh nghiệp</button></div>' : ''), 'max-w-2xl');
      Array.prototype.forEach.call(A.hop.goc.querySelectorAll('[data-qd]'), function (nut) {
        nut.addEventListener('click', function () { quyetDinh(b, nut.getAttribute('data-qd')); });
      });
    }).catch(function (e) { A.thongBao(e.message); });
  }

  function quyetDinh(b, loai) {
    A.hoiQuyetDinh(loai === 'Approved' ? 'Xác minh doanh nghiệp này?' : 'Từ chối hồ sơ này?', loai).then(function (kq) {
      if (!kq) return;
      return A.goi('/api/admin/businesses/' + b.id + '/decision', { method: 'POST', json: { decision: loai, reason: kq.reason } }).then(function () {
        A.hop.dong(); A.thongBao(loai === 'Approved' ? 'Đã xác minh doanh nghiệp.' : 'Đã từ chối, doanh nghiệp sẽ nhận được lý do.'); return tai();
      }, function (e) {
        A.hop.dong(); A.thongBao(e.message); return tai().then(function () { if (e.status === 409) return moChiTiet(b.id); });
      });
    });
  }

  $('ad-tab').addEventListener('click', function (e) { var n = e.target.closest('[data-tt]'); if (n) { trangThai = n.getAttribute('data-tt'); tai(); } });
  $('ad-tim').addEventListener('input', function () { clearTimeout(hen); hen = setTimeout(function () { tuKhoa = $('ad-tim').value.trim(); tai(); }, 300); });
  $('ad-ds').addEventListener('click', function (e) { var h = e.target.closest('tr[data-id]'); if (h) moChiTiet(h.getAttribute('data-id')); });
  $('ad-ds').addEventListener('keydown', function (e) { if (e.key === 'Enter') { var h = e.target.closest('tr[data-id]'); if (h) moChiTiet(h.getAttribute('data-id')); } });
  tai().then(function () { var id = Number(tham.get('id')); if (id) moChiTiet(id); });
})();
