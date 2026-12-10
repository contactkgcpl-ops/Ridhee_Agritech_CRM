import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Package,
  Layers,
  ArrowDownLeft,
  ArrowUpRight,
  ClipboardList,
  ArrowLeftRight,
  FileSpreadsheet,
  Plus,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Truck,
  RotateCcw,
  Boxes,
  Warehouse,
  DollarSign,
  Download,
  Calendar,
  X,
  Loader2,
  TrendingUp,
  Clock,
  ChevronRight,
  Factory
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { api } from '../services/api';
import { ProductionEntryTab } from '../modules/inventory/ProductionEntryTab';

export const InventoryPage: React.FC = () => {
  const { tab } = useParams<{ tab?: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const validTabs = ['dashboard', 'products', 'production', 'inward', 'outward', 'ledger', 'adjustments', 'reports'];
  const activeTab = tab && validTabs.includes(tab) ? tab : 'dashboard';

  const handleTabChange = (t: string) => {
    navigate(`/inventory/${t}`);
  };

  // ==========================================
  // TAB 1: INVENTORY DASHBOARD
  // ==========================================
  const { data: dashData, isLoading: dashLoading } = useQuery({
    queryKey: ['inventoryDashboard'],
    queryFn: async () => (await api.get('/inventory/dashboard')).data.data
  });

  // ==========================================
  // TAB 2: INVENTORY PRODUCT LIST
  // ==========================================
  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [stockStatusFilter, setStockStatusFilter] = useState('ALL');
  const [productPage, setProductPage] = useState(1);

  const { data: productsData, isLoading: productsLoading } = useQuery({
    queryKey: ['inventoryProducts', productSearch, categoryFilter, stockStatusFilter, productPage],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (productSearch) p.append('search', productSearch);
      if (categoryFilter !== 'ALL') p.append('category', categoryFilter);
      if (stockStatusFilter !== 'ALL') p.append('stockStatus', stockStatusFilter);
      p.append('page', String(productPage));
      p.append('limit', '15');
      return (await api.get(`/inventory/products?${p.toString()}`)).data;
    }
  });

  // ==========================================
  // TAB 3: STOCK INWARD (GRN)
  // ==========================================
  const [inwardSearch, setInwardSearch] = useState('');
  const [inwardPage, setInwardPage] = useState(1);

  const { data: inwardData, isLoading: inwardLoading } = useQuery({
    queryKey: ['stockInward', inwardSearch, inwardPage],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (inwardSearch) p.append('search', inwardSearch);
      p.append('page', String(inwardPage));
      p.append('limit', '15');
      return (await api.get(`/inventory/inward?${p.toString()}`)).data;
    }
  });

  // ==========================================
  // TAB 4: STOCK OUTWARD (DISPATCHES)
  // ==========================================
  const [outwardSearch, setOutwardSearch] = useState('');
  const [outwardPage, setOutwardPage] = useState(1);
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);

  const { data: outwardData, isLoading: outwardLoading } = useQuery({
    queryKey: ['stockOutward', outwardSearch, outwardPage],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (outwardSearch) p.append('search', outwardSearch);
      p.append('page', String(outwardPage));
      p.append('limit', '15');
      return (await api.get(`/inventory/outward?${p.toString()}`)).data;
    }
  });

  // Dispatch Form State
  const [dispatchForm, setDispatchForm] = useState({
    salesOrderId: '',
    customerName: '',
    dispatchDate: new Date().toISOString().split('T')[0],
    warehouseId: '',
    vehicleNumber: '',
    carrierName: '',
    trackingNumber: '',
    notes: '',
    items: [
      {
        salesOrderItemId: '',
        itemId: '',
        productId: '',
        productName: '',
        orderedQty: 0,
        alreadyDispatched: 0,
        remainingQty: 0,
        dispatchQty: 0,
        unit: 'KG'
      }
    ]
  });

  // Fetch approved / confirmed / partially dispatched orders eligible for dispatch
  const { data: approvedOrders = [] } = useQuery({
    queryKey: ['ordersForDispatch'],
    queryFn: async () => {
      const res = await api.get('/orders?status=APPROVED,CONFIRMED,IN_PROGRESS,PARTIALLY_DISPATCHED,PARTIALLY_COMPLETED&limit=50');
      return (res.data?.data || []).filter((ord: any) =>
        (ord.items || []).some((it: any) => Number(it.quantity) > Number(it.dispatchedQuantity || 0))
      );
    },
    enabled: dispatchModalOpen
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehousesList'],
    queryFn: async () => (await api.get('/inventory/warehouses')).data.data
  });

  const handleSelectOrderForDispatch = (orderId: string) => {
    const o = approvedOrders.find((ord: any) => ord.id === orderId);
    if (!o) return;
    setDispatchForm({
      ...dispatchForm,
      salesOrderId: o.id,
      customerName: o.customer?.name || o.customerName || 'Customer',
      warehouseId: warehouses.find((w: any) => w.isDefault)?.id || warehouses[0]?.id || '',
      items: (o.items || []).map((it: any) => {
        const ordered = Number(it.quantity || 0);
        const already = Number(it.dispatchedQuantity || 0);
        const remaining = Math.max(0, ordered - already);
        return {
          salesOrderItemId: it.id || '',
          itemId: it.itemId || '',
          productId: it.productId || '',
          productName: it.productNameSnapshot || it.product?.productName || it.item?.name || 'Product',
          orderedQty: ordered,
          alreadyDispatched: already,
          remainingQty: remaining,
          dispatchQty: remaining,
          unit: it.unit || 'KG'
        };
      })
    });
  };

  const dispatchMutation = useMutation({
    mutationFn: async (payload: any) => await api.post('/inventory/dispatch', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stockOutward'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryProducts'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryDashboard'] });
      queryClient.invalidateQueries({ queryKey: ['stockLedger'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['ordersForDispatch'] });
      queryClient.invalidateQueries({ queryKey: ['businessProfitLoss'] });
      setDispatchModalOpen(false);
      alert('Physical sales dispatch recorded! Usable inventory updated and audit ledger debited.');
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.response?.data?.error || 'Failed to record sales dispatch');
    }
  });

  const markOutwardDeliveredMutation = useMutation({
    mutationFn: async (dispatchId: string) => await api.post(`/inventory/dispatch/${dispatchId}/deliver`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['stockOutward'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to mark dispatch delivered');
    }
  });

  // ==========================================
  // TAB 5: STOCK LEDGER
  // ==========================================
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [ledgerType, setLedgerType] = useState('ALL');
  const [ledgerPage, setLedgerPage] = useState(1);

  const { data: ledgerData, isLoading: ledgerLoading } = useQuery({
    queryKey: ['stockLedger', ledgerSearch, ledgerType, ledgerPage],
    queryFn: async () => {
      const p = new URLSearchParams();
      if (ledgerSearch) p.append('search', ledgerSearch);
      if (ledgerType !== 'ALL') p.append('transactionType', ledgerType);
      p.append('page', String(ledgerPage));
      p.append('limit', '20');
      return (await api.get(`/inventory/stock-ledger?${p.toString()}`)).data;
    }
  });

  // ==========================================
  // TAB 6: ADJUSTMENTS & TRANSFERS
  // ==========================================
  const [adjModalOpen, setAdjModalOpen] = useState(false);
  const [transferModalOpen, setTransferModalOpen] = useState(false);

  const [adjForm, setAdjForm] = useState({
    itemId: '',
    warehouseId: '',
    quantity: '',
    unitCost: '',
    type: 'POSITIVE',
    reason: 'PHYSICAL_AUDIT',
    notes: ''
  });

  const [transferForm, setTransferForm] = useState({
    itemId: '',
    fromWarehouseId: '',
    toWarehouseId: '',
    quantity: '',
    notes: ''
  });

  const { data: allItemsList = [] } = useQuery({
    queryKey: ['allItemsSelect'],
    queryFn: async () => (await api.get('/inventory/items')).data.data
  });

  const adjustmentMutation = useMutation({
    mutationFn: async (payload: any) => await api.post('/inventory/adjustment', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventoryProducts'] });
      queryClient.invalidateQueries({ queryKey: ['stockLedger'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryDashboard'] });
      queryClient.invalidateQueries({ queryKey: ['businessProfitLoss'] });
      setAdjModalOpen(false);
      alert('Stock audit adjustment successfully recorded in ledger!');
    },
    onError: (err: any) => alert(err.response?.data?.error || 'Adjustment failed')
  });

  const transferMutation = useMutation({
    mutationFn: async (payload: any) => await api.post('/inventory/transfer', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['inventoryProducts'] });
      queryClient.invalidateQueries({ queryKey: ['stockLedger'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryDashboard'] });
      setTransferModalOpen(false);
      alert('Inter-warehouse stock transfer posted to audit ledger!');
    },
    onError: (err: any) => alert(err.response?.data?.error || 'Transfer failed')
  });

  // ==========================================
  // TAB 7: REPORTS HUB EXPORT
  // ==========================================
  const handleDownloadReport = async (reportType: string) => {
    try {
      const res = await api.get(`/inventory/reports/${reportType}`);
      const report = res.data.data;
      if (!report || !report.rows || report.rows.length === 0) {
        alert('No data available for this report.');
        return;
      }

      const headers = Object.keys(report.rows[0]);
      const csvRows = report.rows.map((r: any) =>
        headers.map((h) => `"${String(r[h] ?? '').replace(/"/g, '""')}"`).join(',')
      );
      const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...csvRows].join('\n');
      const encodedUri = encodeURI(csvContent);
      const link = document.createElement('a');
      link.setAttribute('href', encodedUri);
      link.setAttribute('download', `${reportType}_Report.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err: any) {
      alert('Failed to generate report export');
    }
  };

  const tabsConfig = [
    { key: 'dashboard', label: 'Inventory Dashboard', icon: Boxes },
    { key: 'products', label: 'Stock Product List', icon: Layers },
    { key: 'production', label: 'Production & Batches', icon: Factory },
    { key: 'inward', label: 'Stock Inward (GRN)', icon: ArrowDownLeft },
    { key: 'outward', label: 'Stock Outward (Dispatches)', icon: ArrowUpRight },
    { key: 'ledger', label: 'Stock Ledger', icon: ClipboardList },
    { key: 'adjustments', label: 'Adjustments & Transfers', icon: ArrowLeftRight },
    { key: 'reports', label: 'Reports Hub', icon: FileSpreadsheet }
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* Top Action Bar (Clean Header) */}
      <div className="bg-white border border-slate-200 p-3 shadow-2xs flex justify-end items-center gap-2">
        <button
          onClick={() => setDispatchModalOpen(true)}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-2xs rounded-none transition-colors"
        >
          <Truck className="w-3.5 h-3.5" />
          <span>Create Dispatch</span>
        </button>
        <button
          onClick={() => setAdjModalOpen(true)}
          className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center space-x-1.5 shadow-2xs rounded-none transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Audit Adjustment</span>
        </button>
      </div>

      {/* 7-Tab Navigation Bar */}
      <div className="bg-white border border-slate-200 overflow-x-auto shadow-2xs">
        <div className="flex border-b border-slate-100 min-w-max">
          {tabsConfig.map((t) => {
            const Icon = t.icon;
            const isActive = activeTab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => handleTabChange(t.key)}
                className={`flex items-center space-x-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all whitespace-nowrap ${
                  isActive
                    ? 'border-blue-600 text-blue-700 bg-blue-50/40'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-blue-600' : 'text-slate-400'}`} />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: INVENTORY DASHBOARD                                                */}
      {/* ========================================================================= */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Top 10 KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {/* 1. Total Products */}
            <div className="bg-white border border-slate-200 p-3.5 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Products</span>
              <div className="text-xl font-black text-slate-900 mt-1">
                {dashData?.totalProducts || 0}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Active SKU master records</p>
            </div>

            {/* 2. Total Stock Quantity */}
            <div className="bg-white border border-slate-200 p-3.5 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Stock Qty</span>
              <div className="text-xl font-black text-slate-900 mt-1">
                {Number(dashData?.totalStockQuantity || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Physical units in storage</p>
            </div>

            {/* 3. Total Inventory Purchase Value */}
            <div className="bg-white border border-slate-200 p-3.5 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Purchase Value</span>
              <div className="text-xl font-black text-indigo-700 mt-1">
                ₹{Number(dashData?.totalInventoryPurchaseValue || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Cumulative inward invoice rate</p>
            </div>

            {/* 4. Total Stock Available */}
            <div className="bg-white border border-slate-200 p-3.5 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Stock Available</span>
              <div className="text-xl font-black text-emerald-700 mt-1">
                {Number(dashData?.totalStockAvailable || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-[10px] text-emerald-600 mt-0.5">Free to allocate & dispatch</p>
            </div>

            {/* 5. Low Stock Products */}
            <div className="bg-white border border-slate-200 p-3.5 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Low Stock SKUs</span>
              <div className="text-xl font-black text-amber-600 mt-1">
                {dashData?.lowStockProducts || 0}
              </div>
              <p className="text-[10px] text-amber-600 mt-0.5">Below safety threshold</p>
            </div>

            {/* 6. Out of Stock Products */}
            <div className="bg-white border border-slate-200 p-3.5 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Out of Stock</span>
              <div className="text-xl font-black text-rose-600 mt-1">
                {dashData?.outOfStockProducts || 0}
              </div>
              <p className="text-[10px] text-rose-500 mt-0.5">Zero available balance</p>
            </div>

            {/* 7. Total Stock Reserved */}
            <div className="bg-white border border-slate-200 p-3.5 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Stock Reserved</span>
              <div className="text-xl font-black text-blue-600 mt-1">
                {Number(dashData?.totalStockReserved || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Allocated to pending orders</p>
            </div>

            {/* 8. Stock Inward This Month */}
            <div className="bg-white border border-slate-200 p-3.5 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Inward This Month</span>
              <div className="text-xl font-black text-emerald-700 mt-1">
                {Number(dashData?.stockInwardThisMonth || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Received through approved GRN</p>
            </div>

            {/* 9. Stock Outward This Month */}
            <div className="bg-white border border-slate-200 p-3.5 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Outward This Month</span>
              <div className="text-xl font-black text-blue-700 mt-1">
                {Number(dashData?.stockOutwardThisMonth || 0).toLocaleString('en-IN')}
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Dispatched to customers</p>
            </div>

            {/* 10. Total Inventory Valuation */}
            <div className="bg-white border border-slate-200 p-3.5 shadow-2xs bg-blue-50/20">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Total Valuation</span>
              <div className="text-xl font-black text-blue-900 mt-1">
                ₹{Number(dashData?.totalInventoryValuation || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </div>
              <p className="text-[10px] text-blue-700 mt-0.5 font-medium">FIFO asset value</p>
            </div>
          </div>

          {/* Quick Tables: Low Stock Alerts & Warehouses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Low Stock Alerts */}
            <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
              <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-500" />
                  <span>Immediate Restock Alerts</span>
                </span>
                <button
                  onClick={() => handleTabChange('products')}
                  className="text-blue-600 hover:underline text-[11px] font-semibold"
                >
                  View All &rarr;
                </button>
              </div>
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {dashData?.lowStockAlerts && dashData.lowStockAlerts.length > 0 ? (
                  dashData.lowStockAlerts.map((item: any) => (
                    <div key={item.id} className="p-3 flex items-center justify-between hover:bg-slate-50 text-xs">
                      <div>
                        <p className="font-semibold text-slate-800">{item.name}</p>
                        <p className="text-[10px] text-slate-400 font-mono">Code: {item.code || 'N/A'}</p>
                      </div>
                      <div className="text-right">
                        <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          {item.currentStock} {item.unit} (Min: {item.minStockLevel})
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="p-6 text-center text-xs text-slate-400">
                    All inventory levels are safely above minimum reorder points.
                  </div>
                )}
              </div>
            </div>

            {/* Warehouse Distribution */}
            <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
              <div className="p-3 border-b border-slate-100 flex items-center justify-between bg-slate-50">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center space-x-1.5">
                  <Warehouse className="w-4 h-4 text-blue-600" />
                  <span>Storage Locations & Warehouses</span>
                </span>
                <span className="text-[11px] text-slate-500">{warehouses.length} Active Sites</span>
              </div>
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                {warehouses.map((wh: any) => (
                  <div key={wh.id} className="p-3 flex items-center justify-between hover:bg-slate-50 text-xs">
                    <div>
                      <p className="font-semibold text-slate-800">{wh.name}</p>
                      <p className="text-[10px] text-slate-400 font-mono">Code: {wh.code} | {wh.city || 'Main Site'}</p>
                    </div>
                    <span className="px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      {wh._count?.batches || 0} Active Batches
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: INVENTORY PRODUCT LIST                                             */}
      {/* ========================================================================= */}
      {activeTab === 'products' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-white border border-slate-200 p-3 shadow-2xs flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px] relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search by product name, SKU or code..."
                value={productSearch}
                onChange={(e) => {
                  setProductSearch(e.target.value);
                  setProductPage(1);
                }}
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-none"
              />
            </div>

            <select
              value={stockStatusFilter}
              onChange={(e) => {
                setStockStatusFilter(e.target.value);
                setProductPage(1);
              }}
              className="text-xs border border-slate-300 py-1.5 px-3 focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
            >
              <option value="ALL">All Stock Statuses</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>
          </div>

          {/* Table */}
          <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                    <th className="p-3">Product Name</th>
                    <th className="p-3">Code</th>
                    <th className="p-3">Category</th>
                    <th className="p-3">Unit</th>
                    <th className="p-3 text-right">Opening</th>
                    <th className="p-3 text-right">Purchased</th>
                    <th className="p-3 text-right">Received (GRN)</th>
                    <th className="p-3 text-right">Dispatched</th>
                    <th className="p-3 text-right">Available Stock</th>
                    <th className="p-3 text-right">Avg Purchase Cost</th>
                    <th className="p-3 text-right">Stock Value</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {productsLoading ? (
                    <tr>
                      <td colSpan={12} className="p-8 text-center text-slate-500">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" />
                        <span className="block mt-2">Loading stock master records...</span>
                      </td>
                    </tr>
                  ) : !productsData?.data || productsData.data.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="p-8 text-center text-slate-400">
                        No product stock records found.
                      </td>
                    </tr>
                  ) : (
                    productsData.data.map((p: any) => {
                      const isLow = p.stockStatus === 'LOW_STOCK';
                      const isOut = p.stockStatus === 'OUT_OF_STOCK';

                      return (
                        <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="p-3 font-semibold text-slate-900">{p.name || p.productName || '—'}</td>
                          <td className="p-3 font-mono text-slate-600">{p.code || p.productCode || p.itemCode || '—'}</td>
                          <td className="p-3 text-slate-600">{p.category?.name || p.category || 'General'}</td>
                          <td className="p-3 font-mono text-slate-500">{p.unit || 'PCS'}</td>
                          <td className="p-3 text-right font-mono text-slate-500">{p.openingStock}</td>
                          <td className="p-3 text-right font-mono text-slate-600">{p.totalPurchasedQuantity}</td>
                          <td className="p-3 text-right font-mono text-emerald-700 font-semibold">{p.totalReceivedQuantity}</td>
                          <td className="p-3 text-right font-mono text-blue-700 font-semibold">{p.totalDispatchedQuantity}</td>
                          <td className="p-3 text-right font-mono font-bold text-slate-900">{p.availableStock}</td>
                          <td className="p-3 text-right font-mono text-slate-700">
                            ₹{Number(p.averagePurchaseCost).toFixed(2)}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-slate-900">
                            ₹{Number(p.currentStockValue).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                          </td>
                          <td className="p-3 text-center">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-none border ${
                                isOut
                                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                                  : isLow
                                  ? 'bg-amber-50 text-amber-700 border-amber-200'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              }`}
                            >
                              {p.stockStatus.replace('_', ' ')}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {productsData?.pagination && productsData.pagination.totalPages > 1 && (
              <div className="p-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-slate-50">
                <span>
                  Showing Page {productPage} of {productsData.pagination.totalPages} ({productsData.pagination.total} products)
                </span>
                <div className="flex space-x-1">
                  <button
                    disabled={productPage <= 1}
                    onClick={() => setProductPage((p) => p - 1)}
                    className="px-2.5 py-1 bg-white border border-slate-300 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    disabled={productPage >= productsData.pagination.totalPages}
                    onClick={() => setProductPage((p) => p + 1)}
                    className="px-2.5 py-1 bg-white border border-slate-300 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2B: PRODUCTION ENTRY & BATCH STOCK                                */}
      {/* ========================================================================= */}
      {activeTab === 'production' && <ProductionEntryTab />}

      {/* ========================================================================= */}
      {/* TAB 3: STOCK INWARD (APPROVED GRN)                                        */}
      {/* ========================================================================= */}
      {activeTab === 'inward' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 p-3 shadow-2xs flex items-center justify-between">
            <div className="relative w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search GRN #, PO # or Challan..."
                value={inwardSearch}
                onChange={(e) => {
                  setInwardSearch(e.target.value);
                  setInwardPage(1);
                }}
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-none"
              />
            </div>
            <span className="text-xs text-slate-500">
              Only approved & inspected physical GRNs increment inventory usable stock.
            </span>
          </div>

          <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                    <th className="p-3">GRN Date</th>
                    <th className="p-3">GRN #</th>
                    <th className="p-3">PO Reference</th>
                    <th className="p-3">Vendor</th>
                    <th className="p-3">Challan / Bill #</th>
                    <th className="p-3">Warehouse</th>
                    <th className="p-3 text-right">Items Accepted</th>
                    <th className="p-3 text-right">Inward Valuation</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {inwardLoading ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-500">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" />
                        <span className="block mt-2">Loading inward consignments...</span>
                      </td>
                    </tr>
                  ) : !inwardData?.data || inwardData.data.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-400">
                        No inward GRN consignments recorded yet.
                      </td>
                    </tr>
                  ) : (
                    inwardData.data.map((grn: any) => (
                      <tr key={grn.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-3 whitespace-nowrap text-slate-700">
                          {new Date(grn.receivedDate || grn.createdAt).toLocaleDateString()}
                        </td>
                        <td className="p-3 font-mono font-bold text-blue-600">{grn.grnNumber}</td>
                        <td className="p-3 font-mono text-slate-600">{grn.purchaseOrder?.poNumber || '—'}</td>
                        <td className="p-3 font-semibold text-slate-800">{grn.supplier?.name || 'Supplier'}</td>
                        <td className="p-3 font-mono text-slate-600">{grn.deliveryChallanNumber || '—'}</td>
                        <td className="p-3 text-slate-600">{grn.warehouse?.name || 'Main Warehouse'}</td>
                        <td className="p-3 text-right font-mono font-semibold text-emerald-700">
                          {grn.items?.reduce((s: number, i: any) => s + Number(i.acceptedQuantity || 0), 0) || 0}
                        </td>
                        <td className="p-3 text-right font-mono font-bold text-slate-900">
                          ₹{Number(grn.totalAcceptedValue || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </td>
                        <td className="p-3 text-center">
                          <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {grn.status || 'ACCEPTED'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: STOCK OUTWARD (SALES ORDER DISPATCHES)                             */}
      {/* ========================================================================= */}
      {activeTab === 'outward' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 p-3 shadow-2xs flex items-center justify-between">
            <div className="relative w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search dispatch #, SO # or vehicle..."
                value={outwardSearch}
                onChange={(e) => {
                  setOutwardSearch(e.target.value);
                  setOutwardPage(1);
                }}
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-none"
              />
            </div>
            <button
              onClick={() => setDispatchModalOpen(true)}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-2xs rounded-none transition-colors"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>Record New Dispatch</span>
            </button>
          </div>

          <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                    <th className="p-3">Dispatch Date</th>
                    <th className="p-3">Dispatch #</th>
                    <th className="p-3">Sales Order #</th>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Vehicle #</th>
                    <th className="p-3">Carrier / Tracking</th>
                    <th className="p-3 text-right">Units Dispatched</th>
                    <th className="p-3 text-right">Dispatch COGS (₹)</th>
                    <th className="p-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {outwardLoading ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-500">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" />
                        <span className="block mt-2">Loading sales order dispatches...</span>
                      </td>
                    </tr>
                  ) : !outwardData?.data || outwardData.data.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-400">
                        No sales order dispatches recorded yet.
                      </td>
                    </tr>
                  ) : (
                    outwardData.data.map((disp: any) => (
                      <tr key={disp.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-3 whitespace-nowrap text-slate-700">
                          {new Date(disp.dispatchDate).toLocaleDateString('en-IN')}
                        </td>
                        <td className="p-3 font-mono font-bold text-blue-600">{disp.dispatchNumber}</td>
                        <td className="p-3 font-mono text-slate-700 font-semibold">
                          {disp.salesOrder?.orderNumber || disp.orderNumber || '—'}
                        </td>
                        <td className="p-3 font-medium text-slate-800">{disp.customerName || 'Customer'}</td>
                        <td className="p-3 font-mono text-slate-600">{disp.vehicleNumber || '—'}</td>
                        <td className="p-3 text-slate-500">
                          {disp.transporterName || disp.carrierName || 'Self Transport'}
                        </td>
                        <td className="p-3 text-right font-mono font-bold text-blue-700">
                          {disp.totalDispatchedQty ??
                            disp.items?.reduce(
                              (s: number, i: any) => s + Number(i.dispatchedQuantity ?? i.quantityDispatched ?? 0),
                              0
                            ) ??
                            0}
                        </td>
                        <td className="p-3 text-right font-mono font-semibold text-slate-900">
                          ₹{Number(disp.totalCOGS || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center space-x-1.5">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold uppercase border ${
                                disp.status === 'DELIVERED'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}
                            >
                              {disp.status || 'DISPATCHED'}
                            </span>
                            {disp.status !== 'DELIVERED' && (
                              <button
                                onClick={() => markOutwardDeliveredMutation.mutate(disp.id)}
                                className="px-2 py-0.5 text-[10px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-none"
                              >
                                Deliver
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 5: STOCK AUDIT LEDGER                                                 */}
      {/* ========================================================================= */}
      {activeTab === 'ledger' && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 p-3 shadow-2xs flex flex-wrap items-center gap-3">
            <div className="flex-1 min-w-[200px] relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search ledger by product, reference # or reason..."
                value={ledgerSearch}
                onChange={(e) => {
                  setLedgerSearch(e.target.value);
                  setLedgerPage(1);
                }}
                className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-none"
              />
            </div>

            <select
              value={ledgerType}
              onChange={(e) => {
                setLedgerType(e.target.value);
                setLedgerPage(1);
              }}
              className="text-xs border border-slate-300 py-1.5 px-3 focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
            >
              <option value="ALL">All Transaction Types</option>
              <option value="PURCHASE_RECEIPT">GRN / Purchase Inward (+)</option>
              <option value="SALES_DISPATCH">Sales Dispatch Outward (-)</option>
              <option value="ADJUSTMENT_POSITIVE">Positive Audit Adjustment (+)</option>
              <option value="ADJUSTMENT_NEGATIVE">Negative Audit Adjustment (-)</option>
              <option value="TRANSFER_IN">Inter-Warehouse Transfer In (+)</option>
              <option value="TRANSFER_OUT">Inter-Warehouse Transfer Out (-)</option>
              <option value="PURCHASE_RETURN">Purchase Return Outward (-)</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                    <th className="p-3">Date & Time</th>
                    <th className="p-3">Type</th>
                    <th className="p-3">Product Name</th>
                    <th className="p-3">Warehouse</th>
                    <th className="p-3">Document Ref #</th>
                    <th className="p-3 text-right">In (+)</th>
                    <th className="p-3 text-right">Out (-)</th>
                    <th className="p-3 text-right">Balance</th>
                    <th className="p-3 text-right">Unit Rate (₹)</th>
                    <th className="p-3 text-right">Total Impact (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {ledgerLoading ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-500">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" />
                        <span className="block mt-2">Loading stock ledger audit entries...</span>
                      </td>
                    </tr>
                  ) : !ledgerData?.data || ledgerData.data.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="p-8 text-center text-slate-400">
                        No ledger transactions recorded yet.
                      </td>
                    </tr>
                  ) : (
                    ledgerData.data.map((tx: any) => {
                      const isInward = Number(tx.quantity) > 0;
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="p-3 whitespace-nowrap text-slate-600 font-mono">
                            {new Date(tx.createdAt).toLocaleString()}
                          </td>
                          <td className="p-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-none border ${
                                isInward
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-rose-50 text-rose-700 border-rose-200'
                              }`}
                            >
                              {tx.transactionType.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="p-3 font-semibold text-slate-900">{tx.productName || tx.item?.name || 'Product'}</td>
                          <td className="p-3 text-slate-600">{tx.warehouseName || tx.warehouse?.name || 'Main Warehouse'}</td>
                          <td className="p-3 font-mono font-semibold text-blue-600">{tx.referenceNumber || tx.referenceId || '—'}</td>
                          <td className="p-3 text-right font-mono font-bold text-emerald-600">
                            {isInward ? `+${Math.abs(Number(tx.quantity))}` : '—'}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-rose-600">
                            {!isInward ? `-${Math.abs(Number(tx.quantity))}` : '—'}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-slate-900">
                            {tx.balanceQuantity != null ? tx.balanceQuantity : '—'}
                          </td>
                          <td className="p-3 text-right font-mono text-slate-700">
                            ₹{Number(tx.unitCost || 0).toFixed(2)}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-slate-900">
                            ₹{Number(tx.totalCost || Math.abs(Number(tx.quantity) * Number(tx.unitCost || 0))).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {ledgerData?.pagination && ledgerData.pagination.totalPages > 1 && (
              <div className="p-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-slate-50">
                <span>
                  Showing Page {ledgerPage} of {ledgerData.pagination.totalPages} ({ledgerData.pagination.total} transactions)
                </span>
                <div className="flex space-x-1">
                  <button
                    disabled={ledgerPage <= 1}
                    onClick={() => setLedgerPage((p) => p - 1)}
                    className="px-2.5 py-1 bg-white border border-slate-300 disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button
                    disabled={ledgerPage >= ledgerData.pagination.totalPages}
                    onClick={() => setLedgerPage((p) => p + 1)}
                    className="px-2.5 py-1 bg-white border border-slate-300 disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 6: ADJUSTMENTS & TRANSFERS                                            */}
      {/* ========================================================================= */}
      {activeTab === 'adjustments' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Stock Audit Adjustment */}
          <div className="bg-white border border-slate-200 p-5 shadow-2xs">
            <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
              <ClipboardList className="w-5 h-5 text-blue-600" />
              <div>
                <h3 className="font-bold text-sm text-slate-800">Physical Stock Audit Adjustment</h3>
                <p className="text-[11px] text-slate-400">Reconcile variance discovered during stocktaking (+ / -)</p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!adjForm.itemId || !adjForm.warehouseId || !adjForm.quantity) {
                  alert('Please fill required fields');
                  return;
                }
                const qtyVal = Number(adjForm.quantity);
                const signedQty = adjForm.type === 'NEGATIVE' ? -Math.abs(qtyVal) : Math.abs(qtyVal);
                adjustmentMutation.mutate({
                  itemId: adjForm.itemId,
                  warehouseId: adjForm.warehouseId,
                  quantity: signedQty,
                  unitCost: Number(adjForm.unitCost || 0),
                  notes: `${adjForm.reason}: ${adjForm.notes}`
                });
              }}
              className="mt-4 space-y-3 text-xs"
            >
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Select Product *</label>
                <select
                  required
                  value={adjForm.itemId}
                  onChange={(e) => setAdjForm({ ...adjForm, itemId: e.target.value })}
                  className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
                >
                  <option value="">Select SKU / Item</option>
                  {allItemsList.map((it: any) => (
                    <option key={it.id} value={it.id}>
                      {it.name || it.productName} ({it.itemCode || it.code || 'No Code'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Warehouse *</label>
                  <select
                    required
                    value={adjForm.warehouseId}
                    onChange={(e) => setAdjForm({ ...adjForm, warehouseId: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
                  >
                    <option value="">Select Warehouse</option>
                    {warehouses.map((wh: any) => (
                      <option key={wh.id} value={wh.id}>
                        {wh.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Adjustment Direction *</label>
                  <select
                    value={adjForm.type}
                    onChange={(e) => setAdjForm({ ...adjForm, type: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none bg-white font-bold"
                  >
                    <option value="POSITIVE">Positive (+) Stock Gain</option>
                    <option value="NEGATIVE">Negative (-) Stock Loss / Damaged</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Quantity *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={adjForm.quantity}
                    onChange={(e) => setAdjForm({ ...adjForm, quantity: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Unit Valuation Rate (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={adjForm.unitCost}
                    onChange={(e) => setAdjForm({ ...adjForm, unitCost: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Reason / Cause</label>
                <select
                  value={adjForm.reason}
                  onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })}
                  className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
                >
                  <option value="PHYSICAL_AUDIT">Physical Stock Audit Discrepancy</option>
                  <option value="DAMAGE">Damaged / Expired in Transit</option>
                  <option value="FOUND_STOCK">Unrecorded Excess Stock Found</option>
                  <option value="THEFT_LOSS">Shrinkage / Unaccounted Shortage</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Notes / Audit Remarks</label>
                <input
                  type="text"
                  placeholder="Optional remarks"
                  value={adjForm.notes}
                  onChange={(e) => setAdjForm({ ...adjForm, notes: e.target.value })}
                  className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none"
                />
              </div>

              <button
                type="submit"
                disabled={adjustmentMutation.isPending}
                className="w-full py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-none disabled:opacity-50"
              >
                {adjustmentMutation.isPending ? 'Posting...' : 'Post Audit Adjustment'}
              </button>
            </form>
          </div>

          {/* Card 2: Inter-Warehouse Transfer */}
          <div className="bg-white border border-slate-200 p-5 shadow-2xs">
            <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
              <ArrowLeftRight className="w-5 h-5 text-indigo-600" />
              <div>
                <h3 className="font-bold text-sm text-slate-800">Inter-Warehouse Stock Transfer</h3>
                <p className="text-[11px] text-slate-400">Transfer usable finished goods between storage warehouses</p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!transferForm.itemId || !transferForm.fromWarehouseId || !transferForm.toWarehouseId || !transferForm.quantity) {
                  alert('Please fill required fields');
                  return;
                }
                if (transferForm.fromWarehouseId === transferForm.toWarehouseId) {
                  alert('Source and destination warehouses cannot be the same');
                  return;
                }
                transferMutation.mutate({
                  itemId: transferForm.itemId,
                  fromWarehouseId: transferForm.fromWarehouseId,
                  toWarehouseId: transferForm.toWarehouseId,
                  quantity: Number(transferForm.quantity),
                  notes: transferForm.notes
                });
              }}
              className="mt-4 space-y-3 text-xs"
            >
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Select Product *</label>
                <select
                  required
                  value={transferForm.itemId}
                  onChange={(e) => setTransferForm({ ...transferForm, itemId: e.target.value })}
                  className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
                >
                  <option value="">Select SKU / Item</option>
                  {allItemsList.map((it: any) => (
                    <option key={it.id} value={it.id}>
                      {it.name || it.productName} ({it.itemCode || it.code || 'No Code'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">From Warehouse *</label>
                  <select
                    required
                    value={transferForm.fromWarehouseId}
                    onChange={(e) => setTransferForm({ ...transferForm, fromWarehouseId: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
                  >
                    <option value="">Source Site</option>
                    {warehouses.map((wh: any) => (
                      <option key={wh.id} value={wh.id}>
                        {wh.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">To Warehouse *</label>
                  <select
                    required
                    value={transferForm.toWarehouseId}
                    onChange={(e) => setTransferForm({ ...transferForm, toWarehouseId: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
                  >
                    <option value="">Destination Site</option>
                    {warehouses.map((wh: any) => (
                      <option key={wh.id} value={wh.id}>
                        {wh.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Transfer Quantity *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  placeholder="0.00"
                  value={transferForm.quantity}
                  onChange={(e) => setTransferForm({ ...transferForm, quantity: e.target.value })}
                  className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none font-bold"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Transfer Notes / Waybill #</label>
                <input
                  type="text"
                  placeholder="Internal transfer reference"
                  value={transferForm.notes}
                  onChange={(e) => setTransferForm({ ...transferForm, notes: e.target.value })}
                  className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none"
                />
              </div>

              <button
                type="submit"
                disabled={transferMutation.isPending}
                className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-none disabled:opacity-50"
              >
                {transferMutation.isPending ? 'Processing Transfer...' : 'Execute Stock Transfer'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 7: REPORTS HUB                                                        */}
      {/* ========================================================================= */}
      {activeTab === 'reports' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            {
              id: 'stock-valuation',
              title: 'Stock Valuation Report',
              desc: 'Current physical inventory quantities, weighted average cost, and FIFO asset valuation.'
            },
            {
              id: 'low-stock',
              title: 'Low Stock & Reorder Report',
              desc: 'Products with stock at or below minimum threshold requiring immediate procurement.'
            },
            {
              id: 'stock-inward',
              title: 'Stock Inward (GRN) Report',
              desc: 'Historical vendor consignments physically inspected and received into inventory.'
            },
            {
              id: 'stock-outward',
              title: 'Stock Outward (Dispatches)',
              desc: 'Customer orders physically dispatched with COGS and carrier tracking details.'
            },
            {
              id: 'stock-ledger',
              title: 'Comprehensive Stock Ledger',
              desc: 'Chronological audit trail of all receipts, dispatches, transfers, and adjustments.'
            }
          ].map((rep) => (
            <div key={rep.id} className="bg-white border border-slate-200 p-4 shadow-2xs flex flex-col justify-between">
              <div>
                <h4 className="font-bold text-sm text-slate-800">{rep.title}</h4>
                <p className="text-xs text-slate-500 mt-1">{rep.desc}</p>
              </div>
              <button
                onClick={() => handleDownloadReport(rep.id)}
                className="mt-4 w-full py-2 bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-700 font-semibold text-xs flex items-center justify-center space-x-1.5 transition-colors rounded-none"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export to CSV</span>
              </button>
            </div>
          ))}
        </div>
      )}

      {/* ========================================================================= */}
      {/* DISPATCH MODAL                                                            */}
      {/* ========================================================================= */}
      {dispatchModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center space-x-2">
                <Truck className="w-4 h-4 text-blue-600" />
                <h2 className="font-bold text-sm text-slate-800">Record Sales Order Physical Dispatch</h2>
              </div>
              <button onClick={() => setDispatchModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!dispatchForm.salesOrderId || !dispatchForm.warehouseId) {
                  alert('Please select a Sales Order and Warehouse');
                  return;
                }
                dispatchMutation.mutate({
                  salesOrderId: dispatchForm.salesOrderId,
                  warehouseId: dispatchForm.warehouseId,
                  customerName: dispatchForm.customerName,
                  dispatchDate: dispatchForm.dispatchDate,
                  vehicleNumber: dispatchForm.vehicleNumber,
                  transporterName: dispatchForm.carrierName,
                  lrNumber: dispatchForm.trackingNumber,
                  notes: dispatchForm.notes,
                  items: dispatchForm.items
                    .filter((i) => Number(i.dispatchQty) > 0)
                    .map((i) => ({
                      salesOrderItemId: i.salesOrderItemId || undefined,
                      itemId: i.itemId || undefined,
                      productId: i.productId || undefined,
                      productName: i.productName,
                      unit: i.unit,
                      orderQuantity: Number(i.orderedQty),
                      dispatchedQuantity: Number(i.dispatchQty)
                    }))
                });
              }}
              className="p-4 space-y-4 text-xs"
            >
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Select Sales Order *</label>
                <select
                  required
                  value={dispatchForm.salesOrderId}
                  onChange={(e) => handleSelectOrderForDispatch(e.target.value)}
                  className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none bg-white font-medium"
                >
                  <option value="">Select an approved order</option>
                  {approvedOrders.map((ord: any) => (
                    <option key={ord.id} value={ord.id}>
                      {ord.orderNumber} — {ord.customer?.name || 'Customer'} (₹{Number(ord.grandTotal).toLocaleString('en-IN')})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Dispatch Date *</label>
                  <input
                    type="date"
                    required
                    value={dispatchForm.dispatchDate}
                    onChange={(e) => setDispatchForm({ ...dispatchForm, dispatchDate: e.target.value })}
                    className="w-full border border-slate-300 p-2 rounded-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Dispatch Warehouse *</label>
                  <select
                    required
                    value={dispatchForm.warehouseId}
                    onChange={(e) => setDispatchForm({ ...dispatchForm, warehouseId: e.target.value })}
                    className="w-full border border-slate-300 p-2 rounded-none bg-white"
                  >
                    <option value="">Select Warehouse</option>
                    {warehouses.map((wh: any) => (
                      <option key={wh.id} value={wh.id}>
                        {wh.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Vehicle Number</label>
                  <input
                    type="text"
                    placeholder="e.g. GJ-01-AB-1234"
                    value={dispatchForm.vehicleNumber}
                    onChange={(e) => setDispatchForm({ ...dispatchForm, vehicleNumber: e.target.value })}
                    className="w-full border border-slate-300 p-2 rounded-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Transporter / Carrier</label>
                  <input
                    type="text"
                    placeholder="e.g. VRL Logistics, Self Delivery"
                    value={dispatchForm.carrierName}
                    onChange={(e) => setDispatchForm({ ...dispatchForm, carrierName: e.target.value })}
                    className="w-full border border-slate-300 p-2 rounded-none"
                  />
                </div>
              </div>

              {/* Items to Dispatch */}
              {dispatchForm.items.length > 0 && (
                <div className="border border-slate-200">
                  <div className="p-2.5 bg-slate-50 font-bold border-b border-slate-200">Items to Dispatch</div>
                  <div className="p-2 space-y-2">
                    {dispatchForm.items.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-3 p-2 bg-slate-50/50">
                        <div className="flex-1">
                          <p className="font-semibold text-slate-800">{it.productName}</p>
                          <p className="text-[10px] text-slate-500">
                            Ordered: {it.orderedQty} {it.unit} | Remaining: {it.remainingQty} {it.unit}
                          </p>
                        </div>
                        <div className="w-32">
                          <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">Dispatch Qty</label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            max={it.remainingQty}
                            value={it.dispatchQty}
                            onChange={(e) => {
                              const newItems = [...dispatchForm.items];
                              newItems[idx].dispatchQty = Number(e.target.value);
                              setDispatchForm({ ...dispatchForm, items: newItems });
                            }}
                            className="w-full border border-slate-300 p-1 text-right font-bold rounded-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setDispatchModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-semibold rounded-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={dispatchMutation.isPending}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center space-x-1.5 rounded-none disabled:opacity-50"
                >
                  {dispatchMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Truck className="w-4 h-4" />}
                  <span>Confirm Dispatch & Deduct Stock</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
