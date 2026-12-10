import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Truck, Loader2, AlertTriangle, CheckCircle2, PackageCheck } from 'lucide-react';
import { api } from '../../services/api';
import { SalesOrder } from './types';

interface DispatchOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: SalesOrder | null;
  onSuccess?: () => void;
}

export const DispatchOrderModal: React.FC<DispatchOrderModalProps> = ({
  isOpen,
  onClose,
  order,
  onSuccess
}) => {
  const queryClient = useQueryClient();

  const { data: warehouses = [] } = useQuery({
    queryKey: ['warehousesList'],
    queryFn: async () => (await api.get('/inventory/warehouses')).data.data,
    enabled: isOpen
  });

  const [dispatchDate, setDispatchDate] = useState(new Date().toISOString().split('T')[0]);
  const [warehouseId, setWarehouseId] = useState('');
  const [challanNumber, setChallanNumber] = useState('');
  const [vehicleNumber, setVehicleNumber] = useState('');
  const [transporterName, setTransporterName] = useState('');
  const [lrNumber, setLrNumber] = useState('');
  const [ewayBillNumber, setEwayBillNumber] = useState('');
  const [items, setItems] = useState<
    Array<{
      salesOrderItemId?: string;
      itemId?: string | null;
      productId?: string | null;
      productName: string;
      productCode: string;
      unit: string;
      baseUnit: string;
      packWeightPerUnit: number;
      orderedQty: number;
      alreadyDispatched: number;
      remainingQty: number;
      availableStock: number;
      dispatchQty: number;
      batchId: string;
      batches: Array<{
        id: string;
        batchNumber: string;
        warehouseId: string;
        warehouseName: string;
        packLabel?: string | null;
        sku?: string | null;
        expiryDate?: string | null;
        availableQuantity: number;
        quantity: number;
      }>;
    }>
  >([]);

  useEffect(() => {
    if (!isOpen || !order) return;

    const mapped = (order.items || []).map((it) => {
      const ordered = Number(it.quantity || 0);
      const already = Number(it.dispatchedQuantity || 0);
      const remaining = Math.max(0, ordered - already);
      const avail = Number(it.stockInfo?.availableStock ?? it.stockInfo?.totalStock ?? 0);
      const batches = it.stockInfo?.batches || [];
      const unit = it.unit || 'KG';
      const baseUnit = it.stockInfo?.baseUnit || it.product?.baseUnit || unit;
      const packWeightPerUnit = it.variant?.packWeight
        ? Number(it.variant.packWeight)
        : baseUnit.toUpperCase() === 'KG' && ['GM', 'GRAM', 'G'].includes(unit.toUpperCase())
        ? 0.001
        : baseUnit.toUpperCase() === 'LITRE' && unit.toUpperCase() === 'ML'
        ? 0.001
        : 1;
      return {
        salesOrderItemId: it.id,
        itemId: it.itemId || it.stockInfo?.itemId || null,
        productId: it.productId || null,
        productName: it.productNameSnapshot || it.product?.productName || 'Product',
        productCode: it.productCodeSnapshot || it.product?.productCode || 'SKU',
        unit,
        baseUnit,
        packWeightPerUnit,
        orderedQty: ordered,
        alreadyDispatched: already,
        remainingQty: remaining,
        availableStock: avail,
        dispatchQty: remaining,
        batchId: '',
        batches
      };
    });

    setItems(mapped);
    setDispatchDate(new Date().toISOString().split('T')[0]);
    setChallanNumber('');
    setVehicleNumber('');
    setTransporterName('');
    setLrNumber('');
    setEwayBillNumber('');

    // Pick a warehouse that actually holds batches for these items, or fall back to default warehouse
    const firstBatchWh = mapped.find((m) => m.batches.length > 0)?.batches[0]?.warehouseId;
    if (firstBatchWh) {
      setWarehouseId(firstBatchWh);
    } else if (warehouses.length > 0) {
      const def = warehouses.find((w: any) => w.isDefault) || warehouses[0];
      setWarehouseId(def?.id || '');
    }
  }, [isOpen, order, warehouses]);

  const dispatchMutation = useMutation({
    mutationFn: async (payload: any) => api.post('/inventory/dispatch', payload),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['order', order?.id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['orderMetrics'] });
      queryClient.invalidateQueries({ queryKey: ['stockOutward'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryProducts'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryDashboard'] });
      queryClient.invalidateQueries({ queryKey: ['stockLedger'] });
      queryClient.invalidateQueries({ queryKey: ['ordersForDispatch'] });
      queryClient.invalidateQueries({ queryKey: ['orderShortages'] });
      queryClient.invalidateQueries({ queryKey: ['stockShortageAlerts'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      const dn = res?.data?.data?.dispatchNumber || 'Dispatch Note';
      alert(`${dn} created! Physical stock has been deducted and order status updated.`);
      onClose();
      if (onSuccess) onSuccess();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || err.response?.data?.error || 'Failed to record dispatch');
    }
  });

  if (!isOpen || !order) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!warehouseId) {
      alert('Please select a Dispatch Warehouse.');
      return;
    }

    const activeItems = items.filter((it) => Number(it.dispatchQty) > 0);
    if (activeItems.length === 0) {
      alert('Please enter dispatch quantity (> 0) for at least one item.');
      return;
    }

    dispatchMutation.mutate({
      salesOrderId: order.id,
      customerId: order.customerId,
      warehouseId,
      dispatchDate,
      challanNumber: challanNumber.trim() || undefined,
      vehicleNumber: vehicleNumber.trim() || undefined,
      transporterName: transporterName.trim() || undefined,
      lrNumber: lrNumber.trim() || undefined,
      ewayBillNumber: ewayBillNumber.trim() || undefined,
      items: activeItems.map((it) => ({
        salesOrderItemId: it.salesOrderItemId,
        itemId: it.itemId || undefined,
        productId: it.productId || undefined,
        productName: it.productName,
        unit: it.unit,
        batchId: it.batchId || undefined,
        orderQuantity: it.orderedQty,
        dispatchedQuantity: Number(it.dispatchQty)
      }))
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col rounded-none overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-indigo-700 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Truck className="w-5 h-5" />
            <div>
              <h3 className="font-bold text-sm tracking-tight">
                Create Dispatch Challan — {order.orderNumber}
              </h3>
              <p className="text-[11px] text-indigo-100">
                Customer: {order.customer?.name} | Physical stock will be deducted FIFO from warehouse
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/20 text-white rounded-none">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Dispatch Date *</label>
              <input
                type="date"
                required
                value={dispatchDate}
                onChange={(e) => setDispatchDate(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-none"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Source Warehouse *</label>
              <select
                required
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                className="w-full p-2 border border-slate-300 bg-white rounded-none"
              >
                <option value="">-- Select Warehouse --</option>
                {warehouses.map((wh: any) => (
                  <option key={wh.id} value={wh.id}>
                    {wh.name} ({wh.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Challan Number (Optional)</label>
              <input
                type="text"
                placeholder="Auto-generated if blank"
                value={challanNumber}
                onChange={(e) => setChallanNumber(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-none font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Vehicle Number</label>
              <input
                type="text"
                placeholder="e.g. GJ-02-AB-1234"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-none font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Transporter / Courier</label>
              <input
                type="text"
                placeholder="e.g. VRL, Self Tempo"
                value={transporterName}
                onChange={(e) => setTransporterName(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-none"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">LR / Docket No.</label>
              <input
                type="text"
                placeholder="LR / Tracking #"
                value={lrNumber}
                onChange={(e) => setLrNumber(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-none font-mono"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">E-Way Bill No.</label>
              <input
                type="text"
                placeholder="12-digit EWB"
                value={ewayBillNumber}
                onChange={(e) => setEwayBillNumber(e.target.value)}
                className="w-full p-2 border border-slate-300 rounded-none font-mono"
              />
            </div>
          </div>

          {/* Dispatch Items Table */}
          <div className="border border-slate-200">
            <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <span className="font-bold text-slate-800 uppercase text-[11px] flex items-center space-x-1.5">
                <PackageCheck className="w-4 h-4 text-indigo-600" />
                <span>Items & Stock Allocation</span>
              </span>
              <span className="text-[11px] text-slate-500">
                Leave qty as 0 for items not included in this shipment
              </span>
            </div>

            <div className="divide-y divide-slate-100">
              {items.map((it, idx) => {
                const whBatches = it.batches.filter((b) => !warehouseId || b.warehouseId === warehouseId);
                const whStock = whBatches.reduce((s, b) => s + Number(b.quantity || 0), 0);
                const baseDispatchQty = Math.round(it.dispatchQty * it.packWeightPerUnit * 1000) / 1000;
                const short = baseDispatchQty > whStock;

                return (
                  <div key={idx} className="p-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                    <div className="sm:col-span-4">
                      <p className="font-bold text-slate-900">{it.productName}</p>
                      <p className="text-[10px] font-mono text-slate-500">{it.productCode}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-[10px]">
                        <span className="bg-slate-100 text-slate-700 px-1.5 py-0.5 font-semibold">
                          Ordered: {it.orderedQty} {it.unit}
                        </span>
                        <span className="bg-blue-50 text-blue-700 px-1.5 py-0.5 font-semibold">
                          Remaining: {it.remainingQty} {it.unit}
                        </span>
                      </div>
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Warehouse Stock
                      </label>
                      {whStock > 0 ? (
                        <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{whStock} {it.baseUnit} Ready</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>0 {it.baseUnit} Ready (Uses Recipe RM if any)</span>
                        </span>
                      )}
                      {short && whStock > 0 && (
                        <p className="text-[10px] text-amber-700 mt-1">
                          {whStock} {it.baseUnit} ready + {(baseDispatchQty - whStock).toFixed(3)} {it.baseUnit} via Recipe RM
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-3">
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        Batch (FIFO Default)
                      </label>
                      <select
                        value={it.batchId}
                        onChange={(e) => {
                          const updated = [...items];
                          updated[idx].batchId = e.target.value;
                          setItems(updated);
                        }}
                        className="w-full p-1.5 border border-slate-300 bg-white text-[11px] rounded-none"
                      >
                        <option value="">Auto FIFO ({whBatches.length} batches)</option>
                        {whBatches.map((b) => (
                          <option key={b.id} value={b.id}>
                            {b.batchNumber}{b.packLabel ? ` (${b.packLabel})` : ''} • Qty: {b.quantity} {it.baseUnit}{b.expiryDate ? ` • Exp: ${new Date(b.expiryDate).toLocaleDateString('en-IN')}` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-700 mb-0.5">
                        Dispatch ({it.unit}) *
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={it.remainingQty}
                        step="any"
                        value={it.dispatchQty}
                        onChange={(e) => {
                          const updated = [...items];
                          updated[idx].dispatchQty = Number(e.target.value);
                          setItems(updated);
                        }}
                        className={`w-full p-1.5 border text-right font-mono font-bold rounded-none ${
                          short ? 'border-rose-400 bg-rose-50 text-rose-700' : 'border-slate-300'
                        }`}
                      />
                      {it.packWeightPerUnit !== 1 && (
                        <p className="text-[10px] font-mono text-indigo-700 text-right mt-0.5">
                          = {baseDispatchQty.toFixed(3)} {it.baseUnit}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-semibold rounded-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={dispatchMutation.isPending}
              className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center space-x-1.5 rounded-none disabled:opacity-50"
            >
              {dispatchMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Truck className="w-4 h-4" />
              )}
              <span>Confirm Dispatch & Deduct Stock</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
