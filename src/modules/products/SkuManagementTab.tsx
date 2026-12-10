import React, { useState, useEffect } from 'react';
import { Plus, Edit3, Power, Loader2, Check, X, Search, Tag } from 'lucide-react';
import { api } from '../../services/api';
import { Product, ProductVariant } from './types';

export const SkuManagementTab: React.FC = () => {
  const [skus, setSkus] = useState<ProductVariant[]>([]);
  const [fgProducts, setFgProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [productFilter, setProductFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Form State
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState<ProductVariant | null>(null);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [packLabel, setPackLabel] = useState('');
  const [sku, setSku] = useState('');
  const [weightValue, setWeightValue] = useState('');
  const [weightUnit, setWeightUnit] = useState('GM');
  const [packUnit, setPackUnit] = useState('PACK');
  const [sellingPrice, setSellingPrice] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [skuRes, prodRes] = await Promise.all([
        api.get('/products/skus', {
          params: {
            productId: productFilter !== 'ALL' ? productFilter : undefined,
            status: statusFilter !== 'ALL' ? statusFilter : undefined,
            search: search.trim() || undefined
          }
        }),
        api.get('/products', { params: { productType: 'FG', limit: 200 } })
      ]);
      setSkus(skuRes.data.data || []);
      setFgProducts(prodRes.data.products || []);
    } catch (err) {
      console.error('Failed to load SKUs', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [productFilter, statusFilter]);

  useEffect(() => {
    const t = setTimeout(() => loadData(), 250);
    return () => clearTimeout(t);
  }, [search]);

  const resetForm = () => {
    setEditingVariant(null);
    setSelectedProductId(fgProducts[0]?.id || '');
    setPackLabel('');
    setSku('');
    setWeightValue('');
    setWeightUnit('GM');
    setPackUnit('PACK');
    setSellingPrice('');
    setError(null);
  };

  const handleEdit = (v: ProductVariant) => {
    setEditingVariant(v);
    setSelectedProductId(v.productId);
    setPackLabel(v.packLabel);
    setSku(v.sku || '');
    const bUnit = (v.baseUnit || 'KG').toUpperCase();
    const pw = Number(v.packWeight || 0);
    if (bUnit === 'KG' && pw > 0 && pw < 1) {
      setWeightValue(String(Math.round(pw * 1000 * 100) / 100));
      setWeightUnit('GM');
    } else if (bUnit === 'LITRE' && pw > 0 && pw < 1) {
      setWeightValue(String(Math.round(pw * 1000 * 100) / 100));
      setWeightUnit('ML');
    } else {
      setWeightValue(String(pw));
      setWeightUnit(bUnit);
    }
    setPackUnit(v.packUnit || 'PACK');
    setSellingPrice(String(Number(v.sellingPrice || 0)));
    setError(null);
    setIsFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId) {
      setError('Please select a Finished Goods (FG) product');
      return;
    }
    if (!packLabel.trim() || !sku.trim()) {
      setError('Pack Size Label and Unique SKU Code are required');
      return;
    }
    const wNum = parseFloat(weightValue);
    if (!wNum || wNum <= 0) {
      setError('Net weight must be greater than 0');
      return;
    }
    if (sellingPrice === '' || Number(sellingPrice) < 0) {
      setError('Please enter a valid Selling Price for this SKU');
      return;
    }

    try {
      setSaving(true);
      setError(null);
      const payload = {
        packLabel: packLabel.trim(),
        sku: sku.trim().toUpperCase(),
        weightValue: wNum,
        weightUnit,
        packUnit: packUnit.trim().toUpperCase() || 'PACK',
        sellingPrice: Number(sellingPrice)
      };

      if (editingVariant) {
        await api.put(`/products/${selectedProductId}/variants/${editingVariant.id}`, payload);
      } else {
        await api.post(`/products/${selectedProductId}/variants`, payload);
      }

      resetForm();
      setIsFormOpen(false);
      await loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to save SKU');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (v: ProductVariant) => {
    try {
      await api.patch(`/products/${v.productId}/variants/${v.id}/status`);
      await loadData();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to toggle SKU status');
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 border border-slate-300 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="w-9 h-9 bg-indigo-50 text-indigo-600 border border-indigo-200 flex items-center justify-center">
            <Tag className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Pack Size &amp; SKU Management (FG Only)</h2>
            <p className="text-xs text-slate-500">
              Each FG pack size has its own unique SKU code and independently entered Selling Price.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search SKU, pack, product..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300"
            />
          </div>
          <select
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300"
          >
            <option value="ALL">All FG Products</option>
            {fgProducts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.productName} ({p.productCode})
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-white border border-slate-300"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active SKUs</option>
            <option value="INACTIVE">Inactive SKUs</option>
          </select>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setIsFormOpen(true);
            }}
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Pack Size / SKU</span>
          </button>
        </div>
      </div>

      {isFormOpen && (
        <form onSubmit={handleSave} className="bg-indigo-50/50 border border-indigo-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-indigo-950 uppercase">
              {editingVariant ? 'Edit Pack Size / SKU' : 'Create Pack Size / SKU'}
            </span>
            <button type="button" onClick={() => setIsFormOpen(false)} className="text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>
          {error && <div className="p-2 text-xs text-red-700 bg-red-50 border border-red-200">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div className="lg:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Finished Goods Product *</label>
              <select
                required
                disabled={Boolean(editingVariant)}
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 disabled:bg-slate-100"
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
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Pack Size Label *</label>
              <input
                type="text"
                required
                value={packLabel}
                onChange={(e) => setPackLabel(e.target.value)}
                placeholder="e.g. 200 GM"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Unique SKU Code *</label>
              <input
                type="text"
                required
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="e.g. TUR-200"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Net Weight *</label>
              <div className="flex">
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  required
                  value={weightValue}
                  onChange={(e) => setWeightValue(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 font-mono font-bold"
                />
                <select
                  value={weightUnit}
                  onChange={(e) => setWeightUnit(e.target.value)}
                  className="px-1.5 py-1.5 text-xs bg-slate-100 border border-l-0 border-slate-300 font-semibold"
                >
                  <option value="GM">GM</option>
                  <option value="KG">KG</option>
                  <option value="ML">ML</option>
                  <option value="LITRE">LTR</option>
                  <option value="PCS">PCS</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Selling Price (₹) *</label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="Manual price"
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 font-mono font-bold"
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-indigo-100">
            <div className="flex items-center space-x-2 text-xs">
              <span className="font-semibold text-slate-700">Billing Unit:</span>
              <select
                value={packUnit}
                onChange={(e) => setPackUnit(e.target.value)}
                className="px-2 py-1 text-xs bg-white border border-slate-300 font-semibold"
              >
                <option value="PACK">PACK</option>
                <option value="POUCH">POUCH</option>
                <option value="JAR">JAR</option>
                <option value="BOX">BOX</option>
                <option value="BAG">BAG</option>
                <option value="PCS">PCS</option>
              </select>
            </div>
            <div className="flex space-x-2">
              <button type="button" onClick={() => setIsFormOpen(false)} className="px-3 py-1.5 text-xs bg-white border border-slate-300 text-slate-600">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="inline-flex items-center space-x-1 px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50">
                {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>{editingVariant ? 'Update SKU' : 'Save SKU'}</span>
              </button>
            </div>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-300 shadow-xs overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-300 bg-slate-100 text-[11px] font-bold uppercase text-slate-600">
              <th className="py-2.5 px-4">SKU Code</th>
              <th className="py-2.5 px-4">Finished Goods Product</th>
              <th className="py-2.5 px-4">Pack Size</th>
              <th className="py-2.5 px-4 text-right">Net Weight</th>
              <th className="py-2.5 px-4 text-right">Selling Price</th>
              <th className="py-2.5 px-4 text-center">Status</th>
              <th className="py-2.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-indigo-600" />
                  Loading SKUs...
                </td>
              </tr>
            ) : skus.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-slate-400">
                  No Pack Size / SKU records found. Click <strong>Add Pack Size / SKU</strong> above.
                </td>
              </tr>
            ) : (
              skus.map((v) => (
                <tr key={v.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono font-bold text-indigo-700">{v.sku || '-'}</td>
                  <td className="py-2.5 px-4">
                    <div className="font-semibold text-slate-900">{v.productName}</div>
                    <div className="text-[10px] text-slate-500 font-mono">
                      {v.productCode} {v.brand ? `• ${v.brand}` : ''}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 font-semibold text-slate-800">
                    {v.packLabel} <span className="text-[10px] text-slate-500">({v.packUnit})</span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono text-slate-700">
                    {Number(v.packWeight).toFixed(3)} {v.baseUnit || 'KG'}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">
                    ₹{Number(v.sellingPrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </td>
                  <td className="py-2.5 px-4 text-center">
                    <span className={`px-2 py-0.5 text-[10px] font-bold border ${v.isActive ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-slate-100 text-slate-600 border-slate-300'}`}>
                      {v.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="flex items-center justify-end space-x-1.5">
                      <button
                        type="button"
                        onClick={() => handleEdit(v)}
                        className="p-1 text-slate-600 hover:text-indigo-700 border border-slate-300"
                        title="Edit Pack Size"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(v)}
                        className={`p-1 border border-slate-300 ${v.isActive ? 'text-emerald-700 hover:bg-emerald-50' : 'text-slate-400 hover:bg-slate-100'}`}
                        title={v.isActive ? 'Deactivate SKU' : 'Activate SKU'}
                      >
                        <Power className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
