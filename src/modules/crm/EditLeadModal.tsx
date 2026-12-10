import React, { useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X, Building, Save, Loader2, User, Package, Plus, Check } from 'lucide-react';
import { api } from '../../services/api';
import { Lead, Assignee } from './types';
import { Product } from '../products/types';
import { AddProductModal } from '../products/AddProductModal';

interface EditLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  assignees: Assignee[];
  onSuccess: (updated: Lead) => void;
}

export const EditLeadModal: React.FC<EditLeadModalProps> = ({
  isOpen,
  onClose,
  lead,
  assignees,
  onSuccess
}) => {
  const queryClient = useQueryClient();

  const [formData, setFormData] = useState({
    companyName: '',
    industry: '',
    website: '',
    country: 'India',
    state: 'Maharashtra',
    city: '',
    address: '',
    pincode: '',
    contactPerson: '',
    designation: '',
    mobile: '',
    whatsapp: '',
    email: '',
    alternatePhone: '',
    source: 'WEBSITE',
    interestedIn: '',
    requirementDetails: '',
    estimatedBudget: '',
    expectedOrderValue: '',
    expectedClosingDate: '',
    priority: 'MEDIUM',
    assignedToId: '',
    notes: ''
  });

  const [selectedProducts, setSelectedProducts] = useState<Array<{
    lineKey: string;
    productId: string;
    variantId?: string;
    unit: string;
    quantity: number | string;
    unitPrice: number | string;
    totalAmount: number;
  }>>([]);
  const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);

  const { data: availableProducts = [] } = useQuery<Product[]>({
    queryKey: ['availableProductsFG'],
    queryFn: async () => {
      const res = await api.get('/products', { params: { limit: 200, status: 'ACTIVE', salesAllowed: 'true' } });
      return res.data.products || [];
    }
  });

  const handleAddLeadProd = (productId: string) => {
    const prod = availableProducts.find((p) => p.id === productId);
    if (!prod) return;
    const price = Number(prod.sellingPrice || 0);
    setSelectedProducts((prev) => [
      ...prev,
      {
        lineKey: `${prod.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: prod.id,
        variantId: undefined,
        unit: prod.baseUnit || 'KG',
        quantity: 1,
        unitPrice: price,
        totalAmount: price
      }
    ]);
  };

  const handleProductCreated = (product: Product) => {
    queryClient.invalidateQueries({ queryKey: ['availableProducts'] });
    const price = Number(product.sellingPrice || 0);
    setSelectedProducts((prev) => [
      ...prev,
      {
        lineKey: `${product.id}-${Date.now()}`,
        productId: product.id,
        variantId: undefined,
        unit: product.baseUnit || 'KG',
        quantity: 1,
        unitPrice: price,
        totalAmount: price
      }
    ]);
  };

  useEffect(() => {
    if (lead) {
      setFormData({
        companyName: lead.companyName || '',
        industry: lead.industry || '',
        website: lead.website || '',
        country: lead.country || 'India',
        state: lead.state || 'Maharashtra',
        city: lead.city || '',
        address: lead.address || '',
        pincode: lead.pincode || '',
        contactPerson: lead.contactPerson || '',
        designation: lead.designation || '',
        mobile: lead.mobile || '',
        whatsapp: lead.whatsapp || '',
        email: lead.email || '',
        alternatePhone: lead.alternatePhone || '',
        source: lead.source || 'WEBSITE',
        interestedIn: lead.interestedIn || '',
        requirementDetails: lead.requirementDetails || '',
        estimatedBudget: lead.estimatedBudget ? String(lead.estimatedBudget) : '',
        expectedOrderValue: lead.expectedOrderValue ? String(lead.expectedOrderValue) : '',
        expectedClosingDate: lead.expectedClosingDate
          ? new Date(lead.expectedClosingDate).toISOString().split('T')[0]
          : '',
        priority: lead.priority || 'MEDIUM',
        assignedToId: lead.assignedToId || '',
        notes: lead.notes || ''
      });

      if (lead.products && lead.products.length > 0) {
        setSelectedProducts(
          lead.products.map((p, idx) => ({
            lineKey: p.id || `${p.productId}-${p.variantId || idx}`,
            productId: p.productId,
            variantId: p.variantId || undefined,
            unit: p.unit || p.variant?.packUnit || p.product?.baseUnit || 'KG',
            quantity: Number(p.quantity || 1),
            unitPrice: Number(p.unitPrice || p.variant?.sellingPrice || p.product?.sellingPrice || 0),
            totalAmount: Number(p.totalAmount || 0)
          }))
        );
      } else {
        setSelectedProducts([]);
      }
    }
  }, [lead]);

  const updateMutation = useMutation({
    mutationFn: (data: any) => api.put(`/crm/leads/${lead?.id}`, data),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['lead', lead?.id] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      onSuccess(res.data.data);
      onClose();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to update lead');
    }
  });

  if (!isOpen || !lead) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.companyName.trim() || !formData.contactPerson.trim() || !formData.mobile.trim()) {
      alert('Company Name, Contact Person and Mobile Number are required');
      return;
    }

    const interestedNames = selectedProducts
      .map((sp) => {
        const p = availableProducts.find((item) => item.id === sp.productId);
        const v = p?.variants?.find((vr) => vr.id === sp.variantId);
        return v && p ? `${p.productName} (${v.packLabel})` : p?.productName || '';
      })
      .filter(Boolean)
      .join(', ');

    const computedOrderVal = selectedProducts.reduce((s, sp) => s + (Number(sp.totalAmount) || 0), 0);

    updateMutation.mutate({
      ...formData,
      expectedOrderValue: computedOrderVal > 0 ? computedOrderVal : formData.expectedOrderValue,
      products: selectedProducts.map((sp) => ({
        productId: sp.productId,
        variantId: sp.variantId || undefined,
        unit: sp.unit,
        quantity: Number(sp.quantity) || 1,
        unitPrice: Number(sp.unitPrice) || 0,
        totalAmount: Number(sp.totalAmount) || 0
      })),
      productIds: Array.from(new Set(selectedProducts.map((sp) => sp.productId))),
      interestedIn: interestedNames || formData.interestedIn
    });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in-50 duration-200">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Edit Lead: {lead.leadNumber}</h2>
              <p className="text-xs text-slate-500">Update company, contact and requirement details</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Company Name *</label>
              <input
                type="text"
                required
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Contact Person *</label>
              <input
                type="text"
                required
                value={formData.contactPerson}
                onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Mobile Number *</label>
              <input
                type="tel"
                required
                value={formData.mobile}
                onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High (Hot Lead)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Order Value (₹)</label>
              <input
                type="number"
                value={formData.expectedOrderValue}
                onChange={(e) => setFormData({ ...formData, expectedOrderValue: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Sales Employee</label>
              <select
                value={formData.assignedToId}
                onChange={(e) => setFormData({ ...formData, assignedToId: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="">Unassigned</option>
                {assignees.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.firstName} {a.lastName} ({a.email})
                  </option>
                ))}
              </select>
            </div>

            {/* Product Master Multi-Select */}
            <div className="sm:col-span-2 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-1.5">
                  <Package className="w-4 h-4 text-blue-600" />
                  <label className="text-xs font-bold text-slate-800">
                    Interested Products (Product Master)
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAddProductModalOpen(true)}
                  className="inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-100 hover:bg-blue-200 rounded-md transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add New Product</span>
                </button>
              </div>

              {/* Selected Product Lines with Pack Size, Qty & Price */}
              {selectedProducts.length > 0 && (
                <div className="space-y-2 mb-2.5">
                  {selectedProducts.map((sp) => {
                    const p = availableProducts.find((item) => item.id === sp.productId);
                    const variants = (p?.variants || []).filter((v) => v.isActive !== false);
                    return (
                      <div
                        key={sp.lineKey}
                        className="p-2.5 rounded-lg bg-white border border-blue-200 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs"
                      >
                        <div className="sm:col-span-5">
                          <div className="font-semibold text-slate-900">
                            {p?.productName || sp.productId}
                          </div>
                          <span className="font-mono text-[10px] text-blue-500 font-bold">
                            {p?.productCode || 'PRD'} • Base: {p?.baseUnit || 'KG'}
                          </span>
                          {variants.length > 0 && (
                            <select
                              value={sp.variantId || ''}
                              onChange={(e) => {
                                const vId = e.target.value;
                                const v = variants.find((vr) => vr.id === vId);
                                setSelectedProducts((prev) =>
                                  prev.map((row) => {
                                    if (row.lineKey !== sp.lineKey) return row;
                                    const q = Number(row.quantity) || 1;
                                    const nextPrice = v ? Number(v.sellingPrice) : Number(p?.sellingPrice || 0);
                                    return {
                                      ...row,
                                      variantId: v ? v.id : undefined,
                                      unit: v ? (v.packUnit || 'PACK') : (p?.baseUnit || 'KG'),
                                      unitPrice: nextPrice,
                                      totalAmount: Math.round(q * nextPrice * 100) / 100
                                    };
                                  })
                                );
                              }}
                              className="mt-1 w-full px-2 py-1 text-[11px] font-semibold bg-indigo-50 text-indigo-900 border border-indigo-200 rounded"
                            >
                              <option value="">
                                Loose / Bulk ({p?.baseUnit || 'KG'}) — ₹{Number(p?.sellingPrice || 0).toFixed(2)}/{p?.baseUnit || 'KG'}
                              </option>
                              {variants.map((v) => (
                                <option key={v.id} value={v.id}>
                                  Pack: {v.packLabel} ({Number(v.packWeight).toFixed(3)} {p?.baseUnit || 'KG'}) — ₹{Number(v.sellingPrice).toFixed(2)}/{v.packUnit || 'PACK'}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                        <div className="sm:col-span-3 flex items-center space-x-1">
                          <input
                            type="number"
                            min="0.001"
                            step="any"
                            value={sp.quantity}
                            onChange={(e) => {
                              const q = parseFloat(e.target.value) || 0;
                              setSelectedProducts((prev) =>
                                prev.map((row) =>
                                  row.lineKey === sp.lineKey
                                    ? {
                                        ...row,
                                        quantity: e.target.value,
                                        totalAmount: Math.round(q * (Number(row.unitPrice) || 0) * 100) / 100
                                      }
                                    : row
                                )
                              );
                            }}
                            className="w-20 px-2 py-1 text-xs font-mono font-bold text-right border border-slate-300 rounded"
                          />
                          <span className="text-[10px] font-bold text-slate-500">{sp.unit}</span>
                        </div>
                        <div className="sm:col-span-3 flex items-center space-x-1">
                          <span className="text-slate-500">₹</span>
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={sp.unitPrice}
                            onChange={(e) => {
                              const rate = parseFloat(e.target.value) || 0;
                              setSelectedProducts((prev) =>
                                prev.map((row) =>
                                  row.lineKey === sp.lineKey
                                    ? {
                                        ...row,
                                        unitPrice: e.target.value,
                                        totalAmount: Math.round((Number(row.quantity) || 0) * rate * 100) / 100
                                      }
                                    : row
                                )
                              );
                            }}
                            className="w-24 px-2 py-1 text-xs font-mono font-bold border border-blue-300 rounded"
                          />
                        </div>
                        <div className="sm:col-span-1 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedProducts((prev) => prev.filter((row) => row.lineKey !== sp.lineKey))}
                            className="p-1 hover:bg-red-50 rounded text-slate-400 hover:text-red-600 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Dropdown selector */}
              <select
                value=""
                onChange={(e) => {
                  if (e.target.value === '__NEW__') {
                    setIsAddProductModalOpen(true);
                  } else if (e.target.value) {
                    handleAddLeadProd(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">-- Click to add products from catalog --</option>
                {availableProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.brand ? `[${p.brand}] ` : ''}{p.productName} ({p.productCode}) • {p.category} [{p.baseUnit}] {p.variants && p.variants.length > 0 ? `(${p.variants.length} Packs)` : ''}
                  </option>
                ))}
                <option value="__NEW__" className="text-blue-700 font-semibold bg-blue-50">
                  + Add New Product to Master...
                </option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Requirement Details</label>
              <textarea
                rows={2}
                value={formData.requirementDetails}
                onChange={(e) => setFormData({ ...formData, requirementDetails: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-4 flex items-center justify-end space-x-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updateMutation.isPending}
              className="inline-flex items-center space-x-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm disabled:opacity-50"
            >
              {updateMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>Save Changes</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* In-place Add Product Modal */}
      <AddProductModal
        isOpen={isAddProductModalOpen}
        onClose={() => setIsAddProductModalOpen(false)}
        onProductCreated={handleProductCreated}
      />
    </div>
  );
};

