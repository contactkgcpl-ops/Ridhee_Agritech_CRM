import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  ArrowRight,
  Clock,
  Building2,
  Trash2,
  AlertTriangle
} from 'lucide-react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';

interface PurchaseRequisitionsTabProps {
  onNavigateTab: (tabKey: string) => void;
}

export const PurchaseRequisitionsTab: React.FC<PurchaseRequisitionsTabProps> = ({ onNavigateTab }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [convertModalPR, setConvertModalPR] = useState<any>(null);
  const [selectedVendorId, setSelectedVendorId] = useState('');

  const [formData, setFormData] = useState({
    departmentId: '',
    requiredByDate: '',
    priority: 'MEDIUM',
    reason: '',
    remarks: '',
    items: [
      { itemId: '', productName: '', productCode: '', quantity: 100, unit: 'KG', estimatedRate: 0, notes: '' }
    ]
  });

  const queryClient = useQueryClient();

  // Queries
  const { data: requisitions = [], isLoading } = useQuery({
    queryKey: ['purchaseRequisitions', search, statusFilter],
    queryFn: async () => {
      let query = `?search=${encodeURIComponent(search)}`;
      if (statusFilter) query += `&status=${statusFilter}`;
      const res = await api.get(`/purchase/requisitions${query}`);
      return res.data.data;
    }
  });

  const { data: items = [] } = useQuery({
    queryKey: ['itemsListSimple'],
    queryFn: async () => (await api.get('/inventory/items')).data.data
  });

  const { data: vendors = [] } = useQuery({
    queryKey: ['vendorsListSimple'],
    queryFn: async () => (await api.get('/purchase/vendors')).data.data
  });

  // Mutations
  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return (await api.post('/purchase/requisitions', data)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchaseRequisitions'] });
      setCreateModalOpen(false);
      alert('Purchase Requisition successfully submitted!');
    }
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: any) => {
      return (await api.put(`/purchase/requisitions/${id}/status`, { status })).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchaseRequisitions'] });
    }
  });

  const convertMutation = useMutation({
    mutationFn: async ({ id, supplierId }: any) => {
      return (await api.post(`/purchase/requisitions/${id}/convert-to-po`, { supplierId })).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchaseRequisitions'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseOrdersList'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseOrdersForGRN'] });
      queryClient.invalidateQueries({ queryKey: ['orderShortages'] });
      queryClient.invalidateQueries({ queryKey: ['stockShortageAlerts'] });
      setConvertModalPR(null);
      alert('Requisition successfully converted to Purchase Order!');
      onNavigateTab('orders');
    }
  });

  const handleAddItemRow = () => {
    setFormData({
      ...formData,
      items: [
        ...formData.items,
        { itemId: '', productName: '', productCode: '', quantity: 50, unit: 'KG', estimatedRate: 0, notes: '' }
      ]
    });
  };

  const handleRemoveItemRow = (idx: number) => {
    setFormData({
      ...formData,
      items: formData.items.filter((_, i) => i !== idx)
    });
  };

  const handleItemSelect = (idx: number, itemId: string) => {
    const it = items.find((i: any) => i.id === itemId);
    if (it) {
      const updated = [...formData.items];
      updated[idx].itemId = it.id;
      updated[idx].productName = it.name;
      updated[idx].productCode = it.itemCode;
      updated[idx].unit = it.unit || 'KG';
      updated[idx].estimatedRate = Number(it.purchasePrice || it.standardCost || 0);
      setFormData({ ...formData, items: updated });
    }
  };

  return (
    <div className="space-y-4">
      {/* CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-3.5 border border-slate-200 shadow-xs">
        <div className="flex items-center space-x-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search by PR #, department, reason..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-8 pr-3 py-1.5 border border-slate-300 rounded-none focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs p-1.5 border border-slate-300 rounded-none bg-white font-medium"
          >
            <option value="">All Statuses</option>
            <option value="SUBMITTED">Submitted</option>
            <option value="APPROVED">Approved</option>
            <option value="PO_CREATED">PO Created</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <button
            onClick={() => setCreateModalOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-none transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>New Requisition</span>
          </button>
        </div>
      </div>

      {/* TABLE */}
      <div className="bg-white border border-slate-200 overflow-x-auto shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
              <th className="py-2.5 px-3">PR Number</th>
              <th className="py-2.5 px-3">Request Date</th>
              <th className="py-2.5 px-3">Required By</th>
              <th className="py-2.5 px-3">Priority</th>
              <th className="py-2.5 px-3">Requested Items</th>
              <th className="py-2.5 px-3">Reason / Remarks</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr><td colSpan={8} className="py-8 text-center text-slate-400">Loading requisitions...</td></tr>
            ) : requisitions.length === 0 ? (
              <tr><td colSpan={8} className="py-8 text-center text-slate-400">No purchase requisitions found.</td></tr>
            ) : (
              requisitions.map((pr: any) => (
                <tr key={pr.id} className="hover:bg-slate-50/50">
                  <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{pr.prNumber}</td>
                  <td className="py-2.5 px-3 text-slate-600">{new Date(pr.requestDate).toLocaleDateString()}</td>
                  <td className="py-2.5 px-3 text-slate-600 font-semibold">{new Date(pr.requiredByDate).toLocaleDateString()}</td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 text-[10px] font-bold ${
                      pr.priority === 'HIGH' || pr.priority === 'URGENT'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : 'bg-slate-100 text-slate-700'
                    }`}>
                      {pr.priority}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    {(pr.items || []).map((it: any, idx: number) => (
                      <div key={idx} className="text-[11px]">
                        <strong>{it.productName || it.item?.name}</strong>: {it.quantity} {it.unit}
                      </div>
                    ))}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">{pr.reason || 'N/A'}</td>
                  <td className="py-2.5 px-3"><StatusBadge status={pr.status} /></td>
                  <td className="py-2.5 px-3 text-right space-x-1">
                    {pr.status === 'SUBMITTED' && (
                      <>
                        <button
                          onClick={() => updateStatusMutation.mutate({ id: pr.id, status: 'APPROVED' })}
                          className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-semibold border border-emerald-200 text-[10px]"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => updateStatusMutation.mutate({ id: pr.id, status: 'REJECTED' })}
                          className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200 text-[10px]"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {pr.status === 'APPROVED' && (
                      <button
                        onClick={() => {
                          setConvertModalPR(pr);
                          setSelectedVendorId(pr.preferredVendorId || '');
                        }}
                        className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[10px]"
                      >
                        Convert to PO
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* CREATE REQUISITION MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white border border-slate-300 max-w-2xl w-full p-5 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <h3 className="font-bold text-slate-900 text-sm">Create Purchase Requisition</h3>
              <button onClick={() => setCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createMutation.mutate(formData);
              }}
              className="space-y-4 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Required By Date *</label>
                  <input
                    required
                    type="date"
                    value={formData.requiredByDate}
                    onChange={(e) => setFormData({ ...formData, requiredByDate: e.target.value })}
                    className="w-full p-2 border border-slate-300 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Priority</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                    className="w-full p-2 border border-slate-300 bg-white"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Purpose / Justification *</label>
                <input
                  required
                  type="text"
                  placeholder="e.g. Raw material buffer for upcoming large export order"
                  value={formData.reason}
                  onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                  className="w-full p-2 border border-slate-300"
                />
              </div>

              {/* Items Section */}
              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <label className="font-bold text-slate-800">Requisition Line Items *</label>
                  <button
                    type="button"
                    onClick={handleAddItemRow}
                    className="text-blue-600 hover:text-blue-800 font-semibold text-[11px] flex items-center space-x-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Add Item</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {formData.items.map((row, idx) => (
                    <div key={idx} className="p-2.5 bg-slate-50 border border-slate-200 grid grid-cols-12 gap-2 items-center">
                      <div className="col-span-6">
                        <select
                          required
                          value={row.itemId}
                          onChange={(e) => handleItemSelect(idx, e.target.value)}
                          className="w-full p-1.5 border border-slate-300 bg-white text-xs"
                        >
                          <option value="">-- Select Material / SKU --</option>
                          {items.map((i: any) => (
                            <option key={i.id} value={i.id}>{i.name} ({i.itemCode})</option>
                          ))}
                        </select>
                      </div>
                      <div className="col-span-3">
                        <input
                          type="number"
                          placeholder="Quantity"
                          value={row.quantity}
                          onChange={(e) => {
                            const updated = [...formData.items];
                            updated[idx].quantity = Number(e.target.value);
                            setFormData({ ...formData, items: updated });
                          }}
                          className="w-full p-1.5 border border-slate-300 text-xs font-bold"
                        />
                      </div>
                      <div className="col-span-2">
                        <span className="font-bold text-slate-700">{row.unit}</span>
                      </div>
                      <div className="col-span-1 text-right">
                        {formData.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItemRow(idx)}
                            className="text-rose-600 hover:text-rose-800"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createMutation.isPending}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  {createMutation.isPending ? 'Submitting...' : 'Submit Requisition'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONVERT TO PO MODAL */}
      {convertModalPR && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 max-w-md w-full p-5 space-y-4 shadow-2xl">
            <h3 className="font-bold text-slate-900 text-sm border-b border-slate-200 pb-2">
              Generate Purchase Order from {convertModalPR.prNumber}
            </h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Select Vendor / Supplier *</label>
                <select
                  required
                  value={selectedVendorId}
                  onChange={(e) => setSelectedVendorId(e.target.value)}
                  className="w-full p-2 border border-slate-300 bg-white font-semibold"
                >
                  <option value="">-- Choose Vendor to issue PO --</option>
                  {vendors.map((v: any) => (
                    <option key={v.id} value={v.id}>{v.name} ({v.supplierCode})</option>
                  ))}
                </select>
              </div>

              <div className="p-3 bg-blue-50 border border-blue-200 text-blue-900 text-[11px] leading-relaxed">
                Items from this approved requisition will be pre-filled into the new Purchase Order.
                Creating the Purchase Order does NOT increase physical stock.
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100 text-xs">
              <button
                onClick={() => setConvertModalPR(null)}
                className="px-3 py-1.5 border border-slate-300 text-slate-700"
              >
                Cancel
              </button>
              <button
                disabled={!selectedVendorId || convertMutation.isPending}
                onClick={() => {
                  convertMutation.mutate({
                    id: convertModalPR.id,
                    supplierId: selectedVendorId
                  });
                }}
                className="px-4 py-1.5 bg-blue-600 text-white font-semibold disabled:opacity-50"
              >
                {convertMutation.isPending ? 'Generating PO...' : 'Confirm & Generate PO'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

