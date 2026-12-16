// API yêu cầu cố vấn (SV-08). Danh tính lấy ở máy chủ; không nhận studentId từ client.
//   GET    /api/advisor-requests                       -> 200 { maxPending, maxFiles, maxFileBytes, requests, options }
//   POST   /api/advisor-requests  { lecturerId, type: Individual|Team, teamId?, title 5–255, description? ≤ 2000,
//                                   coverLetter 20–500, fieldId?, resourceId? }
//          -> 201 | 400 INVALID_INPUT / FIELD_NOT_FOUND / RESOURCE_NOT_FOUND | 403 NOT_TEAM_LEADER
//           | 404 TEAM_NOT_FOUND / LECTURER_NOT_FOUND
//           | 409 TEAM_INACTIVE / TEAM_HAS_ADVISOR / NOT_ACCEPTING / LECTURER_FULL / ALREADY_REQUESTED / REQUEST_LIMIT
//   POST   /api/advisor-requests/:id/withdraw          -> 200 | 403 | 404 | 409 REQUEST_NOT_PENDING
//   PUT    /api/advisor-requests/:id/files  (thân là PDF ≤ 25 MB, tên tệp ở header X-File-Name dạng encodeURIComponent)
//          -> 201 { fileId, name, sizeKb } | 400 | 403 | 404 | 409 REQUEST_NOT_PENDING / FILE_LIMIT | 413 | 415
//   DELETE /api/advisor-requests/:id/files/:fileId     -> 204 | 403 | 404 | 409
//   GET    /api/advisor-requests/:id/files/:fileId     -> 302 liên kết ký 60 giây | 404
import { tepDaTai } from '../../shared/taiTepLon.js';
import express, { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import {
  MAX_FILE_BYTES,
  addFile,
  createRequest,
  getFileUrl,
  listMyRequests,
  removeFile,
  withdrawRequest,
} from './yeu-cau-co-van.service.js';

export const advisorRequestsRouter = Router();

const MAX_INT = 2147483647;
const invalid = (message) => new AppError(400, 'INVALID_INPUT', message);
const isId = (value) => Number.isInteger(value) && value > 0 && value <= MAX_INT;

function parseId(value, label) {
  const id = /^\d+$/.test(value) ? Number(value) : 0;
  if (!isId(id)) throw invalid(`${label} không hợp lệ.`);
  return id;
}

function optionalBodyId(value, label) {
  if (value === undefined || value === null) return null;
  if (!isId(value)) throw invalid(`${label} không hợp lệ.`);
  return value;
}

export function text(value, label, { min = 0, max, multiline = false, required = false }) {
  if (value === undefined || value === null) {
    if (required) throw invalid(`Cần nhập ${label.toLowerCase()}.`);
    return null;
  }
  if (typeof value !== 'string') throw invalid(`${label} phải là chuỗi.`);
  const clean = multiline ? value.replace(/\r\n/g, '\n').trim() : value.replace(/\s+/g, ' ').trim();
  if (!clean && !required) return null;
  if (clean.length < min || clean.length > max) throw invalid(`${label} cần từ ${min} đến ${max} ký tự.`);
  return clean;
}

advisorRequestsRouter.get('/', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json(await listMyRequests(req.user.accountId));
});

advisorRequestsRouter.post('/', async (req, res) => {
  const body = req.body ?? {};
  if (!['Individual', 'Team'].includes(body.type)) throw invalid('Hình thức phải là Individual hoặc Team.');
  if (!isId(body.lecturerId)) throw invalid('Cần chọn giảng viên.');
  const data = {
    lecturerId: body.lecturerId,
    type: body.type,
    teamId: body.type === 'Team' ? optionalBodyId(body.teamId, 'Nhóm') : null,
    title: text(body.title, 'Tên đề tài / hướng nghiên cứu', { min: 5, max: 255, required: true }),
    description: text(body.description, 'Mô tả', { max: 2000, multiline: true }),
    coverLetter: text(body.coverLetter, 'Thư ngỏ', { min: 20, max: 500, multiline: true, required: true }),
    fieldId: optionalBodyId(body.fieldId, 'Lĩnh vực'),
    resourceId: optionalBodyId(body.resourceId, 'Công trình đính kèm'),
  };
  if (data.type === 'Team' && !data.teamId) throw invalid('Cần chọn nhóm nghiên cứu.');
  res.status(201).json(await createRequest(req.user.accountId, data));
});

advisorRequestsRouter.post('/:id/withdraw', async (req, res) => {
  res.json(await withdrawRequest(req.user.accountId, parseId(req.params.id, 'Mã yêu cầu')));
});

advisorRequestsRouter.put(
  '/:id/files',
  express.raw({ type: 'application/pdf', limit: MAX_FILE_BYTES }),
  tepDaTai(MAX_FILE_BYTES),
  async (req, res) => {
    const id = parseId(req.params.id, 'Mã yêu cầu');
    if (!Buffer.isBuffer(req.body)) throw new AppError(415, 'UNSUPPORTED_TYPE', 'Chỉ nhận tệp PDF (Content-Type: application/pdf).');
    let name = 'tai-lieu.pdf';
    try { name = decodeURIComponent(req.get('X-File-Name') || name); } catch { /* tên lỗi mã hóa: dùng tên mặc định */ }
    name = name.replace(/[\\/\u0000-\u001f]/g, '').trim().slice(0, 200) || 'tai-lieu.pdf';
    if (!/\.pdf$/i.test(name)) name += '.pdf';
    res.status(201).json(await addFile(req.user.accountId, id, req.body, name));
  },
);

advisorRequestsRouter.delete('/:id/files/:fileId', async (req, res) => {
  await removeFile(req.user.accountId, parseId(req.params.id, 'Mã yêu cầu'), parseId(req.params.fileId, 'Mã tệp'));
  res.status(204).end();
});

advisorRequestsRouter.get('/:id/files/:fileId', async (req, res) => {
  res.redirect(302, await getFileUrl(req.user.accountId, parseId(req.params.id, 'Mã yêu cầu'), parseId(req.params.fileId, 'Mã tệp')));
});
