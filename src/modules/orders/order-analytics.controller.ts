import { Response } from 'express';
import { AuthRequest } from '../../middleware/auth.middleware';
import { OrderAnalyticsService, AnalyticsFilterQuery } from './order-analytics.service';

export class OrderAnalyticsController {
  private static extractQuery(req: AuthRequest): AnalyticsFilterQuery {
    return {
      startDate: req.query.startDate as string,
      endDate: req.query.endDate as string,
      customerId: req.query.customerId as string,
      productId: req.query.productId as string,
      status: req.query.status as string,
      assignedToId: req.query.assignedToId as string,
      timeframe: req.query.timeframe as any,
      limit: req.query.limit as string
    };
  }

  static async getSummary(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const data = await OrderAnalyticsService.getSummary(companyId, query);
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('Error fetching analytics summary:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getMonthlyTrends(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const data = await OrderAnalyticsService.getMonthlyTrends(companyId, query);
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('Error fetching analytics trends:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getStatusDistribution(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const data = await OrderAnalyticsService.getStatusDistribution(companyId, query);
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('Error fetching status distribution:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getTopProducts(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const data = await OrderAnalyticsService.getTopProducts(companyId, query);
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('Error fetching top products:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getTopCustomers(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const data = await OrderAnalyticsService.getTopCustomers(companyId, query);
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('Error fetching top customers:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getEmployeePerformance(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const data = await OrderAnalyticsService.getEmployeePerformance(companyId, query);
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('Error fetching employee performance:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getPendingOrders(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const data = await OrderAnalyticsService.getPendingOrders(companyId, query);
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('Error fetching pending orders analytics:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getOverdueOrders(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const data = await OrderAnalyticsService.getOverdueOrders(companyId, query);
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('Error fetching overdue orders analytics:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getUpcomingDeliveries(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const data = await OrderAnalyticsService.getUpcomingDeliveries(companyId, query);
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('Error fetching upcoming deliveries:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getCancellationAnalysis(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const data = await OrderAnalyticsService.getCancellationAnalysis(companyId, query);
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('Error fetching cancellation analysis:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  static async getRecentOrders(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const data = await OrderAnalyticsService.getRecentOrders(companyId, query);
      return res.status(200).json({ success: true, data });
    } catch (error: any) {
      console.error('Error fetching recent orders analytics:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }

  static async exportAnalyticsToExcel(req: AuthRequest, res: Response) {
    try {
      const companyId = req.user!.companyId;
      const query = OrderAnalyticsController.extractQuery(req);
      const buffer = await OrderAnalyticsService.exportAnalyticsToExcel(companyId, query);

      const filename = `order_analytics_${new Date().toISOString().split('T')[0]}.xlsx`;
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(buffer);
    } catch (error: any) {
      console.error('Error exporting order analytics to Excel:', error);
      return res.status(500).json({ success: false, message: error.message });
    }
  }
}

