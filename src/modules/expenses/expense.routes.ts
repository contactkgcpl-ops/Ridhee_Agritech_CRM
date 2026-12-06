import { Router } from 'express';
import { ExpenseController } from './expense.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

router.get('/dashboard', authenticateToken, requirePermission('FINANCE', 'VIEW'), ExpenseController.getExpenseDashboard);
router.get('/categories', authenticateToken, requirePermission('FINANCE', 'VIEW'), ExpenseController.getCategories);
router.post('/categories', authenticateToken, requirePermission('FINANCE', 'CREATE'), ExpenseController.createCategory);

router.get('/', authenticateToken, requirePermission('FINANCE', 'VIEW'), ExpenseController.getExpenses);
router.post('/', authenticateToken, requirePermission('FINANCE', 'CREATE'), ExpenseController.createExpense);
router.put('/:id', authenticateToken, requirePermission('FINANCE', 'EDIT'), ExpenseController.updateExpense);
router.delete('/:id', authenticateToken, requirePermission('FINANCE', 'DELETE'), ExpenseController.deleteExpense);

export default router;

