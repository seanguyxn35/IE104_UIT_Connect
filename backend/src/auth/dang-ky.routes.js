// Đăng ký tài khoản (gắn vào /api/auth, không cần phiên). Hợp đồng ở đầu frontend/assets/js/dang-ky.js.
//   POST /api/auth/register         { role: student|lecturer|business, email, password, termsAccepted: true, ...theo vai trò }
//        student: fullName, studentCode, majorId | lecturer: fullName, lecturerCode, facultyId
//        business: companyName, taxCode, website?, industry?, address?, description?
//        → 201 { email, role, resendAfter } | 400 INVALID_INPUT / INVALID_EMAIL / WEAK_PASSWORD / TERMS_REQUIRED | 409 EMAIL_TAKEN / CODE_TAKEN
//   POST /api/auth/register/verify  { email, code } → 200 { role } | 400 INVALID_CODE | 410 CODE_EXPIRED | 429 TOO_MANY_ATTEMPTS
//   POST /api/auth/register/resend  { email }       → 202 { resendAfter } | 429 RESEND_TOO_SOON
//   GET  /api/auth/register/options                 → 200 { faculties, majors } (danh mục cho biểu mẫu)
import { Router } from 'express';
import { AppError } from '../shared/errors.js';
import { chuanHoaEmail } from './auth.service.js';
import { docDangKy, dangKy, guiLaiMa, xacThucEmail, layTuyChonDangKy } from './dang-ky.service.js';

export const dangKyRouter = Router();

dangKyRouter.get('/options', async (req, res) => { res.json(await layTuyChonDangKy()); });
dangKyRouter.post('/', async (req, res) => { res.status(201).json(await dangKy(docDangKy(req.body))); });
dangKyRouter.post('/resend', async (req, res) => {
  const email = chuanHoaEmail(req.body?.email);
  if (!email) throw new AppError(400, 'INVALID_INPUT', 'Nhập email.');
  try { res.status(202).json(await guiLaiMa(email)); } catch (e) {
    if (e.retryAfter) res.set('Retry-After', String(e.retryAfter));
    throw e;
  }
});
dangKyRouter.post('/verify', async (req, res) => {
  const email = chuanHoaEmail(req.body?.email);
  const code = req.body?.code;
  if (!email || typeof code !== 'string' || !/^\d{6}$/.test(code)) throw new AppError(400, 'INVALID_INPUT', 'Nhập email và mã gồm 6 chữ số.');
  res.json(await xacThucEmail(email, code));
});
