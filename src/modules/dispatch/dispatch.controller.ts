import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { DispatchService } from './dispatch.service';
import { logActivity } from '../../services/audit.service';

export class DispatchController {
  static async getDispatchNotes(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const notes = await DispatchService.getDispatchNotes(req.user!.companyId);
      return res.json({ success: true, data: notes });
    } catch (err) { next(err); }
  }

  static async createDispatch(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const note = await DispatchService.createAndApproveDispatch(req.user!.companyId, req.user!.id, req.body);
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'DISPATCH',
        action: 'APPROVE_DISPATCH_STOCK_DEDUCTION',
        entityId: note.id,
        entityType: 'DispatchNote'
      });
      return res.status(201).json({
        success: true,
        message: 'Delivery challan generated and finished goods stock deducted',
        data: note
      });
    } catch (err) { next(err); }
  }
}

