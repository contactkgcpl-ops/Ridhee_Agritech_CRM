import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  ShoppingBag,
  DollarSign,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RotateCcw,
  Download,
  Calendar,
  Filter,
  Users,
  Package,
  Layers,
  ChevronRight,
  ExternalLink,
  Loader2,
  CalendarDays,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  Bar,
  BarChart,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { api, downloadAuthorizedFile } from '../../services/api';
import {
  AnalyticsSummary,
  MonthlyTrendItem,
  StatusDistributionItem,
  TopProductItem,
  TopCustomerItem,
  EmployeePerformanceItem,
  PendingOrderItem,
  OverdueOrderItem,
  UpcomingDeliveryItem,
  RecentOrderItem,
  CancellationAnalysisData
} from './analytics.types';
import { CreateOrderModal } from './CreateOrderModal';

export const OrderAnalyticsPage: React.FC = () => {
  const navigate = useNavigate();

  // Date Presets: 'today' | 'week' | 'month' | 'last_month' | 'quarter' | 'fy' | 'custom'
  const [datePreset, setDatePreset] = useState<string>('month');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Secondary Filters
  const [customerId, setCustomerId] = useState<string>('ALL');
  const [productId, setProductId] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [assignedToId, setAssignedToId] = useState<string>('ALL');

  // Chart local states
  const [trendTimeframe, setTrendTimeframe] = useState<'6m' | '12m' | 'fy'>('6m');
  const [productSortBy, setProductSortBy] = useState<'value' | 'quantity'>('value');
  const [operationalTab, setOperationalTab] = useState<'overdue' | 'pending' | 'upcoming'>('overdue');

  // Create Order Modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Calculate actual startDate and endDate based on datePreset
  const calculatedDates = useMemo(() => {
    const now = new Date();
    let s = '';
    let e = '';

    if (datePreset === 'today') {
      const todayStr = now.toISOString().split('T')[0];
      s = todayStr;
      e = todayStr;
    } else if (datePreset === 'week') {
      const day = now.getDay();
      const diff = now.getDate() - day + (day === 0 ? -6 : 1); // Monday
      const monday = new Date(now.setDate(diff));
      s = monday.toISOString().split('T')[0];
      e = new Date().toISOString().split('T')[0];
    } else if (datePreset === 'month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      s = firstDay.toISOString().split('T')[0];
      e = new Date().toISOString().split('T')[0];
    } else if (datePreset === 'last_month') {
      const firstDay = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const lastDay = new Date(now.getFullYear(), now.getMonth(), 0);
      s = firstDay.toISOString().split('T')[0];
      e = lastDay.toISOString().split('T')[0];
    } else if (datePreset === 'quarter') {
      const qMonth = Math.floor(now.getMonth() / 3) * 3;
      const firstDay = new Date(now.getFullYear(), qMonth, 1);
      s = firstDay.toISOString().split('T')[0];
      e = new Date().toISOString().split('T')[0];
    } else if (datePreset === 'fy') {
      const curYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      s = `${curYear}-04-01`;
      e = new Date().toISOString().split('T')[0];
    } else if (datePreset === 'custom') {
      s = startDate;
      e = endDate;
    }

    return { s, e };
  }, [datePreset, startDate, endDate]);

  // Query parameter builder
  const buildQueryParams = (extra: Record<string, any> = {}) => {
    const params = new URLSearchParams();
    if (calculatedDates.s) params.append('startDate', calculatedDates.s);
    if (calculatedDates.e) params.append('endDate', calculatedDates.e);
    if (customerId !== 'ALL') params.append('customerId', customerId);
    if (productId !== 'ALL') params.append('productId', productId);
    if (statusFilter !== 'ALL') params.append('status', statusFilter);
    if (assignedToId !== 'ALL') params.append('assignedToId', assignedToId);

    Object.entries(extra).forEach(([k, v]) => {
      if (v != null && v !== '') params.append(k, String(v));
    });

    return params.toString();
  };

  // Helper queries: Customers, Products, Employees for dropdowns
  const { data: customers = [] } = useQuery({
    queryKey: ['order-analytics-customers'],
    queryFn: async () => {
      const res = await api.get('/orders/customers');
      return res.data?.data || res.data || [];
    }
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['order-analytics-employees'],
    queryFn: async () => {
      const res = await api.get('/orders/employees');
      return res.data?.data || res.data || [];
    }
  });

  const { data: productsData = [] } = useQuery({
    queryKey: ['order-analytics-products'],
    queryFn: async () => {
      const res = await api.get('/products');
      return res.data?.data?.products || res.data?.products || [];
    }
  });

  // 1. KPI Summary Query
  const {
    data: summaryData,
    isLoading: loadingSummary,
    refetch: refetchSummary,
    isRefetching: refetchingSummary
  } = useQuery<AnalyticsSummary>({
    queryKey: ['analytics-summary', buildQueryParams()],
    queryFn: async () => {
      const res = await api.get(`/orders/analytics/summary?${buildQueryParams()}`);
      return res.data.data;
    }
  });

  // 2. Trends Query
  const {
    data: trendsData,
    isLoading: loadingTrends,
    refetch: refetchTrends
  } = useQuery<{ trends: MonthlyTrendItem[] }>({
    queryKey: ['analytics-trends', buildQueryParams({ timeframe: trendTimeframe })],
    queryFn: async () => {
      const res = await api.get(`/orders/analytics/trends?${buildQueryParams({ timeframe: trendTimeframe })}`);
      return res.data.data;
    }
  });

  // 3. Status Distribution Query
  const {
    data: statusData,
    isLoading: loadingStatus,
    refetch: refetchStatus
  } = useQuery<{ totalOrders: number; distribution: StatusDistributionItem[] }>({
    queryKey: ['analytics-status', buildQueryParams()],
    queryFn: async () => {
      const res = await api.get(`/orders/analytics/status-distribution?${buildQueryParams()}`);
      return res.data.data;
    }
  });

  // 4. Top Products Query
  const {
    data: topProductsData,
    isLoading: loadingTopProducts,
    refetch: refetchTopProducts
  } = useQuery<{ topByQuantity: TopProductItem[]; topByValue: TopProductItem[] }>({
    queryKey: ['analytics-top-products', buildQueryParams()],
    queryFn: async () => {
      const res = await api.get(`/orders/analytics/top-products?${buildQueryParams({ limit: 10 })}`);
      return res.data.data;
    }
  });

  // 5. Top Customers Query
  const {
    data: topCustomersData,
    isLoading: loadingTopCustomers,
    refetch: refetchTopCustomers
  } = useQuery<{ topCustomers: TopCustomerItem[] }>({
    queryKey: ['analytics-top-customers', buildQueryParams()],
    queryFn: async () => {
      const res = await api.get(`/orders/analytics/top-customers?${buildQueryParams({ limit: 10 })}`);
      return res.data.data;
    }
  });

  // 6. Employee Performance Query
  const {
    data: employeePerfData,
    isLoading: loadingEmployeePerf,
    refetch: refetchEmployeePerf
  } = useQuery<{ performance: EmployeePerformanceItem[] }>({
    queryKey: ['analytics-employee-performance', buildQueryParams()],
    queryFn: async () => {
      const res = await api.get(`/orders/analytics/employee-performance?${buildQueryParams()}`);
      return res.data.data;
    }
  });

  // 7. Operational Queries: Pending, Overdue, Upcoming
  const { data: pendingData, isLoading: loadingPending, refetch: refetchPending } = useQuery<{ total: number; orders: PendingOrderItem[] }>({
    queryKey: ['analytics-pending', buildQueryParams({ limit: 10 })],
    queryFn: async () => {
      const res = await api.get(`/orders/analytics/pending?${buildQueryParams({ limit: 10 })}`);
      return res.data.data;
    }
  });

  const { data: overdueData, isLoading: loadingOverdue, refetch: refetchOverdue } = useQuery<{ total: number; orders: OverdueOrderItem[] }>({
    queryKey: ['analytics-overdue', buildQueryParams({ limit: 10 })],
    queryFn: async () => {
      const res = await api.get(`/orders/analytics/overdue?${buildQueryParams({ limit: 10 })}`);
      return res.data.data;
    }
  });

  const { data: upcomingData, isLoading: loadingUpcoming, refetch: refetchUpcoming } = useQuery<{ total: number; orders: UpcomingDeliveryItem[] }>({
    queryKey: ['analytics-upcoming', buildQueryParams({ limit: 10 })],
    queryFn: async () => {
      const res = await api.get(`/orders/analytics/upcoming-deliveries?${buildQueryParams({ limit: 10 })}`);
      return res.data.data;
    }
  });

  // 8. Cancellation Analysis Query
  const { data: cancellationData, isLoading: loadingCancellations, refetch: refetchCancellations } = useQuery<CancellationAnalysisData>({
    queryKey: ['analytics-cancellations', buildQueryParams()],
    queryFn: async () => {
      const res = await api.get(`/orders/analytics/cancellations?${buildQueryParams()}`);
      return res.data.data;
    }
  });

  // 9. Recent Orders Query
  const { data: recentOrdersData, isLoading: loadingRecent, refetch: refetchRecent } = useQuery<{ orders: RecentOrderItem[] }>({
    queryKey: ['analytics-recent', buildQueryParams({ limit: 10 })],
    queryFn: async () => {
      const res = await api.get(`/orders/analytics/recent?${buildQueryParams({ limit: 10 })}`);
      return res.data.data;
    }
  });

  // Global Refresh Action
  const handleRefreshAll = () => {
    refetchSummary();
    refetchTrends();
    refetchStatus();
    refetchTopProducts();
    refetchTopCustomers();
    refetchEmployeePerf();
    refetchPending();
    refetchOverdue();
    refetchUpcoming();
    refetchCancellations();
    refetchRecent();
  };

  // Export Excel Action
  const handleExportExcel = async () => {
    try {
      await downloadAuthorizedFile(
        `/orders/analytics/export?${buildQueryParams()}`,
        `Order_Analytics_${new Date().toISOString().split('T')[0]}.xlsx`
      );
    } catch (err: any) {
      alert('Failed to export analytics report');
    }
  };

  // Reset Filters Action
  const handleClearFilters = () => {
    setDatePreset('month');
    setStartDate('');
    setEndDate('');
    setCustomerId('ALL');
    setProductId('ALL');
    setStatusFilter('ALL');
    setAssignedToId('ALL');
  };

  const hasActiveFilters =
    datePreset !== 'month' ||
    customerId !== 'ALL' ||
    productId !== 'ALL' ||
    statusFilter !== 'ALL' ||
    assignedToId !== 'ALL';

  const metrics = summaryData?.metrics;

  // Helper renderer for comparison percentage badge
  const renderComparisonBadge = (comp?: { value: number; previous: number; percentageChange: number | null }) => {
    if (!comp || comp.percentageChange === null) {
      return (
        <span className="text-[10px] text-slate-400 font-semibold bg-slate-100 px-1.5 py-0.5 rounded-none">
          N/A vs prev
        </span>
      );
    }
    const isPositive = comp.percentageChange >= 0;
    return (
      <span
        className={`inline-flex items-center space-x-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-none ${
          isPositive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
        }`}
      >
        {isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
        <span>
          {isPositive ? '+' : ''}
          {comp.percentageChange}%
        </span>
      </span>
    );
  };

  return (
    <div className="space-y-6 pb-12">
      {/* ========================================================================= */}
      {/* 1. TOP VIEW SWITCHER & ACTIONS                                            */}
      {/* ========================================================================= */}
      <div className="bg-white border border-slate-200 p-2.5 rounded-none shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {/* View Switcher Tabs (Dashboard vs Detail) */}
        <div className="flex items-center space-x-1 text-xs">
          <button
            type="button"
            className="px-4 py-2 font-bold bg-blue-50 text-blue-700 border-b-2 border-blue-600 flex items-center space-x-2 rounded-none transition-all"
          >
            <TrendingUp className="w-3.5 h-3.5 text-blue-600" />
            <span>Order Analytics Dashboard</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="px-4 py-2 font-semibold text-slate-600 hover:text-slate-900 border-b-2 border-transparent hover:border-slate-300 flex items-center space-x-2 rounded-none transition-all"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-slate-400" />
            <span>All Orders & Detail</span>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2">
          <button
            onClick={handleRefreshAll}
            disabled={refetchingSummary}
            className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center space-x-1.5 rounded-none shadow-xs transition-colors"
            title="Refresh all dashboard data"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${refetchingSummary ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          <button
            onClick={handleExportExcel}
            className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center space-x-1.5 rounded-none shadow-xs transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            <span>Export Report</span>
          </button>

          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center space-x-1.5 rounded-none shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Order</span>
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. GLOBAL FILTERS BAR (PRESETS, CUSTOM RANGE & MULTI-DIMENSIONAL)         */}
      {/* ========================================================================= */}
      <div className="bg-white border border-slate-200 p-4 rounded-none shadow-xs space-y-3">
        {/* Date Presets Row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mr-1 flex items-center space-x-1">
              <CalendarDays className="w-3.5 h-3.5 text-slate-400" />
              <span>Date:</span>
            </span>

            {[
              { id: 'today', label: 'Today' },
              { id: 'week', label: 'This Week' },
              { id: 'month', label: 'This Month' },
              { id: 'last_month', label: 'Last Month' },
              { id: 'quarter', label: 'This Quarter' },
              { id: 'fy', label: 'This FY' },
              { id: 'custom', label: 'Custom Range' }
            ].map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setDatePreset(p.id);
                  if (p.id === 'custom' && (!startDate || !endDate)) {
                    const now = new Date();
                    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
                    setStartDate(firstDay.toISOString().split('T')[0]);
                    setEndDate(now.toISOString().split('T')[0]);
                  }
                }}
                className={`px-3 py-1 text-xs font-semibold rounded-none border transition-all ${
                  datePreset === p.id
                    ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}

            {/* Custom Range: From & To filters right beside the button */}
            {datePreset === 'custom' && (
              <div className="flex items-center space-x-1.5 text-xs ml-1 pl-2 border-l border-slate-300">
                <span className="text-slate-600 text-[11px] font-bold">From:</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-2 py-1 bg-white border border-slate-300 rounded-none text-slate-800 text-xs font-medium focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
                />
                <span className="text-slate-600 text-[11px] font-bold">To:</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-2 py-1 bg-white border border-slate-300 rounded-none text-slate-800 text-xs font-medium focus:ring-1 focus:ring-blue-500 focus:outline-hidden"
                />
              </div>
            )}
          </div>

          {/* Active Period Label */}
          <div className="text-[11px] text-slate-500 font-medium">
            Active Period:{' '}
            <span className="font-bold text-slate-800">
              {calculatedDates.s ? new Date(calculatedDates.s).toLocaleDateString('en-IN') : 'All Time'}
            </span>{' '}
            to{' '}
            <span className="font-bold text-slate-800">
              {calculatedDates.e ? new Date(calculatedDates.e).toLocaleDateString('en-IN') : 'Now'}
            </span>
          </div>
        </div>

        {/* Secondary Filter Row */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs">
          {/* Customer */}
          <div className="flex items-center space-x-1.5">
            <span className="text-slate-400 text-[11px] font-medium">Customer:</span>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-none text-slate-800 font-medium max-w-[180px] truncate"
            >
              <option value="ALL">All Customers</option>
              {customers.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Product */}
          <div className="flex items-center space-x-1.5">
            <span className="text-slate-400 text-[11px] font-medium">Product:</span>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-none text-slate-800 font-medium max-w-[180px] truncate"
            >
              <option value="ALL">All Products</option>
              {productsData.map((p: any) => (
                <option key={p.id} value={p.id}>
                  {p.productName}
                </option>
              ))}
            </select>
          </div>

          {/* Status */}
          <div className="flex items-center space-x-1.5">
            <span className="text-slate-400 text-[11px] font-medium">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-none text-slate-800 font-medium"
            >
              <option value="ALL">All Statuses</option>
              <option value="DRAFT">Draft</option>
              <option value="NEW">New</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="APPROVED">Approved</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="PARTIALLY_COMPLETED">Partially Completed</option>
              <option value="COMPLETED">Completed</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          {/* Assigned Rep */}
          <div className="flex items-center space-x-1.5">
            <span className="text-slate-400 text-[11px] font-medium">Assigned:</span>
            <select
              value={assignedToId}
              onChange={(e) => setAssignedToId(e.target.value)}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-none text-slate-800 font-medium"
            >
              <option value="ALL">All Representatives</option>
              <option value="UNASSIGNED">Unassigned</option>
              {employees.map((e: any) => (
                <option key={e.id} value={e.id}>
                  {e.firstName} {e.lastName}
                </option>
              ))}
            </select>
          </div>

          {/* Clear Filters */}
          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 rounded-none transition-colors ml-auto"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. EIGHT KPI CARDS WITH METRIC COMPARISON                                  */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {/* Card 1: Total Orders */}
        <div
          onClick={() => navigate('/orders')}
          className="p-3.5 bg-white border border-slate-200 rounded-none hover:border-blue-400 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Total Orders</span>
            <ShoppingBag className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <p className="text-xl font-bold text-slate-900 font-mono">
            {loadingSummary ? '-' : metrics?.totalOrders.value || 0}
          </p>
          <div className="mt-1.5 flex items-center justify-between">
            {renderComparisonBadge(metrics?.totalOrders)}
            <span className="text-[10px] text-slate-400">Prev: {metrics?.totalOrders.previous || 0}</span>
          </div>
        </div>

        {/* Card 2: Total Order Value */}
        <div
          onClick={() => navigate('/orders')}
          className="p-3.5 bg-white border border-slate-200 rounded-none hover:border-blue-400 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Total Value</span>
            <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <p className="text-xl font-bold text-emerald-700 font-mono truncate" title={`₹${metrics?.totalOrderValue.value || 0}`}>
            {loadingSummary ? '-' : `₹${Math.round(metrics?.totalOrderValue.value || 0).toLocaleString('en-IN')}`}
          </p>
          <div className="mt-1.5 flex items-center justify-between">
            {renderComparisonBadge(metrics?.totalOrderValue)}
            <span className="text-[10px] text-slate-400">Excl. Cancelled</span>
          </div>
        </div>

        {/* Card 3: Average Order Value */}
        <div
          onClick={() => navigate('/orders')}
          className="p-3.5 bg-white border border-slate-200 rounded-none hover:border-blue-400 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Avg Value (AOV)</span>
            <Layers className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <p className="text-xl font-bold text-indigo-700 font-mono truncate">
            {loadingSummary ? '-' : `₹${Math.round(metrics?.averageOrderValue.value || 0).toLocaleString('en-IN')}`}
          </p>
          <div className="mt-1.5 flex items-center justify-between">
            {renderComparisonBadge(metrics?.averageOrderValue)}
            <span className="text-[10px] text-slate-400">Per valid order</span>
          </div>
        </div>

        {/* Card 4: New Orders */}
        <div
          onClick={() => navigate('/orders?status=NEW')}
          className="p-3.5 bg-white border border-slate-200 rounded-none hover:border-sky-400 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-sky-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">New Orders</span>
            <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
          </div>
          <p className="text-xl font-bold text-sky-700 font-mono">
            {loadingSummary ? '-' : metrics?.newOrders.value || 0}
          </p>
          <div className="mt-1.5 flex items-center justify-between">
            {renderComparisonBadge(metrics?.newOrders)}
            <span className="text-[10px] text-slate-400">Recently booked</span>
          </div>
        </div>

        {/* Card 5: Pending Orders */}
        <div
          onClick={() => navigate('/orders?status=PENDING')}
          className="p-3.5 bg-white border border-slate-200 rounded-none hover:border-amber-400 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-amber-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Pending</span>
            <Clock className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <p className="text-xl font-bold text-amber-700 font-mono">
            {loadingSummary ? '-' : metrics?.pendingOrders.value || 0}
          </p>
          <div className="mt-1.5 flex items-center justify-between">
            {renderComparisonBadge(metrics?.pendingOrders)}
            <span className="text-[10px] text-slate-400">Awaiting action</span>
          </div>
        </div>

        {/* Card 6: In Progress */}
        <div
          onClick={() => navigate('/orders?status=IN_PROGRESS')}
          className="p-3.5 bg-white border border-slate-200 rounded-none hover:border-indigo-400 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-indigo-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">In Progress</span>
            <Package className="w-3.5 h-3.5 text-indigo-600" />
          </div>
          <p className="text-xl font-bold text-indigo-700 font-mono">
            {loadingSummary ? '-' : metrics?.inProgressOrders.value || 0}
          </p>
          <div className="mt-1.5 flex items-center justify-between">
            {renderComparisonBadge(metrics?.inProgressOrders)}
            <span className="text-[10px] text-slate-400">In execution</span>
          </div>
        </div>

        {/* Card 7: Completed */}
        <div
          onClick={() => navigate('/orders?status=COMPLETED')}
          className="p-3.5 bg-white border border-slate-200 rounded-none hover:border-emerald-400 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-emerald-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Completed</span>
            <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <p className="text-xl font-bold text-emerald-700 font-mono">
            {loadingSummary ? '-' : metrics?.completedOrders.value || 0}
          </p>
          <div className="mt-1.5 flex items-center justify-between">
            {renderComparisonBadge(metrics?.completedOrders)}
            <span className="text-[10px] text-slate-400">Delivered</span>
          </div>
        </div>

        {/* Card 8: Cancelled */}
        <div
          onClick={() => navigate('/orders?status=CANCELLED')}
          className="p-3.5 bg-white border border-slate-200 rounded-none hover:border-rose-400 hover:shadow-xs transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-rose-600 mb-1">
            <span className="text-[10px] font-bold uppercase tracking-wider">Cancelled</span>
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
          </div>
          <p className="text-xl font-bold text-rose-700 font-mono">
            {loadingSummary ? '-' : metrics?.cancelledOrders.value || 0}
          </p>
          <div className="mt-1.5 flex items-center justify-between">
            {renderComparisonBadge(metrics?.cancelledOrders)}
            <span className="text-[10px] text-slate-400">Revoked</span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. ROW 1: MONTHLY ORDER & SALES TREND + ORDER STATUS DISTRIBUTION        */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Monthly Order & Sales Trend Line/Bar Chart (7 cols) */}
        <div className="lg:col-span-8 bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center space-x-2">
                <TrendingUp className="w-4 h-4 text-blue-600" />
                <span>Monthly Order & Sales Trend</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Monthly order counts (bars) correlated with valid booked order value (line).
              </p>
            </div>

            {/* Timeframe Toggles */}
            <div className="flex items-center space-x-1 border border-slate-200 bg-slate-50 p-0.5 rounded-none text-xs">
              {(['6m', '12m', 'fy'] as const).map((tf) => (
                <button
                  key={tf}
                  onClick={() => setTrendTimeframe(tf)}
                  className={`px-2.5 py-1 font-semibold rounded-none transition-all ${
                    trendTimeframe === tf
                      ? 'bg-white text-blue-700 shadow-2xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tf === '6m' ? 'Last 6M' : tf === '12m' ? 'Last 12M' : 'Current FY'}
                </button>
              ))}
            </div>
          </div>

          {/* Chart Container */}
          <div className="h-72 w-full pt-2">
            {loadingTrends ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                <Loader2 className="w-5 h-5 animate-spin mr-2 text-blue-600" />
                <span>Loading monthly trend metrics...</span>
              </div>
            ) : !trendsData?.trends || trendsData.trends.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                No trend data available for this timeframe.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={trendsData.trends}
                  margin={{ top: 10, right: 20, left: -10, bottom: 0 }}
                  onClick={(e) => {
                    if (e && e.activePayload && e.activePayload[0]) {
                      const item = e.activePayload[0].payload as MonthlyTrendItem;
                      navigate(`/orders?startDate=${item.startDate}&endDate=${item.endDate}`);
                    }
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis
                    yAxisId="left"
                    orientation="left"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    label={{ value: 'Orders', angle: -90, position: 'insideLeft', fontSize: 10, fill: '#94a3b8' }}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                    label={{ value: 'Value (₹)', angle: 90, position: 'insideRight', fontSize: 10, fill: '#94a3b8' }}
                  />
                  <Tooltip
                    formatter={(value: any, name: any) => {
                      if (name === 'Order Value') return [`₹${Number(value).toLocaleString('en-IN')}`, name];
                      return [value, name];
                    }}
                    contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar
                    yAxisId="left"
                    dataKey="orderCount"
                    name="Orders Count"
                    fill="#93c5fd"
                    radius={[2, 2, 0, 0]}
                    maxBarSize={40}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="orderValue"
                    name="Order Value"
                    stroke="#1d4ed8"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#1d4ed8' }}
                    activeDot={{ r: 6 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
          <p className="text-[10px] text-slate-400 italic text-right">
            Tip: Click any month column or point to view its orders list.
          </p>
        </div>

        {/* Order Status Distribution (Donut Chart) (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center space-x-2">
              <PieChart className="w-4 h-4 text-indigo-600" />
              <span>Order Status Distribution</span>
            </h2>
            <p className="text-[11px] text-slate-500">
              Proportion of distinct orders across execution pipeline.
            </p>
          </div>

          <div className="h-56 w-full relative flex items-center justify-center">
            {loadingStatus ? (
              <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
            ) : !statusData?.distribution || statusData.totalOrders === 0 ? (
              <p className="text-xs text-slate-400">No order distribution records found.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData.distribution.filter((d) => d.count > 0)}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="count"
                    onClick={(entry) => navigate(`/orders?status=${entry.status}`)}
                    cursor="pointer"
                  >
                    {statusData.distribution
                      .filter((d) => d.count > 0)
                      .map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any, _name: any, item: any) => [
                      `${value} orders (${item.payload.percentage}%) • ₹${item.payload.value.toLocaleString('en-IN')}`,
                      item.payload.label
                    ]}
                    contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', fontSize: '11px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Status Breakdown Legend */}
          <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100 max-h-36 overflow-y-auto">
            {statusData?.distribution
              ?.filter((st) => st.count > 0)
              .map((st) => (
                <div
                  key={st.status}
                  onClick={() => navigate(`/orders?status=${st.status}`)}
                  className="flex items-center justify-between p-1 rounded-none hover:bg-slate-50 cursor-pointer"
                >
                  <div className="flex items-center space-x-1.5 truncate">
                    <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: st.color }} />
                    <span className="text-[11px] text-slate-700 truncate">{st.label}</span>
                  </div>
                  <span className="font-mono font-bold text-[11px] text-slate-900 ml-1">
                    {st.count} <span className="text-[10px] text-slate-400 font-normal">({st.percentage}%)</span>
                  </span>
                </div>
              ))}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 5. ROW 2: TOP PRODUCTS ANALYSIS & MONTHLY STATUS COMPARISON               */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Top Products Analysis (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center space-x-2">
                <Package className="w-4 h-4 text-emerald-600" />
                <span>Top Products Analysis</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Top 10 highest demand products excluding cancelled orders.
              </p>
            </div>

            {/* Toggle Quantity vs Value */}
            <div className="flex items-center space-x-1 border border-slate-200 bg-slate-50 p-0.5 rounded-none text-xs">
              <button
                onClick={() => setProductSortBy('value')}
                className={`px-2.5 py-1 font-semibold rounded-none transition-all ${
                  productSortBy === 'value'
                    ? 'bg-white text-emerald-700 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                By Value (₹)
              </button>
              <button
                onClick={() => setProductSortBy('quantity')}
                className={`px-2.5 py-1 font-semibold rounded-none transition-all ${
                  productSortBy === 'quantity'
                    ? 'bg-white text-emerald-700 shadow-2xs font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                By Quantity
              </button>
            </div>
          </div>

          {/* Top Products List */}
          <div className="space-y-3 pt-1">
            {loadingTopProducts ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-emerald-600" />
                <span>Analyzing product order lines...</span>
              </div>
            ) : !topProductsData ||
              (productSortBy === 'value' ? topProductsData.topByValue : topProductsData.topByQuantity).length === 0 ? (
              <p className="text-xs text-slate-400 py-8 text-center">No product orders in this period.</p>
            ) : (
              (productSortBy === 'value' ? topProductsData.topByValue : topProductsData.topByQuantity).map(
                (p, idx) => {
                  const maxVal =
                    productSortBy === 'value'
                      ? topProductsData.topByValue[0]?.totalOrderValue || 1
                      : topProductsData.topByQuantity[0]?.totalQuantity || 1;
                  const currentVal = productSortBy === 'value' ? p.totalOrderValue : p.totalQuantity;
                  const pct = Math.min(100, Math.round((currentVal / maxVal) * 100));

                  return (
                    <div
                      key={p.productId || idx}
                      onClick={() => {
                        if (p.productId) navigate(`/orders?productId=${p.productId}`);
                      }}
                      className="group p-2.5 rounded-none border border-slate-100 hover:border-slate-300 hover:bg-slate-50 transition-all cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <div className="flex items-center space-x-2 truncate">
                          <span className="w-5 h-5 rounded-none bg-slate-100 text-slate-600 font-bold text-[10px] flex items-center justify-center">
                            #{idx + 1}
                          </span>
                          <span className="font-bold text-slate-900 truncate">{p.productName}</span>
                          <span className="text-[10px] font-mono text-slate-400">({p.productCode})</span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold font-mono text-slate-900">
                            {productSortBy === 'value'
                              ? `₹${p.totalOrderValue.toLocaleString('en-IN')}`
                              : `${p.totalQuantity.toLocaleString('en-IN')} ${p.unit}`}
                          </span>
                          <span className="text-[10px] text-slate-400 ml-2">({p.orderCount} orders)</span>
                        </div>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-none overflow-hidden">
                        <div
                          className="bg-emerald-600 h-2 rounded-none transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                }
              )
            )}
          </div>
        </div>

        {/* Monthly Status Comparison Grouped Bar Chart (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center space-x-2">
              <Layers className="w-4 h-4 text-blue-600" />
              <span>Monthly Order Status Breakdown</span>
            </h2>
            <p className="text-[11px] text-slate-500">
              Comparative status volumes across each month (New, Pending, In Progress, Completed, Cancelled).
            </p>
          </div>

          <div className="h-80 w-full pt-2">
            {loadingTrends ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                <Loader2 className="w-5 h-5 animate-spin mr-2 text-blue-600" />
                <span>Loading monthly status breakdown...</span>
              </div>
            ) : !trendsData?.trends || trendsData.trends.length === 0 ? (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                No status data available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trendsData.trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="monthLabel" tick={{ fontSize: 11, fill: '#64748b' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} allowDecimals={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#e2e8f0', fontSize: '11px' }} />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="newCount" name="New" fill="#38bdf8" maxBarSize={15} />
                  <Bar dataKey="pendingCount" name="Pending" fill="#fbbf24" maxBarSize={15} />
                  <Bar dataKey="inProgressCount" name="In Progress" fill="#818cf8" maxBarSize={15} />
                  <Bar dataKey="completedCount" name="Completed" fill="#34d399" maxBarSize={15} />
                  <Bar dataKey="cancelledCount" name="Cancelled" fill="#f87171" maxBarSize={15} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 6. ROW 3: TOP CUSTOMERS ANALYSIS & SALES EMPLOYEE PERFORMANCE             */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Top 10 Customers (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center space-x-2">
                <Users className="w-4 h-4 text-blue-600" />
                <span>Top 10 Customers by Order Value</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Key commercial accounts contributing to highest active orders.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5 text-center">Orders</th>
                  <th className="px-3 py-2.5 text-right">Total Value (₹)</th>
                  <th className="px-3 py-2.5 text-right">AOV (₹)</th>
                  <th className="px-3 py-2.5 text-right">Last Order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingTopCustomers ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      Loading top customers...
                    </td>
                  </tr>
                ) : !topCustomersData?.topCustomers || topCustomersData.topCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No customer order records found.
                    </td>
                  </tr>
                ) : (
                  topCustomersData.topCustomers.map((c) => (
                    <tr
                      key={c.customerId}
                      onClick={() => navigate(`/orders?customerId=${c.customerId}`)}
                      className="hover:bg-blue-50/50 cursor-pointer transition-colors"
                    >
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-slate-900 truncate max-w-[150px]">{c.customerName}</p>
                        <p className="text-[10px] text-slate-400 font-mono">
                          {c.city} • {c.customerCode}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-slate-700">{c.orderCount}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-emerald-700">
                        ₹{c.totalOrderValue.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-600">
                        ₹{Math.round(c.averageOrderValue).toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-500 text-[11px]">
                        {new Date(c.lastOrderDate).toLocaleDateString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sales Employee Performance (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center space-x-2">
                <Users className="w-4 h-4 text-indigo-600" />
                <span>Sales Employee Performance</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Order allocation, completion velocity and booked value per representative.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-3 py-2.5">Representative</th>
                  <th className="px-3 py-2.5 text-center">Assigned</th>
                  <th className="px-3 py-2.5 text-center">Done</th>
                  <th className="px-3 py-2.5 text-center">Pending</th>
                  <th className="px-3 py-2.5 text-right">Total Value (₹)</th>
                  <th className="px-3 py-2.5 text-right">AOV (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingEmployeePerf ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      Loading employee performance...
                    </td>
                  </tr>
                ) : !employeePerfData?.performance || employeePerfData.performance.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-400">
                      No representative performance records.
                    </td>
                  </tr>
                ) : (
                  employeePerfData.performance.map((emp) => (
                    <tr
                      key={emp.userId}
                      onClick={() => navigate(`/orders?assignedToId=${emp.userId}`)}
                      className="hover:bg-indigo-50/40 cursor-pointer transition-colors"
                    >
                      <td className="px-3 py-2.5">
                        <p className="font-bold text-slate-900">{emp.employeeName}</p>
                        <p className="text-[10px] text-slate-400">{emp.role}</p>
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-slate-800">{emp.totalAssigned}</td>
                      <td className="px-3 py-2.5 text-center font-bold text-emerald-600">{emp.completedOrders}</td>
                      <td className="px-3 py-2.5 text-center font-bold text-amber-600">{emp.pendingOrders}</td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-blue-700">
                        ₹{emp.totalOrderValue.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-600">
                        ₹{Math.round(emp.averageOrderValue).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 7. ROW 4: OPERATIONAL FULFILLMENT TABS (OVERDUE, PENDING, UPCOMING)       */}
      {/* ========================================================================= */}
      <div className="bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center space-x-2">
              <Clock className="w-4 h-4 text-amber-600" />
              <span>Operational Fulfillment & Delivery Risk</span>
            </h2>
            <p className="text-[11px] text-slate-500">
              Action items requiring urgent delivery dispatch or management resolution.
            </p>
          </div>

          {/* Operational Tabs */}
          <div className="flex items-center space-x-1 text-xs">
            <button
              onClick={() => setOperationalTab('overdue')}
              className={`px-3 py-1.5 font-bold rounded-none flex items-center space-x-1.5 border transition-all ${
                operationalTab === 'overdue'
                  ? 'bg-rose-50 border-rose-400 text-rose-700 shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
              <span>Overdue Deliveries</span>
              <span className="px-1.5 py-0.2 bg-rose-200 text-rose-800 font-bold rounded-full text-[10px]">
                {overdueData?.total || 0}
              </span>
            </button>

            <button
              onClick={() => setOperationalTab('upcoming')}
              className={`px-3 py-1.5 font-bold rounded-none flex items-center space-x-1.5 border transition-all ${
                operationalTab === 'upcoming'
                  ? 'bg-sky-50 border-sky-400 text-sky-700 shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-sky-600" />
              <span>Due in 7 Days</span>
              <span className="px-1.5 py-0.2 bg-sky-200 text-sky-800 font-bold rounded-full text-[10px]">
                {upcomingData?.total || 0}
              </span>
            </button>

            <button
              onClick={() => setOperationalTab('pending')}
              className={`px-3 py-1.5 font-bold rounded-none flex items-center space-x-1.5 border transition-all ${
                operationalTab === 'pending'
                  ? 'bg-amber-50 border-amber-400 text-amber-700 shadow-2xs'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Pending Orders</span>
              <span className="px-1.5 py-0.2 bg-amber-200 text-amber-800 font-bold rounded-full text-[10px]">
                {pendingData?.total || 0}
              </span>
            </button>
          </div>
        </div>

        {/* Tab Content: Overdue Orders */}
        {operationalTab === 'overdue' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-3 py-2.5">Order Number</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Expected Delivery</th>
                  <th className="px-3 py-2.5 text-center">Overdue Duration</th>
                  <th className="px-3 py-2.5 text-right">Value (₹)</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                  <th className="px-3 py-2.5">Assigned Rep</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingOverdue ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      Loading overdue orders...
                    </td>
                  </tr>
                ) : !overdueData?.orders || overdueData.orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-emerald-600 font-medium">
                      ✓ No overdue deliveries! All active orders are within scheduled delivery timeline.
                    </td>
                  </tr>
                ) : (
                  overdueData.orders.map((o) => (
                    <tr key={o.id} className="hover:bg-rose-50/30 transition-colors">
                      <td className="px-3 py-2.5 font-bold font-mono text-blue-700">
                        <Link to={`/orders/${o.id}`} className="hover:underline">
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{o.customerName}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{o.customerPhone}</p>
                      </td>
                      <td className="px-3 py-2.5 text-rose-700 font-semibold">
                        {new Date(o.deliveryDate).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className="px-2 py-0.5 bg-rose-100 text-rose-800 font-bold text-[10px] rounded-none">
                          {o.daysOverdue} days late
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                        ₹{o.grandTotal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold text-[10px] rounded-none">
                          {o.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{o.assignedToName}</td>
                      <td className="px-3 py-2.5 text-right">
                        <Link
                          to={`/orders/${o.id}`}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 font-semibold text-xs rounded-none transition-colors"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab Content: Upcoming Deliveries */}
        {operationalTab === 'upcoming' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-3 py-2.5">Order Number</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Scheduled Delivery</th>
                  <th className="px-3 py-2.5 text-center">Time Remaining</th>
                  <th className="px-3 py-2.5 text-right">Value (₹)</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                  <th className="px-3 py-2.5">Assigned Rep</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingUpcoming ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      Loading upcoming deliveries...
                    </td>
                  </tr>
                ) : !upcomingData?.orders || upcomingData.orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No orders scheduled for delivery in the next 7 days.
                    </td>
                  </tr>
                ) : (
                  upcomingData.orders.map((o) => (
                    <tr key={o.id} className="hover:bg-sky-50/30 transition-colors">
                      <td className="px-3 py-2.5 font-bold font-mono text-blue-700">
                        <Link to={`/orders/${o.id}`} className="hover:underline">
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{o.customerName}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{o.customerPhone}</p>
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-800">
                        {new Date(o.deliveryDate).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className="px-2 py-0.5 bg-sky-100 text-sky-800 font-bold text-[10px] rounded-none">
                          {o.daysRemaining === 0 ? 'Due Today' : `in ${o.daysRemaining} days`}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                        ₹{o.grandTotal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold text-[10px] rounded-none">
                          {o.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{o.assignedToName}</td>
                      <td className="px-3 py-2.5 text-right">
                        <Link
                          to={`/orders/${o.id}`}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 font-semibold text-xs rounded-none transition-colors"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab Content: Pending Orders */}
        {operationalTab === 'pending' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-3 py-2.5">Order Number</th>
                  <th className="px-3 py-2.5">Customer</th>
                  <th className="px-3 py-2.5">Order Date</th>
                  <th className="px-3 py-2.5">Products Summary</th>
                  <th className="px-3 py-2.5 text-right">Value (₹)</th>
                  <th className="px-3 py-2.5 text-center">Status</th>
                  <th className="px-3 py-2.5">Assigned Rep</th>
                  <th className="px-3 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingPending ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      Loading pending orders...
                    </td>
                  </tr>
                ) : !pendingData?.orders || pendingData.orders.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-8 text-center text-slate-400">
                      No pending orders currently awaiting action.
                    </td>
                  </tr>
                ) : (
                  pendingData.orders.map((o) => (
                    <tr key={o.id} className="hover:bg-amber-50/30 transition-colors">
                      <td className="px-3 py-2.5 font-bold font-mono text-blue-700">
                        <Link to={`/orders/${o.id}`} className="hover:underline">
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="font-semibold text-slate-900">{o.customerName}</p>
                        <p className="text-[10px] text-slate-400 font-mono">{o.customerPhone}</p>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {new Date(o.orderDate).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 max-w-xs truncate text-slate-700" title={o.productSummary}>
                        {o.productSummary || '-'}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900">
                        ₹{o.grandTotal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-semibold text-[10px] rounded-none">
                          {o.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">{o.assignedToName}</td>
                      <td className="px-3 py-2.5 text-right">
                        <Link
                          to={`/orders/${o.id}`}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 font-semibold text-xs rounded-none transition-colors"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* 8. ROW 5: CANCELLATION ANALYSIS & RECENT ORDERS                           */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cancellation Reasons Analysis (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center space-x-2">
                <XCircle className="w-4 h-4 text-rose-600" />
                <span>Order Cancellation Analysis</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Audited reasons for revoked orders and lost booking volume.
              </p>
            </div>
            <div className="text-right">
              <span className="text-[11px] font-bold text-rose-700 font-mono">
                {cancellationData?.cancelledCount || 0} orders
              </span>
              <p className="text-[10px] text-slate-400">
                ₹{Math.round(cancellationData?.cancelledValue || 0).toLocaleString('en-IN')} lost
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            {loadingCancellations ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-rose-600" />
                <span>Loading cancellation metrics...</span>
              </div>
            ) : !cancellationData?.reasonsBreakdown || cancellationData.reasonsBreakdown.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                ✓ No cancelled orders recorded in this period.
              </p>
            ) : (
              cancellationData.reasonsBreakdown.map((r, idx) => (
                <div key={idx} className="p-2 border border-slate-100 rounded-none space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800 truncate">{r.reason}</span>
                    <span className="font-mono font-bold text-slate-900 ml-2">
                      {r.count} ({r.percentage}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 h-1.5 rounded-none overflow-hidden">
                    <div className="bg-rose-500 h-1.5 rounded-none" style={{ width: `${r.percentage}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent 10 Orders Table (7 cols) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 tracking-tight flex items-center space-x-2">
                <ShoppingBag className="w-4 h-4 text-blue-600" />
                <span>Recent Orders</span>
              </h2>
              <p className="text-[11px] text-slate-500">
                Live stream of the latest 10 sales orders logged in system.
              </p>
            </div>

            <Link
              to="/orders"
              className="text-xs font-bold text-blue-600 hover:text-blue-800 flex items-center space-x-1"
            >
              <span>View All Orders</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-3 py-2">Order #</th>
                  <th className="px-3 py-2">Customer</th>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2 max-w-xs">Products</th>
                  <th className="px-3 py-2 text-right">Value (₹)</th>
                  <th className="px-3 py-2 text-center">Status</th>
                  <th className="px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loadingRecent ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      Loading recent orders...
                    </td>
                  </tr>
                ) : !recentOrdersData?.orders || recentOrdersData.orders.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-400">
                      No orders found.
                    </td>
                  </tr>
                ) : (
                  recentOrdersData.orders.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-3 py-2 font-mono font-bold text-blue-700 whitespace-nowrap">
                        <Link to={`/orders/${o.id}`} className="hover:underline">
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td className="px-3 py-2 font-semibold text-slate-900 truncate max-w-[120px]">
                        {o.customerName}
                      </td>
                      <td className="px-3 py-2 text-slate-500 whitespace-nowrap text-[11px]">
                        {new Date(o.orderDate).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-3 py-2 text-slate-600 truncate max-w-[140px]" title={o.productSummary}>
                        {o.productSummary}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 whitespace-nowrap">
                        ₹{o.grandTotal.toLocaleString('en-IN')}
                      </td>
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        <span className="px-1.5 py-0.5 bg-slate-100 text-slate-700 font-semibold text-[10px] rounded-none">
                          {o.status}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap">
                        <Link
                          to={`/orders/${o.id}`}
                          className="px-2 py-0.5 bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 font-semibold text-[11px] rounded-none transition-colors"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create Order Modal */}
      <CreateOrderModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onSuccess={() => handleRefreshAll()}
      />
    </div>
  );
};
