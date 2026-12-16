// Admin duyệt học bổng & tài trợ (ADM-05). Chỉ vai trò Admin (gắn ở server.js).
//   GET  /api/admin/scholarships?status=&q=      -> 200 { programs, total, truncated } (status: Pending_Approval | Open | Rejected | Closed; bản nháp không hiện)
//   GET  /api/admin/scholarships/:id             -> 200 chi tiết + lịch sử duyệt | 404 PROGRAM_NOT_FOUND
//   POST /api/admin/scholarships/:id/decision    { decision: Approved|Rejected, reason? (Rejected bắt buộc 10–500 ký tự) }
//        -> 200 { id, status } | 400 INVALID_INPUT | 404 | 409 INVALID_STATE
import { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { soNguyenDuong, chuoiTuyChon } from '../../shared/validation.js';
import { docQuyetDinh } from '../02-duyet-bai-toan/duyet-bai-toan.routes.js';
import { listPrograms, getProgram, decideProgram, TRANG_THAI_LOC } from './duyet-hoc-bong.service.js';

export const adminScholarshipsRouter = Router();

adminScholarshipsRouter.get('/', async (req, res) => {
  const status = req.query.status ? String(req.query.status) : '';
  if (status && !TRANG_THAI_LOC.includes(status)) throw new AppError(400, 'INVALID_INPUT', 'Trạng thái lọc không hợp lệ.');
  res.json(await listPrograms({ status, q: chuoiTuyChon(req.query.q, 'Từ khóa', 100) }));
});
adminScholarshipsRouter.get('/:id', async (req, res) => { res.json(await getProgram(soNguyenDuong(req.params.id, 'Mã chương trình'))); });
adminScholarshipsRouter.post('/:id/decision', async (req, res) => {
  const id = soNguyenDuong(req.params.id, 'Mã chương trình');
  const { decision, reason } = docQuyetDinh(req.body);
  res.json(await decideProgram(req.user.accountId, id, decision, reason));
});
