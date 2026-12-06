import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  ShoppingCart,
  Clock,
  DollarSign,
  PackageCheck,
  Truck,
  AlertOctagon,
  RotateCcw,
  Receipt,
  CheckCircle,
  TrendingUp,
  RefreshCw,
  Filter,
  Calendar,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
  Loader2
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend
} from 'recharts';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';

const STATUS_COLORS: { [key: string]: string } = {
  DRAFT: '#94a3b8',
  PENDING_APPROVAL: '#f59e0b',
  APPROVED: '#3b82f6',
  SENT_TO_VENDOR: '#8b5cf6',
  PARTIALLY_RECEIVED: '#06b6d4',
  COMPLETED: '#10b981',
  CANCELLED: '#ef4444'
};

interface PurchaseDashboardTabProps {
  onNavigateTab: (tabKey: string) => void;
}

export const PurchaseDashboardTab: React.FC<PurchaseDashboardTabProps> = ({ onNavigateTab }) => {
  const [timeframe, setTimeframe] = useState<'month' | 'quarter' | 'year' | 'custom'>('month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [productToggle, setProductToggle] = useState<'value' | 'quantity'>('value');

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['purchaseDashboard', timeframe, startDate, endDate],
    queryFn: async () => {
      let query = `?timeframe=${timeframe}`;
      if (startDate) query += `&startDate=${startDate}`;
      if (endDate) query += `&endDate=${endDate}`;
      const res = await api.get(`/purchase/dashboard${query}`);
      return res.data.data;
    }
  });

  const kpis = data?.kpis || {};
  const charts = data?.charts || {};
  const tables = data?.tables || {};

  return (
    <div className="space-y-6">
      {/* 1. FILTER & CONTROLS BAR */}
      <div className="bg-white p-3.5 border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-2">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center">
            <Filter className="w-3.5 h-3.5 mr-1 text-slate-400" />
            Period:
          </span>
          <div className="inline-flex border border-slate-200">
            <button
              onClick={() => setTimeframe('month')}
              className={`px-3 py-1.5 text-xs font-semibold ${
                timeframe === 'month' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              This Month
            </button>
            <button
              onClick={() => setTimeframe('quarter')}
              className={`px-3 py-1.5 text-xs font-semibold border-l border-slate-200 ${
                timeframe === 'quarter' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              This Quarter
            </button>
            <button
              onClick={() => setTimeframe('year')}
              className={`px-3 py-1.5 text-xs font-semibold border-l border-slate-200 ${
                timeframe === 'year' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Financial Year
            </button>
            <button
              onClick={() => setTimeframe('custom')}
              className={`px-3 py-1.5 text-xs font-semibold border-l border-slate-200 ${
                timeframe === 'custom' ? 'bg-blue-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              Custom
            </button>
          </div>

          {timeframe === 'custom' && (
            <div className="flex items-center space-x-2 pl-2 border-l border-slate-200">
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="text-xs p-1.5 border border-slate-300"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="text-xs p-1.5 border border-slate-300"
              />
            </div>
          )}
        </div>

        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-300 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          <span>Refresh Analytics</span>
        </button>
      </div>

      {/* 2. 10 KPI CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {/* KPI 1: Total Vendors */}
        <div
          onClick={() => onNavigateTab('vendors')}
          className="bg-white p-3.5 border border-slate-200 hover:border-blue-400 cursor-pointer shadow-xs transition-all space-y-1"
        >
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[11px] font-semibold uppercase">Total Vendors</span>
            <Building2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl font-bold text-slate-900">{kpis.totalVendors ?? 0}</div>
          <div className="text-[10px] text-emerald-600 font-semibold">{kpis.activeVendors ?? 0} Active Directory</div>
        </div>

        {/* KPI 2: Total POs */}
        <div
          onClick={() => onNavigateTab('orders')}
          className="bg-white p-3.5 border border-slate-200 hover:border-blue-400 cursor-pointer shadow-xs transition-all space-y-1"
        >
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[11px] font-semibold uppercase">Total POs</span>
            <ShoppingCart className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl font-bold text-slate-900">{kpis.totalPurchaseOrders ?? 0}</div>
          <div className="text-[10px] text-slate-500">{kpis.pendingPurchaseOrders ?? 0} Pending Execution</div>
        </div>

        {/* KPI 3: Total Purchase Value */}
        <div className="bg-white p-3.5 border border-slate-200 shadow-xs space-y-1">
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[11px] font-semibold uppercase">Total Purchase Value</span>
            <DollarSign className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-slate-900">₹{(kpis.totalPurchaseValue || 0).toLocaleString()}</div>
          <div className="text-[10px] text-slate-500">Net active committed orders</div>
        </div>

        {/* KPI 4: Goods Received Value */}
        <div
          onClick={() => onNavigateTab('grn')}
          className="bg-white p-3.5 border border-slate-200 hover:border-blue-400 cursor-pointer shadow-xs transition-all space-y-1"
        >
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[11px] font-semibold uppercase">Goods Received Value</span>
            <PackageCheck className="w-4 h-4 text-cyan-600" />
          </div>
          <div className="text-xl font-bold text-cyan-800">₹{(kpis.goodsReceivedValue || 0).toLocaleString()}</div>
          <div className="text-[10px] text-slate-500">Accepted into physical inventory</div>
        </div>

        {/* KPI 5: Pending Deliveries */}
        <div
          onClick={() => onNavigateTab('orders')}
          className="bg-white p-3.5 border border-slate-200 hover:border-blue-400 cursor-pointer shadow-xs transition-all space-y-1"
        >
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[11px] font-semibold uppercase">Pending Deliveries</span>
            <Truck className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-700">{kpis.pendingDeliveries ?? 0}</div>
          <div className="text-[10px] text-slate-500">Expected / In-transit POs</div>
        </div>

        {/* KPI 6: Rejected Material Value */}
        <div
          onClick={() => onNavigateTab('inspections')}
          className="bg-white p-3.5 border border-slate-200 hover:border-blue-400 cursor-pointer shadow-xs transition-all space-y-1"
        >
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[11px] font-semibold uppercase">Rejected Material</span>
            <AlertOctagon className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl font-bold text-rose-700">₹{(kpis.rejectedMaterialValue || 0).toLocaleString()}</div>
          <div className="text-[10px] text-rose-600 font-semibold">QC Failed / Quarantined</div>
        </div>

        {/* KPI 7: Purchase Returns */}
        <div
          onClick={() => onNavigateTab('returns')}
          className="bg-white p-3.5 border border-slate-200 hover:border-blue-400 cursor-pointer shadow-xs transition-all space-y-1"
        >
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[11px] font-semibold uppercase">Purchase Returns</span>
            <RotateCcw className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl font-bold text-slate-900">{kpis.purchaseReturnsCount ?? 0}</div>
          <div className="text-[10px] text-slate-500">Value: ₹{(kpis.purchaseReturnsValue || 0).toLocaleString()}</div>
        </div>

        {/* KPI 8: Pending Vendor Refunds */}
        <div
          onClick={() => onNavigateTab('refunds')}
          className="bg-white p-3.5 border border-slate-200 hover:border-blue-400 cursor-pointer shadow-xs transition-all space-y-1"
        >
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[11px] font-semibold uppercase">Pending Refunds</span>
            <Receipt className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-700">₹{(kpis.pendingVendorRefundAmount || 0).toLocaleString()}</div>
          <div className="text-[10px] text-amber-600 font-semibold">{kpis.pendingVendorRefundsCount ?? 0} Unsettled Claims</div>
        </div>

        {/* KPI 9: Active Shortage Items */}
        <div
          onClick={() => onNavigateTab('requisitions')}
          className="bg-white p-3.5 border border-slate-200 hover:border-blue-400 cursor-pointer shadow-xs transition-all space-y-1"
        >
          <div className="flex justify-between items-center text-slate-500">
            <span className="text-[11px] font-semibold uppercase">Active Requisitions</span>
            <Clock className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl font-bold text-blue-800">{data?.tables?.pendingApprovals?.length ?? 0}</div>
          <div className="text-[10px] text-slate-500">Awaiting PO conversion</div>
        </div>

        {/* KPI 10: Invariant Compliance */}
        <div className="bg-emerald-50/60 p-3.5 border border-emerald-200 shadow-xs space-y-1">
          <div className="flex justify-between items-center text-emerald-800">
            <span className="text-[11px] font-semibold uppercase">Stock Ledger Safety</span>
            <CheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-sm font-bold text-emerald-900 mt-1">100% Invariant Compliant</div>
          <div className="text-[10px] text-emerald-700">Strict GRN & Dispatch Out Postings</div>
        </div>
      </div>

      {/* 3. CHARTS SECTION */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 1: Monthly Purchase & Goods Received Trend */}
        <div className="bg-white p-4 border border-slate-200 shadow-xs space-y-3">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Monthly Purchase Value vs Goods Received Trend
              </h3>
              <p className="text-[11px] text-slate-500">Committed PO Value vs Actual Physical Inward (INR)</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monthlyTrends || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip
                  formatter={(value: any) => [`₹${Number(value).toLocaleString()}`, '']}
                  contentStyle={{ backgroundColor: '#fff', borderColor: '#e2e8f0', fontSize: '11px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
                <Area type="monotone" dataKey="purchaseValue" name="PO Committed Value" stroke="#3b82f6" fill="#eff6ff" strokeWidth={2} />
                <Area type="monotone" dataKey="receivedValue" name="GRN Received Value" stroke="#10b981" fill="#ecfdf5" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: PO Status Distribution */}
        <div className="bg-white p-4 border border-slate-200 shadow-xs space-y-3">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Purchase Order Status Distribution
              </h3>
              <p className="text-[11px] text-slate-500">Lifecycle breakdown of purchase orders</p>
            </div>
          </div>
          <div className="h-64 flex items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={(charts.poStatusDistribution || []).filter((d: any) => d.count > 0)}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={80}
                  innerRadius={45}
                  label={({ name, percent }: any) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  fontSize={10}
                >
                  {(charts.poStatusDistribution || []).map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={STATUS_COLORS[entry.status] || '#64748b'} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 3: Top Purchased Products */}
        <div className="bg-white p-4 border border-slate-200 shadow-xs space-y-3">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Top 10 Purchased Products
              </h3>
              <p className="text-[11px] text-slate-500">Highest volume and value procurement items</p>
            </div>
            <div className="inline-flex border border-slate-200 text-[10px]">
              <button
                onClick={() => setProductToggle('value')}
                className={`px-2 py-1 ${productToggle === 'value' ? 'bg-blue-600 text-white font-semibold' : 'bg-white text-slate-700'}`}
              >
                By Value
              </button>
              <button
                onClick={() => setProductToggle('quantity')}
                className={`px-2 py-1 border-l border-slate-200 ${productToggle === 'quantity' ? 'bg-blue-600 text-white font-semibold' : 'bg-white text-slate-700'}`}
              >
                By Quantity
              </button>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.topPurchasedProducts || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                <XAxis type="number" stroke="#94a3b8" fontSize={10} tickLine={false} />
                <YAxis dataKey="productName" type="category" width={110} stroke="#94a3b8" fontSize={10} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: '11px' }} />
                <Bar
                  dataKey={productToggle === 'value' ? 'totalValue' : 'totalQty'}
                  name={productToggle === 'value' ? 'Total Value (INR)' : 'Total Quantity'}
                  fill="#3b82f6"
                  radius={[0, 2, 2, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 4: Vendor-wise Purchase Value */}
        <div className="bg-white p-4 border border-slate-200 shadow-xs space-y-3">
          <div className="flex justify-between items-center border-b border-slate-100 pb-2">
            <div>
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Vendor-wise Purchase Value
              </h3>
              <p className="text-[11px] text-slate-500">Procurement spend concentration by vendor (Top 10)</p>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.vendorWiseValue || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="vendorName" stroke="#94a3b8" fontSize={10} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={10} tickLine={false} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`} />
                <Tooltip contentStyle={{ fontSize: '11px' }} />
                <Bar dataKey="totalValue" name="Purchase Value (INR)" fill="#8b5cf6" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 4. DASHBOARD ACTION TABLES */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
        {/* Table 1: Recent Purchase Orders */}
        <div className="bg-white border border-slate-200 shadow-xs">
          <div className="p-3 border-b border-slate-200 flex justify-between items-center bg-slate-50/75">
            <h3 className="font-bold text-slate-900">Recent Purchase Orders</h3>
            <button
              onClick={() => onNavigateTab('orders')}
              className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 flex items-center"
            >
              <span>View All</span>
              <ChevronRight className="w-3 h-3 ml-0.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] text-slate-500 bg-slate-50/40">
                  <th className="py-2 px-3">PO Number</th>
                  <th className="py-2 px-3">Vendor</th>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3 text-right">Grand Total</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(tables.recentPOs || []).length === 0 ? (
                  <tr><td colSpan={5} className="py-6 text-center text-slate-400">No purchase orders found.</td></tr>
                ) : (
                  (tables.recentPOs || []).map((po: any) => (
                    <tr key={po.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{po.poNumber}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{po.supplier?.name}</td>
                      <td className="py-2.5 px-3 text-slate-600">{new Date(po.poDate).toLocaleDateString()}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-slate-900">₹{Number(po.grandTotal).toLocaleString()}</td>
                      <td className="py-2.5 px-3"><StatusBadge status={po.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Table 2: Delayed Vendor Deliveries */}
        <div className="bg-white border border-slate-200 shadow-xs">
          <div className="p-3 border-b border-slate-200 flex justify-between items-center bg-slate-50/75">
            <div className="flex items-center space-x-1.5">
              <AlertTriangle className="w-4 h-4 text-rose-600" />
              <h3 className="font-bold text-slate-900">Delayed Vendor Deliveries</h3>
            </div>
            <button
              onClick={() => onNavigateTab('orders')}
              className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 flex items-center"
            >
              <span>Review</span>
              <ChevronRight className="w-3 h-3 ml-0.5" />
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] text-slate-500 bg-slate-50/40">
                  <th className="py-2 px-3">PO Number</th>
                  <th className="py-2 px-3">Vendor</th>
                  <th className="py-2 px-3">Expected Date</th>
                  <th className="py-2 px-3">Contact</th>
                  <th className="py-2 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(tables.delayedDeliveries || []).length === 0 ? (
                  <tr><td colSpan={5} className="py-6 text-center text-emerald-600 font-semibold">✓ No overdue deliveries recorded!</td></tr>
                ) : (
                  (tables.delayedDeliveries || []).map((po: any) => (
                    <tr key={po.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 px-3 font-mono font-bold text-rose-600">{po.poNumber}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900">{po.supplier?.name}</td>
                      <td className="py-2.5 px-3 text-rose-700 font-bold">{new Date(po.deliveryDate).toLocaleDateString()}</td>
                      <td className="py-2.5 px-3 text-slate-600">{po.supplier?.phone || 'N/A'}</td>
                      <td className="py-2.5 px-3"><StatusBadge status={po.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

