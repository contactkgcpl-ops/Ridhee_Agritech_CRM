import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { InventoryService } from './inventory.service';
import { logActivity } from '../../services/audit.service';

export class InventoryController {
  // ==========================================
  // DASHBOARD & PRODUCTS
  // ==========================================
  static async getInventoryDashboard(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const summary = await InventoryService.getInventoryDashboard(req.user!.companyId);
      return res.json({ success: true, data: summary });
    } catch (err) { next(err); }
  }

  static async getInventoryProducts(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await InventoryService.getInventoryProducts(req.user!.companyId, req.query);
      return res.json({ success: true, data: result.items, meta: result });
    } catch (err) { next(err); }
  }

  static async getStockInward(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const inward = await InventoryService.getStockInwardHistory(req.user!.companyId, req.query);
      return res.json({ success: true, data: inward });
    } catch (err) { next(err); }
  }

  static async getStockOutward(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const outward = await InventoryService.getStockOutwardHistory(req.user!.companyId, req.query);
      return res.json({ success: true, data: outward });
    } catch (err) { next(err); }
  }

  static async recordSalesDispatch(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const dispatchNote = await InventoryService.recordSalesDispatch(
        req.user!.companyId,
        req.user!.id,
        req.body
      );
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'INVENTORY',
        action: 'SALES_DISPATCH',
        entityId: dispatchNote.id,
        entityType: 'DispatchNote',
        details: { dispatchNumber: dispatchNote.dispatchNumber }
      });
      return res.status(201).json({
        success: true,
        message: 'Sales order dispatch confirmed and inventory ledger deducted',
        data: dispatchNote
      });
    } catch (err) { next(err); }
  }

  static async markDispatchDelivered(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const note = await InventoryService.markDispatchDelivered(
        req.user!.companyId,
        req.params.id,
        req.user!.id
      );
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'INVENTORY',
        action: 'DISPATCH_DELIVERED',
        entityId: note.id,
        entityType: 'DispatchNote',
        details: { dispatchNumber: note.dispatchNumber }
      });
      return res.json({
        success: true,
        message: 'Dispatch marked as DELIVERED',
        data: note
      });
    } catch (err) { next(err); }
  }

  static async getInventoryReport(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const report = await InventoryService.getInventoryReport(
        req.user!.companyId,
        req.params.reportType,
        req.query
      );
      return res.json({ success: true, data: report });
    } catch (err) { next(err); }
  }

  // Items
  static async getItems(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const items = await InventoryService.getItems(req.user!.companyId, req.query);
      return res.json({ success: true, data: items });
    } catch (err) { next(err); }
  }

  static async createItem(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const item = await InventoryService.createItem(req.user!.companyId, req.body);
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'INVENTORY',
        action: 'CREATE_ITEM',
        entityId: item.id,
        entityType: 'Item'
      });
      return res.status(201).json({ success: true, message: 'Item SKU registered', data: item });
    } catch (err) { next(err); }
  }

  static async getItemById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const item = await InventoryService.getItemById(req.params.id);
      return res.json({ success: true, data: item });
    } catch (err) { next(err); }
  }

  // Warehouses
  static async getWarehouses(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const warehouses = await InventoryService.getWarehouses(req.user!.companyId);
      return res.json({ success: true, data: warehouses });
    } catch (err) { next(err); }
  }

  static async createWarehouse(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const warehouse = await InventoryService.createWarehouse(req.user!.companyId, req.body);
      return res.status(201).json({ success: true, message: 'Warehouse created', data: warehouse });
    } catch (err) { next(err); }
  }

  // Batches
  static async getBatches(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const batches = await InventoryService.getBatches(req.user!.companyId, req.query);
      return res.json({ success: true, data: batches });
    } catch (err) { next(err); }
  }

  // Stock Ledger
  static async getStockLedger(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const ledger = await InventoryService.getStockLedger(req.user!.companyId, req.query);
      return res.json({ success: true, data: ledger.transactions, meta: ledger });
    } catch (err) { next(err); }
  }

  // Adjustments & Transfers
  static async adjustStock(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const tx = await InventoryService.adjustStock(req.user!.companyId, req.user!.id, req.body);
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'INVENTORY',
        action: 'STOCK_ADJUSTMENT',
        details: req.body
      });
      return res.json({ success: true, message: 'Stock adjustment posted to audit ledger', data: tx });
    } catch (err) { next(err); }
  }

  static async transferStock(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const result = await InventoryService.transferStock(req.user!.companyId, req.user!.id, req.body);
      await logActivity({
        companyId: req.user!.companyId,
        userId: req.user!.id,
        module: 'INVENTORY',
        action: 'STOCK_TRANSFER',
        details: result
      });
      return res.json({ success: true, message: 'Inter-warehouse stock transfer completed', data: result });
    } catch (err) { next(err); }
  }
}
