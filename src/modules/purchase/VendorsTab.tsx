import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  Plus,
  Search,
  Filter,
  Eye,
  Edit2,
  Tag,
  AlertTriangle,
  Phone,
  Mail,
  ShieldCheck,
  Star,
  CheckCircle,
  X
} from 'lucide-react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';
import { VendorDetailModal } from './VendorDetailModal';

export const VendorsTab: React.FC = () => {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [selectedVendorId, setSelectedVendorId] = useState<string | null>(null);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [mapProductVendorId, setMapProductVendorId] = useState<string | null>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    vendorType: 'MANUFACTURER',
    vendorCategory: 'RAW_MATERIAL',
    contactPerson: '',
    designation: '',
    phone: '',
    whatsapp: '',
    email: '',
    website: '',
    address: '',
    city: '',
    state: 'Maharashtra',
    country: 'India',
    pincode: '',
    shippingAddress: '',
    gstin: '',
    pan: '',
    msmeNumber: '',
    businessType: 'PVT_LTD',
    paymentTerms: 'NET_30',
    creditPeriod: 30,
    bankName: '',
    accountHolderName: '',
    bankAccountNumber: '',
    bankIfsc: '',
    bankBranch: '',
    rating: 5.0,
    notes: '',
    status: 'ACTIVE'
  });

  const [duplicateWarnings, setDuplicateWarnings] = useState<string[]>([]);
  const queryClient = useQueryClient();

  const { data: vendors = [], isLoading } = useQuery({
    queryKey: ['vendorsList', search, statusFilter, categoryFilter],
    queryFn: async () => {
      let query = `?search=${encodeURIComponent(search)}`;
      if (statusFilter) query += `&status=${statusFilter}`;
      if (categoryFilter) query += `&category=${categoryFilter}`;
      const res = await api.get(`/purchase/vendors${query}`);
      return res.data.data;
    }
  });

  const createVendorMutation = useMutation({
    mutationFn: async (data: any) => {
      return (await api.post('/purchase/vendors', data)).data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['vendorsList'] });
      queryClient.invalidateQueries({ queryKey: ['purchaseDashboard'] });
      if (res.warnings && res.warnings.length > 0) {
        setDuplicateWarnings(res.warnings);
      } else {
        setCreateModalOpen(false);
        setDuplicateWarnings([]);
      }
      alert('Vendor successfully registered!');
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createVendorMutation.mutate(formData);
  };

  return (
    <div className="space-y-4">
      {/* HEADER & CONTROLS */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-3.5 border border-slate-200 shadow-xs">
        <div className="flex items-center space-x-2 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Search vendors by name, code, contact, GSTIN, phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-8 pr-3 py-1.5 border border-slate-300 rounded-none focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="flex items-center space-x-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs p-1.5 border border-slate-300 rounded-none bg-white font-medium"
          >
            <option value="">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
            <option value="BLOCKED">Blocked</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs p-1.5 border border-slate-300 rounded-none bg-white font-medium"
          >
            <option value="">All Categories</option>
            <option value="RAW_MATERIAL">Raw Material</option>
            <option value="PACKAGING">Packaging</option>
            <option value="CONSUMABLES">Consumables</option>
            <option value="EQUIPMENT">Equipment</option>
            <option value="SERVICES">Services</option>
          </select>

          <button
            onClick={() => {
              setDuplicateWarnings([]);
              setCreateModalOpen(true);
            }}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-none transition-colors shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Vendor</span>
          </button>
        </div>
      </div>

      {/* VENDOR TABLE */}
      <div className="bg-white border border-slate-200 overflow-x-auto shadow-xs">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
              <th className="py-2.5 px-3">Vendor Code</th>
              <th className="py-2.5 px-3">Vendor / Company Name</th>
              <th className="py-2.5 px-3">Type & Category</th>
              <th className="py-2.5 px-3">Contact Person</th>
              <th className="py-2.5 px-3">Phone & GSTIN</th>
              <th className="py-2.5 px-3">Payment Terms</th>
              <th className="py-2.5 px-3 text-center">Catalog Products</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading ? (
              <tr><td colSpan={9} className="py-8 text-center text-slate-400">Loading vendors...</td></tr>
            ) : vendors.length === 0 ? (
              <tr><td colSpan={9} className="py-8 text-center text-slate-400">No vendors found matching criteria.</td></tr>
            ) : (
              vendors.map((v: any) => (
                <tr key={v.id} className="hover:bg-slate-50/50">
                  <td className="py-2.5 px-3 font-mono font-bold text-blue-600">
                    {v.supplierCode || v.vendorCode}
                  </td>
                  <td className="py-2.5 px-3 font-bold text-slate-900">
                    <button
                      onClick={() => setSelectedVendorId(v.id)}
                      className="hover:underline text-left text-blue-800"
                    >
                      {v.name}
                    </button>
                    {v.city && <div className="text-[10px] text-slate-400">{v.city}, {v.state}</div>}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="font-semibold text-slate-700">{v.vendorType}</span>
                    <div className="text-[10px] text-slate-400">{v.vendorCategory}</div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-800">{v.contactPerson || 'N/A'}</div>
                    <div className="text-[10px] text-slate-400">{v.designation}</div>
                  </td>
                  <td className="py-2.5 px-3 font-mono">
                    <div className="text-slate-900">{v.phone}</div>
                    <div className="text-[10px] text-slate-500">{v.gstin || 'Unregistered'}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">
                    {v.paymentTerms} <span className="text-[10px] text-slate-400">({v.creditPeriod || 30}d)</span>
                  </td>
                  <td className="py-2.5 px-3 text-center font-bold text-slate-900">
                    {v._count?.VendorProduct || 0}
                  </td>
                  <td className="py-2.5 px-3"><StatusBadge status={v.status} /></td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => setSelectedVendorId(v.id)}
                      className="inline-flex items-center space-x-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold border border-slate-300 text-[10px]"
                    >
                      <Eye className="w-3 h-3" />
                      <span>View Profile</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* VENDOR DETAIL MODAL */}
      {selectedVendorId && (
        <VendorDetailModal
          vendorId={selectedVendorId}
          onClose={() => setSelectedVendorId(null)}
          onOpenAddProduct={(id) => {
            setSelectedVendorId(null);
            setMapProductVendorId(id);
          }}
        />
      )}

      {/* CREATE NEW VENDOR MODAL */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-white border border-slate-300 max-w-4xl w-full my-6 shadow-2xl p-6 max-h-[90vh] overflow-y-auto space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Register New Vendor</h3>
                <p className="text-xs text-slate-500">Add complete vendor profile, tax details, and banking information.</p>
              </div>
              <button onClick={() => setCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            {duplicateWarnings.length > 0 && (
              <div className="p-3 bg-amber-50 border border-amber-300 text-amber-900 text-xs space-y-1">
                <div className="font-bold flex items-center space-x-1.5">
                  <AlertTriangle className="w-4 h-4 text-amber-600" />
                  <span>Duplicate Warnings Detected:</span>
                </div>
                {duplicateWarnings.map((w, idx) => (
                  <p key={idx} className="text-[11px] pl-5">• {w}</p>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5 text-xs">
              {/* SECTION A: BASIC INFORMATION */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-800 bg-slate-50 p-2 border border-slate-200 uppercase tracking-wider text-[11px]">
                  A. Basic Company Information
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-2">
                    <label className="block text-slate-700 font-semibold mb-1">Vendor / Company Name *</label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. Apex Industrial Chemicals Ltd"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full p-2 border border-slate-300 font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Vendor Type</label>
                    <select
                      value={formData.vendorType}
                      onChange={(e) => setFormData({ ...formData, vendorType: e.target.value })}
                      className="w-full p-2 border border-slate-300 bg-white"
                    >
                      <option value="MANUFACTURER">Manufacturer</option>
                      <option value="DISTRIBUTOR">Distributor</option>
                      <option value="WHOLESALER">Wholesaler</option>
                      <option value="IMPORTER">Importer</option>
                      <option value="SERVICE_PROVIDER">Service Provider</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Category</label>
                    <select
                      value={formData.vendorCategory}
                      onChange={(e) => setFormData({ ...formData, vendorCategory: e.target.value })}
                      className="w-full p-2 border border-slate-300 bg-white"
                    >
                      <option value="RAW_MATERIAL">Raw Material</option>
                      <option value="PACKAGING">Packaging</option>
                      <option value="CONSUMABLES">Consumables</option>
                      <option value="EQUIPMENT">Equipment</option>
                      <option value="SERVICES">Services</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Contact Person Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Rajesh Patil"
                      value={formData.contactPerson}
                      onChange={(e) => setFormData({ ...formData, contactPerson: e.target.value })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Designation</label>
                    <input
                      type="text"
                      placeholder="e.g. Sales Director"
                      value={formData.designation}
                      onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Mobile / Phone Number *</label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. 9820011223"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      className="w-full p-2 border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">WhatsApp Number</label>
                    <input
                      type="text"
                      placeholder="Leave empty if same as mobile"
                      value={formData.whatsapp}
                      onChange={(e) => setFormData({ ...formData, whatsapp: e.target.value })}
                      className="w-full p-2 border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Email Address</label>
                    <input
                      type="email"
                      placeholder="vendor@company.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-slate-700 font-semibold mb-1">Website URL</label>
                    <input
                      type="url"
                      placeholder="https://company.com"
                      value={formData.website}
                      onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION B: ADDRESS */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-800 bg-slate-50 p-2 border border-slate-200 uppercase tracking-wider text-[11px]">
                  B. Address Details
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="md:col-span-3">
                    <label className="block text-slate-700 font-semibold mb-1">Billing / Registered Address *</label>
                    <input
                      required
                      type="text"
                      placeholder="Plot/Survey No, Industrial Area, Street"
                      value={formData.address}
                      onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">City</label>
                    <input
                      type="text"
                      placeholder="e.g. Pune"
                      value={formData.city}
                      onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">State *</label>
                    <input
                      required
                      type="text"
                      placeholder="e.g. Maharashtra"
                      value={formData.state}
                      onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Pincode</label>
                    <input
                      type="text"
                      placeholder="e.g. 411026"
                      value={formData.pincode}
                      onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                      className="w-full p-2 border border-slate-300 font-mono"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-slate-700 font-semibold mb-1">Shipping / Dispatch Address (Optional)</label>
                    <input
                      type="text"
                      placeholder="Leave empty if same as billing address"
                      value={formData.shippingAddress}
                      onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION C: TAX & BUSINESS */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-800 bg-slate-50 p-2 border border-slate-200 uppercase tracking-wider text-[11px]">
                  C. Tax & Business Details
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">GSTIN (15 Digits)</label>
                    <input
                      type="text"
                      placeholder="27ABCDE1234F1Z5"
                      value={formData.gstin}
                      onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                      className="w-full p-2 border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">PAN Number</label>
                    <input
                      type="text"
                      placeholder="ABCDE1234F"
                      value={formData.pan}
                      onChange={(e) => setFormData({ ...formData, pan: e.target.value.toUpperCase() })}
                      className="w-full p-2 border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">MSME Reg Number</label>
                    <input
                      type="text"
                      placeholder="UDYAM-MH-12-0012345"
                      value={formData.msmeNumber}
                      onChange={(e) => setFormData({ ...formData, msmeNumber: e.target.value })}
                      className="w-full p-2 border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Payment Terms</label>
                    <select
                      value={formData.paymentTerms}
                      onChange={(e) => setFormData({ ...formData, paymentTerms: e.target.value })}
                      className="w-full p-2 border border-slate-300 bg-white"
                    >
                      <option value="IMMEDIATE">Immediate / Advance</option>
                      <option value="NET_15">Net 15 Days</option>
                      <option value="NET_30">Net 30 Days</option>
                      <option value="NET_45">Net 45 Days</option>
                      <option value="NET_60">Net 60 Days</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Credit Period (Days)</label>
                    <input
                      type="number"
                      value={formData.creditPeriod}
                      onChange={(e) => setFormData({ ...formData, creditPeriod: Number(e.target.value) })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                </div>
              </div>

              {/* SECTION D: BANK DETAILS */}
              <div className="space-y-3">
                <h4 className="font-bold text-slate-800 bg-slate-50 p-2 border border-slate-200 uppercase tracking-wider text-[11px]">
                  D. Settlement Bank Details
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Bank Name</label>
                    <input
                      type="text"
                      placeholder="e.g. HDFC Bank"
                      value={formData.bankName}
                      onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Account Holder Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Apex Industrial Chemicals Ltd"
                      value={formData.accountHolderName}
                      onChange={(e) => setFormData({ ...formData, accountHolderName: e.target.value })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Bank Account Number</label>
                    <input
                      type="text"
                      placeholder="e.g. 50200012345678"
                      value={formData.bankAccountNumber}
                      onChange={(e) => setFormData({ ...formData, bankAccountNumber: e.target.value })}
                      className="w-full p-2 border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">IFSC Code</label>
                    <input
                      type="text"
                      placeholder="e.g. HDFC0001234"
                      value={formData.bankIfsc}
                      onChange={(e) => setFormData({ ...formData, bankIfsc: e.target.value.toUpperCase() })}
                      className="w-full p-2 border border-slate-300 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Branch</label>
                    <input
                      type="text"
                      placeholder="e.g. Andheri East"
                      value={formData.bankBranch}
                      onChange={(e) => setFormData({ ...formData, bankBranch: e.target.value })}
                      className="w-full p-2 border border-slate-300"
                    />
                  </div>
                </div>
              </div>

              {/* MODAL ACTIONS */}
              <div className="flex justify-end space-x-2 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 font-semibold rounded-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createVendorMutation.isPending}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-none shadow-xs"
                >
                  {createVendorMutation.isPending ? 'Saving Vendor...' : 'Save & Register Vendor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

