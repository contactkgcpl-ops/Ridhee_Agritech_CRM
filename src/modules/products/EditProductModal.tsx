import React, { useState, useEffect } from 'react';
import { X, Edit3, Check, AlertCircle, Loader2, Package } from 'lucide-react';
import { api } from '../../services/api';
import { Product } from './types';
import { CategorySelector, PRODUCT_CATEGORIES } from './CategorySelector';

interface EditProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  product: Product | null;
  onProductUpdated?: (product: Product) => void;
}

const COMMON_UNITS = [
  { value: 'KG', label: 'Kilogram (KG)' },
  { value: 'GM', label: 'Gram (GM)' },
  { value: 'LITRE', label: 'Litre (LTR)' },
  { value: 'ML', label: 'Millilitre (ML)' },
  { value: 'PCS', label: 'Piece (PCS)' },
  { value: 'BOX', label: 'Box (BOX)' },
  { value: 'BAG', label: 'Bag (BAG)' }
];

export const EditProductModal: React.FC<EditProductModalProps> = ({
  isOpen,
  onClose,
  product,
  onProductUpdated
}) => {
  const [productName, setProductName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('General');
  const [baseUnit, setBaseUnit] = useState('KG');
  const [sellingPrice, setSellingPrice] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (product) {
      setProductName(product.productName || '');
      setBrand(product.brand || '');
      setCategory(product.category || 'General');
      setBaseUnit(product.baseUnit || 'KG');
      setSellingPrice(
        product.sellingPrice !== undefined && product.sellingPrice !== null
          ? String(product.sellingPrice)
          : ''
      );
      setStatus(product.status || 'ACTIVE');
      setError(null);
    }
  }, [product]);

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

      const res = await api.put(`/products/${product.id}`, {
        productName: productName.trim(),
        brand: brand.trim() || null,
        category: category.trim() || 'General',
        baseUnit: baseUnit.toUpperCase(),
        sellingPrice: sellingPrice ? Number(sellingPrice) : 0,
        status
      });

      const updated: Product = res.data.data;
      if (onProductUpdated) {
        onProductUpdated(updated);
      }
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to update product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative w-full max-w-lg bg-white rounded-none shadow-2xl border border-slate-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white rounded-none">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-none bg-blue-600/30 border border-blue-400/40 flex items-center justify-center text-blue-300">
              <Edit3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Edit Product</h3>
              <p className="text-[11px] text-slate-300 font-mono">{product.productCode}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="p-1 rounded-none text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mx-5 mt-4 p-3 bg-red-50 border border-red-200 rounded-none flex items-center space-x-2 text-xs text-red-700">
            <AlertCircle className="w-4 h-4 flex-shrink-0 text-red-500" />
            <span>{error}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Product Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g. Garam Masala Premium"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Brand <span className="text-slate-400 font-normal">(Optional)</span>
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Salvin, Royal Spice"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Base Unit <span className="text-red-500">*</span>
              </label>
              <select
                value={baseUnit}
                onChange={(e) => setBaseUnit(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
              >
                {COMMON_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Selling Price (₹ / {baseUnit}) <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all font-mono font-bold text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Category
              </label>
              <CategorySelector
                value={category}
                onChange={setCategory}
                options={PRODUCT_CATEGORIES}
                accentColor="blue"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
              >
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-end space-x-3">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-300 rounded-none hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none flex items-center space-x-2 transition-all disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Changes...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Update Product</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

