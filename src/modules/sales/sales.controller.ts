import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { SalesService } from './sales.service';
import { logActivity } from '../../services/audit.service';

export class SalesController {
  // Orders
  static async getOrders(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const orders = await SalesService.getOrders(req.user!.companyId, req.query);
      return res.json({ success: true, data: orders });
    } catch (err) { next(err); }
  }

  static async createOrder(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const order = await SalesService.createOrder(req.user!.companyId, req.body);
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'SALES',
        action: 'CREATE_SALES_ORDER',
        entityId: order.id,
        entityType: 'SalesOrder'
      });
      return res.status(201).json({ success: true, message: 'Sales order confirmed', data: order });
    } catch (err) { next(err); }
  }

  static async getOrderById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const order = await SalesService.getOrderById(req.params.id);
      return res.json({ success: true, data: order });
    } catch (err) { next(err); }
  }

  static async checkOrderInventory(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const check = await SalesService.checkOrderInventory(req.params.id);
      return res.json({ success: true, data: check });
    } catch (err) { next(err); }
  }

  static async updateOrderStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const order = await SalesService.updateOrderStatus(req.params.id, req.body.status, req.user!.id);
      return res.json({ success: true, message: `Order status updated to ${req.body.status}`, data: order });
    } catch (err) { next(err); }
  }

  // Invoices
  static async getInvoices(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const invoices = await SalesService.getInvoices(req.user!.companyId);
      return res.json({ success: true, data: invoices });
    } catch (err) { next(err); }
  }

  static async createInvoice(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const invoice = await SalesService.createInvoice(req.user!.companyId, req.body);
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'SALES',
        action: 'CREATE_INVOICE',
        entityId: invoice.id,
        entityType: 'SalesInvoice'
      });
      return res.status(201).json({ success: true, message: 'Tax invoice generated', data: invoice });
    } catch (err) { next(err); }
  }

  // Payments
  static async recordPayment(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const payment = await SalesService.recordPayment(req.user!.companyId, req.body);
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'FINANCE',
        action: 'RECEIVE_PAYMENT',
        entityId: payment.id,
        entityType: 'CustomerPayment'
      });
      return res.status(201).json({ success: true, message: 'Payment recorded', data: payment });
    } catch (err) { next(err); }
  }
}

