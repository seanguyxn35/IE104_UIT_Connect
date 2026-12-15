// API tìm gộp ở trang chủ SV (SV-01). Danh tính người xem lấy ở máy chủ.
//   GET /api/student-search?q=&faculty=&field=&limit=
//       q bắt buộc, 2–100 ký tự (không phân biệt dấu); faculty, field: mã khoa / lĩnh vực (bỏ trống = tất cả);
//       limit 1–10 kết quả mỗi nhóm (mặc định 4)
//       -> 200 { q, total, groups: { resources, topics, lecturers, businesses } } (mỗi nhóm { total, items })
//          | 400 INVALID_INPUT
//   GET /api/student-search/options -> 200 { faculties, fields } cho hai ô lọc
import { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { searchAll, searchOptions } from './tim-kiem.service.js';

export const studentSearchRouter = Router();

const MAX_INT = 2147483647;
const invalid = (message) => new AppError(400, 'INVALID_INPUT', message);

function optionalId(value, label) {
  if (value === undefined || value === '') return null;
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : 0;
  if (id <= 0 || id > MAX_INT) throw invalid(`${label} không hợp lệ.`);
  return id;
}

studentSearchRouter.get('/options', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await searchOptions());
});

studentSearchRouter.get('/', async (req, res) => {
  const q = req.query.q ?? '';
  if (typeof q !== 'string') throw invalid('Từ khóa tìm kiếm không hợp lệ.');
  const text = q.replace(/\s+/g, ' ').trim();
  if (text.length < 2) throw invalid('Nhập ít nhất 2 ký tự để tìm kiếm.');
  if (text.length > 100) throw invalid('Từ khóa tìm kiếm tối đa 100 ký tự.');
  const rawLimit = req.query.limit ?? '4';
  const limit = typeof rawLimit === 'string' && /^\d+$/.test(rawLimit) ? Number(rawLimit) : NaN;
  if (!Number.isInteger(limit) || limit < 1 || limit > 10) throw invalid('limit phải là số nguyên từ 1 đến 10.');
  res.set('Cache-Control', 'no-store');
  res.json(await searchAll(req.user.accountId, {
    q: text,
    facultyId: optionalId(req.query.faculty, 'Khoa'),
    fieldId: optionalId(req.query.field, 'Lĩnh vực'),
    limit,
  }));
});
