import { Router } from 'express';
import authRoutes from '../modules/auth/auth.routes';
import dashboardRoutes from '../modules/dashboard/dashboard.routes';
import crmRoutes from '../modules/crm/crm.routes';
import salesRoutes from '../modules/sales/sales.routes';
import purchaseRoutes from '../modules/purchase/purchase.routes';
import inventoryRoutes from '../modules/inventory/inventory.routes';
import productionRoutes from '../modules/production/production.routes';
import dispatchRoutes from '../modules/dispatch/dispatch.routes';
import financeRoutes from '../modules/finance/finance.routes';
import hrRoutes from '../modules/hr/hr.routes';
import reportsRoutes from '../modules/reports/reports.routes';
import commonRoutes from '../modules/common/common.routes';
import productRoutes from '../modules/products/product.routes';
import orderRoutes from '../modules/orders/order.routes';
import expenseRoutes from '../modules/expenses/expense.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/crm', crmRoutes);
router.use('/products', productRoutes);
router.use('/orders', orderRoutes);
router.use('/sales', salesRoutes);
router.use('/purchase', purchaseRoutes);
router.use('/purchases', purchaseRoutes);
router.use('/vendors', purchaseRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/expenses', expenseRoutes);
router.use('/production', productionRoutes);
router.use('/dispatch', dispatchRoutes);
router.use('/finance', financeRoutes);
router.use('/hr', hrRoutes);
router.use('/reports', reportsRoutes);
router.use('/common', commonRoutes);

export default router;

