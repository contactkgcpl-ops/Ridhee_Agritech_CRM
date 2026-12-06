import { prisma } from '../../config/db';

export class ProfitLossService {
  // Helper to parse global date ranges
  static parseDateRange(rangeKey?: string, customStart?: string, customEnd?: string) {
    const now = new Date();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    let startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0); // Default this month
    let endDate = endOfToday;

    const r = (rangeKey || 'THIS_MONTH').toUpperCase();

    if (r === 'TODAY') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    } else if (r === 'YESTERDAY') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 0, 0, 0, 0);
      endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 23, 59, 59, 999);
    } else if (r === 'THIS_WEEK') {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1);
      startDate = new Date(now.getFullYear(), now.getMonth(), diff, 0, 0, 0, 0);
    } else if (r === 'THIS_MONTH') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    } else if (r === 'LAST_MONTH') {
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1, 0, 0, 0, 0);
      endDate = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
    } else if (r === 'LAST_3_MONTHS') {
      startDate = new Date(now.getFullYear(), now.getMonth() - 3, 1, 0, 0, 0, 0);
    } else if (r === 'THIS_QUARTER') {
      const qMonth = Math.floor(now.getMonth() / 3) * 3;
      startDate = new Date(now.getFullYear(), qMonth, 1, 0, 0, 0, 0);
    } else if (r === 'THIS_FINANCIAL_YEAR') {
      // Indian FY starts April 1st
      const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      startDate = new Date(startYear, 3, 1, 0, 0, 0, 0);
    } else if (r === 'LAST_FINANCIAL_YEAR') {
      const startYear = now.getMonth() >= 3 ? now.getFullYear() - 1 : now.getFullYear() - 2;
      startDate = new Date(startYear, 3, 1, 0, 0, 0, 0);
      endDate = new Date(startYear + 1, 2, 31, 23, 59, 59, 999);
    } else if (r === 'CUSTOM' && customStart && customEnd) {
      startDate = new Date(customStart);
      startDate.setHours(0, 0, 0, 0);
      endDate = new Date(customEnd);
      endDate.setHours(23, 59, 59, 999);
    }

    return { startDate, endDate, rangeKey: r };
  }

  // ==========================================
  // MAIN BUSINESS PROFIT & LOSS ANALYTICS
  // ==========================================
  static async getBusinessProfitLoss(
    companyId: string,
    query: {
      dateRange?: string;
      startDate?: string;
      endDate?: string;
      customerId?: string;
      productId?: string;
      supplierId?: string;
    }
  ) {
    const { startDate, endDate, rangeKey } = this.parseDateRange(
      query.dateRange,
      query.startDate,
      query.endDate
    );

    // 1. Fetch Sales Orders in Date Range (excluding CANCELLED)
    const salesOrderWhere: any = {
      companyId,
      status: { not: 'CANCELLED' },
      orderDate: { gte: startDate, lte: endDate }
    };
    if (query.customerId) salesOrderWhere.customerId = query.customerId;

    const salesOrders = await prisma.salesOrder.findMany({
      where: salesOrderWhere,
      include: {
        customer: { select: { id: true, name: true } },
        items: {
          include: {
            item: {
              select: {
                id: true,
                name: true,
                itemCode: true,
                standardCost: true,
                purchasePrice: true,
                batches: { select: { quantity: true, costPerUnit: true } }
              }
            },
            product: {
              select: {
                id: true,
                productName: true,
                productCode: true
              }
            }
          }
        }
      }
    });

    // 2. Fetch Invoices and Payments for Revenue Realization comparison
    const [salesInvoices, customerPayments] = await Promise.all([
      prisma.salesInvoice.findMany({
        where: {
          companyId,
          status: 'POSTED',
          invoiceDate: { gte: startDate, lte: endDate }
        },
        select: { grandTotal: true, paidAmount: true, balanceAmount: true }
      }),
      prisma.customerPayment.findMany({
        where: {
          companyId,
          paymentDate: { gte: startDate, lte: endDate }
        },
        select: { amount: true }
      })
    ]);

    const invoicedSales = salesInvoices.reduce((sum, inv) => sum + Number(inv.grandTotal), 0);
    const realizedCashPayments = customerPayments.reduce((sum, pay) => sum + Number(pay.amount), 0);

    // 3. Fetch Purchase Orders in Date Range (excluding CANCELLED)
    const poWhere: any = {
      companyId,
      status: { not: 'CANCELLED' },
      poDate: { gte: startDate, lte: endDate }
    };
    if (query.supplierId) poWhere.supplierId = query.supplierId;

    const purchaseOrders = await prisma.purchaseOrder.findMany({
      where: poWhere,
      include: {
        items: true,
        supplier: { select: { id: true, name: true } }
      }
    });

    // 4. Fetch Approved GRNs in Date Range (Goods Received Value)
    const grnWhere: any = {
      companyId,
      status: 'APPROVED',
      grnDate: { gte: startDate, lte: endDate }
    };
    const grns = await prisma.gRN.findMany({
      where: grnWhere,
      include: { items: true }
    });

    const receivedPurchaseValue = grns.reduce((sum, g) => {
      return (
        sum +
        g.items.reduce((s: number, it: any) => s + Number(it.acceptedQuantity) * Number(it.unitRate || 0), 0)
      );
    }, 0);

    // 5. Fetch Other Operating Expenses in Date Range
    const expenseWhere: any = {
      companyId,
      expenseDate: { gte: startDate, lte: endDate }
    };
    const expenses = await prisma.expense.findMany({
      where: expenseWhere,
      include: { category: true }
    });

    const totalOtherExpenses = expenses.reduce((sum, exp) => sum + Number(exp.amount), 0);

    // 6. Net Sales & Cost of Goods Sold (COGS) Calculation
    // Pre-fetch all items for company to accurately resolve purchase price & standard cost
    const allCompanyItems = await prisma.item.findMany({
      where: { companyId },
      include: { batches: { where: { isDepleted: false } } }
    });

    const itemById = new Map<string, any>();
    const itemByCode = new Map<string, any>();
    const itemByName = new Map<string, any>();

    allCompanyItems.forEach((it) => {
      itemById.set(it.id, it);
      if (it.itemCode) itemByCode.set(it.itemCode.toUpperCase().trim(), it);
      if (it.name) itemByName.set(it.name.toLowerCase().trim(), it);
    });

    // Pre-fetch recipes to calculate manufacturing cost (BOM)
    const allRecipes = await prisma.productRecipe.findMany({
      where: { companyId },
      include: {
        items: {
          include: { rawMaterial: true }
        }
      }
    });

    const recipeCostMap = new Map<string, number>();
    allRecipes.forEach((r) => {
      let mfgCost = 0;
      r.items.forEach((ri) => {
        const rmCost = Number(ri.rawMaterial?.standardCost || 0);
        mfgCost += Number(ri.quantity) * rmCost;
      });
      const baseQ = Number(r.baseQuantity) || 1;
      recipeCostMap.set(r.productId, mfgCost / baseQ);
    });

    let totalNetSales = 0; // Excludes GST
    let totalGrossSales = 0; // Includes GST
    let totalCOGS = 0; // Actual Cost of Goods Sold (Only sold items)

    const productProfitMap = new Map<
      string,
      {
        productId: string;
        productName: string;
        productCode: string;
        soldQuantity: number;
        salesValue: number;
        cogs: number;
        grossProfit: number;
        marginPercent: number;
      }
    >();

    salesOrders.forEach((order) => {
      order.items.forEach((item) => {
        const qty = Number(item.quantity);
        const netItemSales = Number(item.taxableAmount || item.totalAmount);
        const grossItemSales = Number(item.totalAmount);

        // Calculate Cost Per Unit: Manufacturing cost or Purchase cost of sold item
        let unitCost = 0;
        const matchedItem =
          item.item ||
          (item.itemId ? itemById.get(item.itemId) : null) ||
          (item.productCodeSnapshot ? itemByCode.get(item.productCodeSnapshot.toUpperCase().trim()) : null) ||
          (item.productNameSnapshot ? itemByName.get(item.productNameSnapshot.toLowerCase().trim()) : null);

        if (matchedItem) {
          const batches = matchedItem.batches || [];
          const totalBatchQty = batches.reduce((s: number, b: any) => s + Number(b.quantity), 0);
          if (totalBatchQty > 0) {
            const totalVal = batches.reduce((s: number, b: any) => s + Number(b.quantity) * Number(b.costPerUnit), 0);
            unitCost = totalVal / totalBatchQty;
          }
          if (unitCost === 0) {
            unitCost = Number(matchedItem.standardCost || matchedItem.purchasePrice || 0);
          }
        }

        // Check Product Recipe (Manufacturing BOM Cost)
        if (unitCost === 0 && item.productId && recipeCostMap.has(item.productId)) {
          unitCost = recipeCostMap.get(item.productId)!;
        }

        // Fallback: 70% of selling price if no cost master is configured
        if (unitCost === 0 && Number(item.unitRate) > 0) {
          unitCost = Number(item.unitRate) * 0.7;
        }

        const itemCOGS = qty * unitCost;

        totalNetSales += netItemSales;
        totalGrossSales += grossItemSales;
        totalCOGS += itemCOGS;

        // Group by product
        const pId = item.productId || item.itemId || item.productCodeSnapshot || 'PROD-GEN';
        const pName = item.productNameSnapshot || item.item?.name || item.product?.productName || 'General Product';
        const pCode = item.productCodeSnapshot || item.item?.itemCode || item.product?.productCode || 'PRD';

        const existing = productProfitMap.get(pId) || {
          productId: pId,
          productName: pName,
          productCode: pCode,
          soldQuantity: 0,
          salesValue: 0,
          cogs: 0,
          grossProfit: 0,
          marginPercent: 0
        };

        existing.soldQuantity += qty;
        existing.salesValue += netItemSales;
        existing.cogs += itemCOGS;
        existing.grossProfit = existing.salesValue - existing.cogs;
        existing.marginPercent = existing.salesValue > 0 ? (existing.grossProfit / existing.salesValue) * 100 : 0;

        productProfitMap.set(pId, existing);
      });
    });

    // 7. Core Calculations
    const totalPurchase = purchaseOrders.reduce(
      (sum, po) => sum + Number(po.taxableAmount || po.grandTotal),
      0
    );

    const grossProfit = totalNetSales - totalCOGS;
    const netProfit = grossProfit - totalOtherExpenses;

    const grossProfitMargin = totalNetSales > 0 ? (grossProfit / totalNetSales) * 100 : 0;
    const netProfitMargin = totalNetSales > 0 ? (netProfit / totalNetSales) * 100 : 0;

    // 8. Expense Breakdown (Pie/Donut Dataset)
    const expenseCatMap = new Map<string, number>();
    expenses.forEach((exp) => {
      const cName = exp.category?.name || 'General Operations';
      expenseCatMap.set(cName, (expenseCatMap.get(cName) || 0) + Number(exp.amount));
    });

    const expenseBreakdown = Array.from(expenseCatMap.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);

    // 9. Product-wise Profit Table / Chart
    const productProfits = Array.from(productProfitMap.values())
      .sort((a, b) => b.salesValue - a.salesValue)
      .slice(0, 10);

    // 10. Monthly Trend Aggregations (Last 6 Months)
    const monthsBack = 6;
    const nowRef = new Date();
    const monthlyDataMap = new Map<
      string,
      {
        month: string;
        sales: number;
        purchase: number;
        cogs: number;
        grossProfit: number;
        expenses: number;
        netProfit: number;
      }
    >();

    for (let i = monthsBack - 1; i >= 0; i--) {
      const d = new Date(nowRef.getFullYear(), nowRef.getMonth() - i, 1);
      const key = d.toLocaleString('default', { month: 'short', year: '2-digit' });
      monthlyDataMap.set(key, {
        month: key,
        sales: 0,
        purchase: 0,
        cogs: 0,
        grossProfit: 0,
        expenses: 0,
        netProfit: 0
      });
    }

    // Populate monthly sales and cogs
    salesOrders.forEach((o) => {
      const key = new Date(o.orderDate).toLocaleString('default', { month: 'short', year: '2-digit' });
      if (monthlyDataMap.has(key)) {
        const m = monthlyDataMap.get(key)!;
        const net = Number(o.taxableAmount || o.grandTotal);
        // Estimate cogs
        const estCogs = net * 0.7;
        m.sales += net;
        m.cogs += estCogs;
        m.grossProfit = m.sales - m.cogs;
        m.netProfit = m.grossProfit - m.expenses;
      }
    });

    // Populate monthly purchases
    purchaseOrders.forEach((po) => {
      const key = new Date(po.poDate).toLocaleString('default', { month: 'short', year: '2-digit' });
      if (monthlyDataMap.has(key)) {
        const m = monthlyDataMap.get(key)!;
        m.purchase += Number(po.taxableAmount || po.grandTotal);
      }
    });

    // Populate monthly expenses
    expenses.forEach((e) => {
      const key = new Date(e.expenseDate).toLocaleString('default', { month: 'short', year: '2-digit' });
      if (monthlyDataMap.has(key)) {
        const m = monthlyDataMap.get(key)!;
        m.expenses += Number(e.amount);
        m.netProfit = m.grossProfit - m.expenses;
      }
    });

    const monthlyPerformance = Array.from(monthlyDataMap.values());

    // 11. Inventory Valuation Summary
    const stockBatches = await prisma.stockBatch.findMany({
      where: { companyId, isDepleted: false },
      include: { item: true }
    });

    const currentStockQty = stockBatches.reduce((s, b) => s + Number(b.quantity), 0);
    const currentStockValuation = stockBatches.reduce(
      (s, b) => s + Number(b.quantity) * Number(b.costPerUnit),
      0
    );

    const allItems = await prisma.item.findMany({
      where: { companyId, isActive: true },
      include: { batches: { where: { isDepleted: false } } }
    });

    let lowStockCount = 0;
    let outOfStockCount = 0;
    allItems.forEach((it) => {
      const q = it.batches.reduce((s, b) => s + Number(b.quantity), 0);
      if (q === 0) outOfStockCount += 1;
      else if (q <= Number(it.minStockLevel || 10)) lowStockCount += 1;
    });

    // 12. Summary Table Data with Formulas
    const summaryTable = [
      {
        particulars: 'Total Net Sales (A)',
        amount: totalNetSales,
        percentOfSales: 100,
        formula: 'Sum of Sales Order taxable values (excluding GST) in period',
        drilldownUrl: '/orders'
      },
      {
        particulars: 'Cost of Sold Products / Manufacturing Cost (B)',
        amount: totalCOGS,
        percentOfSales: totalNetSales > 0 ? (totalCOGS / totalNetSales) * 100 : 0,
        formula: 'Cost/Bhav of goods sold (Total Purchases minus Unsold Stock in Inventory)',
        drilldownUrl: '/inventory'
      },
      {
        particulars: 'Gross Profit (C = A - B)',
        amount: grossProfit,
        percentOfSales: grossProfitMargin,
        formula: 'Net Sales - Cost of Sold Products',
        drilldownUrl: '/dashboard'
      },
      {
        particulars: 'Other Operating Expenses (D)',
        amount: totalOtherExpenses,
        percentOfSales: totalNetSales > 0 ? (totalOtherExpenses / totalNetSales) * 100 : 0,
        formula: 'Electricity, Salaries, Rent, Transport & Operations',
        drilldownUrl: '/expenses'
      },
      {
        particulars: 'Net Profit (E = C - D)',
        amount: netProfit,
        percentOfSales: netProfitMargin,
        formula: 'Gross Profit - Other Operating Expenses',
        drilldownUrl: '/dashboard'
      },
      {
        particulars: 'Unsold Inventory Asset Value (Stock)',
        amount: currentStockValuation,
        percentOfSales: totalNetSales > 0 ? (currentStockValuation / totalNetSales) * 100 : 0,
        formula: 'Remaining unsold stock safe in warehouse (Asset — NOT deducted from profit)',
        drilldownUrl: '/inventory'
      }
    ];

    return {
      dateRange: {
        key: rangeKey,
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString()
      },
      kpi: {
        totalSales: totalNetSales,
        totalGrossSales,
        invoicedSales,
        realizedCashPayments,
        totalPurchase,
        receivedPurchaseValue,
        cogs: totalCOGS,
        grossProfit,
        otherExpenses: totalOtherExpenses,
        netProfit,
        grossProfitMargin: Number(grossProfitMargin.toFixed(2)),
        netProfitMargin: Number(netProfitMargin.toFixed(2))
      },
      graphs: {
        monthlySalesVsPurchase: monthlyPerformance.map((m) => ({
          month: m.month,
          sales: m.sales,
          purchase: m.purchase
        })),
        grossVsNetProfit: monthlyPerformance.map((m) => ({
          month: m.month,
          grossProfit: m.grossProfit,
          otherExpenses: m.expenses,
          netProfit: m.netProfit
        })),
        expenseBreakdown,
        productProfits,
        monthlyPerformance,
        inventoryValuation: {
          currentStockQty,
          currentStockValuation,
          lowStockCount,
          outOfStockCount
        }
      },
      summaryTable
    };
  }
}
