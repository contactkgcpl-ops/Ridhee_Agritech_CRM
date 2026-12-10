import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Factory, Plus, CheckCircle2, AlertTriangle, Loader2, Calendar, Layers } from 'lucide-react';
import { api } from '../../services/api';
import { Product } from '../products/types';

export const ProductionEntryTab: React.FC = () => {
  const queryClient = useQueryClient();

  const [productId, setProductId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [manufacturingDate, setManufacturingDate] = useState(new Date().toISOString().split('T')[0]);
  const [expiryDate, setExpiryDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('KG');
  const [operatorName, setOperatorName] = useState('');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const { data: fgProducts = [] } = useQuery<Product[]>({
    queryKey: ['fgProductsForProduction'],
    queryFn: async () => {
      const res = await api.get('/products', { params: { productType: 'FG', status: 'ACTIVE', limit: 200 } });
      return (res.data.products || []).filter((p: Product) => p.productionAllowed !== false);
    }
  });

  const { data: warehouses = [] } = useQuery<any[]>({
    queryKey: ['warehousesList'],
    queryFn: async () => (await api.get('/inventory/warehouses')).data.data || []
  });

  const { data: entries = [], isLoading: entriesLoading } = useQuery<any[]>({
    queryKey: ['productionEntries'],
    queryFn: async () => (await api.get('/production/entries')).data.data || []
  });

  const { data: inventoryStockItems = [], isLoading: batchesLoading } = useQuery<any[]>({
    queryKey: ['inventoryProductsAllBatches'],
    queryFn: async () => (await api.get('/inventory/products', { params: { limit: 200 } })).data.data || []
  });

  const fetchNextBatch = async () => {
    try {
      const res = await api.get('/production/next-batch');
      setBatchNumber(res.data.data?.batchNumber || 'BAT-001');
    } catch {
      setBatchNumber(`BAT-${Date.now().toString().slice(-4)}`);
    }
  };

  useEffect(() => {
    fetchNextBatch();
  }, []);

  useEffect(() => {
    if (!warehouseId && warehouses.length > 0) {
      const def = warehouses.find((w: any) => w.isDefault) || warehouses[0];
      setWarehouseId(def?.id || '');
    }
  }, [warehouses]);

  const selectedProduct = useMemo(
    () => fgProducts.find((p) => p.id === productId) || null,
    [fgProducts, productId]
  );

  const activeVariants = useMemo(
    () => (selectedProduct?.variants || []).filter((v) => v.isActive),
    [selectedProduct]
  );

  const selectedVariant = useMemo(
    () => activeVariants.find((v) => v.id === variantId) || null,
    [activeVariants, variantId]
  );

  // Auto-suggest expiry date from product.shelfLifeDays
  useEffect(() => {
    if (selectedProduct?.shelfLifeDays && manufacturingDate) {
      const mfg = new Date(manufacturingDate);
      if (!isNaN(mfg.getTime())) {
        const exp = new Date(mfg.getTime() + selectedProduct.shelfLifeDays * 86400000);
        setExpiryDate(exp.toISOString().split('T')[0]);
      }
    }
  }, [selectedProduct?.id, selectedProduct?.shelfLifeDays, manufacturingDate]);

  const createEntryMutation = useMutation({
    mutationFn: async (payload: any) => (await api.post('/production/entries', payload)).data,
    onSuccess: (res) => {
      setFeedback({ type: 'success', text: res.message || 'Production Entry saved & batch created!' });
      setQuantity('');
      setNotes('');
      fetchNextBatch();
      queryClient.invalidateQueries({ queryKey: ['productionEntries'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryProductsAllBatches'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryProducts'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryDashboard'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err: any) => {
      setFeedback({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to record Production Entry'
      });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    createEntryMutation.mutate({
      productId,
      variantId: variantId || undefined,
      warehouseId,
      batchNumber: batchNumber.trim() || undefined,
      manufacturingDate,
      expiryDate: expiryDate || undefined,
      quantity: Number(quantity),
      unit,
      operatorName: operatorName.trim() || undefined,
      notes: notes.trim() || undefined
    });
  };

  // Scaled BOM preview (RM + PM quantities)
  const scaledRecipeItems = useMemo(() => {
    const rec = selectedProduct?.activeRecipe;
    const qtyNum = Number(quantity) || 0;
    if (!rec || !rec.items || qtyNum <= 0) return [];
    const baseOutputQty = selectedVariant
      ? qtyNum * Number(selectedVariant.packWeight || 1)
      : qtyNum;
    const mult = baseOutputQty / (Number(rec.baseQuantity) || 1);
    return rec.items.map((it) => ({
      ...it,
      requiredQty: Math.round(Number(it.quantity) * mult * 1000) / 1000
    }));
  }, [selectedProduct, selectedVariant, quantity]);

  // Flatten all active batches for Batch Stock Table
  const allBatches = useMemo(() => {
    const rows: any[] = [];
    for (const item of inventoryStockItems) {
      for (const b of item.batches || []) {
        rows.push({
          ...b,
          itemName: item.name,
          itemCode: item.code,
          productType: item.productType || 'FG',
          unit: item.unit
        });
      }
    }
    return rows;
  }, [inventoryStockItems]);

  return (
    <div className="space-y-5">
      {/* 1. PRODUCTION ENTRY FORM */}
      <form onSubmit={handleSubmit} className="bg-white border border-slate-300 shadow-xs p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center space-x-2.5">
            <div className="w-9 h-9 bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center">
              <Factory className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Production Entry (Batch &amp; Expiry Generation)</h2>
              <p className="text-xs text-slate-500">
                Consumes RM &amp; PM from the current Recipe / BOM and adds a new batch to Finished Goods inventory.
              </p>
            </div>
          </div>
        </div>

        {feedback && (
          <div className={`p-3 text-xs border flex items-center space-x-2 ${feedback.type === 'success' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-red-50 border-red-300 text-red-800'}`}>
            {feedback.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Finished Product (FG) *</label>
            <select
              required
              value={productId}
              onChange={(e) => {
                const nextId = e.target.value;
                setProductId(nextId);
                setVariantId('');
                const prod = fgProducts.find((p) => p.id === nextId);
                setUnit(prod?.baseUnit || 'KG');
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 font-semibold"
            >
              <option value="">-- Select FG Product --</option>
              {fgProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.productName} ({p.productCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Pack Size / SKU</label>
            <select
              value={variantId}
              onChange={(e) => {
                const vId = e.target.value;
                setVariantId(vId);
                const v = activeVariants.find((vr) => vr.id === vId);
                setUnit(v ? v.packUnit : selectedProduct?.baseUnit || 'KG');
              }}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300"
            >
              <option value="">Base / Loose ({selectedProduct?.baseUnit || 'KG'})</option>
              {activeVariants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.packLabel} ({v.sku || 'No SKU'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Batch Number (Auto / Manual) *</label>
            <input
              type="text"
              required
              value={batchNumber}
              onChange={(e) => setBatchNumber(e.target.value.toUpperCase())}
              placeholder="BAT-001"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 font-mono font-bold uppercase"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Warehouse *</label>
            <select
              required
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300"
            >
              {warehouses.map((w: any) => (
                <option key={w.id} value={w.id}>
                  {w.name} ({w.code})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Manufacturing Date *</label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="date"
                required
                value={manufacturingDate}
                onChange={(e) => setManufacturingDate(e.target.value)}
                className="w-full pl-8 pr-2 py-1.5 text-xs bg-white border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Expiry Date</label>
            <div className="relative">
              <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
                className="w-full pl-8 pr-2 py-1.5 text-xs bg-white border border-slate-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Production Quantity *</label>
            <div className="flex">
              <input
                type="number"
                step="any"
                min="0.001"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="e.g. 500"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 font-mono font-bold text-right"
              />
              <span className="px-2.5 py-1.5 text-xs bg-slate-100 border border-l-0 border-slate-300 font-mono font-bold text-slate-700">
                {unit}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">Operator / Notes</label>
            <input
              type="text"
              value={operatorName}
              onChange={(e) => setOperatorName(e.target.value)}
              placeholder="Operator or shift note"
              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300"
            />
          </div>
        </div>

        {/* BOM RM & PM Consumption Preview */}
        {scaledRecipeItems.length > 0 && (
          <div className="p-3 bg-blue-50/50 border border-blue-200 space-y-2">
            <div className="flex items-center space-x-1.5 text-xs font-bold text-blue-900">
              <Layers className="w-3.5 h-3.5" />
              <span>Recipe / BOM Material Consumption ({scaledRecipeItems.length} materials will be deducted FIFO)</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {scaledRecipeItems.map((it, idx) => (
                <span key={idx} className="px-2 py-1 text-[11px] bg-white border border-blue-200 font-mono">
                  <strong className={it.materialType === 'PM' ? 'text-purple-700' : 'text-amber-700'}>[{it.materialType}]</strong>{' '}
                  {it.materialName}: <strong>{it.requiredQty} {it.unit}</strong>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={createEntryMutation.isPending}
            className="inline-flex items-center space-x-1.5 px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
          >
            {createEntryMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            <span>Record Production Entry &amp; Create Batch</span>
          </button>
        </div>
      </form>

      {/* 2. RECENT PRODUCTION ENTRIES */}
      <div className="bg-white border border-slate-300 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
          <h3 className="text-xs font-bold uppercase text-slate-700">Production Entry History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100 text-[11px] font-bold uppercase text-slate-600">
                <th className="py-2 px-4">Batch No.</th>
                <th className="py-2 px-4">Product</th>
                <th className="py-2 px-4">Pack Size / SKU</th>
                <th className="py-2 px-4">Mfg Date</th>
                <th className="py-2 px-4">Expiry Date</th>
                <th className="py-2 px-4 text-right">Quantity</th>
                <th className="py-2 px-4">Warehouse</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entriesLoading ? (
                <tr><td colSpan={7} className="py-6 text-center text-slate-400">Loading production entries...</td></tr>
              ) : entries.length === 0 ? (
                <tr><td colSpan={7} className="py-6 text-center text-slate-400">No production entries recorded yet.</td></tr>
              ) : (
                entries.map((e: any) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="py-2 px-4 font-mono font-bold text-blue-700">{e.batchNumber}</td>
                    <td className="py-2 px-4 font-semibold text-slate-900">{e.product?.productName || '-'}</td>
                    <td className="py-2 px-4">{e.variant ? `${e.variant.packLabel} (${e.variant.sku || ''})` : `Base (${e.unit})`}</td>
                    <td className="py-2 px-4 font-mono">{e.manufacturingDate ? new Date(e.manufacturingDate).toLocaleDateString('en-IN') : '-'}</td>
                    <td className="py-2 px-4 font-mono">{e.expiryDate ? new Date(e.expiryDate).toLocaleDateString('en-IN') : '-'}</td>
                    <td className="py-2 px-4 text-right font-mono font-bold text-slate-900">{e.actualQuantity} {e.unit}</td>
                    <td className="py-2 px-4 text-slate-600">{e.warehouse?.name || '-'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. BATCH-WISE STOCK OVERVIEW (RM, PM, FG) */}
      <div className="bg-white border border-slate-300 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
          <h3 className="text-xs font-bold uppercase text-slate-700">Batch-Wise Stock Details (RM / PM / FG)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-100 text-[11px] font-bold uppercase text-slate-600">
                <th className="py-2 px-4">Batch No.</th>
                <th className="py-2 px-4">Type</th>
                <th className="py-2 px-4">Product</th>
                <th className="py-2 px-4">Pack Size / SKU</th>
                <th className="py-2 px-4">Warehouse</th>
                <th className="py-2 px-4">Mfg Date</th>
                <th className="py-2 px-4">Expiry Date</th>
                <th className="py-2 px-4 text-right">Available Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {batchesLoading ? (
                <tr><td colSpan={8} className="py-6 text-center text-slate-400">Loading stock batches...</td></tr>
              ) : allBatches.length === 0 ? (
                <tr><td colSpan={8} className="py-6 text-center text-slate-400">No active stock batches found.</td></tr>
              ) : (
                allBatches.map((b: any) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="py-2 px-4 font-mono font-bold text-slate-900">{b.batchNumber}</td>
                    <td className="py-2 px-4">
                      <span className={`px-1.5 py-0.5 text-[10px] font-bold border ${
                        b.productType === 'RM' ? 'bg-amber-50 text-amber-800 border-amber-300' :
                        b.productType === 'PM' ? 'bg-purple-50 text-purple-800 border-purple-300' :
                        'bg-blue-50 text-blue-800 border-blue-300'
                      }`}>{b.productType}</span>
                    </td>
                    <td className="py-2 px-4 font-semibold text-slate-900">{b.itemName} <span className="font-mono text-[10px] text-slate-400">({b.itemCode})</span></td>
                    <td className="py-2 px-4">{b.packLabel ? `${b.packLabel} (${b.sku || ''})` : `Base (${b.unit})`}</td>
                    <td className="py-2 px-4 text-slate-600">{b.warehouseName}</td>
                    <td className="py-2 px-4 font-mono">{b.manufacturingDate ? new Date(b.manufacturingDate).toLocaleDateString('en-IN') : '-'}</td>
                    <td className="py-2 px-4 font-mono">{b.expiryDate ? new Date(b.expiryDate).toLocaleDateString('en-IN') : '-'}</td>
                    <td className="py-2 px-4 text-right font-mono font-bold text-emerald-700">
                      {Number(b.availableQuantity).toFixed(3)} {b.unit}
                      {b.packWeight && Number(b.packWeight) > 0 && (
                        <span className="block text-[10px] text-indigo-700">
                          ({Math.floor(Number(b.availableQuantity) / Number(b.packWeight))} {b.packUnit || 'PACK'})
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
