// Tổng quan Admin (ADM-01). Chỉ vai trò Admin.
//   GET /api/admin/overview -> 200 { problems: { pending, published, rejected }, businesses: { pendingWithLicense, pendingNoLicense, verified, rejected } }
import { Router } from 'express';
import { getOverview } from './tong-quan.service.js';

export const adminOverviewRouter = Router();
adminOverviewRouter.get('/', async (req, res) => { res.set('Cache-Control', 'no-store'); res.json(await getOverview()); });
