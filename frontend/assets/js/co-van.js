// SV-08 Danh bạ giảng viên cố vấn: tìm kiếm / lọc / sắp xếp / phân trang, hồ sơ GV, gửi và rút yêu cầu cố vấn.
// - Có máy chủ: GET /api/advisors, GET /api/advisors/:id, GET|POST /api/advisor-requests,
//   POST .../:id/withdraw, PUT|DELETE|GET .../:id/files (hợp đồng ở đầu backend/src/sv/08-co-van/*.routes.js).
// - Quy tắc (máy chủ quyết định, giao diện chỉ hiển thị): theo nhóm chỉ Leader gửi; GV phải đang nhận và còn suất;
//   mỗi nhóm / SV một yêu cầu chờ cho mỗi GV, tối đa 3 yêu cầu chờ; PDF ≤ 25 MB, tối đa 3 tệp.
// - Bộ lọc ghi lên địa chỉ trang (?q=&faculty=&field=&accepting=1&sort=&page=).
// - Không có máy chủ (file://, GitHub Pages): lọc trên thẻ mẫu, popup hiện dữ liệu mẫu, bấm gửi chỉ báo "chưa gửi".
// Mọi nội dung lấy từ dữ liệu đều gán bằng textContent, không ghép chuỗi HTML.
(function () {
  'use strict';

  var API = '/api/advisors';
  var REQ_API = '/api/advisor-requests';
  var PAGE_SIZE = 9;
  var DEBOUNCE = 350;
  var DAY_NAMES = { 2: 'Thứ 2', 3: 'Thứ 3', 4: 'Thứ 4', 5: 'Thứ 5', 6: 'Thứ 6', 7: 'Thứ 7', 8: 'Chủ nhật' };
  var STATUS_TEXT = { Open: 'Đang nhận hướng dẫn', Full: 'Đã đủ suất', Closed: 'Tạm ngừng nhận' };
  var BLOCKED = {
    NOT_TEAM_LEADER: 'chỉ Leader được gửi',
    TEAM_INACTIVE: 'nhóm không còn hoạt động',
    TEAM_HAS_ADVISOR: 'nhóm đã có cố vấn',
    REQUEST_LIMIT: 'đã có 3 yêu cầu chờ'
  };
  // Lựa chọn lọc khi xem dữ liệu mẫu (khớp data-faculty của thẻ mẫu)
  var SAMPLE_FACULTIES = [{ facultyId: 1, name: 'Khoa học Máy tính' }, { facultyId: 2, name: 'Kỹ thuật Máy tính' },
    { facultyId: 3, name: 'Hệ thống Thông tin' }, { facultyId: 4, name: 'Công nghệ Phần mềm' }, { facultyId: 5, name: 'Mạng máy tính & TT' }];

  var $ = function (id) { return document.getElementById(id); };
  var form = $('adv-form'), input = $('adv-search'), accepting = $('adv-accepting'), sortSelect = $('adv-sort');
  var facultiesBox = $('adv-faculties'), fieldsBox = $('adv-fields'), grid = $('adv-grid'), note = $('adv-note');
  var pager = $('adv-pager'), pages = $('adv-pages'), range = $('adv-range');
  if (!form || !grid) return;

  var PILL_ON = 'px-3.5 py-1.5 rounded-full bg-[#1F4E78] text-white font-semibold shrink-0 cursor-pointer';
  var PILL_OFF = 'px-3.5 py-1.5 rounded-full bg-[#F5F7FA] border border-slate-200 text-slate-700 hover:bg-slate-100 shrink-0 font-medium cursor-pointer';
  var CHIP = 'px-2 py-0.5 rounded-md bg-[#F5F7FA] border border-slate-200 text-slate-700 text-[11px]';
  var PAGE_BTN = 'w-8 h-8 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-100 font-medium disabled:opacity-40 disabled:cursor-not-allowed';
  var PAGE_ON = 'w-8 h-8 rounded-lg bg-[#1F4E78] text-white font-semibold flex items-center justify-center';

  var state = { q: '', faculty: '', field: '', accepting: false, sort: 'relevance', page: 1 };
  var mode = 'loading'; // loading | online | sample
  var seq = 0, timer = null;
  var sampleCards = Array.prototype.slice.call(grid.querySelectorAll('[data-sample-card]'));
  var recipient = null; // { lecturerId?, displayName, subtitle, status, avatarUrl }
  var requestsData = null; // GET /api/advisor-requests
  var queuedFiles = [];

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
  function icon(name, className) { return h('span', 'material-symbols-outlined ' + (className || 'text-[16px]'), [name]); }
  function button(className, children, onClick) {
    var b = h('button', className, children);
    b.type = 'button';
    if (onClick) b.addEventListener('click', onClick);
    return b;
  }
  function normalize(text) {
    return String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
  }
  function viDate(value) {
    var d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(value + 'T00:00:00+07:00') : new Date(value);
    return d.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  function initials(name) {
    var words = String(name || '?').replace(/^(GS\.TS|PGS\.TS|TS|ThS|CN)\.?\s*/, '').trim().split(/\s+/);
    return ((words.length > 1 ? words[words.length - 2][0] : '') + words[words.length - 1][0]).toUpperCase();
  }
  function avatar(url, name, className) {
    var box = h('div', className + ' overflow-hidden bg-[#1F4E78] text-white font-semibold flex items-center justify-center', [initials(name)]);
    if (url) {
      var img = h('img', 'w-full h-full object-cover');
      img.alt = '';
      img.addEventListener('error', function () { box.replaceChildren(initials(name)); });
      img.src = url;
      box.replaceChildren(img);
    }
    return box;
  }
  function showNote(text) {
    note.textContent = text || '';
    note.classList.toggle('hidden', !text);
    note.classList.toggle('flex', !!text);
  }
  var toastEl = $('success-toast'), toastTimer = null;
  function toast(title, text, ok) {
    toastEl.querySelector('h4').textContent = title;
    $('success-text').textContent = text;
    toastEl.classList.toggle('border-emerald-500', ok !== false);
    toastEl.classList.toggle('border-rose-500', ok === false);
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.add('hidden'); }, 7000);
  }

  function request(method, url, body, headers) {
    if (location.protocol === 'file:') return Promise.reject(Object.assign(new Error('file'), { offline: true }));
    var isJson = body && !(body instanceof Blob);
    return TaiTepLon.fetch(url, {
      method: method,
      cache: 'no-store',
      headers: Object.assign(isJson ? { 'Content-Type': 'application/json' } : {}, headers || {}),
      body: isJson ? JSON.stringify(body) : body,
      signal: AbortSignal.timeout(method === 'PUT' ? 120000 : 20000)
    }).then(function (res) {
      if (res.status === 204) return {};
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (res.ok) return data;
        throw Object.assign(new Error(data.message || 'Lỗi máy chủ (' + res.status + ')'), {
          status: res.status, code: data.code, offline: res.status === 404 && (!data.code || data.code === 'NOT_FOUND')
        });
      });
    }, function () { throw Object.assign(new Error('Không kết nối được máy chủ.'), { offline: true }); });
  }

  // ---------- Địa chỉ trang ----------
  function readUrl() {
    var p = new URLSearchParams(location.search);
    state.q = (p.get('q') || '').slice(0, 100);
    state.faculty = /^\d+$/.test(p.get('faculty') || '') ? p.get('faculty') : '';
    state.field = /^\d+$/.test(p.get('field') || '') ? p.get('field') : '';
    state.accepting = p.get('accepting') === '1';
    state.sort = ['relevance', 'hindex', 'slots', 'topics'].indexOf(p.get('sort')) !== -1 ? p.get('sort') : 'relevance';
    state.page = Math.max(1, Number(p.get('page')) || 1);
    input.value = state.q;
    accepting.checked = state.accepting;
    sortSelect.value = state.sort;
  }
  function writeUrl() {
    if (location.protocol === 'file:') return;
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.faculty) p.set('faculty', state.faculty);
    if (state.field) p.set('field', state.field);
    if (state.accepting) p.set('accepting', '1');
    if (state.sort !== 'relevance') p.set('sort', state.sort);
    if (state.page > 1) p.set('page', String(state.page));
    var query = p.toString();
    history.replaceState(null, '', location.pathname + (query ? '?' + query : '') + location.hash);
  }

  // ---------- Nút lọc ----------
  function pill(attr, value, label, current) {
    var on = String(value) === current;
    var b = h('button', on ? PILL_ON : PILL_OFF, [label]);
    b.type = 'button';
    b.setAttribute(attr, String(value));
    b.setAttribute('aria-pressed', String(on));
    return b;
  }
  function renderPills(box, attr, items, current, allLabel) {
    var label = box.querySelector('span');
    box.replaceChildren.apply(box, [label, pill(attr, '', allLabel, current)].concat(items.map(function (i) {
      return pill(attr, i.id, i.label, current);
    })));
  }

  // ---------- Thẻ giảng viên ----------
  function statusBadge(status) {
    var cls = status === 'Open' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200';
    return h('span', cls + ' border text-[11px] font-semibold px-2 py-0.5 rounded-full shrink-0 whitespace-nowrap flex items-center gap-1', [
      h('span', 'w-1.5 h-1.5 rounded-full ' + (status === 'Open' ? 'bg-emerald-500' : 'bg-slate-400')), STATUS_TEXT[status]
    ]);
  }
  function stat(label, value, cls) {
    return h('div', 'flex flex-col-reverse justify-end px-1 py-2 min-w-0', [
      h('dt', 'text-[11px] leading-4 text-slate-500', [label]), h('dd', 'text-sm font-semibold ' + (cls || 'text-slate-800'), [String(value)])
    ]);
  }
  function card(a) {
    var open = a.status === 'Open';
    var chips = a.fields.slice(0, 2).map(function (f) { return f.name; }).concat(a.skills.slice(0, 1));
    var more = a.fields.length + a.skills.length - chips.length;
    var nameBtn = button('min-w-0 text-left text-sm leading-5 font-semibold text-slate-800 hover:text-[#1F4E78] hover:underline', [a.fullName], function () { openProfile(a.lecturerId, nameBtn); });
    nameBtn.setAttribute('aria-label', 'Xem hồ sơ ' + a.displayName);
    var send = button('ml-auto h-9 whitespace-nowrap px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-xs ' +
      (open ? 'bg-[#1F4E78] text-white hover:bg-[#163A59]' : 'bg-slate-100 text-slate-500 cursor-not-allowed'),
      [icon(open ? 'send' : 'block', 'text-[16px]'), open ? 'Gửi yêu cầu' : STATUS_TEXT[a.status]], function () { if (open) chooseRecipient(a); });
    send.disabled = !open;
    send.setAttribute('aria-label', (open ? 'Gửi yêu cầu cho ' : STATUS_TEXT[a.status] + ': ') + a.displayName);
    return h('article', 'border border-slate-200 bg-white rounded-xl p-4 flex flex-col min-w-0 transition duration-200 hover:shadow-md ' + (open ? 'hover:border-sky-500' : 'opacity-90'), [
      h('div', 'flex-1 flex flex-col', [
        h('div', 'flex flex-wrap items-start justify-between gap-2 mb-3', [avatar(a.avatarUrl, a.fullName, 'w-14 h-14 rounded-full text-sm shrink-0'), statusBadge(a.status)]),
        h('div', null, [
          h('div', 'flex items-start gap-1.5', [
            a.academicTitle && h('span', 'shrink-0 mt-0.5 px-1.5 rounded bg-[#E6F0F7] text-[#1F4E78] text-[11px] font-semibold', [a.academicTitle]),
            h('h3', 'min-w-0', [nameBtn])
          ]),
          h('p', 'mt-1 text-xs leading-5 text-slate-500', [
            h('span', 'block font-medium text-slate-600', [a.faculty.name || '']),
            a.lab && h('span', 'block', [a.lab.name])
          ])
        ]),
        chips.length > 0 && h('div', 'flex flex-wrap items-center gap-1.5 mt-3', chips.map(function (c) { return h('span', CHIP, [c]); })
          .concat(more > 0 ? [h('span', 'px-1.5 py-0.5 rounded-md bg-[#E6F0F7] text-[#1F4E78] text-[11px] font-semibold', ['+' + more])] : [])),
        a.myPendingRequests.length > 0 && h('p', 'mt-2 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-1',
          ['Đang chờ trả lời: ' + a.myPendingRequests.join(', ')]),
        h('div', 'mt-auto pt-3', [h('dl', 'grid grid-cols-3 divide-x divide-slate-200 rounded-lg border border-slate-200 bg-slate-50 text-center', [
          stat('H-index', a.hIndex === null ? '—' : a.hIndex),
          stat('Công bố', a.publicationCount),
          stat(open ? 'Suất còn' : 'Suất', a.remaining + '/' + a.maxAdvisees, open ? 'text-emerald-700' : 'text-slate-500')
        ])])
      ]),
      h('div', 'mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2', [
        h('span', 'whitespace-nowrap text-[11px] font-semibold px-2 py-1 rounded ' + (a.openTopics ? 'text-emerald-700 bg-emerald-50/80' : 'text-slate-500 bg-slate-100'),
          [a.openTopics ? a.openTopics + ' đề tài mở' : 'Chưa có đề tài mở']),
        send
      ])
    ]);
  }

  // ---------- Phân trang ----------
  function renderPages(page, total, totalItems, pageSize) {
    var from = totalItems ? (page - 1) * pageSize + 1 : 0;
    range.replaceChildren('Hiển thị ', h('strong', null, [from + '-' + Math.min(totalItems, page * pageSize)]), ' trên ', h('strong', null, [String(totalItems)]), ' giảng viên');
    var list = [1];
    for (var i = Math.max(2, page - 1); i <= Math.min(total - 1, page + 1); i++) list.push(i);
    if (total > 1) list.push(total);
    function pb(label, target, opts) {
      var b = button(opts.current ? PAGE_ON : PAGE_BTN, [label], function () { if (!b.disabled && !opts.current) go(target); });
      b.disabled = !!opts.disabled;
      b.setAttribute('aria-label', opts.aria || 'Trang ' + target);
      if (opts.current) b.setAttribute('aria-current', 'page');
      return b;
    }
    var items = [pb(icon('chevron_left'), page - 1, { disabled: page <= 1, aria: 'Trang trước' })];
    list.forEach(function (n, idx) {
      if (idx > 0 && n - list[idx - 1] > 1) items.push(h('span', 'px-1 text-slate-400', ['…']));
      items.push(pb(String(n), n, { current: n === page }));
    });
    items.push(pb(icon('chevron_right'), page + 1, { disabled: page >= total, aria: 'Trang sau' }));
    pages.replaceChildren.apply(pages, items);
  }
  function go(page) {
    state.page = page;
    search(true);
    grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ---------- Danh bạ có máy chủ ----------
  function renderOnline(d) {
    mode = 'online';
    showNote('');
    state.page = d.page;
    $('stat-lecturers').textContent = d.summary.lecturers;
    $('stat-topics').textContent = d.summary.openTopics;
    $('stat-labs').textContent = d.summary.labs;
    $('adv-accepting-count').textContent = '(' + d.summary.accepting + ')';
    $('adv-total-badge').textContent = d.total;
    $('adv-total').textContent = d.total;
    renderPills(facultiesBox, 'data-faculty', d.faculties.map(function (f) { return { id: f.facultyId, label: f.name.replace(/^Khoa\s+/, '') }; }), state.faculty, 'Tất cả');
    renderPills(fieldsBox, 'data-field', d.fields.map(function (f) { return { id: f.fieldId, label: f.name + ' (' + f.count + ')' }; }), state.field, 'Tất cả (' + d.summary.matchedBeforeField + ')');
    grid.replaceChildren.apply(grid, d.items.length ? d.items.map(card) : [emptyState()]);
    renderPages(d.page, d.totalPages, d.total, d.pageSize);
    writeUrl();
  }
  function emptyState() {
    var clear = button('mt-3 h-9 px-4 rounded-lg border border-[#1F4E78] text-[#1F4E78] text-xs font-semibold hover:bg-[#E6F0F7]', ['Xóa bộ lọc'], clearFilters);
    return h('div', 'col-span-full p-10 rounded-xl bg-white border border-dashed border-slate-300 text-center', [
      icon('person_search', 'text-[36px] text-slate-400'),
      h('p', 'mt-2 text-sm text-slate-600', ['Không tìm thấy giảng viên phù hợp với bộ lọc.']),
      (state.q || state.faculty || state.field || state.accepting) && clear
    ]);
  }
  function fetchAdvisors() {
    var p = new URLSearchParams({ page: String(state.page), pageSize: String(PAGE_SIZE), sort: state.sort });
    if (state.q) p.set('q', state.q);
    if (state.faculty) p.set('faculty', state.faculty);
    if (state.field) p.set('field', state.field);
    if (state.accepting) p.set('accepting', '1');
    return request('GET', API + '?' + p.toString());
  }

  // ---------- Dữ liệu mẫu ----------
  function filterSample() {
    var words = normalize(state.q).split(/\s+/).filter(Boolean);
    var shown = 0;
    sampleCards.forEach(function (c) {
      var text = normalize(c.textContent);
      var ok = words.every(function (w) { return text.indexOf(w) !== -1; })
        && (!state.faculty || c.getAttribute('data-faculty') === state.faculty)
        && (!state.accepting || c.getAttribute('data-status') === 'Open');
      c.classList.toggle('hidden', !ok);
      if (ok) shown++;
    });
    renderPills(facultiesBox, 'data-faculty', SAMPLE_FACULTIES.map(function (f) { return { id: f.facultyId, label: f.name }; }), state.faculty, 'Tất cả');
    $('adv-total-badge').textContent = shown;
    $('adv-total').textContent = shown;
    range.textContent = 'Hiển thị ' + shown + ' trên ' + sampleCards.length + ' giảng viên mẫu';
    pages.replaceChildren();
    writeUrl();
  }
  function useSample(err) {
    mode = 'sample';
    showNote(err && !err.offline
      ? 'Không tải được danh bạ (' + err.message + '): đang hiển thị dữ liệu mẫu.'
      : 'Chưa kết nối máy chủ: đang hiển thị dữ liệu mẫu. Yêu cầu sẽ không được gửi.');
    fieldsBox.classList.add('hidden'); // lĩnh vực của thẻ mẫu không gắn mã lĩnh vực
    filterSample();
  }

  function search(keepPage) {
    clearTimeout(timer);
    if (!keepPage) state.page = 1;
    if (mode === 'sample') { filterSample(); return; }
    var mine = ++seq;
    grid.setAttribute('aria-busy', 'true');
    fetchAdvisors().then(function (d) { if (mine === seq) renderOnline(d); }, function (err) {
      if (mine !== seq) return;
      if (mode === 'online' && !err.offline) { showNote('Không tải được danh bạ: ' + err.message); return; }
      useSample(err);
    }).then(function () { if (mine === seq) grid.removeAttribute('aria-busy'); });
  }
  function clearFilters() {
    state.q = ''; state.faculty = ''; state.field = ''; state.accepting = false;
    input.value = ''; accepting.checked = false;
    search(false);
    input.focus();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    state.q = input.value.replace(/\s+/g, ' ').trim().slice(0, 100);
    search(false);
  });
  input.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () {
      var q = input.value.replace(/\s+/g, ' ').trim().slice(0, 100);
      if (q !== state.q) { state.q = q; search(false); }
    }, DEBOUNCE);
  });
  accepting.addEventListener('change', function () { state.accepting = accepting.checked; search(false); });
  sortSelect.addEventListener('change', function () { state.sort = sortSelect.value; search(false); });
  facultiesBox.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-faculty]');
    if (!b) return;
    state.faculty = b.getAttribute('data-faculty');
    search(false);
  });
  fieldsBox.addEventListener('click', function (e) {
    var b = e.target.closest('button[data-field]');
    if (!b) return;
    var v = b.getAttribute('data-field');
    state.field = v === state.field ? '' : v;
    search(false);
  });

  // ---------- Popup hồ sơ ----------
  var modal = $('profile-modal'), modalCard = $('profile-modal-card'), modalOpener = null, modalLecturer = null;
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'm-name');
  function showModal(opener) {
    modalOpener = opener || document.activeElement;
    modal.classList.remove('opacity-0', 'pointer-events-none');
    modal.classList.add('opacity-100');
    modalCard.classList.replace('scale-95', 'scale-100');
    document.body.style.overflow = 'hidden';
    modalCard.querySelector('button[aria-label="Đóng"]').focus();
  }
  function closeModal() {
    if (modal.classList.contains('pointer-events-none')) return;
    modal.classList.add('opacity-0', 'pointer-events-none');
    modal.classList.remove('opacity-100');
    modalCard.classList.replace('scale-100', 'scale-95');
    document.body.style.overflow = '';
    if (modalOpener && document.contains(modalOpener)) modalOpener.focus();
  }
  function setModalStatus(status) {
    var s = $('m-status');
    s.textContent = status === 'Open' ? 'Đang mở' : status === 'Full' ? 'Đủ suất' : 'Tạm ngừng';
    s.classList.toggle('bg-emerald-600', status === 'Open');
    s.classList.toggle('bg-slate-500', status !== 'Open');
    var select = $('m-select-btn');
    select.disabled = status !== 'Open';
    select.classList.toggle('opacity-50', status !== 'Open');
    select.classList.toggle('cursor-not-allowed', status !== 'Open');
    select.title = status === 'Open' ? '' : STATUS_TEXT[status];
  }
  function setModalAvatar(url, name) {
    var old = $('m-avatar');
    var box = avatar(url, name, 'w-16 h-16 rounded-2xl text-lg ring-2 ring-white/30');
    box.id = 'm-avatar';
    old.replaceWith(box);
  }
  function renderProfile(a) {
    modalLecturer = a;
    setModalAvatar(a.avatarUrl, a.fullName);
    $('m-name').textContent = a.displayName;
    $('m-dept').textContent = [a.faculty.name, a.positionTitle || (a.lab && a.lab.name)].filter(Boolean).join(' • ');
    var email = $('m-email');
    email.replaceChildren(a.email ? (function () { var l = h('a', 'hover:underline', [a.email]); l.href = 'mailto:' + a.email; return l; })() : 'Chưa cập nhật');
    $('m-room').textContent = a.lab && a.lab.room ? 'Phòng ' + a.lab.room + ' · ' + a.lab.name : (a.lab ? a.lab.name : 'Chưa cập nhật');
    $('m-papers').textContent = a.publicationCount;
    $('m-hindex').textContent = a.hIndex === null ? '—' : a.hIndex;
    $('m-quota').textContent = a.status === 'Closed' ? 'Tạm ngừng' : 'Còn ' + a.remaining + '/' + a.maxAdvisees;
    $('m-topics-count').textContent = a.topics.length;
    $('m-research').textContent = a.researchArea || 'Giảng viên chưa cập nhật hướng nghiên cứu.';
    var chips = a.fields.map(function (f) { return f.name; }).concat(a.skills);
    $('m-chips').replaceChildren.apply($('m-chips'), chips.map(function (c) { return h('span', 'px-2.5 py-1 rounded-full bg-[#E6F0F7] text-[#1F4E78] text-xs font-semibold', [c]); }));
    $('m-hours').textContent = a.officeHours.length ? a.officeHours.map(function (o) {
      return DAY_NAMES[o.dayOfWeek] + ' (' + o.start + ' - ' + o.end + ')' + (o.location ? ' · ' + o.location : '');
    }).join('\n') : 'Chưa cập nhật lịch tiếp sinh viên.';
    var pubs = $('m-pubs');
    pubs.replaceChildren.apply(pubs, a.publications.length ? a.publications.map(function (p) {
      return h('div', 'p-3 rounded-lg bg-[#F5F7FA] border border-slate-200 text-xs', [
        h('div', 'font-semibold text-slate-800 text-[14px]', [p.title]),
        h('div', 'text-slate-500 mt-0.5', [[p.venue, p.year && '(' + p.year + ')', p.doi && 'DOI: ' + p.doi, p.indexedIn, p.quartile].filter(Boolean).join(' • ')])
      ]);
    }) : [h('p', 'text-sm text-slate-500 italic', ['Chưa có công bố trên hệ thống.'])]);
    var topics = $('m-topics');
    $('m-topics-note').textContent = a.topics.length ? 'đang mở đăng ký' : '';
    topics.replaceChildren.apply(topics, a.topics.length ? a.topics.map(function (t) {
      var link = h('a', 'block p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/40 text-xs hover:border-emerald-400', [
        h('div', 'font-semibold text-[#1F4E78] text-[14px]', [t.title]),
        h('p', 'text-slate-600 mt-1', [t.typeLabel + ' • ' + t.slots + ' chỗ' + (t.deadline ? ' • Hạn ' + viDate(t.deadline) : '')])
      ]);
      link.href = '07_cho-ghep-nhom.html?q=' + encodeURIComponent(t.title.slice(0, 60));
      return link;
    }) : [h('p', 'text-sm text-slate-500 italic', ['Giảng viên chưa có đề tài đang mở.'])]);
    setModalStatus(a.status);
  }
  function openProfile(lecturerId, opener) {
    request('GET', API + '/' + lecturerId).then(function (a) { renderProfile(a); showModal(opener); }, function (err) {
      toast('Không mở được hồ sơ', err.message, false);
    });
  }

  // Thẻ mẫu (chỉ khi không có máy chủ) gọi các hàm này qua onclick
  window.openProfileModal = function (name, dept, lab, email, room, hindex, papers, quota, chips, avatarUrl) {
    if (mode === 'online') return;
    modalLecturer = { displayName: name, subtitle: lab, status: /đủ/i.test(quota) ? 'Full' : 'Open', sample: true };
    $('m-name').textContent = name;
    $('m-dept').textContent = dept + ' • ' + lab;
    $('m-email').textContent = email;
    $('m-room').textContent = room;
    $('m-hindex').textContent = hindex;
    $('m-papers').textContent = papers;
    $('m-quota').textContent = quota;
    $('m-chips').replaceChildren.apply($('m-chips'), String(chips || '').split(',').map(function (c) {
      return h('span', 'px-2.5 py-1 rounded-full bg-[#E6F0F7] text-[#1F4E78] text-xs font-semibold', [c.trim()]);
    }));
    setModalStatus(modalLecturer.status);
    showModal();
  };
  window.closeProfileModal = closeModal;
  window.setRecipient = function (name, lab) { if (mode !== 'online') chooseRecipient({ displayName: name, subtitle: lab, status: 'Open', sample: true }); };
  window.selectFromModal = function () {
    if (!modalLecturer || modalLecturer.status !== 'Open') return;
    chooseRecipient(modalLecturer);
    closeModal();
  };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeModal();
    if (e.key === 'Tab' && !modal.classList.contains('pointer-events-none')) {
      var items = Array.prototype.filter.call(modalCard.querySelectorAll('button, a[href]'), function (el) { return !el.disabled && el.offsetParent !== null; });
      if (!items.length) return;
      if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items[items.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === items[items.length - 1]) { e.preventDefault(); items[0].focus(); }
    }
  });

  // ---------- Biểu mẫu gửi yêu cầu ----------
  var reqForm = $('request-form'), teamBlock = $('request-team-block'), teamSelect = $('request-team'), teamNote = $('request-team-note');
  var resourceSelect = $('request-resource'), fieldSelect = $('request-field'), titleInput = $('request-title');
  var letter = $('request-letter'), fileInput = $('request-files'), fileList = $('request-file-list');
  var errorEl = $('request-error'), submitBtn = $('request-submit');

  function fail(message) { errorEl.textContent = message || ''; errorEl.classList.toggle('hidden', !message); }
  function typeValue() { var c = reqForm.querySelector('input[name="supervision_type"]:checked'); return c ? c.value : 'Team'; }

  function chooseRecipient(a) {
    recipient = a;
    var name = $('recipient-name');
    name.textContent = a.displayName + (a.subtitle || a.positionTitle || (a.lab && a.lab.name) ? ' (' + (a.subtitle || a.positionTitle || a.lab.name) + ')' : '');
    var box = $('recipient-avatar');
    var av = avatar(a.avatarUrl, a.fullName || a.displayName, 'w-10 h-10 rounded-full shrink-0 border border-white text-xs');
    av.id = 'recipient-avatar';
    box.replaceWith(av);
    var badge = $('recipient-status');
    badge.textContent = STATUS_TEXT[a.status] || '';
    badge.classList.remove('hidden');
    var rb = $('recipient-box');
    rb.classList.add('ring-2', 'ring-[#1F4E78]');
    setTimeout(function () { rb.classList.remove('ring-2', 'ring-[#1F4E78]'); }, 1200);
    fail('');
    if (window.matchMedia('(max-width: 1023px)').matches) rb.scrollIntoView({ behavior: 'smooth', block: 'start' });
    titleInput.focus({ preventScroll: true });
  }

  function option(value, label, disabled) {
    var o = h('option', null, [label]);
    o.value = String(value);
    o.disabled = !!disabled;
    return o;
  }
  function selectedTeam() {
    if (!requestsData) return null;
    var id = Number(teamSelect.value);
    return requestsData.options.teams.filter(function (t) { return t.teamId === id; })[0] || null;
  }
  function syncForm() {
    var team = typeValue() === 'Team';
    teamBlock.classList.toggle('hidden', !team);
    if (requestsData) {
      var t = selectedTeam();
      teamNote.textContent = team ? (t ? 'MSSV: ' + t.memberCodes.join(', ') + (t.advisor ? ' • Cố vấn hiện tại: ' + t.advisor : '') +
        (t.blockedReason ? ' • Không gửi được: ' + BLOCKED[t.blockedReason] : '') : 'Bạn chưa có nhóm nào.') : '';
      var list = team ? (t ? t.resources : []) : requestsData.options.individual.resources;
      var keep = resourceSelect.value;
      resourceSelect.replaceChildren.apply(resourceSelect, [option('', 'Không gắn công trình')].concat(list.map(function (r) { return option(r.resourceId, r.title); })));
      resourceSelect.value = list.some(function (r) { return String(r.resourceId) === keep; }) ? keep : '';
    } else {
      var o = teamSelect.options[teamSelect.selectedIndex];
      teamNote.textContent = team && o ? (o.dataset.note || '') : '';
    }
    $('char-count').textContent = letter.value.length + '/500 ký tự';
  }
  function renderFormOptions() {
    var o = requestsData.options;
    var keepTeam = teamSelect.value;
    teamSelect.replaceChildren.apply(teamSelect, o.teams.length ? o.teams.map(function (t) {
      return option(t.teamId, t.name + ' (' + t.memberCodes.length + ' thành viên)' + (t.canRequest ? '' : ' – ' + BLOCKED[t.blockedReason]), !t.canRequest);
    }) : [option('', 'Bạn chưa tham gia nhóm nào', true)]);
    var firstOk = o.teams.filter(function (t) { return t.canRequest; })[0];
    teamSelect.value = o.teams.some(function (t) { return String(t.teamId) === keepTeam && t.canRequest; }) ? keepTeam : firstOk ? String(firstOk.teamId) : '';
    if (fieldSelect.options.length <= 1) {
      fieldSelect.replaceChildren.apply(fieldSelect, [option('', 'Không chọn')].concat(o.fields.map(function (f) { return option(f.fieldId, f.name); })));
    }
    syncForm();
  }

  function renderFiles() {
    fileList.replaceChildren.apply(fileList, queuedFiles.map(function (f, i) {
      var remove = button('shrink-0 flex text-slate-500 hover:text-rose-600', [icon('close', 'text-[18px]')], function () { queuedFiles.splice(i, 1); renderFiles(); });
      remove.setAttribute('aria-label', 'Bỏ tệp ' + f.name);
      return h('li', 'flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#F5F7FA] border border-slate-200', [
        h('span', 'min-w-0 text-[14px] leading-5 text-[#1A1A1A] [overflow-wrap:anywhere]', [icon('description', 'text-[16px] align-middle text-[#2E86AB] mr-1'), f.name + ' (' + (f.size / 1048576).toFixed(1) + ' MB)']),
        remove
      ]);
    }));
  }
  fileInput.addEventListener('change', function () {
    var maxFiles = requestsData ? requestsData.maxFiles : 3;
    var maxBytes = requestsData ? requestsData.maxFileBytes : 25 * 1048576;
    var problems = [];
    Array.prototype.forEach.call(fileInput.files, function (f) {
      if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') problems.push(f.name + ': chỉ nhận PDF');
      else if (f.size > maxBytes) problems.push(f.name + ': lớn hơn ' + Math.round(maxBytes / 1048576) + ' MB');
      else if (queuedFiles.length >= maxFiles) problems.push(f.name + ': tối đa ' + maxFiles + ' tệp');
      else queuedFiles.push(f);
    });
    fileInput.value = '';
    renderFiles();
    fail(problems.join('; '));
  });

  reqForm.addEventListener('change', function (e) { if (e.target.name === 'supervision_type' || e.target === teamSelect) syncForm(); });
  letter.addEventListener('input', function () { $('char-count').textContent = letter.value.length + '/500 ký tự'; });
  reqForm.addEventListener('reset', function () {
    setTimeout(function () {
      queuedFiles = [];
      renderFiles();
      fail('');
      recipient = null;
      $('recipient-name').textContent = 'Chưa chọn giảng viên: bấm "Gửi yêu cầu" trên thẻ';
      $('recipient-status').classList.add('hidden');
      if (requestsData) renderFormOptions(); else syncForm();
    }, 0);
  });

  function uploadFiles(requestId) {
    var failed = [];
    return queuedFiles.reduce(function (chain, f) {
      return chain.then(function () {
        return request('PUT', REQ_API + '/' + requestId + '/files', f, { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(f.name) })
          .catch(function (err) { failed.push(f.name + ' (' + err.message + ')'); });
      });
    }, Promise.resolve()).then(function () { return failed; });
  }

  reqForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var type = typeValue();
    var body = {
      lecturerId: recipient && recipient.lecturerId,
      type: type,
      teamId: type === 'Team' && teamSelect.value ? Number(teamSelect.value) : undefined,
      title: titleInput.value.replace(/\s+/g, ' ').trim(),
      coverLetter: letter.value.replace(/\r\n/g, '\n').trim(),
      fieldId: fieldSelect.value ? Number(fieldSelect.value) : undefined,
      resourceId: resourceSelect.value && resourceSelect.value !== 'sample' ? Number(resourceSelect.value) : undefined
    };
    var problem = !recipient ? 'Hãy chọn giảng viên: bấm "Gửi yêu cầu" trên thẻ hoặc trong hồ sơ.'
      : mode !== 'online' || recipient.sample ? 'Chưa kết nối máy chủ nên yêu cầu chưa được gửi (đang xem dữ liệu mẫu).'
      : recipient.status !== 'Open' ? 'Giảng viên này hiện không nhận thêm sinh viên.'
      : type === 'Team' && !body.teamId ? 'Hãy chọn nhóm nghiên cứu (chỉ Leader gửi được cho nhóm).'
      : body.title.length < 5 ? 'Tên đề tài / hướng nghiên cứu cần từ 5 đến 255 ký tự.'
      : body.coverLetter.length < 20 ? 'Thư ngỏ cần từ 20 đến 500 ký tự.' : null;
    if (problem) { fail(problem); return; }
    fail('');
    submitBtn.disabled = true;
    var created;
    request('POST', REQ_API, body).then(function (r) {
      created = r;
      return queuedFiles.length ? uploadFiles(r.requestId) : [];
    }).then(function (failedFiles) {
      toast('Đã gửi yêu cầu', 'Yêu cầu "' + created.title + '" đã gửi tới ' + created.lecturer.name + '.' +
        (failedFiles.length ? ' Chưa tải được: ' + failedFiles.join(', ') + '. Bạn có thể thêm lại trong mục "Yêu cầu đã gửi".' : ''), !failedFiles.length);
      titleInput.value = '';
      letter.value = '';
      queuedFiles = [];
      renderFiles();
      loadRequests();
      search(true); // cập nhật dấu "đang chờ" trên thẻ
    }, function (err) {
      fail(err.offline ? 'Không kết nối được máy chủ nên yêu cầu chưa được gửi.' : err.message);
      if (['LECTURER_FULL', 'NOT_ACCEPTING', 'TEAM_HAS_ADVISOR', 'REQUEST_LIMIT', 'NOT_TEAM_LEADER'].indexOf(err.code) !== -1) { loadRequests(); search(true); }
    }).then(function () { submitBtn.disabled = false; });
  });

  // ---------- Yêu cầu đã gửi ----------
  var STATUS_STYLE = {
    Pending: 'bg-amber-50 text-amber-800 border-amber-200', Meeting_Scheduled: 'bg-sky-50 text-sky-800 border-sky-200',
    Accepted: 'bg-emerald-50 text-emerald-800 border-emerald-200', Rejected: 'bg-rose-50 text-rose-700 border-rose-200',
    Cancelled: 'bg-slate-100 text-slate-600 border-slate-200'
  };
  function requestCard(r) {
    var actions = h('div', 'flex flex-wrap items-center gap-2');
    if (r.canWithdraw) {
      var withdraw = button('h-8 px-3 rounded-lg border border-rose-200 text-rose-700 bg-white hover:bg-rose-50 text-[12px] font-semibold', ['Rút yêu cầu']);
      var armed = false;
      withdraw.addEventListener('click', function () {
        if (!armed) { armed = true; withdraw.textContent = 'Bấm lần nữa để rút'; setTimeout(function () { armed = false; withdraw.textContent = 'Rút yêu cầu'; }, 4000); return; }
        withdraw.disabled = true;
        request('POST', REQ_API + '/' + r.requestId + '/withdraw').then(function () {
          toast('Đã rút yêu cầu', 'Yêu cầu gửi ' + r.lecturer.name + ' đã được rút.');
          loadRequests(); search(true);
        }, function (err) { withdraw.disabled = false; toast('Không rút được', err.message, false); loadRequests(); });
      });
      actions.appendChild(withdraw);
    }
    var files = r.files.map(function (f) {
      var link = h('a', 'inline-flex items-center gap-1 text-[12px] text-[#1F4E78] hover:underline [overflow-wrap:anywhere]', [icon('picture_as_pdf', 'text-[16px]'), f.name]);
      link.href = REQ_API + '/' + r.requestId + '/files/' + f.fileId;
      link.target = '_blank';
      link.rel = 'noopener';
      var item = h('li', 'flex items-center gap-2', [link]);
      if (r.canEditFiles) {
        var del = button('text-slate-400 hover:text-rose-600 flex', [icon('close', 'text-[16px]')], function () {
          del.disabled = true;
          request('DELETE', REQ_API + '/' + r.requestId + '/files/' + f.fileId).then(loadRequests, function (err) { del.disabled = false; toast('Không bỏ được tệp', err.message, false); });
        });
        del.setAttribute('aria-label', 'Bỏ tệp ' + f.name);
        item.appendChild(del);
      }
      return item;
    });
    if (r.canEditFiles && r.files.length < requestsData.maxFiles) {
      var picker = h('input', 'sr-only');
      picker.type = 'file';
      picker.accept = 'application/pdf,.pdf';
      var add = h('label', 'inline-flex items-center gap-1 text-[12px] font-semibold text-[#1F4E78] cursor-pointer hover:underline', [icon('attach_file', 'text-[16px]'), 'Thêm tệp PDF', picker]);
      picker.addEventListener('change', function () {
        var f = picker.files[0];
        if (!f) return;
        if (f.size > requestsData.maxFileBytes) { toast('Không thêm được tệp', 'Tệp PDF tối đa ' + Math.round(requestsData.maxFileBytes / 1048576) + ' MB.', false); return; }
        request('PUT', REQ_API + '/' + r.requestId + '/files', f, { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(f.name) })
          .then(loadRequests, function (err) { toast('Không thêm được tệp', err.message, false); });
      });
      files.push(h('li', null, [add]));
    }
    return h('article', 'p-3 rounded-xl border border-slate-200 bg-white text-[12px] space-y-1.5', [
      h('div', 'flex flex-wrap items-center justify-between gap-2', [
        h('span', 'font-semibold text-[#1A1A1A]', [r.lecturer.name || 'Giảng viên']),
        h('span', 'px-2 py-0.5 rounded-full border text-[11px] font-semibold ' + (STATUS_STYLE[r.status] || ''), [r.statusLabel])
      ]),
      h('p', 'text-[14px] text-[#1F4E78] font-semibold break-words', [r.title]),
      h('p', 'text-slate-500', [(r.type === 'Team' ? 'Nhóm ' + (r.team ? r.team.name : '') : 'Cá nhân') + ' • Gửi ' + viDate(r.createdAt) +
        (r.resource ? ' • Công trình: ' + r.resource.title : '')]),
      r.responseNote && h('p', 'text-slate-700 bg-slate-50 rounded p-2 whitespace-pre-line break-words', ['Phản hồi: ' + r.responseNote]),
      files.length > 0 && h('ul', 'space-y-1', files),
      actions.childNodes.length > 0 && actions
    ]);
  }
  function renderRequests() {
    var box = $('my-requests'), list = $('my-requests-list');
    box.classList.remove('hidden');
    list.replaceChildren.apply(list, requestsData.requests.length ? requestsData.requests.map(requestCard)
      : [h('p', 'text-[14px] text-slate-500 italic', ['Bạn chưa gửi yêu cầu cố vấn nào.'])]);
  }
  function loadRequests() {
    return request('GET', REQ_API).then(function (d) {
      requestsData = d;
      renderFormOptions();
      renderRequests();
    }, function () { /* không có máy chủ: giữ biểu mẫu mẫu */ });
  }

  // ---------- Khởi động ----------
  readUrl();
  syncForm();
  if (location.protocol === 'file:') useSample(null);
  else { search(true); loadRequests(); }
})();
