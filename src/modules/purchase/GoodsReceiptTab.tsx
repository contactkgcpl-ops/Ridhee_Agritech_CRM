import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  PackageCheck,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  Clock,
  Printer,
  Eye,
  AlertTriangle,
  Building2,
  Truck,
  ShieldAlert,
  FileCheck2,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';

interface GoodsReceiptTabProps {
  onNavigateTab: (tabKey: string, params?: any) => void;
  navigationParams?: any;
}

export const GoodsReceiptTab: React.FC<GoodsReceiptTabProps> = ({ onNavigateTab, navigationParams }) => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedGRN, setSelectedGRN] = useState<any>(null);

  const queryClient = useQueryClient();

  // Modal form state
  const [formData, setFormData] = useState({
    purchaseOrderId: '',
    supplierId: '',
    warehouseId: '',
    challanNumber: '',
    challanDate: new Date().toISOString().split('T')[0],
    vehicleNumber: '',
    transporterName: '',
    lrNumber: '',
    remarks: '',
    items: [] as any[]
  });

  // Queries
  const { data: grns = [], isLoading } = useQuery({
    queryKey: ['goodsReceiptList', search, statusFilter, supplierFilter],
    queryFn: async () => {
      let query = `?search=${encodeURIComponent(search)}`;
      if (statusFilter) query += `&status=${statusFilter}`;
      if (supplierFilter) query += `&supplierId=${supplierFilter}`;
      const res = await api.get(`/purchase/grn${query}`);
      return res.data.data;
    }
  });

  const { data: purchaseOrders = [] } = useQuery({
    queryKey: ['purchaseOrdersForGRN'],
    queryFn: async () => {
      const res = await api.get('/purchase/orders');
      // Only POs that can receive goods
      return res.data.data.filter((po: any) =>
        po.status === 'APPROVED' || po.status === 'PARTIALLY_RECEIVED'
      );
    }
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehousesList'],
    queryFn: async () => {
      const res = await api.get('/inventory/warehouses');
      return res.data.data;
    }
  });

  const { data: vendors = [] } = useQuery({
    queryKey: ['vendorsListGRN'],
    queryFn: async () => (await api.get('/purchase/vendors')).data.data
  });

  // Automatically open modal if navigationParams has poId
  useEffect(() => {
    if (navigationParams?.poId) {
      handleSelectPO(navigationParams.poId);
      setCreateModalOpen(true);
    }
  }, [navigationParams]);

  // Auto-select default warehouse if warehouses loaded after opening GRN modal
  useEffect(() => {
    if (createModalOpen && !formData.warehouseId && warehouses.length > 0) {
      const def = warehouses.find((w: any) => w.isDefault) || warehouses[0];
      if (def?.id) {
        setFormData((prev) => ({ ...prev, warehouseId: def.id }));
      }
    }
  }, [createModalOpen, formData.warehouseId, warehouses]);

  // When a PO is selected in GRN creation
  const handleSelectPO = async (poId: string) => {
    try {
      const res = await api.get(`/purchase/orders/${poId}`);
      const po = res.data.data;
      if (!po) return;

      const defWh = warehouses.find((w: any) => w.isDefault) || warehouses[0];
      const defaultWarehouseId = defWh?.id || '';

      const grnItems = (po.items || []).map((poItem: any) => {
        const ordered = Number(poItem.quantity ?? poItem.orderedQuantity) || 0;
        const alreadyReceived = Number(poItem.receivedQuantity) || 0;
        const pending = Math.max(0, ordered - alreadyReceived);

        return {
          purchaseOrderItemId: poItem.id,
          itemId: poItem.itemId,
          productName: poItem.productName || poItem.item?.name || 'Raw Material',
          productCode: poItem.productCode || poItem.item?.itemCode || poItem.item?.code || '',
          orderedQuantity: ordered,
          receivedQuantity: pending,
          acceptedQuantity: pending,
          rejectedQuantity: 0,
          batchNumber: `BAT-${Date.now().toString().slice(-6)}`,
          mfgDate: '',
          expiryDate: '',
          rejectionReason: '',
          unitPrice: Number(poItem.unitRate ?? poItem.unitPrice) || 0,
          unitRate: Number(poItem.unitRate ?? poItem.unitPrice) || 0,
          unit: poItem.unit || poItem.item?.unit || 'PCS'
        };
      });

      setFormData(prev => ({
        ...prev,
        purchaseOrderId: poId,
        supplierId: po.supplierId || prev.supplierId,
        warehouseId: defaultWarehouseId || prev.warehouseId,
        items: grnItems
      }));
    } catch (e: any) {
      console.error('Failed to load PO details for GRN', e);
    }
  };

  // Mutations
  const createGRNMutation = useMutation({
    mutationFn: async (payload: any) => {
      return (await api.post('/purchase/grn', payload)).data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['goodsReceiptList'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseOrdersList'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseDashboardAnalytics'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryItems'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryProducts'] });
      queryClient.invalidateQueries({ queryKey: ['orderShortages'] });
      queryClient.invalidateQueries({ queryKey: ['stockShortageAlerts'] });
      setCreateModalOpen(false);
      alert(`Goods Receipt ${data.data?.grnNumber || 'GRN'} successfully created and approved! Stock batches updated.`);
    },
    onError: (err: any) => {
      alert(`Failed to create GRN: ${err.response?.data?.message || err.message}`);
    }
  });

  const updateItemQty = (index: number, field: string, val: number | string) => {
    const updated = [...formData.items];
    const item = { ...updated[index], [field]: val };

    if (field === 'receivedQuantity') {
      const r = Number(val) || 0;
      item.acceptedQuantity = r;
      item.rejectedQuantity = 0;
    } else if (field === 'acceptedQuantity') {
      const acc = Number(val) || 0;
      const rec = Number(item.receivedQuantity) || 0;
      item.rejectedQuantity = Math.max(0, rec - acc);
    } else if (field === 'rejectedQuantity') {
      const rej = Number(val) || 0;
      const rec = Number(item.receivedQuantity) || 0;
      item.acceptedQuantity = Math.max(0, rec - rej);
    }

    updated[index] = item;
    setFormData({ ...formData, items: updated });
  };

  // Metrics
  const totalGRNs = grns.length;
  const approvedGRNs = grns.filter((g: any) => g.status === 'APPROVED').length;
  const pendingQC = grns.filter((g: any) => g.qcStatus === 'PENDING' || g.status === 'PENDING_QC').length;

  return (
    <div className="space-y-4">
      {/* Top Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-white p-3.5 border border-slate-200">
          <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Goods Receipts</div>
          <div className="text-xl font-bold text-slate-900 mt-1">{totalGRNs}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Physical consignments</div>
        </div>
        <div className="bg-white p-3.5 border border-emerald-200 bg-emerald-50/20">
          <div className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Processed & Stocked</div>
          <div className="text-xl font-bold text-emerald-800 mt-1">{approvedGRNs}</div>
          <div className="text-[11px] text-emerald-600 mt-0.5">In usable warehouse stock</div>
        </div>
        <div className="bg-white p-3.5 border border-amber-200 bg-amber-50/20">
          <div className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">Pending Quality QC</div>
          <div className="text-xl font-bold text-amber-800 mt-1">{pendingQC}</div>
          <div className="text-[11px] text-amber-600 mt-0.5">Awaiting QA clearance</div>
        </div>
        <div className="bg-white p-3.5 border border-blue-200 bg-blue-50/20">
          <div className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider">Warehouse Locations</div>
          <div className="text-xl font-bold text-blue-800 mt-1">{warehouses.length || 1}</div>
          <div className="text-[11px] text-blue-600 mt-0.5">Designated storage points</div>
        </div>
      </div>

      {/* Strict ERP Rule Banner */}
      <div className="bg-emerald-50 border border-emerald-200 px-4 py-2.5 flex items-center justify-between text-xs text-emerald-800">
        <div className="flex items-center space-x-2">
          <ShieldAlert className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>
            <strong>Inventory Control Rule:</strong> Only the <em>Accepted Quantity</em> increments physical usable warehouse stock batches and creates an official stock ledger credit entry (GRN_RECEIPT). Rejected quantities are quarantined and do not enter usable stock.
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
              placeholder="Search GRN #, challan, PO #, supplier..."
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
            <option value="APPROVED">Approved / Stocked</option>
            <option value="PENDING_QC">Pending QC</option>
            <option value="REJECTED">Rejected</option>
          </select>

          <select
            value={supplierFilter}
            onChange={(e) => setSupplierFilter(e.target.value)}
            className="text-xs border border-slate-200 px-2.5 py-1.5 rounded-none bg-white focus:outline-none focus:border-blue-500"
          >
            <option value="">All Suppliers</option>
            {vendors.map((v: any) => (
              <option key={v.id} value={v.id}>{v.name}</option>
            ))}
          </select>
        </div>

        <button
          onClick={() => {
            setFormData({
              purchaseOrderId: '',
              supplierId: '',
              warehouseId: warehouses[0]?.id || '',
              challanNumber: '',
              challanDate: new Date().toISOString().split('T')[0],
              vehicleNumber: '',
              transporterName: '',
              lrNumber: '',
              remarks: '',
              items: []
            });
            setCreateModalOpen(true);
          }}
          className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors shadow-xs"
        >
          <Plus className="w-4 h-4" />
          <span>Receive Goods (Create GRN)</span>
        </button>
      </div>

      {/* GRN Table */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px] font-semibold">
            <tr>
              <th className="py-2.5 px-3">GRN Number</th>
              <th className="py-2.5 px-3">Date</th>
              <th className="py-2.5 px-3">PO Reference</th>
              <th className="py-2.5 px-3">Supplier</th>
              <th className="py-2.5 px-3">Challan / Vehicle</th>
              <th className="py-2.5 px-3 text-right">Items & Qty</th>
              <th className="py-2.5 px-3 text-center">QC Status</th>
              <th className="py-2.5 px-3 text-center">GRN Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-400">Loading Goods Receipt records...</td>
              </tr>
            ) : grns.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-8 text-center text-slate-400">
                  No Goods Receipt Notes found. Use "Receive Goods" to record inbound deliveries.
                </td>
              </tr>
            ) : (
              grns.map((grn: any) => {
                const totalAccepted = (grn.items || []).reduce((acc: number, curr: any) => acc + Number(curr.acceptedQuantity || 0), 0);
                const totalRejected = (grn.items || []).reduce((acc: number, curr: any) => acc + Number(curr.rejectedQuantity || 0), 0);

                return (
                  <tr key={grn.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-blue-600">
                      <button
                        onClick={() => setSelectedGRN(grn)}
                        className="hover:underline font-mono"
                      >
                        {grn.grnNumber}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600">
                      {new Date(grn.grnDate).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700">
                      {grn.purchaseOrder?.poNumber || 'Direct GRN'}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{grn.supplier?.name}</div>
                      <div className="text-[10px] text-slate-400">{grn.warehouse?.name || 'Central WH'}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="text-slate-800 font-medium">Ch: {grn.challanNumber || 'N/A'}</div>
                      <div className="text-[10px] text-slate-400">{grn.vehicleNumber || 'No Vehicle #'}</div>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="font-semibold text-emerald-700">{totalAccepted} Accepted</div>
                      {totalRejected > 0 && (
                        <div className="text-[10px] text-rose-600 font-medium">{totalRejected} Rejected</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`px-2 py-0.5 text-[10px] font-semibold ${
                        grn.qcStatus === 'PASSED' ? 'bg-emerald-100 text-emerald-800' :
                        grn.qcStatus === 'FAILED' ? 'bg-rose-100 text-rose-800' :
                        'bg-amber-100 text-amber-800'
                      }`}>
                        {grn.qcStatus || 'PASSED'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <StatusBadge status={grn.status} />
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-1">
                      <button
                        onClick={() => setSelectedGRN(grn)}
                        title="View Details"
                        className="p-1 text-slate-500 hover:text-blue-600 hover:bg-blue-50"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      {totalRejected > 0 && (
                        <button
                          onClick={() => onNavigateTab('returns', { grnId: grn.id, grnNumber: grn.grnNumber })}
                          title="Raise Purchase Return for Rejections"
                          className="px-1.5 py-0.5 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-[10px] font-medium"
                        >
                          Return Rejection
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* CREATE GRN MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-4xl max-h-[92vh] flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center space-x-2">
                <PackageCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-800">Inbound Delivery — Goods Receipt Note (GRN)</h3>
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
              {/* Header Fields */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Select Purchase Order <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.purchaseOrderId}
                    onChange={(e) => handleSelectPO(e.target.value)}
                    className="w-full border border-slate-200 px-2.5 py-1.5 bg-white focus:outline-none focus:border-blue-500 text-xs"
                    required
                  >
                    <option value="">Select PO to Receive</option>
                    {purchaseOrders.map((po: any) => (
                      <option key={po.id} value={po.id}>
                        {po.poNumber} — {po.supplier?.name} (₹{Number(po.grandTotal).toFixed(0)})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Receiving Warehouse <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={formData.warehouseId}
                    onChange={(e) => setFormData({ ...formData, warehouseId: e.target.value })}
                    className="w-full border border-slate-200 px-2.5 py-1.5 bg-white focus:outline-none focus:border-blue-500 text-xs"
                    required
                  >
                    <option value="">Select Warehouse</option>
                    {warehouses.map((w: any) => (
                      <option key={w.id} value={w.id}>{w.name} ({w.code})</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Delivery Challan # <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.challanNumber}
                    onChange={(e) => setFormData({ ...formData, challanNumber: e.target.value })}
                    placeholder="e.g. DC-2026-904"
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Vehicle Number
                  </label>
                  <input
                    type="text"
                    value={formData.vehicleNumber}
                    onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })}
                    placeholder="e.g. GJ-01-AB-1234"
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Transporter Name
                  </label>
                  <input
                    type="text"
                    value={formData.transporterName}
                    onChange={(e) => setFormData({ ...formData, transporterName: e.target.value })}
                    placeholder="e.g. VRL Logistics"
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                    Lorry Receipt (LR) #
                  </label>
                  <input
                    type="text"
                    value={formData.lrNumber}
                    onChange={(e) => setFormData({ ...formData, lrNumber: e.target.value })}
                    placeholder="e.g. LR-998811"
                    className="w-full border border-slate-200 px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-xs"
                  />
                </div>
              </div>

              {/* Items Section */}
              <div className="pt-2">
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-slate-700 text-xs uppercase tracking-wide">
                    Consignment Items & Verification
                  </h4>
                </div>

                {formData.items.length === 0 ? (
                  <div className="p-6 border border-dashed border-slate-200 text-center text-slate-400">
                    Please select a Purchase Order to load order items for receiving.
                  </div>
                ) : (
                  <div className="border border-slate-200 overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase font-semibold text-slate-600">
                        <tr>
                          <th className="py-2 px-2.5 w-[25%]">Item Details</th>
                          <th className="py-2 px-2 text-right w-[10%]">Ordered</th>
                          <th className="py-2 px-2 text-right w-[11%]">Received</th>
                          <th className="py-2 px-2 text-right w-[11%] text-emerald-700">Accepted *</th>
                          <th className="py-2 px-2 text-right w-[11%] text-rose-700">Rejected</th>
                          <th className="py-2 px-2 w-[16%]">Batch #</th>
                          <th className="py-2 px-2 w-[16%]">Rejection Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {formData.items.map((row, idx) => (
                          <tr key={idx} className="hover:bg-slate-50/50">
                            <td className="py-2 px-2.5">
                              <div className="font-medium text-slate-800">{row.productName}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{row.productCode}</div>
                            </td>
                            <td className="py-2 px-2 text-right font-medium text-slate-600">
                              {row.orderedQuantity} {row.unit}
                            </td>
                            <td className="py-2 px-2 text-right">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={row.receivedQuantity}
                                onChange={(e) => updateItemQty(idx, 'receivedQuantity', e.target.value)}
                                className="w-full border border-slate-200 px-1.5 py-1 text-right text-xs"
                                required
                              />
                            </td>
                            <td className="py-2 px-2 text-right">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={row.acceptedQuantity}
                                onChange={(e) => updateItemQty(idx, 'acceptedQuantity', e.target.value)}
                                className="w-full border border-emerald-300 bg-emerald-50/30 px-1.5 py-1 text-right text-xs font-semibold text-emerald-800"
                                required
                              />
                            </td>
                            <td className="py-2 px-2 text-right">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                value={row.rejectedQuantity}
                                onChange={(e) => updateItemQty(idx, 'rejectedQuantity', e.target.value)}
                                className="w-full border border-rose-300 bg-rose-50/30 px-1.5 py-1 text-right text-xs font-semibold text-rose-800"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="text"
                                value={row.batchNumber}
                                onChange={(e) => updateItemQty(idx, 'batchNumber', e.target.value)}
                                placeholder="Batch ID"
                                className="w-full border border-slate-200 px-1.5 py-1 text-xs font-mono"
                              />
                            </td>
                            <td className="py-2 px-2">
                              <input
                                type="text"
                                value={row.rejectionReason}
                                onChange={(e) => updateItemQty(idx, 'rejectionReason', e.target.value)}
                                placeholder={Number(row.rejectedQuantity) > 0 ? 'Reason for rejection...' : 'N/A'}
                                disabled={Number(row.rejectedQuantity) === 0}
                                className="w-full border border-slate-200 px-1.5 py-1 text-xs disabled:bg-slate-100"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 uppercase mb-1">
                  Receiving Remarks / Inspection Notes
                </label>
                <textarea
                  rows={2}
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  placeholder="Notes on packaging condition, seal intactness, unloading details..."
                  className="w-full border border-slate-200 p-2 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="text-[11px] text-emerald-700 font-medium flex items-center space-x-1">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Accepted goods will be immediately stocked in inventory batch ledger.</span>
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
                    if (!formData.purchaseOrderId) {
                      alert('Please select a purchase order');
                      return;
                    }
                    if (!formData.warehouseId) {
                      alert('Please select a destination warehouse');
                      return;
                    }
                    if (!formData.challanNumber) {
                      alert('Please enter delivery challan number');
                      return;
                    }
                    if (formData.items.length === 0) {
                      alert('No items to receive in this order');
                      return;
                    }
                    createGRNMutation.mutate(formData);
                  }}
                  disabled={createGRNMutation.isPending}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {createGRNMutation.isPending ? 'Processing Stock Entry...' : 'Confirm & Stock Goods'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIEW GRN DETAIL MODAL */}
      {selectedGRN && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center space-x-2">
                <PackageCheck className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-sm text-slate-800">
                  Goods Receipt Note: <span className="font-mono text-emerald-600">{selectedGRN.grnNumber}</span>
                </h3>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => window.print()}
                  className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-200"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setSelectedGRN(null)}
                  className="text-slate-400 hover:text-slate-600 p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-slate-50 p-3 border border-slate-200">
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">GRN Date</div>
                  <div className="font-medium text-slate-800">{new Date(selectedGRN.grnDate).toLocaleDateString()}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">PO Reference</div>
                  <div className="font-mono text-blue-600 font-medium">{selectedGRN.purchaseOrder?.poNumber || 'Direct'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Challan / Vehicle</div>
                  <div className="font-medium text-slate-800">{selectedGRN.challanNumber || 'N/A'} / {selectedGRN.vehicleNumber || '—'}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500 uppercase font-semibold">Warehouse</div>
                  <div className="font-medium text-slate-800">{selectedGRN.warehouse?.name || 'Central Warehouse'}</div>
                </div>
              </div>

              {/* Items List */}
              <div className="border border-slate-200 overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold text-[11px]">
                    <tr>
                      <th className="py-2 px-3">Item Name</th>
                      <th className="py-2 px-3">Batch #</th>
                      <th className="py-2 px-3 text-right">Received</th>
                      <th className="py-2 px-3 text-right text-emerald-700">Accepted (Stocked)</th>
                      <th className="py-2 px-3 text-right text-rose-700">Rejected</th>
                      <th className="py-2 px-3">Reason</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedGRN.items?.map((item: any, i: number) => (
                      <tr key={i}>
                        <td className="py-2 px-3">
                          <div className="font-medium text-slate-800">{item.productName || item.item?.name || 'Item'}</div>
                          <div className="text-[10px] text-slate-400 font-mono">{item.productCode || item.item?.itemCode || item.item?.code}</div>
                        </td>
                        <td className="py-2 px-3 font-mono text-slate-600">
                          {item.batchNumber || '—'}
                        </td>
                        <td className="py-2 px-3 text-right font-medium">
                          {Number(item.receivedQuantity)}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-emerald-700">
                          {Number(item.acceptedQuantity)}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-rose-700">
                          {Number(item.rejectedQuantity || 0)}
                        </td>
                        <td className="py-2 px-3 text-slate-500">
                          {item.rejectionReason || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-between items-center">
              <div className="text-[11px] text-slate-500 font-mono">
                Stock Ledger Ref: GRN_RECEIPT
              </div>
              <button
                onClick={() => setSelectedGRN(null)}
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

