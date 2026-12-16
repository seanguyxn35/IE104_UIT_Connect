// ADM-02 Duyệt bài toán R&D: danh sách theo trạng thái, xem đầy đủ nội dung, duyệt hoặc từ chối (kèm lý do).
(function () {
  'use strict';
  var A = window.Admin, $ = function (id) { return document.getElementById(id); };
  var TAB = [['Pending_Approval', 'Chờ duyệt'], ['Open', 'Đang mở'], ['In_Progress', 'Đang thực hiện'], ['Rejected', 'Đã từ chối'], ['', 'Tất cả']];
  var LOAI = { Open_Call: 'Đang mở ứng tuyển', Lab_Collaboration: 'Hợp tác Lab', Sponsored: 'Doanh nghiệp tài trợ' };
  var NHAN_LS = { Approved: 'Đã duyệt', Rejected: 'Đã từ chối' };
  var tham = new URLSearchParams(window.location.search);
  var trangThai = TAB.some(function (t) { return t[0] === tham.get('status'); }) ? tham.get('status') : 'Pending_Approval';
  var tuKhoa = '', hen;

  // requirement do DN nhập có thể là HTML: đổi sang chữ thuần có xuống dòng, rồi escape (không chèn HTML của người khác vào trang Admin)
  function chuVanBan(html) {
    return String(html == null ? '' : html).replace(/<li[^>]*>/gi, '• ').replace(/<\/(p|li|h\d|div|ul|ol)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();
  }
  function veTab() {
    $('ad-tab').innerHTML = TAB.map(function (t) {
      var chon = t[0] === trangThai;
      return '<button type="button" data-tt="' + t[0] + '" aria-pressed="' + chon + '" class="h-9 px-4 rounded-full border text-sm font-semibold ' + (chon ? 'bg-[#1F4E78] border-[#1F4E78] text-white' : 'bg-white border-slate-300 text-slate-600 hover:border-[#1F4E78]') + '">' + t[1] + '</button>';
    }).join('');
  }

  function tai() {
    veTab();
    var qs = (trangThai ? 'status=' + trangThai : '') + (tuKhoa ? (trangThai ? '&' : '') + 'q=' + encodeURIComponent(tuKhoa) : '');
    $('ad-ds').innerHTML = '<tr><td colspan="6" class="py-8 text-center text-slate-500">Đang tải...</td></tr>';
    return A.goi('/api/admin/problems' + (qs ? '?' + qs : '')).then(function (d) {
      $('ad-dem').textContent = d.total + ' bài toán' + (d.truncated ? ' (hiện ' + d.problems.length + ' bài mới nhất, hãy lọc hoặc tìm kiếm)' : '');
      $('ad-ds').innerHTML = d.problems.length ? d.problems.map(function (p) {
        return '<tr class="border-t border-slate-100 hover:bg-slate-50 cursor-pointer" data-id="' + p.id + '" tabindex="0">' +
          '<td class="py-3 pr-3 font-mono text-xs text-slate-500">' + A.esc(p.code || '#' + p.id) + '</td>' +
          '<td class="py-3 pr-3"><p class="font-semibold text-slate-800">' + A.esc(p.title) + '</p><p class="text-xs text-slate-500">' + A.esc(LOAI[p.type] || p.type) + (p.field ? ' · ' + A.esc(p.field) : '') + '</p></td>' +
          '<td class="py-3 pr-3 text-sm">' + A.esc(p.business.name) + (p.business.verified ? ' <span class="material-symbols-outlined text-[14px] text-emerald-600 align-middle" title="Đã xác minh">verified</span>' : ' <span class="text-xs text-amber-700">(chưa xác minh)</span>') + '</td>' +
          '<td class="py-3 pr-3 text-sm whitespace-nowrap">' + A.tien(p.funding) + '</td><td class="py-3 pr-3 text-sm whitespace-nowrap">' + A.ngay(p.createdAt) + '</td><td class="py-3">' + A.huyHieu(p.status) + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="py-10 text-center text-slate-500">' + (trangThai === 'Pending_Approval' && !tuKhoa ? 'Không còn bài toán nào chờ duyệt.' : 'Không có bài toán phù hợp.') + '</td></tr>';
    }).catch(function (e) { $('ad-ds').innerHTML = '<tr><td colspan="6" class="py-6"><p role="alert" class="text-sm text-red-700 bg-red-50 rounded-lg p-3">' + A.esc(e.message) + '</p></td></tr>'; });
  }

  function dong(nhan, giaTri) { return giaTri === null || giaTri === undefined || giaTri === '' ? '' : '<div><dt class="text-xs text-slate-500">' + nhan + '</dt><dd class="text-sm font-medium">' + A.esc(giaTri) + '</dd></div>'; }

  function moChiTiet(id) {
    return A.goi('/api/admin/problems/' + id).then(function (p) {
      var cho = p.status === 'Pending_Approval';
      A.hop.mo('<div class="flex justify-between gap-3"><div class="min-w-0"><p class="text-sm text-slate-500">' + A.esc(p.code || '') + ' · ' + A.esc(LOAI[p.type] || p.type) + '</p><h2 class="text-xl font-semibold text-slate-900">' + A.esc(p.title) + '</h2>' +
        '<div class="mt-2 flex flex-wrap items-center gap-2">' + A.huyHieu(p.status) + '<span class="text-sm text-slate-600">' + A.esc(p.business.name) + (p.business.verified ? ' · đã xác minh' : ' · <b class="text-amber-700">chưa xác minh</b>') + '</span></div></div>' + A.hop.nutDong() + '</div>' +
        '<dl class="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">' + dong('Lĩnh vực', p.field) + dong('Kinh phí', p.funding != null ? A.tien(p.funding) : '') + dong('Kinh phí tối thiểu', p.fundingMin != null ? A.tien(p.fundingMin) : '') +
        dong('Hạn nộp', A.ngay(p.deadline)) + dong('Bắt đầu', A.ngay(p.startDate)) + dong('Thời lượng', p.durationWeeks ? p.durationWeeks + ' tuần' : '') + dong('Hình thức', p.workMode) + dong('Địa điểm', p.location) +
        dong('Đối tượng nhận', (p.acceptedPartners || []).join(', ')) + dong('Quy mô nhóm', p.teamSize.min ? p.teamSize.min + '–' + p.teamSize.max + ' người' : '') + dong('Mức TRL', p.trlLevel) + dong('Ký NDA', p.ndaRequired ? 'Có' : 'Không') + '</dl>' +
        (p.summary ? '<h3 class="mt-5 text-sm font-semibold">Tóm tắt</h3><p class="mt-1 text-sm whitespace-pre-line">' + A.esc(p.summary) + '</p>' : '') +
        '<h3 class="mt-5 text-sm font-semibold">Nội dung đề bài</h3><div class="mt-1 text-sm whitespace-pre-line rounded-lg bg-slate-50 p-3 max-h-64 overflow-y-auto">' + A.esc(chuVanBan(p.requirement)) + '</div>' +
        (p.skills.length ? '<h3 class="mt-5 text-sm font-semibold">Kỹ năng yêu cầu</h3><div class="mt-1 flex flex-wrap gap-1.5">' + p.skills.map(function (k) { return '<span class="px-2 py-0.5 rounded-full bg-slate-100 text-xs">' + A.esc(k) + '</span>'; }).join('') + '</div>' : '') +
        (p.deliverables.length ? '<h3 class="mt-5 text-sm font-semibold">Sản phẩm bàn giao</h3><p class="mt-1 text-sm">' + p.deliverables.map(A.esc).join(' · ') + '</p>' : '') +
        (p.selectionCriteria ? '<h3 class="mt-5 text-sm font-semibold">Tiêu chí chọn</h3><p class="mt-1 text-sm whitespace-pre-line">' + A.esc(p.selectionCriteria) + '</p>' : '') +
        (p.milestones.length ? '<h3 class="mt-5 text-sm font-semibold">Mốc nghiệm thu</h3><ul class="mt-1 text-sm space-y-1">' + p.milestones.map(function (m) { return '<li>' + m.seq + '. ' + A.esc(m.name) + ' — tuần ' + m.week + ', giải ngân ' + m.percent + '%</li>'; }).join('') + '</ul>' : '') +
        (p.history.length ? '<h3 class="mt-5 text-sm font-semibold">Lịch sử duyệt</h3><ul class="mt-1 text-sm space-y-1">' + p.history.map(function (h) { return '<li><b>' + (NHAN_LS[h.action] || h.action) + '</b> · ' + A.esc(A.ngayGio(h.at)) + (h.admin ? ' · ' + A.esc(h.admin) : '') + (h.reason ? '<br><span class="text-slate-600">' + A.esc(h.reason) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '') +
        (cho ? '<p id="ad-loi" role="alert" class="hidden mt-4 text-sm text-red-700 bg-red-50 rounded-lg p-3"></p><div class="mt-5 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">' +
          '<button type="button" data-qd="Rejected" class="h-10 px-5 rounded-xl border border-red-300 text-red-700 hover:bg-red-50 font-semibold text-sm">Từ chối…</button>' +
          '<button type="button" data-qd="Approved" class="h-10 px-5 rounded-xl bg-[#1F4E78] hover:bg-[#163A59] text-white font-semibold text-sm">Duyệt và đăng công khai</button></div>' : ''));
      Array.prototype.forEach.call(A.hop.goc.querySelectorAll('[data-qd]'), function (nut) {
        nut.addEventListener('click', function () { quyetDinh(p, nut.getAttribute('data-qd')); });
      });
    }).catch(function (e) { A.thongBao(e.message); });
  }

  function quyetDinh(p, loai) {
    A.hoiQuyetDinh(loai === 'Approved' ? 'Duyệt bài toán này?' : 'Từ chối bài toán này?', loai).then(function (kq) {
      if (!kq) return;
      return A.goi('/api/admin/problems/' + p.id + '/decision', { method: 'POST', json: { decision: loai, reason: kq.reason } }).then(function () {
        A.hop.dong(); A.thongBao(loai === 'Approved' ? 'Đã duyệt, sinh viên đã thấy bài toán.' : 'Đã từ chối, doanh nghiệp sẽ nhận được lý do.'); return tai();
      }, function (e) {
        A.hop.dong(); A.thongBao(e.message); return tai().then(function () { if (e.status === 409) return moChiTiet(p.id); });
      });
    });
  }

  $('ad-tab').addEventListener('click', function (e) { var n = e.target.closest('[data-tt]'); if (n) { trangThai = n.getAttribute('data-tt'); tai(); } });
  $('ad-tim').addEventListener('input', function () { clearTimeout(hen); hen = setTimeout(function () { tuKhoa = $('ad-tim').value.trim(); tai(); }, 300); });
  $('ad-ds').addEventListener('click', function (e) { var h = e.target.closest('tr[data-id]'); if (h) moChiTiet(h.getAttribute('data-id')); });
  $('ad-ds').addEventListener('keydown', function (e) { if (e.key === 'Enter') { var h = e.target.closest('tr[data-id]'); if (h) moChiTiet(h.getAttribute('data-id')); } });
  tai().then(function () { var id = Number(tham.get('id')); if (id) moChiTiet(id); });
})();
