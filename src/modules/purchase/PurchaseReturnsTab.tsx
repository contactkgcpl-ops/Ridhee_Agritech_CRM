import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  RotateCcw,
  Plus,
  Search,
  CheckCircle,
  Truck,
  Eye,
  AlertTriangle,
  Building2,
  DollarSign,
  Send,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';

interface PurchaseReturnsTabProps {
  onNavigateTab: (tabKey: string, params?: any) => void;
  navigationParams?: any;
}

export const PurchaseReturnsTab: React.FC<PurchaseReturnsTabProps> = ({ onNavigateTab, navigationParams }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [dispatchModalReturn, setDispatchModalReturn] = useState<any>(null);
  const [selectedReturn, setSelectedReturn] = useState<any>(null);

  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    supplierId: '',
    purchaseOrderId: '',
    grnId: '',
    reason: 'Damaged Goods',
    remarks: '',
    expectedSettlement: 'CREDIT_NOTE',
    items: [
      {
        itemId: '',
        quantity: 1,
        unit: 'PCS',
        unitPrice: 100,
        taxRate: 18,
        batchNumber: '',
        reason: 'Failed quality check'
      }
    ]
  });

  const [dispatchData, setDispatchData] = useState({
    transporterName: '',
    trackingNumber: '',
    vehicleNumber: ''
  });

  // Queries
  const { data: returns = [], isLoading } = useQuery({
    queryKey: ['purchaseReturnsList', search, statusFilter],
    queryFn: async () => {
      let query = `?search=${encodeURIComponent(search)}`;
      if (statusFilter) query += `&status=${statusFilter}`;
      const res = await api.get(`/purchase/returns${query}`);
      return res.data.data;
    }
  });

  const { data: vendors = [] } = useQuery({
    queryKey: ['vendorsListPRN'],
    queryFn: async () => (await api.get('/purchase/vendors')).data.data
  });

  const { data: items = [] } = useQuery({
    queryKey: ['itemsListPRN'],
    queryFn: async () => (await api.get('/inventory/items')).data.data
  });

  const { data: grns = [] } = useQuery({
    queryKey: ['grnsListPRN'],
    queryFn: async () => (await api.get('/purchase/grn')).data.data
  });

  // Mutations
  const createReturnMutation = useMutation({
    mutationFn: async (payload: any) => {
      return (await api.post('/purchase/returns', payload)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchaseReturnsList'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseDashboardAnalytics'] });
      setCreateModalOpen(false);
      alert('Purchase Return successfully initiated!');
    },
    onError: (err: any) => {
      alert(`Error creating Return: ${err.response?.data?.message || err.message}`);
    }
  });

  const dispatchMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      return (await api.post(`/purchase/returns/${id}/dispatch`, data)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchaseReturnsList'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseDashboardAnalytics'] });
      setDispatchModalReturn(null);
      alert('Purchase Return physically dispatched! Inventory batch stock has been safely reduced.');
    },
    onError: (err: any) => {
      alert(`Dispatch error: ${err.response?.data?.message || err.message}`);
    }
  });

  const addItemRow = () => {
    setFormData({
      ...formData,
      items: [
        ...formData.items,
        {
          itemId: '',
          quantity: 1,
          unit: 'PCS',
          unitPrice: 0,
          taxRate: 18,
          batchNumber: '',
          reason: 'Material defect'
        }
      ]
    });
  };

  const removeItemRow = (idx: number) => {
    if (formData.items.length <= 1) return;
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== idx)
    });
  };

  const updateItemRow = (index: number, field: string, val: any) => {
    const updated = [...formData.items];
    updated[index] = { ...updated[index], [field]: val };
    setFormData({ ...formData, items: updated });
  };

  // Metrics
  const totalReturns = returns.length;
  const dispatchedCount = returns.filter((r: any) => r.status === 'DISPATCHED' || r.status === 'COMPLETED').length;
  const pendingRefundValue = returns
    .filter((r: any) => r.refundStatus !== 'REFUNDED')
    .reduce((acc: number, curr: any) => {
      const total = Number(curr.totalAmount) || 0;
      const rec = Number(curr.refundReceivedAmount) || 0;
      return acc + Math.max(0, total - rec);
    }, 0);

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Return Notes</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{totalReturns}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Debit memo records</div>
        </div>
        <div className="bg-white p-3.5 border border-blue-200 bg-blue-50/20">
          <div className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider">Physically Dispatched</div>
          <div className="text-xl font-bold text-blue-800 mt-1">{dispatchedCount}</div>
          <div className="text-[11px] text-blue-600 mt-0.5">Goods shipped back</div>
        </div>
        <div className="bg-white p-3.5 border border-amber-200 bg-amber-50/20">
          <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">Pending Vendor Refunds</div>
          <div className="text-xl font-bold text-amber-800 mt-1">₹{pendingRefundValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
          <div className="text-[11px] text-amber-600 mt-0.5">Awaiting credit note / refund</div>
        </div>
        <div className="bg-white p-3.5 border border-emerald-200 bg-emerald-50/20">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Settled & Completed</div>
          <div className="text-xl font-bold text-emerald-800 mt-1">
            {returns.filter((r: any) => r.refundStatus === 'REFUNDED').length}
          </div>
          <div className="text-[11px] text-emerald-600 mt-0.5">Fully reconciled</div>
        </div>
      </div>

      {/* Invariant Banner */}
      <div className="bg-amber-50 border border-amber-200 px-4 py-2.5 flex items-center justify-between text-xs text-amber-800">
        <div className="flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
          <span>
            <strong>Inventory Control Invariant:</strong> Stock is only physically deducted from warehouse batches and the inventory ledger upon <em>Physical Dispatch</em> of the return. Raising a return note drafts the request without prematurely reducing physical stock.
          </span>
        </div>
      </div>

      {/* Filters and Actions */}
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search Return #, supplier, items..."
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
            <option value="APPROVED">Approved</option>
            <option value="DISPATCHED">Dispatched</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>

        <button
          onClick={() => setCreateModalOpen(true)}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Create Purchase Return</span>
        </button>
      </div>

      {/* Returns Table */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px] font-semibold">
            <tr>
              <th className="py-2.5 px-3">Return Number</th>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Supplier / Vendor</th>
              <th className="py-2.5 px-3">Reason</th>
              <th className="py-2.5 px-3 text-right">Return Value</th>
              <th className="py-2.5 px-3 text-center">Dispatch Status</th>
              <th className="py-2.5 px-3 text-center">Refund Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">Loading purchase returns...</td>
              </tr>
            ) : returns.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">
                  No Purchase Returns on file.
                </td>
              </tr>
            ) : (
              returns.map((ret: any) => (
                <tr key={ret.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-3 font-semibold text-blue-600 font-mono">
                    <button onClick={() => setSelectedReturn(ret)} className="hover:underline">
                      {ret.returnNumber}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">
                    {new Date(ret.returnDate).toLocaleDateString()}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-900">{ret.Supplier?.name}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{ret.Supplier?.supplierCode || ret.Supplier?.code}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">
                    {ret.reason}
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-slate-900">
                    ₹{Number(ret.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <StatusBadge status={ret.status} />
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className={`px-2 py-0.5 text-[10px] font-semibold ${
                      ret.refundStatus === 'REFUNDED' ? 'bg-emerald-100 text-emerald-800' :
                      ret.refundStatus === 'PARTIALLY_REFUNDED' ? 'bg-blue-100 text-blue-800' :
                      'bg-amber-100 text-amber-800'
                    }`}>
                      {ret.refundStatus}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right space-x-1">
                    <button
                      onClick={() => setSelectedReturn(ret)}
                      title="View Details"
                      className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>

                    {/* If APPROVED or DRAFT -> Dispatch Goods */}
                    {ret.status !== 'DISPATCHED' && ret.status !== 'COMPLETED' && (
                      <button
                        onClick={() => {
                          setDispatchModalReturn(ret);
                          setDispatchData({ transporterName: '', trackingNumber: '', vehicleNumber: '' });
                        }}
                        title="Dispatch Goods (Deduct Inventory)"
                        className="px-2 py-0.5 bg-blue-600 hover:bg-blue-700 text-white rounded-none text-[11px] font-medium inline-flex items-center space-x-1"
                      >
                        <Truck className="w-3 h-3" />
                        <span>Dispatch</span>
                      </button>
                    )}

                    {/* Record Refund */}
                    {ret.refundStatus !== 'REFUNDED' && (
                      <button
                        onClick={() => onNavigateTab('refunds', { returnId: ret.id, returnNumber: ret.returnNumber, supplierId: ret.supplierId })}
                        title="Record Vendor Refund"
                        className="px-2 py-0.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-none text-[11px] font-medium inline-flex items-center space-x-1"
                      >
                        <DollarSign className="w-3 h-3" />
                        <span>Refund</span>
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* CREATE RETURN MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center space-x-2">
                <RotateCcw className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-800">Initiate Purchase Return</h3>
              </div>
              <button onClick={() => setCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3.5 text-xs flex-1">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Vendor / Supplier <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.supplierId}
                    onChange={(e) => setFormData({ ...formData, supplierId: e.target.value })}
                    className="w-full border border-slate-200 px-2.5 py-1.5 bg-white text-xs"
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
                    Primary Reason <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.reason}
                    onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                    className="w-full border border-slate-200 px-2.5 py-1.5 bg-white text-xs font-medium"
                  >
                    <option value="Damaged Goods">Damaged Goods</option>
                    <option value="Quality Inspection Rejection">Quality Inspection Rejection</option>
                    <option value="Excess Consignment Delivered">Excess Consignment Delivered</option>
                    <option value="Wrong Item / Specification">Wrong Item / Specification</option>
                    <option value="Short Shelf-Life / Expired">Short Shelf-Life / Expired</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Expected Settlement <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.expectedSettlement}
                    onChange={(e) => setFormData({ ...formData, expectedSettlement: e.target.value })}
                    className="w-full border border-slate-200 px-2.5 py-1.5 bg-white text-xs"
                  >
                    <option value="CREDIT_NOTE">Vendor Credit Note</option>
                    <option value="BANK_REFUND">Bank Refund</option>
                    <option value="REPLACEMENT">Stock Replacement</option>
                  </select>
                </div>
              </div>

              {/* Items Table */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-slate-700 text-xs uppercase tracking-wide">
                    Items to Return
                  </h4>
                  <button
                    type="button"
                    onClick={addItemRow}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-medium flex items-center space-x-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="border border-slate-200 overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase font-semibold text-slate-600">
                      <tr>
                        <th className="py-2 px-2.5 w-[35%]">Item / Material</th>
                        <th className="py-2 px-2 text-right w-[12%]">Return Qty</th>
                        <th className="py-2 px-2 text-right w-[15%]">Rate (₹)</th>
                        <th className="py-2 px-2 text-right w-[12%]">Tax %</th>
                        <th className="py-2 px-2 w-[18%]">Batch #</th>
                        <th className="py-2 px-2 w-[8%]"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {formData.items.map((row, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 px-2.5">
                            <select
                              value={row.itemId}
                              onChange={(e) => updateItemRow(idx, 'itemId', e.target.value)}
                              className="w-full border border-slate-200 px-2 py-1 text-xs bg-white"
                              required
                            >
                              <option value="">Select Item</option>
                              {items.map((i: any) => (
                                <option key={i.id} value={i.id}>{i.name} ({i.itemCode || i.code})</option>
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
                          <td className="py-1.5 px-2">
                            <input
                              type="text"
                              value={row.batchNumber}
                              onChange={(e) => updateItemRow(idx, 'batchNumber', e.target.value)}
                              placeholder="Batch ID"
                              className="w-full border border-slate-200 px-1.5 py-1 text-xs font-mono"
                            />
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <button
                              type="button"
                              onClick={() => removeItemRow(idx)}
                              disabled={formData.items.length <= 1}
                              className="text-slate-400 hover:text-rose-600 disabled:opacity-30 p-1"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Additional Notes
                </label>
                <textarea
                  rows={2}
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  placeholder="Details regarding reason for return, vendor agreement..."
                  className="w-full border border-slate-200 p-2 text-xs"
                />
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end space-x-2">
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
                  if (formData.items.some(i => !i.itemId)) {
                    alert('Please select items for all return lines');
                    return;
                  }
                  createReturnMutation.mutate(formData);
                }}
                disabled={createReturnMutation.isPending}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {createReturnMutation.isPending ? 'Saving...' : 'Initiate Return'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DISPATCH RETURN MODAL */}
      {dispatchModalReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center space-x-2">
                <Truck className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-800">
                  Confirm Physical Dispatch: <span className="font-mono text-blue-600">{dispatchModalReturn.returnNumber}</span>
                </h3>
              </div>
              <button onClick={() => setDispatchModalReturn(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-amber-50 border border-amber-200 p-2.5 text-[11px] text-amber-800">
              <strong>Stock Deduction Notice:</strong> Confirming dispatch will immediately deduct the returned inventory from usable stock batches and record an OUT ledger transaction (PURCHASE_RETURN).
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Transporter / Courier Name
                </label>
                <input
                  type="text"
                  value={dispatchData.transporterName}
                  onChange={(e) => setDispatchData({ ...dispatchData, transporterName: e.target.value })}
                  placeholder="e.g. BlueDart / VRL"
                  className="w-full border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Waybill / Tracking # / LR #
                </label>
                <input
                  type="text"
                  value={dispatchData.trackingNumber}
                  onChange={(e) => setDispatchData({ ...dispatchData, trackingNumber: e.target.value })}
                  placeholder="e.g. TRK-882910"
                  className="w-full border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Vehicle Number
                </label>
                <input
                  type="text"
                  value={dispatchData.vehicleNumber}
                  onChange={(e) => setDispatchData({ ...dispatchData, vehicleNumber: e.target.value })}
                  placeholder="e.g. GJ-01-XX-9900"
                  className="w-full border border-slate-200 px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setDispatchModalReturn(null)}
                className="px-3 py-1.5 border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => dispatchMutation.mutate({ id: dispatchModalReturn.id, data: dispatchData })}
                disabled={dispatchMutation.isPending}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {dispatchMutation.isPending ? 'Processing Stock Deduction...' : 'Confirm Dispatch & Deduct Stock'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW RETURN MODAL */}
      {selectedReturn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center space-x-2">
                <RotateCcw className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-800">
                  Purchase Return: <span className="font-mono text-blue-600">{selectedReturn.returnNumber}</span>
                </h3>
              </div>
              <button onClick={() => setSelectedReturn(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3 border border-slate-200">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Date</div>
                  <div className="font-medium text-slate-800">{new Date(selectedReturn.returnDate).toLocaleDateString()}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Dispatch Status</div>
                  <div className="mt-0.5"><StatusBadge status={selectedReturn.status} /></div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Refund Status</div>
                  <div className="font-medium text-emerald-700">{selectedReturn.refundStatus}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Expected Settlement</div>
                  <div className="font-medium text-slate-800">{selectedReturn.expectedSettlement || 'Credit Note'}</div>
                </div>
              </div>

              <div className="border border-slate-200 p-3">
                <div className="font-semibold text-slate-700 uppercase text-[11px] mb-1">Vendor</div>
                <div className="font-bold text-slate-900">{selectedReturn.Supplier?.name}</div>
                <div className="text-slate-600">Reason: {selectedReturn.returnReason || selectedReturn.reason}</div>
              </div>

              {/* Items */}
              <div className="border border-slate-200 overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold text-[11px]">
                    <tr>
                      <th className="py-2 px-3">Item</th>
                      <th className="py-2 px-3 text-right">Quantity</th>
                      <th className="py-2 px-3 text-right">Rate</th>
                      <th className="py-2 px-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedReturn.items?.map((it: any, i: number) => (
                      <tr key={i}>
                        <td className="py-2 px-3 font-medium text-slate-800">{it.productName || it.item?.name || 'Returned Item'}</td>
                        <td className="py-2 px-3 text-right font-medium">{Number(it.returnQuantity ?? it.quantity ?? 0)} {it.unit}</td>
                        <td className="py-2 px-3 text-right">₹{Number(it.unitRate ?? it.unitPrice ?? 0).toFixed(2)}</td>
                        <td className="py-2 px-3 text-right font-bold">₹{Number(it.grandTotal ?? it.totalAmount ?? 0).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <div className="w-60 bg-slate-50 p-3 border border-slate-200 space-y-1 text-xs">
                  <div className="flex justify-between font-bold text-slate-900">
                    <span>Total Return Value:</span>
                    <span>₹{Number(selectedReturn.totalReturnValue ?? selectedReturn.totalAmount ?? 0).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>Refund Received:</span>
                    <span>₹{Number(selectedReturn.refundReceivedAmount || 0).toFixed(2)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                onClick={() => setSelectedReturn(null)}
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

