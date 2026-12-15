// Dữ liệu mẫu và hàm hiển thị dùng chung cho "Học bổng & tài trợ" (trang công khai, SV-10, DN-10).
// Trường khớp bảng scholarship_program (database/schema.postgres.sql) để sau này thay bằng dữ liệu từ API mà không đổi giao diện.
//   loai   : 'Scholarship' (học bổng) | 'Research_Fund' (quỹ tài trợ đề tài)
//   nguon  : 'Business' | 'University' | 'International'   (provider_type)
//   donVi  : 'Per_Slot' | 'Per_Year' | 'Max_Per_Project'   (amount_unit)
//   conLai : số ngày còn lại tính từ hôm nay, để dữ liệu mẫu không bao giờ hết hạn
(function () {
  'use strict';

  var NGUON = {
    Business: { ten: 'Doanh nghiệp', lop: 'bg-brand-light text-primary-container border-primary-fixed' },
    University: { ten: 'Học bổng trường', lop: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
    International: { ten: 'Trao đổi quốc tế', lop: 'bg-violet-50 text-violet-800 border-violet-200' }
  };

  var DON_VI = { Per_Slot: '/ suất', Per_Year: '/ năm', Max_Per_Project: '/ đề tài' };

  var MAU = [
    { ma: 'UIT-INOV-2026', loai: 'Research_Fund', nguon: 'University', noiBat: true, conLai: 12,
      nhaTaiTro: { ten: 'Quỹ Phát triển UIT', nganh: 'Đại học CNTT - ĐHQG-HCM', icon: 'school' },
      tieuDe: 'Quỹ tài trợ Đổi mới sáng tạo 2026', moTa: 'Tài trợ đề tài nghiên cứu về AI và vi mạch bán dẫn do sinh viên, nhóm hoặc giảng viên đề xuất.',
      soTien: 500000000, donVi: 'Max_Per_Project', gpaToiThieu: null, nam: [], khoa: 'Mọi khoa' },
    { ma: 'VTECH-AI-2026', loai: 'Scholarship', nguon: 'Business', conLai: 9,
      nhaTaiTro: { ten: 'V-Tech Global', nganh: 'Tập đoàn Viễn thông & CNTT', icon: 'terminal' },
      tieuDe: 'Học bổng Tài năng Trí tuệ Nhân tạo V-Tech 2026', soTien: 35000000, donVi: 'Per_Slot', gpaToiThieu: 8.2, nam: [3, 4], khoa: 'KHMT & KTPM' },
    { ma: 'NEXUS-IC-2026', loai: 'Scholarship', nguon: 'Business', conLai: 24,
      nhaTaiTro: { ten: 'Nexus Semi', nganh: 'Bán dẫn & Vi điện tử', icon: 'memory' },
      tieuDe: 'Chương trình Ươm mầm Thiết kế Vi mạch Bán dẫn', soTien: 50000000, donVi: 'Per_Slot', gpaToiThieu: 8.0, nam: [3, 4], khoa: 'KTMT & Vi điện tử' },
    { ma: 'AURA-SG-2026', loai: 'Scholarship', nguon: 'International', conLai: 14,
      nhaTaiTro: { ten: 'Aura AI Lab', nganh: 'Singapore Research Lab', icon: 'public' },
      tieuDe: 'Học bổng Nghiên cứu sinh & Trao đổi Lab Singapore', soTien: 80000000, donVi: 'Per_Year', gpaToiThieu: 8.8, nam: [4], khoa: 'Sau ĐH / Năm 4', ngoaiNgu: 'IELTS ≥ 7.0' },
    { ma: 'CYBER-CLOUD-2026', loai: 'Scholarship', nguon: 'Business', conLai: 29,
      nhaTaiTro: { ten: 'CyberShield', nganh: 'Trung tâm An ninh Mạng', icon: 'verified_user' },
      tieuDe: 'Học bổng An ninh mạng & Điện toán đám mây', soTien: 25000000, donVi: 'Per_Slot', gpaToiThieu: 7.8, nam: [2, 3, 4], khoa: 'An toàn thông tin' },
    { ma: 'BIOHEALTH-2026', loai: 'Scholarship', nguon: 'Business', conLai: 34,
      nhaTaiTro: { ten: 'BioHealth Dyn', nganh: 'Công nghệ Y tế & Dược phẩm', icon: 'vital_signs' },
      tieuDe: 'Quỹ Hỗ trợ Sáng kiến Tin sinh học & Y tế số', soTien: 30000000, donVi: 'Per_Slot', gpaToiThieu: 8.0, nam: [3, 4], khoa: 'KHMT & HTTT' },
    { ma: 'UIT-NCKH-2026', loai: 'Scholarship', nguon: 'University', conLai: 49,
      nhaTaiTro: { ten: 'Quỹ Phát triển UIT', nganh: 'Đại học CNTT - ĐHQG-HCM', icon: 'school' },
      tieuDe: 'Học bổng Khuyến khích Nghiên cứu Khoa học UIT', soTien: 20000000, donVi: 'Per_Year', gpaToiThieu: 8.0, drlToiThieu: 90, nam: [], khoa: 'Mọi khoa' }
  ];

  function homNay() { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }); }

  // Hạn nộp YYYY-MM-DD của dữ liệu mẫu
  function hanNop(ct) {
    var d = new Date(homNay() + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + ct.conLai);
    return d.toISOString().slice(0, 10);
  }

  function dinhDangNgay(iso) { return iso.split('-').reverse().join('/'); }

  // "35.000.000 đ / suất", "Tối đa 500.000.000 đ / đề tài"
  function chuTien(ct) {
    var so = ct.soTien.toLocaleString('vi-VN') + ' đ ' + DON_VI[ct.donVi];
    return ct.donVi === 'Max_Per_Project' ? 'Tối đa ' + so : so;
  }

  function chuNam(nam) {
    if (!nam || !nam.length) return '';
    return nam.length === 1 ? 'Năm ' + nam[0] : 'Năm ' + nam[0] + '-' + nam[nam.length - 1];
  }

  // Các điều kiện ngắn gọn: GPA, ĐRL, năm học, khoa, ngoại ngữ
  function dieuKien(ct) {
    var ds = [];
    if (ct.gpaToiThieu != null) ds.push('GPA ≥ ' + ct.gpaToiThieu.toLocaleString('vi-VN', { minimumFractionDigits: 1 }));
    if (ct.drlToiThieu) ds.push('ĐRL ≥ ' + ct.drlToiThieu);
    if (ct.nam && ct.nam.length) ds.push(chuNam(ct.nam));
    if (ct.khoa) ds.push(ct.khoa);
    if (ct.ngoaiNgu) ds.push(ct.ngoaiNgu);
    return ds;
  }

  // Phân nhóm để lọc: 'Business' | 'University' | 'International' | 'Research_Fund'
  function nhom(ct) { return ct.loai === 'Research_Fund' ? 'Research_Fund' : ct.nguon; }

  window.HocBong = {
    NGUON: NGUON,
    MAU: MAU,
    homNay: homNay,
    hanNop: hanNop,
    dinhDangNgay: dinhDangNgay,
    chuTien: chuTien,
    dieuKien: dieuKien,
    nhom: nhom
  };
})();
