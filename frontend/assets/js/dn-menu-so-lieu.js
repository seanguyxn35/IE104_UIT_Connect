// Số trên chuông ở header của các trang Doanh nghiệp: proposal đang chờ phản hồi
// (GET /api/business-dashboard → counts.newProposals), vẽ bằng UitChuong của app-shell.js.
// Không có máy chủ (file://, GitHub Pages) hoặc API lỗi: chuông không hiện số.
// Không cộng "thông báo chưa đọc": chưa có chỗ nào đánh dấu đã đọc nên số đó chỉ tăng.
(function () {
  'use strict';
  if (!window.UitChuong || !/^https?:$/.test(window.location.protocol)) return;

  fetch('/api/business-dashboard', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
    .then(function (d) {
      window.UitChuong.dat([{ so: d.counts.newProposals, chu: 'proposal chờ phản hồi', href: '08_hop-thu-ket-noi.html' }]);
    }, function () { /* chuông để trống */ });
})();
