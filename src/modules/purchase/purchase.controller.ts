import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { PurchaseService } from './purchase.service';
import { logActivity } from '../../services/audit.service';

export class PurchaseController {
  // ==========================================
  // 1. DASHBOARD & ANALYTICS
  // ==========================================
  static async getDashboardAnalytics(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await PurchaseService.getDashboardAnalytics(req.user!.companyId, req.query);
      return res.json({ success: true, data });
    } catch (err) { next(err); }
  }

  // ==========================================
  // 2. VENDORS / SUPPLIERS
  // ==========================================
  static async getVendors(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const vendors = await PurchaseService.getVendors(req.user!.companyId, req.query);
      return res.json({ success: true, data: vendors });
    } catch (err) { next(err); }
  }

  static async getVendorById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const vendor = await PurchaseService.getVendorById(req.params.id, req.user!.companyId);
      if (!vendor) return res.status(404).json({ success: false, message: 'Vendor not found' });
      return res.json({ success: true, data: vendor });
    } catch (err) { next(err); }
  }

  static async createVendor(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { vendor, warnings } = await PurchaseService.createVendor(req.user!.companyId, req.body, req.user!.id);
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'PURCHASE',
        action: 'CREATE_VENDOR',
        entityId: vendor.id,
        entityType: 'Supplier'
      });
      return res.status(201).json({
        success: true,
        message: 'Vendor registered successfully',
        data: vendor,
        warnings
      });
    } catch (err) { next(err); }
  }

  static async updateVendor(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const vendor = await PurchaseService.updateVendor(req.params.id, req.user!.companyId, req.body, req.user!.id);
      return res.json({ success: true, message: 'Vendor profile updated', data: vendor });
    } catch (err) { next(err); }
  }

  static async updateVendorStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const vendor = await PurchaseService.updateVendorStatus(req.params.id, req.user!.companyId, req.body.status, req.user!.id);
      return res.json({ success: true, message: `Vendor status changed to ${req.body.status}`, data: vendor });
    } catch (err) { next(err); }
  }

  // ==========================================
  // 3. VENDOR PRODUCTS & PRICES
  // ==========================================
  static async getVendorProducts(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const products = await PurchaseService.getVendorProducts(req.user!.companyId, req.query);
      return res.json({ success: true, data: products });
    } catch (err) { next(err); }
  }

  static async addVendorProduct(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const vp = await PurchaseService.addVendorProduct(req.user!.companyId, req.body, req.user!.id);
      return res.status(201).json({ success: true, message: 'Product assigned to vendor', data: vp });
    } catch (err) { next(err); }
  }

  static async updateVendorProductPrice(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const vp = await PurchaseService.updateVendorProductPrice(req.params.id, req.user!.companyId, req.body, req.user!.id);
      return res.json({ success: true, message: 'Vendor price updated and historical entry recorded', data: vp });
    } catch (err) { next(err); }
  }

  static async deactivateVendorProduct(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const vp = await PurchaseService.deactivateVendorProduct(req.params.id, req.user!.companyId, req.user!.id);
      return res.json({ success: true, message: 'Vendor product deactivated', data: vp });
    } catch (err) { next(err); }
  }

  // ==========================================
  // 4. PURCHASE REQUISITIONS (PR)
  // ==========================================
  static async getRequisitions(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const requisitions = await PurchaseService.getRequisitions(req.user!.companyId, req.query);
      return res.json({ success: true, data: requisitions });
    } catch (err) { next(err); }
  }

  static async getRequisitionById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const pr = await PurchaseService.getRequisitionById(req.params.id, req.user!.companyId);
      if (!pr) return res.status(404).json({ success: false, message: 'Requisition not found' });
      return res.json({ success: true, data: pr });
    } catch (err) { next(err); }
  }

  static async createRequisition(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const pr = await PurchaseService.createRequisition(req.user!.companyId, req.body, req.user!.id);
      return res.status(201).json({ success: true, message: 'Purchase requisition submitted', data: pr });
    } catch (err) { next(err); }
  }

  static async updateRequisitionStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const pr = await PurchaseService.updateRequisitionStatus(req.params.id, req.user!.companyId, req.body.status, req.user!.id);
      return res.json({ success: true, message: `Requisition ${req.body.status}`, data: pr });
    } catch (err) { next(err); }
  }

  static async convertRequisitionToPO(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const po = await PurchaseService.convertRequisitionToPO(req.params.id, req.user!.companyId, req.body, req.user!.id);
      return res.status(201).json({ success: true, message: 'Purchase Order generated from Requisition', data: po });
    } catch (err) { next(err); }
  }

  // ==========================================
  // 5. STOCK SHORTAGE & LOW-STOCK ALERTS
  // ==========================================
  static async getOrderMaterialRequirements(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await PurchaseService.getOrderMaterialRequirements(req.user!.companyId);
      return res.json({ success: true, data });
    } catch (err) { next(err); }
  }

  static async getStockShortageAlerts(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const alerts = await PurchaseService.getStockShortageAlerts(req.user!.companyId);
      return res.json({ success: true, data: alerts });
    } catch (err) { next(err); }
  }

  static async createRequisitionFromShortage(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const pr = await PurchaseService.createRequisitionFromShortage(req.user!.companyId, req.body, req.user!.id);
      return res.status(201).json({ success: true, message: 'Shortage Requisition generated', data: pr });
    } catch (err) { next(err); }
  }

  static async createBulkRequisitionFromShortages(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const pr = await PurchaseService.createBulkRequisitionFromShortages(req.user!.companyId, req.body, req.user!.id);
      return res.status(201).json({ success: true, message: 'Bulk Shortage Requisition generated', data: pr });
    } catch (err) { next(err); }
  }

  // ==========================================
  // 6. PURCHASE ORDERS (PO)
  // ==========================================
  static async getOrders(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const orders = await PurchaseService.getOrders(req.user!.companyId, req.query);
      return res.json({ success: true, data: orders });
    } catch (err) { next(err); }
  }

  static async getOrderById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const order = await PurchaseService.getOrderById(req.params.id, req.user!.companyId);
      if (!order) return res.status(404).json({ success: false, message: 'Purchase Order not found' });
      return res.json({ success: true, data: order });
    } catch (err) { next(err); }
  }

  static async createOrder(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const order = await PurchaseService.createOrder(req.user!.companyId, req.body, req.user!.id);
      return res.status(201).json({ success: true, message: 'Purchase Order created', data: order });
    } catch (err) { next(err); }
  }

  static async updateOrderStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const order = await PurchaseService.updateOrderStatus(
        req.params.id,
        req.user!.companyId,
        req.body.status,
        req.user!.id,
        req.body.reason
      );
      return res.json({ success: true, message: `Purchase Order ${req.body.status}`, data: order });
    } catch (err) { next(err); }
  }

  // ==========================================
  // 7. GOODS RECEIPT NOTE (GRN)
  // ==========================================
  static async getGRNs(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const grns = await PurchaseService.getGRNs(req.user!.companyId, req.query);
      return res.json({ success: true, data: grns });
    } catch (err) { next(err); }
  }

  static async getGRNById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const grn = await PurchaseService.getGRNById(req.params.id, req.user!.companyId);
      if (!grn) return res.status(404).json({ success: false, message: 'GRN record not found' });
      return res.json({ success: true, data: grn });
    } catch (err) { next(err); }
  }

  static async createAndApproveGRN(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const grn = await PurchaseService.createAndApproveGRN(req.user!.companyId, req.body, req.user!.id);
      return res.status(201).json({
        success: true,
        message: 'GRN Approved! Usable physical stock ledger and batches incremented for accepted items.',
        data: grn
      });
    } catch (err) { next(err); }
  }

  // ==========================================
  // 8. QUALITY INSPECTION
  // ==========================================
  static async getInspections(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const inspections = await PurchaseService.getInspections(req.user!.companyId, req.query);
      return res.json({ success: true, data: inspections });
    } catch (err) { next(err); }
  }

  static async createInspection(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const qc = await PurchaseService.createInspection(req.user!.companyId, req.body, req.user!.id);
      return res.status(201).json({ success: true, message: 'Quality Inspection recorded', data: qc });
    } catch (err) { next(err); }
  }

  // ==========================================
  // 9. PURCHASE RETURNS & PHYSICAL DISPATCH
  // ==========================================
  static async getReturns(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const returns = await PurchaseService.getReturns(req.user!.companyId, req.query);
      return res.json({ success: true, data: returns });
    } catch (err) { next(err); }
  }

  static async getReturnById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const prn = await PurchaseService.getReturnById(req.params.id, req.user!.companyId);
      if (!prn) return res.status(404).json({ success: false, message: 'Purchase Return not found' });
      return res.json({ success: true, data: prn });
    } catch (err) { next(err); }
  }

  static async createReturn(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const prn = await PurchaseService.createReturn(req.user!.companyId, req.body, req.user!.id);
      return res.status(201).json({ success: true, message: 'Purchase Return created', data: prn });
    } catch (err) { next(err); }
  }

  static async approveAndDispatchReturn(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const prn = await PurchaseService.approveAndDispatchReturn(req.params.id, req.user!.companyId, req.body, req.user!.id);
      return res.json({
        success: true,
        message: 'Purchase Return Dispatched! Usable stock ledger deducted.',
        data: prn
      });
    } catch (err) { next(err); }
  }

  // ==========================================
  // 10. VENDOR REFUNDS & SETTLEMENTS
  // ==========================================
  static async getRefunds(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const refunds = await PurchaseService.getRefunds(req.user!.companyId, req.query);
      return res.json({ success: true, data: refunds });
    } catch (err) { next(err); }
  }

  static async recordRefund(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const refund = await PurchaseService.recordRefund(req.user!.companyId, req.body, req.user!.id);
      return res.status(201).json({ success: true, message: 'Vendor refund settlement recorded', data: refund });
    } catch (err) { next(err); }
  }

  // ==========================================
  // 11. PURCHASE REPORTS
  // ==========================================
  static async getPurchaseReports(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { reportType } = req.params;
      const report = await PurchaseService.getPurchaseReports(req.user!.companyId, reportType, req.query);
      return res.json({ success: true, data: report });
    } catch (err) { next(err); }
  }
}
