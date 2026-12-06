import React, { useState, useEffect } from 'react';
import { X, Edit3, Check, AlertCircle, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { RawMaterialItem } from './types';

interface EditRawMaterialModalProps {
  isOpen: boolean;
  onClose: () => void;
  item: RawMaterialItem | null;
  onItemUpdated?: (item: RawMaterialItem) => void;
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

export const EditRawMaterialModal: React.FC<EditRawMaterialModalProps> = ({
  isOpen,
  onClose,
  item,
  onItemUpdated
}) => {
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('KG');
  const [standardCost, setStandardCost] = useState('');
  const [categoryName, setCategoryName] = useState('Raw Materials');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (item) {
      setName(item.name || '');
      setUnit(item.unit || 'KG');
      setStandardCost(item.standardCost !== undefined && item.standardCost !== null ? String(item.standardCost) : '');
      setCategoryName(item.category?.name || 'Raw Materials');
      setError(null);
    }
  }, [item]);

  if (!isOpen || !item) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Raw Material Name is required');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const res = await api.put(`/products/raw-materials/${item.id}`, {
        name: name.trim(),
        unit: unit.toUpperCase(),
        standardCost: standardCost ? Number(standardCost) : 0,
        categoryName: categoryName.trim() || 'Raw Materials'
      });

      const updated: RawMaterialItem = res.data.data;
      if (onItemUpdated) {
        onItemUpdated(updated);
      }
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to update raw material');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative w-full max-w-md bg-white rounded-none shadow-2xl border border-slate-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-slate-900 text-white rounded-none">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-none bg-emerald-600/30 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
              <Edit3 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-semibold">Edit Raw Material</h3>
              <p className="text-[11px] text-slate-300 font-mono">{item.itemCode}</p>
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

        {error && (
          <div className="mx-5 mt-4 p-2.5 bg-red-50 border border-red-200 rounded-none flex items-center space-x-2 text-xs text-red-700">
            <AlertCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Raw Material Code
            </label>
            <input
              type="text"
              readOnly
              disabled
              value={item.itemCode}
              className="w-full px-3 py-2 text-xs bg-slate-100 border border-slate-200 rounded-none text-slate-500 font-mono cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Raw Material / Item Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Red Chilli Powder"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600 transition-all"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Measurement Unit
              </label>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600 transition-all"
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
                Standard Cost (₹ / unit)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                value={standardCost}
                onChange={(e) => setStandardCost(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600 transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Category
            </label>
            <input
              type="text"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              placeholder="e.g. Spices, Raw Materials, Packaging"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600 transition-all"
            />
          </div>

          {item._count && item._count.recipeItems > 0 && (
            <div className="p-2.5 bg-blue-50 border border-blue-200 rounded-none text-[11px] text-blue-700">
              Note: This raw material is currently used in <strong>{item._count.recipeItems}</strong> product recipe(s). Changing the unit will affect those formulations.
            </div>
          )}

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end space-x-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-300 rounded-none hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-none transition-colors shadow-xs disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Update Raw Material</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

