import { Router } from 'express';
import { DashboardController } from './dashboard.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

router.get('/summary', authenticateToken, requirePermission('DASHBOARD', 'VIEW'), DashboardController.getSummary);
router.get('/profit-loss', authenticateToken, requirePermission('DASHBOARD', 'VIEW'), DashboardController.getProfitLoss);

export default router;
