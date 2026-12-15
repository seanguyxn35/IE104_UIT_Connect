// API Phòng đàm phán phía Sinh viên / nhóm (SV-14). Danh tính SV lấy từ phiên đăng nhập ở máy chủ.
//   GET    /api/student-negotiations                          -> 200 { rooms }
//   GET    /api/student-negotiations/:id                      -> 200 phòng + messages + meetings + documents | 404 ROOM_NOT_FOUND
//   POST   /api/student-negotiations/:id/steps/:step/confirm  -> 200 | 403 NOT_TEAM_LEADER | 404 | 409 STEP_LOCKED / ALREADY_CONFIRMED
//   DELETE /api/student-negotiations/:id/steps/:step/confirm  -> 200 | 403 | 404 | 409 NOT_CONFIRMED / STEP_COMPLETED
//          :step = Technical | NDA_IP | Contract
//   POST   /api/student-negotiations/:id/messages  { content }                 -> 201 | 400 | 404
//   GET    /api/student-negotiations/:id/documents/:attachmentId[?download=1]  -> 200 { url } | 404
import { Router } from 'express';
import { AppError } from '../../shared/errors.js';
import { soNguyenDuong, chuoiTuyChon } from '../../shared/validation.js';
import { BUOC } from '../../dn/09-16-dam-phan/dam-phan.service.js';
import { listRooms, getRoom, confirmStep, unconfirmStep, postMessage, getRoomDocumentUrl } from './dam-phan-sv.service.js';

export const studentNegotiationsRouter = Router();

function docBuoc(giaTri) {
  if (!BUOC.includes(giaTri)) throw new AppError(400, 'INVALID_INPUT', `Bước không hợp lệ (${BUOC.join(' | ')}).`);
  return giaTri;
}

studentNegotiationsRouter.get('/', async (req, res) => {
  res.json(await listRooms(req.user.accountId));
});

studentNegotiationsRouter.get('/:id', async (req, res) => {
  res.json(await getRoom(req.user.accountId, soNguyenDuong(req.params.id, 'Mã phòng')));
});

studentNegotiationsRouter.post('/:id/steps/:step/confirm', async (req, res) => {
  res.json(await confirmStep(req.user.accountId, soNguyenDuong(req.params.id, 'Mã phòng'), docBuoc(req.params.step)));
});

studentNegotiationsRouter.delete('/:id/steps/:step/confirm', async (req, res) => {
  res.json(await unconfirmStep(req.user.accountId, soNguyenDuong(req.params.id, 'Mã phòng'), docBuoc(req.params.step)));
});

studentNegotiationsRouter.post('/:id/messages', async (req, res) => {
  const id = soNguyenDuong(req.params.id, 'Mã phòng');
  const content = chuoiTuyChon(req.body?.content, 'Nội dung', 1000);
  if (!content) throw new AppError(400, 'INVALID_INPUT', 'Nhập nội dung trước khi gửi.');
  res.status(201).json(await postMessage(req.user.accountId, id, content));
});

studentNegotiationsRouter.get('/:id/documents/:attachmentId', async (req, res) => {
  const id = soNguyenDuong(req.params.id, 'Mã phòng');
  const attachmentId = soNguyenDuong(req.params.attachmentId, 'Mã văn bản');
  res.json(await getRoomDocumentUrl(req.user.accountId, id, attachmentId, req.query.download === '1'));
});
