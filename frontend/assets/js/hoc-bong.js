// SV-10: tìm, lọc, sắp xếp và chia tab trên các thẻ học bổng mẫu (chưa có API học bổng).
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var oTim = $('hb-tim'), oNam = $('hb-nam'), oGia = $('hb-gia'), oLoai = $('hb-loai'), oHan = $('hb-han');
  var ds = $('hb-ds'), trong = $('hb-trong'), dem = $('hb-dem');
  var cards = Array.prototype.slice.call(ds.querySelectorAll(':scope > article'));
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-tab]'));
  var vachChon = tabs[0].querySelector('[data-vach]');
  var tab = 'hoc-bong';

  function tachTu(text) {
    return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[đĐ]/g, 'd').toLowerCase()
      .split(/[^a-z0-9]+/).filter(Boolean);
  }

  // Bỏ tên biểu tượng và nhãn nút để gõ "school", "ứng tuyển" không khớp mọi thẻ.
  var tuCuaThe = new Map(cards.map(function (card) {
    var ban = card.cloneNode(true);
    ban.querySelectorAll('.material-symbols-outlined, button').forEach(function (el) { el.remove(); });
    return [card, tachTu(ban.textContent)];
  }));

  // Quỹ tài trợ đề tài và Chiến dịch gây quỹ chưa có dữ liệu.
  function thuocTab(card, ten) {
    return ten === 'hoc-bong' || (ten === 'da-ung-tuyen' && 'daUngTuyen' in card.dataset);
  }

  var KHOANG_GIA = {
    'duoi-30': function (g) { return g < 30e6; },
    '30-50': function (g) { return g >= 30e6 && g <= 50e6; },
    'tren-50': function (g) { return g > 50e6; }
  };

  function loc() {
    var tuKhoa = tachTu(oTim.value);
    var trongTab = 0, hien = 0;
    cards.forEach(function (card) {
      var d = card.dataset;
      var coTrongTab = thuocTab(card, tab);
      // Khớp đầu từ, không khớp giữa từ: "AI" không ra "tài", "bài".
      var khop = coTrongTab
        && tuKhoa.every(function (k) { return tuCuaThe.get(card).some(function (t) { return t.indexOf(k) === 0; }); })
        && (!oNam.value || !d.nam || d.nam.split(' ').indexOf(oNam.value) !== -1) // không ghi năm = mọi năm
        && (!oGia.value || KHOANG_GIA[oGia.value](Number(d.gia)))
        && (!oLoai.value || d.loai === oLoai.value);
      card.classList.toggle('hidden', !khop);
      if (coTrongTab) trongTab++;
      if (khop) hien++;
    });

    var chieu = oHan.value === 'xa' ? -1 : 1;
    cards.slice().sort(function (a, b) { return chieu * a.dataset.han.localeCompare(b.dataset.han); })
      .forEach(function (card) { ds.appendChild(card); });

    dem.textContent = 'Hiển thị ' + hien + ' trên tổng số ' + trongTab + ' học bổng';
    dem.parentElement.classList.toggle('hidden', hien === 0);
    trong.classList.toggle('hidden', hien > 0);
    $('hb-trong-tieu-de').textContent = trongTab ? 'Không tìm thấy học bổng phù hợp' : 'Chưa có dữ liệu cho mục này';
    $('hb-trong-goi-y').classList.toggle('hidden', !trongTab);
    $('hb-xoa-loc').classList.toggle('hidden', !trongTab);
  }

  function chonTab(nut) {
    tab = nut.dataset.tab;
    tabs.forEach(function (t) {
      var chon = t === nut;
      t.setAttribute('aria-pressed', String(chon));
      t.classList.toggle('text-primary', chon);
      t.classList.toggle('text-text-muted', !chon);
      t.classList.toggle('hover:text-on-surface', !chon);
      var so = t.querySelector('[data-so]');
      ['bg-brand-light-blue', 'text-primary'].forEach(function (c) { so.classList.toggle(c, chon); });
      ['bg-surface-container-high', 'text-on-surface-variant'].forEach(function (c) { so.classList.toggle(c, !chon); });
    });
    nut.appendChild(vachChon);
    loc();
  }

  function xoaLoc() {
    oTim.value = oNam.value = oGia.value = oLoai.value = '';
    loc();
    oTim.focus();
  }

  tabs.forEach(function (t) {
    t.querySelector('[data-so]').textContent = cards.filter(function (c) { return thuocTab(c, t.dataset.tab); }).length;
    t.addEventListener('click', function () { chonTab(t); });
  });
  oTim.addEventListener('input', loc);
  oTim.addEventListener('keydown', function (e) { if (e.key === 'Escape') { oTim.value = ''; loc(); } });
  [oNam, oGia, oLoai, oHan].forEach(function (o) { o.addEventListener('change', loc); });
  $('hb-xoa-loc').addEventListener('click', xoaLoc);
  loc(); // trình duyệt có thể giữ lại giá trị ô lọc khi bấm Quay lại
})();
