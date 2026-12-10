import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Package,
  Layers,
  Plus,
  Trash2,
  Save,
  CheckCircle2,
  AlertTriangle,
  Edit3,
  Loader2,
  Tag,
  X,
  Power,
  Check
} from 'lucide-react';
import { api } from '../../services/api';
import { Product, ProductVariant } from './types';
import { EditProductModal } from './EditProductModal';

interface ProductDetailPageProps {
  productId: string;
  onBack: () => void;
}

interface DraftRow {
  materialProductId: string;
  materialType: 'RM' | 'PM';
  unit: string;
  quantity: string;
  remarks: string;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ productId, onBack }) => {
  const [product, setProduct] = useState<Product | null>(null);
  const [materials, setMaterials] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // SKU / Pack Variant State (FG Only)
  const [isVariantFormOpen, setIsVariantFormOpen] = useState(false);
  const [editingVariantId, setEditingVariantId] = useState<string | null>(null);
  const [varPackLabel, setVarPackLabel] = useState('');
  const [varSku, setVarSku] = useState('');
  const [varWeightValue, setVarWeightValue] = useState('');
  const [varWeightUnit, setVarWeightUnit] = useState('GM');
  const [varPackUnit, setVarPackUnit] = useState('PACK');
  const [varSellingPrice, setVarSellingPrice] = useState('');
  const [varSaving, setVarSaving] = useState(false);
  const [varError, setVarError] = useState<string | null>(null);

  // Single Current Recipe State (FG Only - RM + PM items, NO costing, NO version history)
  const [baseQuantity, setBaseQuantity] = useState('1');
  const [baseUnit, setBaseUnit] = useState('KG');
  const [recipeRemarks, setRecipeRemarks] = useState('');
  const [rows, setRows] = useState<DraftRow[]>([]);

  const fetchProduct = async () => {
    try {
      setLoading(true);
      setError(null);
      const [prodRes, rmRes, pmRes] = await Promise.all([
        api.get(`/products/${productId}`),
        api.get('/products', { params: { productType: 'RM', status: 'ACTIVE', limit: 200 } }),
        api.get('/products', { params: { productType: 'PM', status: 'ACTIVE', limit: 200 } })
      ]);

      const p: Product = prodRes.data.data;
      setProduct(p);
      setMaterials([...(rmRes.data.products || []), ...(pmRes.data.products || [])]);
      setBaseUnit(p.baseUnit || 'KG');

      const currentRecipe = p.activeRecipe || p.recipes?.[0];
      if (currentRecipe) {
        setBaseQuantity(String(currentRecipe.baseQuantity || 1));
        setBaseUnit(currentRecipe.baseUnit || p.baseUnit || 'KG');
        setRecipeRemarks(currentRecipe.remarks || '');
        setRows(
          (currentRecipe.items || []).map((i) => ({
            materialProductId: i.materialProductId || i.rawMaterialId || '',
            materialType: i.materialType === 'PM' ? 'PM' : 'RM',
            unit: i.unit || 'KG',
            quantity: String(i.quantity || ''),
            remarks: i.remarks || ''
          }))
        );
      } else {
        setBaseQuantity('1');
        setRecipeRemarks('');
        setRows([{ materialProductId: '', materialType: 'RM', unit: 'KG', quantity: '', remarks: '' }]);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to load product details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProduct();
  }, [productId]);

  const handleDeleteProduct = async () => {
    try {
      setDeleting(true);
      await api.delete(`/products/${productId}`);
      setIsDeleteModalOpen(false);
      onBack();
    } catch (err: any) {
      alert(err.response?.data?.message || err.message || 'Failed to delete product');
    } finally {
      setDeleting(false);
    }
  };

  const resetVariantForm = () => {
    setEditingVariantId(null);
    setVarPackLabel('');
    setVarSku('');
    setVarWeightValue('');
    setVarWeightUnit(product?.baseUnit === 'LITRE' ? 'ML' : 'GM');
    setVarPackUnit('PACK');
    setVarSellingPrice('');
    setVarError(null);
  };

  const startEditVariant = (v: ProductVariant) => {
    setEditingVariantId(v.id);
    setVarPackLabel(v.packLabel);
    setVarSku(v.sku || '');
    const bUnit = (product?.baseUnit || 'KG').toUpperCase();
    const pw = Number(v.packWeight || 0);
    if (bUnit === 'KG' && pw > 0 && pw < 1) {
      setVarWeightValue(String(Math.round(pw * 1000 * 100) / 100));
      setVarWeightUnit('GM');
    } else if (bUnit === 'LITRE' && pw > 0 && pw < 1) {
      setVarWeightValue(String(Math.round(pw * 1000 * 100) / 100));
      setVarWeightUnit('ML');
    } else {
      setVarWeightValue(String(pw));
      setVarWeightUnit(bUnit);
    }
    setVarPackUnit(v.packUnit || 'PACK');
    setVarSellingPrice(String(Number(v.sellingPrice || 0)));
    setVarError(null);
    setIsVariantFormOpen(true);
  };

  const handleSaveVariant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!varPackLabel.trim() || !varSku.trim()) {
      setVarError('Pack Size label and unique SKU Code are required');
      return;
    }
    const wNum = parseFloat(varWeightValue);
    if (!wNum || wNum <= 0) {
      setVarError('Net weight must be greater than 0');
      return;
    }
    if (varSellingPrice === '' || Number(varSellingPrice) < 0) {
      setVarError('Please enter a Selling Price for this SKU');
      return;
    }
    try {
      setVarSaving(true);
      setVarError(null);
      const payload = {
        packLabel: varPackLabel.trim(),
        sku: varSku.trim().toUpperCase(),
        weightValue: wNum,
        weightUnit: varWeightUnit,
        packUnit: varPackUnit.trim().toUpperCase() || 'PACK',
        sellingPrice: Number(varSellingPrice)
      };
      if (editingVariantId) {
        await api.put(`/products/${productId}/variants/${editingVariantId}`, payload);
        setSuccessMsg('Pack Size / SKU updated');
      } else {
        await api.post(`/products/${productId}/variants`, payload);
        setSuccessMsg('Pack Size / SKU added');
      }
      resetVariantForm();
      setIsVariantFormOpen(false);
      await fetchProduct();
    } catch (err: any) {
      setVarError(err.response?.data?.message || err.message || 'Failed to save SKU');
    } finally {
      setVarSaving(false);
    }
  };

  const handleToggleVariantStatus = async (variantId: string) => {
    try {
      await api.patch(`/products/${productId}/variants/${variantId}/status`);
      await fetchProduct();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to toggle SKU status');
    }
  };

  const handleSaveRecipe = async (e: React.FormEvent) => {
    e.preventDefault();
    const valid = rows.filter((r) => r.materialProductId && Number(r.quantity) > 0);
    if (valid.length === 0) {
      setError('Add at least one Raw Material (RM) or Packaging Material (PM) with quantity > 0');
      return;
    }
    try {
      setSaving(true);
      setError(null);
      await api.post(`/products/${productId}/recipe`, {
        baseQuantity: Number(baseQuantity) || 1,
        baseUnit,
        status: 'ACTIVE',
        remarks: recipeRemarks.trim() || undefined,
        items: valid.map((r) => ({
          materialProductId: r.materialProductId,
          materialType: r.materialType,
          quantity: Number(r.quantity),
          unit: r.unit,
          remarks: r.remarks.trim() || undefined
        }))
      });
      setSuccessMsg('Current Recipe / BOM saved successfully');
      await fetchProduct();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to save recipe');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-16 text-center text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin mx-auto mb-2 text-blue-600" />
        Loading product details...
      </div>
    );
  }

  if (!product) {
    return (
      <div className="p-10 text-center bg-white border border-slate-300">
        <p className="text-sm font-semibold text-red-600">{error || 'Product not found'}</p>
        <button onClick={onBack} className="mt-3 px-4 py-1.5 text-xs bg-blue-600 text-white">
          Back to Product Master
        </button>
      </div>
    );
  }

  const pType = product.productType || 'FG';

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Product Master</span>
        </button>

        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={() => setIsEditModalOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50"
          >
            <Edit3 className="w-3.5 h-3.5 text-blue-600" />
            <span>Edit Product</span>
          </button>
          <button
            type="button"
            onClick={() => setIsDeleteModalOpen(true)}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 bg-white border border-red-300 hover:bg-red-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Product Summary Card (Conditional RM / PM / FG Details, NO Costing / QC) */}
      <div className="bg-white border border-slate-300 p-5 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
          <div className="flex items-start space-x-3.5">
            <div className="w-12 h-12 bg-blue-600 text-white flex items-center justify-center flex-shrink-0">
              <Package className="w-6 h-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold text-slate-900">{product.productName}</h1>
                <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                  {pType}
                </span>
                {product.brand && (
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                    {product.brand}
                  </span>
                )}
                <span className="font-mono text-xs px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200">
                  {product.productCode}
                </span>
                <span className={`px-2 py-0.5 text-[10px] font-bold border ${product.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-slate-100 text-slate-600 border-slate-300'}`}>
                  {product.status}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Category: <strong className="text-slate-700">{product.category}</strong> • Base Unit: <strong className="text-slate-700">{product.baseUnit}</strong>
                {product.hsnCode ? ` • HSN: ${product.hsnCode}` : ''} • GST: {Number(product.gstRate ?? 18)}%
                {product.barcode ? ` • Barcode: ${product.barcode}` : ''}
              </p>
              {product.description && <p className="text-xs text-slate-600 mt-1.5">{product.description}</p>}
            </div>
          </div>
        </div>

        {/* Conditional Type Details */}
        {pType === 'RM' && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-200 text-xs">
            <div><span className="text-slate-400 block text-[10px] uppercase">Purchase Unit</span><strong className="font-mono">{product.purchaseUnit || product.baseUnit}</strong></div>
            <div><span className="text-slate-400 block text-[10px] uppercase">Base Unit</span><strong className="font-mono">{product.baseUnit}</strong></div>
            <div><span className="text-slate-400 block text-[10px] uppercase">Unit Conversion</span><strong className="font-mono">1 {product.purchaseUnit || product.baseUnit} = {Number(product.unitConversion || 1)} {product.baseUnit}</strong></div>
            <div><span className="text-slate-400 block text-[10px] uppercase">Production Use</span><strong>{product.productionUse ? 'Yes' : 'No'}</strong></div>
            <div><span className="text-slate-400 block text-[10px] uppercase">Batch / Expiry Tracking</span><strong>{product.trackBatch ? 'Batch' : 'No Batch'} / {product.trackExpiry ? 'Expiry On' : 'Expiry Off'}</strong></div>
          </div>
        )}

        {pType === 'PM' && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-200 text-xs">
            <div><span className="text-slate-400 block text-[10px] uppercase">Packaging Type</span><strong>{product.packagingType || '-'}</strong></div>
            <div><span className="text-slate-400 block text-[10px] uppercase">Unit</span><strong className="font-mono">{product.baseUnit}</strong></div>
            <div><span className="text-slate-400 block text-[10px] uppercase">Size / Dimensions</span><strong>{product.dimensions || '-'}</strong></div>
            <div><span className="text-slate-400 block text-[10px] uppercase">Production Use / Batch</span><strong>{product.productionUse ? 'Yes' : 'No'} / {product.trackBatch ? 'Tracked' : 'Not Tracked'}</strong></div>
          </div>
        )}

        {pType === 'FG' && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-slate-200 text-xs">
            <div><span className="text-slate-400 block text-[10px] uppercase">Sales Allowed</span><strong>{product.salesAllowed ? 'Yes' : 'No'}</strong></div>
            <div><span className="text-slate-400 block text-[10px] uppercase">Production Allowed</span><strong>{product.productionAllowed ? 'Yes' : 'No'}</strong></div>
            <div><span className="text-slate-400 block text-[10px] uppercase">Shelf Life</span><strong>{product.shelfLifeDays ? `${product.shelfLifeDays} Days` : 'Not set'}</strong></div>
            <div><span className="text-slate-400 block text-[10px] uppercase">Batch / Expiry</span><strong>{product.trackBatch ? 'Batch On' : 'Batch Off'} / {product.trackExpiry ? 'Expiry On' : 'Expiry Off'}</strong></div>
            <div><span className="text-slate-400 block text-[10px] uppercase">Active SKUs</span><strong>{(product.variants || []).filter((v) => v.isActive).length} SKU(s)</strong></div>
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-700 flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* FG: PACK SIZES, UNIQUE SKUS & MANUAL SELLING PRICES */}
      {pType === 'FG' && (
        <div className="bg-white border border-slate-300 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Tag className="w-4 h-4 text-indigo-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Pack Sizes &amp; SKU Selling Prices</h2>
                <p className="text-[11px] text-slate-500">Each pack size has a unique SKU code and independent manual selling price.</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                resetVariantForm();
                setIsVariantFormOpen(true);
              }}
              className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Pack Size / SKU</span>
            </button>
          </div>

          {isVariantFormOpen && (
            <form onSubmit={handleSaveVariant} className="p-4 bg-indigo-50/40 border-b border-indigo-100 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-indigo-950">
                  {editingVariantId ? 'Edit Pack Size / SKU' : 'New Pack Size / SKU'}
                </span>
                <button type="button" onClick={() => setIsVariantFormOpen(false)} className="text-slate-400 hover:text-slate-700">
                  <X className="w-4 h-4" />
                </button>
              </div>
              {varError && <div className="p-2 text-xs text-red-700 bg-red-50 border border-red-200">{varError}</div>}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Pack Size *</label>
                  <input type="text" required value={varPackLabel} onChange={(e) => setVarPackLabel(e.target.value)} placeholder="e.g. 200 GM" className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Unique SKU Code *</label>
                  <input type="text" required value={varSku} onChange={(e) => setVarSku(e.target.value)} placeholder="e.g. TUR-200" className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 font-mono uppercase" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Net Weight *</label>
                  <div className="flex">
                    <input type="number" step="any" min="0.001" required value={varWeightValue} onChange={(e) => setVarWeightValue(e.target.value)} className="w-full px-2 py-1.5 text-xs bg-white border border-slate-300 font-mono font-bold" />
                    <select value={varWeightUnit} onChange={(e) => setVarWeightUnit(e.target.value)} className="px-1.5 py-1.5 text-xs bg-slate-100 border border-l-0 border-slate-300 font-semibold">
                      <option value="GM">GM</option>
                      <option value="KG">KG</option>
                      <option value="ML">ML</option>
                      <option value="LITRE">LTR</option>
                      <option value="PCS">PCS</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Unit</label>
                  <select value={varPackUnit} onChange={(e) => setVarPackUnit(e.target.value)} className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 font-semibold">
                    <option value="PACK">PACK</option>
                    <option value="POUCH">POUCH</option>
                    <option value="JAR">JAR</option>
                    <option value="BOX">BOX</option>
                    <option value="BAG">BAG</option>
                    <option value="PCS">PCS</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Selling Price (₹) *</label>
                  <input type="number" step="any" min="0" required value={varSellingPrice} onChange={(e) => setVarSellingPrice(e.target.value)} placeholder="Manual price" className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 font-mono font-bold" />
                </div>
              </div>
              <div className="flex justify-end space-x-2">
                <button type="button" onClick={() => setIsVariantFormOpen(false)} className="px-3 py-1.5 text-xs bg-white border border-slate-300">Cancel</button>
                <button type="submit" disabled={varSaving} className="inline-flex items-center space-x-1 px-4 py-1.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50">
                  {varSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>{editingVariantId ? 'Update SKU' : 'Save SKU'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-2.5 px-4">Pack Size</th>
                  <th className="py-2.5 px-4">SKU Code</th>
                  <th className="py-2.5 px-4 text-right">Net Weight ({product.baseUnit})</th>
                  <th className="py-2.5 px-4 text-right">Current Selling Price</th>
                  <th className="py-2.5 px-4 text-center">Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(!product.variants || product.variants.length === 0) ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-400">
                      No Pack Sizes / SKUs added yet. Click <strong>Add Pack Size / SKU</strong> above.
                    </td>
                  </tr>
                ) : (
                  product.variants.map((v) => (
                    <tr key={v.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 font-semibold text-slate-900">{v.packLabel} ({v.packUnit})</td>
                      <td className="py-2.5 px-4 font-mono font-bold text-indigo-700">{v.sku || '-'}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-700">{Number(v.packWeight).toFixed(3)} {product.baseUnit}</td>
                      <td className="py-2.5 px-4 text-right font-mono font-bold text-slate-900">₹{Number(v.sellingPrice).toFixed(2)}</td>
                      <td className="py-2.5 px-4 text-center">
                        <span className={`px-2 py-0.5 text-[10px] font-bold border ${v.isActive ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-slate-100 text-slate-600 border-slate-300'}`}>
                          {v.isActive ? 'ACTIVE' : 'INACTIVE'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="flex items-center justify-end space-x-1">
                          <button type="button" onClick={() => startEditVariant(v)} className="p-1 text-slate-500 hover:text-indigo-700 border border-slate-200"><Edit3 className="w-3.5 h-3.5" /></button>
                          <button type="button" onClick={() => handleToggleVariantStatus(v.id)} className="p-1 text-slate-500 hover:text-emerald-700 border border-slate-200"><Power className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FG: CURRENT RECIPE / BOM (NO COSTING, NO VERSION HISTORY) */}
      {pType === 'FG' && (
        <form onSubmit={handleSaveRecipe} className="bg-white border border-slate-300 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center space-x-2">
              <Layers className="w-4 h-4 text-blue-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">Current Recipe / BOM (RM + PM)</h2>
                <p className="text-[11px] text-slate-500">Define Raw Materials (RM) &amp; Packaging Materials (PM) for this product.</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 text-xs">
              <span className="font-semibold text-slate-700">Base Qty:</span>
              <input type="number" step="any" min="0.001" value={baseQuantity} onChange={(e) => setBaseQuantity(e.target.value)} className="w-20 px-2 py-1 text-center font-mono font-bold border border-slate-300 bg-white" />
              <span className="font-bold">{baseUnit}</span>
              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, { materialProductId: '', materialType: 'RM', unit: 'KG', quantity: '', remarks: '' }])}
                className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Row</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-2 px-4 w-24">Type</th>
                  <th className="py-2 px-4">Material (RM / PM)</th>
                  <th className="py-2 px-4 w-28">Quantity</th>
                  <th className="py-2 px-4 w-28">Unit</th>
                  <th className="py-2 px-4">Remarks</th>
                  <th className="py-2 px-4 w-14 text-center"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r, idx) => (
                  <tr key={idx}>
                    <td className="py-2 px-4">
                      <select
                        value={r.materialType}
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
                    <td className="py-2 px-4">
                      <select
                        value={r.materialProductId}
                        onChange={(e) => {
                          const mat = materials.find((m) => m.id === e.target.value);
                          const next = [...rows];
                          next[idx] = {
                            ...next[idx],
                            materialProductId: e.target.value,
                            materialType: mat?.productType === 'PM' ? 'PM' : 'RM',
                            unit: mat?.baseUnit || next[idx].unit
                          };
                          setRows(next);
                        }}
                        className="w-full px-2 py-1 text-xs border border-slate-300 bg-white"
                      >
                        <option value="">-- Select {r.materialType} Material --</option>
                        {materials
                          .filter((m) => m.productType === r.materialType)
                          .map((m) => (
                            <option key={m.id} value={m.id}>{m.productName} ({m.productCode}) [{m.baseUnit}]</option>
                          ))}
                      </select>
                    </td>
                    <td className="py-2 px-4">
                      <input type="number" step="any" min="0.001" value={r.quantity} onChange={(e) => { const next = [...rows]; next[idx].quantity = e.target.value; setRows(next); }} className="w-full px-2 py-1 text-xs font-mono font-bold text-right border border-slate-300" />
                    </td>
                    <td className="py-2 px-4">
                      <select value={r.unit} onChange={(e) => { const next = [...rows]; next[idx].unit = e.target.value; setRows(next); }} className="w-full px-2 py-1 text-xs border border-slate-300 bg-white font-mono">
                        <option value="KG">KG</option><option value="GM">GM</option><option value="LITRE">LITRE</option><option value="ML">ML</option><option value="PCS">PCS</option><option value="BOX">BOX</option><option value="BAG">BAG</option><option value="PACK">PACK</option>
                      </select>
                    </td>
                    <td className="py-2 px-4">
                      <input type="text" value={r.remarks} onChange={(e) => { const next = [...rows]; next[idx].remarks = e.target.value; setRows(next); }} placeholder="Optional note..." className="w-full px-2 py-1 text-xs border border-slate-300" />
                    </td>
                    <td className="py-2 px-4 text-center">
                      <button type="button" onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))} className="p-1 text-slate-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="p-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
            <input type="text" value={recipeRemarks} onChange={(e) => setRecipeRemarks(e.target.value)} placeholder="Recipe instructions..." className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-white border border-slate-300" />
            <button type="submit" disabled={saving} className="inline-flex items-center space-x-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              <span>Save Current Recipe</span>
            </button>
          </div>
        </form>
      )}

      {/* RELATED BATCH STOCK INFORMATION */}
      {product.batches && product.batches.length > 0 && (
        <div className="bg-white border border-slate-300 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 bg-slate-50">
            <h2 className="text-sm font-bold text-slate-900">Available Batch Stock</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-2 px-4">Batch No.</th>
                  <th className="py-2 px-4">Pack Size / SKU</th>
                  <th className="py-2 px-4">Warehouse</th>
                  <th className="py-2 px-4">Mfg Date</th>
                  <th className="py-2 px-4">Expiry Date</th>
                  <th className="py-2 px-4 text-right">Available Qty ({product.baseUnit})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {product.batches.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2 px-4 font-mono font-bold text-slate-900">{b.batchNumber}</td>
                    <td className="py-2 px-4">{b.packLabel ? `${b.packLabel} (${b.sku || ''})` : `Base (${product.baseUnit})`}</td>
                    <td className="py-2 px-4">{b.warehouseName}</td>
                    <td className="py-2 px-4 font-mono">{b.manufacturingDate ? new Date(b.manufacturingDate).toLocaleDateString('en-IN') : '-'}</td>
                    <td className="py-2 px-4 font-mono">{b.expiryDate ? new Date(b.expiryDate).toLocaleDateString('en-IN') : '-'}</td>
                    <td className="py-2 px-4 text-right font-mono font-bold text-emerald-700">{Number(b.availableQuantity).toFixed(3)} {product.baseUnit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <EditProductModal
        isOpen={isEditModalOpen}
        product={product}
        onClose={() => setIsEditModalOpen(false)}
        onProductUpdated={() => fetchProduct()}
      />

      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-300 shadow-2xl max-w-sm w-full p-5 space-y-4">
            <h4 className="text-sm font-bold text-slate-900">Delete Product?</h4>
            <p className="text-xs text-slate-600">
              Delete <strong>{product.productName}</strong> ({product.productCode}) permanently?
            </p>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-200">
              <button type="button" onClick={() => setIsDeleteModalOpen(false)} disabled={deleting} className="px-3 py-1.5 text-xs border border-slate-300">Cancel</button>
              <button type="button" onClick={handleDeleteProduct} disabled={deleting} className="px-3 py-1.5 text-xs bg-red-600 text-white font-semibold">
                {deleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
