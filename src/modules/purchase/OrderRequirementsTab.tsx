import React, { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ShoppingCart,
  FileText,
  RefreshCw,
  Search,
  CheckCircle2,
  Package,
  Layers,
  Plus,
  X,
  Loader2,
  ShoppingBag
} from 'lucide-react';
import { api } from '../../services/api';

interface OrderRequirementsTabProps {
  onNavigateTab: (tabKey: string, params?: any) => void;
}

export const OrderRequirementsTab: React.FC<OrderRequirementsTabProps> = ({ onNavigateTab }) => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [onlyShort, setOnlyShort] = useState(true);
  const [quickPoItem, setQuickPoItem] = useState<any>(null);
  const [poVendorId, setPoVendorId] = useState('');
  const [poQty, setPoQty] = useState<number>(0);
  const [poRate, setPoRate] = useState<number>(0);

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['orderShortages'],
    queryFn: async () => (await api.get('/purchase/order-shortages')).data.data,
    refetchInterval: 30000
  });

  const { data: vendors = [] } = useQuery({
    queryKey: ['vendorsListShortages'],
    queryFn: async () => (await api.get('/purchase/vendors')).data.data
  });

  const orderShortfalls = data?.orderShortfalls || [];
  const purchaseRequirements = data?.purchaseRequirements || [];
  const summary = data?.summary || {
    ordersWithShortageCount: 0,
    totalItemsRequiredCount: 0,
    shortItemsCount: 0,
    estimatedPurchaseCost: 0
  };

  const filteredRequirements = useMemo(() => {
    const q = search.trim().toLowerCase();
    return purchaseRequirements.filter((item: any) => {
      if (onlyShort && Number(item.shortageQuantity) <= 0) return false;
      if (!q) return true;
      return (
        item.itemName?.toLowerCase().includes(q) ||
        item.itemCode?.toLowerCase().includes(q) ||
        item.demandingOrders?.some((o: string) => o.toLowerCase().includes(q)) ||
        item.orderBreakdown?.some((b: any) => b.productName?.toLowerCase().includes(q))
      );
    });
  }, [purchaseRequirements, onlyShort, search]);

  const shortItemsToBuy = useMemo(
    () => purchaseRequirements.filter((r: any) => Number(r.shortageQuantity) > 0),
    [purchaseRequirements]
  );

  const singlePrMutation = useMutation({
    mutationFn: async (item: any) =>
      (
        await api.post('/purchase/requisitions/from-shortage', {
          itemId: item.itemId,
          suggestedPurchaseQty: item.netToPurchaseQty > 0 ? item.netToPurchaseQty : item.shortageQuantity,
          priority: 'HIGH',
          reason: `Order shortage for ${item.demandingOrders?.join(', ') || 'active orders'}`
        })
      ).data,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchaseRequisitions'] });
      queryClient.invalidateQueries({ queryKey: ['orderShortages'] });
      queryClient.invalidateQueries({ queryKey: ['stockShortageAlerts'] });
      alert('Purchase Requisition created successfully!');
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to create requisition');
    }
  });

  const bulkPrMutation = useMutation({
    mutationFn: async () => {
      const items = shortItemsToBuy.map((it: any) => ({
        itemId: it.itemId,
        productName: it.itemName,
        productCode: it.itemCode,
        quantity: it.netToPurchaseQty > 0 ? it.netToPurchaseQty : it.shortageQuantity,
        unit: it.unit,
        estimatedRate: it.estimatedRate || 0,
        notes: `Orders: ${it.demandingOrders?.join(', ')}`
      }));
      return (
        await api.post('/purchase/requisitions/from-shortages', {
          priority: 'HIGH',
          reason: 'Combined raw material & product shortage across active sales orders',
          items
        })
      ).data;
    },
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['purchaseRequisitions'] });
      queryClient.invalidateQueries({ queryKey: ['orderShortages'] });
      queryClient.invalidateQueries({ queryKey: ['stockShortageAlerts'] });
      const prNo = res?.data?.prNumber || 'Purchase Requisition';
      alert(`${prNo} created for all ${shortItemsToBuy.length} short items!`);
      onNavigateTab('requisitions');
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to create bulk requisition');
    }
  });

  const quickPoMutation = useMutation({
    mutationFn: async (payload: any) => (await api.post('/purchase/orders', payload)).data,
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['purchaseOrdersList'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseOrdersForGRN'] });
      queryClient.invalidateQueries({ queryKey: ['orderShortages'] });
      queryClient.invalidateQueries({ queryKey: ['stockShortageAlerts'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseDashboardAnalytics'] });
      setQuickPoItem(null);
      const poNo = res?.data?.poNumber || 'Purchase Order';
      alert(`${poNo} created! Approve & receive GRN when goods arrive to add stock.`);
      onNavigateTab('orders');
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to create Purchase Order');
    }
  });

  const openQuickPoModal = (item: any) => {
    const defaultVendor = item.suggestedVendors?.[0]?.vendorId || vendors[0]?.id || '';
    const defaultRate = item.suggestedVendors?.[0]?.price ?? item.estimatedRate ?? 0;
    const defaultQty = item.netToPurchaseQty > 0 ? item.netToPurchaseQty : item.shortageQuantity || item.orderRequiredQty;
    setQuickPoItem(item);
    setPoVendorId(defaultVendor);
    setPoRate(Number(defaultRate));
    setPoQty(Number(defaultQty));
  };

  const handleQuickPoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!poVendorId) {
      alert('Please select a Vendor / Supplier.');
      return;
    }
    if (poQty <= 0) {
      alert('Quantity must be greater than 0.');
      return;
    }

    quickPoMutation.mutate({
      supplierId: poVendorId,
      status: 'APPROVED',
      specialInstructions: `Created from Order Shortage (${quickPoItem.demandingOrders?.join(', ') || 'Stock MRP'})`,
      items: [
        {
          itemId: quickPoItem.itemId,
          productName: quickPoItem.itemName,
          productCode: quickPoItem.itemCode,
          quantity: Number(poQty),
          unit: quickPoItem.unit,
          unitRate: Number(poRate || 0),
          taxRate: 18
        }
      ]
    });
  };

  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 p-12 flex flex-col items-center justify-center text-xs text-slate-500">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600 mb-2" />
        <span>Calculating order shortfalls & raw material requirements...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Orders With Shortfall
          </span>
          <p className="text-2xl font-bold text-slate-900 mt-1">{summary.ordersWithShortageCount}</p>
          <span className="text-[11px] text-slate-500">Active orders needing stock/materials</span>
        </div>

        <div className="bg-white border border-rose-200 bg-rose-50/40 p-4">
          <span className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider block">
            Items / Materials Short
          </span>
          <p className="text-2xl font-bold text-rose-700 mt-1">{summary.shortItemsCount}</p>
          <span className="text-[11px] text-rose-600">Net items needed to buy now</span>
        </div>

        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Total Materials Needed
          </span>
          <p className="text-2xl font-bold text-indigo-700 mt-1">{summary.totalItemsRequiredCount}</p>
          <span className="text-[11px] text-slate-500">From recipe explosion + direct orders</span>
        </div>

        <div className="bg-white border border-slate-200 p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
            Est. Purchase Budget
          </span>
          <p className="text-2xl font-bold font-mono text-emerald-700 mt-1">
            ₹{Number(summary.estimatedPurchaseCost || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
          </p>
          <span className="text-[11px] text-slate-500">Estimated cost for short quantities</span>
        </div>
      </div>

      {/* Section 1: Combined 1-Screen Total to Purchase */}
      <div className="bg-white border border-slate-200">
        <div className="p-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Total Purchase Requirements (Order & Recipe Shortages)
              </h2>
              <p className="text-[11px] text-slate-500">
                Ready stock is deducted first; remaining order shortfall is exploded into raw materials & listed below.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search item or order #..."
                className="pl-8 pr-3 py-1.5 border border-slate-300 text-xs w-48 focus:outline-none focus:border-blue-500"
              />
            </div>

            <button
              type="button"
              onClick={() => setOnlyShort(!onlyShort)}
              className={`px-3 py-1.5 border font-semibold transition-colors ${
                onlyShort
                  ? 'bg-rose-50 border-rose-300 text-rose-700'
                  : 'bg-slate-50 border-slate-300 text-slate-700'
              }`}
            >
              {onlyShort ? 'Showing: Only Short' : 'Showing: All Required'}
            </button>

            <button
              type="button"
              onClick={() => refetch()}
              disabled={isFetching}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            {shortItemsToBuy.length > 0 && (
              <button
                type="button"
                disabled={bulkPrMutation.isPending}
                onClick={() => bulkPrMutation.mutate()}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold disabled:opacity-50"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>
                  {bulkPrMutation.isPending
                    ? 'Creating PR...'
                    : `Create PR for All (${shortItemsToBuy.length})`}
                </span>
              </button>
            )}
          </div>
        </div>

        {filteredRequirements.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
            <p className="font-bold text-slate-800 text-sm">No Purchase Shortages Found</p>
            <p className="text-[11px] text-slate-500 mt-1">
              All active sales orders are covered by ready finished stock and current raw material inventory.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  <th className="p-3">Material / Product</th>
                  <th className="p-3">Needed For Orders</th>
                  <th className="p-3 text-right">Total Needed</th>
                  <th className="p-3 text-right">In Stock</th>
                  <th className="p-3 text-right">Incoming (PO)</th>
                  <th className="p-3 text-right">Short / To Buy</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRequirements.map((item: any) => {
                  const isShort = Number(item.shortageQuantity) > 0;
                  return (
                    <tr key={item.itemId} className="hover:bg-slate-50/70">
                      <td className="p-3">
                        <div className="flex items-center space-x-2">
                          <span className="font-bold text-slate-900">{item.itemName}</span>
                          <span
                            className={`px-1.5 py-0.5 text-[10px] font-bold ${
                              item.itemType === 'RAW_MATERIAL'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-blue-50 text-blue-700 border border-blue-200'
                            }`}
                          >
                            {item.itemType === 'RAW_MATERIAL' ? 'RAW MATERIAL' : 'PRODUCT'}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-500">
                          {item.itemCode} • {item.category}
                        </span>
                      </td>

                      <td className="p-3 max-w-xs">
                        <div className="flex flex-wrap gap-1">
                          {(item.orderBreakdown || []).map((b: any, i: number) => (
                            <span
                              key={i}
                              className="inline-block px-1.5 py-0.5 bg-slate-100 border border-slate-200 text-[10px] text-slate-700"
                            >
                              <strong>{b.orderNumber}</strong>: {b.requiredQty} {item.unit} ({b.productName})
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="p-3 text-right font-mono font-bold text-slate-800">
                        {Number(item.orderRequiredQty).toFixed(2)} {item.unit}
                      </td>

                      <td className="p-3 text-right font-mono text-slate-700">
                        {Number(item.physicalStock).toFixed(2)} {item.unit}
                      </td>

                      <td className="p-3 text-right font-mono text-blue-700">
                        {Number(item.incomingQuantity || 0) > 0
                          ? `${Number(item.incomingQuantity).toFixed(2)} ${item.unit}`
                          : '-'}
                      </td>

                      <td className="p-3 text-right">
                        {isShort ? (
                          <span className="inline-block px-2 py-0.5 bg-rose-100 text-rose-800 border border-rose-300 font-mono font-bold">
                            {Number(item.shortageQuantity).toFixed(2)} {item.unit}
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                            In Stock
                          </span>
                        )}
                      </td>

                      <td className="p-3 text-right">
                        <div className="inline-flex items-center space-x-1.5">
                          <button
                            type="button"
                            disabled={singlePrMutation.isPending}
                            onClick={() => singlePrMutation.mutate(item)}
                            className="px-2 py-1 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px]"
                            title="Create Purchase Requisition"
                          >
                            + PR
                          </button>
                          <button
                            type="button"
                            onClick={() => openQuickPoModal(item)}
                            className="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-[11px]"
                            title="Create Purchase Order directly"
                          >
                            + Buy PO
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 2: Order-by-Order Shortfall Breakdown */}
      {orderShortfalls.length > 0 && (
        <div className="bg-white border border-slate-200">
          <div className="p-4 border-b border-slate-200 flex items-center space-x-2">
            <Layers className="w-4 h-4 text-indigo-600" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Order-by-Order Shortfall Breakdown ({orderShortfalls.length} Order Lines)
              </h3>
              <p className="text-[11px] text-slate-500">
                Shows Ordered Qty minus Ready Product Stock, and the Raw Materials needed for the shortfall.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {orderShortfalls.map((ord: any, idx: number) => (
              <div key={idx} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center space-x-2.5">
                    <Package className="w-4 h-4 text-blue-600" />
                    <span className="font-mono font-bold text-slate-900">{ord.orderNumber}</span>
                    <span className="text-slate-500">• {ord.customerName}</span>
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold text-[10px]">
                      {ord.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700">
                      Pending Order: <strong>{ord.pendingQty} {ord.unit}</strong>
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Ready Stock Used: <strong>{ord.readyStockUsed} {ord.unit}</strong>
                    </span>
                    <span className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 font-bold">
                      Shortfall: {ord.shortfallQty} {ord.unit}
                    </span>
                  </div>
                </div>

                <div className="pl-6">
                  <p className="font-semibold text-slate-800">
                    {ord.productName}{' '}
                    <span className="font-mono text-[10px] text-slate-500">({ord.productCode})</span>
                  </p>

                  {ord.hasRecipe && ord.ingredientsNeeded?.length > 0 ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {ord.ingredientsNeeded.map((ing: any, iIdx: number) => {
                        const ingShort = Math.max(0, Number(ing.requiredQty) - Number(ing.inStock));
                        return (
                          <div
                            key={iIdx}
                            className={`px-2.5 py-1.5 border text-[11px] ${
                              ingShort > 0
                                ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                                : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                            }`}
                          >
                            <span className="font-semibold">{ing.name}:</span> Need{' '}
                            <strong>
                              {ing.requiredQty} {ing.unit}
                            </strong>{' '}
                            | Stock: {ing.inStock} {ing.unit}
                            {ingShort > 0 && (
                              <span className="ml-1 font-bold text-rose-700">
                                (Short: {ingShort.toFixed(2)} {ing.unit})
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[11px] text-amber-700 mt-1">
                      Direct product (no formulation recipe) — buy{' '}
                      <strong>
                        {ord.shortfallQty} {ord.unit}
                      </strong>{' '}
                      from vendor.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Create Purchase Order Modal */}
      {quickPoItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div className="flex items-center space-x-2">
                <ShoppingBag className="w-4 h-4 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-sm">Quick Purchase Order</h3>
              </div>
              <button
                type="button"
                onClick={() => setQuickPoItem(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleQuickPoSubmit} className="space-y-3 text-xs">
              <div className="bg-slate-50 border border-slate-200 p-3">
                <p className="font-bold text-slate-900">
                  {quickPoItem.itemName}{' '}
                  <span className="font-mono text-slate-500">({quickPoItem.itemCode})</span>
                </p>
                <p className="text-[11px] text-rose-700 mt-0.5 font-semibold">
                  Required: {quickPoItem.orderRequiredQty} {quickPoItem.unit} | In Stock:{' '}
                  {quickPoItem.physicalStock} {quickPoItem.unit} | Short: {quickPoItem.shortageQuantity}{' '}
                  {quickPoItem.unit}
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Select Vendor / Supplier *</label>
                <select
                  required
                  value={poVendorId}
                  onChange={(e) => setPoVendorId(e.target.value)}
                  className="w-full p-2 border border-slate-300 bg-white"
                >
                  <option value="">-- Choose Supplier --</option>
                  {vendors.map((v: any) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.supplierCode})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Purchase Qty ({quickPoItem.unit}) *
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.001"
                    required
                    value={poQty}
                    onChange={(e) => setPoQty(Number(e.target.value))}
                    className="w-full p-2 border border-slate-300 font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Rate per {quickPoItem.unit} (₹)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={poRate}
                    onChange={(e) => setPoRate(Number(e.target.value))}
                    className="w-full p-2 border border-slate-300 font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setQuickPoItem(null)}
                  className="px-3.5 py-1.5 border border-slate-300 text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={quickPoMutation.isPending}
                  className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center space-x-1.5 disabled:opacity-50"
                >
                  {quickPoMutation.isPending ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>Create Purchase Order</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
