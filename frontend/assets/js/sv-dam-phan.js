// SV-14 Phòng đàm phán phía Sinh viên / nhóm: danh sách phòng và trong phòng (3 bước, trao đổi theo lượt, lịch hẹn, văn bản).
// Gọi /api/student-negotiations (hợp đồng ở backend/src/sv/14-dam-phan/dam-phan-sv.routes.js).
// Phòng do doanh nghiệp mở khi chấp nhận proposal; bước xong khi CẢ HAI bên xác nhận; chỉ trưởng nhóm xác nhận thay nhóm.
// "Hợp đồng" chỉ ghi nhận đã ký ngoài hệ thống. Trao đổi là tin theo lượt, không phải chat realtime.
// Không có máy chủ (file://, GitHub Pages) thì báo cần máy chủ, không giả lập.
(function () {
  'use strict';

  var goc = document.getElementById('dp-goc');
  if (!goc) return;

  var TRANG_THAI = {
    Contracted: { ten: 'Đã ký hợp đồng', icon: 'verified', lop: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
    Awaiting_Partner: { ten: 'Chờ bạn xác nhận', icon: 'pending_actions', lop: 'bg-amber-50 text-amber-800 border-amber-200' },
    Awaiting_Business: { ten: 'Chờ doanh nghiệp xác nhận', icon: 'hourglass_top', lop: 'bg-blue-50 text-blue-800 border-blue-200' },
    In_Discussion: { ten: 'Đang trao đổi', icon: 'forum', lop: 'bg-slate-50 text-slate-700 border-slate-200' }
  };
  var GHI_CHU_BUOC = {
    Technical: 'Hai bên thống nhất phạm vi, yêu cầu kỹ thuật và kết quả bàn giao.',
    NDA_IP: 'Hai bên thống nhất thỏa thuận bảo mật và quyền sở hữu trí tuệ (ký ngoài hệ thống).',
    Contract: 'Hợp đồng được ký ngoài hệ thống; UIT Connect chỉ ghi nhận khi cả hai bên xác nhận.'
  };

  var phong = null; // chi tiết phòng đang mở
  var maPhong = new URLSearchParams(window.location.search).get('phong');

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ngayGio(iso) {
    return iso ? new Date(iso).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
  }
  function dungLuong(b) { return b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; }

  function goi(duong, tuyChon) {
    tuyChon = tuyChon || {};
    if (tuyChon.body) tuyChon.headers = { 'Content-Type': 'application/json' };
    return fetch('/api/student-negotiations' + duong, tuyChon).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) { var e = new Error(data.message || 'Máy chủ trả lỗi ' + res.status); e.status = res.status; e.code = data.code; throw e; }
        return data;
      });
    }, function () { var e = new Error('Không kết nối được máy chủ'); e.status = 0; throw e; });
  }

  var thongBaoTimer = null;
  function thongBao(noiDung, loi) {
    var o = document.getElementById('dp-thong-bao');
    if (!o) return;
    o.className = 'rounded-lg border px-4 py-2.5 text-body-sm ' + (loi ? 'border-red-200 bg-red-50 text-red-800' : 'border-emerald-200 bg-emerald-50 text-emerald-800');
    o.textContent = noiDung;
    clearTimeout(thongBaoTimer);
    thongBaoTimer = setTimeout(function () { o.className = 'hidden'; }, 6000);
  }

  function badge(trangThai) {
    var tt = TRANG_THAI[trangThai] || TRANG_THAI.In_Discussion;
    return '<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-semibold ' + tt.lop + '">' +
      '<span class="material-symbols-outlined text-[16px]">' + tt.icon + '</span>' + tt.ten + '</span>';
  }

  function khungThongBao() { return '<div class="hidden" id="dp-thong-bao" role="status"></div>'; }

  function veLoi(noiDung, chiTiet) {
    goc.innerHTML = '<div class="bg-surface-container-lowest rounded-lg border border-dashed border-border-color py-14 px-6 text-center">' +
      '<span class="material-symbols-outlined text-[44px] text-text-secondary">forum</span>' +
      '<p class="mt-2 text-base font-semibold text-text-main">' + esc(noiDung) + '</p>' +
      (chiTiet ? '<p class="mt-1 text-body-sm text-text-secondary">' + esc(chiTiet) + '</p>' : '') +
      '<a class="inline-flex mt-4 h-10 px-4 items-center gap-1.5 rounded bg-primary-container hover:bg-brand-blue-hover text-white text-body-sm font-semibold" href="14_phong-dam-phan.html">' +
      '<span class="material-symbols-outlined text-[18px]">arrow_back</span>Về danh sách phòng</a></div>';
  }

  // ---------- Danh sách phòng ----------
  function chamBuoc(p) {
    return p.steps.map(function (s) {
      var xongCa = s.businessConfirmed && s.partnerConfirmed;
      var lop = xongCa ? 'bg-emerald-500' : (s.businessConfirmed || s.partnerConfirmed ? 'bg-amber-400' : 'bg-slate-200');
      return '<span class="flex-1 h-1.5 rounded-full ' + lop + '" title="' + esc(s.name) + '"></span>';
    }).join('');
  }

  function veDanhSach(rooms) {
    document.title = 'Phòng đàm phán | UIT Connect';
    var chiTiet = rooms.length ? rooms.map(function (p) {
      return '<a class="block bg-surface-container-lowest rounded-lg border border-border-color p-4 hover:border-primary-container transition-colors" href="14_phong-dam-phan.html?phong=' + encodeURIComponent(p.id) + '">' +
        '<div class="flex items-start justify-between gap-3 flex-wrap">' +
        '<div class="min-w-0"><p class="text-base font-semibold text-text-main">' + esc(p.title || (p.problem && p.problem.title) || 'Proposal') + '</p>' +
        '<p class="text-body-sm text-text-secondary mt-0.5">' + esc(p.businessName || '') +
        (p.problem ? ' · <span class="font-mono">' + esc(p.problem.code) + '</span>' : '') +
        ' · ' + (p.partnerType === 'Team' ? 'Nhóm ' + esc(p.teamName) : 'Cá nhân') + '</p></div>' + badge(p.roomStatus) + '</div>' +
        '<div class="flex gap-1.5 mt-3">' + chamBuoc(p) + '</div>' +
        '<p class="text-body-xs text-text-secondary mt-1.5">Mở phòng ' + esc(ngayGio(p.roomOpenedAt)) + '</p>' +
        (p.warning ? '<p class="text-body-xs text-amber-800 mt-1">' + esc(p.warning) + '</p>' : '') + '</a>';
    }).join('') : '<div class="bg-surface-container-lowest rounded-lg border border-dashed border-border-color py-14 px-6 text-center">' +
      '<span class="material-symbols-outlined text-[44px] text-text-secondary">forum</span>' +
      '<p class="mt-2 text-base font-semibold text-text-main">Chưa có phòng đàm phán nào</p>' +
      '<p class="mt-1 text-body-sm text-text-secondary">Phòng chỉ mở khi doanh nghiệp chấp nhận proposal của bạn hoặc nhóm bạn.</p>' +
      '<a class="inline-flex mt-4 h-10 px-4 items-center gap-1.5 rounded bg-primary-container hover:bg-brand-blue-hover text-white text-body-sm font-semibold" href="09_cong-doanh-nghiep-rd.html">' +
      '<span class="material-symbols-outlined text-[18px]">corporate_fare</span>Xem bài toán R&amp;D</a></div>';
    goc.innerHTML = '<div class="space-y-4">' +
      '<div><h1 class="text-2xl font-semibold text-text-main">Phòng đàm phán</h1>' +
      '<p class="text-body-sm text-text-secondary mt-1">Trao đổi với doanh nghiệp về proposal đã được chấp nhận. Ba bước Trao đổi kỹ thuật → NDA &amp; IP → Hợp đồng; mỗi bước xong khi cả hai bên xác nhận.</p></div>' +
      chiTiet + '</div>';
  }

  // ---------- Trong phòng ----------
  function veBuoc(s, p) {
    var xongCa = s.businessConfirmed && s.partnerConfirmed;
    var nut = '';
    if (p.canConfirm) {
      if (!s.partnerConfirmed && s.unlocked) {
        nut = '<button class="h-9 px-3 rounded bg-primary-container hover:bg-brand-blue-hover text-white text-body-sm font-semibold inline-flex items-center gap-1.5" type="button" data-xac-nhan="' + s.code + '">' +
          '<span class="material-symbols-outlined text-[18px]">check_circle</span>Xác nhận bước này</button>';
      } else if (s.partnerConfirmed && !s.businessConfirmed) {
        nut = '<button class="h-9 px-3 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 text-body-sm font-semibold inline-flex items-center gap-1.5" type="button" data-huy-xac-nhan="' + s.code + '">' +
          '<span class="material-symbols-outlined text-[18px]">undo</span>Hủy xác nhận</button>';
      }
    }
    var trangThai = xongCa ? '<span class="text-emerald-700 font-semibold">Đã hoàn tất</span>'
      : (!s.unlocked ? '<span class="text-text-secondary">Chưa mở (cần xong bước trước)</span>' : '');
    return '<li class="rounded-lg border border-border-color p-4 ' + (xongCa ? 'bg-emerald-50/50' : 'bg-white') + '">' +
      '<div class="flex items-start justify-between gap-3 flex-wrap"><div><p class="text-body-md font-semibold text-text-main">' + esc(s.name) + '</p>' +
      '<p class="text-body-xs text-text-secondary mt-0.5">' + esc(GHI_CHU_BUOC[s.code] || '') + '</p></div>' + (nut || trangThai) + '</div>' +
      '<div class="flex gap-4 mt-2 text-body-sm">' +
      '<span class="inline-flex items-center gap-1 ' + (s.businessConfirmed ? 'text-emerald-700' : 'text-text-secondary') + '"><span class="material-symbols-outlined text-[18px]">' + (s.businessConfirmed ? 'check_circle' : 'radio_button_unchecked') + '</span>Doanh nghiệp' + (s.businessConfirmedAt ? ' · ' + esc(ngayGio(s.businessConfirmedAt)) : '') + '</span>' +
      '<span class="inline-flex items-center gap-1 ' + (s.partnerConfirmed ? 'text-emerald-700' : 'text-text-secondary') + '"><span class="material-symbols-outlined text-[18px]">' + (s.partnerConfirmed ? 'check_circle' : 'radio_button_unchecked') + '</span>Bên bạn' + (s.partnerConfirmedAt ? ' · ' + esc(ngayGio(s.partnerConfirmedAt)) : '') + '</span>' +
      '</div></li>';
  }

  function veTin(m) {
    if (m.sender === 'System') {
      return '<div class="text-center text-body-xs text-text-secondary py-1">' + esc(m.content) + ' · ' + esc(ngayGio(m.createdAt)) + '</div>';
    }
    var cuaToi = m.sender === 'Partner';
    return '<div class="flex ' + (cuaToi ? 'justify-end' : 'justify-start') + '"><div class="max-w-[80%] rounded-lg px-3 py-2 ' + (cuaToi ? 'bg-primary-container text-white' : 'bg-slate-100 text-text-main') + '">' +
      '<p class="text-body-xs font-semibold opacity-80">' + (cuaToi ? 'Bên bạn' : 'Doanh nghiệp') + '</p>' +
      '<p class="text-body-sm whitespace-pre-wrap break-words">' + esc(m.content) + '</p>' +
      '<p class="text-[11px] opacity-70 mt-0.5">' + esc(ngayGio(m.createdAt)) + '</p></div></div>';
  }

  function veLich(l) {
    return '<li class="text-body-sm"><span class="font-semibold">' + esc(ngayGio(l.startAt)) + '</span> · ' + esc(l.mode) + (l.agenda ? ' · ' + esc(l.agenda) : '') + '</li>';
  }

  function veTep(t) {
    return '<li class="flex items-center justify-between gap-2 text-body-sm"><span class="truncate"><span class="material-symbols-outlined text-[18px] align-middle text-text-secondary">description</span> ' +
      esc(t.fileName) + ' <span class="text-text-secondary">(' + dungLuong(t.sizeBytes) + (t.fromProposal ? ' · từ proposal' : '') + ')</span></span>' +
      '<button class="text-primary-container hover:underline font-semibold shrink-0" type="button" data-mo-tep="' + esc(t.id) + '">Mở</button></li>';
  }

  function vePhong() {
    var p = phong;
    document.title = (p.title || 'Phòng đàm phán') + ' | UIT Connect';
    var hopDong = p.roomStatus === 'Contracted'
      ? '<div class="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-body-sm text-emerald-900">Hai bên đã xác nhận ký hợp đồng (ký ngoài hệ thống). Bài toán chuyển sang <b>Đang thực hiện</b>.</div>' : '';
    var quyen = !p.canConfirm
      ? '<div class="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2.5 text-body-sm text-slate-700">Bạn là thành viên của nhóm: bạn xem và nhắn tin được, còn <b>chỉ trưởng nhóm</b> xác nhận các bước thay nhóm.</div>' : '';
    goc.innerHTML = '<div class="space-y-4">' + khungThongBao() +
      '<div class="flex items-start justify-between gap-3 flex-wrap"><div class="min-w-0">' +
      '<h1 class="text-2xl font-semibold text-text-main">' + esc(p.title || 'Phòng đàm phán') + '</h1>' +
      '<p class="text-body-sm text-text-secondary mt-1">' + esc(p.businessName || '') +
      (p.problem ? ' · Bài toán <a class="font-mono text-primary-container hover:underline" href="13_chi-tiet-bai-toan-rd.html?ma=' + encodeURIComponent(p.problem.code) + '">' + esc(p.problem.code) + '</a>' : '') +
      ' · ' + (p.partnerType === 'Team' ? 'Nhóm ' + esc(p.teamName) : 'Cá nhân') + '</p></div>' +
      '<div class="flex items-center gap-2">' + badge(p.roomStatus) +
      '<button class="h-9 px-3 rounded border border-slate-300 text-slate-700 hover:bg-slate-50 text-body-sm font-semibold inline-flex items-center gap-1.5" type="button" id="dp-tai-lai"><span class="material-symbols-outlined text-[18px]">refresh</span>Tải lại</button></div></div>' +
      (p.warning ? '<div class="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-body-sm text-amber-900">' + esc(p.warning) + '</div>' : '') +
      hopDong + quyen +
      '<section class="space-y-2"><h2 class="text-base font-semibold text-text-main">Tiến độ đàm phán</h2><ol class="space-y-2">' + p.steps.map(function (s) { return veBuoc(s, p); }).join('') + '</ol></section>' +
      '<div class="grid grid-cols-1 lg:grid-cols-3 gap-4">' +
      '<section class="lg:col-span-2 bg-surface-container-lowest rounded-lg border border-border-color p-4 space-y-3">' +
      '<h2 class="text-base font-semibold text-text-main">Trao đổi</h2>' +
      '<div class="space-y-2 max-h-[420px] overflow-y-auto pr-1" id="dp-tin">' + (p.messages.length ? p.messages.map(veTin).join('') : '<p class="text-body-sm text-text-secondary">Chưa có tin nhắn.</p>') + '</div>' +
      '<form class="flex gap-2 items-end" id="dp-form-tin"><textarea class="flex-1 rounded border border-border-color px-3 py-2 text-body-sm" id="dp-noi-dung" rows="2" maxlength="1000" placeholder="Nhập nội dung trao đổi với doanh nghiệp…"></textarea>' +
      '<button class="h-10 px-4 rounded bg-primary-container hover:bg-brand-blue-hover text-white text-body-sm font-semibold inline-flex items-center gap-1.5" type="submit"><span class="material-symbols-outlined text-[18px]">send</span>Gửi</button></form>' +
      '<p class="text-body-xs text-text-secondary">Trao đổi theo lượt, không phải chat thời gian thực: bấm "Tải lại" để xem tin mới.</p></section>' +
      '<aside class="space-y-4">' +
      '<section class="bg-surface-container-lowest rounded-lg border border-border-color p-4 space-y-2"><h2 class="text-base font-semibold text-text-main">Lịch trao đổi</h2>' +
      (p.meetings.length ? '<ul class="space-y-1.5">' + p.meetings.map(veLich).join('') + '</ul>' : '<p class="text-body-sm text-text-secondary">Chưa có lịch hẹn.</p>') + '</section>' +
      '<section class="bg-surface-container-lowest rounded-lg border border-border-color p-4 space-y-2"><h2 class="text-base font-semibold text-text-main">Văn bản</h2>' +
      (p.documents.length ? '<ul class="space-y-1.5">' + p.documents.map(veTep).join('') + '</ul>' : '<p class="text-body-sm text-text-secondary">Chưa có văn bản.</p>') + '</section>' +
      '</aside></div></div>';
    var tin = document.getElementById('dp-tin');
    if (tin) tin.scrollTop = tin.scrollHeight;
  }

  function napPhong(giuThongBao) {
    return goi('/' + encodeURIComponent(maPhong)).then(function (d) {
      var tn = giuThongBao ? document.getElementById('dp-thong-bao') : null;
      var nd = tn ? tn.textContent : '', lop = tn ? tn.className : '';
      phong = d;
      vePhong();
      if (tn && nd) { var o = document.getElementById('dp-thong-bao'); o.className = lop; o.textContent = nd; }
    });
  }

  function lamLai(viec, thanhCong) {
    return viec().then(function () {
      return napPhong(false).then(function () { if (thanhCong) thongBao(thanhCong, false); });
    }, function (e) {
      thongBao(e.message, true);
      // Trạng thái có thể đã đổi (bên kia vừa xác nhận): tải lại để khớp rồi giữ thông báo lỗi
      return napPhong(true);
    });
  }

  goc.addEventListener('click', function (e) {
    var n = e.target.closest('button');
    if (!n || !phong) return;
    if (n.id === 'dp-tai-lai') { napPhong(false).then(function () { thongBao('Đã tải lại.', false); }, function (er) { thongBao(er.message, true); }); return; }
    var buoc = n.getAttribute('data-xac-nhan');
    if (buoc) {
      n.disabled = true;
      lamLai(function () { return goi('/' + phong.id + '/steps/' + buoc + '/confirm', { method: 'POST' }); }, 'Đã xác nhận bước.');
      return;
    }
    buoc = n.getAttribute('data-huy-xac-nhan');
    if (buoc) {
      n.disabled = true;
      lamLai(function () { return goi('/' + phong.id + '/steps/' + buoc + '/confirm', { method: 'DELETE' }); }, 'Đã hủy xác nhận.');
      return;
    }
    var tep = n.getAttribute('data-mo-tep');
    if (tep) {
      goi('/' + phong.id + '/documents/' + encodeURIComponent(tep)).then(function (d) { window.open(d.url, '_blank', 'noopener'); },
        function (er) { thongBao(er.message, true); });
    }
  });

  goc.addEventListener('submit', function (e) {
    if (e.target.id !== 'dp-form-tin') return;
    e.preventDefault();
    var o = document.getElementById('dp-noi-dung');
    var noiDung = o.value.trim();
    if (!noiDung) { thongBao('Nhập nội dung trước khi gửi.', true); return; }
    lamLai(function () { return goi('/' + phong.id + '/messages', { method: 'POST', body: JSON.stringify({ content: noiDung }) }); }, 'Đã gửi tin nhắn.');
  });

  // ---------- Khởi động ----------
  if (!/^https?:$/.test(window.location.protocol)) {
    veLoi('Cần máy chủ để dùng phòng đàm phán', 'Mở trang qua http://localhost:3000/pages/sv/14_phong-dam-phan.html. Dữ liệu mẫu không có phòng đàm phán phía sinh viên.');
    return;
  }
  var viec = maPhong ? napPhong(false) : goi('').then(function (d) { veDanhSach(d.rooms); });
  viec.catch(function (e) {
    if (e.status === 404) veLoi('Không tìm thấy phòng đàm phán', 'Phòng không tồn tại, bạn không thuộc phòng này, hoặc bài toán đã bị doanh nghiệp xóa.');
    else if (e.status === 0) veLoi('Không kết nối được máy chủ', 'Kiểm tra máy chủ đang chạy rồi tải lại trang.');
    else veLoi('Không tải được phòng đàm phán', e.message);
  });
})();
