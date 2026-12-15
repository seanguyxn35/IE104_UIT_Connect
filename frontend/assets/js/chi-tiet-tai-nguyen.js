// SV-03: nút "Tải PDF" tải đúng tệp PDF gốc qua GET /api/student-resources/:id/file (id lấy từ ?id=).
// Không có máy chủ hoặc không có id thì báo rõ, không tải gì.
(function () {
  var id = new URLSearchParams(location.search).get('id');
  function baoLoi(msg) { alert(msg); }
  async function taiPdf() {
    if (!id) return baoLoi('Trang này đang hiển thị dữ liệu mẫu nên chưa có tệp PDF để tải.');
    try {
      var res = await fetch('/api/student-resources/' + encodeURIComponent(id) + '/file', { credentials: 'same-origin' });
      var data = await res.json().catch(function () { return {}; });
      if (!res.ok) return baoLoi(data.message || 'Không tải được tệp PDF.');
      location.href = data.url;
    } catch (e) {
      baoLoi('Chưa kết nối được máy chủ nên chưa tải được tệp PDF.');
    }
  }
  document.querySelectorAll('button[aria-label="Tải tệp PDF"], section button').forEach(function (b) {
    var label = (b.getAttribute('aria-label') || '') + ' ' + b.textContent;
    if (/Tải tệp PDF|Tải PDF/.test(label)) b.addEventListener('click', taiPdf);
  });
})();
