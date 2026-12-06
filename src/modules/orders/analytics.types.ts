export interface PeriodRange {
  start: string;
  end: string;
}

export interface MetricComparison {
  value: number;
  previous: number;
  percentageChange: number | null;
}

export interface AnalyticsSummary {
  period: {
    current: PeriodRange;
    previous: PeriodRange;
  };
  metrics: {
    totalOrders: MetricComparison;
    totalOrderValue: MetricComparison;
    averageOrderValue: MetricComparison;
    newOrders: MetricComparison;
    pendingOrders: MetricComparison;
    inProgressOrders: MetricComparison;
    completedOrders: MetricComparison;
    cancelledOrders: MetricComparison;
    financials: {
      totalOrderValue: number;
      paidAmount: number;
      remainingAmount: number;
    };
  };
}

export interface MonthlyTrendItem {
  monthKey: string;
  monthLabel: string;
  orderCount: number;
  orderValue: number;
  completedCount: number;
  cancelledCount: number;
  pendingCount: number;
  inProgressCount: number;
  newCount: number;
  startDate: string;
  endDate: string;
}

export interface StatusDistributionItem {
  status: string;
  label: string;
  color: string;
  count: number;
  value: number;
  percentage: number;
}

export interface TopProductItem {
  productId: string | null;
  productName: string;
  productCode: string;
  unit: string;
  totalQuantity: number;
  totalOrderValue: number;
  orderCount: number;
}

export interface TopCustomerItem {
  customerId: string;
  customerName: string;
  customerCode: string;
  city: string;
  state: string;
  phone: string;
  orderCount: number;
  totalOrderValue: number;
  averageOrderValue: number;
  lastOrderDate: string;
}

export interface EmployeePerformanceItem {
  userId: string;
  employeeName: string;
  email: string;
  role: string;
  totalAssigned: number;
  totalOrderValue: number;
  completedOrders: number;
  pendingOrders: number;
  cancelledOrders: number;
  activeOrders: number;
  averageOrderValue: number;
}

export interface PendingOrderItem {
  id: string;
  orderNumber: string;
  orderDate: string;
  deliveryDate: string | null;
  grandTotal: number;
  status: string;
  priority: string;
  customerName: string;
  customerPhone: string;
  assignedToName: string;
  productSummary: string;
}

export interface OverdueOrderItem {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  orderDate: string;
  deliveryDate: string;
  daysOverdue: number;
  grandTotal: number;
  status: string;
  priority: string;
  assignedToName: string;
}

export interface UpcomingDeliveryItem {
  id: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  deliveryDate: string;
  daysRemaining: number;
  grandTotal: number;
  status: string;
  priority: string;
  assignedToName: string;
}

export interface RecentOrderItem {
  id: string;
  orderNumber: string;
  orderDate: string;
  customerName: string;
  customerPhone: string;
  grandTotal: number;
  status: string;
  paymentStatus: string;
  assignedToName: string;
  productSummary: string;
}

export interface CancellationReasonItem {
  reason: string;
  count: number;
  value: number;
  percentage: number;
}

export interface CancellationAnalysisData {
  cancelledCount: number;
  cancelledValue: number;
  reasonsBreakdown: CancellationReasonItem[];
}

