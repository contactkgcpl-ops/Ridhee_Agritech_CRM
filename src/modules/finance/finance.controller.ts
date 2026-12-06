import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { FinanceService } from './finance.service';
import { logActivity } from '../../services/audit.service';

export class FinanceController {
  static async getAccounts(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const accounts = await FinanceService.getAccounts(req.user!.companyId);
      return res.json({ success: true, data: accounts });
    } catch (err) { next(err); }
  }

  static async createAccount(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const account = await FinanceService.createAccount(req.user!.companyId, req.body);
      return res.status(201).json({ success: true, message: 'GL Account created', data: account });
    } catch (err) { next(err); }
  }

  static async getJournalEntries(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const entries = await FinanceService.getJournalEntries(req.user!.companyId);
      return res.json({ success: true, data: entries });
    } catch (err) { next(err); }
  }

  static async createJournalEntry(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const entry = await FinanceService.createJournalEntry(req.user!.companyId, req.body);
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'FINANCE',
        action: 'CREATE_JOURNAL_ENTRY',
        entityId: entry.id,
        entityType: 'JournalEntry'
      });
      return res.status(201).json({ success: true, message: 'Double-entry journal voucher posted', data: entry });
    } catch (err) { next(err); }
  }

  static async getFinancialReports(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const reports = await FinanceService.getFinancialReports(req.user!.companyId);
      return res.json({ success: true, data: reports });
    } catch (err) { next(err); }
  }
}

