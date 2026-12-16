// API "Học bổng & tài trợ" phía Doanh nghiệp (DN-10). Danh tính DN lấy từ phiên đăng nhập; chỉ thao tác trên chương trình của mình.
//   GET    /api/business-scholarships/options                 -> 200 { fields, faculties }
//   GET    /api/business-scholarships                         -> 200 { programs } (mọi trạng thái, kèm số đơn)
//   POST   /api/business-scholarships                         { type, title, description, amount, amountUnit, deadline, status?, slots?, fieldId?,
//                                                               benefits?, minGpa?, minTrainingScore?, minStudyYear?, maxStudyYear?, language?, other?, facultyIds? }
//          -> 201 chương trình | 400 INVALID_INPUT
//   PUT    /api/business-scholarships/:id                     (cùng thân như POST; status Closed = giữ nguyên chương trình đã đóng khi sửa) -> 200 | 404 | 409 HAS_APPLICATIONS / SLOTS_BELOW_AWARDED
//   POST   /api/business-scholarships/:id/close | reopen      -> 200 | 404 | 409 INVALID_STATE / DEADLINE_PASSED
//   DELETE /api/business-scholarships/:id                     -> 204 | 404 | 409 HAS_APPLICATIONS / INVALID_STATE (chỉ xóa bản nháp chưa có đơn)
//   GET    /api/business-scholarships/:id/applications        -> 200 { program, applications: [{ id, status, appliedAt, message, proposalTitle, shareScores, cv }] }
//   POST   /api/business-scholarships/applications/:applicationId/decision { status: Under_Review|Awarded|Rejected }
//          -> 200 | 400 | 404 APPLICATION_NOT_FOUND | 409 INVALID_STATE / SLOTS_FULL
import { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { soNguyenDuong, chuoiTuyChon } from '../../shared/validation.js';
import {
  getOptions, listPrograms, createProgram, updateProgram, setStatus, deleteProgram, listApplications, decideApplication, TRANG_THAI_XU_LY,
} from './hoc-bong.service.js';

export const businessScholarshipsRouter = Router();

const LOAI = ['Scholarship', 'Research_Fund'];
const DON_VI = ['Per_Slot', 'Per_Year', 'Max_Per_Project', 'Total'];

function soTuyChon(g, ten, min, max, nguyen = true) {
  if (g === undefined || g === null || g === '') return undefined;
  const n = Number(g);
  if (typeof g === 'boolean' || !Number.isFinite(n) || n < min || n > max || (nguyen && !Number.isInteger(n))) {
    throw new AppError(400, 'INVALID_INPUT', `${ten} phải là số${nguyen ? ' nguyên' : ''} từ ${min} đến ${max}.`);
  }
  return n;
}
function chuoiBatBuoc(g, ten, min, max) {
  const s = chuoiTuyChon(g, ten, max);
  if (s.length < min) throw new AppError(400, 'INVALID_INPUT', `${ten} cần từ ${min} đến ${max} ký tự.`);
  return s;
}
function danhSachSo(g, ten, toiDa) {
  if (g === undefined || g === null) return [];
  if (!Array.isArray(g) || g.length > toiDa || g.some((x) => !Number.isInteger(x) || x <= 0)) throw new AppError(400, 'INVALID_INPUT', `${ten} không hợp lệ.`);
  return [...new Set(g)];
}

// Đọc và kiểm tra thân yêu cầu tạo / sửa chương trình (nghiệp vụ nặng hơn nằm ở service)
export function docChuongTrinh(body) {
  const b = body ?? {};
  if (!LOAI.includes(b.type)) throw new AppError(400, 'INVALID_INPUT', 'Loại chương trình phải là Scholarship hoặc Research_Fund.');
  if (!DON_VI.includes(b.amountUnit)) throw new AppError(400, 'INVALID_INPUT', 'Đơn vị mức hỗ trợ không hợp lệ.');
  const status = b.status ?? 'Open';
  if (!['Draft', 'Open', 'Closed'].includes(status)) throw new AppError(400, 'INVALID_INPUT', 'Trạng thái chỉ là Draft, Open hoặc Closed.');
  if (typeof b.deadline !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(b.deadline) || Number.isNaN(Date.parse(b.deadline))
      || new Date(`${b.deadline}T00:00:00Z`).toISOString().slice(0, 10) !== b.deadline) {
    throw new AppError(400, 'INVALID_INPUT', 'Hạn nộp phải có dạng YYYY-MM-DD và là ngày có thật.');
  }
  if (b.deadline > '2100-01-01') throw new AppError(400, 'INVALID_INPUT', 'Hạn nộp quá xa.');
  const amount = soTuyChon(b.amount, 'Mức hỗ trợ', 1, 100_000_000_000, false);
  if (amount === undefined) throw new AppError(400, 'INVALID_INPUT', 'Nhập mức hỗ trợ (đồng).');
  const minStudyYear = soTuyChon(b.minStudyYear, 'Năm học tối thiểu', 1, 6);
  const maxStudyYear = soTuyChon(b.maxStudyYear, 'Năm học tối đa', 1, 6);
  if (minStudyYear && maxStudyYear && minStudyYear > maxStudyYear) throw new AppError(400, 'INVALID_INPUT', 'Năm học tối thiểu không được lớn hơn tối đa.');
  let benefits = b.benefits ?? [];
  if (!Array.isArray(benefits) || benefits.length > 6) throw new AppError(400, 'INVALID_INPUT', 'Tối đa 6 quyền lợi.');
  benefits = benefits.map((x) => {
    if (typeof x !== 'string') throw new AppError(400, 'INVALID_INPUT', 'Quyền lợi phải là chuỗi.');
    return x.replace(/;/g, ',').trim();
  }).filter(Boolean);
  if (benefits.some((x) => x.length > 60) || benefits.map((x) => `+ ${x}`).join('; ').length > 255) {
    throw new AppError(400, 'INVALID_INPUT', 'Mỗi quyền lợi tối đa 60 ký tự và tổng không quá 255 ký tự.');
  }
  return {
    type: b.type, title: chuoiBatBuoc(b.title, 'Tên chương trình', 10, 200), description: chuoiBatBuoc(b.description, 'Mô tả', 20, 3000),
    fieldId: soTuyChon(b.fieldId, 'Lĩnh vực', 1, 1_000_000), amount, amountUnit: b.amountUnit, slots: soTuyChon(b.slots, 'Số suất', 1, 1000),
    benefits, minGpa: soTuyChon(b.minGpa, 'GPA tối thiểu', 0, 10, false), minTrainingScore: soTuyChon(b.minTrainingScore, 'Điểm rèn luyện tối thiểu', 0, 100),
    minStudyYear, maxStudyYear, language: chuoiTuyChon(b.language, 'Ngoại ngữ', 100), other: chuoiTuyChon(b.other, 'Yêu cầu khác', 255),
    facultyIds: danhSachSo(b.facultyIds, 'Danh sách khoa', 20), deadline: b.deadline, status,
  };
}

const maSo = (v, ten) => soNguyenDuong(v, ten);

businessScholarshipsRouter.get('/options', async (req, res) => { res.json(await getOptions()); });
businessScholarshipsRouter.get('/', async (req, res) => { res.json({ programs: await listPrograms(req.user.accountId) }); });
businessScholarshipsRouter.post('/', async (req, res) => { res.status(201).json(await createProgram(req.user.accountId, docChuongTrinh(req.body))); });

businessScholarshipsRouter.post('/applications/:applicationId/decision', async (req, res) => {
  const status = req.body?.status;
  if (!TRANG_THAI_XU_LY.includes(status)) throw new AppError(400, 'INVALID_INPUT', 'Trạng thái phải là Under_Review, Awarded hoặc Rejected.');
  res.json(await decideApplication(req.user.accountId, maSo(req.params.applicationId, 'Mã đơn'), status));
});

businessScholarshipsRouter.put('/:id', async (req, res) => {
  res.json(await updateProgram(req.user.accountId, maSo(req.params.id, 'Mã chương trình'), docChuongTrinh(req.body)));
});
businessScholarshipsRouter.post('/:id/close', async (req, res) => { res.json(await setStatus(req.user.accountId, maSo(req.params.id, 'Mã chương trình'), 'Closed')); });
businessScholarshipsRouter.post('/:id/reopen', async (req, res) => { res.json(await setStatus(req.user.accountId, maSo(req.params.id, 'Mã chương trình'), 'Open')); });
businessScholarshipsRouter.delete('/:id', async (req, res) => { await deleteProgram(req.user.accountId, maSo(req.params.id, 'Mã chương trình')); res.status(204).end(); });
businessScholarshipsRouter.get('/:id/applications', async (req, res) => { res.json(await listApplications(req.user.accountId, maSo(req.params.id, 'Mã chương trình'))); });
