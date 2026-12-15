// Cài đặt tài khoản, dùng chung SV / DN / GV (danh tính từ phiên đăng nhập).
//   GET  /api/account/settings        -> 200 { email, role, createdAt, lastLoginAt, notifications: { <loại>: bật/tắt } }
//   GET  /api/account/notifications/unread-count -> 200 { unread } (chuông ở header)
//   PUT  /api/account/notifications   { category: Connection|Review|Team|System, enabled: boolean } -> 200 | 400 (DN không có Team)
//   POST /api/account/password        { currentPassword, newPassword } -> 200 { ok } | 400 WRONG_CURRENT_PASSWORD / WEAK_PASSWORD / SAME_PASSWORD | 429
import { Router } from 'express';
import { docCookie } from '../shared/authMiddleware.js';
import { SESSION_COOKIE } from './auth.service.js';
import { layCaiDat, datThongBao, doiMatKhau, demChuaDoc } from './tai-khoan.service.js';

export const accountRouter = Router();

accountRouter.get('/settings', async (req, res) => { res.set('Cache-Control', 'no-store'); res.json(await layCaiDat(req.user.accountId, req.user.role)); });
accountRouter.get('/notifications/unread-count', async (req, res) => { res.set('Cache-Control', 'no-store'); res.json(await demChuaDoc(req.user.accountId)); });
accountRouter.put('/notifications', async (req, res) => {
  const b = req.body ?? {};
  res.json(await datThongBao(req.user.accountId, req.user.role, b.category, b.enabled));
});
accountRouter.post('/password', async (req, res) => {
  const b = req.body ?? {};
  res.json(await doiMatKhau(req.user.accountId, b.currentPassword, b.newPassword, docCookie(req, SESSION_COOKIE)));
});
