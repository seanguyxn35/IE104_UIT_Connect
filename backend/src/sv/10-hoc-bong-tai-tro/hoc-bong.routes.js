// API "Học bổng & tài trợ" phía SV (SV-10). Danh tính lấy từ phiên đăng nhập.
//   GET  /api/student-scholarships                  -> 200 { programs } (kèm eligibility, application của chính SV)
//   GET  /api/student-scholarships/applications     -> 200 { applications } (tab "Đã ứng tuyển")
//   GET  /api/student-scholarships/:code            -> 200 chi tiết | 400 | 404 PROGRAM_NOT_FOUND
//   POST /api/student-scholarships/:code/applications { message?, shareScores, proposalTitle? }
//        -> 201 { id, status, appliedAt } | 400 INVALID_INPUT / SHARE_SCORES_REQUIRED
//           | 404 PROGRAM_NOT_FOUND | 409 PROGRAM_CLOSED / NOT_ELIGIBLE / ALREADY_APPLIED
//   POST /api/student-scholarships/applications/:id/withdraw -> 200 | 404 APPLICATION_NOT_FOUND | 409 INVALID_STATE
import { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { soNguyenDuong, chuoiTuyChon } from '../../shared/validation.js';
import { listPrograms, getProgram, apply, listMyApplications, withdraw } from './hoc-bong.service.js';

export const studentScholarshipsRouter = Router();

function maChuongTrinh(v) {
  if (typeof v !== 'string' || !/^[A-Za-z0-9-]{3,30}$/.test(v)) throw new AppError(400, 'INVALID_INPUT', 'Mã chương trình không hợp lệ.');
  return v.toUpperCase();
}

studentScholarshipsRouter.get('/', async (req, res) => {
  res.json({ programs: await listPrograms(req.user.accountId) });
});

studentScholarshipsRouter.get('/applications', async (req, res) => {
  res.json({ applications: await listMyApplications(req.user.accountId) });
});

studentScholarshipsRouter.post('/applications/:id/withdraw', async (req, res) => {
  res.json(await withdraw(req.user.accountId, soNguyenDuong(req.params.id, 'Mã đơn')));
});

studentScholarshipsRouter.get('/:code', async (req, res) => {
  res.json(await getProgram(req.user.accountId, maChuongTrinh(req.params.code)));
});

studentScholarshipsRouter.post('/:code/applications', async (req, res) => {
  const code = maChuongTrinh(req.params.code);
  const b = req.body ?? {};
  if (typeof b.shareScores !== 'boolean') throw new AppError(400, 'INVALID_INPUT', 'shareScores phải là true hoặc false.');
  const message = chuoiTuyChon(b.message, 'Lời nhắn', 500);
  const proposalTitle = chuoiTuyChon(b.proposalTitle, 'Tên đề tài', 150);
  if (proposalTitle && proposalTitle.length < 10) throw new AppError(400, 'INVALID_INPUT', 'Tên đề tài cần từ 10 đến 150 ký tự.');
  res.status(201).json(await apply(req.user.accountId, code, { message, shareScores: b.shareScores, proposalTitle }));
});
