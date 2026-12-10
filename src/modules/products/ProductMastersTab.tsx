import React, { useState, useEffect } from 'react';
import { Plus, Edit3, Power, Loader2, Check, X, Search } from 'lucide-react';
import { api } from '../../services/api';

interface ProductMastersTabProps {
  mode: 'categories' | 'units' | 'brands';
}

export const ProductMastersTab: React.FC<ProductMastersTabProps> = ({ mode }) => {
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [extra, setExtra] = useState(''); // symbol for unit, description for category/brand
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const meta =
    mode === 'categories'
      ? { title: 'Category Master', singular: 'Category', endpoint: '/products/categories', extraLabel: 'Description' }
      : mode === 'units'
      ? { title: 'Unit Master', singular: 'Unit', endpoint: '/products/units', extraLabel: 'Symbol' }
      : { title: 'Brand Master', singular: 'Brand', endpoint: '/products/brands', extraLabel: 'Description' };

  const fetchItems = async () => {
    try {
      setLoading(true);
      const res = await api.get(meta.endpoint);
      setItems(res.data.data || []);
    } catch (err) {
      console.error('Failed to load master items', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setIsFormOpen(false);
    setEditingId(null);
    setSearch('');
    fetchItems();
  }, [mode]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCode('');
    setExtra('');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(`${meta.singular} Name is required`);
      return;
    }
    if (mode === 'units' && !code.trim()) {
      setError('Unit Code is required (e.g. KG, GM, PCS)');
      return;
    }

    try {
      setSaving(true);
      setError(null);
      const payload =
        mode === 'units'
          ? { name: name.trim(), code: code.trim().toUpperCase(), symbol: extra.trim() || undefined }
          : { name: name.trim(), code: code.trim().toUpperCase() || undefined, description: extra.trim() || undefined };

      if (editingId) {
        await api.put(`${meta.endpoint}/${editingId}`, payload);
      } else {
        await api.post(meta.endpoint, payload);
      }
      resetForm();
      setIsFormOpen(false);
      await fetchItems();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || `Failed to save ${meta.singular.toLowerCase()}`);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (id: string) => {
    try {
      await api.patch(`${meta.endpoint}/${id}/status`);
      await fetchItems();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to update status');
    }
  };

  const filtered = items.filter((it) => {
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    return (
      it.name?.toLowerCase().includes(s) ||
      it.code?.toLowerCase().includes(s) ||
      it.description?.toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 border border-slate-300 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">{meta.title}</h2>
          <p className="text-xs text-slate-500">Manage standardized {meta.singular.toLowerCase()} records used across RM, PM, and FG products</p>
        </div>

        <div className="flex items-center space-x-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder={`Search ${meta.singular.toLowerCase()}...`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setIsFormOpen(true);
            }}
            className="inline-flex items-center space-x-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add {meta.singular}</span>
          </button>
        </div>
      </div>

      {isFormOpen && (
        <form onSubmit={handleSubmit} className="bg-blue-50/50 border border-blue-200 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 uppercase">
              {editingId ? `Edit ${meta.singular}` : `New ${meta.singular}`}
            </span>
            <button type="button" onClick={() => setIsFormOpen(false)} className="text-slate-400 hover:text-slate-700">
              <X className="w-4 h-4" />
            </button>
          </div>
          {error && <div className="p-2 text-xs text-red-700 bg-red-50 border border-red-200">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">{meta.singular} Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={mode === 'units' ? 'e.g. Kilogram' : mode === 'brands' ? 'e.g. Salvin Gold' : 'e.g. Spices'}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Code {mode === 'units' ? '*' : '(Optional)'}
              </label>
              <input
                type="text"
                required={mode === 'units'}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={mode === 'units' ? 'e.g. KG' : 'Auto'}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 font-mono uppercase"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">{meta.extraLabel}</label>
              <input
                type="text"
                value={extra}
                onChange={(e) => setExtra(e.target.value)}
                placeholder={mode === 'units' ? 'e.g. kg' : 'Optional notes'}
                className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
              />
            </div>
          </div>
          <div className="flex justify-end space-x-2">
            <button type="button" onClick={() => setIsFormOpen(false)} className="px-3 py-1.5 text-xs bg-white border border-slate-300 text-slate-600">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="inline-flex items-center space-x-1 px-4 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50">
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>{editingId ? 'Update' : 'Save'}</span>
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-300 shadow-xs overflow-hidden">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-300 bg-slate-100 text-[11px] font-bold uppercase text-slate-600">
              <th className="py-2.5 px-4 w-32">Code</th>
              <th className="py-2.5 px-4">Name</th>
              <th className="py-2.5 px-4">{meta.extraLabel}</th>
              <th className="py-2.5 px-4 w-28 text-center">Status</th>
              <th className="py-2.5 px-4 w-32 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {loading ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-blue-600" />
                  Loading...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-10 text-center text-slate-400">No records found.</td>
              </tr>
            ) : (
              filtered.map((it) => (
                <tr key={it.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-mono font-bold text-slate-700">{it.code || '-'}</td>
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{it.name}</td>
                  <td className="py-2.5 px-4 text-slate-600">{mode === 'units' ? it.symbol || '-' : it.description || '-'}</td>
                  <td className="py-2.5 px-4 text-center">
                    <span className={`px-2 py-0.5 text-[10px] font-bold border ${it.isActive ? 'bg-emerald-100 text-emerald-800 border-emerald-300' : 'bg-slate-100 text-slate-600 border-slate-300'}`}>
                      {it.isActive ? 'ACTIVE' : 'INACTIVE'}
                    </span>
                  </td>
                  <td className="py-2.5 px-4 text-right">
                    <div className="flex items-center justify-end space-x-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(it.id);
                          setName(it.name || '');
                          setCode(it.code || '');
                          setExtra(mode === 'units' ? it.symbol || '' : it.description || '');
                          setError(null);
                          setIsFormOpen(true);
                        }}
                        className="p-1 text-slate-600 hover:text-blue-700 border border-slate-300"
                        title="Edit"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(it.id)}
                        className={`p-1 border border-slate-300 ${it.isActive ? 'text-emerald-700 hover:bg-emerald-50' : 'text-slate-400 hover:bg-slate-100'}`}
                        title={it.isActive ? 'Deactivate' : 'Activate'}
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
