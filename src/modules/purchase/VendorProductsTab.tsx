import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Tag,
  Search,
  Plus,
  Edit2,
  Trash2,
  Clock,
  History,
  Building2,
  CheckCircle2,
  AlertTriangle,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';

export const VendorProductsTab: React.FC = () => {
  const [search, setSearch] = useState('');
  const [selectedVendorId, setSelectedVendorId] = useState('');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editPriceModal, setEditPriceModal] = useState<any>(null);
  const [historyModal, setHistoryModal] = useState<any>(null);

  // Add Product Form State
  const [formData, setFormData] = useState({
    supplierId: '',
    itemId: '',
    productId: '',
    productName: '',
    productCode: '',
    vendorProductCode: '',
    purchaseUnit: 'KG',
    purchasePrice: 0,
    currency: 'INR',
    gstRate: 18,
    minOrderQty: 10,
    maxOrderQty: '',
    reorderSuggestion: '',
    leadTimeDays: 7,
    paymentTerms: 'NET_30',
    remarks: ''
  });

  const [newPrice, setNewPrice] = useState<number>(0);
  const [priceRemarks, setPriceRemarks] = useState('');

  const queryClient = useQueryClient();

  // Queries
  const { data: vendorProducts = [], isLoading } = useQuery({
    queryKey: ['vendorProducts', search, selectedVendorId],
    queryFn: async () => {
      let query = `?search=${encodeURIComponent(search)}`;
      if (selectedVendorId) query += `&supplierId=${selectedVendorId}`;
      const res = await api.get(`/purchase/vendor-products${query}`);
      return res.data.data;
    }
  });

  const { data: vendors = [] } = useQuery({
    queryKey: ['vendorsListSimple'],
    queryFn: async () => (await api.get('/purchase/vendors')).data.data
  });

  const { data: items = [] } = useQuery({
    queryKey: ['itemsListSimple'],
    queryFn: async () => (await api.get('/inventory/items')).data.data
  });

  // Mutations
  const addProductMutation = useMutation({
    mutationFn: async (data: any) => {
      return (await api.post('/purchase/vendor-products', data)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendorProducts'] });
      setAddModalOpen(false);
      alert('Product assigned to vendor successfully!');
    }
  });

  const updatePriceMutation = useMutation({
    mutationFn: async ({ id, price, remarks }: any) => {
      return (await api.put(`/purchase/vendor-products/${id}/price`, { price, remarks })).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendorProducts'] });
      setEditPriceModal(null);
      alert('Price updated & historical price entry preserved!');
    }
  });

  const deactivateMutation = useMutation({
    mutationFn: async (id: string) => {
      return (await api.patch(`/purchase/vendor-products/${id}/deactivate`, {})).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendorProducts'] });
      alert('Vendor product mapping deactivated. Historical POs preserved.');
    }
  });

  const handleItemSelect = (itemId: string) => {
    const selected = items.find((i: any) => i.id === itemId);
    if (selected) {
      setFormData({
        ...formData,
        itemId: selected.id,
        productName: selected.name,
        productCode: selected.itemCode,
        purchaseUnit: selected.unit || 'KG',
        purchasePrice: Number(selected.purchasePrice || selected.standardCost || 0)
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-3.5 border border-slate-200 shadow-xs">
        <div className="flex items-center space-x-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search by product name, SKU, vendor code..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-8 pr-3 py-1.5 border border-slate-300 rounded-none focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <select
            value={selectedVendorId}
            onChange={(e) => setSelectedVendorId(e.target.value)}
            className="text-xs p-1.5 border border-slate-300 rounded-none bg-white font-medium"
          >
            <option value="">All Vendors</option>
            {vendors.map((v: any) => (
              <option key={v.id} value={v.id}>{v.name} ({v.supplierCode})</option>
            ))}
          </select>

          <button
            onClick={() => setAddModalOpen(true)}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-none transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Map Product to Vendor</span>
          </button>
        </div>
      </div>

      {/* MATRIX TABLE */}
      <div className="bg-white border border-slate-200 overflow-x-auto shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
              <th className="py-2.5 px-3">Product Name & SKU</th>
              <th className="py-2.5 px-3">Vendor</th>
              <th className="py-2.5 px-3">Vendor SKU</th>
              <th className="py-2.5 px-3">Unit</th>
              <th className="py-2.5 px-3 text-right">Contract Price</th>
              <th className="py-2.5 px-3 text-right">Previous Price</th>
              <th className="py-2.5 px-3 text-center">Lead Time</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr><td colSpan={9} className="py-8 text-center text-slate-400">Loading catalog matrix...</td></tr>
            ) : vendorProducts.length === 0 ? (
              <tr><td colSpan={9} className="py-8 text-center text-slate-400">No vendor-product mappings found.</td></tr>
            ) : (
              vendorProducts.map((vp: any) => (
                <tr key={vp.id} className="hover:bg-slate-50/50">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-slate-900">{vp.productName}</div>
                    <div className="font-mono text-[10px] text-slate-500">{vp.productCode}</div>
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-800">
                    {vp.Supplier?.name}
                    <div className="text-[10px] text-slate-400">{vp.Supplier?.supplierCode}</div>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600">{vp.vendorProductCode || '—'}</td>
                  <td className="py-2.5 px-3">{vp.purchaseUnit}</td>
                  <td className="py-2.5 px-3 text-right font-bold text-blue-700">
                    ₹{Number(vp.purchasePrice).toFixed(2)}
                  </td>
                  <td className="py-2.5 px-3 text-right text-slate-400 font-mono">
                    {vp.previousPrice ? `₹${Number(vp.previousPrice).toFixed(2)}` : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center text-slate-600">{vp.leadTimeDays}d</td>
                  <td className="py-2.5 px-3"><StatusBadge status={vp.status} /></td>
                  <td className="py-2.5 px-3 text-right space-x-1">
                    <button
                      onClick={() => setHistoryModal(vp)}
                      title="View Price Change History"
                      className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold border border-slate-300 text-[10px]"
                    >
                      <History className="w-3 h-3 inline mr-1" />
                      <span>History</span>
                    </button>
                    <button
                      onClick={() => {
                        setEditPriceModal(vp);
                        setNewPrice(Number(vp.purchasePrice));
                        setPriceRemarks('');
                      }}
                      className="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold border border-blue-200 text-[10px]"
                    >
                      Update Price
                    </button>
                    {vp.status === 'ACTIVE' && (
                      <button
                        onClick={() => {
                          if (confirm(`Deactivate product mapping for ${vp.productName}? Historical purchase orders will remain accessible.`)) {
                            deactivateMutation.mutate(vp.id);
                          }
                        }}
                        className="px-2 py-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold border border-rose-200 text-[10px]"
                      >
                        Deactivate
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* MAP PRODUCT MODAL */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white border border-slate-300 max-w-lg w-full p-5 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <h3 className="font-bold text-slate-900 text-sm">Assign Product to Vendor</h3>
              <button onClick={() => setAddModalOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                addProductMutation.mutate(formData);
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Select Vendor *</label>
                <select
                  required
                  value={formData.supplierId}
                  onChange={(e) => setFormData({ ...formData, supplierId: e.target.value })}
                  className="w-full p-2 border border-slate-300 bg-white font-medium"
                >
                  <option value="">-- Choose Vendor --</option>
                  {vendors.map((v: any) => (
                    <option key={v.id} value={v.id}>{v.name} ({v.supplierCode})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Select Item from Catalog *</label>
                <select
                  required
                  value={formData.itemId}
                  onChange={(e) => handleItemSelect(e.target.value)}
                  className="w-full p-2 border border-slate-300 bg-white font-medium"
                >
                  <option value="">-- Choose Material / SKU from Central Master --</option>
                  {items.map((i: any) => (
                    <option key={i.id} value={i.id}>{i.name} ({i.itemCode})</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Vendor Product Code</label>
                  <input
                    type="text"
                    placeholder="e.g. V-CAT-101"
                    value={formData.vendorProductCode}
                    onChange={(e) => setFormData({ ...formData, vendorProductCode: e.target.value })}
                    className="w-full p-1.5 border border-slate-300 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Purchase Unit *</label>
                  <input
                    required
                    type="text"
                    placeholder="KG / LTR / NOS"
                    value={formData.purchaseUnit}
                    onChange={(e) => setFormData({ ...formData, purchaseUnit: e.target.value })}
                    className="w-full p-1.5 border border-slate-300 uppercase font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Contract Purchase Price (INR) *</label>
                  <input
                    required
                    type="number"
                    step="any"
                    value={formData.purchasePrice}
                    onChange={(e) => setFormData({ ...formData, purchasePrice: Number(e.target.value) })}
                    className="w-full p-1.5 border border-slate-300 font-bold text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">GST Rate (%)</label>
                  <select
                    value={formData.gstRate}
                    onChange={(e) => setFormData({ ...formData, gstRate: Number(e.target.value) })}
                    className="w-full p-1.5 border border-slate-300 bg-white"
                  >
                    <option value={0}>0%</option>
                    <option value={5}>5%</option>
                    <option value={12}>12%</option>
                    <option value={18}>18%</option>
                    <option value={28}>28%</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Min Order Qty (MOQ)</label>
                  <input
                    type="number"
                    value={formData.minOrderQty}
                    onChange={(e) => setFormData({ ...formData, minOrderQty: Number(e.target.value) })}
                    className="w-full p-1.5 border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Delivery Lead Time (Days)</label>
                  <input
                    type="number"
                    value={formData.leadTimeDays}
                    onChange={(e) => setFormData({ ...formData, leadTimeDays: Number(e.target.value) })}
                    className="w-full p-1.5 border border-slate-300"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addProductMutation.isPending}
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  {addProductMutation.isPending ? 'Mapping...' : 'Save Mapping'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* UPDATE PRICE MODAL */}
      {editPriceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 max-w-sm w-full p-4 space-y-3 shadow-xl">
            <h4 className="font-bold text-slate-900 border-b border-slate-200 pb-2">
              Update Price: {editPriceModal.productName}
            </h4>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Vendor:</span>
                <strong className="text-slate-900">{editPriceModal.Supplier?.name}</strong>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Current Contract Price:</span>
                <strong className="text-slate-900">₹{Number(editPriceModal.purchasePrice)}/{editPriceModal.purchaseUnit}</strong>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">New Price (INR) *</label>
                <input
                  type="number"
                  step="any"
                  value={newPrice}
                  onChange={(e) => setNewPrice(Number(e.target.value))}
                  className="w-full p-1.5 border border-slate-300 font-bold text-slate-900"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Price Change Remarks *</label>
                <input
                  type="text"
                  placeholder="e.g. Market commodity index change"
                  value={priceRemarks}
                  onChange={(e) => setPriceRemarks(e.target.value)}
                  className="w-full p-1.5 border border-slate-300 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100 text-xs">
              <button
                onClick={() => setEditPriceModal(null)}
                className="px-3 py-1 border border-slate-300 text-slate-700"
              >
                Cancel
              </button>
              <button
                disabled={updatePriceMutation.isPending}
                onClick={() => {
                  updatePriceMutation.mutate({
                    id: editPriceModal.id,
                    price: newPrice,
                    remarks: priceRemarks
                  });
                }}
                className="px-3 py-1 bg-blue-600 text-white font-semibold"
              >
                {updatePriceMutation.isPending ? 'Updating...' : 'Save & Preserve History'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRICE HISTORY AUDIT MODAL */}
      {historyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-300 max-w-md w-full p-4 space-y-3 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <h4 className="font-bold text-slate-900 text-xs">
                Price History: {historyModal.productName} ({historyModal.Supplier?.name})
              </h4>
              <button onClick={() => setHistoryModal(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2 text-xs">
              {(historyModal.priceHistory || []).length === 0 ? (
                <div className="py-4 text-center text-slate-400">No previous price revisions recorded.</div>
              ) : (
                (historyModal.priceHistory || []).map((h: any) => (
                  <div key={h.id} className="p-2.5 bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex justify-between items-center">
                      <strong className="text-blue-700">₹{Number(h.price).toFixed(2)}</strong>
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(h.changeDate).toLocaleString()}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Previous: ₹{Number(h.previousPrice || 0).toFixed(2)} {h.remarks && `• "${h.remarks}"`}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                onClick={() => setHistoryModal(null)}
                className="px-3 py-1 bg-slate-200 text-slate-800 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

