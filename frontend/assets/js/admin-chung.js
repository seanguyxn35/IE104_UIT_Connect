// Dùng chung cho các trang Admin (pages/admin/): gọi API, hộp thoại, thông báo, định dạng.
// Mỗi trang nạp file này trước JS riêng của trang. window.Admin = { goi, esc, ngay, ngayGio, tien, hop, thongBao, huyHieu }.
(function () {
  'use strict';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ngay(iso) { return iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : ''; }
  function ngayGio(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    return d.toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }
  function tien(v) { return v == null ? '—' : Number(v).toLocaleString('vi-VN') + ' đ'; }

  // fetch JSON; lỗi { code, message } của máy chủ thành Error mang message, status, code
  function goi(duongDan, tuyChon) {
    tuyChon = tuyChon || {};
    tuyChon.credentials = 'same-origin';
    if (tuyChon.json !== undefined) { tuyChon.body = JSON.stringify(tuyChon.json); tuyChon.headers = { 'Content-Type': 'application/json' }; delete tuyChon.json; }
    if (!/^https?:$/.test(window.location.protocol)) {
      var e0 = new Error('Trang đang mở trực tiếp từ tệp. Hãy mở qua máy chủ (http://localhost:3000/pages/admin/01_tong-quan.html).'); e0.status = 0; return Promise.reject(e0);
    }
    return fetch(duongDan, tuyChon).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (d) {
        if (!res.ok) { var e = new Error(d.message || 'Máy chủ trả lỗi ' + res.status); e.status = res.status; e.code = d.code; throw e; }
        return d;
      });
    }, function () { var e = new Error('Không kết nối được máy chủ.'); e.status = 0; throw e; });
  }

  function thongBao(nd) {
    var t = document.createElement('div');
    t.setAttribute('role', 'status');
    t.className = 'fixed bottom-6 right-6 z-[60] bg-slate-900 text-white text-sm rounded-lg px-4 py-3 shadow-lg';
    t.textContent = nd;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 4500);
  }

  // Nhãn trạng thái
  var NHAN = {
    Pending_Approval: ['Chờ duyệt', 'bg-amber-100 text-amber-900'], Open: ['Đang mở', 'bg-emerald-50 text-emerald-800'],
    In_Progress: ['Đang thực hiện', 'bg-blue-50 text-blue-700'], Closed: ['Đã đóng', 'bg-slate-100 text-slate-700'], Rejected: ['Từ chối', 'bg-red-50 text-red-700'],
    Pending: ['Chờ xác minh', 'bg-amber-100 text-amber-900'], Verified: ['Đã xác minh', 'bg-emerald-50 text-emerald-800'],
    Approved: ['Đã duyệt', 'bg-emerald-50 text-emerald-800']
  };
  function huyHieu(trangThai) {
    var n = NHAN[trangThai] || [trangThai, 'bg-slate-100 text-slate-700'];
    return '<span class="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ' + n[1] + '">' + esc(n[0]) + '</span>';
  }

  // Hộp thoại giữa màn hình: hop.mo(html, rong) / hop.dong()
  var lop = document.createElement('div');
  lop.className = 'fixed inset-0 z-50 hidden items-start justify-center p-4 bg-slate-900/40 overflow-y-auto';
  lop.innerHTML = '<div class="absolute inset-0" data-dong></div><div class="relative w-full bg-white rounded-xl shadow-md p-6 my-8" role="dialog" aria-modal="true" id="ad-hop"></div>';
  document.addEventListener('DOMContentLoaded', function () { document.body.appendChild(lop); });
  var noiDung = lop.querySelector('#ad-hop'), nutMo = null;
  var hop = {
    mo: function (html, rong) {
      nutMo = document.activeElement;
      noiDung.className = 'relative w-full bg-white rounded-xl shadow-md p-6 my-8 ' + (rong || 'max-w-3xl');
      noiDung.innerHTML = html; lop.classList.remove('hidden'); lop.classList.add('flex'); lop.scrollTop = 0;
      var d = noiDung.querySelector('[data-dong]'); if (d) d.focus();
    },
    dong: function () { lop.classList.add('hidden'); lop.classList.remove('flex'); if (nutMo && document.body.contains(nutMo)) nutMo.focus(); },
    goc: noiDung
  };
  lop.addEventListener('click', function (e) { if (e.target.closest('[data-dong]')) hop.dong(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !lop.classList.contains('hidden')) hop.dong(); });
  hop.nutDong = function () { return '<button type="button" data-dong aria-label="Đóng" class="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 shrink-0"><span class="material-symbols-outlined text-[20px]">close</span></button>'; };

  // Hộp thoại đăng xuất (auth-guard.js điền tên phiên và định nghĩa dangXuat)
  window.openLogoutModal = function () { var m = document.getElementById('logout-modal'); if (m) { m.classList.remove('hidden'); m.classList.add('flex'); } };
  window.closeLogoutModal = function () { var m = document.getElementById('logout-modal'); if (m) { m.classList.add('hidden'); m.classList.remove('flex'); } };

  // Hộp xác nhận quyết định duyệt: trả Promise<{ reason } | null>. Từ chối bắt buộc có lý do từ 10 ký tự.
  function hoiQuyetDinh(tieuDe, loai) {
    return new Promise(function (xong) {
      var tuChoi = loai === 'Rejected';
      hop.mo('<div class="flex justify-between gap-3"><h2 class="text-lg font-semibold">' + esc(tieuDe) + '</h2>' + hop.nutDong() + '</div>' +
        '<form id="ad-qd" class="mt-4 flex flex-col gap-3" novalidate><label class="flex flex-col gap-1 text-sm font-medium">' + (tuChoi ? 'Lý do từ chối <span class="text-red-600">*</span>' : 'Ghi chú (không bắt buộc)') +
        '<textarea id="ad-ly-do" maxlength="500" rows="4" class="px-3 py-2 rounded-lg border border-slate-300 font-normal" placeholder="' + (tuChoi ? 'Từ 10 đến 500 ký tự. Doanh nghiệp sẽ đọc lý do này.' : '') + '"></textarea></label>' +
        '<p id="ad-qd-loi" role="alert" class="hidden text-sm text-red-700 bg-red-50 rounded-lg p-3"></p>' +
        '<div class="flex justify-end gap-3"><button type="button" data-dong class="h-10 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold text-sm">Hủy</button>' +
        '<button type="submit" class="h-10 px-5 rounded-xl text-white font-semibold text-sm ' + (tuChoi ? 'bg-red-600 hover:bg-red-700' : 'bg-[#1F4E78] hover:bg-[#163A59]') + '">' + (tuChoi ? 'Từ chối' : 'Duyệt') + '</button></div></form>', 'max-w-lg');
      var xacNhan = false;
      document.getElementById('ad-qd').addEventListener('submit', function (e) {
        e.preventDefault();
        var ly = document.getElementById('ad-ly-do').value.trim();
        if (tuChoi && ly.length < 10) { var o = document.getElementById('ad-qd-loi'); o.textContent = 'Lý do cần từ 10 ký tự.'; o.classList.remove('hidden'); return; }
        xacNhan = true; xong({ reason: ly });
      });
      var quanSat = new MutationObserver(function () { // đóng hộp mà chưa xác nhận → hủy
        if (lop.classList.contains('hidden')) { quanSat.disconnect(); if (!xacNhan) xong(null); }
      });
      quanSat.observe(lop, { attributes: true, attributeFilter: ['class'] });
    });
  }

  window.Admin = { goi: goi, esc: esc, ngay: ngay, ngayGio: ngayGio, tien: tien, hop: hop, thongBao: thongBao, huyHieu: huyHieu, hoiQuyetDinh: hoiQuyetDinh };
})();
