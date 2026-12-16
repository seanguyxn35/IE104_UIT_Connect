// ADM-05 Duyệt học bổng & tài trợ: danh sách theo trạng thái, xem đầy đủ, duyệt hoặc từ chối (kèm lý do).
(function () {
  'use strict';
  var A = window.Admin, $ = function (id) { return document.getElementById(id); };
  var TAB = [['Pending_Approval', 'Chờ duyệt'], ['Open', 'Đang mở'], ['Rejected', 'Đã từ chối'], ['Closed', 'Đã đóng'], ['', 'Tất cả']];
  var LOAI = { Scholarship: 'Học bổng', Research_Fund: 'Quỹ nghiên cứu' };
  var DON_VI = { Per_Slot: '/ suất', Per_Year: '/ năm', Max_Per_Project: 'tối đa / dự án', Total: 'tổng quỹ' };
  var NHAN_LS = { Approved: 'Đã duyệt', Rejected: 'Đã từ chối' };
  var tham = new URLSearchParams(window.location.search);
  var trangThai = TAB.some(function (t) { return t[0] === tham.get('status'); }) ? tham.get('status') : 'Pending_Approval';
  var tuKhoa = '', hen;

  function veTab() {
    $('ad-tab').innerHTML = TAB.map(function (t) {
      var chon = t[0] === trangThai;
      return '<button type="button" data-tt="' + t[0] + '" aria-pressed="' + chon + '" class="h-9 px-4 rounded-full border text-sm font-semibold ' + (chon ? 'bg-[#1F4E78] border-[#1F4E78] text-white' : 'bg-white border-slate-300 text-slate-600 hover:border-[#1F4E78]') + '">' + t[1] + '</button>';
    }).join('');
  }
  var muc = function (m) { return A.tien(m.amount) + ' ' + (DON_VI[m.amountUnit] || ''); };

  function tai() {
    veTab();
    var qs = (trangThai ? 'status=' + trangThai : '') + (tuKhoa ? (trangThai ? '&' : '') + 'q=' + encodeURIComponent(tuKhoa) : '');
    $('ad-ds').innerHTML = '<tr><td colspan="6" class="py-8 text-center text-slate-500">Đang tải...</td></tr>';
    return A.goi('/api/admin/scholarships' + (qs ? '?' + qs : '')).then(function (d) {
      $('ad-dem').textContent = d.total + ' chương trình' + (d.truncated ? ' (hiện ' + d.programs.length + ' chương trình mới nhất, hãy lọc hoặc tìm kiếm)' : '');
      $('ad-ds').innerHTML = d.programs.length ? d.programs.map(function (p) {
        return '<tr class="border-t border-slate-100 hover:bg-slate-50 cursor-pointer" data-id="' + p.id + '" tabindex="0">' +
          '<td class="py-3 pr-3 font-mono text-xs text-slate-500">' + A.esc(p.code || '#' + p.id) + '</td>' +
          '<td class="py-3 pr-3"><p class="font-semibold text-slate-800">' + A.esc(p.title) + '</p><p class="text-xs text-slate-500">' + A.esc(LOAI[p.type] || p.type) + '</p></td>' +
          '<td class="py-3 pr-3 text-sm">' + A.esc(p.business.name) + (p.business.verified ? '' : ' <span class="text-xs text-amber-700">(chưa xác minh)</span>') + '</td>' +
          '<td class="py-3 pr-3 text-sm whitespace-nowrap">' + A.esc(muc(p)) + '</td><td class="py-3 pr-3 text-sm whitespace-nowrap">' + A.ngay(p.deadline) + '</td><td class="py-3">' + A.huyHieu(p.status) + '</td></tr>';
      }).join('') : '<tr><td colspan="6" class="py-10 text-center text-slate-500">' + (trangThai === 'Pending_Approval' && !tuKhoa ? 'Không còn chương trình nào chờ duyệt.' : 'Không có chương trình phù hợp.') + '</td></tr>';
    }).catch(function (e) { $('ad-ds').innerHTML = '<tr><td colspan="6" class="py-6"><p role="alert" class="text-sm text-red-700 bg-red-50 rounded-lg p-3">' + A.esc(e.message) + '</p></td></tr>'; });
  }

  function dong(nhan, giaTri) { return giaTri === null || giaTri === undefined || giaTri === '' ? '' : '<div><dt class="text-xs text-slate-500">' + nhan + '</dt><dd class="text-sm font-medium">' + A.esc(giaTri) + '</dd></div>'; }

  function moChiTiet(id) {
    return A.goi('/api/admin/scholarships/' + id).then(function (p) {
      var cho = p.status === 'Pending_Approval', r = p.requirements;
      A.hop.mo('<div class="flex justify-between gap-3"><div class="min-w-0"><p class="text-sm text-slate-500">' + A.esc(p.code || '') + ' · ' + A.esc(LOAI[p.type] || p.type) + '</p><h2 class="text-xl font-semibold text-slate-900">' + A.esc(p.title) + '</h2>' +
        '<div class="mt-2 flex flex-wrap items-center gap-2">' + A.huyHieu(p.status) + '<span class="text-sm text-slate-600">' + A.esc(p.business.name) + (p.business.verified ? ' · đã xác minh' : ' · <b class="text-amber-700">chưa xác minh</b>') + '</span></div></div>' + A.hop.nutDong() + '</div>' +
        '<dl class="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">' + dong('Mức hỗ trợ', muc(p)) + dong('Số suất', p.slots) + dong('Hạn nộp', A.ngay(p.deadline)) + dong('Lĩnh vực', p.field) +
        dong('GPA tối thiểu', r.minGpa) + dong('ĐRL tối thiểu', r.minTrainingScore) + dong('Năm học', r.minStudyYear || r.maxStudyYear ? (r.minStudyYear || '…') + ' – ' + (r.maxStudyYear || '…') : '') +
        dong('Khoa', (r.faculties || []).join(', ')) + dong('Ngoại ngữ', r.language) + '</dl>' +
        '<h3 class="mt-5 text-sm font-semibold">Mô tả</h3><p class="mt-1 text-sm whitespace-pre-line rounded-lg bg-slate-50 p-3 max-h-64 overflow-y-auto">' + A.esc(p.description) + '</p>' +
        (p.benefits.length ? '<h3 class="mt-5 text-sm font-semibold">Quyền lợi</h3><ul class="mt-1 text-sm list-disc pl-5">' + p.benefits.map(function (b) { return '<li>' + A.esc(b) + '</li>'; }).join('') + '</ul>' : '') +
        (r.other ? '<h3 class="mt-5 text-sm font-semibold">Yêu cầu khác</h3><p class="mt-1 text-sm whitespace-pre-line">' + A.esc(r.other) + '</p>' : '') +
        (p.history.length ? '<h3 class="mt-5 text-sm font-semibold">Lịch sử duyệt</h3><ul class="mt-1 text-sm space-y-1">' + p.history.map(function (h) { return '<li><b>' + (NHAN_LS[h.action] || h.action) + '</b> · ' + A.esc(A.ngayGio(h.at)) + (h.admin ? ' · ' + A.esc(h.admin) : '') + (h.reason ? '<br><span class="text-slate-600">' + A.esc(h.reason) + '</span>' : '') + '</li>'; }).join('') + '</ul>' : '') +
        (cho ? '<div class="mt-5 flex flex-wrap justify-end gap-3 border-t border-slate-100 pt-4">' +
          '<button type="button" data-qd="Rejected" class="h-10 px-5 rounded-xl border border-red-300 text-red-700 hover:bg-red-50 font-semibold text-sm">Từ chối…</button>' +
          '<button type="button" data-qd="Approved" class="h-10 px-5 rounded-xl bg-[#1F4E78] hover:bg-[#163A59] text-white font-semibold text-sm">Duyệt và đăng công khai</button></div>' : ''));
      Array.prototype.forEach.call(A.hop.goc.querySelectorAll('[data-qd]'), function (nut) {
        nut.addEventListener('click', function () { quyetDinh(p, nut.getAttribute('data-qd')); });
      });
    }).catch(function (e) { A.thongBao(e.message); });
  }

  function quyetDinh(p, loai) {
    A.hoiQuyetDinh(loai === 'Approved' ? 'Duyệt chương trình này?' : 'Từ chối chương trình này?', loai).then(function (kq) {
      if (!kq) return;
      return A.goi('/api/admin/scholarships/' + p.id + '/decision', { method: 'POST', json: { decision: loai, reason: kq.reason } }).then(function () {
        A.hop.dong(); A.thongBao(loai === 'Approved' ? 'Đã duyệt, sinh viên đã thấy chương trình.' : 'Đã từ chối, doanh nghiệp sẽ nhận được lý do.'); return tai();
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
