// Đồng bộ trạng thái xác minh THẬT của doanh nghiệp (GET /api/business-profile) với các dải báo viết sẵn trong trang DN.
//   [data-xm-banner]: dải "đang chờ xác minh", ẩn khi đã Verified.
//   [data-xm-chip]  : nhãn trạng thái cạnh tên công ty ở thanh trên (01_ban-lam-viec).
// Không có máy chủ hoặc lỗi: giữ nguyên nội dung viết sẵn.
(function () {
  'use strict';
  var bang = [].slice.call(document.querySelectorAll('[data-xm-banner]'));
  var chip = [].slice.call(document.querySelectorAll('[data-xm-chip]'));
  if (!bang.length && !chip.length) return;
  if (!/^https?:$/.test(location.protocol)) return;
  var NHAN = {
    Verified: { ten: 'Đã xác minh', chu: 'text-emerald-600', cham: 'bg-emerald-500' },
    Pending: { ten: 'Đang chờ xác minh', chu: 'text-amber-600', cham: 'bg-amber-500' },
    Rejected: { ten: 'Hồ sơ bị từ chối', chu: 'text-red-600', cham: 'bg-red-500' }
  };
  fetch('/api/business-profile', { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (p) {
    if (!p || !NHAN[p.verifiedStatus]) return;
    var n = NHAN[p.verifiedStatus];
    if (p.verifiedStatus === 'Verified') bang.forEach(function (e) { e.hidden = true; e.style.display = 'none'; });
    chip.forEach(function (e) {
      e.className = e.className.replace(/text-(amber|emerald|red)-600/, n.chu);
      var cham = e.querySelector('span');
      if (cham) cham.className = cham.className.replace(/bg-(amber|emerald|red)-500/, n.cham);
      e.lastChild.nodeType === 3 ? (e.lastChild.nodeValue = n.ten) : e.appendChild(document.createTextNode(n.ten));
    });
  }).catch(function () { /* giữ nguyên */ });
})();
