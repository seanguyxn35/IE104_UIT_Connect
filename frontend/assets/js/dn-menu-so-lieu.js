// Số liệu thật cho huy hiệu ở menu trái và chuông thông báo của các trang Doanh nghiệp (thay số cứng trong HTML):
//   - "Hộp thư kết nối": proposal đang chờ phản hồi     (GET /api/business-dashboard → counts.newProposals)
//   - "Không gian đàm phán": phòng đang chờ DN xác nhận  (counts.awaitingConfirmation)
//   - Chuông: thông báo chưa đọc                          (GET /api/account/notifications/unread-count)
// Số bằng 0 thì ẩn huy hiệu. Không có máy chủ (file://, GitHub Pages) hoặc API lỗi: giữ nguyên số mẫu trong HTML.
(function () {
  'use strict';
  if (!/^https?:$/.test(window.location.protocol)) return;

  function huyHieuCuaLienKet(hauToHref) {
    var a = document.querySelector('aside a[href$="' + hauToHref + '"], nav a[href$="' + hauToHref + '"]');
    if (!a) return null;
    var o = a.lastElementChild;
    return o && /^\d+$/.test(o.textContent.trim()) ? o : null;
  }
  function datSo(o, so) {
    if (!o) return;
    o.textContent = so > 99 ? '99+' : String(so);
    o.classList.toggle('hidden', so === 0);
  }
  function lay(duong) {
    return fetch(duong, { credentials: 'same-origin' }).then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); });
  }

  var oThu = huyHieuCuaLienKet('08_hop-thu-ket-noi.html');
  var oDamPhan = huyHieuCuaLienKet('09_khong-gian-dam-phan.html');
  var nutChuong = document.querySelector('button[aria-label="Thông báo"]');
  var oChuong = nutChuong && nutChuong.lastElementChild && /^\d+$/.test(nutChuong.lastElementChild.textContent.trim()) ? nutChuong.lastElementChild : null;

  if (oThu || oDamPhan) {
    lay('/api/business-dashboard').then(function (d) {
      datSo(oThu, d.counts.newProposals);
      datSo(oDamPhan, d.counts.awaitingConfirmation);
    }, function () { /* giữ số mẫu */ });
  }
  if (oChuong) {
    lay('/api/account/notifications/unread-count').then(function (d) { datSo(oChuong, d.unread); }, function () { /* giữ số mẫu */ });
  }
})();
