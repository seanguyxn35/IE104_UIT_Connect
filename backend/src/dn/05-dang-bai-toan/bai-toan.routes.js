// API đăng bài toán R&D (DN-05). business_id lấy từ phiên ở máy chủ, không nhận từ client.
//   GET  /api/business-problems/options -> 200 { fields: [{ fieldId, name }] }
//   POST /api/business-problems/ai-description { title, fieldId, keywords?, ndaConfirmed: true }
//        -> 200 { description, skillIds, skills, aiGenerated } | 400 INVALID_INPUT / NDA_CONFIRM_REQUIRED
//         | 403 BUSINESS_NOT_VERIFIED | 422 AI_REFUSED | 429 AI_RATE_LIMIT | 502 AI_* | 503 AI_UNAVAILABLE
//   POST /api/business-problems/import/preview  (thân là tệp .xlsx ≤ 5 MB, header X-Nda-Confirmed: true)
//        -> 200 { total, valid, invalid, aiError, rows } | 400 INVALID_FILE / BATCH_SIZE / NDA_CONFIRM_REQUIRED
//         | 403 BUSINESS_NOT_VERIFIED | 413 | 429 AI_RATE_LIMIT
//   POST /api/business-problems/import/confirm { batchKey (UUID), items, confirmed: true }
//        -> 201 { created: [{ problemId, code }] } | 400 | 403 | 409 BATCH_DUPLICATE
//   GET  /api/business-problems -> 200 { problems: [...] }: mọi bài của DN đang đăng nhập (kèm số proposal, lời mời, mốc, tệp)
//   GET  /api/business-problems/:code -> 200 {...} | 404 PROBLEM_NOT_FOUND (kể cả bài của DN khác)
//   PUT  /api/business-problems/:code (cùng thân với POST) -> 200 { code, status: 'Pending_Approval' }
//        | 404 PROBLEM_NOT_FOUND | 409 INVALID_STATE (chỉ sửa bài Open / Rejected) | 400 INVALID_INPUT / FIELD_NOT_FOUND
//   DELETE /api/business-problems/:code { reason? } -> 200 { code, declinedProposals }
//        | 400 REASON_REQUIRED (bài đã duyệt cần lý do ≥ 10 ký tự) | 404 | 409 IN_PROGRESS
//   POST /api/business-problems
//   { title, problemType, fieldId, requirement (HTML), skills: [tên], acceptedPartners, teamSizeMin, teamSizeMax,
//     trlLevel?, deliverables, selectionCriteria?, ndaRequired?, budgetNegotiable? | budgetMin + budgetMax (triệu VNĐ),
//     deadline, startDate?, durationWeeks, workMode, location?, milestones: [{ name, week, percent }], confirmed: true }
//   -> 201 { problemId, code, status: 'Pending_Approval' } | 400 INVALID_INPUT / FIELD_NOT_FOUND | 404 BUSINESS_NOT_FOUND
import { tepDaTai } from '../../shared/taiTepLon.js';
import express, { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { chuoiTuyChon, soNguyenDuong } from '../../shared/validation.js';
import { docBaiToan } from './kiem-tra.js';
import { goiYMoTa } from './ai-mo-ta.service.js';
import { xemTruoc, xacNhan } from './nhap-hang-loat.service.js';
import { TOI_DA_BYTE, TOI_DA_BAI } from './doc-excel.js';
import { createProblem, updateProblem, deleteProblem, listOptions } from './bai-toan.service.js';
import { listOwnProblems, getOwnProblem } from './danh-sach.service.js';

export const businessProblemsRouter = Router();

businessProblemsRouter.get('/options', async (req, res) => {
  res.json(await listOptions());
});

// DN-04: bài toán của chính doanh nghiệp (mọi trạng thái); DN-15: chi tiết một bài theo mã
businessProblemsRouter.get('/', async (req, res) => {
  res.json(await listOwnProblems(req.user.accountId));
});

businessProblemsRouter.get('/:code', async (req, res) => {
  res.json(await getOwnProblem(req.user.accountId, req.params.code));
});

businessProblemsRouter.post('/ai-description', async (req, res) => {
  const title = chuoiTuyChon(req.body?.title, 'Tiêu đề', 150);
  if (title.length < 10) throw new AppError(400, 'INVALID_INPUT', 'Tiêu đề cần ít nhất 10 ký tự.');
  const fieldId = soNguyenDuong(req.body?.fieldId, 'Lĩnh vực');
  const keywords = chuoiTuyChon(req.body?.keywords, 'Từ khóa', 200);
  if (req.body.ndaConfirmed !== true) {
    throw new AppError(400, 'NDA_CONFIRM_REQUIRED', 'Hãy xác nhận nội dung không thuộc diện bảo mật theo NDA trước khi gửi cho AI.');
  }
  res.json(await goiYMoTa(req.user.accountId, { title, fieldId, keywords }));
});

const XLSX = ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/octet-stream'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

businessProblemsRouter.post('/import/preview', express.raw({ type: XLSX, limit: TOI_DA_BYTE }), tepDaTai(TOI_DA_BYTE), async (req, res) => {
  if (req.get('x-nda-confirmed') !== 'true') {
    throw new AppError(400, 'NDA_CONFIRM_REQUIRED', 'Hãy xác nhận nội dung trong tệp không thuộc diện bảo mật theo NDA.');
  }
  if (!Buffer.isBuffer(req.body)) throw new AppError(415, 'UNSUPPORTED_TYPE', 'Chỉ nhận tệp Excel (.xlsx).');
  res.json(await xemTruoc(req.user.accountId, req.body));
});

businessProblemsRouter.post('/import/confirm', async (req, res) => {
  const { batchKey, items, confirmed } = req.body ?? {};
  if (typeof batchKey !== 'string' || !UUID.test(batchKey)) throw new AppError(400, 'INVALID_INPUT', 'batchKey không hợp lệ.');
  if (!Array.isArray(items) || !items.length || items.length > TOI_DA_BAI) {
    throw new AppError(400, 'BATCH_SIZE', `Mỗi lần đăng từ 1 đến ${TOI_DA_BAI} bài.`);
  }
  if (confirmed !== true) throw new AppError(400, 'INVALID_INPUT', 'Cần xác nhận trước khi đăng.');
  res.status(201).json(await xacNhan(req.user.accountId, batchKey, items));
});

businessProblemsRouter.post('/', async (req, res) => {
  const input = docBaiToan(req.body);
  // Ô cam kết ở bước 4 của form
  if (req.body.confirmed !== true) throw new AppError(400, 'INVALID_INPUT', 'Cần xác nhận trước khi gửi duyệt.');
  res.status(201).json(await createProblem(req.user.accountId, input));
});

const MA_BAI = /^RD-\d{4}-\d{1,9}$/;
function docMa(req) {
  if (!MA_BAI.test(req.params.code)) throw new AppError(404, 'PROBLEM_NOT_FOUND', 'Không tìm thấy bài toán.');
  return req.params.code;
}

businessProblemsRouter.put('/:code', async (req, res) => {
  const code = docMa(req);
  const input = docBaiToan(req.body);
  if (req.body.confirmed !== true) throw new AppError(400, 'INVALID_INPUT', 'Cần xác nhận trước khi gửi duyệt.');
  res.json(await updateProblem(req.user.accountId, code, input));
});

businessProblemsRouter.delete('/:code', async (req, res) => {
  const code = docMa(req);
  const reason = chuoiTuyChon(req.body?.reason, 'Lý do', 500);
  res.json(await deleteProblem(req.user.accountId, code, reason));
});
