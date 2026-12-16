// API hồ sơ doanh nghiệp (DN-02, DN-03). Danh tính DN lấy từ phiên đăng nhập.
//   GET   /api/business-profile            -> 200 hồ sơ { companyName, taxCode, ..., verifiedStatus, hasLicense, lastReview, locked, awaitingReview }
//   PATCH /api/business-profile            { companyName, website?, industry?, address?, description? } -> 200 | 400 | 409 FIELD_LOCKED
//   PUT   /api/business-profile/license    (thân = tệp PDF/JPG/PNG ≤ 5 MB) -> 200 hồ sơ (về Pending, chờ Admin)
//                                          | 409 ALREADY_VERIFIED | 413 FILE_TOO_LARGE | 415 UNSUPPORTED_TYPE
//   GET   /api/business-profile/license    -> 302 liên kết ký tạm | 404 LICENSE_NOT_FOUND
import express, { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { chuoiTuyChon } from '../../shared/validation.js';
import { tepDaTai } from '../../shared/taiTepLon.js';
import { EVIDENCE_TYPES } from '../../sv/04-ho-so-nang-luc-cv/thanh-tich.service.js';
import { getProfile, updateProfile, saveLicense, getLicenseUrl, MAX_LICENSE_BYTES } from './ho-so.service.js';

export const businessProfileRouter = Router();

const laHttp = (s) => {
  try { return ['http:', 'https:'].includes(new URL(s).protocol); } catch { return false; }
};

export function docHoSo(body) {
  const b = body ?? {};
  const companyName = chuoiTuyChon(b.companyName, 'Tên doanh nghiệp', 255);
  if (companyName.length < 3) throw new AppError(400, 'INVALID_INPUT', 'Tên doanh nghiệp cần từ 3 đến 255 ký tự.');
  const website = chuoiTuyChon(b.website, 'Website', 255);
  if (website && !laHttp(website)) throw new AppError(400, 'INVALID_INPUT', 'Website phải bắt đầu bằng http:// hoặc https://.');
  return {
    companyName, website, industry: chuoiTuyChon(b.industry, 'Lĩnh vực', 150),
    address: chuoiTuyChon(b.address, 'Địa chỉ', 255), description: chuoiTuyChon(b.description, 'Giới thiệu', 2000),
  };
}

businessProfileRouter.get('/', async (req, res) => { res.set('Cache-Control', 'no-store'); res.json(await getProfile(req.user.accountId)); });
businessProfileRouter.patch('/', async (req, res) => { res.json(await updateProfile(req.user.accountId, docHoSo(req.body))); });

businessProfileRouter.put('/license', express.raw({ type: EVIDENCE_TYPES, limit: MAX_LICENSE_BYTES }), tepDaTai(MAX_LICENSE_BYTES), async (req, res) => {
  if (!Buffer.isBuffer(req.body)) throw new AppError(415, 'UNSUPPORTED_TYPE', 'Giấy phép chỉ nhận tệp PDF, JPG hoặc PNG.');
  res.json(await saveLicense(req.user.accountId, req.body, req.get('content-type').split(';')[0]));
});

businessProfileRouter.get('/license', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.redirect(302, await getLicenseUrl(req.user.accountId));
});

businessProfileRouter.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return next(new AppError(413, 'FILE_TOO_LARGE', 'Giấy phép tối đa 5 MB.'));
  next(err);
});
