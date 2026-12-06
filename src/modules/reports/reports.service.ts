import { prisma } from '../../config/db';
import ExcelJS from 'exceljs';

export class ReportsService {
  static async getSalesSummary(companyId: string) {
    const orders = await prisma.salesOrder.findMany({
      where: { companyId },
      include: {
        customer: { select: { name: true, state: true } },
        items: { include: { item: { select: { itemCode: true, name: true } } } }
      },
      orderBy: { orderDate: 'desc' }
    });

    return orders.map(o => ({
      orderNumber: o.orderNumber,
      orderDate: o.orderDate,
      customerName: o.customer.name,
      subTotal: Number(o.subTotal),
      taxAmount: Number(o.taxAmount),
      grandTotal: Number(o.grandTotal),
      status: o.status,
      itemsCount: o.items.length
    }));
  }

  static async getPurchaseSummary(companyId: string) {
    const orders = await prisma.purchaseOrder.findMany({
      where: { companyId },
      include: {
        supplier: { select: { name: true } },
        items: { include: { item: { select: { itemCode: true, name: true } } } }
      },
      orderBy: { poDate: 'desc' }
    });

    return orders.map(p => ({
      poNumber: p.poNumber,
      poDate: p.poDate,
      supplierName: p.supplier.name,
      subTotal: Number(p.subTotal),
      taxAmount: Number(p.taxAmount),
      grandTotal: Number(p.grandTotal),
      status: p.status,
      itemsCount: p.items.length
    }));
  }

  static async getStockValuation(companyId: string) {
    const items = await prisma.item.findMany({
      where: { companyId, isActive: true },
      include: {
        category: true,
        batches: { where: { isDepleted: false }, include: { warehouse: true } }
      }
    });

    return items.map(it => {
      const totalQty = it.batches.reduce((sum, b) => sum + Number(b.quantity), 0);
      const totalVal = it.batches.reduce((sum, b) => sum + (Number(b.quantity) * Number(b.costPerUnit)), 0);

      return {
        itemCode: it.itemCode,
        name: it.name,
        category: it.category.name,
        unit: it.unit,
        totalQuantity: totalQty,
        standardCost: Number(it.standardCost),
        totalValuation: totalVal,
        activeBatches: it.batches.length
      };
    });
  }

  // Export any tabular report as an Excel Workbook
  static async generateExcelWorkbook(sheetName: string, columns: { header: string; key: string; width: number }[], rows: any[]) {
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Enterprise ERP System';
    workbook.created = new Date();

    const sheet = workbook.addWorksheet(sheetName);

    sheet.columns = columns;

    // Header styling
    sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
    sheet.getRow(1).fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E40AF' } // Brand blue
    };

    rows.forEach(row => {
      sheet.addRow(row);
    });

    return workbook;
  }
}

