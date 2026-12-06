import { Response, NextFunction } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { ReportsService } from './reports.service';

export class ReportsController {
  static async getSalesSummary(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ReportsService.getSalesSummary(req.user!.companyId);

      if (req.query.export === 'excel') {
        const columns = [
          { header: 'Order Number', key: 'orderNumber', width: 20 },
          { header: 'Order Date', key: 'orderDate', width: 15 },
          { header: 'Customer', key: 'customerName', width: 30 },
          { header: 'Sub Total (INR)', key: 'subTotal', width: 18 },
          { header: 'Tax Amount (INR)', key: 'taxAmount', width: 18 },
          { header: 'Grand Total (INR)', key: 'grandTotal', width: 18 },
          { header: 'Status', key: 'status', width: 15 }
        ];

        const workbook = await ReportsService.generateExcelWorkbook('Sales Summary', columns, data);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="Sales_Summary_Report.xlsx"');
        await workbook.xlsx.write(res);
        return res.end();
      }

      return res.json({ success: true, data });
    } catch (err) { next(err); }
  }

  static async getPurchaseSummary(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ReportsService.getPurchaseSummary(req.user!.companyId);

      if (req.query.export === 'excel') {
        const columns = [
          { header: 'PO Number', key: 'poNumber', width: 20 },
          { header: 'PO Date', key: 'poDate', width: 15 },
          { header: 'Supplier', key: 'supplierName', width: 30 },
          { header: 'Sub Total (INR)', key: 'subTotal', width: 18 },
          { header: 'Tax Amount (INR)', key: 'taxAmount', width: 18 },
          { header: 'Grand Total (INR)', key: 'grandTotal', width: 18 },
          { header: 'Status', key: 'status', width: 15 }
        ];

        const workbook = await ReportsService.generateExcelWorkbook('Purchase Summary', columns, data);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="Purchase_Summary_Report.xlsx"');
        await workbook.xlsx.write(res);
        return res.end();
      }

      return res.json({ success: true, data });
    } catch (err) { next(err); }
  }

  static async getStockValuation(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const data = await ReportsService.getStockValuation(req.user!.companyId);

      if (req.query.export === 'excel') {
        const columns = [
          { header: 'SKU Code', key: 'itemCode', width: 18 },
          { header: 'Item Name', key: 'name', width: 35 },
          { header: 'Category', key: 'category', width: 20 },
          { header: 'Unit', key: 'unit', width: 10 },
          { header: 'Total Quantity', key: 'totalQuantity', width: 15 },
          { header: 'Standard Cost (INR)', key: 'standardCost', width: 18 },
          { header: 'Total Valuation (INR)', key: 'totalValuation', width: 22 }
        ];

        const workbook = await ReportsService.generateExcelWorkbook('Stock Valuation', columns, data);
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename="Stock_Valuation_Report.xlsx"');
        await workbook.xlsx.write(res);
        return res.end();
      }

      return res.json({ success: true, data });
    } catch (err) { next(err); }
  }
}

