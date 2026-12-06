import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  DollarSign,
  Plus,
  Search,
  CheckCircle,
  FileText,
  Building2,
  Clock,
  RotateCcw,
  AlertCircle,
  X
} from 'lucide-react';
import { api } from '../../services/api';

interface VendorRefundsTabProps {
  onNavigateTab: (tabKey: string, params?: any) => void;
  navigationParams?: any;
}

export const VendorRefundsTab: React.FC<VendorRefundsTabProps> = ({ onNavigateTab, navigationParams }) => {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);

  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    supplierId: '',
    purchaseReturnId: '',
    settlementType: 'CREDIT_NOTE',
    amount: 0,
    referenceNumber: '',
    notes: ''
  });

  // Queries
  const { data: refunds = [], isLoading } = useQuery({
    queryKey: ['vendorRefundsList'],
    queryFn: async () => {
      const res = await api.get('/purchase/refunds');
      return res.data.data;
    }
  });

  const { data: vendors = [] } = useQuery({
    queryKey: ['vendorsListRefunds'],
    queryFn: async () => (await api.get('/purchase/vendors')).data.data
  });

  const { data: returns = [] } = useQuery({
    queryKey: ['returnsForRefunds'],
    queryFn: async () => (await api.get('/purchase/returns')).data.data
  });

  // Mutation
  const recordRefundMutation = useMutation({
    mutationFn: async (payload: any) => {
      return (await api.post('/purchase/refunds', payload)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendorRefundsList'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseReturnsList'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseDashboardAnalytics'] });
      setCreateModalOpen(false);
      alert('Vendor refund / settlement successfully recorded!');
    },
    onError: (err: any) => {
      alert(`Error recording refund: ${err.response?.data?.message || err.message}`);
    }
  });

  // Filter returns based on selected vendor
  const availableReturns = returns.filter((r: any) => {
    if (formData.supplierId && r.supplierId !== formData.supplierId) return false;
    return r.refundStatus !== 'REFUNDED';
  });

  const handleReturnSelect = (returnId: string) => {
    const ret = returns.find((r: any) => r.id === returnId);
    if (ret) {
      const total = Number(ret.totalAmount) || 0;
      const rec = Number(ret.refundReceivedAmount) || 0;
      const outstanding = Math.max(0, total - rec);
      setFormData(prev => ({
        ...prev,
        purchaseReturnId: returnId,
        supplierId: ret.supplierId,
        amount: outstanding
      }));
    } else {
      setFormData(prev => ({ ...prev, purchaseReturnId: returnId }));
    }
  };

  // Metrics
  const totalSettled = refunds.reduce((acc: number, curr: any) => acc + (Number(curr.amount) || 0), 0);
  const totalReturnVal = returns.reduce((acc: number, curr: any) => acc + (Number(curr.totalAmount) || 0), 0);
  const outstandingBalance = Math.max(0, totalReturnVal - totalSettled);

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Settlements</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{refunds.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Transactions recorded</div>
        </div>
        <div className="bg-white p-3.5 border border-emerald-200 bg-emerald-50/20">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Total Refunded Amount</div>
          <div className="text-xl font-bold text-emerald-800 mt-1">₹{totalSettled.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
          <div className="text-[11px] text-emerald-600 mt-0.5">Realized recoveries</div>
        </div>
        <div className="bg-white p-3.5 border border-amber-200 bg-amber-50/20">
          <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">Pending Recovery</div>
          <div className="text-xl font-bold text-amber-800 mt-1">₹{outstandingBalance.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</div>
          <div className="text-[11px] text-amber-600 mt-0.5">Unsettled return balances</div>
        </div>
        <div className="bg-white p-3.5 border border-blue-200 bg-blue-50/20">
          <div className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider">Recovery Ratio</div>
          <div className="text-xl font-bold text-blue-800 mt-1">
            {totalReturnVal > 0 ? `${((totalSettled / totalReturnVal) * 100).toFixed(1)}%` : '100%'}
          </div>
          <div className="text-[11px] text-blue-600 mt-0.5">Settlement completion</div>
        </div>
      </div>

      {/* Filter and Action Bar */}
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search settlement #, supplier, reference..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-none focus:outline-none focus:border-blue-500"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="text-xs border border-slate-200 px-2.5 py-1.5 rounded-none bg-white focus:outline-none focus:border-blue-500"
          >
            <option value="">All Settlement Types</option>
            <option value="CREDIT_NOTE">Credit Note</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
            <option value="CHEQUE">Cheque</option>
            <option value="CASH">Cash</option>
          </select>
        </div>

        <button
          onClick={() => {
            setFormData({
              supplierId: '',
              purchaseReturnId: '',
              settlementType: 'CREDIT_NOTE',
              amount: 0,
              referenceNumber: '',
              notes: ''
            });
            setCreateModalOpen(true);
          }}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Record Vendor Refund / Settlement</span>
        </button>
      </div>

      {/* Refunds Table */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px] font-semibold">
            <tr>
              <th className="py-2.5 px-3">Settlement #</th>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Supplier / Vendor</th>
              <th className="py-2.5 px-3">Return Ref</th>
              <th className="py-2.5 px-3">Settlement Type</th>
              <th className="py-2.5 px-3">Txn / Credit Note #</th>
              <th className="py-2.5 px-3 text-right">Amount (₹)</th>
              <th className="py-2.5 px-3">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">Loading settlements...</td>
              </tr>
            ) : refunds.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">
                  No vendor settlements recorded. Record refunds when vendors issue credit notes or return payments.
                </td>
              </tr>
            ) : (
              refunds
                .filter((ref: any) => {
                  if (typeFilter && ref.settlementType !== typeFilter) return false;
                  if (search) {
                    const s = search.toLowerCase();
                    return (
                      ref.settlementNumber?.toLowerCase().includes(s) ||
                      ref.Supplier?.name?.toLowerCase().includes(s) ||
                      ref.referenceNumber?.toLowerCase().includes(s)
                    );
                  }
                  return true;
                })
                .map((ref: any) => (
                  <tr key={ref.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-blue-600 font-mono">
                      {ref.settlementNumber}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {new Date(ref.settlementDate).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{ref.Supplier?.name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{ref.Supplier?.supplierCode || ref.Supplier?.code}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">
                      {ref.PurchaseReturn?.returnNumber || 'Direct Settlement'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="px-2 py-0.5 text-[10px] font-semibold bg-blue-50 text-blue-700">
                        {ref.settlementType?.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">
                      {ref.referenceNumber || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-700">
                      ₹{Number(ref.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="py-2.5 px-3 text-slate-500">
                      {ref.notes || '—'}
                    </td>
                  </tr>
                ))
            )}
          </tbody>
        </table>
      </div>

      {/* RECORD REFUND MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-lg p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center space-x-2">
                <DollarSign className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-800">Record Vendor Settlement / Refund</h3>
              </div>
              <button onClick={() => setCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Vendor / Supplier <span className="text-rose-500">*</span>
                </label>
                <select
                  value={formData.supplierId}
                  onChange={(e) => setFormData({ ...formData, supplierId: e.target.value, purchaseReturnId: '' })}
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
                  Linked Purchase Return
                </label>
                <select
                  value={formData.purchaseReturnId}
                  onChange={(e) => handleReturnSelect(e.target.value)}
                  className="w-full border border-slate-200 px-2.5 py-1.5 bg-white text-xs font-mono"
                >
                  <option value="">Select Return Note (Optional)</option>
                  {availableReturns.map((r: any) => {
                    const balance = Math.max(0, (Number(r.totalAmount) || 0) - (Number(r.refundReceivedAmount) || 0));
                    return (
                      <option key={r.id} value={r.id}>
                        {r.returnNumber} (Balance: ₹{balance.toFixed(2)})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Settlement Method <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.settlementType}
                    onChange={(e) => setFormData({ ...formData, settlementType: e.target.value })}
                    className="w-full border border-slate-200 px-2.5 py-1.5 bg-white text-xs"
                  >
                    <option value="CREDIT_NOTE">Vendor Credit Note</option>
                    <option value="BANK_TRANSFER">Direct Bank Transfer (NEFT/RTGS)</option>
                    <option value="CHEQUE">Bank Cheque</option>
                    <option value="CASH">Cash</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Settled Amount (₹) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: Number(e.target.value) })}
                    className="w-full border border-slate-200 px-2.5 py-1.5 text-xs text-right font-bold text-emerald-800"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Reference # (Credit Note # / UTR / Cheque #)
                </label>
                <input
                  type="text"
                  value={formData.referenceNumber}
                  onChange={(e) => setFormData({ ...formData, referenceNumber: e.target.value })}
                  placeholder="e.g. CN-2026-092 or UTR-998822"
                  className="w-full border border-slate-200 px-2.5 py-1.5 text-xs font-mono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Settlement Notes
                </label>
                <textarea
                  rows={2}
                  value={formData.notes}
                  onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                  placeholder="Reconciliation remarks..."
                  className="w-full border border-slate-200 p-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="px-3 py-1.5 border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-100"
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
                  if (formData.amount <= 0) {
                    alert('Please enter a valid refund amount');
                    return;
                  }
                  recordRefundMutation.mutate(formData);
                }}
                disabled={recordRefundMutation.isPending}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                {recordRefundMutation.isPending ? 'Recording...' : 'Record Refund'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

