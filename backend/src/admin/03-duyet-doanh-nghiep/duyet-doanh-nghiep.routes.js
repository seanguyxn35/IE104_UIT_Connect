// Admin duyệt hồ sơ doanh nghiệp (ADM-03). Chỉ vai trò Admin (gắn ở server.js).
//   GET  /api/admin/businesses?status=&q=         -> 200 { businesses, total, truncated } (status: Pending | Verified | Rejected)
//   GET  /api/admin/businesses/:id                -> 200 hồ sơ + lịch sử duyệt | 404 BUSINESS_NOT_FOUND
//   GET  /api/admin/businesses/:id/license        -> 302 liên kết ký tạm tới giấy phép | 404 LICENSE_NOT_FOUND
//   POST /api/admin/businesses/:id/decision       { decision: Approved|Rejected, reason? (Rejected bắt buộc 10–500 ký tự) }
//        -> 200 { id, status } | 400 | 404 | 409 INVALID_STATE / NO_LICENSE (chưa có giấy phép thì không duyệt được)
import { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { soNguyenDuong, chuoiTuyChon } from '../../shared/validation.js';
import { docQuyetDinh } from '../02-duyet-bai-toan/duyet-bai-toan.routes.js';
import { listBusinesses, getBusiness, getLicenseUrl, decideBusiness, TRANG_THAI_LOC } from './duyet-doanh-nghiep.service.js';

export const adminBusinessesRouter = Router();

adminBusinessesRouter.get('/', async (req, res) => {
  const status = req.query.status ? String(req.query.status) : '';
  if (status && !TRANG_THAI_LOC.includes(status)) throw new AppError(400, 'INVALID_INPUT', 'Trạng thái lọc không hợp lệ.');
  res.json(await listBusinesses({ status, q: chuoiTuyChon(req.query.q, 'Từ khóa', 100) }));
});
adminBusinessesRouter.get('/:id', async (req, res) => { res.json(await getBusiness(soNguyenDuong(req.params.id, 'Mã doanh nghiệp'))); });
adminBusinessesRouter.get('/:id/license', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.redirect(302, await getLicenseUrl(soNguyenDuong(req.params.id, 'Mã doanh nghiệp')));
});
adminBusinessesRouter.post('/:id/decision', async (req, res) => {
  const id = soNguyenDuong(req.params.id, 'Mã doanh nghiệp');
  const { decision, reason } = docQuyetDinh(req.body);
  res.json(await decideBusiness(req.user.accountId, id, decision, reason));
});
