import React, { useState } from 'react';
import { X, Sparkles, Check, AlertCircle, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { RawMaterialItem } from './types';

interface AddRawMaterialModalProps {
  isOpen: boolean;
  onClose: () => void;
  onItemCreated?: (item: RawMaterialItem) => void;
}

export const AddRawMaterialModal: React.FC<AddRawMaterialModalProps> = ({
  isOpen,
  onClose,
  onItemCreated
}) => {
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Raw Material Name is required');
      return;
    }

    try {
      setLoading(true);
      setError(null);

      const res = await api.post('/products/raw-materials', {
        name: name.trim(),
        unit: 'KG',
        standardCost: 0,
        categoryName: 'Raw Materials'
      });

      const createdItem: RawMaterialItem = res.data.data;

      // Reset
      setName('');

      if (onItemCreated) {
        onItemCreated(createdItem);
      }
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to create raw material');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="relative w-full max-w-sm bg-white rounded-none shadow-2xl border border-slate-300 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white rounded-none">
          <div className="flex items-center space-x-2">
            <div className="w-7 h-7 rounded-none bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <div>
              <h3 className="text-xs font-semibold">Quick Add Raw Material</h3>
              <p className="text-[10px] text-slate-300">Enter name to add ingredient instantly</p>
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
          <div className="mx-4 mt-3 p-2 bg-red-50 border border-red-200 rounded-none flex items-center space-x-2 text-xs text-red-700">
            <AlertCircle className="w-3.5 h-3.5 text-red-500 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Raw Material Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Red Chilli Powder, Salt, Cumin Seeds"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-600 transition-all font-medium"
            />
            <p className="text-[10px] text-slate-400 mt-1">
              Default unit: KG (Can be adjusted in recipe or edited in Raw Materials tab)
            </p>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-end space-x-2">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-800 border border-slate-300 rounded-none hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-3.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-none shadow-xs flex items-center space-x-1.5 transition-all disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Adding...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>+ Add Raw Material</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
