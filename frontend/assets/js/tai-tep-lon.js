// Gửi tệp lớn khi máy chủ chạy trên Vercel (Vercel chặn thân yêu cầu trên ~4,5 MB).
// window.TaiTepLon.fetch(url, tuyChon) dùng y như fetch:
//   - thân là tệp ≤ 4 MB hoặc không phải tệp: gọi fetch bình thường;
//   - tệp lớn hơn: xin liên kết ký sẵn (POST /api/uploads), đẩy tệp thẳng lên Supabase Storage,
//     rồi gọi url cũ không kèm thân, chỉ kèm header X-Upload-Key (máy chủ: backend/src/shared/taiTepLon.js).
// Luôn trả về Response; lỗi ở bước tải lên được đổi thành Response { code, message } để code gọi xử lý như lỗi API.
(function () {
  var NGUONG = 4 * 1024 * 1024;

  function loi(status, code, message) {
    return new Response(JSON.stringify({ code: code, message: message }), {
      status: status, headers: { 'Content-Type': 'application/json' }
    });
  }

  function fetchTep(url, tuyChon) {
    tuyChon = tuyChon || {};
    var tep = tuyChon.body;
    if (!(tep instanceof Blob) || tep.size <= NGUONG) return fetch(url, tuyChon);

    return fetch('/api/uploads', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ size: tep.size }),
      signal: tuyChon.signal
    }).then(function (res) {
      if (!res.ok) return res;
      return res.json().then(function (cho) {
        return fetch(cho.url, {
          method: 'PUT',
          headers: { 'Content-Type': tep.type || 'application/octet-stream' },
          body: tep,
          signal: tuyChon.signal
        }).then(function (kho) {
          if (!kho.ok) {
            return kho.status === 413
              ? loi(413, 'FILE_TOO_LARGE', 'Tệp vượt quá dung lượng cho phép.')
              : loi(502, 'UPLOAD_FAILED', 'Không tải được tệp lên kho lưu trữ, hãy thử lại.');
          }
          var headers = new Headers(tuyChon.headers);
          headers.set('X-Upload-Key', cho.key);
          return fetch(url, Object.assign({}, tuyChon, { headers: headers, body: undefined }));
        }, function () {
          return loi(502, 'UPLOAD_FAILED', 'Không tải được tệp lên kho lưu trữ, hãy thử lại.');
        });
      });
    });
  }

  window.TaiTepLon = { fetch: fetchTep };
})();
