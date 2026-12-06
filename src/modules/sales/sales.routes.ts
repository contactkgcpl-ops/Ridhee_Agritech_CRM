import { Router } from 'express';
import { SalesController } from './sales.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

// Orders
router.get('/orders', authenticateToken, requirePermission('SALES', 'VIEW'), SalesController.getOrders);
router.post('/orders', authenticateToken, requirePermission('SALES', 'CREATE'), SalesController.createOrder);
router.get('/orders/:id', authenticateToken, requirePermission('SALES', 'VIEW'), SalesController.getOrderById);
router.get('/orders/:id/inventory-check', authenticateToken, requirePermission('SALES', 'VIEW'), SalesController.checkOrderInventory);
router.put('/orders/:id/status', authenticateToken, requirePermission('SALES', 'APPROVE'), SalesController.updateOrderStatus);

// Invoices
router.get('/invoices', authenticateToken, requirePermission('SALES', 'VIEW'), SalesController.getInvoices);
router.post('/invoices', authenticateToken, requirePermission('SALES', 'CREATE'), SalesController.createInvoice);

// Payments
router.post('/payments', authenticateToken, requirePermission('FINANCE', 'CREATE'), SalesController.recordPayment);

export default router;

