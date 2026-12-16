// Kiểm tra dữ liệu một bài toán R&D, cùng quy tắc với form DN-05 (frontend/assets/js/dn-dang-bai-toan.js).
// Hàm thuần (không đọc CSDL) để đăng lẻ và nhập hàng loạt sau này dùng chung. Sai thì ném AppError 400 INVALID_INPUT.
// Độ dài đếm theo ký tự (code point) giống Postgres length, không theo đơn vị UTF-16.
// fieldId có thật hay không do hàm CSDL tao_bai_toan_rd kiểm tra.
import { AppError } from '../../shared/errors.js';

export const PROBLEM_TYPES = ['Open_Call', 'Lab_Collaboration', 'Sponsored'];
export const PARTNER_TYPES = ['Student', 'Team', 'Lab'];
export const WORK_MODES = ['Onsite', 'At_UIT', 'Remote', 'Hybrid'];
// Khớp danh sách SAN_PHAM trong frontend/assets/js/dn-bai-toan-data.js
export const DELIVERABLES = ['Mã nguồn', 'Mô hình đã huấn luyện', 'Báo cáo kỹ thuật', 'Bộ dữ liệu', 'Bản demo / prototype', 'Bài báo khoa học'];

const TRIEU = 1_000_000; // form nhập triệu VNĐ, CSDL lưu VNĐ
const MAX_INT = 2147483647;
const MAX_HTML = 20000; // chặn mô tả toàn thẻ, ít chữ

const sai = (message) => new AppError(400, 'INVALID_INPUT', message);
const doDai = (s) => [...s].length;
const soNguyenTrong = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const gonKhoangTrang = (s) => s.replace(/\s+/g, ' ').trim();

// Hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD
export function homNayVN(now = new Date()) {
  return now.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
}

// Chữ người đọc thấy được trong mô tả HTML (để đếm độ dài)
export function chuThuan(html) {
  const ENTITY = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" };
  return String(html ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>|<\/(p|li|div|pre|blockquote|h[1-6])>/gi, '\n')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .replace(/&(nbsp|amp|lt|gt|quot|#39);/g, (_, ten) => ENTITY[ten])
    .trim();
}

function chuoi(value, ten, { min = 0, max }) {
  if (value !== undefined && value !== null && typeof value !== 'string') throw sai(`${ten} phải là chuỗi.`);
  const s = (value ?? '').trim();
  if (s.includes('\u0000')) throw sai(`${ten} có ký tự không hợp lệ.`);
  if (doDai(s) < min) throw sai(min === 1 ? `Thiếu ${ten.toLowerCase()}.` : `${ten} cần ít nhất ${min} ký tự.`);
  if (doDai(s) > max) throw sai(`${ten} tối đa ${max} ký tự.`);
  return s;
}

function motTrong(value, ten, danhSach) {
  if (!danhSach.includes(value)) throw sai(`${ten} phải là một trong: ${danhSach.join(', ')}.`);
  return value;
}

function tapCon(value, ten, danhSach) {
  if (!Array.isArray(value) || !value.length) throw sai(`Chọn ít nhất một ${ten}.`);
  if (!value.every((v) => danhSach.includes(v))) throw sai(`${ten}: chỉ nhận ${danhSach.join(', ')}.`);
  return [...new Set(value)];
}

function nguyen(value, ten, min, max) {
  if (!soNguyenTrong(value, min, max)) throw sai(`${ten} là số nguyên từ ${min} đến ${max}.`);
  return value;
}

function ngay(value, ten) {
  const khop = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
  // Dựng lại để chặn ngày không tồn tại (30/02...)
  const d = khop ? new Date(`${value}T00:00:00Z`) : null;
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) throw sai(`${ten} phải là ngày dạng YYYY-MM-DD.`);
  return value;
}

function docKyNang(value) {
  if (!Array.isArray(value) || !value.every((v) => typeof v === 'string')) throw sai('Danh sách kỹ năng không hợp lệ.');
  if (!value.length) throw sai('Thêm ít nhất một kỹ năng / công nghệ.');
  if (value.length > 10) throw sai('Tối đa 10 kỹ năng.');
  const ds = value.map((v) => chuoi(gonKhoangTrang(v), 'Tên kỹ năng', { min: 1, max: 100 }));
  if (new Set(ds.map((s) => s.toLowerCase())).size !== ds.length) throw sai('Kỹ năng bị nhập trùng.');
  return ds;
}

function docMoc(value, soTuan) {
  if (!Array.isArray(value) || !value.length) throw sai('Thêm ít nhất một mốc nghiệm thu.');
  if (value.length > 8) throw sai('Tối đa 8 mốc.');
  const ds = value.map((m, i) => ({
    name: chuoi(m?.name, `Tên mốc ${i + 1}`, { min: 1, max: 120 }),
    week: nguyen(m?.week, `Mốc ${i + 1}: tuần`, 1, soTuan),
    percent: nguyen(m?.percent, `Mốc ${i + 1}: % giải ngân`, 0, 100),
  }));
  const tong = ds.reduce((t, m) => t + m.percent, 0);
  if (tong !== 100) throw sai(`Tổng % giải ngân phải bằng 100% (hiện là ${tong}%).`);
  return ds;
}

// Trả dữ liệu đã chuẩn hóa, tiền đã đổi sang VNĐ. Trường lạ (businessId, status...) bị bỏ qua.
export function docBaiToan(body, { today = homNayVN() } = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw sai('Thiếu dữ liệu bài toán.');

  const title = chuoi(typeof body.title === 'string' ? gonKhoangTrang(body.title) : body.title, 'Tiêu đề', { min: 10, max: 150 });
  const problemType = motTrong(body.problemType, 'Loại hình bài toán', PROBLEM_TYPES);
  if (!soNguyenTrong(body.fieldId, 1, MAX_INT)) throw sai('Chọn lĩnh vực chủ đạo.');

  const requirement = chuoi(body.requirement, 'Mô tả', { min: 1, max: MAX_HTML });
  const soChu = doDai(chuThuan(requirement));
  if (soChu < 50) throw sai(`Mô tả cần ít nhất 50 ký tự (hiện có ${soChu}).`);
  if (soChu > 3000) throw sai(`Mô tả vượt quá 3000 ký tự (hiện có ${soChu}).`);

  const summary = chuoi(body.summary, 'Tóm tắt', { max: 500 }) || null;
  const skills = docKyNang(body.skills);
  const acceptedPartners = tapCon(body.acceptedPartners, 'đối tượng nhận', PARTNER_TYPES);
  const teamSizeMin = nguyen(body.teamSizeMin, 'Số thành viên tối thiểu', 1, 20);
  const teamSizeMax = nguyen(body.teamSizeMax, 'Số thành viên tối đa', 1, 20);
  if (teamSizeMin > teamSizeMax) throw sai('Số thành viên tối thiểu không được lớn hơn tối đa.');
  const trlLevel = body.trlLevel === undefined || body.trlLevel === null ? null : nguyen(body.trlLevel, 'TRL', 1, 9);
  const deliverables = tapCon(body.deliverables, 'sản phẩm bàn giao', DELIVERABLES);
  const selectionCriteria = chuoi(body.selectionCriteria, 'Tiêu chí đánh giá', { max: 1000 }) || null;
  if (body.ndaRequired !== undefined && typeof body.ndaRequired !== 'boolean') throw sai('ndaRequired phải là true hoặc false.');

  // "Thỏa thuận sau": không lưu số tiền
  let fundingMin = null;
  let funding = null;
  if (body.budgetNegotiable !== true) {
    const min = nguyen(body.budgetMin, 'Ngân sách "Từ" (triệu VNĐ)', 1, 100000);
    const max = nguyen(body.budgetMax, 'Ngân sách "Đến" (triệu VNĐ)', 1, 100000);
    if (min > max) throw sai('Mức "Từ" không được lớn hơn mức "Đến".');
    fundingMin = min * TRIEU;
    funding = max * TRIEU;
  }

  const deadline = ngay(body.deadline, 'Hạn nhận proposal');
  if (deadline <= today) throw sai('Hạn nhận proposal phải sau hôm nay.');
  const startDate = body.startDate ? ngay(body.startDate, 'Ngày bắt đầu') : null;
  if (startDate && startDate < deadline) throw sai('Ngày bắt đầu không được trước hạn nhận proposal.');
  const durationWeeks = nguyen(body.durationWeeks, 'Thời gian thực hiện (tuần)', 1, 104);
  const workMode = motTrong(body.workMode, 'Hình thức làm việc', WORK_MODES);
  const location = chuoi(body.location, 'Địa điểm', { max: 150 }) || null;
  const milestones = docMoc(body.milestones, durationWeeks);

  // [CẦN ĐIỀN] là chỗ trống doanh nghiệp phải tự điền (bản nháp do AI gợi ý)
  const cacChu = [title, chuThuan(requirement), summary ?? '', selectionCriteria ?? '', ...milestones.map((m) => m.name)];
  if (cacChu.some((s) => s.normalize('NFC').toUpperCase().includes('[CẦN ĐIỀN]'))) {
    throw sai('Còn chỗ ghi [CẦN ĐIỀN], hãy điền đầy đủ trước khi gửi duyệt.');
  }

  return {
    title, summary, problemType, fieldId: body.fieldId, requirement, skills, acceptedPartners, teamSizeMin, teamSizeMax,
    trlLevel, deliverables, selectionCriteria, ndaRequired: body.ndaRequired === true, fundingMin, funding,
    deadline, startDate, durationWeeks, workMode, location, milestones,
  };
}
