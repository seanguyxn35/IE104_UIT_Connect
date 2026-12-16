// SV-12 Kho tài nguyên đã lưu: tìm, lọc (loại, lĩnh vực, Đọc sau), sắp xếp, phân trang, chọn nhiều để tải PDF / bỏ lưu.
// - API /api/student-saved-resources (hợp đồng ở đầu backend/src/sv/12-kho-da-luu/kho-da-luu.routes.js). Lưu tài liệu ở SV-03.
// - Bộ lọc ghi lên địa chỉ trang. Lựa chọn giữ nguyên khi sang trang, bỏ khi đổi bộ lọc (để không bỏ lưu nhầm mục đang khuất).
// - Không có máy chủ: báo "chưa kết nối", không có dữ liệu mẫu.
// Mọi nội dung lấy từ dữ liệu đều gán bằng textContent, không ghép chuỗi HTML.
(function () {
  'use strict';

  var API = '/api/student-saved-resources';
  var DEBOUNCE = 350;
  var MAX_SELECT = 200; // khớp giới hạn một lần bỏ lưu của máy chủ
  var OFFLINE = 'Chưa kết nối được máy chủ';
  var $ = function (id) { return document.getElementById(id); };
  var all = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var grid = $('saved-grid'), search = $('saved-search'), clearBtn = $('search-clear');
  var fieldBadge = $('field-badge'), fieldReset = $('field-reset');
  var SORTS = all('.sort-opt').map(function (b) { return b.dataset.sort; });

  var state = readUrl();
  var data = null;        // câu trả lời API gần nhất
  var picked = new Map(); // resourceId -> tài liệu đang chọn
  var seq = 0, timer = null, downloading = false;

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
  function icon(name, className) { return h('span', 'material-symbols-outlined ' + className, [name]); }
  function btn(className, children, onClick, label) {
    var b = h('button', className, children);
    b.type = 'button';
    b.addEventListener('click', onClick);
    if (label) { b.setAttribute('aria-label', label); b.title = label; }
    return b;
  }
  function swap(el, on, onList, offList) {
    onList.split(' ').forEach(function (c) { el.classList.toggle(c, on); });
    offList.split(' ').forEach(function (c) { el.classList.toggle(c, !on); });
  }
  function note(text) {
    $('saved-note').textContent = text || '';
    $('saved-note').classList.toggle('hidden', !text);
    $('saved-note').classList.toggle('flex', !!text);
  }
  async function call(path, method, body) {
    var res;
    try {
      res = await fetch(path, {
        method: method || 'GET', credentials: 'same-origin',
        headers: body ? { 'Content-Type': 'application/json' } : {}, body: body && JSON.stringify(body),
      });
    } catch (e) { throw new Error(OFFLINE + (method ? ', thay đổi chưa được lưu.' : ' (mở trang qua http://localhost:3000).')); }
    var json = await res.json().catch(function () { return null; });
    if (res.status === 401) throw new Error('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
    if (!res.ok || !json) throw Object.assign(new Error((json && json.message) || OFFLINE + '.'), { code: json && json.code });
    return json;
  }

  // ---------- Trạng thái <-> địa chỉ ----------
  function readUrl() {
    var p = new URLSearchParams(location.search);
    var type = p.get('type') || '';
    return {
      q: (p.get('q') || '').trim().slice(0, 100),
      type: all('.type-tab').some(function (t) { return t.dataset.type === type; }) ? type : '',
      field: (p.get('field') || '').split(',').filter(function (s) { return /^[1-9]\d{0,8}$/.test(s); }).slice(0, 20),
      later: p.get('readLater') === '1',
      sort: SORTS.indexOf(p.get('sort')) >= 0 ? p.get('sort') : 'newest',
      page: /^[1-9]\d{0,2}$/.test(p.get('page') || '') ? Number(p.get('page')) : 1,
    };
  }
  function query() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.type) p.set('type', state.type);
    if (state.field.length) p.set('field', state.field.join(','));
    if (state.later) p.set('readLater', '1');
    if (state.sort !== 'newest') p.set('sort', state.sort);
    if (state.page > 1) p.set('page', state.page);
    var s = p.toString();
    return s ? '?' + s : '';
  }
  function busy() { return grid.hasAttribute('aria-busy'); }
  function writeUrl() { history.replaceState(null, '', location.pathname + query() + location.hash); }

  // ---------- Tải dữ liệu ----------
  async function load() {
    clearTimeout(timer);
    var mine = ++seq;
    writeUrl();
    grid.setAttribute('aria-busy', 'true');
    try {
      var d = await call(API + query());
      if (mine !== seq) return;
      data = d;
      state.page = d.page;
      // Lĩnh vực không còn tài liệu nào trong kho thì không có ô để bỏ tích: tự gỡ rồi tải lại
      var con = state.field.filter(function (id) { return d.fields.some(function (f) { return String(f.fieldId) === id; }); });
      if (con.length < state.field.length) { state.field = con; return load(); }
      writeUrl();
    } catch (e) {
      if (mine !== seq) return;
      data = null;
      note(e.message);
    }
    grid.removeAttribute('aria-busy');
    render();
  }
  function refilter(wait) {
    state.page = 1;
    picked.clear();
    renderPicked();
    note('');
    grid.setAttribute('aria-busy', 'true'); // thẻ đang hiện thuộc bộ lọc cũ: khóa chọn và sang trang tới khi có kết quả
    clearTimeout(timer);
    seq++; // bỏ câu trả lời của bộ lọc cũ
    if (wait) timer = setTimeout(load, wait); else load();
  }

  // ---------- Vẽ ----------
  function card(r) {
    var check = btn('card-check w-5 h-5 rounded-sm flex items-center justify-center cursor-pointer shadow-xs',
      [icon('check', 'text-[16px] font-semibold')], function () { pick(r); }, 'Chọn ' + r.title);
    var mark = btn('text-secondary-container hover:text-surface-bright transition-colors',
      [icon('bookmark', 'text-[22px]')], function () { remove([r.resourceId]); }, 'Bỏ lưu');
    mark.firstChild.style.fontVariationSettings = '"FILL" 1';
    var link = h('a', 'px-3 py-1.5 rounded-xl bg-primary-container text-on-primary hover:bg-brand-navy-dark font-label-md text-label-md flex items-center gap-1.5 transition-colors shadow-xs',
      [icon('menu_book', 'text-[16px]'), 'Xem chi tiết']);
    link.href = '03_chi-tiet-tai-nguyen.html?id=' + r.resourceId;
    var later = btn('later-btn p-1.5 rounded-xl transition-colors ' + (r.isReadLater ? 'bg-brand-light-blue text-primary' : 'text-on-surface-variant hover:bg-surface-container'),
      [icon('schedule', 'text-[20px]')], function () { toggleLater(r); }, 'Đọc sau');
    later.setAttribute('aria-pressed', r.isReadLater);
    var pdf = btn('p-1.5 rounded-xl text-on-surface-variant hover:bg-surface-container transition-colors disabled:opacity-40',
      [icon('download', 'text-[20px]')], function () { download([r]); }, r.hasFile ? 'Tải PDF' : 'Chưa có tệp PDF');
    pdf.disabled = !r.hasFile;
    var who = [r.teamName, r.lecturer ? 'GVHD: ' + r.lecturer : r.authors].filter(Boolean).join(' • ');
    var savedOn = new Date(r.savedAt).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });

    var el = h('article', 'saved-card bg-white rounded-xl border border-slate-200 shadow-xs hover:shadow-md hover:border-slate-300 transition flex flex-col justify-between overflow-hidden group', [
      h('div', '', [
        h('div', 'h-36 relative overflow-hidden bg-[#1E3A5F] p-3 flex flex-col justify-between', [
          h('div', 'flex items-center justify-between', [
            h('div', 'flex items-center gap-2', [check,
              h('span', 'px-2 py-0.5 rounded-xl bg-surface-container-lowest/90 font-label-sm text-label-sm text-primary font-semibold', [r.typeLabel])]),
            mark,
          ]),
          h('div', 'flex items-center justify-between gap-2 text-on-primary/80 font-code-sm text-code-sm', [
            h('span', 'truncate', [r.venue]),
            r.pageCount && h('span', 'flex items-center gap-1 font-semibold text-secondary-fixed shrink-0', [icon('picture_as_pdf', 'text-[14px]'), r.pageCount + ' trang']),
          ]),
        ]),
        h('div', 'p-4 flex flex-col gap-2.5', [
          h('h3', 'font-title-md text-title-md text-on-surface line-clamp-2 leading-snug group-hover:text-primary transition-colors', [r.title]),
          who && h('p', 'font-body-sm text-body-sm text-text-muted truncate', [who]),
          h('div', 'flex items-center justify-between flex-wrap gap-2 pt-1', [
            r.field && h('span', 'px-2.5 py-0.5 rounded-md bg-blue-50 text-primary font-label-sm text-label-sm', [r.field.name]),
            h('span', 'font-body-sm text-[11px] text-text-muted flex items-center gap-1', [icon('history', 'text-[14px]'), 'Lưu ' + savedOn]),
          ]),
        ]),
      ]),
      h('div', 'px-4 py-3 bg-surface-container-low/50 flex items-center justify-between', [link, h('div', 'flex items-center gap-1', [later, pdf])]),
    ]);
    el.dataset.id = r.resourceId;
    return el;
  }
  function renderPicked() {
    all('.saved-card', grid).forEach(function (el) {
      var on = picked.has(Number(el.dataset.id));
      var box = el.querySelector('.card-check');
      box.setAttribute('aria-pressed', on);
      swap(box, on, 'bg-primary-fixed text-primary', 'bg-surface-container-lowest/80 text-transparent hover:bg-surface-container-lowest');
      el.classList.toggle('ring-2', on);
      el.classList.toggle('ring-[#1F4E78]/40', on);
    });
    renderBulk();
  }
  function pageAllPicked() { return !!data && data.items.length > 0 && data.items.every(function (r) { return picked.has(r.resourceId); }); }
  function renderBulk() {
    $('bulk-bar').classList.toggle('hidden', !picked.size);
    $('bulk-count').textContent = 'Đã chọn ' + picked.size + ' tài liệu';
    var full = pageAllPicked();
    $('bulk-all').setAttribute('aria-pressed', full);
    $('bulk-all').title = full ? 'Bỏ chọn trang này' : 'Chọn cả trang này';
    $('bulk-all').firstElementChild.textContent = full ? 'check' : 'remove';
    $('bulk-download').disabled = downloading || !Array.from(picked.values()).some(function (r) { return r.hasFile; });
  }
  function renderFields() {
    var fields = data ? data.fields : [];
    $('field-list').replaceChildren.apply($('field-list'), fields.length ? fields.map(function (f) {
      var id = String(f.fieldId);
      var cb = h('input', 'w-4 h-4 rounded border-slate-300 text-[#1F4E78] focus:ring-[#1F4E78]/30 transition');
      cb.type = 'checkbox';
      cb.value = id;
      cb.checked = state.field.indexOf(id) >= 0;
      return h('li', '', [h('label', 'flex items-center gap-3 px-4 py-2 text-[14px] text-slate-700 hover:bg-slate-50 cursor-pointer transition-colors',
        [cb, h('span', 'flex-1 truncate', [f.name]), h('span', 'text-[11px] font-mono text-slate-500', [f.count])])]);
    }) : [h('li', 'px-4 py-2 text-[13px] text-slate-500', ['Chưa có lĩnh vực nào'])]);
    fieldBadge.textContent = state.field.length;
    fieldBadge.classList.toggle('hidden', !state.field.length);
    fieldReset.disabled = !state.field.length;
  }
  function renderPages() {
    var nav = $('saved-pages');
    nav.replaceChildren();
    if (!data || data.totalPages <= 1) return;
    var cur = data.page, last = data.totalPages, before = 0;
    var NAV = 'h-9 px-3 rounded text-on-surface-variant hover:bg-surface-container font-label-md text-label-md flex items-center gap-1 transition-colors disabled:opacity-40';
    var go = function (p) { if (busy()) return; state.page = p; note(''); load(); };
    var prev = btn(NAV, [icon('chevron_left', 'text-[18px]'), 'Trước'], function () { go(cur - 1); });
    prev.disabled = cur <= 1;
    nav.appendChild(prev);
    for (var p = 1; p <= last; p++) {
      if (p !== 1 && p !== last && Math.abs(p - cur) > 1) continue;
      if (p - before > 1) nav.appendChild(h('span', 'px-1 text-on-surface-variant', ['…']));
      var b = btn('w-9 h-9 rounded font-label-md text-label-md flex items-center justify-center ' + (p === cur ? 'bg-primary text-on-primary shadow-xs' : 'text-on-surface hover:bg-surface-container'),
        [p], go.bind(null, p));
      if (p === cur) b.setAttribute('aria-current', 'page');
      nav.appendChild(b);
      before = p;
    }
    var next = btn(NAV, ['Sau', icon('chevron_right', 'text-[18px]')], function () { go(cur + 1); });
    next.disabled = cur >= last;
    nav.appendChild(next);
  }
  function render() {
    var counts = {}, sum = 0;
    (data ? data.types : []).forEach(function (t) { counts[t.type] = t.count; sum += t.count; });
    all('.type-tab').forEach(function (tab) {
      var on = tab.dataset.type === state.type;
      swap(tab, on, 'font-headline-sm text-primary', 'font-body-lg text-on-surface-variant hover:text-primary');
      swap(tab.querySelector('.tab-count'), on, 'bg-brand-light-blue text-primary font-semibold', 'bg-surface-container text-text-muted');
      tab.querySelector('.tab-line').classList.toggle('hidden', !on);
      tab.setAttribute('aria-pressed', on);
      tab.querySelector('.tab-count').textContent = tab.dataset.type
        ? tab.dataset.type.split(',').reduce(function (n, t) { return n + (counts[t] || 0); }, 0) : sum;
    });
    all('.folder-btn').forEach(function (b) {
      var later = b.dataset.folder === 'later';
      var on = later === state.later;
      swap(b, on, 'bg-brand-light-blue text-primary font-semibold', 'text-on-surface-variant hover:bg-surface-container');
      b.setAttribute('aria-pressed', on);
      b.querySelector('.folder-count').textContent = data ? (later ? data.readLaterCount : data.totalAll) : 0;
    });
    all('.sort-opt').forEach(function (b) {
      var on = b.dataset.sort === state.sort;
      ['bg-[#E6F0F7]', 'text-[#1F4E78]', 'font-semibold'].forEach(function (c) { b.classList.toggle(c, on); });
      b.querySelector('.sort-check').classList.toggle('invisible', !on);
      if (on) $('sort-label').textContent = b.querySelector('.flex-1').textContent;
    });
    renderFields();
    syncClear();

    var items = data ? data.items : [];
    grid.replaceChildren.apply(grid, items.map(card));
    renderPicked();
    var filtered = !!(state.q || state.type || state.field.length || state.later);
    $('saved-empty').classList.toggle('hidden', !data || items.length > 0);
    $('saved-empty-title').textContent = filtered ? 'Không có tài liệu phù hợp' : 'Bạn chưa lưu tài liệu nào';
    $('saved-empty-hint').textContent = filtered ? 'Thử bỏ bớt bộ lọc hoặc đổi từ khóa tìm kiếm.' : 'Mở một tài liệu rồi bấm biểu tượng đánh dấu để lưu vào đây.';
    var from = data ? (data.page - 1) * data.pageSize : 0;
    $('saved-range').textContent = items.length ? (from + 1) + ' – ' + (from + items.length) : '0';
    $('saved-total').textContent = data ? data.total : 0;
    renderPages();
  }

  // ---------- Thao tác ----------
  function pick(r) {
    if (busy()) return;
    if (picked.has(r.resourceId)) picked.delete(r.resourceId);
    else if (picked.size >= MAX_SELECT) note('Chỉ chọn được tối đa ' + MAX_SELECT + ' tài liệu một lần.');
    else picked.set(r.resourceId, r);
    renderPicked();
  }
  async function remove(ids) {
    if (ids.length > 1 && !confirm('Bỏ lưu ' + ids.length + ' tài liệu đã chọn?')) return;
    try {
      var out = await call(API, 'DELETE', { resourceIds: ids });
      ids.forEach(function (id) { picked.delete(id); });
      note(out.removed ? 'Đã bỏ lưu ' + out.removed + ' tài liệu.' : 'Tài liệu đã được bỏ lưu từ trước.');
      await load();
    } catch (e) { note(e.message); }
  }
  async function toggleLater(r) {
    try {
      await call(API + '/' + r.resourceId, 'PATCH', { isReadLater: !r.isReadLater });
      if (state.later && r.isReadLater) picked.delete(r.resourceId); // mục sắp rời danh sách đang xem
      note('');
      await load();
      var again = grid.querySelector('[data-id="' + r.resourceId + '"] .later-btn');
      if (again) again.focus(); // thẻ vừa vẽ lại, trả lại vị trí bàn phím
    } catch (e) {
      if (e.code === 'NOT_SAVED') { picked.delete(r.resourceId); await load(); } // đã bỏ lưu ở tab khác
      note(e.message);
    }
  }
  // Tải lần lượt từng PDF gốc (không nén ZIP). Trình duyệt có thể hỏi cho phép tải nhiều tệp.
  async function download(list) {
    var have = list.filter(function (r) { return r.hasFile; });
    var failed = 0, why = '';
    if (downloading) return;
    downloading = true;
    renderBulk();
    for (var i = 0; i < have.length; i++) {
      note('Đang tải ' + (i + 1) + '/' + have.length + '...');
      try {
        var res = await fetch((await call('/api/student-resources/' + have[i].resourceId + '/file')).url);
        if (!res.ok) throw new Error('Không tải được tệp từ kho lưu trữ.');
        var a = document.createElement('a');
        a.href = URL.createObjectURL(await res.blob());
        a.download = have[i].title.replace(/[\\/:*?"<>|\x00-\x1f]+/g, ' ').trim().slice(0, 120) + '.pdf';
        a.click();
        setTimeout(URL.revokeObjectURL, 60000, a.href);
      } catch (e) { failed++; why = e.message; }
    }
    downloading = false;
    var missing = list.length - have.length;
    note(['Đã tải ' + (have.length - failed) + ' tệp PDF', failed && failed + ' tệp tải lỗi (' + why.replace(/\.$/, '') + ')', missing && missing + ' tài liệu chưa có PDF'].filter(Boolean).join(', ') + '.');
    renderBulk();
  }

  $('bulk-all').addEventListener('click', function () {
    if (busy()) return;
    var full = pageAllPicked();
    (data ? data.items : []).forEach(function (r) {
      if (full) picked.delete(r.resourceId);
      else if (picked.size < MAX_SELECT) picked.set(r.resourceId, r);
      else note('Chỉ chọn được tối đa ' + MAX_SELECT + ' tài liệu một lần.');
    });
    renderPicked();
  });
  $('bulk-clear').addEventListener('click', function () { picked.clear(); renderPicked(); });
  $('bulk-remove').addEventListener('click', function () { remove(Array.from(picked.keys())); });
  $('bulk-download').addEventListener('click', function () { download(Array.from(picked.values())); });

  all('.type-tab').forEach(function (b) { b.addEventListener('click', function () { state.type = b.dataset.type; refilter(); }); });
  all('.folder-btn').forEach(function (b) { b.addEventListener('click', function () { state.later = b.dataset.folder === 'later'; refilter(); }); });

  // ---------- Ô tìm kiếm: nút xoá, phím "/" để focus, Esc để xoá ----------
  function syncClear() {
    clearBtn.classList.toggle('is-visible', !!search.value);
    $('search-kbd').classList.toggle('hidden', !!search.value);
  }
  search.addEventListener('input', function () { syncClear(); state.q = search.value.trim(); refilter(DEBOUNCE); });
  clearBtn.addEventListener('click', function () { search.value = state.q = ''; refilter(); search.focus(); });
  search.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') refilter();
    if (e.key === 'Escape' && search.value) { e.stopPropagation(); clearBtn.click(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) { e.preventDefault(); search.focus(); }
  });

  // ---------- Dropdown (mỗi lúc chỉ mở một cái) ----------
  var menus = all('[data-tb-menu]');
  function setMenu(menu, open) {
    menu.classList.toggle('is-open', open);
    menu.querySelector('.tb-panel').classList.toggle('is-open', open);
    menu.querySelector('.tb-toggle').setAttribute('aria-expanded', open);
  }
  function closeMenus() { menus.forEach(function (m) { setMenu(m, false); }); }
  menus.forEach(function (menu) {
    menu.querySelector('.tb-toggle').addEventListener('click', function (e) {
      e.stopPropagation();
      var open = !menu.classList.contains('is-open');
      closeMenus();
      setMenu(menu, open);
    });
    menu.querySelector('.tb-panel').addEventListener('click', function (e) { e.stopPropagation(); });
  });
  document.addEventListener('click', closeMenus);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenus(); });

  $('field-list').addEventListener('change', function (e) {
    var id = e.target.value;
    state.field = e.target.checked ? state.field.concat(id).slice(0, 20) : state.field.filter(function (x) { return x !== id; });
    refilter();
  });
  fieldReset.addEventListener('click', function () { state.field = []; refilter(); });
  all('.sort-opt').forEach(function (b) {
    b.addEventListener('click', function () { state.sort = b.dataset.sort; state.page = 1; note(''); closeMenus(); load(); });
  });

  // ---------- Lưới / danh sách ----------
  all('.view-btn').forEach(function (b) {
    b.addEventListener('click', function () {
      var list = b.dataset.view === 'list';
      all('.view-btn').forEach(function (x) {
        x.setAttribute('aria-pressed', x === b);
        swap(x, x === b, 'text-primary', 'text-on-surface-variant');
      });
      $('view-indicator').style.transform = list ? 'translateX(2rem)' : '';
      grid.classList.toggle('list-view', list);
    });
  });

  // Quay lại bằng nút Back: trình duyệt có thể khôi phục trang cũ mà không chạy lại script
  window.addEventListener('pageshow', function (e) { if (e.persisted) { picked.clear(); load(); } });

  search.value = state.q;
  render();
  load();
})();
