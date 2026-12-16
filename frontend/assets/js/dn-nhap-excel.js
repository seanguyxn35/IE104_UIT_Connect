// DN-04: đăng nhiều bài toán từ Excel (tải biểu mẫu lên → xem trước → xác nhận).
//   POST /api/business-problems/import/preview  (thân là tệp .xlsx, header X-Nda-Confirmed: true)
//   POST /api/business-problems/import/confirm  { batchKey, items, confirmed: true }
// Cần dn-bai-toan-data.js và dn-api.js nạp trước. Không có máy chủ thì chỉ tải được biểu mẫu về.
(function () {
  'use strict';
  var D = window.DnBaiToan;
  var A = window.DnApi;
  var $ = function (id) { return document.getElementById(id); };
  var hop = $('hop-nhap-excel');
  if (!D || !A || !hop) return;
  var esc = D.escapeHtml;

  var xemTruoc = null;   // kết quả xem trước đang hiển thị
  var maLo = null;       // batchKey: giữ nguyên khi bấm xác nhận lại để không đăng trùng
  var dangGui = false;
  var daDang = false;

  $('nut-nhap-excel').addEventListener('click', function () { hop.showModal(); });
  $('excel-dong').addEventListener('click', function () { hop.close(); });
  // Đăng xong thì tải lại để danh sách có các bài mới
  hop.addEventListener('close', function () { if (daDang) window.location.reload(); });

  function bao(chu, loai) {
    var o = $('excel-thong-bao');
    o.textContent = chu || '';
    o.className = (chu ? '' : 'hidden ') + 'font-body-sm text-body-sm ' + (loai === 'loi' ? 'text-status-error' : 'text-on-surface');
  }
  function khoa(cho) {
    dangGui = cho;
    ['excel-tai-len', 'excel-xac-nhan'].forEach(function (id) { $(id).disabled = cho; });
  }
  function loiApi(err) {
    if (err.status === 401) return 'Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.';
    if (err.status === 404 && err.code === 'NOT_FOUND') return 'Máy chủ chưa có chức năng này, hãy khởi động lại máy chủ.';
    return err.message;
  }

  $('excel-tai-len').addEventListener('click', function () {
    if (dangGui) return;
    if (!A.coMayChu()) { bao('Cần máy chủ: mở trang qua http://localhost:3000.', 'loi'); return; }
    if (!$('excel-nda').checked) { bao('Hãy tích ô xác nhận NDA.', 'loi'); return; }
    $('excel-tep').click();
  });

  $('excel-tep').addEventListener('change', function () {
    var tep = this.files[0];
    this.value = '';
    if (!tep) return;
    if (!/\.xlsx$/i.test(tep.name)) { bao('Chỉ nhận tệp .xlsx.', 'loi'); return; }
    if (tep.size > 5 * 1024 * 1024) { bao('Tệp tối đa 5 MB.', 'loi'); return; }
    khoa(true);
    xemTruoc = null;
    veBang();
    bao('Đang đọc "' + tep.name + '"...');
    TaiTepLon.fetch('/api/business-problems/import/preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'X-Nda-Confirmed': 'true' },
      body: tep
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok) { var e = new Error(data.message || 'Máy chủ trả lỗi ' + res.status); e.status = res.status; e.code = data.code; throw e; }
        return data;
      });
    }, function () { throw new Error('Không kết nối được máy chủ.'); }).then(function (kq) {
      khoa(false);
      xemTruoc = kq;
      maLo = window.crypto.randomUUID();
      bao('Đã đọc ' + kq.total + ' bài: ' + kq.valid + ' hợp lệ, ' + kq.invalid + ' cần sửa trong file.' +
        (kq.aiError ? ' AI chưa xử lý được ô viết lạ: ' + kq.aiError : ''), kq.invalid ? 'loi' : '');
      veBang();
    }, function (err) {
      khoa(false);
      bao(loiApi(err), 'loi');
    });
  });

  function dangChon() {
    return Array.prototype.map.call(document.querySelectorAll('#excel-bang input:checked'), function (c) {
      return xemTruoc.rows[Number(c.value)];
    });
  }
  function capNhatNut() {
    var n = xemTruoc ? dangChon().length : 0;
    $('excel-xac-nhan').classList.toggle('hidden', !n);
    $('excel-xac-nhan').textContent = 'Xác nhận đăng ' + n + ' bài';
  }
  function veBang() {
    var o = $('excel-bang');
    o.innerHTML = !xemTruoc ? '' : xemTruoc.rows.map(function (r, i) {
      var phu = [r.fieldName, r.budget, r.deadline && 'Hạn ' + D.dinhDangNgay(r.deadline), r.milestones + ' mốc']
        .filter(Boolean).map(esc).join(' | ');
      var dong = r.errors.map(function (e) { return '<li class="text-status-error">' + esc(e) + '</li>'; })
        .concat(r.warnings.map(function (w) { return '<li class="text-on-surface-variant">' + esc(w) + '</li>'; })).join('');
      return '<li class="flex items-start gap-3 p-3 rounded-lg ' + (r.valid ? 'bg-surface-container-low' : 'bg-error-container/40') + '">' +
        '<input class="mt-1 w-4 h-4 rounded text-primary" type="checkbox" value="' + i + '" aria-label="Chọn bài ' + (i + 1) + '"' +
        (r.valid ? ' checked' : ' disabled') + '/>' +
        '<div class="min-w-0"><p class="font-title-md text-title-md text-on-surface">' + esc((r.stt || '?') + '. ' + (r.title || '(chưa có tiêu đề)')) + '</p>' +
        '<p class="font-body-sm text-body-sm text-text-muted">' + phu + '</p>' +
        (dong ? '<ul class="font-body-sm text-body-sm">' + dong + '</ul>' : '') + '</div></li>';
    }).join('');
    capNhatNut();
  }
  $('excel-bang').addEventListener('change', capNhatNut);

  $('excel-xac-nhan').addEventListener('click', function () {
    if (dangGui) return;
    var chon = dangChon();
    if (!chon.length) return;
    khoa(true);
    A.goi('/api/business-problems/import/confirm', {
      method: 'POST',
      body: JSON.stringify({ batchKey: maLo, items: chon.map(function (r) { return r.data; }), confirmed: true })
    }).then(function (kq) {
      khoa(false);
      daDang = true;
      kq.created.forEach(function (c, i) { luuBanCucBo(c.code, chon[i]); });
      xemTruoc = null;
      veBang();
      $('excel-tai-len').classList.add('hidden');
      bao('Đã đăng ' + kq.created.length + ' bài, đang chờ Admin duyệt: ' + kq.created.map(function (c) { return c.code; }).join(', ') + '.');
    }, function (err) {
      khoa(false);
      bao(loiApi(err), 'loi');
    });
  });

  // DN-04 / DN-15 chưa đọc bài toán từ máy chủ nên giữ một bản trên trình duyệt để hiện trong danh sách
  function dao(bang) { var o = {}; Object.keys(bang).forEach(function (k) { o[bang[k]] = k; }); return o; }
  var LOAI = dao({ 'ung-tuyen': 'Open_Call', 'hop-tac-lab': 'Lab_Collaboration', 'tai-tro': 'Sponsored' });
  var DOI_TUONG = dao({ 'nhom-sv': 'Team', 'lab': 'Lab', 'ca-nhan': 'Student' });
  var HINH_THUC = dao({ 'tai-dn': 'Onsite', 'tai-uit': 'At_UIT', 'tu-xa': 'Remote', 'ket-hop': 'Hybrid' });

  function luuBanCucBo(ma, r) {
    var d = r.data;
    var lv = D.LINH_VUC.filter(function (x) { return x.tenCsdl === r.fieldName; })[0];
    D.luu({
      ma: ma, tieuDe: d.title, loai: LOAI[d.problemType], linhVuc: lv ? lv.id : '', trangThai: 'cho-duyet',
      moTa: d.requirement, tepDinhKem: [], kyNang: d.skills,
      doiTuong: d.acceptedPartners.map(function (x) { return DOI_TUONG[x]; }),
      quyMoNhom: { min: d.teamSizeMin, max: d.teamSizeMax }, trl: d.trlLevel || 0, sanPham: d.deliverables,
      tieuChi: d.selectionCriteria || '', yeuCauNda: !!d.ndaRequired,
      nganSach: d.budgetNegotiable ? null : { min: d.budgetMin, max: d.budgetMax }, thoaThuanNganSach: !!d.budgetNegotiable,
      hanNop: d.deadline, ngayBatDau: d.startDate || '', thoiGian: d.durationWeeks, hinhThuc: HINH_THUC[d.workMode],
      diaDiem: d.location || '', moc: d.milestones.map(function (m) { return { ten: m.name, tuan: m.week, phanTram: m.percent }; }),
      ngayTao: D.homNay(), ngayNop: D.homNay()
    });
  }
})();
