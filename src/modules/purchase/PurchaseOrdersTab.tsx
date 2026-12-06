import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ShoppingBag,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  Clock,
  Printer,
  Eye,
  Trash2,
  AlertTriangle,
  Building2,
  PackageCheck,
  Calendar,
  Send,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';

interface PurchaseOrdersTabProps {
  onNavigateTab: (tabKey: string, params?: any) => void;
}

export const PurchaseOrdersTab: React.FC<PurchaseOrdersTabProps> = ({ onNavigateTab }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [vendorFilter, setVendorFilter] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedPO, setSelectedPO] = useState<any>(null);

  const queryClient = useQueryClient();

  // Initial form state
  const initialFormState = {
    supplierId: '',
    quotationNumber: '',
    quotationDate: '',
    expectedDeliveryDate: '',
    deliveryTerms: '',
    paymentTerms: '',
    notes: '',
    freightCharges: 0,
    items: [
      {
        itemId: '',
        productName: '',
        productCode: '',
        hsnCode: '',
        quantity: 10,
        unit: 'PCS',
        unitPrice: 100,
        discountPercent: 0,
        taxRate: 18,
        notes: ''
      }
    ]
  };

  const [formData, setFormData] = useState(initialFormState);

  // Queries
  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['purchaseOrdersList', search, statusFilter, vendorFilter],
    queryFn: async () => {
      let query = `?search=${encodeURIComponent(search)}`;
      if (statusFilter) query += `&status=${statusFilter}`;
      if (vendorFilter) query += `&supplierId=${vendorFilter}`;
      const res = await api.get(`/purchase/orders${query}`);
      return res.data.data;
    }
  });

  const { data: vendors = [] } = useQuery({
    queryKey: ['vendorsListPO'],
    queryFn: async () => (await api.get('/purchase/vendors')).data.data
  });

  const { data: items = [] } = useQuery({
    queryKey: ['itemsListPO'],
    queryFn: async () => (await api.get('/inventory/items')).data.data
  });

  // Mutations
  const createOrderMutation = useMutation({
    mutationFn: async (payload: any) => {
      return (await api.post('/purchase/orders', payload)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchaseOrdersList'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseOrdersForGRN'] });
      queryClient.invalidateQueries({ queryKey: ['orderShortages'] });
      queryClient.invalidateQueries({ queryKey: ['stockShortageAlerts'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseDashboardAnalytics'] });
      setCreateModalOpen(false);
      setFormData(initialFormState);
      alert('Purchase Order successfully created!');
    },
    onError: (err: any) => {
      alert(`Error creating Purchase Order: ${err.response?.data?.message || err.message}`);
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return (await api.patch(`/purchase/orders/${id}/status`, { status })).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchaseOrdersList'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseOrdersForGRN'] });
      queryClient.invalidateQueries({ queryKey: ['orderShortages'] });
      queryClient.invalidateQueries({ queryKey: ['stockShortageAlerts'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseDashboardAnalytics'] });
    },
    onError: (err: any) => {
      alert(`Error updating order status: ${err.response?.data?.message || err.message}`);
    }
  });

  // Calculations for PO modal
  const handleVendorChange = (supplierId: string) => {
    const v = vendors.find((vend: any) => vend.id === supplierId);
    setFormData(prev => ({
      ...prev,
      supplierId,
      paymentTerms: v?.paymentTerms || prev.paymentTerms
    }));
  };

  const handleItemSelect = (index: number, itemId: string) => {
    const itm = items.find((i: any) => i.id === itemId);
    const updated = [...formData.items];
    updated[index] = {
      ...updated[index],
      itemId,
      productName: itm?.name || '',
      productCode: itm?.itemCode || itm?.code || '',
      hsnCode: itm?.hsnCode || '8414',
      unitPrice: Number(itm?.purchasePrice || itm?.standardCost || 100),
      unit: itm?.unit || 'KG'
    };
    setFormData({ ...formData, items: updated });
  };

  const updateItemRow = (index: number, field: string, val: any) => {
    const updated = [...formData.items];
    updated[index] = { ...updated[index], [field]: val };
    setFormData({ ...formData, items: updated });
  };

  const addItemRow = () => {
    setFormData({
      ...formData,
      items: [
        ...formData.items,
        {
          itemId: '',
          productName: '',
          productCode: '',
          hsnCode: '',
          quantity: 1,
          unit: 'PCS',
          unitPrice: 0,
          discountPercent: 0,
          taxRate: 18,
          notes: ''
        }
      ]
    });
  };

  const removeItemRow = (index: number) => {
    if (formData.items.length <= 1) return;
    setFormData({
      ...formData,
      items: formData.items.filter((_, idx) => idx !== index)
    });
  };

  // Math calculations
  const calculateTotals = () => {
    let subtotal = 0;
    let totalDiscount = 0;
    let totalTax = 0;

    formData.items.forEach(item => {
      const lineBase = (Number(item.quantity) || 0) * (Number(item.unitPrice) || 0);
      const discount = lineBase * ((Number(item.discountPercent) || 0) / 100);
      const taxable = lineBase - discount;
      const tax = taxable * ((Number(item.taxRate) || 0) / 100);

      subtotal += lineBase;
      totalDiscount += discount;
      totalTax += tax;
    });

    const taxableAmount = subtotal - totalDiscount;
    const freight = Number(formData.freightCharges) || 0;
    const grandTotal = Math.round(taxableAmount + totalTax + freight);

    return { subtotal, totalDiscount, taxableAmount, totalTax, freight, grandTotal };
  };

  const totals = calculateTotals();

  // Metrics
  const totalCount = orders.length;
  const pendingCount = orders.filter((o: any) => o.status === 'PENDING_APPROVAL').length;
  const approvedCount = orders.filter((o: any) => o.status === 'APPROVED' || o.status === 'PARTIALLY_RECEIVED').length;
  const completedCount = orders.filter((o: any) => o.status === 'COMPLETED').length;
  const totalValue = orders
    .filter((o: any) => o.status !== 'CANCELLED')
    .reduce((acc: number, curr: any) => acc + (Number(curr.grandTotal) || 0), 0);

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        <div className="bg-white p-3.5 border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total POs</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{totalCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Lifetime orders</div>
        </div>
        <div className="bg-white p-3.5 border border-amber-200 bg-amber-50/20">
          <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">Pending Approval</div>
          <div className="text-xl font-bold text-amber-800 mt-1">{pendingCount}</div>
          <div className="text-[11px] text-amber-600 mt-0.5">Awaiting management</div>
        </div>
        <div className="bg-white p-3.5 border border-blue-200 bg-blue-50/20">
          <div className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider">Open / Approved</div>
          <div className="text-xl font-bold text-blue-800 mt-1">{approvedCount}</div>
          <div className="text-[11px] text-blue-600 mt-0.5">Awaiting vendor receipt</div>
        </div>
        <div className="bg-white p-3.5 border border-emerald-200 bg-emerald-50/20">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Fully Received</div>
          <div className="text-xl font-bold text-emerald-800 mt-1">{completedCount}</div>
          <div className="text-[11px] text-emerald-600 mt-0.5">Completed fulfillment</div>
        </div>
        <div className="bg-white p-3.5 border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Active PO Value</div>
          <div className="text-xl font-bold text-slate-900 mt-1">₹{totalValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Excluding cancelled</div>
        </div>
      </div>

      {/* Strict Inventory Invariant Note */}
      <div className="bg-blue-50 border border-blue-200 px-4 py-2.5 flex items-center justify-between text-xs text-blue-800">
        <div className="flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 text-blue-600 flex-shrink-0" />
          <span>
            <strong>Inventory Control Invariant:</strong> Creating or approving a Purchase Order does <em>not</em> increase stock. Stock is only incremented when goods are physically received and accepted via a Goods Receipt Note (GRN).
          </span>
        </div>
      </div>

      {/* Filter and Actions Bar */}
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search PO #, supplier, or items..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-none focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs border border-slate-200 px-2.5 py-1.5 rounded-none bg-white focus:outline-none focus:border-blue-500"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="PENDING_APPROVAL">Pending Approval</option>
            <option value="APPROVED">Approved / Open</option>
            <option value="PARTIALLY_RECEIVED">Partially Received</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <select
            value={vendorFilter}
            onChange={(e) => setVendorFilter(e.target.value)}
            className="text-xs border border-slate-200 px-2.5 py-1.5 rounded-none bg-white focus:outline-none focus:border-blue-500"
          >
            <option value="">All Vendors</option>
            {vendors.map((v: any) => (
              <option key={v.id} value={v.id}>{v.name} ({v.supplierCode || v.code})</option>
            ))}
          </select>
        </div>

        <button
          onClick={() => setCreateModalOpen(true)}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Create Purchase Order</span>
        </button>
      </div>

      {/* Orders Table */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px] font-semibold">
            <tr>
              <th className="py-2.5 px-3">PO Number</th>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Supplier / Vendor</th>
              <th className="py-2.5 px-3">Delivery Date</th>
              <th className="py-2.5 px-3 text-right">Items</th>
              <th className="py-2.5 px-3 text-right">Grand Total</th>
              <th className="py-2.5 px-3 text-center">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">Loading purchase orders...</td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">
                  No purchase orders found matching the filter criteria.
                </td>
              </tr>
            ) : (
              orders.map((po: any) => (
                <tr key={po.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-3 font-semibold text-blue-600">
                    <button
                      onClick={() => setSelectedPO(po)}
                      className="hover:underline font-mono"
                    >
                      {po.poNumber}
                    </button>
                    {po.quotationNumber && (
                      <div className="text-[10px] text-slate-400 font-normal">
                        Ref: {po.quotationNumber}
                      </div>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">
                    {new Date(po.poDate).toLocaleDateString()}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-900">{po.supplier?.name || 'Unknown Supplier'}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{po.supplier?.supplierCode || po.supplier?.code}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">
                    {(po.deliveryDate || po.expectedDeliveryDate)
                      ? new Date(po.deliveryDate || po.expectedDeliveryDate).toLocaleDateString()
                      : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium text-slate-700">
                    {po.items?.length || 0} items
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                    ₹{Number(po.grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <StatusBadge status={po.status} />
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-1">
                    <button
                      onClick={() => setSelectedPO(po)}
                      title="View Details"
                      className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>

                    {/* DRAFT -> Submit for Approval */}
                    {po.status === 'DRAFT' && (
                      <button
                        onClick={() => updateStatusMutation.mutate({ id: po.id, status: 'PENDING_APPROVAL' })}
                        title="Submit for Approval"
                        className="p-1 text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* PENDING_APPROVAL -> Approve or Cancel */}
                    {po.status === 'PENDING_APPROVAL' && (
                      <>
                        <button
                          onClick={() => updateStatusMutation.mutate({ id: po.id, status: 'APPROVED' })}
                          title="Approve PO"
                          className="p-1 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            if (confirm(`Are you sure you want to cancel ${po.poNumber}?`)) {
                              updateStatusMutation.mutate({ id: po.id, status: 'CANCELLED' });
                            }
                          }}
                          title="Reject / Cancel"
                          className="p-1 text-rose-600 hover:text-rose-700 hover:bg-rose-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}

                    {/* APPROVED or PARTIALLY_RECEIVED -> Receive Goods (GRN) */}
                    {(po.status === 'APPROVED' || po.status === 'PARTIALLY_RECEIVED') && (
                      <button
                        onClick={() => onNavigateTab('grn', { poId: po.id, poNumber: po.poNumber })}
                        title="Receive Goods (Create GRN)"
                        className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-none text-[11px] font-medium inline-flex items-center space-x-1"
                      >
                        <PackageCheck className="w-3 h-3" />
                        <span>Receive GRN</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* CREATE PURCHASE ORDER MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center space-x-2">
                <ShoppingBag className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-800">Create New Purchase Order</h3>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-4 flex-1 text-xs">
              {/* Form Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Supplier / Vendor <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.supplierId}
                    onChange={(e) => handleVendorChange(e.target.value)}
                    className="w-full border border-slate-200 px-2.5 py-1.5 bg-white focus:outline-none focus:border-blue-500 text-xs"
                    required
                  >
                    <option value="">Select Vendor</option>
                    {vendors.map((v: any) => (
                      <option key={v.id} value={v.id}>{v.name} ({v.supplierCode || v.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Quotation Ref #
                  </label>
                  <input
                    type="text"
                    value={formData.quotationNumber}
                    onChange={(e) => setFormData({ ...formData, quotationNumber: e.target.value })}
                    placeholder="e.g. QUOT-2026-88"
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Expected Delivery Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    value={formData.expectedDeliveryDate}
                    onChange={(e) => setFormData({ ...formData, expectedDeliveryDate: e.target.value })}
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Payment Terms
                  </label>
                  <input
                    type="text"
                    value={formData.paymentTerms}
                    onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                    placeholder="e.g. Net 30 Days"
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Delivery Terms / IncoTerms
                  </label>
                  <input
                    type="text"
                    value={formData.deliveryTerms}
                    onChange={(e) => setFormData({ ...formData, deliveryTerms: e.target.value })}
                    placeholder="e.g. FOB Factory, Door Delivery"
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Freight / Shipping (₹)
                  </label>
                  <input
                    type="number"
                    value={formData.freightCharges}
                    onChange={(e) => setFormData({ ...formData, freightCharges: Number(e.target.value) || 0 })}
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs"
                  />
                </div>
              </div>

              {/* Items Section */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-slate-700 text-xs uppercase tracking-wide">
                    Order Items & Bill of Materials
                  </h4>
                  <button
                    type="button"
                    onClick={addItemRow}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium flex items-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item Row</span>
                  </button>
                </div>

                <div className="border border-slate-200 overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase font-semibold text-slate-600">
                      <tr>
                        <th className="py-2 px-2.5 w-[28%]">Product / Raw Material</th>
                        <th className="py-2 px-2 text-right w-[10%]">Qty</th>
                        <th className="py-2 px-2 text-center w-[8%]">Unit</th>
                        <th className="py-2 px-2 text-right w-[14%]">Rate (₹)</th>
                        <th className="py-2 px-2 text-right w-[10%]">Disc %</th>
                        <th className="py-2 px-2 text-right w-[10%]">Tax %</th>
                        <th className="py-2 px-2 text-right w-[14%]">Total (₹)</th>
                        <th className="py-2 px-2 w-[6%]"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {formData.items.map((row, idx) => {
                        const lineBase = (Number(row.quantity) || 0) * (Number(row.unitPrice) || 0);
                        const disc = lineBase * ((Number(row.discountPercent) || 0) / 100);
                        const tax = (lineBase - disc) * ((Number(row.taxRate) || 0) / 100);
                        const rowTotal = lineBase - disc + tax;

                        return (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="py-1.5 px-2.5">
                              <select
                                value={row.itemId}
                                onChange={(e) => handleItemSelect(idx, e.target.value)}
                                className="w-full border border-slate-200 px-2 py-1 text-xs bg-white focus:outline-none focus:border-blue-500"
                                required
                              >
                                <option value="">Select Item / Raw Material</option>
                                {items.map((item: any) => (
                                  <option key={item.id} value={item.id}>
                                    {item.name} ({item.itemCode || item.code})
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1.5 px-2">
                              <input
                                type="number"
                                min="0.01"
                                step="any"
                                value={row.quantity}
                                onChange={(e) => updateItemRow(idx, 'quantity', Number(e.target.value))}
                                className="w-full border border-slate-200 px-1.5 py-1 text-right text-xs"
                                required
                              />
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              <input
                                type="text"
                                value={row.unit}
                                onChange={(e) => updateItemRow(idx, 'unit', e.target.value)}
                                className="w-full border border-slate-200 px-1 py-1 text-center text-xs"
                              />
                            </td>
                            <td className="py-1.5 px-2">
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={row.unitPrice}
                                onChange={(e) => updateItemRow(idx, 'unitPrice', Number(e.target.value))}
                                className="w-full border border-slate-200 px-1.5 py-1 text-right text-xs"
                                required
                              />
                            </td>
                            <td className="py-1.5 px-2">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                value={row.discountPercent}
                                onChange={(e) => updateItemRow(idx, 'discountPercent', Number(e.target.value))}
                                className="w-full border border-slate-200 px-1.5 py-1 text-right text-xs"
                              />
                            </td>
                            <td className="py-1.5 px-2">
                              <select
                                value={row.taxRate}
                                onChange={(e) => updateItemRow(idx, 'taxRate', Number(e.target.value))}
                                className="w-full border border-slate-200 px-1 py-1 text-right text-xs bg-white"
                              >
                                <option value={0}>0%</option>
                                <option value={5}>5%</option>
                                <option value={12}>12%</option>
                                <option value={18}>18%</option>
                                <option value={28}>28%</option>
                              </select>
                            </td>
                            <td className="py-1.5 px-2 text-right font-semibold text-slate-800">
                              ₹{rowTotal.toFixed(2)}
                            </td>
                            <td className="py-1.5 px-2 text-center">
                              <button
                                type="button"
                                onClick={() => removeItemRow(idx)}
                                disabled={formData.items.length <= 1}
                                className="text-slate-400 hover:text-rose-600 disabled:opacity-30 p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Summary and Invariant info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="space-y-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                      Internal Notes & Specifications
                    </label>
                    <textarea
                      rows={3}
                      value={formData.notes}
                      onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                      placeholder="Special delivery instructions, quality expectations..."
                      className="w-full border border-slate-200 p-2 text-xs focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="bg-slate-50 p-3 border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span>₹{totals.subtotal.toFixed(2)}</span>
                  </div>
                  {totals.totalDiscount > 0 && (
                    <div className="flex justify-between text-emerald-600">
                      <span>Total Discount:</span>
                      <span>-₹{totals.totalDiscount.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Taxable Value:</span>
                    <span>₹{totals.taxableAmount.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Estimated Tax (GST):</span>
                    <span>₹{totals.totalTax.toFixed(2)}</span>
                  </div>
                  {totals.freight > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Freight Charges:</span>
                      <span>₹{totals.freight.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="border-t border-slate-200 pt-1.5 flex justify-between font-bold text-sm text-slate-900">
                    <span>Grand Total:</span>
                    <span>₹{totals.grandTotal.toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="text-[11px] text-slate-500">
                * Stock is not affected until GRN is processed.
              </div>
              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!formData.supplierId) {
                      alert('Please select a supplier');
                      return;
                    }
                    if (!formData.expectedDeliveryDate) {
                      alert('Please specify an expected delivery date');
                      return;
                    }
                    if (formData.items.some(i => !i.itemId)) {
                      alert('Please select items for all rows');
                      return;
                    }
                    createOrderMutation.mutate(formData);
                  }}
                  disabled={createOrderMutation.isPending}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {createOrderMutation.isPending ? 'Submitting...' : 'Create Purchase Order'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* PO DETAIL VIEW MODAL */}
      {selectedPO && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center space-x-2">
                <ShoppingBag className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-800">
                  Purchase Order: <span className="font-mono text-blue-600">{selectedPO.poNumber}</span>
                </h3>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200"
                  title="Print"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSelectedPO(null)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3 border border-slate-200">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">PO Date</div>
                  <div className="font-medium text-slate-800">{new Date(selectedPO.poDate).toLocaleDateString()}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Status</div>
                  <div className="mt-0.5"><StatusBadge status={selectedPO.status} /></div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Delivery Date</div>
                  <div className="font-medium text-slate-800">
                    {(selectedPO.deliveryDate || selectedPO.expectedDeliveryDate)
                      ? new Date(selectedPO.deliveryDate || selectedPO.expectedDeliveryDate).toLocaleDateString()
                      : 'N/A'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Payment Terms</div>
                  <div className="font-medium text-slate-800">{selectedPO.paymentTerms || 'Standard'}</div>
                </div>
              </div>

              {/* Vendor details */}
              <div className="border border-slate-200 p-3">
                <div className="font-semibold text-slate-700 uppercase text-[11px] mb-1">Supplier Details</div>
                <div className="font-bold text-slate-900">{selectedPO.supplier?.name}</div>
                <div className="text-slate-600">GSTIN: {selectedPO.supplier?.gstin || 'Unregistered'}</div>
                <div className="text-slate-600">{selectedPO.supplier?.address || selectedPO.supplier?.billingAddress || 'Address on file'}</div>
              </div>

              {/* Line Items */}
              <div className="border border-slate-200 overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold text-[11px]">
                    <tr>
                      <th className="py-2 px-3">Item Description</th>
                      <th className="py-2 px-3 text-right">Ordered</th>
                      <th className="py-2 px-3 text-right">Received</th>
                      <th className="py-2 px-3 text-right">Rate</th>
                      <th className="py-2 px-3 text-right">Tax</th>
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedPO.items?.map((item: any, i: number) => (
                      <tr key={i}>
                        <td className="py-2 px-3">
                          <div className="font-medium text-slate-800">{item.productName || item.item?.name || 'Raw Material Item'}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{item.productCode || item.item?.itemCode || item.item?.code}</div>
                        </td>
                        <td className="py-2 px-3 text-right font-medium">
                          {Number(item.quantity ?? item.orderedQuantity ?? 0)} {item.unit || item.item?.unit}
                        </td>
                        <td className="py-2 px-3 text-right font-medium text-emerald-600">
                          {Number(item.receivedQuantity || 0)} {item.unit || item.item?.unit}
                        </td>
                        <td className="py-2 px-3 text-right">₹{Number(item.unitRate ?? item.unitPrice ?? 0).toFixed(2)}</td>
                        <td className="py-2 px-3 text-right">₹{Number(item.taxAmount || 0).toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-bold">₹{Number(item.totalAmount).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Total breakdown */}
              <div className="flex justify-end">
                <div className="w-64 bg-slate-50 p-3 border border-slate-200 space-y-1 text-xs">
                  <div className="flex justify-between text-slate-600">
                    <span>Taxable Amount:</span>
                    <span>₹{Number(selectedPO.taxableAmount || 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Total Tax:</span>
                    <span>₹{Number(selectedPO.taxAmount || 0).toFixed(2)}</span>
                  </div>
                  {Number(selectedPO.freightCharges || 0) > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Freight:</span>
                      <span>₹{Number(selectedPO.freightCharges).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="border-t border-slate-200 pt-1 flex justify-between font-bold text-sm text-slate-900">
                    <span>Grand Total:</span>
                    <span>₹{Number(selectedPO.grandTotal).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-between items-center">
              <div>
                {(selectedPO.status === 'APPROVED' || selectedPO.status === 'PARTIALLY_RECEIVED') && (
                  <button
                    onClick={() => {
                      const poData = selectedPO;
                      setSelectedPO(null);
                      onNavigateTab('grn', { poId: poData.id, poNumber: poData.poNumber });
                    }}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center space-x-1"
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    <span>Proceed to Goods Receipt (GRN)</span>
                  </button>
                )}
              </div>
              <button
                onClick={() => setSelectedPO(null)}
                className="px-3.5 py-1.5 border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

