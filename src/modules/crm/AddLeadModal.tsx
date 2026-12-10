import React, { useState, useEffect, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  X,
  Building,
  User,
  Phone,
  Mail,
  MapPin,
  DollarSign,
  AlertTriangle,
  Calendar,
  Save,
  Loader2,
  FileText,
  Package,
  Plus,
  Check,
  Trash2
} from 'lucide-react';
import { api } from '../../services/api';
import { Assignee } from './types';
import { Product, ProductVariant } from '../products/types';
import { AddProductModal } from '../products/AddProductModal';

interface AddLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  assignees: Assignee[];
  onSuccess: (lead: any) => void;
}

interface LeadSelectedProduct {
  lineKey: string;
  productId: string;
  variantId?: string;
  packLabel?: string;
  packWeight?: number;
  packagingCost?: number;
  productName: string;
  brand?: string | null;
  productCode: string;
  baseUnit: string;
  unit: string;
  variants: ProductVariant[];
  rawMaterialCost: number;
  actualPrice: number; // Product or Pack standard sellingPrice
  unitPrice: number | string; // User-editable price for this lead
  quantity: number | string; // User-entered quantity
  total: number; // quantity * unitPrice
}

export const AddLeadModal: React.FC<AddLeadModalProps> = ({
  isOpen,
  onClose,
  assignees,
  onSuccess
}) => {
  const queryClient = useQueryClient();

  // Form State
  const [formData, setFormData] = useState({
    // A. Company Info
    companyName: '',
    website: '',
    country: 'India',
    state: 'Maharashtra',
    city: 'Pune',
    address: '',
    pincode: '',

    // B. Contact Info
    contactPerson: '',
    designation: '',
    mobile: '',
    whatsapp: '',
    email: '',
    alternatePhone: '',

    // C. Lead Info
    source: 'WEBSITE',
    interestedIn: '',
    requirementDetails: '',
    estimatedBudget: '',
    expectedOrderValue: '',
    expectedClosingDate: '',
    priority: 'MEDIUM' as 'LOW' | 'MEDIUM' | 'HIGH',
    assignedToId: '',
    notes: ''
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [duplicateWarning, setDuplicateWarning] = useState<{
    message: string;
    duplicates: any[];
  } | null>(null);

  // Selected Products with Quantity & Editable Unit Price
  const [selectedProducts, setSelectedProducts] = useState<LeadSelectedProduct[]>([]);
  const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);

  // Fetch Available Products from Master Catalog
  const { data: availableProducts = [] } = useQuery<Product[]>({
    queryKey: ['availableProducts'],
    queryFn: async () => {
      const res = await api.get('/products', { params: { limit: 100, status: 'ACTIVE' } });
      return res.data.products || [];
    }
  });

  // Calculate live total order value
  const totalOrderValue = useMemo(() => {
    return selectedProducts.reduce((sum, item) => sum + (Number(item.total) || 0), 0);
  }, [selectedProducts]);

  // Sync auto-calculated total order value with expectedOrderValue
  useEffect(() => {
    if (selectedProducts.length > 0) {
      setFormData((prev) => ({
        ...prev,
        expectedOrderValue: String(totalOrderValue),
        estimatedBudget: prev.estimatedBudget ? prev.estimatedBudget : String(totalOrderValue)
      }));
    }
  }, [totalOrderValue, selectedProducts.length]);

  const handleAddProduct = (productId: string) => {
    const prod = availableProducts.find((p) => p.id === productId);
    if (!prod) return;

    const activeVariants = (prod.variants || []).filter((v) => v.isActive !== false);
    const actualPrice = Number(prod.sellingPrice) || 0;
    const rawMaterialCost = Number(prod.rawMaterialCost) || 0;
    const initialQty = 1;
    const unitPrice = actualPrice;
    const total = initialQty * unitPrice;

    setSelectedProducts((prev) => [
      ...prev,
      {
        lineKey: `${prod.id}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: prod.id,
        variantId: undefined,
        packLabel: undefined,
        packWeight: undefined,
        packagingCost: 0,
        productName: prod.productName,
        brand: prod.brand || null,
        productCode: prod.productCode,
        baseUnit: prod.baseUnit || 'KG',
        unit: prod.baseUnit || 'KG',
        variants: activeVariants,
        rawMaterialCost,
        actualPrice,
        unitPrice,
        quantity: initialQty,
        total
      }
    ]);
  };

  const handleVariantChange = (lineKey: string, variantId: string) => {
    setSelectedProducts((prev) =>
      prev.map((item) => {
        if (item.lineKey !== lineKey) return item;
        const prod = availableProducts.find((p) => p.id === item.productId);
        const variants = item.variants.length > 0 ? item.variants : (prod?.variants || []).filter((v) => v.isActive !== false);
        const variant = variants.find((v) => v.id === variantId);
        const q = parseFloat(String(item.quantity)) || 1;

        if (variant) {
          const packCost = Number(
            variant.totalCost ??
              Number(variant.packWeight || 0) * Number(prod?.rawMaterialCost || item.rawMaterialCost || 0) +
                Number(variant.packagingCost || 0)
          );
          const packPrice = Number(variant.sellingPrice || 0);
          return {
            ...item,
            variantId: variant.id,
            packLabel: variant.packLabel,
            packWeight: Number(variant.packWeight || 0),
            packagingCost: Number(variant.packagingCost || 0),
            unit: variant.packUnit || 'PACK',
            rawMaterialCost: packCost,
            actualPrice: packPrice,
            unitPrice: packPrice,
            total: Math.round(q * packPrice * 100) / 100
          };
        }

        const baseCost = Number(prod?.rawMaterialCost || 0);
        const basePrice = Number(prod?.sellingPrice || 0);
        return {
          ...item,
          variantId: undefined,
          packLabel: undefined,
          packWeight: undefined,
          packagingCost: 0,
          unit: item.baseUnit,
          rawMaterialCost: baseCost,
          actualPrice: basePrice,
          unitPrice: basePrice,
          total: Math.round(q * basePrice * 100) / 100
        };
      })
    );
  };

  const handleProductLineChange = (lineKey: string, field: 'quantity' | 'unitPrice', val: string | number) => {
    setSelectedProducts((prev) =>
      prev.map((item) => {
        if (item.lineKey !== lineKey) return item;

        const updated = { ...item, [field]: val };
        const q = parseFloat(String(field === 'quantity' ? val : item.quantity)) || 0;
        const p = parseFloat(String(field === 'unitPrice' ? val : item.unitPrice)) || 0;
        updated.total = Math.round(q * p * 100) / 100;
        return updated;
      })
    );
  };

  const handleRemoveProduct = (lineKey: string) => {
    setSelectedProducts((prev) => prev.filter((p) => p.lineKey !== lineKey));
  };

  const handleProductCreated = (product: Product) => {
    queryClient.invalidateQueries({ queryKey: ['availableProducts'] });
    handleAddProduct(product.id);
  };

  const resetForm = () => {
    setFormData({
      companyName: '',
      website: '',
      country: 'India',
      state: 'Maharashtra',
      city: 'Pune',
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
    setErrors({});
    setDuplicateWarning(null);
    setSelectedProducts([]);
  };

  const createLeadMutation = useMutation({
    mutationFn: (payload: { data: any; ignoreDuplicateWarning: boolean }) =>
      api.post('/crm/leads', { ...payload.data, ignoreDuplicateWarning: payload.ignoreDuplicateWarning }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['leadMetrics'] });
      onSuccess(res.data.data);
      resetForm();
      onClose();
    },
    onError: (err: any) => {
      const resp = err.response?.data;
      if (resp?.warning === 'DUPLICATE_LEAD') {
        setDuplicateWarning({
          message: resp.message || 'Duplicate contact details detected',
          duplicates: resp.duplicates || []
        });
      } else {
        alert(resp?.message || 'Failed to save lead. Please check your inputs.');
      }
    }
  });

  if (!isOpen) return null;

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!formData.companyName.trim()) errs.companyName = 'Company Name is required';
    if (!formData.contactPerson.trim()) errs.contactPerson = 'Contact Person is required';
    if (!formData.mobile.trim()) {
      errs.mobile = 'Mobile Number is required';
    } else if (!/^[0-9+ -]{8,15}$/.test(formData.mobile.trim())) {
      errs.mobile = 'Please enter a valid mobile number (8-15 digits)';
    }
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      errs.email = 'Please enter a valid email address';
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = (ignoreDuplicate = false) => {
    if (!validate()) return;

    const interestedNames = selectedProducts
      .map((p) => (p.packLabel ? `${p.productName} (${p.packLabel})` : p.productName))
      .join(', ');

    createLeadMutation.mutate({
      data: {
        ...formData,
        products: selectedProducts.map((p) => ({
          productId: p.productId,
          variantId: p.variantId || undefined,
          unit: p.unit || p.baseUnit,
          quantity: Number(p.quantity) || 1,
          unitPrice: Number(p.unitPrice) || 0,
          totalAmount: p.total
        })),
        productIds: Array.from(new Set(selectedProducts.map((p) => p.productId))),
        interestedIn: interestedNames || formData.interestedIn || 'General Products',
        expectedOrderValue: totalOrderValue > 0 ? totalOrderValue : (formData.expectedOrderValue ? Number(formData.expectedOrderValue) : 0),
        estimatedBudget: formData.estimatedBudget ? Number(formData.estimatedBudget) : totalOrderValue
      },
      ignoreDuplicateWarning: ignoreDuplicate
    });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-none shadow-2xl border border-slate-300 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in-50 duration-200">
        {/* Header: Add Leads */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-none bg-blue-600 flex items-center justify-center text-white shadow-xs">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">Add Leads</h2>
            </div>
          </div>
          <button
            onClick={() => {
              resetForm();
              onClose();
            }}
            className="p-1.5 rounded-none text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Duplicate Warning Alert Dialog */}
        {duplicateWarning && (
          <div className="m-4 p-4 rounded-none bg-amber-50 border border-amber-200 text-amber-900">
            <div className="flex items-start space-x-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1 text-xs">
                <h4 className="font-bold text-amber-800 text-sm">Possible Duplicate Lead Found</h4>
                <p className="mt-0.5 text-amber-700">
                  {duplicateWarning.message} Check existing matching leads below:
                </p>
                <div className="mt-2 space-y-1">
                  {duplicateWarning.duplicates.map((d: any) => (
                    <div
                      key={d.id}
                      className="p-2 bg-white/80 rounded-none border border-amber-200 flex items-center justify-between font-mono text-[11px]"
                    >
                      <span className="font-semibold">{d.leadNumber} — {d.companyName}</span>
                      <span>{d.contactPerson} ({d.mobile})</span>
                      <span className="px-1.5 py-0.5 bg-amber-100 rounded-none text-[10px] font-bold">{d.status}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => handleSubmit(true)}
                    className="px-3 py-1.5 bg-amber-600 text-white font-medium rounded-none text-xs hover:bg-amber-700 shadow-xs"
                  >
                    Proceed Anyway (Create Lead)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDuplicateWarning(null)}
                    className="px-3 py-1.5 bg-white border border-amber-300 text-amber-800 font-medium rounded-none text-xs hover:bg-amber-100"
                  >
                    Edit Form Data
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* SECTION A: COMPANY INFORMATION (Industry Removed) */}
          <div className="bg-slate-50/70 p-4 rounded-none border border-slate-200">
            <div className="flex items-center space-x-2 mb-3 pb-2 border-b border-slate-200">
              <Building className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                A. Company Information
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Company Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  placeholder="e.g. Acme Tooling & Automation Ltd"
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 ${
                    errors.companyName ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'
                  }`}
                />
                {errors.companyName && <p className="text-[11px] text-rose-500 mt-1">{errors.companyName}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Company Website</label>
                <input
                  type="url"
                  value={formData.website}
                  onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                  placeholder="https://company.com"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                <input
                  type="text"
                  value={formData.city}
                  onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                  placeholder="e.g. Pune, Mumbai, Ahmedabad"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">State</label>
                <input
                  type="text"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  placeholder="e.g. Maharashtra, Gujarat"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Pincode</label>
                <input
                  type="text"
                  value={formData.pincode}
                  onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                  placeholder="e.g. 411026"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Address</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Plot/Survey No., Industrial Area, Street"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* SECTION B: CONTACT INFORMATION */}
          <div className="bg-slate-50/70 p-4 rounded-none border border-slate-200">
            <div className="flex items-center space-x-2 mb-3 pb-2 border-b border-slate-200">
              <User className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                B. Primary Contact Person
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contact Person Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={formData.contactPerson}
                  onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                  placeholder="e.g. Rajesh Patil"
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 ${
                    errors.contactPerson ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'
                  }`}
                />
                {errors.contactPerson && <p className="text-[11px] text-rose-500 mt-1">{errors.contactPerson}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Designation</label>
                <input
                  type="text"
                  value={formData.designation}
                  onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                  placeholder="e.g. Plant Head / Purchase Manager"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  value={formData.mobile}
                  onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                  placeholder="e.g. 9822001122"
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 ${
                    errors.mobile ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'
                  }`}
                />
                {errors.mobile && <p className="text-[11px] text-rose-500 mt-1">{errors.mobile}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">WhatsApp Number</label>
                <input
                  type="tel"
                  value={formData.whatsapp}
                  onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                  placeholder="Leave empty if same as mobile"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="rajesh@company.com"
                  className={`w-full px-3 py-2 text-xs bg-white border rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 ${
                    errors.email ? 'border-rose-400 bg-rose-50/30' : 'border-slate-300'
                  }`}
                />
                {errors.email && <p className="text-[11px] text-rose-500 mt-1">{errors.email}</p>}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alternate Contact No.</label>
                <input
                  type="tel"
                  value={formData.alternatePhone}
                  onChange={(e) => setFormData({ ...formData, alternatePhone: e.target.value })}
                  placeholder="e.g. Office landline"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>

          {/* SECTION C: REQUIREMENT & COMMERCIAL SCOPE */}
          <div className="bg-slate-50/70 p-4 rounded-none border border-slate-200">
            <div className="flex items-center space-x-2 mb-3 pb-2 border-b border-slate-200">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                C. Requirement & Commercial Scope
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Source</label>
                <select
                  value={formData.source}
                  onChange={(e) => setFormData({ ...formData, source: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                >
                  <option value="WEBSITE">Website Form</option>
                  <option value="WHATSAPP">WhatsApp Inquiry</option>
                  <option value="INSTAGRAM">Instagram</option>
                  <option value="FACEBOOK">Facebook Ads</option>
                  <option value="LINKEDIN">LinkedIn</option>
                  <option value="INDIAMART">IndiaMART</option>
                  <option value="TRADEINDIA">TradeIndia</option>
                  <option value="REFERRAL">Client Referral</option>
                  <option value="EXHIBITION">Exhibition / Trade Fair</option>
                  <option value="COLD_CALLING">Cold Calling</option>
                  <option value="OTHER">Other Channel</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Lead Priority</label>
                <select
                  value={formData.priority}
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value as any })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 font-medium"
                >
                  <option value="LOW">Low Priority</option>
                  <option value="MEDIUM">Medium Priority</option>
                  <option value="HIGH">High Priority (Hot Lead)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Closing Date</label>
                <input
                  type="date"
                  value={formData.expectedClosingDate}
                  onChange={(e) => setFormData({ ...formData, expectedClosingDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* PRODUCTS LINE ITEMS SELECTOR & TABLE */}
              <div className="sm:col-span-3 bg-white p-3.5 rounded-none border border-slate-300 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                  <div className="flex items-center space-x-2">
                    <Package className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-slate-800">
                      Product Selection, Quantity & Pricing
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">
                      ({selectedProducts.length} items added)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAddProductModalOpen(true)}
                    className="inline-flex items-center space-x-1 px-2.5 py-1 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-none transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+ Add New Product</span>
                  </button>
                </div>

                {/* Dropdown to add product to lead */}
                <div>
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value === '__NEW__') {
                        setIsAddProductModalOpen(true);
                      } else if (e.target.value) {
                        handleAddProduct(e.target.value);
                      }
                    }}
                    className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500 font-medium cursor-pointer"
                  >
                    <option value="">-- Click to select a product from catalog --</option>
                    {availableProducts.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.brand ? `[${p.brand}] ` : ''}{p.productName} ({p.productCode}) • ₹{Number(p.sellingPrice || 0).toLocaleString()} / {p.baseUnit} {p.variants && p.variants.length > 0 ? `[${p.variants.length} Pack Sizes]` : ''}
                      </option>
                    ))}
                    <option value="__NEW__" className="text-blue-700 font-semibold bg-blue-50">
                      + Create New Product in Catalog...
                    </option>
                  </select>
                </div>

                {/* Product Line Items Table */}
                {selectedProducts.length > 0 ? (
                  <div className="border border-slate-200 overflow-x-auto rounded-none">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px] border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2 min-w-[210px]">Product &amp; Pack Size</th>
                          <th className="px-3 py-2 w-28">Est. Cost</th>
                          <th className="px-3 py-2 w-28">Actual Price</th>
                          <th className="px-3 py-2 w-32">Quantity *</th>
                          <th className="px-3 py-2 w-36">Lead Price (₹ / unit) *</th>
                          <th className="px-3 py-2 w-32 text-right">Line Total (₹)</th>
                          <th className="px-2 py-2 w-10 text-center"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedProducts.map((p) => {
                          const packWeightTotal = p.packWeight
                            ? Number(p.quantity || 0) * p.packWeight
                            : null;
                          const prodFromCatalog = availableProducts.find((ap) => ap.id === p.productId);
                          const variants = p.variants.length > 0
                            ? p.variants
                            : (prodFromCatalog?.variants || []).filter((v) => v.isActive !== false);
                          return (
                          <tr key={p.lineKey} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-slate-900">{p.productName}</span>
                                {p.brand && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                    {p.brand}
                                  </span>
                                )}
                              </div>
                              <div className="font-mono text-[10px] text-blue-600 font-bold">
                                {p.productCode} • Base: {p.baseUnit}
                              </div>
                              {variants.length > 0 && (
                                <select
                                  value={p.variantId || ''}
                                  onChange={(e) => handleVariantChange(p.lineKey, e.target.value)}
                                  className="mt-1.5 w-full px-2 py-1 text-[11px] font-semibold bg-indigo-50/80 text-indigo-900 border border-indigo-200 rounded-none focus:outline-none focus:border-indigo-500"
                                >
                                  <option value="">
                                    Loose / Bulk ({p.baseUnit}) — ₹{Number(prodFromCatalog?.sellingPrice ?? p.actualPrice).toFixed(2)}/{p.baseUnit}
                                  </option>
                                  {variants.map((v) => (
                                    <option key={v.id} value={v.id}>
                                      Pack: {v.packLabel} ({Number(v.packWeight).toFixed(3)} {p.baseUnit}) — ₹{Number(v.sellingPrice).toFixed(2)}/{v.packUnit || 'PACK'}
                                    </option>
                                  ))}
                                </select>
                              )}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-slate-600 text-[11px]">
                              {p.rawMaterialCost > 0 ? (
                                <span className="text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded-none border border-slate-200 font-semibold">
                                  ₹{p.rawMaterialCost.toFixed(2)}
                                </span>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 font-mono text-slate-700 font-medium">
                              {p.actualPrice > 0 ? `₹${p.actualPrice.toLocaleString('en-IN', { minimumFractionDigits: 2 })}` : '₹0.00'}
                              <span className="text-[10px] text-slate-400 block font-sans">standard rate</span>
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center space-x-1">
                                <input
                                  type="number"
                                  min="0.001"
                                  step="any"
                                  value={p.quantity}
                                  onChange={(e) => handleProductLineChange(p.lineKey, 'quantity', e.target.value)}
                                  className="w-20 px-2 py-1 text-xs font-mono font-bold text-right bg-white border border-slate-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500"
                                />
                                <span className="text-[10px] font-bold text-slate-500 font-mono">{p.unit}</span>
                              </div>
                              {packWeightTotal !== null && (
                                <span className="text-[10px] font-mono text-indigo-700 block mt-0.5">
                                  = {packWeightTotal.toFixed(3)} {p.baseUnit}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center space-x-1">
                                <span className="text-xs font-bold text-slate-700">₹</span>
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  value={p.unitPrice}
                                  onChange={(e) => handleProductLineChange(p.lineKey, 'unitPrice', e.target.value)}
                                  className="w-24 px-2 py-1 text-xs font-mono font-bold bg-white border border-blue-300 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-600 text-slate-900"
                                  title="Editable order price for this lead"
                                />
                              </div>
                              {Number(p.unitPrice) !== p.actualPrice && p.actualPrice > 0 && (
                                <span className={`text-[9px] font-bold block mt-0.5 ${Number(p.unitPrice) > p.actualPrice ? 'text-emerald-600' : 'text-amber-600'}`}>
                                  {Number(p.unitPrice) > p.actualPrice ? '▲ Custom Markup' : '▼ Custom Discount'}
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 text-xs">
                              ₹{p.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                            </td>
                            <td className="px-2 py-2.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleRemoveProduct(p.lineKey)}
                                className="p-1 text-slate-400 hover:text-red-600 rounded-none transition-colors"
                                title="Remove product"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-slate-50 border-t-2 border-slate-300">
                        <tr>
                          <td colSpan={5} className="px-3 py-2.5 text-right font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                            Auto Calculated Total Order Value:
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-black text-sm text-blue-700">
                            ₹{totalOrderValue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                          </td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400 italic">
                    No products added yet. Select products above to calculate quantities and order value.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Expected Order Value (₹) <span className="text-slate-400 font-normal">(Auto calculated)</span>
                </label>
                <input
                  type="number"
                  value={formData.expectedOrderValue}
                  onChange={(e) => setFormData({ ...formData, expectedOrderValue: e.target.value })}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 font-mono font-bold text-blue-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Estimated Budget (₹)</label>
                <input
                  type="number"
                  value={formData.estimatedBudget}
                  onChange={(e) => setFormData({ ...formData, estimatedBudget: e.target.value })}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Assigned Sales Employee</label>
                <select
                  value={formData.assignedToId}
                  onChange={(e) => setFormData({ ...formData, assignedToId: e.target.value })}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                >
                  <option value="">Assign to Me (Logged-in User)</option>
                  {assignees.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.firstName} {a.lastName} ({a.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Requirement & Technical Notes</label>
                <textarea
                  rows={2}
                  value={formData.requirementDetails}
                  onChange={(e) => setFormData({ ...formData, requirementDetails: e.target.value })}
                  placeholder="Detailed specifications, packaging requirements, delivery timelines..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-none focus:outline-hidden focus:ring-1 focus:ring-blue-500"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              resetForm();
              onClose();
            }}
            disabled={createLeadMutation.isPending}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 border border-slate-300 rounded-none hover:bg-slate-100 transition-colors"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={() => handleSubmit(false)}
            disabled={createLeadMutation.isPending}
            className="px-5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-none shadow-xs flex items-center space-x-2 transition-all disabled:opacity-50"
          >
            {createLeadMutation.isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Lead...</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Save Lead</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Add Product Modal (Nested) */}
      <AddProductModal
        isOpen={isAddProductModalOpen}
        onClose={() => setIsAddProductModalOpen(false)}
        onProductCreated={handleProductCreated}
      />
    </div>
  );
};
