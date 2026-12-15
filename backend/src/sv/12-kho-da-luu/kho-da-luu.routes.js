// API /api/student-saved-resources (SV-12 Kho tài nguyên đã lưu). Danh tính lấy từ phiên.
//   GET /?q=&type=&field=&readLater=1&sort=&page=&pageSize=
//     q ≤ 100 ký tự; type, field: danh sách cách nhau bằng dấu phẩy (chọn nhiều = HOẶC); sort: newest (mặc định) | oldest | title | pages;
//     page ≥ 1; pageSize 1–24 (mặc định 9). Trang vượt quá thì trả trang cuối.
//     -> 200 { total, totalAll, readLaterCount, page, pageSize, totalPages, items, types, fields }
//   PUT /:id -> 200 { saved: true } (lưu lại lần nữa vẫn 200) | 404 RESOURCE_NOT_FOUND (không Published)
//   PATCH /:id { isReadLater: bool } -> 200 { isReadLater } | 404 NOT_SAVED
//   DELETE / { resourceIds: [1–200 mã] } -> 200 { removed } (mã không có trong kho của mình thì bỏ qua)
import { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { chuoiTuyChon } from '../../shared/validation.js';
import { RESOURCE_TYPES } from '../02-kho-tai-nguyen/kho-tai-nguyen.service.js';
import { listSaved, saveResource, setReadLater, SORT_KEYS, unsaveResources } from './kho-da-luu.service.js';

export const studentSavedResourcesRouter = Router();

const MAX_INT = 2147483647;
const MAX_REMOVE = 200;
const invalid = (message) => new AppError(400, 'INVALID_INPUT', message);

function docSo(value, label, max, macDinh) {
  if (value === undefined && macDinh !== undefined) return macDinh;
  const n = /^\d+$/.test(String(value)) ? Number(value) : 0;
  if (n < 1 || n > max) throw invalid(`${label} không hợp lệ.`);
  return n;
}
const docDanhSach = (value, label) =>
  [...new Set(chuoiTuyChon(value, label, 300).split(',').map((s) => s.trim()).filter(Boolean))];

// Hàm thuần (dễ test): query của Express -> bộ lọc đã kiểm tra, hoặc ném 400
export function docBoLoc(query) {
  const types = docDanhSach(query.type, 'Loại tài liệu');
  if (types.some((t) => !RESOURCE_TYPES.includes(t))) throw invalid('Loại tài liệu không hợp lệ.');
  const sort = chuoiTuyChon(query.sort, 'Cách sắp xếp', 20) || 'newest';
  if (!SORT_KEYS.includes(sort)) throw invalid('Cách sắp xếp không hợp lệ.');
  if (!['1', undefined].includes(query.readLater)) throw invalid('Bộ lọc "Đọc sau" không hợp lệ.');
  return {
    q: chuoiTuyChon(query.q, 'Từ khóa tìm kiếm', 100),
    types,
    fieldIds: docDanhSach(query.field, 'Lĩnh vực').map((s) => docSo(s, 'Lĩnh vực', MAX_INT)),
    readLater: query.readLater === '1',
    sort,
    page: docSo(query.page, 'Trang', 1000, 1),
    pageSize: docSo(query.pageSize, 'Số tài liệu mỗi trang', 24, 9),
  };
}

studentSavedResourcesRouter.get('/', async (req, res) => {
  const filters = docBoLoc(req.query);
  res.set('Cache-Control', 'no-store');
  res.json(await listSaved(req.user.accountId, filters));
});

studentSavedResourcesRouter.put('/:id', async (req, res) => {
  await saveResource(req.user.accountId, docSo(req.params.id, 'Mã tài liệu', MAX_INT));
  res.json({ saved: true });
});

studentSavedResourcesRouter.patch('/:id', async (req, res) => {
  const id = docSo(req.params.id, 'Mã tài liệu', MAX_INT);
  const isReadLater = req.body?.isReadLater;
  if (typeof isReadLater !== 'boolean') throw invalid('isReadLater phải là true hoặc false.');
  await setReadLater(req.user.accountId, id, isReadLater);
  res.json({ isReadLater });
});

studentSavedResourcesRouter.delete('/', async (req, res) => {
  const ids = req.body?.resourceIds;
  if (!Array.isArray(ids) || !ids.length || ids.length > MAX_REMOVE
    || ids.some((n) => !Number.isInteger(n) || n < 1 || n > MAX_INT)) {
    throw invalid(`Chọn từ 1 đến ${MAX_REMOVE} tài liệu để bỏ lưu.`);
  }
  res.json({ removed: await unsaveResources(req.user.accountId, ids) });
});
