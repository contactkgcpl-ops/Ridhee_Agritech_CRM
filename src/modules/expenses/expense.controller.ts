import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { ExpenseService } from './expense.service';
import { logActivity } from '../../services/audit.service';

export class ExpenseController {
  static async getExpenseDashboard(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ExpenseService.getExpenseDashboard(req.user!.companyId);
      return res.json({ success: true, data });
    } catch (err) { next(err); }
  }

  static async getExpenses(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await ExpenseService.getExpenses(req.user!.companyId, req.query);
      return res.json({ success: true, data: result.expenses, meta: result });
    } catch (err) { next(err); }
  }

  static async getCategories(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const categories = await ExpenseService.getCategories(req.user!.companyId);
      return res.json({ success: true, data: categories });
    } catch (err) { next(err); }
  }

  static async createCategory(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const category = await ExpenseService.createCategory(req.user!.companyId, req.body);
      return res.status(201).json({ success: true, data: category });
    } catch (err) { next(err); }
  }

  static async createExpense(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const expense = await ExpenseService.createExpense(req.user!.companyId, req.user!.id, req.body);
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'FINANCE',
        action: 'CREATE_EXPENSE',
        entityId: expense.id,
        entityType: 'Expense',
        details: { expenseNumber: expense.expenseNumber, amount: Number(expense.amount) }
      });
      return res.status(201).json({ success: true, message: 'Expense recorded successfully', data: expense });
    } catch (err) { next(err); }
  }

  static async updateExpense(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const expense = await ExpenseService.updateExpense(req.user!.companyId, req.params.id, req.body);
      return res.json({ success: true, message: 'Expense updated successfully', data: expense });
    } catch (err) { next(err); }
  }

  static async deleteExpense(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      await ExpenseService.deleteExpense(req.user!.companyId, req.params.id);
      return res.json({ success: true, message: 'Expense deleted successfully' });
    } catch (err) { next(err); }
  }
}

