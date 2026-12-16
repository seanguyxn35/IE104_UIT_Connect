// SV-01 Trang chủ: thanh tìm kiếm gộp (tài nguyên, đề tài Lab, giảng viên, bài toán R&D của doanh nghiệp).
// - Có máy chủ: GET /api/student-search?q=&faculty=&field=&limit=4 (hợp đồng ở đầu
//   backend/src/sv/01-trang-chu/tim-kiem.routes.js); GET /api/student-search/options nạp thật cho hai ô lọc.
// - Gõ từ 2 ký tự thì tìm sau 350 ms; Enter / nút "Tìm kiếm" tìm ngay; Esc hoặc bấm ra ngoài thì đóng bảng kết quả.
// - Không có máy chủ (file://, GitHub Pages): báo "chưa tìm được" kèm liên kết sang kho tài nguyên.
// Mọi nội dung lấy từ dữ liệu đều gán bằng textContent, không ghép chuỗi HTML.
(function () {
  'use strict';

  var API_URL = '/api/student-search';
  var DEBOUNCE = 350;
  var MIN_CHARS = 2;

  var input = document.getElementById('home-search-input');
  var button = document.getElementById('home-search-button');
  var panel = document.getElementById('home-search-results');
  if (!input || !button || !panel) return;

  var fieldRoot = document.querySelector('[data-dropdown="linh-vuc"]');
  var facultyRoot = document.querySelector('[data-dropdown="khoa-lab"]');
  var seq = 0;
  var timer = null;

  var GROUPS = [
    { key: 'resources', title: 'Tài nguyên học thuật', icon: 'menu_book', more: '02_kho-tai-nguyen-hoc-thuat.html', moreIds: false, noLink: true,
      main: function (i) { return i.title; }, sub: function (i) { return [i.typeLabel, i.code, i.fieldName].filter(Boolean).join(' · '); },
      href: function (i) { return '03_chi-tiet-tai-nguyen.html?id=' + encodeURIComponent(i.resourceId); } },
    { key: 'topics', title: 'Đề tài Lab', icon: 'science', more: '07_cho-ghep-nhom.html', moreIds: true,
      main: function (i) { return i.title; }, sub: function (i) { return [i.typeLabel, i.lecturer, i.labName, i.isFull ? 'Đã đủ chỗ' : ''].filter(Boolean).join(' · '); },
      href: function (i) { return '07_cho-ghep-nhom.html?q=' + encodeURIComponent(i.title.slice(0, 60)); } },
    { key: 'lecturers', title: 'Giảng viên', icon: 'school', more: '08_danh-ba-giang-vien-co-van.html', moreIds: true,
      main: function (i) { return i.displayName; }, sub: function (i) { return [i.facultyName, i.labName].filter(Boolean).join(' · '); },
      href: function (i) { return '08_danh-ba-giang-vien-co-van.html?q=' + encodeURIComponent(i.displayName); } },
    { key: 'businesses', title: 'Doanh nghiệp & bài toán R&D', icon: 'business_center', more: '09_cong-doanh-nghiep-rd.html', moreIds: false,
      main: function (i) { return i.title; }, sub: function (i) { return [i.companyName, i.fieldName].filter(Boolean).join(' · '); },
      href: function (i) { return '13_chi-tiet-bai-toan-rd.html?ma=' + encodeURIComponent(i.code); } },
  ];

  function h(tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text != null) el.textContent = text;
    return el;
  }

  // Chuỗi tham số bộ lọc đang chọn, gắn vào liên kết sang trang đích (07, 08 đọc q, faculty, field; 09 chỉ đọc q)
  function filterQuery(withIds) {
    var p = new URLSearchParams({ q: input.value.replace(/\s+/g, ' ').trim() });
    if (withIds) {
      if (selected(facultyRoot)) p.set('faculty', selected(facultyRoot));
      if (selected(fieldRoot)) p.set('field', selected(fieldRoot));
    }
    return p.toString();
  }

  function selected(root) {
    var v = root ? root.getAttribute('data-selected') : '';
    return /^\d+$/.test(v || '') ? v : '';
  }

  function show(children) {
    panel.textContent = '';
    children.forEach(function (c) { panel.appendChild(c); });
    panel.classList.remove('hidden');
  }

  function hide() { seq++; panel.classList.add('hidden'); } // seq++: bỏ phản hồi đang bay về

  function message(text, icon) {
    var row = h('div', 'flex items-center gap-2 px-5 py-4 text-sm text-slate-600');
    row.appendChild(h('span', 'material-symbols-outlined text-[20px] text-slate-400', icon || 'info'));
    row.appendChild(h('span', '', text));
    return row;
  }

  function renderResults(data) {
    if (!data.total) return show([message('Không tìm thấy kết quả nào cho "' + data.q + '".', 'search_off')]);
    var nodes = [];
    GROUPS.forEach(function (g) {
      var group = data.groups[g.key];
      if (!group || !group.items.length) return;
      var section = h('section', 'py-2');
      var head = h('div', 'flex items-center justify-between px-5 pt-1 pb-1');
      var title = h('span', 'flex items-center gap-1.5 text-[11px] font-semibold text-[#8A8F98] uppercase tracking-[0.04em]');
      title.appendChild(h('span', 'material-symbols-outlined text-[16px]', g.icon));
      title.appendChild(h('span', '', g.title + ' (' + group.total + ')'));
      head.appendChild(title);
      if (group.total > group.items.length) {
        var more = h('a', 'text-xs font-semibold text-[#1F4E78] hover:underline', 'Xem tất cả');
        more.href = g.more + (g.noLink ? '' : '?' + filterQuery(g.moreIds));
        head.appendChild(more);
      }
      section.appendChild(head);
      group.items.forEach(function (item) {
        // SV-02 / SV-03 còn dữ liệu mẫu, chưa đọc id: dòng tài nguyên không có liên kết để khỏi mở nhầm trang
        var link = g.noLink ? h('div', 'block px-5 py-2') : h('a', 'block px-5 py-2 hover:bg-slate-50 transition-colors');
        if (!g.noLink) link.href = g.href(item);
        link.appendChild(h('span', 'block text-sm font-medium text-[#1A1A1A] truncate', g.main(item)));
        var sub = g.sub(item);
        if (sub) link.appendChild(h('span', 'block text-xs text-slate-500 truncate', sub));
        section.appendChild(link);
      });
      nodes.push(section);
    });
    show(nodes);
  }

  function search(now) {
    clearTimeout(timer);
    var q = input.value.replace(/\s+/g, ' ').trim();
    if (q.length < MIN_CHARS) {
      seq++;
      return now ? show([message('Nhập ít nhất ' + MIN_CHARS + ' ký tự để tìm kiếm.')]) : hide();
    }
    var run = function () {
      var mine = ++seq;
      var p = new URLSearchParams({ q: q, limit: '4' });
      var faculty = selected(facultyRoot);
      var field = selected(fieldRoot);
      if (faculty) p.set('faculty', faculty);
      if (field) p.set('field', field);
      show([message('Đang tìm…', 'hourglass_top')]);
      fetch(API_URL + '?' + p.toString(), { cache: 'no-store', signal: AbortSignal.timeout(15000) }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (body) {
          if (mine !== seq) return;
          if (!res.ok) return show([message(body.message || 'Chưa tìm được, thử lại sau.', 'error')]);
          renderResults(body);
        });
      }).catch(function () {
        if (mine === seq) show([message('Chưa kết nối được máy chủ nên chưa tìm được. Bạn có thể xem kho tài nguyên.', 'cloud_off')]);
      });
    };
    if (now) run(); else timer = setTimeout(run, DEBOUNCE);
  }

  // Nạp khoa, lĩnh vực thật cho hai ô lọc (thay danh sách mẫu trong trang); lỗi thì giữ danh sách mẫu
  function loadOptions() {
    if (!window.UitSearchFilters) return;
    fetch(API_URL + '/options', { cache: 'no-store', signal: AbortSignal.timeout(15000) })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (!data) return;
        window.UitSearchFilters.replace('linh-vuc', [{ items: [{ value: '', label: 'Tất cả lĩnh vực', icon: 'apps' }]
          .concat(data.fields.map(function (f) { return { value: String(f.fieldId), label: f.name, icon: 'category' }; })) }]);
        window.UitSearchFilters.replace('khoa-lab', [{ items: [{ value: '', label: 'Tất cả khoa', icon: 'domain' }]
          .concat(data.faculties.map(function (f) { return { value: String(f.facultyId), label: f.name, icon: 'school' }; })) }]);
      })
      .catch(function () { /* giữ danh sách mẫu */ });
  }

  input.addEventListener('input', function () { search(false); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); search(true); } // isComposing: đang gõ dở Telex / VNI
  });
  button.addEventListener('click', function (e) {
    e.preventDefault();
    e.stopPropagation(); // chặn data-href của app-shell chuyển trang
    search(true);
  }, true);
  [fieldRoot, facultyRoot].forEach(function (root) {
    if (!root) return;
    root.addEventListener('click', function (e) {
      if (!e.target.closest('.dropdown-item')) return;
      setTimeout(function () { if (input.value.trim().length >= MIN_CHARS && !panel.classList.contains('hidden')) search(true); }, 0);
    }, true); // capture: .dropdown-panel gọi stopPropagation nên pha nổi bọt không tới đây
  });
  document.addEventListener('click', function (e) {
    if (!panel.contains(e.target) && e.target !== input) hide();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });

  loadOptions();
})();
