import { Router } from 'express';
import { InventoryController } from './inventory.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

// Dashboard & Metrics
router.get('/dashboard', authenticateToken, requirePermission('INVENTORY', 'VIEW'), InventoryController.getInventoryDashboard);

// Products & Stock Listing
router.get('/products', authenticateToken, requirePermission('INVENTORY', 'VIEW'), InventoryController.getInventoryProducts);
router.get('/items', authenticateToken, requirePermission('INVENTORY', 'VIEW'), InventoryController.getItems);
router.post('/items', authenticateToken, requirePermission('INVENTORY', 'CREATE'), InventoryController.createItem);
router.get('/items/:id', authenticateToken, requirePermission('INVENTORY', 'VIEW'), InventoryController.getItemById);

// Stock Inward & Outward
router.get('/inward', authenticateToken, requirePermission('INVENTORY', 'VIEW'), InventoryController.getStockInward);
router.get('/outward', authenticateToken, requirePermission('INVENTORY', 'VIEW'), InventoryController.getStockOutward);
router.post('/dispatch', authenticateToken, requirePermission('INVENTORY', 'EDIT'), InventoryController.recordSalesDispatch);
router.post('/dispatch/:id/deliver', authenticateToken, requirePermission('INVENTORY', 'EDIT'), InventoryController.markDispatchDelivered);

// Reports
router.get('/reports/:reportType', authenticateToken, requirePermission('INVENTORY', 'VIEW'), InventoryController.getInventoryReport);

// Warehouses
router.get('/warehouses', authenticateToken, requirePermission('INVENTORY', 'VIEW'), InventoryController.getWarehouses);
router.post('/warehouses', authenticateToken, requirePermission('INVENTORY', 'CREATE'), InventoryController.createWarehouse);

// Batches & Ledger
router.get('/batches', authenticateToken, requirePermission('INVENTORY', 'VIEW'), InventoryController.getBatches);
router.get('/stock-ledger', authenticateToken, requirePermission('INVENTORY', 'VIEW'), InventoryController.getStockLedger);

// Adjustments & Transfers
router.post('/adjustment', authenticateToken, requirePermission('INVENTORY', 'EDIT'), InventoryController.adjustStock);
router.post('/transfer', authenticateToken, requirePermission('INVENTORY', 'EDIT'), InventoryController.transferStock);

export default router;
