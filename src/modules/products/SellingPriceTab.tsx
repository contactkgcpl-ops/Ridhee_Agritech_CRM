import React, { useState, useEffect } from 'react';
import { DollarSign, History, Loader2, Check, Search, Calendar } from 'lucide-react';
import { api } from '../../services/api';
import { SellingPriceSkuRow } from './types';

export const SellingPriceTab: React.FC = () => {
  const [rows, setRows] = useState<SellingPriceSkuRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedRow, setSelectedRow] = useState<SellingPriceSkuRow | null>(null);
  const [newPrice, setNewPrice] = useState('');
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchPrices = async () => {
    try {
      setLoading(true);
      const res = await api.get('/products/selling-prices', {
        params: { search: search.trim() || undefined }
      });
      const data: SellingPriceSkuRow[] = res.data.data || [];
      setRows(data);
      if (selectedRow) {
        const refreshed = data.find((r) => r.variantId === selectedRow.variantId);
        if (refreshed) setSelectedRow(refreshed);
      } else if (data.length > 0) {
        setSelectedRow(data[0]);
      }
    } catch (err) {
      console.error('Failed to load selling prices', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(() => fetchPrices(), 200);
    return () => clearTimeout(t);
  }, [search]);

  const handleUpdatePrice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRow) return;
    const priceVal = Number(newPrice);
    if (newPrice === '' || isNaN(priceVal) || priceVal < 0) {
      setMessage({ type: 'error', text: 'Please enter a valid Selling Price' });
      return;
    }

    try {
      setSaving(true);
      setMessage(null);
      await api.post('/products/selling-prices', {
        variantId: selectedRow.variantId,
        sellingPrice: priceVal,
        effectiveFrom,
        notes: notes.trim() || undefined
      });
      setMessage({
        type: 'success',
        text: `Updated selling price for ${selectedRow.productName} (${selectedRow.packLabel}) to ₹${priceVal.toFixed(2)}. Previous price records are preserved.`
      });
      setNewPrice('');
      setNotes('');
      await fetchPrices();
    } catch (err: any) {
      setMessage({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to update selling price'
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white p-4 border border-slate-300 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center space-x-2.5">
          <div className="w-9 h-9 bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center">
            <DollarSign className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">Selling Price Management (Finished Goods SKUs)</h2>
            <p className="text-xs text-slate-500">
              Update effective SKU prices while preserving full price history. Old Sales Orders and Invoices retain their original prices.
            </p>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
          <input
            type="text"
            placeholder="Search SKU or FG product..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 w-64"
          />
        </div>
      </div>

      {message && (
        <div className={`p-3 text-xs border ${message.type === 'success' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' : 'bg-red-50 border-red-300 text-red-800'}`}>
          {message.text}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: FG SKUs List */}
        <div className="lg:col-span-7 bg-white border border-slate-300 shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100 text-[11px] font-bold uppercase text-slate-600">
                <th className="py-2.5 px-3">Product Name</th>
                <th className="py-2.5 px-3">SKU Code</th>
                <th className="py-2.5 px-3">Pack Size</th>
                <th className="py-2.5 px-3 text-right">Current Selling Price</th>
                <th className="py-2.5 px-3">Effective From</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-emerald-600" />
                    Loading SKU prices...
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-400">
                    No Finished Goods SKUs found. Create Pack Sizes / SKUs first.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const isSelected = selectedRow?.variantId === row.variantId;
                  return (
                    <tr
                      key={row.variantId}
                      onClick={() => {
                        setSelectedRow(row);
                        setNewPrice(String(row.currentSellingPrice));
                      }}
                      className={`cursor-pointer transition-colors ${isSelected ? 'bg-blue-50/70 border-l-2 border-l-blue-600' : 'hover:bg-slate-50'}`}
                    >
                      <td className="py-2.5 px-3 font-semibold text-slate-900">
                        {row.productName}
                        {row.brand && <span className="ml-1.5 text-[10px] px-1.5 py-0.5 bg-amber-50 text-amber-800 border border-amber-200">{row.brand}</span>}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">{row.sku}</td>
                      <td className="py-2.5 px-3 text-slate-700">{row.packLabel}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                        ₹{Number(row.currentSellingPrice).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">
                        {row.effectiveFrom ? new Date(row.effectiveFrom).toLocaleDateString('en-IN') : '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Right: Update Price + Immutable Price History */}
        <div className="lg:col-span-5 space-y-4">
          {selectedRow ? (
            <>
              <form onSubmit={handleUpdatePrice} className="bg-white border border-slate-300 p-4 space-y-3 shadow-xs">
                <div className="border-b border-slate-200 pb-2">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Selected SKU</span>
                  <h3 className="text-sm font-bold text-slate-900">
                    {selectedRow.productName} — {selectedRow.packLabel}
                  </h3>
                  <p className="text-xs font-mono text-indigo-700">
                    SKU: {selectedRow.sku} • Current Price: ₹{Number(selectedRow.currentSellingPrice).toFixed(2)}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">New Selling Price (₹) *</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      required
                      value={newPrice}
                      onChange={(e) => setNewPrice(e.target.value)}
                      placeholder="Enter updated price"
                      className="w-full px-3 py-1.5 text-xs font-mono font-bold bg-white border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">Effective From Date *</label>
                    <div className="relative">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                      <input
                        type="date"
                        required
                        value={effectiveFrom}
                        onChange={(e) => setEffectiveFrom(e.target.value)}
                        className="w-full pl-8 pr-2 py-1.5 text-xs bg-white border border-slate-300"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Revision Note (Optional)</label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. Seasonal revision / Packaging change"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300"
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 flex items-center justify-center space-x-1.5 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                  <span>Save New Selling Price (Append History)</span>
                </button>
              </form>

              <div className="bg-white border border-slate-300 p-4 shadow-xs space-y-3">
                <div className="flex items-center space-x-2 border-b border-slate-200 pb-2">
                  <History className="w-4 h-4 text-slate-600" />
                  <h4 className="text-xs font-bold uppercase text-slate-700">Price Revision History (Read-Only)</h4>
                </div>
                <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
                  {selectedRow.history.length === 0 ? (
                    <p className="text-slate-400 py-4 text-center">No price revisions recorded yet.</p>
                  ) : (
                    selectedRow.history.map((h, idx) => (
                      <div key={h.id} className="py-2 flex items-center justify-between">
                        <div>
                          <div className="font-mono font-bold text-slate-900">
                            ₹{Number(h.sellingPrice).toFixed(2)}
                            {idx === 0 && (
                              <span className="ml-2 text-[10px] px-1.5 py-0.5 bg-emerald-100 text-emerald-800 font-sans">
                                Latest
                              </span>
                            )}
                          </div>
                          {h.notes && <p className="text-[11px] text-slate-500">{h.notes}</p>}
                        </div>
                        <div className="text-right font-mono text-[11px] text-slate-600">
                          {new Date(h.effectiveFrom).toLocaleDateString('en-IN')}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white border border-slate-300 p-8 text-center text-xs text-slate-400">
              Select a Finished Goods SKU on the left to view price history or update its selling price.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
