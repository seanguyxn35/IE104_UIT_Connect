// API: tin tuyển quân của các nhóm ở Chợ ghép nhóm (SV-07). Danh tính lấy ở máy chủ.
//   GET  /api/team-recruitments?q=&limit=      q ≤ 100 ký tự, limit 1–24 (mặc định 12)
//        -> 200 { total, items[{ recruitId, title, requirement, slots, accepted, deadline, field, skills, team,
//                                isMyTeam, myApplication }] } | 400 INVALID_INPUT
//   GET  /api/team-recruitments/mine -> 200 { items[{ applyId, status, appliedAt, respondedAt, responseNote, post:{recruitId,title,state}, team:{teamId,name} }] }
//        (đơn của chính SV ở mọi tin, tối đa 50, mới nhất trước)
//   POST /api/team-recruitments/:recruitId/applications   { message?, shareGpa? }  (message ≤ 1000 ký tự)
//        -> 201 { applyId, recruitId, status, appliedAt } | 400 INVALID_INPUT | 404 POST_NOT_FOUND
//           | 409 POST_CLOSED / ALREADY_MEMBER / ALREADY_APPLIED
import { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { applyToRecruitment, listMyApplications, listTeamRecruitments } from './tin-tuyen-nhom.service.js';

export const teamRecruitmentsMarketRouter = Router();

const invalid = (message) => new AppError(400, 'INVALID_INPUT', message);

teamRecruitmentsMarketRouter.get('/', async (req, res) => {
  const q = req.query.q ?? '';
  if (typeof q !== 'string') throw invalid('Từ khóa tìm kiếm không hợp lệ.');
  const text = q.replace(/\s+/g, ' ').trim();
  if (text.length > 100) throw invalid('Từ khóa tìm kiếm tối đa 100 ký tự.');
  const raw = req.query.limit;
  const limit = raw === undefined || raw === '' ? 12 : /^\d+$/.test(String(raw)) ? Number(raw) : 0;
  if (limit < 1 || limit > 24) throw invalid('Số tin tối đa phải từ 1 đến 24.');
  res.set('Cache-Control', 'no-store');
  res.json(await listTeamRecruitments(req.user.accountId, { q: text, limit }));
});

teamRecruitmentsMarketRouter.get('/mine', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await listMyApplications(req.user.accountId));
});

teamRecruitmentsMarketRouter.post('/:recruitId/applications', async (req, res) => {
  if (!/^\d+$/.test(req.params.recruitId) || Number(req.params.recruitId) > 2147483647) throw invalid('Mã tin tuyển không hợp lệ.');
  const { message, shareGpa } = req.body ?? {};
  if (message !== undefined && message !== null && (typeof message !== 'string' || [...message.trim()].length > 1000)) {
    throw invalid('Thư ngỏ tối đa 1000 ký tự.');
  }
  if (shareGpa !== undefined && typeof shareGpa !== 'boolean') throw invalid('shareGpa phải là true hoặc false.');
  const result = await applyToRecruitment(req.user.accountId, Number(req.params.recruitId),
    { message: typeof message === 'string' ? message.trim() : '', shareGpa: shareGpa === true });
  res.status(201).json(result);
});
