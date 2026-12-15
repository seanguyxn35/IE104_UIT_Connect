// ADM-01 Tổng quan Admin: số việc đang chờ duyệt và quyết định gần đây.
(function () {
  'use strict';
  var A = window.Admin, $ = function (id) { return document.getElementById(id); };
  var NHAN_HANH_DONG = { Approved: 'Duyệt', Rejected: 'Từ chối', Hidden: 'Ẩn', Banned: 'Khóa' };

  function the(tieu, so, mau, lienKet, ghiChu) {
    return '<a href="' + lienKet + '" class="block bg-white rounded-xl border border-slate-200 p-5 hover:shadow-md transition"><p class="text-sm text-slate-500">' + A.esc(tieu) + '</p>' +
      '<p class="mt-1 text-3xl font-bold ' + mau + '">' + so + '</p><p class="mt-1 text-xs text-slate-500">' + A.esc(ghiChu) + '</p></a>';
  }

  Promise.all([A.goi('/api/admin/overview'), A.goi('/api/admin/moderation-log')]).then(function (kq) {
    var o = kq[0], p = o.problems, b = o.businesses, h = o.scholarships;
    $('ad-the').innerHTML =
      the('Bài toán R&D chờ duyệt', p.pending, p.pending ? 'text-amber-700' : 'text-slate-800', '02_duyet-bai-toan.html?status=Pending_Approval', 'Bấm để vào duyệt') +
      the('Học bổng & tài trợ chờ duyệt', h.pending, h.pending ? 'text-amber-700' : 'text-slate-800', '05_duyet-hoc-bong.html?status=Pending_Approval', 'Bấm để vào duyệt') +
      the('Hồ sơ doanh nghiệp chờ xác minh', b.pendingWithLicense, b.pendingWithLicense ? 'text-amber-700' : 'text-slate-800', '03_duyet-doanh-nghiep.html?status=Pending', 'Đã nộp giấy phép ĐKKD') +
      the('Chưa nộp giấy phép', b.pendingNoLicense, 'text-slate-800', '03_duyet-doanh-nghiep.html?status=Pending', 'Chưa thể xác minh, chờ doanh nghiệp bổ sung') +
      the('Bài toán đang công khai', p.published, 'text-emerald-700', '02_duyet-bai-toan.html?status=Open', 'Sinh viên đang thấy') +
      the('Doanh nghiệp đã xác minh', b.verified, 'text-emerald-700', '03_duyet-doanh-nghiep.html?status=Verified', '') +
      the('Đã từ chối', p.rejected + b.rejected + h.rejected, 'text-slate-800', '04_nhat-ky-duyet.html', p.rejected + ' bài toán · ' + h.rejected + ' học bổng · ' + b.rejected + ' doanh nghiệp');
    var log = kq[1].entries.slice(0, 6);
    $('ad-gan-day').innerHTML = log.length ? log.map(function (l) {
      return '<li class="flex flex-wrap items-baseline gap-x-2 py-2 border-b border-slate-100 last:border-0 text-sm"><span class="font-semibold ' + (l.action === 'Approved' ? 'text-emerald-700' : 'text-red-700') + '">' + (NHAN_HANH_DONG[l.action] || l.action) + '</span>' +
        '<span>' + (l.target === 'business_problem' ? 'bài toán' : l.target === 'scholarship_program' ? 'học bổng' : 'doanh nghiệp') + ' <b>' + A.esc(l.targetName || '#' + l.targetId) + '</b></span><span class="text-slate-500">' + A.esc(A.ngayGio(l.at)) + (l.admin ? ' · ' + A.esc(l.admin) : '') + '</span></li>';
    }).join('') : '<li class="py-3 text-sm text-slate-500">Chưa có quyết định nào.</li>';
  }).catch(function (e) { $('ad-the').innerHTML = '<p role="alert" class="col-span-full text-sm text-red-700 bg-red-50 rounded-lg p-3">' + A.esc(e.message) + '</p>'; });
})();
