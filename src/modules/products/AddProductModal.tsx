import React, { useState, useEffect } from 'react';
import { X, Package, Check, AlertCircle, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { BrandMasterItem, Product, ProductCategoryItem, ProductType, UnitMasterItem } from './types';

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onProductCreated?: (product: Product) => void;
  onRawMaterialCreated?: (item: any) => void;
  initialCategory?: string;
  defaultMode?: string;
}

const DEFAULT_UNITS = ['KG', 'GM', 'LITRE', 'ML', 'PCS', 'BOX', 'BAG', 'PACK'];
const PACKAGING_TYPES = ['POUCH', 'LABEL', 'CARTON', 'WRAPPER', 'BOX', 'JAR', 'BAG', 'OTHER'];

export const AddProductModal: React.FC<AddProductModalProps> = ({
  isOpen,
  onClose,
  onProductCreated,
  initialCategory = '',
  defaultMode
}) => {
  const [productType, setProductType] = useState<ProductType>(
    defaultMode === 'RAW_MATERIAL' ? 'RM' : 'FG'
  );
  const [productName, setProductName] = useState('');
  const [productCode, setProductCode] = useState('');
  const [category, setCategory] = useState(initialCategory || 'General');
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

  // Masters lookup
  const [categories, setCategories] = useState<ProductCategoryItem[]>([]);
  const [units, setUnits] = useState<UnitMasterItem[]>([]);
  const [brands, setBrands] = useState<BrandMasterItem[]>([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      setProductType(defaultMode === 'RAW_MATERIAL' ? 'RM' : 'FG');
      loadMasters();
    }
  }, [isOpen, defaultMode]);

  const loadMasters = async () => {
    try {
      const [cRes, uRes, bRes] = await Promise.all([
        api.get('/products/categories'),
        api.get('/products/units'),
        api.get('/products/brands')
      ]);
      setCategories((cRes.data.data || []).filter((c: any) => c.isActive));
      setUnits((uRes.data.data || []).filter((u: any) => u.isActive));
      setBrands((bRes.data.data || []).filter((b: any) => b.isActive));
    } catch {
      // fallback defaults remain available
    }
  };

  if (!isOpen) return null;

  const resetForm = () => {
    setProductName('');
    setProductCode('');
    setCategory(initialCategory || 'General');
    setBrand('');
    setBaseUnit('KG');
    setHsnCode('');
    setGstRate('18');
    setBarcode('');
    setImageUrl('');
    setDescription('');
    setStatus('ACTIVE');
    setPurchaseUnit('BAG');
    setUnitConversion('1');
    setProductionUse(true);
    setPackagingType('POUCH');
    setDimensions('');
    setSalesAllowed(true);
    setProductionAllowed(true);
    setShelfLifeDays('');
    setTrackBatch(true);
    setTrackExpiry(false);
    setError(null);
  };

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
        productCode: productCode.trim() || undefined,
        category: category.trim() || (productType === 'RM' ? 'Raw Materials' : productType === 'PM' ? 'Packaging Materials' : 'General'),
        brand: brand.trim() || undefined,
        baseUnit: baseUnit.toUpperCase(),
        hsnCode: hsnCode.trim() || undefined,
        gstRate: gstRate !== '' ? Number(gstRate) : 18,
        barcode: barcode.trim() || undefined,
        imageUrl: imageUrl.trim() || undefined,
        description: description.trim() || undefined,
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
        payload.dimensions = dimensions.trim() || undefined;
        payload.productionUse = productionUse;
      } else {
        payload.salesAllowed = salesAllowed;
        payload.productionAllowed = productionAllowed;
        payload.shelfLifeDays = shelfLifeDays ? Number(shelfLifeDays) : undefined;
        payload.trackExpiry = trackExpiry;
      }

      const res = await api.post('/products', payload);
      const created: Product = res.data.data;
      if (onProductCreated) onProductCreated(created);
      resetForm();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to create product');
    } finally {
      setLoading(false);
    }
  };

  const unitOptions = units.length > 0 ? units.map((u) => u.code) : DEFAULT_UNITS;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative w-full max-w-2xl bg-white rounded-none shadow-2xl border border-slate-300 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-300">
              <Package className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight">Add Product</h3>
              <p className="text-[11px] text-slate-300">Common Product Master (RM / PM / FG)</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1"
          >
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

          {/* Product Type Selector (RM / PM / FG ONLY) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Product Type <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { code: 'RM' as const, label: 'RM — Raw Material', hint: 'Maida, Sugar, Turmeric, Oil' },
                { code: 'PM' as const, label: 'PM — Packaging Material', hint: 'Pouch, Label, Carton, Box' },
                { code: 'FG' as const, label: 'FG — Finished Goods', hint: 'Biscuits, Spices, Masala' }
              ].map((t) => (
                <button
                  key={t.code}
                  type="button"
                  onClick={() => {
                    setProductType(t.code);
                    if (t.code === 'PM') setBaseUnit('PCS');
                    else if (baseUnit === 'PCS') setBaseUnit('KG');
                  }}
                  className={`p-2.5 text-left border transition-all ${
                    productType === t.code
                      ? 'bg-blue-50 border-blue-600 text-blue-900 ring-1 ring-blue-600'
                      : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold">{t.label}</div>
                  <div className="text-[10px] text-slate-500 mt-0.5">{t.hint}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Common Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder={productType === 'RM' ? 'e.g. Raw Turmeric Whole' : productType === 'PM' ? 'e.g. 200g Laminated Pouch' : 'e.g. Turmeric Powder'}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Code <span className="text-slate-400 font-normal">(Auto if blank)</span>
              </label>
              <input
                type="text"
                value={productCode}
                onChange={(e) => setProductCode(e.target.value)}
                placeholder="Auto"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-mono uppercase"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <input
                list="product-categories-list"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Select or type category"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              />
              <datalist id="product-categories-list">
                {categories.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
              <input
                list="product-brands-list"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Optional brand"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              />
              <datalist id="product-brands-list">
                {brands.map((b) => (
                  <option key={b.id} value={b.name} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Base Unit <span className="text-red-500">*</span>
              </label>
              <select
                value={baseUnit}
                onChange={(e) => setBaseUnit(e.target.value)}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-semibold"
              >
                {unitOptions.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">HSN Code</label>
              <input
                type="text"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
                placeholder="e.g. 0910"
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">Barcode (Optional)</label>
              <input
                type="text"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="EAN / Barcode"
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-mono"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Product Image URL (Optional)</label>
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Short product description..."
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              />
            </div>
          </div>

          {/* Conditional Fields by Product Type */}
          {productType === 'RM' && (
            <div className="p-3.5 bg-amber-50/50 border border-amber-200 space-y-3">
              <h4 className="text-xs font-bold text-amber-900 uppercase">Raw Material (RM) Settings</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase Unit</label>
                  <select
                    value={purchaseUnit}
                    onChange={(e) => setPurchaseUnit(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
                  >
                    {unitOptions.map((u) => (
                      <option key={u} value={u}>{u}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Unit Conversion (1 {purchaseUnit} = ? {baseUnit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0.0001"
                    value={unitConversion}
                    onChange={(e) => setUnitConversion(e.target.value)}
                    placeholder="e.g. 50"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-mono"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-5 pt-1 text-xs">
                <label className="inline-flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={productionUse} onChange={(e) => setProductionUse(e.target.checked)} />
                  <span>Production Use</span>
                </label>
                <label className="inline-flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={trackBatch} onChange={(e) => setTrackBatch(e.target.checked)} />
                  <span>Batch Tracking</span>
                </label>
                <label className="inline-flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={trackExpiry} onChange={(e) => setTrackExpiry(e.target.checked)} />
                  <span>Expiry Tracking</span>
                </label>
              </div>
            </div>
          )}

          {productType === 'PM' && (
            <div className="p-3.5 bg-purple-50/50 border border-purple-200 space-y-3">
              <h4 className="text-xs font-bold text-purple-900 uppercase">Packaging Material (PM) Settings</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Packaging Material Type</label>
                  <select
                    value={packagingType}
                    onChange={(e) => setPackagingType(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
                  >
                    {PACKAGING_TYPES.map((pt) => (
                      <option key={pt} value={pt}>{pt}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Size / Dimensions</label>
                  <input
                    type="text"
                    value={dimensions}
                    onChange={(e) => setDimensions(e.target.value)}
                    placeholder="e.g. 15 x 22 cm"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-5 pt-1 text-xs">
                <label className="inline-flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={productionUse} onChange={(e) => setProductionUse(e.target.checked)} />
                  <span>Production Use</span>
                </label>
                <label className="inline-flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={trackBatch} onChange={(e) => setTrackBatch(e.target.checked)} />
                  <span>Batch Tracking (if required)</span>
                </label>
              </div>
            </div>
          )}

          {productType === 'FG' && (
            <div className="p-3.5 bg-blue-50/50 border border-blue-200 space-y-3">
              <h4 className="text-xs font-bold text-blue-900 uppercase">Finished Goods (FG) Settings</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Shelf Life (Days)</label>
                  <input
                    type="number"
                    min="1"
                    value={shelfLifeDays}
                    onChange={(e) => setShelfLifeDays(e.target.value)}
                    placeholder="e.g. 180"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-mono"
                  />
                </div>
                <div className="flex items-end text-[11px] text-slate-500 pb-1">
                  Configure Pack Sizes / SKUs &amp; Selling Prices in Pack Size / SKU Management or Product Detail.
                </div>
              </div>
              <div className="flex flex-wrap gap-5 pt-1 text-xs">
                <label className="inline-flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={salesAllowed} onChange={(e) => setSalesAllowed(e.target.checked)} />
                  <span>Sales Allowed</span>
                </label>
                <label className="inline-flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={productionAllowed} onChange={(e) => setProductionAllowed(e.target.checked)} />
                  <span>Production Allowed</span>
                </label>
                <label className="inline-flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={trackBatch} onChange={(e) => setTrackBatch(e.target.checked)} />
                  <span>Batch Tracking</span>
                </label>
                <label className="inline-flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" checked={trackExpiry} onChange={(e) => setTrackExpiry(e.target.checked)} />
                  <span>Expiry Tracking</span>
                </label>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 border border-slate-300 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 flex items-center space-x-1.5 disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>Save Product</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
