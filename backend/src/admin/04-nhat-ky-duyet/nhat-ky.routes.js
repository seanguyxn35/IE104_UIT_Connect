// Nhật ký duyệt (ADM-04). Chỉ vai trò Admin.
//   GET /api/admin/moderation-log -> 200 { entries: [{ id, target, targetId, targetName, action, reason, at, admin }], limit } (100 dòng mới nhất)
import { Router } from 'express';
import { listLog } from './nhat-ky.service.js';

export const adminLogRouter = Router();
adminLogRouter.get('/', async (req, res) => { res.json(await listLog()); });
