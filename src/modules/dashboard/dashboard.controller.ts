import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { DashboardService } from './dashboard.service';
import { ProfitLossService } from './profit-loss.service';

export class DashboardController {
  static async getSummary(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { filter } = req.query;
      const data = await DashboardService.getSummary(req.user!.companyId, filter as string);
      return res.json({ success: true, data });
    } catch (err) { next(err); }
  }

  static async getProfitLoss(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ProfitLossService.getBusinessProfitLoss(req.user!.companyId, req.query);
      return res.json({ success: true, data });
    } catch (err) { next(err); }
  }
}
