import { Router } from 'express';
import { FinanceController } from './finance.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

router.get('/accounts', authenticateToken, requirePermission('FINANCE', 'VIEW'), FinanceController.getAccounts);
router.post('/accounts', authenticateToken, requirePermission('FINANCE', 'CREATE'), FinanceController.createAccount);

router.get('/journal-entries', authenticateToken, requirePermission('FINANCE', 'VIEW'), FinanceController.getJournalEntries);
router.post('/journal-entries', authenticateToken, requirePermission('FINANCE', 'CREATE'), FinanceController.createJournalEntry);

router.get('/reports', authenticateToken, requirePermission('FINANCE', 'VIEW'), FinanceController.getFinancialReports);

export default router;

