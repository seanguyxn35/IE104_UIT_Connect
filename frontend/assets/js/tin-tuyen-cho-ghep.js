// SV-07: mục "Nhóm đang tuyển thành viên" = tin tuyển quân do trưởng nhóm đăng ở SV-06.
// - GET /api/team-recruitments?q=  (hợp đồng ở đầu backend/src/sv/07-cho-ghep-nhom/tin-tuyen-nhom.routes.js)
// - Đơn của tôi: GET /api/team-recruitments/mine (đơn ở mọi tin, kể cả tin đã đủ / đóng, không còn thẻ ở trên).
// - Nộp đơn: POST /api/team-recruitments/:recruitId/applications { message, shareGpa }; trưởng nhóm duyệt ở SV-06.
// - Dùng chung ô tìm #market-search với danh sách đề tài Lab. Không có máy chủ thì ẩn cả mục (không có dữ liệu mẫu).
// Mọi nội dung lấy từ dữ liệu đều gán bằng textContent.
(function () {
  'use strict';

  var section = document.getElementById('team-recruit-section');
  var grid = document.getElementById('team-recruit-grid');
  if (!section || !grid) return;
  var countEl = document.getElementById('team-recruit-count');
  var noteEl = document.getElementById('team-recruit-note');
  var input = document.getElementById('market-search');
  var statCount = document.getElementById('team-open-count');
  var statNote = document.getElementById('team-open-note');
  var myBox = document.getElementById('team-my-apps');
  var myList = document.getElementById('team-my-apps-list');

  var CHIP = 'text-[11px] px-2.5 py-1 rounded-md bg-[#F5F7FA] text-[#1F4E78] border border-slate-200 font-medium shrink-0';
  var BTN = 'h-9 px-4 rounded-lg bg-[#1F4E78] text-white font-semibold text-xs hover:bg-[#163A59] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed';
  var ERR = {
    ALREADY_APPLIED: 'Bạn đã nộp đơn vào tin này.',
    ALREADY_MEMBER: 'Bạn đã là thành viên của nhóm này.',
    POST_CLOSED: 'Tin tuyển đã đóng, hết hạn hoặc đủ chỉ tiêu.',
    POST_NOT_FOUND: 'Không tìm thấy tin tuyển này.'
  };
  var seq = 0;
  var timer = null;

  function h(tag, className, children) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    (children || []).forEach(function (c) {
      if (c === null || c === undefined || c === false || c === '') return;
      el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return el;
  }
  function note(text) {
    noteEl.textContent = text || '';
    noteEl.classList.toggle('hidden', !text);
  }
  function viDate(iso) {
    return new Date(iso + 'T00:00:00+07:00').toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  function applyForm(item, slot) {
    var msg = h('textarea', 'w-full rounded-lg border border-slate-200 p-2 text-xs');
    msg.rows = 3; msg.maxLength = 1000; msg.placeholder = 'Thư ngỏ gửi trưởng nhóm (không bắt buộc, tối đa 1000 ký tự)';
    var gpa = h('input'); gpa.type = 'checkbox';
    var send = h('button', BTN, ['Gửi đơn']); send.type = 'button';
    var msgLine = h('p', 'text-xs text-red-600 hidden');
    send.addEventListener('click', function () {
      send.disabled = true; msgLine.classList.add('hidden');
      fetch('/api/team-recruitments/' + item.recruitId + '/applications', {
        method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg.value, shareGpa: gpa.checked })
      }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { status: r.status, data: d }; }); })
        .then(function (r) {
          if (r.status === 201) { item.myApplication = 'Pending'; slot.replaceWith(footer(item)); loadMine(); return; }
          msgLine.textContent = ERR[r.data.code] || r.data.message || 'Không gửi được đơn.';
          msgLine.classList.remove('hidden'); send.disabled = false;
        })
        .catch(function () { msgLine.textContent = 'Không kết nối được máy chủ, đơn chưa được gửi.'; msgLine.classList.remove('hidden'); send.disabled = false; });
    });
    return h('div', 'space-y-2', [msg, h('label', 'flex items-center gap-2 text-xs text-slate-600', [gpa, 'Cho nhóm xem GPA trên đơn này']), send, msgLine]);
  }

  function footer(item) {
    var wrap = h('div', 'mt-auto pt-3');
    var status = { Pending: 'Đã nộp đơn, chờ phản hồi', Accepted: 'Bạn từng được nhận vào nhóm này (nộp lại không được)', Rejected: 'Đơn đã bị từ chối', Withdrawn: 'Đơn đã rút hoặc không còn hiệu lực' }[item.myApplication];
    if (item.isMyTeam) wrap.appendChild(h('p', 'text-xs font-medium text-slate-500', ['Nhóm của bạn']));
    else if (status) wrap.appendChild(h('p', 'text-xs font-semibold text-emerald-700', [status]));
    else {
      var open = h('button', BTN + ' w-full', ['Ứng tuyển vào nhóm']); open.type = 'button';
      open.addEventListener('click', function () { open.replaceWith(applyForm(item, wrap)); });
      wrap.appendChild(open);
    }
    return wrap;
  }

  function card(item) {
    var left = item.slots - item.accepted;
    var chips = item.skills.map(function (s) { return h('span', CHIP, [s]); });
    if (item.field) chips.unshift(h('span', CHIP, [item.field]));
    return h('div', 'bg-white border border-slate-200 rounded-lg p-5 min-w-0 shadow-xs flex flex-col gap-3', [
      h('div', 'text-xs text-slate-500', [item.team.name + ' · ' + item.team.memberCount + '/' + item.team.maxMembers + ' thành viên']),
      h('h3', 'text-base font-semibold text-[#1A1A1A] leading-snug', [item.title]),
      item.requirement ? h('p', 'text-sm text-slate-600 line-clamp-3', [item.requirement]) : null,
      chips.length ? h('div', 'flex flex-wrap gap-2', chips) : null,
      h('div', 'text-xs text-slate-500', ['Còn ' + left + '/' + item.slots + ' chỉ tiêu' + (item.deadline ? ' · hạn ' + viDate(item.deadline) : '')]),
      footer(item)
    ]);
  }

  var APP_STATUS = { Pending: 'Chờ phản hồi', Accepted: 'Đã được nhận', Rejected: 'Bị từ chối', Withdrawn: 'Đã rút / hết hiệu lực' };
  var POST_STATE = { Open: 'tin đang mở', Filled: 'tin đã đủ chỉ tiêu', Closed: 'tin đã đóng', Expired: 'tin đã hết hạn' };
  function loadMine() {
    if (!myBox) return;
    fetch('/api/team-recruitments/mine', { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (d) {
        myList.textContent = '';
        d.items.forEach(function (a) {
          myList.appendChild(h('li', 'bg-white border border-slate-200 rounded-lg px-4 py-3 text-xs flex flex-wrap items-center justify-between gap-2', [
            h('span', 'min-w-0 text-slate-700', [a.team.name + ' · ' + a.post.title + ' (' + POST_STATE[a.post.state] + ')']),
            h('span', 'font-semibold text-[#1F4E78]', [APP_STATUS[a.status] + (a.responseNote ? ': ' + a.responseNote : '')])
          ]));
        });
        myBox.classList.toggle('hidden', !d.items.length);
      })
      .catch(function () { myBox.classList.add('hidden'); });
  }

  function load() {
    var mine = ++seq;
    var q = input ? input.value.trim().slice(0, 100) : '';
    fetch('/api/team-recruitments?limit=12&q=' + encodeURIComponent(q), { credentials: 'same-origin', headers: { Accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
      .then(function (d) {
        if (mine !== seq) return;
        section.classList.remove('hidden'); note('');
        grid.textContent = '';
        d.items.forEach(function (i) { grid.appendChild(card(i)); });
        if (!d.items.length) grid.appendChild(h('p', 'text-sm text-slate-500', [q ? 'Không có nhóm nào khớp từ khóa.' : 'Hiện chưa có nhóm nào đăng tin tuyển.']));
        countEl.textContent = d.total > d.items.length ? 'Hiển thị ' + d.items.length + ' trong ' + d.total + ' tin' : d.total + ' tin';
        if (!q && statCount) { statCount.textContent = String(d.total); if (statNote) statNote.textContent = 'đang nhận đơn'; }
      })
      .catch(function () { if (mine === seq) section.classList.add('hidden'); }); // không có máy chủ: giữ trang mẫu
  }

  if (input) input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(load, 350); });
  load();
  loadMine();
})();
