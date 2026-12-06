import { prisma } from '../../config/db';

export class DashboardService {
  static getDateRange(filter?: string): { startDate: Date; endDate: Date } | null {
    if (!filter || filter === 'all') return null;

    const now = new Date();
    const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    let startDate = new Date();

    if (filter === 'today') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    } else if (filter === 'this_week') {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Monday
      startDate = new Date(now.setDate(diff));
      startDate.setHours(0, 0, 0, 0);
    } else if (filter === 'this_month') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    } else if (filter === 'this_year') {
      // Indian Financial Year: April 1st
      const currentMonth = now.getMonth() + 1;
      const startYear = currentMonth >= 4 ? now.getFullYear() : now.getFullYear() - 1;
      startDate = new Date(startYear, 3, 1, 0, 0, 0, 0);
    }

    return { startDate, endDate };
  }

  static async getSummary(companyId: string, filter?: string) {
    const dateRange = this.getDateRange(filter);
    const dateWhere = dateRange ? { gte: dateRange.startDate, lte: dateRange.endDate } : undefined;

    // 1. KPI Aggregations from actual database records
    const customersCount = await prisma.customer.count({ where: { companyId, isActive: true } });
    const suppliersCount = await prisma.supplier.count({ where: { companyId, isActive: true } });

    // Sales Orders
    const salesOrderWhere: any = { companyId };
    if (dateWhere) salesOrderWhere.orderDate = dateWhere;
    const salesOrders = await prisma.salesOrder.findMany({
      where: salesOrderWhere,
      select: { grandTotal: true, status: true, orderDate: true }
    });
    const totalSales = salesOrders.reduce((sum, o) => sum + Number(o.grandTotal), 0);
    const pendingSalesOrders = salesOrders.filter(o => ['DRAFT', 'PENDING_APPROVAL', 'CONFIRMED', 'MATERIAL_PENDING'].includes(o.status)).length;

    // Purchase Orders
    const purchaseOrderWhere: any = { companyId };
    if (dateWhere) purchaseOrderWhere.poDate = dateWhere;
    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where: purchaseOrderWhere,
      select: { grandTotal: true, status: true, poDate: true }
    });
    const totalPurchase = purchaseOrders.reduce((sum, p) => sum + Number(p.grandTotal), 0);
    const pendingPurchaseOrders = purchaseOrders.filter(p => ['DRAFT', 'PENDING_APPROVAL', 'APPROVED'].includes(p.status)).length;

    // Invoices & Payments (Revenue)
    const salesInvoiceWhere: any = { companyId, status: 'POSTED' };
    if (dateWhere) salesInvoiceWhere.invoiceDate = dateWhere;
    const salesInvoices = await prisma.salesInvoice.findMany({
      where: salesInvoiceWhere,
      select: { grandTotal: true, paidAmount: true, balanceAmount: true }
    });
    const totalRevenue = salesInvoices.reduce((sum, inv) => sum + Number(inv.paidAmount), 0);

    // Total Expenses calculated from actual General Ledger Expense accounts
    const expenseAccounts = await prisma.account.findMany({
      where: { companyId, accountType: 'EXPENSE', isActive: true },
      select: { currentBalance: true }
    });
    const totalExpenses = expenseAccounts.reduce((sum, a) => sum + Math.abs(Number(a.currentBalance)), 0);

    // Inventory Value
    const stockBatches = await prisma.stockBatch.findMany({
      where: { companyId, isDepleted: false },
      select: { quantity: true, costPerUnit: true }
    });
    const totalInventoryValue = stockBatches.reduce(
      (sum, b) => sum + Number(b.quantity) * Number(b.costPerUnit),
      0
    );

    // Low stock items
    const allItems = await prisma.item.findMany({
      where: { companyId, isActive: true },
      include: {
        batches: {
          where: { isDepleted: false },
          select: { quantity: true }
        }
      }
    });

    const lowStockItems = allItems.filter(item => {
      const currentStock = item.batches.reduce((sum, b) => sum + Number(b.quantity), 0);
      return currentStock <= Number(item.minStockLevel);
    });

    // Production Orders
    const prodOrderWhere: any = { companyId };
    if (dateWhere) prodOrderWhere.createdAt = dateWhere;
    const productionOrders = await prisma.productionOrder.findMany({
      where: prodOrderWhere,
      select: { status: true, plannedQuantity: true, completedQuantity: true, createdAt: true }
    });
    const totalProduction = productionOrders.filter(p => p.status === 'COMPLETED').length;
    const productionInProgress = productionOrders.filter(p => ['APPROVED', 'MATERIAL_ISSUED', 'IN_PROGRESS', 'QC_PENDING'].includes(p.status)).length;

    // Dynamic Monthly Comparison (Last 6 Months from real database records)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const now = new Date();
    const monthlyComparison = [];

    // All sales and purchases across the last 6 months
    const allSales = await prisma.salesOrder.findMany({
      where: { companyId },
      select: { grandTotal: true, orderDate: true }
    });
    const allPurchases = await prisma.purchaseOrder.findMany({
      where: { companyId },
      select: { grandTotal: true, poDate: true }
    });
    const allProd = await prisma.productionOrder.findMany({
      where: { companyId, status: 'COMPLETED' },
      select: { completedQuantity: true, actualEndDate: true }
    });

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const mIdx = d.getMonth();
      const yr = d.getFullYear();
      const mLabel = monthNames[mIdx];

      const mSales = allSales
        .filter(s => {
          const sd = new Date(s.orderDate);
          return sd.getMonth() === mIdx && sd.getFullYear() === yr;
        })
        .reduce((sum, s) => sum + Number(s.grandTotal), 0);

      const mPurchases = allPurchases
        .filter(p => {
          const pd = new Date(p.poDate);
          return pd.getMonth() === mIdx && pd.getFullYear() === yr;
        })
        .reduce((sum, p) => sum + Number(p.grandTotal), 0);

      const mProduction = allProd
        .filter(pr => {
          const prd = pr.actualEndDate ? new Date(pr.actualEndDate) : null;
          return prd && prd.getMonth() === mIdx && prd.getFullYear() === yr;
        })
        .reduce((sum, pr) => sum + Number(pr.completedQuantity), 0);

      monthlyComparison.push({
        month: mLabel,
        sales: mSales,
        purchase: mPurchases,
        production: mProduction
      });
    }

    // Recent Activities
    const recentActivities = await prisma.activityLog.findMany({
      where: { companyId },
      take: 8,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { firstName: true, lastName: true } }
      }
    });

    // Recent Orders
    const recentOrders = await prisma.salesOrder.findMany({
      where: { companyId },
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { customer: { select: { name: true } } }
    });

    return {
      kpi: {
        totalSales,
        totalPurchase,
        totalRevenue,
        totalExpenses,
        totalCustomers: customersCount,
        totalSuppliers: suppliersCount,
        totalInventoryValue,
        totalProduction,
        pendingSalesOrders,
        pendingPurchaseOrders,
        productionInProgress,
        lowStockCount: lowStockItems.length
      },
      monthlyComparison,
      lowStockAlerts: lowStockItems.slice(0, 5).map(item => ({
        id: item.id,
        code: item.itemCode,
        name: item.name,
        minLevel: Number(item.minStockLevel),
        currentStock: item.batches.reduce((sum, b) => sum + Number(b.quantity), 0),
        unit: item.unit
      })),
      recentActivities: recentActivities.map(a => ({
        id: a.id,
        module: a.module,
        action: a.action,
        userName: a.user ? `${a.user.firstName} ${a.user.lastName}` : 'System',
        createdAt: a.createdAt
      })),
      recentOrders: recentOrders.map(o => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customerName: o.customer.name,
        grandTotal: Number(o.grandTotal),
        status: o.status,
        orderDate: o.orderDate
      }))
    };
  }
}
