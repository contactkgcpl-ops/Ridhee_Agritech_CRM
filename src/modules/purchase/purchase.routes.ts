import { Router } from 'express';
import { PurchaseController } from './purchase.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

router.use(authenticateToken);

// ==========================================
// 1. DASHBOARD & ANALYTICS
// ==========================================
router.get('/analytics', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getDashboardAnalytics);
router.get('/dashboard', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getDashboardAnalytics);

// ==========================================
// 2. VENDORS / SUPPLIERS
// ==========================================
router.get('/vendors', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getVendors);
router.get('/suppliers', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getVendors);
router.get('/vendors/:id', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getVendorById);
router.get('/suppliers/:id', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getVendorById);
router.post('/vendors', requirePermission('PURCHASE', 'CREATE'), PurchaseController.createVendor);
router.post('/suppliers', requirePermission('PURCHASE', 'CREATE'), PurchaseController.createVendor);
router.put('/vendors/:id', requirePermission('PURCHASE', 'EDIT'), PurchaseController.updateVendor);
router.put('/suppliers/:id', requirePermission('PURCHASE', 'EDIT'), PurchaseController.updateVendor);
router.patch('/vendors/:id/status', requirePermission('PURCHASE', 'EDIT'), PurchaseController.updateVendorStatus);
router.patch('/suppliers/:id/status', requirePermission('PURCHASE', 'EDIT'), PurchaseController.updateVendorStatus);

// ==========================================
// 3. VENDOR PRODUCTS & PRICES
// ==========================================
router.get('/vendor-products', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getVendorProducts);
router.post('/vendor-products', requirePermission('PURCHASE', 'CREATE'), PurchaseController.addVendorProduct);
router.put('/vendor-products/:id/price', requirePermission('PURCHASE', 'EDIT'), PurchaseController.updateVendorProductPrice);
router.patch('/vendor-products/:id/deactivate', requirePermission('PURCHASE', 'EDIT'), PurchaseController.deactivateVendorProduct);

// ==========================================
// 4. PURCHASE REQUISITIONS (PR)
// ==========================================
router.get('/requisitions', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getRequisitions);
router.get('/requisitions/:id', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getRequisitionById);
router.post('/requisitions', requirePermission('PURCHASE', 'CREATE'), PurchaseController.createRequisition);
router.put('/requisitions/:id/status', requirePermission('PURCHASE', 'APPROVE'), PurchaseController.updateRequisitionStatus);
router.post('/requisitions/:id/convert-to-po', requirePermission('PURCHASE', 'CREATE'), PurchaseController.convertRequisitionToPO);

// ==========================================
// 5. STOCK SHORTAGE & LOW-STOCK ALERTS
// ==========================================
router.get('/order-shortages', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getOrderMaterialRequirements);
router.get('/stock-alerts', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getStockShortageAlerts);
router.post('/requisitions/from-shortage', requirePermission('PURCHASE', 'CREATE'), PurchaseController.createRequisitionFromShortage);
router.post('/requisitions/from-shortages', requirePermission('PURCHASE', 'CREATE'), PurchaseController.createBulkRequisitionFromShortages);

// ==========================================
// 6. PURCHASE ORDERS (PO)
// ==========================================
router.get('/orders', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getOrders);
router.get('/orders/:id', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getOrderById);
router.post('/orders', requirePermission('PURCHASE', 'CREATE'), PurchaseController.createOrder);
router.patch('/orders/:id/status', requirePermission('PURCHASE', 'APPROVE'), PurchaseController.updateOrderStatus);

// ==========================================
// 7. GOODS RECEIPT NOTE (GRN)
// ==========================================
router.get('/grn', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getGRNs);
router.get('/grn/:id', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getGRNById);
router.post('/grn', requirePermission('PURCHASE', 'CREATE'), PurchaseController.createAndApproveGRN);

// ==========================================
// 8. QUALITY INSPECTION
// ==========================================
router.get('/inspections', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getInspections);
router.post('/inspections', requirePermission('PURCHASE', 'CREATE'), PurchaseController.createInspection);

// ==========================================
// 9. PURCHASE RETURNS & PHYSICAL DISPATCH
// ==========================================
router.get('/returns', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getReturns);
router.get('/returns/:id', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getReturnById);
router.post('/returns', requirePermission('PURCHASE', 'CREATE'), PurchaseController.createReturn);
router.post('/returns/:id/dispatch', requirePermission('PURCHASE', 'EDIT'), PurchaseController.approveAndDispatchReturn);

// ==========================================
// 10. VENDOR REFUNDS & SETTLEMENTS
// ==========================================
router.get('/refunds', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getRefunds);
router.post('/refunds', requirePermission('PURCHASE', 'CREATE'), PurchaseController.recordRefund);

// ==========================================
// 11. PURCHASE REPORTS
// ==========================================
router.get('/reports/:reportType', requirePermission('PURCHASE', 'VIEW'), PurchaseController.getPurchaseReports);

export default router;
