import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  ShoppingCart,
  DollarSign,
  PackageCheck,
  Receipt,
  Download,
  Calendar,
  AlertTriangle,
  ArrowUpRight,
  ArrowDownRight,
  Layers,
  Percent,
  CheckCircle2,
  PieChart as PieChartIcon,
  BarChart3,
  Boxes,
  Warehouse,
  HelpCircle,
  Loader2,
  RefreshCw,
  ExternalLink
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { api } from '../services/api';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#14b8a6'];

export const DashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const [datePreset, setDatePreset] = useState<string>('THIS_MONTH');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');

  const datePresets = [
    { id: 'TODAY', label: 'Today' },
    { id: 'YESTERDAY', label: 'Yesterday' },
    { id: 'THIS_WEEK', label: 'This Week' },
    { id: 'THIS_MONTH', label: 'This Month' },
    { id: 'LAST_MONTH', label: 'Last Month' },
    { id: 'LAST_3_MONTHS', label: 'Last 3 Months' },
    { id: 'THIS_QUARTER', label: 'This Quarter' },
    { id: 'THIS_FINANCIAL_YEAR', label: 'Financial Year' },
    { id: 'CUSTOM', label: 'Custom Range' }
  ];

  const queryParams = new URLSearchParams();
  queryParams.append('dateRange', datePreset);
  if (datePreset === 'CUSTOM' && customStart && customEnd) {
    queryParams.append('startDate', customStart);
    queryParams.append('endDate', customEnd);
  }

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['businessProfitLoss', datePreset, customStart, customEnd],
    queryFn: async () => {
      const res = await api.get(`/dashboard/profit-loss?${queryParams.toString()}`);
      return res.data.data;
    }
  });

  const handleExportCsv = () => {
    if (!data?.summaryTable) return;
    const headers = ['Particulars', 'Amount (INR)', '% of Net Sales', 'Accounting Formula'];
    const rows = data.summaryTable.map((row: any) => [
      `"${row.particulars}"`,
      row.amount,
      `${row.percentOfSales.toFixed(2)}%`,
      `"${row.formula}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((r: any) => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Business_PL_Report_${datePreset}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (isLoading && !data) {
    return (
      <div className="h-96 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
        <p className="text-xs text-slate-500 font-medium">Computing real-time Profit & Loss metrics...</p>
      </div>
    );
  }

  const kpi = data?.kpi || {
    totalSales: 0,
    totalGrossSales: 0,
    invoicedSales: 0,
    realizedCashPayments: 0,
    totalPurchase: 0,
    receivedPurchaseValue: 0,
    cogs: 0,
    grossProfit: 0,
    otherExpenses: 0,
    netProfit: 0,
    grossProfitMargin: 0,
    netProfitMargin: 0
  };

  const graphs = data?.graphs || {
    monthlySalesVsPurchase: [],
    grossVsNetProfit: [],
    expenseBreakdown: [],
    productProfits: [],
    monthlyPerformance: [],
    inventoryValuation: {
      currentStockQty: 0,
      currentStockValuation: 0,
      lowStockCount: 0,
      outOfStockCount: 0
    }
  };

  const summaryTable = data?.summaryTable || [];

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Date Range Filter & Actions Bar */}
      <div className="bg-white border border-slate-200 p-3 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          {/* Date Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {datePresets.map((preset) => (
              <button
                key={preset.id}
                onClick={() => setDatePreset(preset.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-none transition-all ${
                  datePreset === preset.id
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            ))}

            {datePreset === 'CUSTOM' && (
              <div className="flex items-center space-x-2 ml-2 pl-2 border-l border-slate-200">
                <input
                  type="date"
                  value={customStart}
                  onChange={(e) => setCustomStart(e.target.value)}
                  className="border border-slate-300 px-2 py-1 text-xs rounded-none bg-white"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={customEnd}
                  onChange={(e) => setCustomEnd(e.target.value)}
                  className="border border-slate-300 px-2 py-1 text-xs rounded-none bg-white"
                />
              </div>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center space-x-2 self-end sm:self-auto">
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="px-3 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center space-x-1.5 shadow-2xs transition-colors"
              title="Refresh Analytics"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-600 ${isFetching ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              onClick={handleExportCsv}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-2xs transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export P&L Report</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Primary 8 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Total Net Sales */}
        <div
          onClick={() => navigate('/orders')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-blue-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Total Net Sales</span>
            <div className="p-1.5 rounded-none bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            ₹{Number(kpi.totalSales).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>Sales of products sold (excl. GST)</span>
            <span className="font-semibold text-slate-700">Realized: ₹{Number(kpi.realizedCashPayments).toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Card 2: Sold Products Cost (COGS) */}
        <div
          onClick={() => navigate('/inventory')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-amber-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Sold Products Cost (COGS)</span>
            <div className="p-1.5 rounded-none bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white transition-colors">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            ₹{Number(kpi.cogs).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>Mfg/Purchase Bhav of sold items</span>
            <span className="font-semibold text-slate-700">
              {kpi.totalSales > 0 ? ((kpi.cogs / kpi.totalSales) * 100).toFixed(1) : 0}% of Sales
            </span>
          </div>
        </div>

        {/* Card 3: Gross Profit */}
        <div className="bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Gross Profit</span>
            <div className="p-1.5 rounded-none bg-emerald-50 text-emerald-600">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-black tracking-tight ${kpi.grossProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
            ₹{Number(kpi.grossProfit).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>Net Sales - Sold Products Cost</span>
            <span className="font-bold text-emerald-700">{kpi.grossProfitMargin}% Margin</span>
          </div>
        </div>

        {/* Card 4: Other Operating Expenses */}
        <div
          onClick={() => navigate('/expenses')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-blue-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Other Expenses</span>
            <div className="p-1.5 rounded-none bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white transition-colors">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            ₹{Number(kpi.otherExpenses).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>Salaries, rent & utilities</span>
            <span className="font-semibold text-slate-700">
              {kpi.totalSales > 0 ? ((kpi.otherExpenses / kpi.totalSales) * 100).toFixed(1) : 0}% of Sales
            </span>
          </div>
        </div>

        {/* Card 5: Net Profit */}
        <div className="bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Net Profit</span>
            <div className={`p-1.5 rounded-none ${kpi.netProfit >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
              {kpi.netProfit >= 0 ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
            </div>
          </div>
          <div className={`text-2xl font-black tracking-tight ${kpi.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
            ₹{Number(kpi.netProfit).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>Gross Profit - Other Expenses</span>
            <span className={`font-bold ${kpi.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
              {kpi.netProfitMargin}% Net
            </span>
          </div>
        </div>

        {/* Card 6: Unsold Stock in Inventory (Preserved Asset) */}
        <div
          onClick={() => navigate('/inventory')}
          className="bg-white border border-slate-200 p-4 shadow-2xs hover:border-indigo-400 transition-all cursor-pointer group"
        >
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Unsold Stock In Inventory</span>
            <div className="p-1.5 rounded-none bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
              <Warehouse className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900 tracking-tight">
            ₹{Number(graphs.inventoryValuation?.currentStockValuation || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>Safe in Warehouse (Not expensed)</span>
            <span className="font-semibold text-slate-700">{graphs.inventoryValuation?.currentStockQty || 0} Units</span>
          </div>
        </div>

        {/* Card 7: Gross Profit Margin % */}
        <div className="bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Gross Margin</span>
            <div className="p-1.5 rounded-none bg-sky-50 text-sky-600">
              <Percent className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-sky-700 tracking-tight">
            {kpi.grossProfitMargin}%
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>Gross Profit / Sales * 100</span>
            <span className="font-semibold text-slate-700">&ge; 20.0% Target</span>
          </div>
        </div>

        {/* Card 8: Net Profit Margin % */}
        <div className="bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">Net Margin</span>
            <div className={`p-1.5 rounded-none ${kpi.netProfitMargin >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-600'}`}>
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className={`text-2xl font-black tracking-tight ${kpi.netProfitMargin >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
            {kpi.netProfitMargin}%
          </div>
          <div className="mt-2 text-[11px] text-slate-500 flex items-center justify-between border-t border-slate-100 pt-1.5">
            <span>Net Profit / Sales * 100</span>
            <span className={`font-semibold ${kpi.netProfitMargin >= 10 ? 'text-emerald-600' : 'text-slate-700'}`}>
              {kpi.netProfitMargin >= 10 ? 'Healthy' : kpi.netProfitMargin >= 0 ? 'Profitable' : 'Deficit'}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Recharts Visualizations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Graph 1: Gross Profit vs Net Profit Trend */}
        <div className="bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Gross Profit vs Net Profit Trend
              </h3>
              <p className="text-[11px] text-slate-400">6-month profitability trajectory</p>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={graphs.grossVsNetProfit || []}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                />
                <Tooltip formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, '']} />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="grossProfit" name="Gross Profit" fill="#10b981" radius={[3, 3, 0, 0]} />
                <Line type="monotone" dataKey="netProfit" name="Net Profit" stroke="#0ea5e9" strokeWidth={2.5} dot={{ r: 3 }} />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Graph 2: Operating Expenses Breakdown */}
        <div className="bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Operating Expenses Breakdown
              </h3>
              <p className="text-[11px] text-slate-400">Head-wise operational overheads</p>
            </div>
            <Link to="/expenses" className="text-blue-600 hover:underline text-[11px] font-semibold flex items-center">
              <span>View All</span>
              <ExternalLink className="w-3 h-3 ml-1" />
            </Link>
          </div>

          <div className="h-64 flex flex-col justify-center">
            {graphs.expenseBreakdown && graphs.expenseBreakdown.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={graphs.expenseBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="45%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {graphs.expenseBreakdown.map((_: any, index: number) => (
                      <Cell key={`cell-exp-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: any) => [`₹${Number(val).toLocaleString('en-IN')}`, 'Amount']}
                  />
                  <Legend wrapperStyle={{ fontSize: '10px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-slate-400 text-xs py-10">
                <Receipt className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                <span>No expense data recorded in this period</span>
              </div>
            )}
          </div>
        </div>

        {/* Graph 3: Top Products by Profitability */}
        <div className="bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Top Products by Gross Profit
              </h3>
              <p className="text-[11px] text-slate-400">Contribution margin by product</p>
            </div>
            <Link to="/products" className="text-blue-600 hover:underline text-[11px] font-semibold flex items-center">
              <span>Catalog</span>
              <ExternalLink className="w-3 h-3 ml-1" />
            </Link>
          </div>

          <div className="h-64">
            {graphs.productProfits && graphs.productProfits.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  layout="vertical"
                  data={graphs.productProfits.slice(0, 5)}
                  margin={{ top: 0, right: 20, left: 20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                  <XAxis
                    type="number"
                    tick={{ fontSize: 10 }}
                    tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                  />
                  <YAxis
                    type="category"
                    dataKey="productName"
                    tick={{ fontSize: 10 }}
                    width={90}
                  />
                  <Tooltip
                    formatter={(val: any, name: any) => [
                      name === 'grossProfit' ? `₹${Number(val).toLocaleString('en-IN')}` : val,
                      'Gross Profit'
                    ]}
                  />
                  <Bar dataKey="grossProfit" name="Gross Profit" fill="#3b82f6" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center text-slate-400 text-xs py-10">
                <Boxes className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                <span>No product sales recorded in this period</span>
              </div>
            )}
          </div>
        </div>

        {/* Card 4: Inventory Valuation & Stock Health */}
        <div className="bg-white border border-slate-200 p-4 shadow-2xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Inventory Valuation & Health
              </h3>
              <Link to="/inventory" className="text-blue-600 hover:underline text-[11px] font-semibold flex items-center">
                <span>Manage</span>
                <ExternalLink className="w-3 h-3 ml-1" />
              </Link>
            </div>
            <p className="text-[11px] text-slate-400">Usable physical stock assets based on FIFO batches</p>

            <div className="mt-4 p-3 bg-slate-50 border border-slate-200">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                Current Stock Valuation
              </span>
              <div className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
                ₹{Number(graphs.inventoryValuation?.currentStockValuation || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Holding {Number(graphs.inventoryValuation?.currentStockQty || 0).toLocaleString('en-IN')} units in warehouse
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 mt-4">
            <div className="p-2.5 bg-amber-50/70 border border-amber-200">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Low Stock Alerts</span>
              <div className="text-lg font-black text-amber-900 mt-0.5">
                {graphs.inventoryValuation?.lowStockCount || 0} Items
              </div>
              <p className="text-[10px] text-amber-700 mt-0.5">Below reorder point</p>
            </div>

            <div className="p-2.5 bg-rose-50/70 border border-rose-200">
              <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Out of Stock</span>
              <div className="text-lg font-black text-rose-900 mt-0.5">
                {graphs.inventoryValuation?.outOfStockCount || 0} Items
              </div>
              <p className="text-[10px] text-rose-700 mt-0.5">Immediate PO needed</p>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Comprehensive Profit & Loss Summary Breakdown Table */}
      <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
          <div>
            <h2 className="font-bold text-sm text-slate-800">Financial Performance Statement (P&L Breakdown)</h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Standard accounting calculations distinguishing Net Sales, COGS, Gross Profit, and Operating Overheads.
            </p>
          </div>
          <span className="text-xs text-slate-500 font-mono">Currency: INR (₹)</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100/70 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                <th className="p-3">Particulars / Account Head</th>
                <th className="p-3 text-right">Amount (₹)</th>
                <th className="p-3 text-right">% of Net Sales</th>
                <th className="p-3">Accounting Calculation & Basis</th>
                <th className="p-3 text-center">Drilldown</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {summaryTable.map((row: any, idx: number) => {
                const isNetProfit = row.particulars.includes('Net Profit');
                const isGrossProfit = row.particulars.includes('Gross Profit');
                const isSales = row.particulars.includes('Net Sales');

                return (
                  <tr
                    key={idx}
                    className={`transition-colors ${
                      isNetProfit
                        ? 'bg-emerald-50/50 font-bold text-slate-900'
                        : isGrossProfit
                        ? 'bg-blue-50/40 font-semibold text-slate-900'
                        : 'hover:bg-slate-50/80 text-slate-700'
                    }`}
                  >
                    <td className="p-3 font-semibold flex items-center space-x-2">
                      <span>{row.particulars}</span>
                    </td>
                    <td className="p-3 text-right font-mono font-bold">
                      ₹{Number(row.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="p-3 text-right font-mono font-medium">
                      {row.percentOfSales.toFixed(2)}%
                    </td>
                    <td className="p-3 text-slate-500 font-mono text-[11px]">
                      {row.formula}
                    </td>
                    <td className="p-3 text-center">
                      {row.drilldownUrl ? (
                        <button
                          onClick={() => navigate(row.drilldownUrl)}
                          className="px-2 py-0.5 text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          View Details &rarr;
                        </button>
                      ) : (
                        '—'
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
