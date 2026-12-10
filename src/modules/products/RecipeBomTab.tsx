import React, { useState, useEffect } from 'react';
import { Layers, Plus, Trash2, Save, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';
import { Product } from './types';

interface DraftMaterialRow {
  materialProductId: string;
  materialType: 'RM' | 'PM';
  quantity: string;
  unit: string;
  remarks: string;
}

export const RecipeBomTab: React.FC = () => {
  const [fgProducts, setFgProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [baseQuantity, setBaseQuantity] = useState('1');
  const [baseUnit, setBaseUnit] = useState('KG');
  const [remarks, setRemarks] = useState('');
  const [rows, setRows] = useState<DraftMaterialRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadCatalog = async () => {
    try {
      setLoading(true);
      const [fgRes, rmRes, pmRes] = await Promise.all([
        api.get('/products', { params: { productType: 'FG', limit: 200 } }),
        api.get('/products', { params: { productType: 'RM', status: 'ACTIVE', limit: 200 } }),
        api.get('/products', { params: { productType: 'PM', status: 'ACTIVE', limit: 200 } })
      ]);
      const fgs: Product[] = fgRes.data.products || [];
      const mats: Product[] = [...(rmRes.data.products || []), ...(pmRes.data.products || [])];
      setFgProducts(fgs);
      setMaterials(mats);
      if (!selectedProductId && fgs.length > 0) {
        selectFgProduct(fgs[0].id, fgs);
      }
    } catch (err) {
      console.error('Failed to load Recipe catalog', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCatalog();
  }, []);

  const selectFgProduct = async (productId: string, list?: Product[]) => {
    setSelectedProductId(productId);
    setStatusMsg(null);
    const catalog = list || fgProducts;
    const prod = catalog.find((p) => p.id === productId);
    if (!prod) return;
    setBaseUnit(prod.baseUnit || 'KG');

    try {
      const res = await api.get(`/products/${productId}/recipe`);
      const rec = res.data.data;
      if (rec && rec.items && rec.items.length > 0) {
        setBaseQuantity(String(rec.baseQuantity || 1));
        setBaseUnit(rec.baseUnit || prod.baseUnit || 'KG');
        setRemarks(rec.remarks || '');
        setRows(
          rec.items.map((it: any) => ({
            materialProductId: it.materialProductId || it.rawMaterialId || '',
            materialType: it.materialType === 'PM' ? 'PM' : 'RM',
            quantity: String(it.quantity || ''),
            unit: it.unit || 'KG',
            remarks: it.remarks || ''
          }))
        );
      } else {
        setBaseQuantity('1');
        setRemarks('');
        setRows([{ materialProductId: '', materialType: 'RM', quantity: '', unit: 'KG', remarks: '' }]);
      }
    } catch {
      setRows([{ materialProductId: '', materialType: 'RM', quantity: '', unit: 'KG', remarks: '' }]);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) return;
    const valid = rows.filter((r) => r.materialProductId && Number(r.quantity) > 0);
    if (valid.length === 0) {
      setStatusMsg({ type: 'error', text: 'Add at least one Raw Material (RM) or Packaging Material (PM) item' });
      return;
    }

    try {
      setSaving(true);
      setStatusMsg(null);
      await api.post(`/products/${selectedProductId}/recipe`, {
        baseQuantity: Number(baseQuantity) || 1,
        baseUnit,
        status: 'ACTIVE',
        remarks: remarks.trim() || undefined,
        items: valid.map((r) => ({
          materialProductId: r.materialProductId,
          materialType: r.materialType,
          quantity: Number(r.quantity),
          unit: r.unit,
          remarks: r.remarks.trim() || undefined
        }))
      });
      setStatusMsg({ type: 'success', text: 'Current Recipe / BOM saved successfully (no version history or costing).' });
      await loadCatalog();
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.response?.data?.message || err.message || 'Failed to save recipe' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 border border-slate-300 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="w-9 h-9 bg-blue-50 text-blue-600 border border-blue-200 flex items-center justify-center">
            <Layers className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Recipe / Bill of Materials (Current Active Formulation)</h2>
            <p className="text-xs text-slate-500">
              Define required Raw Materials (RM) and Packaging Materials (PM) for Finished Goods (FG) products.
            </p>
          </div>
        </div>

        <select
          value={selectedProductId}
          onChange={(e) => selectFgProduct(e.target.value)}
          className="px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 min-w-[260px]"
        >
          <option value="">-- Select Finished Goods Product --</option>
          {fgProducts.map((p) => (
            <option key={p.id} value={p.id}>
              {p.productName} ({p.productCode})
            </option>
          ))}
        </select>
      </div>

      {statusMsg && (
        <div className={`p-3 text-xs border flex items-center space-x-2 ${statusMsg.type === 'success' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-red-50 border-red-300 text-red-800'}`}>
          {statusMsg.type === 'success' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-300 p-10 text-center text-xs text-slate-400">
          <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-blue-600" />
          Loading FG products &amp; materials...
        </div>
      ) : !selectedProductId ? (
        <div className="bg-white border border-slate-300 p-10 text-center text-xs text-slate-400">
          Create a Finished Goods (FG) product first to configure its Recipe / BOM.
        </div>
      ) : (
        <form onSubmit={handleSave} className="bg-white border border-slate-300 shadow-xs p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
            <div className="flex items-center space-x-2 text-xs">
              <span className="font-semibold text-slate-700">Recipe Base Output:</span>
              <input
                type="number"
                step="any"
                min="0.001"
                value={baseQuantity}
                onChange={(e) => setBaseQuantity(e.target.value)}
                className="w-24 px-2 py-1 text-xs font-mono font-bold text-center border border-slate-300"
              />
              <span className="font-bold text-slate-800">{baseUnit}</span>
            </div>

            <button
              type="button"
              onClick={() => setRows((prev) => [...prev, { materialProductId: '', materialType: 'RM', quantity: '', unit: 'KG', remarks: '' }])}
              className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Material Row</span>
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                  <th className="py-2 px-3 w-10">#</th>
                  <th className="py-2 px-3 w-24">Type</th>
                  <th className="py-2 px-3 min-w-[220px]">Material (RM / PM)</th>
                  <th className="py-2 px-3 w-32">Quantity *</th>
                  <th className="py-2 px-3 w-28">Unit</th>
                  <th className="py-2 px-3">Remarks</th>
                  <th className="py-2 px-3 w-14 text-center">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-3 font-mono text-slate-400">{idx + 1}</td>
                    <td className="py-2 px-3">
                      <select
                        value={row.materialType}
                        onChange={(e) => {
                          const next = [...rows];
                          next[idx] = { ...next[idx], materialType: e.target.value as 'RM' | 'PM', materialProductId: '' };
                          setRows(next);
                        }}
                        className="w-full px-2 py-1 text-xs font-bold border border-slate-300 bg-white"
                      >
                        <option value="RM">RM</option>
                        <option value="PM">PM</option>
                      </select>
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={row.materialProductId}
                        onChange={(e) => {
                          const mat = materials.find((m) => m.id === e.target.value);
                          const next = [...rows];
                          next[idx] = {
                            ...next[idx],
                            materialProductId: e.target.value,
                            materialType: (mat?.productType === 'PM' ? 'PM' : 'RM'),
                            unit: mat?.baseUnit || next[idx].unit
                          };
                          setRows(next);
                        }}
                        className="w-full px-2 py-1 text-xs border border-slate-300 bg-white"
                      >
                        <option value="">-- Select {row.materialType === 'PM' ? 'Packaging Material' : 'Raw Material'} --</option>
                        {materials
                          .filter((m) => m.productType === row.materialType)
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.productName} ({m.productCode}) [{m.baseUnit}]
                            </option>
                          ))}
                      </select>
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="number"
                        step="any"
                        min="0.001"
                        value={row.quantity}
                        onChange={(e) => {
                          const next = [...rows];
                          next[idx].quantity = e.target.value;
                          setRows(next);
                        }}
                        className="w-full px-2 py-1 text-xs font-mono font-bold text-right border border-slate-300"
                      />
                    </td>
                    <td className="py-2 px-3">
                      <select
                        value={row.unit}
                        onChange={(e) => {
                          const next = [...rows];
                          next[idx].unit = e.target.value;
                          setRows(next);
                        }}
                        className="w-full px-2 py-1 text-xs border border-slate-300 bg-white font-mono"
                      >
                        <option value="KG">KG</option>
                        <option value="GM">GM</option>
                        <option value="LITRE">LITRE</option>
                        <option value="ML">ML</option>
                        <option value="PCS">PCS</option>
                        <option value="BOX">BOX</option>
                        <option value="BAG">BAG</option>
                        <option value="PACK">PACK</option>
                      </select>
                    </td>
                    <td className="py-2 px-3">
                      <input
                        type="text"
                        value={row.remarks}
                        onChange={(e) => {
                          const next = [...rows];
                          next[idx].remarks = e.target.value;
                          setRows(next);
                        }}
                        placeholder="Optional note..."
                        className="w-full px-2 py-1 text-xs border border-slate-300"
                      />
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pt-2">
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Recipe notes / process instructions..."
              className="flex-1 px-3 py-1.5 text-xs border border-slate-300"
            />
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center space-x-1.5 px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Save Current Recipe</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
