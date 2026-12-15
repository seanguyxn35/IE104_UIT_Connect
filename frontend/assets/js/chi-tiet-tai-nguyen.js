// SV-03 Chi tiết tài liệu (id lấy từ ?id=): nội dung thật, tải PDF gốc, lưu / bỏ lưu vào kho SV-12.
//   GET /api/student-resources/:id, GET .../:id/file; PUT /api/student-saved-resources/:id, DELETE /api/student-saved-resources
// Không có id: giữ trang mẫu, các nút báo rõ là dữ liệu mẫu. Có id mà không tải được: chỉ hiện lỗi, không hiện trang mẫu.
(function () {
  'use strict';
  var id = Number(new URLSearchParams(location.search).get('id')) || 0;
  var $ = function (x) { return document.getElementById(x); };
  var root = $('tl-root'), save = $('tl-save');
  var saved = false;

  function el(tag, className, text) {
    var e = document.createElement(tag);
    e.className = className;
    e.textContent = text;
    return e;
  }
  async function call(path, method, body) {
    var res;
    try {
      res = await fetch(path, {
        method: method || 'GET', credentials: 'same-origin',
        headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body),
      });
    } catch (e) { throw new Error('Chưa kết nối được máy chủ' + (method ? ', thay đổi chưa được lưu.' : '.')); }
    var json = await res.json().catch(function () { return null; });
    if (res.status === 401) throw new Error('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
    if (!res.ok || !json) throw new Error((json && json.message) || 'Chưa kết nối được máy chủ.');
    return json;
  }

  // ---------- Tải PDF ----------
  async function taiPdf() {
    if (!id) return alert('Trang này đang hiển thị dữ liệu mẫu nên chưa có tệp PDF để tải.');
    try { location.href = (await call('/api/student-resources/' + id + '/file')).url; } catch (e) { alert(e.message); }
  }
  document.querySelectorAll('button[aria-label="Tải tệp PDF"], section button').forEach(function (b) {
    var label = (b.getAttribute('aria-label') || '') + ' ' + b.textContent;
    if (/Tải tệp PDF|Tải PDF/.test(label)) b.addEventListener('click', taiPdf);
  });

  // ---------- Lưu / bỏ lưu ----------
  var msg = el('p', 'text-xs text-slate-600 mt-3 md:text-right', '');
  msg.setAttribute('role', 'status');
  save.closest('section').appendChild(msg);
  function veNutLuu() {
    var label = saved ? 'Bỏ lưu tài liệu' : 'Lưu tài liệu';
    save.setAttribute('aria-pressed', saved);
    save.setAttribute('aria-label', label);
    save.title = label;
    save.classList.toggle('text-[#1F4E78]', saved);
    save.classList.toggle('text-slate-600', !saved);
    save.querySelector('.material-symbols-outlined').style.fontVariationSettings = saved ? '"FILL" 1' : '';
  }
  save.addEventListener('click', async function () {
    if (!id) { msg.textContent = 'Trang này đang hiển thị dữ liệu mẫu nên chưa lưu được.'; return; }
    save.disabled = true;
    try {
      if (saved) await call('/api/student-saved-resources', 'DELETE', { resourceIds: [id] });
      else await call('/api/student-saved-resources/' + id, 'PUT');
      saved = !saved;
      veNutLuu();
      msg.textContent = saved ? 'Đã lưu. ' : 'Đã bỏ lưu.';
      if (saved) {
        var a = el('a', 'font-semibold text-[#1F4E78] hover:underline', 'Mở Kho tài nguyên đã lưu');
        a.href = '12_kho-tai-nguyen-da-luu.html';
        msg.appendChild(a);
      }
    } catch (e) { msg.textContent = e.message; }
    save.disabled = false;
  });

  // ---------- Nội dung tài liệu ----------
  function ve(r) {
    document.title = r.title + ' - UIT Connect';
    $('tl-crumb').textContent = r.title;
    $('tl-title').textContent = r.title;
    $('tl-type').textContent = r.typeLabel;
    if (r.field) {
      $('tl-field').textContent = r.field.name;
      $('tl-field').href = '02_kho-tai-nguyen-hoc-thuat.html?field=' + r.field.fieldId;
    } else { $('tl-field').nextElementSibling.remove(); $('tl-field').remove(); }
    var ngay = r.publishedAt && new Date(r.publishedAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });
    var meta = $('tl-meta');
    meta.replaceChildren();
    [r.authors && 'Tác giả: ' + r.authors, r.teamName && 'Nhóm: ' + r.teamName, r.lecturer && 'GVHD: ' + r.lecturer, r.faculty && r.faculty.name,
      r.venue, ngay, r.trlLevel && 'TRL ' + r.trlLevel, r.pageCount && r.pageCount + ' trang', r.doi && 'DOI: ' + r.doi]
      .filter(Boolean).forEach(function (t, i) {
        if (i) meta.appendChild(el('span', '', '•'));
        meta.appendChild(el('span', '', t));
      });
    $('tl-abstract').textContent = r.abstract || 'Tài liệu này chưa có tóm tắt.';
    $('tl-more').remove(); // tóm tắt đã hiện đủ
    if (r.keywords.length) {
      $('tl-keywords').replaceChildren(el('span', 'text-xs text-slate-500 font-medium mr-1', 'Từ khóa:'));
      r.keywords.forEach(function (k) {
        var a = el('a', 'px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs transition-colors', k);
        a.href = '02_kho-tai-nguyen-hoc-thuat.html?keywords=' + encodeURIComponent(k);
        $('tl-keywords').appendChild(a);
      });
    } else $('tl-keywords').remove();
    $('tl-viewer').remove(); // khung xem chỉ là hình minh họa của bài mẫu, không phải PDF của tài liệu này
    saved = r.saved;
    veNutLuu();
  }

  if (!id) return;
  root.style.visibility = 'hidden'; // không để lộ nội dung mẫu trong lúc tải
  call('/api/student-resources/' + id).then(ve).catch(function (e) {
    root.replaceChildren(el('p', 'bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-700', e.message));
    var a = el('a', 'block text-center text-sm font-semibold text-[#1F4E78] hover:underline', 'Về Kho tài nguyên học thuật');
    a.href = '02_kho-tai-nguyen-hoc-thuat.html';
    root.appendChild(a);
  }).then(function () { root.style.visibility = ''; });
})();
