import { Router } from 'express';
import { OrderController } from './order.controller';
import { OrderAnalyticsController } from './order-analytics.controller';
import { authenticateToken } from '../../middleware/auth.middleware';
import { requirePermission } from '../../middleware/rbac.middleware';

const router = Router();

// All routes require authentication
router.use(authenticateToken);

// Helpers
router.get('/customers', requirePermission('ORDERS', 'VIEW'), OrderController.getCustomers);
router.get('/employees', requirePermission('ORDERS', 'VIEW'), OrderController.getEmployees);
router.get('/company-profile', requirePermission('ORDERS', 'VIEW'), OrderController.getCompany);

// Metrics & Legacy KPI
router.get('/dashboard-metrics', requirePermission('ORDERS', 'VIEW'), OrderController.getDashboardMetrics);

// ==========================================
// ADVANCED ORDER ANALYTICS DASHBOARD APIS
// ==========================================
router.get('/analytics/summary', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.getSummary);
router.get('/analytics/trends', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.getMonthlyTrends);
router.get('/analytics/status-distribution', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.getStatusDistribution);
router.get('/analytics/top-products', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.getTopProducts);
router.get('/analytics/top-customers', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.getTopCustomers);
router.get('/analytics/employee-performance', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.getEmployeePerformance);
router.get('/analytics/pending', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.getPendingOrders);
router.get('/analytics/overdue', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.getOverdueOrders);
router.get('/analytics/upcoming-deliveries', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.getUpcomingDeliveries);
router.get('/analytics/cancellations', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.getCancellationAnalysis);
router.get('/analytics/recent', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.getRecentOrders);
router.get('/analytics/export', requirePermission('ORDERS', 'VIEW'), OrderAnalyticsController.exportAnalyticsToExcel);

// Order CRUD & Queries
router.get('/', requirePermission('ORDERS', 'VIEW'), OrderController.getOrders);
router.post('/', requirePermission('ORDERS', 'CREATE'), OrderController.createOrder);
router.get('/:id', requirePermission('ORDERS', 'VIEW'), OrderController.getOrderById);
router.put('/:id', requirePermission('ORDERS', 'EDIT'), OrderController.updateOrder);

// Status Transitions & Workflows
router.patch('/:id/status', requirePermission('ORDERS', 'EDIT'), OrderController.updateOrderStatus);
router.post('/:id/approve', requirePermission('ORDERS', 'APPROVE'), OrderController.approveOrder);
router.post('/:id/reject', requirePermission('ORDERS', 'APPROVE'), OrderController.rejectOrder);
router.post('/:id/cancel', requirePermission('ORDERS', 'DELETE'), OrderController.cancelOrder);

// Payments against Order
router.post('/:id/payments', requirePermission('ORDERS', 'EDIT'), OrderController.recordPayment);

// Activities & Documents
router.get('/:id/activities', requirePermission('ORDERS', 'VIEW'), OrderController.getActivities);
router.get('/:id/documents', requirePermission('ORDERS', 'VIEW'), OrderController.getDocuments);
router.post('/:id/documents', requirePermission('ORDERS', 'EDIT'), OrderController.addDocument);

// PDF generation / print
router.get('/:id/pdf', requirePermission('ORDERS', 'VIEW'), OrderController.downloadPdf);

export default router;
