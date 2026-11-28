// API danh bạ giảng viên cố vấn (SV-08). Danh tính người xem lấy ở máy chủ.
//   GET /api/advisors?q=&faculty=&field=&accepting=1&sort=relevance|hindex|slots|topics&page=&pageSize=
//       q ≤ 100 ký tự (không phân biệt dấu); pageSize 1–24 (mặc định 9); trang vượt quá → trang cuối
//       -> 200 { total, page, pageSize, totalPages, items, filters, summary, faculties, fields } | 400 INVALID_INPUT
//   GET /api/advisors/:lecturerId -> 200 hồ sơ (hướng nghiên cứu, công bố, lịch tiếp SV, đề tài đang mở) | 400 | 404
import { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { SORT_KEYS, getAdvisor, listAdvisors } from './danh-ba-giang-vien.service.js';

export const advisorsRouter = Router();

const MAX_INT = 2147483647;
const invalid = (message) => new AppError(400, 'INVALID_INPUT', message);

function optionalId(value, label) {
  if (value === undefined || value === '') return null;
  const id = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : 0;
  if (id <= 0 || id > MAX_INT) throw invalid(`${label} không hợp lệ.`);
  return id;
}

function intInRange(value, label, min, max, fallback) {
  if (value === undefined || value === '') return fallback;
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) throw invalid(`${label} phải là số nguyên từ ${min} đến ${max}.`);
  return n;
}

advisorsRouter.get('/', async (req, res) => {
  const q = req.query.q ?? '';
  if (typeof q !== 'string') throw invalid('Từ khóa tìm kiếm không hợp lệ.');
  const text = q.replace(/\s+/g, ' ').trim();
  if (text.length > 100) throw invalid('Từ khóa tìm kiếm tối đa 100 ký tự.');
  const sort = req.query.sort ?? 'relevance';
  if (!SORT_KEYS.includes(sort)) throw invalid(`sort phải là một trong: ${SORT_KEYS.join(', ')}.`);
  const accepting = req.query.accepting ?? '0';
  if (!['0', '1'].includes(accepting)) throw invalid('accepting phải là 0 hoặc 1.');
  res.set('Cache-Control', 'no-store');
  res.json(await listAdvisors(req.user.accountId, {
    q: text,
    facultyId: optionalId(req.query.faculty, 'Khoa'),
    fieldId: optionalId(req.query.field, 'Lĩnh vực'),
    acceptingOnly: accepting === '1',
    sort,
    page: intInRange(req.query.page, 'Trang', 1, 1000, 1),
    pageSize: intInRange(req.query.pageSize, 'Số giảng viên mỗi trang', 1, 24, 9),
  }));
});

advisorsRouter.get('/:lecturerId', async (req, res) => {
  const id = optionalId(req.params.lecturerId, 'Mã giảng viên');
  res.set('Cache-Control', 'no-store');
  res.json(await getAdvisor(req.user.accountId, id));
});
