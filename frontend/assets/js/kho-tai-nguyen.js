// SV-02 Kho tài nguyên học thuật: tìm kiếm, lọc (loại, khoa, lĩnh vực, công nghệ, TRL), sắp xếp, phân trang.
// - Có máy chủ: GET /api/student-resources?q=&type=&faculty=&field=&keywords=&trlMin=&trlMax=&sort=&page=
//   (hợp đồng ở đầu backend/src/sv/02-kho-tai-nguyen/kho-tai-nguyen.routes.js), rồi vẽ lại bộ lọc và thẻ.
// - Gõ thì tìm sau 350 ms; Enter / "Tìm kiếm", đổi bộ lọc, sang trang thì tìm ngay.
//   Bộ lọc ghi lên địa chỉ trang nên tải lại hay gửi đường dẫn vẫn giữ kết quả.
// - Không có máy chủ (file://, GitHub Pages, máy chủ cũ): báo "chưa kết nối máy chủ", không có dữ liệu mẫu.
// Mọi nội dung lấy từ dữ liệu đều gán bằng textContent, không ghép chuỗi HTML.
(function () {
  'use strict';

  var API_URL = '/api/student-resources';
  var PAGE_SIZE = 9;
  var DEBOUNCE = 350;
  var SORTS = ['newest', 'trl', 'score', 'interest'];
  // Nút "Loại tài nguyên" của giao diện gộp các loại của CSDL
  var TYPE_GROUPS = [
    { label: 'Đề tài NCKH', types: ['Project'] },
    { label: 'Sản phẩm công nghệ', types: ['Product'] },
    { label: 'Bài báo / Luận văn', types: ['Paper', 'Thesis'] },
    { label: 'Giáo trình / Bài giảng', types: ['Textbook', 'Slide'] },
  ];
  var TYPE_STYLE = {
    Product: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Project: 'bg-[#E6F0F7] text-[#1F4E78] border-[#1F4E78]/20',
    Paper: 'bg-violet-50 text-violet-700 border-violet-200',
    Thesis: 'bg-violet-50 text-violet-700 border-violet-200',
    Textbook: 'bg-amber-50 text-amber-700 border-amber-200',
    Slide: 'bg-amber-50 text-amber-700 border-amber-200',
  };

  var $ = function (id) { return document.getElementById(id); };
  var form = $('kho-form'), input = $('kho-search'), grid = $('kho-grid');
  if (!form || !grid) return;
  var els = {
    types: $('kho-types'), faculties: $('kho-faculties'), fields: $('kho-fields'),
    kwSelected: $('kho-kw-selected'), kwSuggest: $('kho-kw-suggest'), kwInput: $('kho-kw-input'),
    trlMin: $('kho-trl-min'), trlMax: $('kho-trl-max'), sort: $('kho-sort'), count: $('kho-count'),
    active: $('kho-active'), note: $('kho-note'), info: $('kho-info'), pages: $('kho-pages'),
    reset: $('kho-reset'), viewGrid: $('kho-view-grid'), viewList: $('kho-view-list'),
  };

  var state = blank();
  var data = null; // câu trả lời API gần nhất
  var seq = 0;
  var timer = null;

  function blank() { return { q: '', types: [], faculty: [], field: [], keywords: [], trlMin: '', trlMax: '', sort: 'newest', page: 1 }; }

  // ---------- Tiện ích ----------
  function h(tag, className, children) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    (children || []).forEach(function (c) {
      if (c === null || c === undefined || c === false || c === '') return;
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return el;
  }
  function icon(name, className) { return h('span', 'material-symbols-outlined ' + (className || 'text-[14px]'), [name]); }
  function normalize(text) {
    return String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  }
  function viDate(iso) {
    return iso ? new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  }
  function btn(className, children, onClick, extra) {
    var b = h('button', className, children);
    b.type = 'button';
    b.addEventListener('click', onClick);
    if (extra) Object.keys(extra).forEach(function (k) { b.setAttribute(k, extra[k]); });
    return b;
  }
  function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function toggle(list, value) {
    var i = list.indexOf(value);
    if (i < 0) list.push(value); else list.splice(i, 1);
  }
  function showNote(text) {
    els.note.textContent = text || '';
    els.note.classList.toggle('hidden', !text);
    els.note.classList.toggle('flex', !!text);
  }
  var same = function (a, b) { return a.length === b.length && a.every(function (x) { return b.indexOf(x) >= 0; }); };

  // ---------- Trạng thái <-> địa chỉ ----------
  function csv(p, key, re) {
    return (p.get(key) || '').split(',').map(function (s) { return s.trim(); }).filter(function (s) { return re.test(s); });
  }
  function readUrl() {
    var p = new URLSearchParams(location.search);
    state = blank();
    state.q = (p.get('q') || '').slice(0, 100);
    state.types = csv(p, 'type', /^(Paper|Project|Product|Thesis|Textbook|Slide)$/);
    state.faculty = csv(p, 'faculty', /^\d+$/);
    state.field = csv(p, 'field', /^\d+$/);
    state.keywords = csv(p, 'keywords', /^.{1,50}$/).slice(0, 10);
    state.trlMin = /^[1-9]$/.test(p.get('trlMin') || '') ? p.get('trlMin') : '';
    state.trlMax = /^[1-9]$/.test(p.get('trlMax') || '') ? p.get('trlMax') : '';
    if (state.trlMin && state.trlMax && Number(state.trlMin) > Number(state.trlMax)) state.trlMin = state.trlMax = '';
    state.sort = SORTS.indexOf(p.get('sort')) >= 0 ? p.get('sort') : 'newest';
    state.page = Math.max(1, Number(p.get('page')) || 1);
  }
  function params() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.types.length) p.set('type', state.types.join(','));
    if (state.faculty.length) p.set('faculty', state.faculty.join(','));
    if (state.field.length) p.set('field', state.field.join(','));
    if (state.keywords.length) p.set('keywords', state.keywords.join(','));
    if (state.trlMin) p.set('trlMin', state.trlMin);
    if (state.trlMax) p.set('trlMax', state.trlMax);
    if (state.sort !== 'newest') p.set('sort', state.sort);
    if (state.page > 1) p.set('page', String(state.page));
    return p;
  }
  function writeUrl() {
    var query = params().toString();
    history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
  }

  // ---------- Vẽ bộ lọc ----------
  function renderTypes() {
    clear(els.types);
    var counts = {};
    (data ? data.types : []).forEach(function (t) { counts[t.type] = t.count; });
    var sum = function (types) { return types.reduce(function (n, t) { return n + (counts[t] || 0); }, 0); };
    function row(label, count, on, onClick) {
      els.types.appendChild(btn('w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition text-left cursor-pointer '
        + (on ? 'bg-[#1F4E78] text-white font-semibold shadow-xs' : 'text-slate-700 hover:bg-slate-100 font-medium'),
      [h('span', '', [label]), h('span', 'text-[11px] px-1.5 py-0.5 rounded ' + (on ? 'bg-white/20' : 'text-slate-500 bg-slate-100'), [count])],
      onClick, { 'aria-pressed': on ? 'true' : 'false' }));
    }
    row('Tất cả', sum(TYPE_GROUPS.reduce(function (a, g) { return a.concat(g.types); }, [])), !state.types.length,
      function () { state.types = []; search(0); });
    TYPE_GROUPS.forEach(function (g) {
      row(g.label, sum(g.types), same(state.types, g.types), function () { state.types = g.types.slice(); search(0); });
    });
  }
  function renderChecks(box, items, idKey, selected, empty) {
    clear(box);
    if (!items.length) { box.appendChild(h('p', 'text-slate-400 text-[11px]', [empty])); return; }
    items.forEach(function (it) {
      var id = String(it[idKey]);
      var cb = h('input', 'w-3.5 h-3.5 rounded text-[#1F4E78] focus:ring-[#1F4E78] accent-[#1F4E78]');
      cb.type = 'checkbox';
      cb.checked = selected.indexOf(id) >= 0;
      cb.addEventListener('change', function () { toggle(selected, id); search(0); });
      box.appendChild(h('label', 'flex items-center justify-between cursor-pointer group', [
        h('div', 'flex items-center gap-2', [cb, h('span', 'text-slate-700 group-hover:text-[#1F4E78]', [it.name])]),
        h('span', 'text-[11px] text-slate-400', [it.count]),
      ]));
    });
  }
  function renderKeywords() {
    clear(els.kwSelected); clear(els.kwSuggest);
    state.keywords.forEach(function (k) {
      els.kwSelected.appendChild(h('span', 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E6F0F7] text-[#1F4E78] text-[11px] font-semibold', [
        k, btn('flex items-center cursor-pointer hover:text-red-600', [icon('close')], function () { toggle(state.keywords, k); search(0); }, { 'aria-label': 'Bỏ ' + k }),
      ]));
    });
    ((data && data.keywords.suggested) || []).forEach(function (k) {
      if (state.keywords.some(function (s) { return normalize(s) === normalize(k.name); })) return;
      els.kwSuggest.appendChild(btn('px-2 py-0.5 rounded-full bg-[#F1F4FA] text-slate-600 hover:text-[#1F4E78] hover:bg-[#E6F0F7] text-[11px] transition-colors cursor-pointer',
        ['+ ' + k.name + ' (' + k.count + ')'], function () { addKeyword(k.name); }));
    });
  }
  function addKeyword(name) {
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 50);
    if (!name || state.keywords.length >= 10) return;
    if (!state.keywords.some(function (s) { return normalize(s) === normalize(name); })) state.keywords.push(name);
    search(0);
  }
  function fillTrl(select, value, label) {
    clear(select);
    select.appendChild(h('option', '', [label])).value = '';
    for (var i = 1; i <= 9; i++) select.appendChild(h('option', '', ['TRL ' + i])).value = String(i);
    select.value = value;
  }

  // ---------- Vẽ kết quả ----------
  function card(r) {
    var trlBadge = r.trlLevel ? h('div', 'flex items-center gap-1.5 shrink-0 bg-[#F1F4FA] px-2 py-0.5 rounded', [
      h('span', 'text-[11px] font-semibold font-mono text-[#1F4E78]', ['TRL ' + r.trlLevel]),
      h('div', 'w-7 h-1.5 bg-slate-200 rounded-full overflow-hidden', [h('div', 'bg-[#1F4E78] h-full')]),
    ]) : null;
    if (trlBadge) trlBadge.querySelector('.h-full').style.width = Math.round(r.trlLevel / 9 * 100) + '%';
    var who = [r.teamName, r.lecturer ? 'GVHD: ' + r.lecturer : (r.authors || null)].filter(Boolean).join(' · ');
    var tags = [r.field ? h('span', 'px-2 py-0.5 rounded-full bg-[#E6F0F7] text-[#1F4E78] font-medium shrink-0', [r.field.name]) : null]
      .concat(r.keywords.slice(0, 2).map(function (k) { return h('span', 'px-2 py-0.5 rounded-full bg-[#F5F7FA] text-slate-600 shrink-0', [k]); }));
    if (r.keywords.length > 2) tags.push(h('span', 'px-1.5 py-0.5 rounded-full bg-slate-200 text-slate-700 font-medium shrink-0 text-[11px]', ['+' + (r.keywords.length - 2)]));
    var link = h('a', 'text-xs font-semibold text-[#1F4E78] hover:text-[#163A59] flex items-center gap-1', ['Xem chi tiết ', icon('arrow_forward', 'text-[16px]')]);
    link.href = '03_chi-tiet-tai-nguyen.html?id=' + encodeURIComponent(r.resourceId);
    return h('article', 'bg-white rounded-xl border border-slate-200 shadow-xs p-4 hover:shadow-md hover:border-slate-300 transition flex flex-col justify-between h-full group', [
      h('div', '', [
        h('div', 'flex items-center justify-between gap-1 mb-2.5', [
          h('div', 'flex items-center gap-1.5 flex-wrap', [
            h('span', 'px-2 py-0.5 rounded text-[11px] font-semibold border ' + (TYPE_STYLE[r.type] || TYPE_STYLE.Project), [r.typeLabel]),
            h('span', 'px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700', ['✓ Đã thẩm định']),
          ]),
          trlBadge,
        ]),
        h('h3', 'text-base font-semibold text-[#1A1A1A] group-hover:text-[#1F4E78] transition-colors line-clamp-2 mb-2 leading-snug', [r.title]),
        who ? h('div', 'text-xs text-slate-600 flex items-center gap-1.5 mb-2.5', [icon('groups', 'text-[16px] text-slate-400'), h('span', 'truncate', [who])]) : null,
        h('div', 'flex items-center gap-1 overflow-hidden whitespace-nowrap mb-3 text-xs', tags),
        r.abstract ? h('p', 'text-xs text-slate-600 line-clamp-2 mb-3 leading-relaxed', [r.abstract]) : null,
      ]),
      h('div', 'pt-2.5 border-t border-slate-100 flex items-center justify-between', [h('span', 'text-xs text-slate-500 font-medium', [viDate(r.publishedAt)]), link]),
    ]);
  }
  function renderCards() {
    clear(grid);
    grid.className = state.view === 'list' ? 'grid grid-cols-1 gap-4' : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4';
    if (!data) return;
    if (!data.items.length) {
      var filtered = !!(state.q || state.types.length || state.faculty.length || state.field.length || state.keywords.length || state.trlMin || state.trlMax);
      grid.appendChild(h('div', 'col-span-full bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center', [
        icon('search_off', 'text-[40px] text-slate-300'),
        h('p', 'text-sm font-semibold text-[#1A1A1A] mt-2', [filtered ? 'Không có công trình nào khớp bộ lọc' : 'Kho chưa có công trình nào được công khai']),
        filtered ? h('p', 'text-xs text-slate-500 mt-1', ['Thử bỏ bớt bộ lọc hoặc đổi từ khóa.']) : null,
      ]));
      return;
    }
    data.items.forEach(function (r) { grid.appendChild(card(r)); });
  }
  function renderActive() {
    clear(els.active);
    if (!data) return;
    var tags = [];
    function tag(text, remove) {
      tags.push(h('span', 'inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F1F4FA] text-slate-700 text-xs border border-slate-200', [
        text, btn('flex items-center cursor-pointer hover:text-red-600', [icon('close')], function () { remove(); search(0); }, { 'aria-label': 'Bỏ ' + text }),
      ]));
    }
    if (state.q) tag('“' + state.q + '”', function () { state.q = ''; input.value = ''; });
    if (state.types.length) {
      var g = TYPE_GROUPS.filter(function (x) { return same(x.types, state.types); })[0];
      tag(g ? g.label : state.types.join(', '), function () { state.types = []; });
    }
    data.faculties.forEach(function (f) { if (state.faculty.indexOf(String(f.facultyId)) >= 0) tag(f.name, function () { toggle(state.faculty, String(f.facultyId)); }); });
    data.fields.forEach(function (f) { if (state.field.indexOf(String(f.fieldId)) >= 0) tag(f.name, function () { toggle(state.field, String(f.fieldId)); }); });
    state.keywords.forEach(function (k) { tag(k, function () { toggle(state.keywords, k); }); });
    if (state.trlMin || state.trlMax) tag('TRL: ' + (state.trlMin || 1) + ' - ' + (state.trlMax || 9), function () { state.trlMin = state.trlMax = ''; });
    els.active.classList.toggle('hidden', !tags.length);
    els.active.classList.toggle('flex', !!tags.length);
    if (!tags.length) return;
    els.active.appendChild(h('span', 'text-xs text-slate-500', ['Đang áp dụng:']));
    tags.forEach(function (t) { els.active.appendChild(t); });
    els.active.appendChild(btn('text-xs text-red-600 hover:underline cursor-pointer ml-1 font-medium', ['Xóa tất cả'], resetAll));
  }
  function renderPages() {
    clear(els.pages);
    if (!data || data.totalPages <= 1) return;
    var cur = data.page, last = data.totalPages;
    var NAV = 'px-3 py-1.5 rounded-lg border border-slate-200 text-[#1A1A1A] hover:bg-[#F1F4FA] text-xs font-medium flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed';
    function go(p) { state.page = p; search(0, true); }
    var prev = btn(NAV, [icon('chevron_left', 'text-[16px]'), 'Trước'], function () { go(cur - 1); });
    prev.disabled = cur <= 1;
    els.pages.appendChild(prev);
    var shown = [];
    for (var p = 1; p <= last; p++) if (p === 1 || p === last || Math.abs(p - cur) <= 1) shown.push(p);
    var before = 0;
    shown.forEach(function (p) {
      if (before && p - before > 1) els.pages.appendChild(h('span', 'px-1 text-slate-400 text-xs', ['...']));
      els.pages.appendChild(p === cur
        ? h('span', 'w-8 h-8 rounded-lg bg-[#1F4E78] text-white text-xs font-semibold flex items-center justify-center shadow-xs', [p])
        : btn('w-8 h-8 rounded-lg text-[#1A1A1A] hover:bg-[#F1F4FA] text-xs font-medium flex items-center justify-center transition-colors cursor-pointer', [p], function () { go(p); }));
      before = p;
    });
    var next = btn(NAV, ['Sau', icon('chevron_right', 'text-[16px]')], function () { go(cur + 1); });
    next.disabled = cur >= last;
    els.pages.appendChild(next);
  }
  function render() {
    renderTypes();
    renderChecks(els.faculties, data ? data.faculties : [], 'facultyId', state.faculty, 'Chưa có dữ liệu');
    renderChecks(els.fields, data ? data.fields : [], 'fieldId', state.field, 'Chưa có dữ liệu');
    renderKeywords();
    fillTrl(els.trlMin, state.trlMin, 'Từ');
    fillTrl(els.trlMax, state.trlMax, 'Đến');
    els.sort.value = state.sort;
    renderActive();
    renderCards();
    renderPages();
    els.viewGrid.className = 'p-1 rounded cursor-pointer ' + (state.view === 'list' ? 'text-slate-500 hover:text-[#1A1A1A]' : 'bg-white text-[#1F4E78] shadow-xs');
    els.viewList.className = 'p-1 rounded cursor-pointer ' + (state.view === 'list' ? 'bg-white text-[#1F4E78] shadow-xs' : 'text-slate-500 hover:text-[#1A1A1A]');
    Array.prototype.forEach.call(document.querySelectorAll('[data-trend]'), function (b) {
      var on = !!state.q && normalize(b.getAttribute('data-trend')) === normalize(state.q);
      b.classList.toggle('bg-[#E6F0F7]', on); b.classList.toggle('font-semibold', on);
      b.classList.toggle('bg-[#F1F4FA]', !on);
    });
    if (!data) { els.count.textContent = 'Chưa có kết quả'; els.info.textContent = ''; return; }
    clear(els.count);
    els.count.appendChild(document.createTextNode('Tìm thấy '));
    els.count.appendChild(h('strong', 'text-[#1F4E78] font-semibold', [data.total]));
    els.count.appendChild(document.createTextNode(' kết quả công trình' + (data.total !== data.totalAll ? ' (trên ' + data.totalAll + ' công trình công khai)' : '')));
    var from = data.total ? (data.page - 1) * data.pageSize + 1 : 0;
    els.info.textContent = data.total ? 'Hiển thị ' + from + ' - ' + (from + data.items.length - 1) + ' trên tổng số ' + data.total + ' công trình' : '';
  }

  // ---------- Gọi API ----------
  function load() {
    var mine = ++seq;
    writeUrl();
    var p = params();
    p.set('pageSize', String(PAGE_SIZE));
    grid.setAttribute('aria-busy', 'true');
    return fetch(API_URL + '?' + p.toString(), { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) { return { res: res, body: body }; });
      })
      .then(function (r) {
        if (mine !== seq) return;
        if (r.res.status === 401 || r.res.status === 403) { showNote('Phiên đăng nhập không còn hiệu lực hoặc tài khoản không phải sinh viên.'); return; }
        if (!r.res.ok || !Array.isArray(r.body.items)) throw new Error((r.body && r.body.message) || 'Máy chủ lỗi');
        data = r.body;
        state.page = data.page;
        showNote('');
        render();
        writeUrl();
      })
      .catch(function (err) {
        if (mine !== seq) return;
        data = null;
        showNote(err instanceof TypeError || /Máy chủ lỗi/.test(err.message)
          ? 'Chưa kết nối được máy chủ nên chưa tải được kho tài nguyên (mở trang qua http://localhost:3000).'
          : err.message);
        render();
      })
      .then(function () { if (mine === seq) grid.removeAttribute('aria-busy'); });
  }
  // wait: 0 = tìm ngay; page=true giữ nguyên số trang (đang chuyển trang)
  function search(wait, keepPage) {
    if (!keepPage) state.page = 1;
    clearTimeout(timer);
    if (wait) timer = setTimeout(load, wait); else load();
  }
  function resetAll() {
    var view = state.view;
    state = blank();
    state.view = view;
    input.value = '';
    els.kwInput.value = '';
    search(0);
  }

  // ---------- Sự kiện ----------
  form.addEventListener('submit', function (e) { e.preventDefault(); state.q = input.value.replace(/\s+/g, ' ').trim(); search(0); });
  input.addEventListener('input', function () { state.q = input.value.replace(/\s+/g, ' ').trim(); search(DEBOUNCE); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-trend]'), function (b) {
    b.addEventListener('click', function () { state.q = b.getAttribute('data-trend'); input.value = state.q; search(0); });
  });
  els.kwInput.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    addKeyword(els.kwInput.value);
    els.kwInput.value = '';
  });
  function onTrl() {
    var lo = els.trlMin.value, hi = els.trlMax.value;
    if (lo && hi && Number(lo) > Number(hi)) { // đảo lại cho khớp thay vì báo lỗi
      state.trlMin = hi; state.trlMax = lo;
    } else { state.trlMin = lo; state.trlMax = hi; }
    search(0);
  }
  els.trlMin.addEventListener('change', onTrl);
  els.trlMax.addEventListener('change', onTrl);
  els.sort.addEventListener('change', function () { state.sort = SORTS.indexOf(els.sort.value) >= 0 ? els.sort.value : 'newest'; search(0); });
  els.reset.addEventListener('click', resetAll);
  els.viewGrid.addEventListener('click', function () { state.view = 'grid'; renderCards(); render(); });
  els.viewList.addEventListener('click', function () { state.view = 'list'; renderCards(); render(); });

  readUrl();
  state.view = 'grid';
  input.value = state.q;
  render();
  load();
})();
