// Admin duyệt bài toán R&D (ADM-02). Chỉ vai trò Admin (gắn ở server.js).
//   GET  /api/admin/problems?status=&q=         -> 200 { problems, total, truncated } (status: Pending_Approval | Open | Rejected | In_Progress | Closed; bỏ trống = tất cả)
//   GET  /api/admin/problems/:id                -> 200 chi tiết đầy đủ + lịch sử duyệt | 404 PROBLEM_NOT_FOUND
//   POST /api/admin/problems/:id/decision       { decision: Approved|Rejected, reason? (Rejected bắt buộc 10–500 ký tự) }
//        -> 200 { id, status } | 400 INVALID_INPUT | 404 | 409 INVALID_STATE
import { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { soNguyenDuong, chuoiTuyChon } from '../../shared/validation.js';
import { listProblems, getProblem, decideProblem, TRANG_THAI_LOC } from './duyet-bai-toan.service.js';

export const adminProblemsRouter = Router();

// Dùng chung cho duyệt bài toán và duyệt doanh nghiệp: Rejected bắt buộc có lý do, Approved có thể ghi chú
export function docQuyetDinh(body) {
  const b = body ?? {};
  if (!['Approved', 'Rejected'].includes(b.decision)) throw new AppError(400, 'INVALID_INPUT', 'decision phải là Approved hoặc Rejected.');
  const reason = chuoiTuyChon(b.reason, 'Lý do', 500);
  if (b.decision === 'Rejected' && reason.length < 10) throw new AppError(400, 'INVALID_INPUT', 'Từ chối cần nêu lý do từ 10 đến 500 ký tự.');
  return { decision: b.decision, reason };
}

adminProblemsRouter.get('/', async (req, res) => {
  const status = req.query.status ? String(req.query.status) : '';
  if (status && !TRANG_THAI_LOC.includes(status)) throw new AppError(400, 'INVALID_INPUT', 'Trạng thái lọc không hợp lệ.');
  res.json(await listProblems({ status, q: chuoiTuyChon(req.query.q, 'Từ khóa', 100) }));
});
adminProblemsRouter.get('/:id', async (req, res) => { res.json(await getProblem(soNguyenDuong(req.params.id, 'Mã bài toán'))); });
adminProblemsRouter.post('/:id/decision', async (req, res) => {
  const id = soNguyenDuong(req.params.id, 'Mã bài toán');
  const { decision, reason } = docQuyetDinh(req.body);
  res.json(await decideProblem(req.user.accountId, id, decision, reason));
});
