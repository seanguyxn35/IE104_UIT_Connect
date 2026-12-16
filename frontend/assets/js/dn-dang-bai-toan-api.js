// DN-05: gửi duyệt bài toán lên máy chủ. Đổi dữ liệu form (cùng dạng dn-bai-toan-data.js) sang API.
//   GET  /api/business-problems/options  -> lĩnh vực trong CSDL
//   POST /api/business-problems          -> 201 { problemId, code, status }
// Cần dn-bai-toan-data.js và dn-api.js nạp trước.
(function () {
  'use strict';
  var D = window.DnBaiToan;
  var A = window.DnApi;

  var LOAI = { 'ung-tuyen': 'Open_Call', 'hop-tac-lab': 'Lab_Collaboration', 'tai-tro': 'Sponsored' };
  var DOI_TUONG = { 'nhom-sv': 'Team', 'lab': 'Lab', 'ca-nhan': 'Student' };
  var HINH_THUC = { 'tai-dn': 'Onsite', 'tai-uit': 'At_UIT', 'tu-xa': 'Remote', 'ket-hop': 'Hybrid' };

  function duLieuGui(bt, fieldId) {
    var thoaThuan = !!bt.thoaThuanNganSach;
    return {
      title: bt.tieuDe,
      problemType: LOAI[bt.loai],
      fieldId: fieldId,
      requirement: bt.moTa,
      skills: bt.kyNang,
      acceptedPartners: bt.doiTuong.map(function (d) { return DOI_TUONG[d]; }),
      teamSizeMin: bt.quyMoNhom.min,
      teamSizeMax: bt.quyMoNhom.max,
      trlLevel: bt.trl || null,
      deliverables: bt.sanPham,
      selectionCriteria: bt.tieuChi,
      ndaRequired: !!bt.yeuCauNda,
      budgetNegotiable: thoaThuan,
      budgetMin: thoaThuan ? undefined : bt.nganSach.min,
      budgetMax: thoaThuan ? undefined : bt.nganSach.max,
      deadline: bt.hanNop,
      startDate: bt.ngayBatDau || null,
      durationWeeks: bt.thoiGian,
      workMode: HINH_THUC[bt.hinhThuc],
      location: bt.diaDiem,
      milestones: bt.moc.map(function (m) { return { name: String(m.ten).trim(), week: m.tuan, percent: m.phanTram }; }),
      confirmed: true
    };
  }

  // Mã lĩnh vực trong CSDL của lĩnh vực đang chọn trên form
  function layFieldId(bt) {
    return A.goi('/api/business-problems/options').then(function (kq) {
      var linhVuc = D.LINH_VUC.filter(function (x) { return x.id === bt.linhVuc; })[0];
      var trongCsdl = linhVuc && kq.fields.filter(function (f) { return f.name === linhVuc.tenCsdl; })[0];
      if (!trongCsdl) {
        var e = new Error('Lĩnh vực này chưa có trong hệ thống, hãy chọn lĩnh vực khác.');
        e.status = 400;
        e.code = 'FIELD_NOT_FOUND';
        throw e;
      }
      return trongCsdl.fieldId;
    });
  }

  // Promise → { problemId, code, status }
  function gui(bt) {
    return layFieldId(bt).then(function (fieldId) {
      return A.goi('/api/business-problems', { method: 'POST', body: JSON.stringify(duLieuGui(bt, fieldId)) });
    });
  }

  // Sửa bài đã nằm trong CSDL (bài đang mở / bị từ chối) rồi gửi duyệt lại. Promise → { code, status }
  function sua(bt) {
    return layFieldId(bt).then(function (fieldId) {
      return A.goi('/api/business-problems/' + encodeURIComponent(bt.ma), { method: 'PUT', body: JSON.stringify(duLieuGui(bt, fieldId)) });
    });
  }

  // Trợ lý AI. Promise → { description, skills: [{ skillId, name }] }
  function goiYMoTa(bt, tuKhoa) {
    return layFieldId(bt).then(function (fieldId) {
      return A.goi('/api/business-problems/ai-description', {
        method: 'POST', body: JSON.stringify({ title: bt.tieuDe, fieldId: fieldId, keywords: tuKhoa, ndaConfirmed: true })
      });
    });
  }

  // Máy chủ đang mở trang không phải backend dự án (Live Server, GitHub Pages...): lưu tạm như khi mở từ tệp.
  // Lỗi mạng (status 0) và lỗi của backend KHÔNG tính, để không báo nhầm là đã xong.
  function chuaCoApi(err) {
    return err.status > 0 && (!err.code || (err.status === 404 && err.code === 'NOT_FOUND'));
  }

  window.DnDangBai = { coMayChu: A.coMayChu, gui: gui, sua: sua, goiYMoTa: goiYMoTa, chuaCoApi: chuaCoApi, duLieuGui: duLieuGui };
})();
