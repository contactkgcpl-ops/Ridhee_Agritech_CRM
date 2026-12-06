import { Router } from 'express';
import { ReportsController } from './reports.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

router.get('/sales-summary', authenticateToken, requirePermission('REPORTS', 'VIEW'), ReportsController.getSalesSummary);
router.get('/purchase-summary', authenticateToken, requirePermission('REPORTS', 'VIEW'), ReportsController.getPurchaseSummary);
router.get('/inventory-valuation', authenticateToken, requirePermission('REPORTS', 'VIEW'), ReportsController.getStockValuation);

export default router;

