import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ShieldCheck,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  Clock,
  Eye,
  AlertTriangle,
  FileCheck2,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';

export const QualityInspectionTab: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedQC, setSelectedQC] = useState<any>(null);

  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    referenceType: 'GRN',
    referenceId: '',
    itemId: '',
    batchNumber: '',
    sampleSize: 10,
    acceptedQuantity: 10,
    rejectedQuantity: 0,
    status: 'PASSED',
    rejectionReason: '',
    remarks: ''
  });

  // Queries
  const { data: inspections = [], isLoading } = useQuery({
    queryKey: ['qualityInspectionsList', search, statusFilter],
    queryFn: async () => {
      let query = `?search=${encodeURIComponent(search)}`;
      if (statusFilter) query += `&status=${statusFilter}`;
      const res = await api.get(`/purchase/inspections${query}`);
      return res.data.data;
    }
  });

  const { data: grns = [] } = useQuery({
    queryKey: ['grnsForQC'],
    queryFn: async () => (await api.get('/purchase/grn')).data.data
  });

  const { data: items = [] } = useQuery({
    queryKey: ['itemsListQC'],
    queryFn: async () => (await api.get('/inventory/items')).data.data
  });

  // Mutation
  const createQCMutation = useMutation({
    mutationFn: async (payload: any) => {
      return (await api.post('/purchase/inspections', payload)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['qualityInspectionsList'] });
      queryClient.invalidateQueries({ queryKey: ['goodsReceiptList'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseDashboardAnalytics'] });
      setCreateModalOpen(false);
      alert('Quality Inspection report successfully recorded!');
    },
    onError: (err: any) => {
      alert(`Error recording QC: ${err.response?.data?.message || err.message}`);
    }
  });

  const handleGRNSelect = (grnId: string) => {
    const grn = grns.find((g: any) => g.id === grnId);
    if (grn && grn.items?.length > 0) {
      const firstItem = grn.items[0];
      setFormData(prev => ({
        ...prev,
        referenceId: grn.id,
        itemId: firstItem.itemId,
        batchNumber: firstItem.batchNumber || '',
        sampleSize: Number(firstItem.receivedQuantity) || 10,
        acceptedQuantity: Number(firstItem.acceptedQuantity) || 10,
        rejectedQuantity: Number(firstItem.rejectedQuantity) || 0
      }));
    } else {
      setFormData(prev => ({ ...prev, referenceId: grnId }));
    }
  };

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Inspections</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{inspections.length}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">QC audits recorded</div>
        </div>
        <div className="bg-white p-3.5 border border-emerald-200 bg-emerald-50/20">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Passed QC</div>
          <div className="text-xl font-bold text-emerald-800 mt-1">
            {inspections.filter((i: any) => i.status === 'PASSED').length}
          </div>
          <div className="text-[11px] text-emerald-600 mt-0.5">100% compliant</div>
        </div>
        <div className="bg-white p-3.5 border border-rose-200 bg-rose-50/20">
          <div className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider">Rejected Lots</div>
          <div className="text-xl font-bold text-rose-800 mt-1">
            {inspections.filter((i: any) => i.status === 'FAILED').length}
          </div>
          <div className="text-[11px] text-rose-600 mt-0.5">Quarantined / return ready</div>
        </div>
        <div className="bg-white p-3.5 border border-amber-200 bg-amber-50/20">
          <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">Conditional Approval</div>
          <div className="text-xl font-bold text-amber-800 mt-1">
            {inspections.filter((i: any) => i.status === 'CONDITIONALLY_PASSED').length}
          </div>
          <div className="text-[11px] text-amber-600 mt-0.5">Approved with concession</div>
        </div>
      </div>

      {/* Action and Filter Bar */}
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search QC #, item, batch..."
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
            <option value="">All QC Results</option>
            <option value="PASSED">Passed</option>
            <option value="FAILED">Failed</option>
            <option value="CONDITIONALLY_PASSED">Conditional Pass</option>
          </select>
        </div>

        <button
          onClick={() => setCreateModalOpen(true)}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Record Quality Inspection</span>
        </button>
      </div>

      {/* QC Table */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px] font-semibold">
            <tr>
              <th className="py-2.5 px-3">QC Number</th>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">Source Ref</th>
              <th className="py-2.5 px-3">Material / Item</th>
              <th className="py-2.5 px-3">Batch Number</th>
              <th className="py-2.5 px-3 text-right">Sample</th>
              <th className="py-2.5 px-3 text-right">Accepted / Rejected</th>
              <th className="py-2.5 px-3 text-center">QC Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-400">Loading inspection records...</td>
              </tr>
            ) : inspections.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-400">
                  No Quality Inspections found. Click "Record Quality Inspection" to log an incoming QC check.
                </td>
              </tr>
            ) : (
              inspections.map((qc: any) => (
                <tr key={qc.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 px-3 font-semibold text-blue-600 font-mono">
                    {qc.inspectionNumber}
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">
                    {new Date(qc.inspectionDate).toLocaleDateString()}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-700">
                    {qc.referenceType} #{qc.referenceId?.slice(0, 8)}
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-900">{qc.item?.name || 'Raw Material Item'}</div>
                    <div className="text-[10px] text-slate-400 font-mono">{qc.item?.code}</div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600">
                    {qc.batchNumber || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-right font-medium">
                    {Number(qc.sampleSize)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <span className="font-bold text-emerald-700">{Number(qc.acceptedQuantity)}</span> /{' '}
                    <span className="font-bold text-rose-700">{Number(qc.rejectedQuantity)}</span>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span className={`px-2 py-0.5 text-[10px] font-semibold ${
                      qc.status === 'PASSED' ? 'bg-emerald-100 text-emerald-800' :
                      qc.status === 'FAILED' ? 'bg-rose-100 text-rose-800' :
                      'bg-amber-100 text-amber-800'
                    }`}>
                      {qc.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => setSelectedQC(qc)}
                      title="View QC Report"
                      className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* RECORD QC MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-800">Record Quality Inspection</h3>
              </div>
              <button
                onClick={() => setCreateModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Reference GRN Consignment <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.referenceId}
                    onChange={(e) => handleGRNSelect(e.target.value)}
                    className="w-full border border-slate-200 px-2.5 py-1.5 bg-white focus:outline-none focus:border-blue-500 text-xs"
                    required
                  >
                    <option value="">Select Inbound GRN</option>
                    {grns.map((g: any) => (
                      <option key={g.id} value={g.id}>
                        {g.grnNumber} — {g.supplier?.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Material / Product <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.itemId}
                    onChange={(e) => setFormData({ ...formData, itemId: e.target.value })}
                    className="w-full border border-slate-200 px-2.5 py-1.5 bg-white focus:outline-none focus:border-blue-500 text-xs"
                    required
                  >
                    <option value="">Select Material</option>
                    {items.map((i: any) => (
                      <option key={i.id} value={i.id}>
                        {i.name} ({i.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Batch / Lot Number
                  </label>
                  <input
                    type="text"
                    value={formData.batchNumber}
                    onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })}
                    placeholder="Batch Code"
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Overall QC Verdict <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                    className="w-full border border-slate-200 px-2.5 py-1.5 bg-white focus:outline-none focus:border-blue-500 text-xs font-semibold"
                  >
                    <option value="PASSED">PASSED (All Specs Met)</option>
                    <option value="CONDITIONALLY_PASSED">CONDITIONALLY PASSED (Minor deviation)</option>
                    <option value="FAILED">FAILED (Rejected)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Sample Inspected Qty
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={formData.sampleSize}
                    onChange={(e) => setFormData({ ...formData, sampleSize: Number(e.target.value) })}
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs text-right"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Accepted Qty
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.acceptedQuantity}
                    onChange={(e) => setFormData({ ...formData, acceptedQuantity: Number(e.target.value) })}
                    className="w-full border border-emerald-300 bg-emerald-50/20 px-2.5 py-1.5 focus:outline-none text-xs text-right font-semibold text-emerald-800"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Rejected Qty
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.rejectedQuantity}
                    onChange={(e) => setFormData({ ...formData, rejectedQuantity: Number(e.target.value) })}
                    className="w-full border border-rose-300 bg-rose-50/20 px-2.5 py-1.5 focus:outline-none text-xs text-right font-semibold text-rose-800"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Rejection Reason
                  </label>
                  <input
                    type="text"
                    value={formData.rejectionReason}
                    onChange={(e) => setFormData({ ...formData, rejectionReason: e.target.value })}
                    placeholder="e.g. Moisture excess, dimension off"
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Quality Inspector Notes & Observations
                </label>
                <textarea
                  rows={2}
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  placeholder="Physical verification test results, certificate of analysis verification..."
                  className="w-full border border-slate-200 p-2 text-xs focus:outline-none focus:border-blue-500"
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
                  if (!formData.referenceId || !formData.itemId) {
                    alert('Please select GRN and Item to inspect');
                    return;
                  }
                  createQCMutation.mutate(formData);
                }}
                disabled={createQCMutation.isPending}
                className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                {createQCMutation.isPending ? 'Saving...' : 'Save Inspection'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VIEW QC MODAL */}
      {selectedQC && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-lg p-5 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-5 h-5 text-blue-600" />
                <h3 className="font-bold text-sm text-slate-800">
                  Inspection Report: <span className="font-mono text-blue-600">{selectedQC.inspectionNumber}</span>
                </h3>
              </div>
              <button onClick={() => setSelectedQC(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="text-slate-500">Date:</span>
                <span className="font-medium text-slate-800">{new Date(selectedQC.inspectionDate).toLocaleDateString()}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="text-slate-500">Item:</span>
                <span className="font-medium text-slate-800">{selectedQC.item?.name} ({selectedQC.item?.code})</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="text-slate-500">Batch #:</span>
                <span className="font-mono text-slate-800">{selectedQC.batchNumber || '—'}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="text-slate-500">QC Status:</span>
                <span className="font-bold">{selectedQC.status}</span>
              </div>
              <div className="flex justify-between border-b border-slate-100 py-1">
                <span className="text-slate-500">Sample / Accepted / Rejected:</span>
                <span>{selectedQC.sampleSize} / <strong className="text-emerald-700">{selectedQC.acceptedQuantity}</strong> / <strong className="text-rose-700">{selectedQC.rejectedQuantity}</strong></span>
              </div>
              {selectedQC.rejectionReason && (
                <div className="bg-rose-50 border border-rose-200 p-2 text-rose-800">
                  <strong>Rejection Reason:</strong> {selectedQC.rejectionReason}
                </div>
              )}
              {selectedQC.remarks && (
                <div className="bg-slate-50 border border-slate-200 p-2 text-slate-700">
                  <strong>Notes:</strong> {selectedQC.remarks}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedQC(null)}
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

