// ADM-04 Nhật ký duyệt: 100 quyết định mới nhất của Admin (chỉ đọc).
(function () {
  'use strict';
  var A = window.Admin, $ = function (id) { return document.getElementById(id); };
  var HANH_DONG = { Approved: ['Duyệt', 'text-emerald-700'], Rejected: ['Từ chối', 'text-red-700'], Hidden: ['Ẩn', 'text-slate-700'], Banned: ['Khóa', 'text-red-700'] };
  var DOI_TUONG = { business_problem: 'Bài toán R&D', business_profile: 'Doanh nghiệp', scholarship_program: 'Học bổng & tài trợ' };
  var LIEN_KET = { business_problem: '02_duyet-bai-toan.html?id=', business_profile: '03_duyet-doanh-nghiep.html?id=', scholarship_program: '05_duyet-hoc-bong.html?id=' };
  A.goi('/api/admin/moderation-log').then(function (d) {
    $('ad-dem').textContent = d.entries.length >= d.limit ? d.limit + ' quyết định mới nhất' : d.entries.length + ' quyết định';
    $('ad-ds').innerHTML = d.entries.length ? d.entries.map(function (l) {
      var h = HANH_DONG[l.action] || [l.action, ''];
      var ten = A.esc(l.targetName || '#' + l.targetId);
      return '<tr class="border-t border-slate-100"><td class="py-3 pr-3 text-sm whitespace-nowrap">' + A.esc(A.ngayGio(l.at)) + '</td><td class="py-3 pr-3 font-semibold ' + h[1] + '">' + h[0] + '</td>' +
        '<td class="py-3 pr-3 text-sm">' + (DOI_TUONG[l.target] || A.esc(l.target)) + '</td><td class="py-3 pr-3 text-sm">' + (LIEN_KET[l.target] ? '<a class="text-[#1F4E78] underline" href="' + LIEN_KET[l.target] + l.targetId + '">' + ten + '</a>' : ten) + '</td>' +
        '<td class="py-3 pr-3 text-sm">' + A.esc(l.admin || '') + '</td><td class="py-3 text-sm text-slate-600">' + A.esc(l.reason || '') + '</td></tr>';
    }).join('') : '<tr><td colspan="6" class="py-10 text-center text-slate-500">Chưa có quyết định nào.</td></tr>';
  }).catch(function (e) { $('ad-ds').innerHTML = '<tr><td colspan="6" class="py-6"><p role="alert" class="text-sm text-red-700 bg-red-50 rounded-lg p-3">' + A.esc(e.message) + '</p></td></tr>'; });
})();
