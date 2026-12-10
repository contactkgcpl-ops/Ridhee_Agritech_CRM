import React, { useState, useEffect } from 'react';
import { X, Edit3, Check, AlertCircle, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { BrandMasterItem, Product, ProductCategoryItem, ProductType, UnitMasterItem } from './types';

interface EditProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onProductUpdated?: (product: Product) => void;
}

const DEFAULT_UNITS = ['KG', 'GM', 'LITRE', 'ML', 'PCS', 'BOX', 'BAG', 'PACK'];
const PACKAGING_TYPES = ['POUCH', 'LABEL', 'CARTON', 'WRAPPER', 'BOX', 'JAR', 'BAG', 'OTHER'];

export const EditProductModal: React.FC<EditProductModalProps> = ({
  isOpen,
  onClose,
  product,
  onProductUpdated
}) => {
  const [productType, setProductType] = useState<ProductType>('FG');
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('General');
  const [brand, setBrand] = useState('');
  const [baseUnit, setBaseUnit] = useState('KG');
  const [hsnCode, setHsnCode] = useState('');
  const [gstRate, setGstRate] = useState('18');
  const [barcode, setBarcode] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  // RM fields
  const [purchaseUnit, setPurchaseUnit] = useState('BAG');
  const [unitConversion, setUnitConversion] = useState('1');
  const [productionUse, setProductionUse] = useState(true);
  const [trackBatch, setTrackBatch] = useState(true);
  const [trackExpiry, setTrackExpiry] = useState(false);

  // PM fields
  const [packagingType, setPackagingType] = useState('POUCH');
  const [dimensions, setDimensions] = useState('');

  // FG fields
  const [salesAllowed, setSalesAllowed] = useState(true);
  const [productionAllowed, setProductionAllowed] = useState(true);
  const [shelfLifeDays, setShelfLifeDays] = useState('');

  const [categories, setCategories] = useState<ProductCategoryItem[]>([]);
  const [units, setUnits] = useState<UnitMasterItem[]>([]);
  const [brands, setBrands] = useState<BrandMasterItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && product) {
      setProductType((product.productType as ProductType) || 'FG');
      setProductName(product.productName || '');
      setCategory(product.category || 'General');
      setBrand(product.brand || '');
      setBaseUnit(product.baseUnit || 'KG');
      setHsnCode(product.hsnCode || '');
      setGstRate(product.gstRate !== undefined ? String(product.gstRate) : '18');
      setBarcode(product.barcode || '');
      setImageUrl(product.imageUrl || '');
      setDescription(product.description || '');
      setStatus(product.status || 'ACTIVE');
      setPurchaseUnit(product.purchaseUnit || product.baseUnit || 'KG');
      setUnitConversion(product.unitConversion ? String(product.unitConversion) : '1');
      setProductionUse(product.productionUse ?? true);
      setPackagingType(product.packagingType || 'POUCH');
      setDimensions(product.dimensions || '');
      setSalesAllowed(product.salesAllowed ?? true);
      setProductionAllowed(product.productionAllowed ?? true);
      setShelfLifeDays(product.shelfLifeDays ? String(product.shelfLifeDays) : '');
      setTrackBatch(product.trackBatch ?? true);
      setTrackExpiry(product.trackExpiry ?? false);
      setError(null);

      Promise.all([
        api.get('/products/categories'),
        api.get('/products/units'),
        api.get('/products/brands')
      ]).then(([cRes, uRes, bRes]) => {
        setCategories((cRes.data.data || []).filter((c: any) => c.isActive));
        setUnits((uRes.data.data || []).filter((u: any) => u.isActive));
        setBrands((bRes.data.data || []).filter((b: any) => b.isActive));
      }).catch(() => {});
    }
  }, [isOpen, product]);

  if (!isOpen || !product) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName.trim()) {
      setError('Product Name is required');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const payload: any = {
        productType,
        productName: productName.trim(),
        category: category.trim() || 'General',
        brand: brand.trim() || null,
        baseUnit: baseUnit.toUpperCase(),
        hsnCode: hsnCode.trim() || null,
        gstRate: gstRate !== '' ? Number(gstRate) : 18,
        barcode: barcode.trim() || null,
        imageUrl: imageUrl.trim() || null,
        description: description.trim() || null,
        status,
        trackBatch
      };

      if (productType === 'RM') {
        payload.purchaseUnit = purchaseUnit.trim().toUpperCase() || baseUnit.toUpperCase();
        payload.unitConversion = Number(unitConversion) || 1;
        payload.productionUse = productionUse;
        payload.trackExpiry = trackExpiry;
      } else if (productType === 'PM') {
        payload.packagingType = packagingType;
        payload.dimensions = dimensions.trim() || null;
        payload.productionUse = productionUse;
      } else {
        payload.salesAllowed = salesAllowed;
        payload.productionAllowed = productionAllowed;
        payload.shelfLifeDays = shelfLifeDays ? Number(shelfLifeDays) : null;
        payload.trackExpiry = trackExpiry;
      }

      const res = await api.put(`/products/${product.id}`, payload);
      if (onProductUpdated) onProductUpdated(res.data.data);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to update product');
    } finally {
      setLoading(false);
    }
  };

  const unitOptions = units.length > 0 ? units.map((u) => u.code) : DEFAULT_UNITS;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative w-full max-w-2xl bg-white rounded-none shadow-2xl border border-slate-300 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-300">
              <Edit3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight">Edit Product ({productType})</h3>
              <p className="text-[11px] text-slate-300 font-mono">{product.productCode}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-slate-300 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 flex items-center space-x-2 text-xs text-red-700">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name *</label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Product Type</label>
              <select
                value={productType}
                onChange={(e) => setProductType(e.target.value as ProductType)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-bold"
              >
                <option value="RM">RM — Raw Material</option>
                <option value="PM">PM — Packaging Material</option>
                <option value="FG">FG — Finished Goods</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <input
                list="edit-product-categories"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              />
              <datalist id="edit-product-categories">
                {categories.map((c) => <option key={c.id} value={c.name} />)}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
              <input
                list="edit-product-brands"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              />
              <datalist id="edit-product-brands">
                {brands.map((b) => <option key={b.id} value={b.name} />)}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Base Unit *</label>
              <select
                value={baseUnit}
                onChange={(e) => setBaseUnit(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-semibold"
              >
                {unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">HSN Code</label>
              <input
                type="text"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">GST Rate (%)</label>
              <input
                type="number"
                step="any"
                min="0"
                value={gstRate}
                onChange={(e) => setGstRate(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Barcode</label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Image URL</label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              />
            </div>
          </div>

          {productType === 'RM' && (
            <div className="p-3.5 bg-amber-50/50 border border-amber-200 space-y-3">
              <h4 className="text-xs font-bold text-amber-900 uppercase">Raw Material (RM) Settings</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase Unit</label>
                  <select value={purchaseUnit} onChange={(e) => setPurchaseUnit(e.target.value)} className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300">
                    {unitOptions.map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Unit Conversion (1 {purchaseUnit} = ? {baseUnit})</label>
                  <input type="number" step="any" min="0.0001" value={unitConversion} onChange={(e) => setUnitConversion(e.target.value)} className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-mono" />
                </div>
              </div>
              <div className="flex flex-wrap gap-5 text-xs">
                <label className="inline-flex items-center space-x-2"><input type="checkbox" checked={productionUse} onChange={(e) => setProductionUse(e.target.checked)} /><span>Production Use</span></label>
                <label className="inline-flex items-center space-x-2"><input type="checkbox" checked={trackBatch} onChange={(e) => setTrackBatch(e.target.checked)} /><span>Batch Tracking</span></label>
                <label className="inline-flex items-center space-x-2"><input type="checkbox" checked={trackExpiry} onChange={(e) => setTrackExpiry(e.target.checked)} /><span>Expiry Tracking</span></label>
              </div>
            </div>
          )}

          {productType === 'PM' && (
            <div className="p-3.5 bg-purple-50/50 border border-purple-200 space-y-3">
              <h4 className="text-xs font-bold text-purple-900 uppercase">Packaging Material (PM) Settings</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Packaging Type</label>
                  <select value={packagingType} onChange={(e) => setPackagingType(e.target.value)} className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300">
                    {PACKAGING_TYPES.map((pt) => <option key={pt} value={pt}>{pt}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Size / Dimensions</label>
                  <input type="text" value={dimensions} onChange={(e) => setDimensions(e.target.value)} className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300" />
                </div>
              </div>
              <div className="flex flex-wrap gap-5 text-xs">
                <label className="inline-flex items-center space-x-2"><input type="checkbox" checked={productionUse} onChange={(e) => setProductionUse(e.target.checked)} /><span>Production Use</span></label>
                <label className="inline-flex items-center space-x-2"><input type="checkbox" checked={trackBatch} onChange={(e) => setTrackBatch(e.target.checked)} /><span>Batch Tracking</span></label>
              </div>
            </div>
          )}

          {productType === 'FG' && (
            <div className="p-3.5 bg-blue-50/50 border border-blue-200 space-y-3">
              <h4 className="text-xs font-bold text-blue-900 uppercase">Finished Goods (FG) Settings</h4>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Shelf Life (Days)</label>
                <input type="number" min="1" value={shelfLifeDays} onChange={(e) => setShelfLifeDays(e.target.value)} className="w-full max-w-xs px-3 py-1.5 text-xs bg-white border border-slate-300 font-mono" />
              </div>
              <div className="flex flex-wrap gap-5 text-xs">
                <label className="inline-flex items-center space-x-2"><input type="checkbox" checked={salesAllowed} onChange={(e) => setSalesAllowed(e.target.checked)} /><span>Sales Allowed</span></label>
                <label className="inline-flex items-center space-x-2"><input type="checkbox" checked={productionAllowed} onChange={(e) => setProductionAllowed(e.target.checked)} /><span>Production Allowed</span></label>
                <label className="inline-flex items-center space-x-2"><input type="checkbox" checked={trackBatch} onChange={(e) => setTrackBatch(e.target.checked)} /><span>Batch Tracking</span></label>
                <label className="inline-flex items-center space-x-2"><input type="checkbox" checked={trackExpiry} onChange={(e) => setTrackExpiry(e.target.checked)} /><span>Expiry Tracking</span></label>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-2">
            <button type="button" onClick={onClose} disabled={loading} className="px-4 py-2 text-xs font-semibold text-slate-600 border border-slate-300 hover:bg-slate-50">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 flex items-center space-x-1.5 disabled:opacity-50">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
