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

  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);

  const { data: availableProducts = [] } = useQuery<Product[]>({
    queryKey: ['availableProducts'],
    queryFn: async () => {
      const res = await api.get('/products', { params: { limit: 100, status: 'ACTIVE' } });
      return res.data.products || [];
    }
  });

  const handleProductCreated = (product: Product) => {
    queryClient.invalidateQueries({ queryKey: ['availableProducts'] });
    setSelectedProductIds((prev) => Array.from(new Set([...prev, product.id])));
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
        setSelectedProductIds(lead.products.map((p) => p.productId));
      } else {
        setSelectedProductIds([]);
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

    const selectedProdObjects = availableProducts.filter((p) => selectedProductIds.includes(p.id));
    const interestedNames = selectedProdObjects.map((p) => p.productName).join(', ');

    updateMutation.mutate({
      ...formData,
      productIds: selectedProductIds,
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

              {/* Selected Product Badges */}
              {selectedProductIds.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2.5">
                  {selectedProductIds.map((pId) => {
                    const p = availableProducts.find((item) => item.id === pId);
                    return (
                      <span
                        key={pId}
                        className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-white text-blue-800 border border-blue-200 shadow-2xs"
                      >
                        <span className="font-mono text-[10px] text-blue-500 font-bold">{p?.productCode || 'PRD'}</span>
                        <span>{p?.productName || pId}</span>
                        <button
                          type="button"
                          onClick={() => setSelectedProductIds((prev) => prev.filter((id) => id !== pId))}
                          className="p-0.5 hover:bg-blue-100 rounded text-blue-500 hover:text-red-600 transition-colors"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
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
                  } else if (e.target.value && !selectedProductIds.includes(e.target.value)) {
                    setSelectedProductIds([...selectedProductIds, e.target.value]);
                  }
                }}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">-- Click to add products from catalog --</option>
                {availableProducts
                  .filter((p) => !selectedProductIds.includes(p.id))
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.productName} ({p.productCode}) • {p.category} [{p.baseUnit}]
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

