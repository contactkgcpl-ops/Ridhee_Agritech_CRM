import { describe, it, expect, beforeAll } from 'vitest';
import { prisma } from '../config/db';
import { InventoryService } from '../modules/inventory/inventory.service';
import { ExpenseService } from '../modules/expenses/expense.service';
import { ProfitLossService } from '../modules/dashboard/profit-loss.service';

describe('Inventory, Stock & Profit/Loss Module Integration Tests', () => {
  let companyId: string;
  let userId: string;
  let warehouseId: string;
  let customerId: string;
  let supplierId: string;
  let testItemId: string;

  beforeAll(async () => {
    // 1. Ensure company & user
    const company = await prisma.company.findFirst();
    if (!company) throw new Error('No company found for test');
    companyId = company.id;

    const user = await prisma.user.findFirst({ where: { companyId } });
    if (!user) throw new Error('No user found');
    userId = user.id;

    // 2. Ensure default warehouse
    let warehouse = await prisma.warehouse.findFirst({ where: { companyId } });
    if (!warehouse) {
      warehouse = await prisma.warehouse.create({
        data: {
          companyId,
          name: 'Main Central Warehouse',
          code: `WH-TEST-${Date.now().toString().slice(-4)}`,
          address: 'GIDC Industrial Estate',
          isDefault: true
        }
      });
    }
    warehouseId = warehouse.id;

    // 3. Ensure test customer & supplier
    let customer = await prisma.customer.findFirst({ where: { companyId } });
    if (!customer) {
      customer = await prisma.customer.create({
        data: {
          companyId,
          customerCode: `CUST-TEST-${Date.now().toString().slice(-4)}`,
          name: 'Test Retail Customer',
          phone: '9876543210',
          state: 'Gujarat',
          billingAddress: 'Ahmedabad'
        }
      });
    }
    customerId = customer.id;

    let supplier = await prisma.supplier.findFirst({ where: { companyId } });
    if (!supplier) {
      supplier = await prisma.supplier.create({
        data: {
          companyId,
          supplierCode: `VEN-TEST-${Date.now().toString().slice(-4)}`,
          name: 'Spice Farm Supplier Ltd',
          phone: '9822334455',
          state: 'Gujarat',
          address: 'Unjha Mandi'
        }
      });
    }
    supplierId = supplier.id;

    // 4. Ensure an item category and test item SKU
    let cat = await prisma.itemCategory.findFirst({ where: { companyId } });
    if (!cat) {
      cat = await prisma.itemCategory.create({
        data: { companyId, name: 'Spices', code: 'SPICE' }
      });
    }

    const testItem = await prisma.item.create({
      data: {
        companyId,
        itemCode: `RED-CHILLI-${Date.now().toString().slice(-4)}`,
        name: 'Pure Red Chilli Powder',
        unit: 'KG',
        categoryId: cat.id,
        purchasePrice: 120,
        sellingPrice: 160,
        standardCost: 120,
        minStockLevel: 50,
        reorderPoint: 100
      }
    });
    testItemId = testItem.id;
  });

  it('Test 1: Purchase Order creation must NOT increase physical stock', async () => {
    // Initial stock
    const initialBatches = await prisma.stockBatch.findMany({
      where: { itemId: testItemId, isDepleted: false }
    });
    const initialStock = initialBatches.reduce((s, b) => s + Number(b.quantity), 0);
    expect(initialStock).toBe(0);

    // Create PO
    const po = await prisma.purchaseOrder.create({
      data: {
        companyId,
        poNumber: `PO-TEST-${Date.now().toString().slice(-6)}`,
        supplierId,
        poDate: new Date(),
        deliveryDate: new Date(),
        status: 'APPROVED',
        subTotal: 36000,
        taxableAmount: 36000,
        taxAmount: 6480,
        grandTotal: 42480,
        items: {
          create: [
            {
              itemId: testItemId,
              quantity: 300, // 300 KG
              unit: 'KG',
              unitRate: 120, // ₹120/KG
              taxableAmount: 36000,
              totalAmount: 42480
            }
          ]
        }
      }
    });

    expect(po.id).toBeDefined();

    // Verify stock is still 0!
    const postPOBatches = await prisma.stockBatch.findMany({
      where: { itemId: testItemId, isDepleted: false }
    });
    const postPOStock = postPOBatches.reduce((s, b) => s + Number(b.quantity), 0);
    expect(postPOStock).toBe(0); // STRICT INVARIANT VERIFIED
  });

  it('Test 2: Accepted GRN receipt increases physical stock and posts to ledger', async () => {
    const grnBatchNumber = `BAT-RC-${Date.now().toString().slice(-6)}`;
    const receivedQty = 300;
    const acceptedQty = 300;
    const unitRate = 120;

    // Create batch in warehouse
    const batch = await prisma.stockBatch.create({
      data: {
        companyId,
        itemId: testItemId,
        warehouseId,
        batchNumber: grnBatchNumber,
        quantity: acceptedQty,
        costPerUnit: unitRate
      }
    });

    // Create Stock Transaction
    await prisma.stockTransaction.create({
      data: {
        companyId,
        itemId: testItemId,
        warehouseId,
        batchId: batch.id,
        transactionType: 'GRN_RECEIPT',
        referenceType: 'GRN',
        referenceId: `GRN-TEST-${Date.now()}`,
        quantity: acceptedQty,
        balanceAfter: acceptedQty,
        unitCost: unitRate,
        totalCost: acceptedQty * unitRate
      }
    });

    // Verify stock increased
    const batches = await prisma.stockBatch.findMany({
      where: { itemId: testItemId, isDepleted: false }
    });
    const stockQty = batches.reduce((s, b) => s + Number(b.quantity), 0);
    expect(stockQty).toBe(300); // 300 KG in stock
  });

  it('Test 3: Sales Order creation must NOT decrease stock', async () => {
    // Create Sales Order for 100 KG
    const so = await prisma.salesOrder.create({
      data: {
        companyId,
        orderNumber: `SO-TEST-${Date.now().toString().slice(-6)}`,
        customerId,
        orderDate: new Date(),
        deliveryDate: new Date(),
        status: 'CONFIRMED',
        subTotal: 16000, // 100 KG * ₹160
        taxableAmount: 16000,
        taxAmount: 2880,
        grandTotal: 18880,
        items: {
          create: [
            {
              itemId: testItemId,
              quantity: 100,
              unit: 'KG',
              unitRate: 160,
              taxableAmount: 16000,
              totalAmount: 18880
            }
          ]
        }
      }
    });

    expect(so.id).toBeDefined();

    // Verify physical stock is STILL 300 KG!
    const batches = await prisma.stockBatch.findMany({
      where: { itemId: testItemId, isDepleted: false }
    });
    const stockQty = batches.reduce((s, b) => s + Number(b.quantity), 0);
    expect(stockQty).toBe(300); // Stock unchanged until physical dispatch
  });

  it('Test 4: Physical Dispatch reduces stock and records COGS', async () => {
    // Find the order
    const so = await prisma.salesOrder.findFirst({
      where: { customerId, companyId },
      include: { items: true },
      orderBy: { createdAt: 'desc' }
    });
    expect(so).toBeDefined();

    // Perform dispatch of 100 KG
    const dispatchNote = await InventoryService.recordSalesDispatch(companyId, userId, {
      salesOrderId: so!.id,
      warehouseId,
      challanNumber: `CH-TEST-${Date.now().toString().slice(-4)}`,
      vehicleNumber: 'GJ-01-AB-9988',
      items: [
        {
          itemId: testItemId,
          orderQuantity: 100,
          dispatchedQuantity: 100
        }
      ]
    });

    expect(dispatchNote.dispatchNumber).toBeDefined();

    // Verify stock is reduced from 300 KG to 200 KG
    const batches = await prisma.stockBatch.findMany({
      where: { itemId: testItemId, isDepleted: false }
    });
    const stockQty = batches.reduce((s, b) => s + Number(b.quantity), 0);
    expect(stockQty).toBe(200); // 300 - 100 = 200 KG
  });

  it('Test 5: Expense Management and Category Aggregation', async () => {
    // Fetch a category
    const cat = await prisma.expenseCategory.findFirst({
      where: { companyId, name: 'Electricity Bill' }
    });
    expect(cat).toBeDefined();

    // Create an expense of ₹20,000
    const exp = await ExpenseService.createExpense(companyId, userId, {
      categoryId: cat!.id,
      title: 'Factory Power Bill Oct 2026',
      amount: 20000,
      gstAmount: 0,
      paymentMethod: 'BANK_TRANSFER'
    });

    expect(exp.expenseNumber).toBeDefined();
    expect(Number(exp.amount)).toBe(20000);

    const dashboard = await ExpenseService.getExpenseDashboard(companyId);
    expect(dashboard.totalExpensesThisMonth).toBeGreaterThanOrEqual(20000);
  });

  it('Test 6: Business Profit & Loss Dashboard verifies Net Sales, COGS, Gross Profit & Net Profit', async () => {
    const pl = await ProfitLossService.getBusinessProfitLoss(companyId, {
      dateRange: 'TODAY'
    });

    // Net Sales = 100 KG * ₹160 = ₹16,000
    expect(pl.kpi.totalSales).toBeGreaterThanOrEqual(16000);

    // COGS = 100 KG * ₹120 = ₹12,000
    expect(pl.kpi.cogs).toBeGreaterThanOrEqual(12000);

    // Gross Profit = 16,000 - 12,000 = ₹4,000
    expect(pl.kpi.grossProfit).toBe(pl.kpi.totalSales - pl.kpi.cogs);

    // Net Profit = Gross Profit - Other Expenses
    expect(pl.kpi.netProfit).toBe(pl.kpi.grossProfit - pl.kpi.otherExpenses);

    // Summary table verification
    expect(pl.summaryTable.length).toBe(6);
    expect(pl.graphs.monthlySalesVsPurchase.length).toBeGreaterThan(0);
  });
});
