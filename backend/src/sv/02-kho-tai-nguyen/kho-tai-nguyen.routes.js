// API: GET /api/student-resources?q=&type=&faculty=&field=&keywords=&trlMin=&trlMax=&sort=&page=&pageSize=  (SV-02 Kho tài nguyên)
//   q: ≤ 100 ký tự. type: danh sách loại cách nhau bằng dấu phẩy (Paper,Project,Product,Thesis,Textbook,Slide).
//   faculty, field: danh sách mã cách nhau bằng dấu phẩy (tối đa 20; chọn nhiều = HOẶC).
//   keywords: danh sách từ khóa công nghệ cách nhau bằng dấu phẩy (tối đa 10, mỗi từ ≤ 50 ký tự; chọn nhiều = VÀ).
//   trlMin, trlMax: 1–9, trlMin ≤ trlMax. sort: newest (mặc định) | trl | score | interest. page ≥ 1; pageSize 1–24 (mặc định 9).
//   -> 200 { total, totalAll, page, pageSize, totalPages, items, filters, types, faculties, fields, keywords } | 400 INVALID_INPUT
//   GET /api/student-resources/:id (SV-03) -> 200 { ...tài nguyên, doi, pageCount, hasFile, saved } | 400 | 404 RESOURCE_NOT_FOUND
//   GET /api/student-resources/:id/file (SV-03) -> 200 { url } đường dẫn ký 60 giây tới PDF gốc | 400 | 404 RESOURCE_NOT_FOUND / FILE_NOT_FOUND
//   Chỉ trả tài nguyên Published. Trang vượt quá số trang thì trả trang cuối.
import { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { getResource, getResourceFileUrl, listResources, RESOURCE_TYPES, SORT_KEYS } from './kho-tai-nguyen.service.js';

export const studentResourcesRouter = Router();

const MAX_INT = 2147483647;
const invalid = (message) => new AppError(400, 'INVALID_INPUT', message);
const asString = (value, label) => {
  if (value === undefined) return '';
  if (typeof value !== 'string') throw invalid(`${label} không hợp lệ.`);
  return value;
};
const list = (value, label) => asString(value, label).split(',').map((s) => s.trim()).filter(Boolean);

function idList(value, label) {
  const ids = list(value, label).map((s) => (/^\d+$/.test(s) ? Number(s) : 0));
  if (ids.length > 20 || ids.some((n) => n <= 0 || n > MAX_INT)) throw invalid(`${label} không hợp lệ.`);
  return [...new Set(ids)];
}

function intInRange(value, label, min, max, fallback) {
  const s = asString(value, label);
  if (s === '') return fallback;
  const n = /^\d+$/.test(s) ? Number(s) : NaN;
  if (!Number.isInteger(n) || n < min || n > max) throw invalid(`${label} phải là số nguyên từ ${min} đến ${max}.`);
  return n;
}

// Hàm thuần (dễ test): query của Express -> bộ lọc đã kiểm tra, hoặc ném 400
export function docBoLoc(query) {
  const q = asString(query.q, 'Từ khóa tìm kiếm').replace(/\s+/g, ' ').trim();
  if (q.length > 100) throw invalid('Từ khóa tìm kiếm tối đa 100 ký tự.');
  const types = [...new Set(list(query.type, 'Loại tài nguyên'))];
  if (types.some((t) => !RESOURCE_TYPES.includes(t))) throw invalid('Loại tài nguyên không hợp lệ.');
  const keywords = [...new Set(list(query.keywords, 'Từ khóa công nghệ'))];
  if (keywords.length > 10 || keywords.some((k) => k.length > 50)) throw invalid('Tối đa 10 từ khóa công nghệ, mỗi từ ≤ 50 ký tự.');
  const trlMin = intInRange(query.trlMin, 'TRL tối thiểu', 1, 9, null);
  const trlMax = intInRange(query.trlMax, 'TRL tối đa', 1, 9, null);
  if (trlMin !== null && trlMax !== null && trlMin > trlMax) throw invalid('TRL tối thiểu không được lớn hơn TRL tối đa.');
  const sort = asString(query.sort, 'Cách sắp xếp') || 'newest';
  if (!SORT_KEYS.includes(sort)) throw invalid('Cách sắp xếp không hợp lệ.');
  return {
    q,
    types,
    facultyIds: idList(query.faculty, 'Khoa'),
    fieldIds: idList(query.field, 'Lĩnh vực'),
    keywords,
    trlMin,
    trlMax,
    sort,
    page: intInRange(query.page, 'Trang', 1, 1000, 1),
    pageSize: intInRange(query.pageSize, 'Số tài nguyên mỗi trang', 1, 24, 9),
  };
}

studentResourcesRouter.get('/', async (req, res) => {
  const filters = docBoLoc(req.query);
  res.set('Cache-Control', 'no-store');
  res.json(await listResources(filters));
});

function docId(req) {
  const id = /^\d+$/.test(req.params.id) ? Number(req.params.id) : 0;
  if (id <= 0 || id > MAX_INT) throw invalid('Mã tài nguyên không hợp lệ.');
  return id;
}

studentResourcesRouter.get('/:id', async (req, res) => {
  const id = docId(req);
  res.set('Cache-Control', 'no-store');
  res.json(await getResource(req.user.accountId, id));
});

studentResourcesRouter.get('/:id/file', async (req, res) => {
  const id = docId(req);
  res.set('Cache-Control', 'no-store');
  res.json({ url: await getResourceFileUrl(id) });
});
