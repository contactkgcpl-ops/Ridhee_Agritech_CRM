import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  X,
  Building2,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  Tag,
  ShoppingBag,
  RotateCcw,
  Clock,
  Plus,
  Edit2,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  DollarSign
} from 'lucide-react';
import { api } from '../../services/api';
import { StatusBadge } from '../../components/common/StatusBadge';

interface VendorDetailModalProps {
  vendorId: string;
  onClose: () => void;
  onOpenAddProduct?: (vendorId: string) => void;
}

export const VendorDetailModal: React.FC<VendorDetailModalProps> = ({
  vendorId,
  onClose,
  onOpenAddProduct
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'orders' | 'financials' | 'returns' | 'activity'>('overview');
  const [editPriceModal, setEditPriceModal] = useState<any>(null);
  const [newPrice, setNewPrice] = useState<number>(0);
  const [priceRemarks, setPriceRemarks] = useState('');

  const queryClient = useQueryClient();

  const { data: vendor, isLoading, refetch } = useQuery({
    queryKey: ['vendorDetail', vendorId],
    queryFn: async () => {
      const res = await api.get(`/purchase/vendors/${vendorId}`);
      return res.data.data;
    }
  });

  const updatePriceMutation = useMutation({
    mutationFn: async ({ id, price, remarks }: any) => {
      return (await api.put(`/purchase/vendor-products/${id}/price`, { price, remarks })).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['vendorDetail', vendorId] });
      queryClient.invalidateQueries({ queryKey: ['vendorProducts'] });
      setEditPriceModal(null);
      alert('Vendor price successfully updated and historical price recorded!');
    }
  });

  if (isLoading || !vendor) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
        <div className="bg-white p-8 border border-slate-300 text-center font-bold text-slate-700">
          Loading Vendor Profile...
        </div>
      </div>
    );
  }

  const fin = vendor.financialSummary || {};

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white border border-slate-300 max-w-5xl w-full my-8 shadow-2xl flex flex-col max-h-[90vh]">
        {/* MODAL HEADER */}
        <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-blue-700 text-white flex items-center justify-center font-bold text-sm">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-slate-900">{vendor.name}</h2>
                <span className="font-mono text-xs px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 font-semibold">
                  {vendor.supplierCode || vendor.vendorCode}
                </span>
                <StatusBadge status={vendor.status} />
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {vendor.vendorType} • {vendor.vendorCategory} • Rating: ★ {vendor.rating || 5.0}/5.0
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 6 TABS NAVIGATION */}
        <div className="flex border-b border-slate-200 bg-white text-xs font-semibold overflow-x-auto">
          <button
            onClick={() => setActiveTab('overview')}
            className={`py-3 px-4 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'overview' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveTab('products')}
            className={`py-3 px-4 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'products' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Products & Prices ({(vendor.vendorProducts || []).length})
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`py-3 px-4 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'orders' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Purchase History ({(vendor.purchaseOrders || []).length})
          </button>
          <button
            onClick={() => setActiveTab('financials')}
            className={`py-3 px-4 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'financials' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Financial Summary
          </button>
          <button
            onClick={() => setActiveTab('returns')}
            className={`py-3 px-4 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'returns' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Returns & Rejections ({(vendor.purchaseReturns || []).length})
          </button>
          <button
            onClick={() => setActiveTab('activity')}
            className={`py-3 px-4 border-b-2 transition-colors whitespace-nowrap ${
              activeTab === 'activity' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Activity Timeline ({(vendor.VendorActivity || []).length})
          </button>
        </div>

        {/* TAB CONTENTS */}
        <div className="flex-1 overflow-y-auto p-5 text-xs">
          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Contact Card */}
                <div className="border border-slate-200 p-4 space-y-3 bg-white shadow-xs">
                  <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-2">Primary Contact Information</h4>
                  <div className="space-y-2 text-slate-700">
                    <div>
                      <span className="text-slate-400 block text-[11px]">Contact Person:</span>
                      <strong className="text-slate-900">{vendor.contactPerson || 'N/A'}</strong> ({vendor.designation || 'Representative'})
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">Phone / Mobile:</span>
                      <strong>{vendor.phone}</strong> {vendor.whatsapp && `(WhatsApp: ${vendor.whatsapp})`}
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">Email Address:</span>
                      <strong>{vendor.email || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">Website:</span>
                      <a href={vendor.website} target="_blank" rel="noreferrer" className="text-blue-600 underline">
                        {vendor.website || 'N/A'}
                      </a>
                    </div>
                  </div>
                </div>

                {/* Tax & Business Card */}
                <div className="border border-slate-200 p-4 space-y-3 bg-white shadow-xs">
                  <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-2">Tax & Commercial Terms</h4>
                  <div className="space-y-2 text-slate-700">
                    <div>
                      <span className="text-slate-400 block text-[11px]">GSTIN Number:</span>
                      <strong className="font-mono text-slate-900">{vendor.gstin || 'Unregistered'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">PAN Number:</span>
                      <strong className="font-mono text-slate-900">{vendor.pan || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">MSME Registration #:</span>
                      <strong className="font-mono text-slate-900">{vendor.msmeNumber || 'N/A'}</strong>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[11px]">Payment Terms & Credit:</span>
                      <strong className="text-slate-900">{vendor.paymentTerms}</strong> ({vendor.creditPeriod || 30} days credit period)
                    </div>
                  </div>
                </div>
              </div>

              {/* Addresses Card */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 p-4 space-y-2 bg-white shadow-xs">
                  <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-2">Billing Address</h4>
                  <p className="text-slate-700 leading-relaxed">
                    {vendor.address}<br />
                    {vendor.city && `${vendor.city}, `}{vendor.state} - {vendor.pincode}<br />
                    {vendor.country}
                  </p>
                </div>
                <div className="border border-slate-200 p-4 space-y-2 bg-white shadow-xs">
                  <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-2">Shipping / Dispatch Address</h4>
                  <p className="text-slate-700 leading-relaxed">
                    {vendor.shippingAddress || vendor.address}<br />
                    {vendor.city && `${vendor.city}, `}{vendor.state} - {vendor.pincode}<br />
                    {vendor.country}
                  </p>
                </div>
              </div>

              {/* Bank Details Card */}
              <div className="border border-slate-200 p-4 space-y-2 bg-slate-50/75 shadow-xs">
                <h4 className="font-bold text-slate-900 border-b border-slate-200 pb-2">Settlement & Bank Details</h4>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div>
                    <span className="text-slate-400 block text-[11px]">Bank Name:</span>
                    <strong>{vendor.bankName || 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Account Holder:</span>
                    <strong>{vendor.accountHolderName || vendor.name}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Account Number:</span>
                    <strong className="font-mono">{vendor.bankAccountNumber ? `••••••••${vendor.bankAccountNumber.slice(-4)}` : 'N/A'}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">IFSC Code:</span>
                    <strong className="font-mono">{vendor.bankIfsc || 'N/A'}</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PRODUCTS & PRICES */}
          {activeTab === 'products' && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <p className="text-slate-500">Active catalog items and contract pricing for this vendor.</p>
                {onOpenAddProduct && (
                  <button
                    onClick={() => onOpenAddProduct(vendor.id)}
                    className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-none"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Map Product</span>
                  </button>
                )}
              </div>

              <div className="border border-slate-200 overflow-x-auto shadow-xs">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
                      <th className="py-2.5 px-3">Product Name</th>
                      <th className="py-2.5 px-3">SKU / Code</th>
                      <th className="py-2.5 px-3">Vendor Code</th>
                      <th className="py-2.5 px-3">Unit</th>
                      <th className="py-2.5 px-3 text-right">Contract Price</th>
                      <th className="py-2.5 px-3 text-right">Previous Price</th>
                      <th className="py-2.5 px-3">Lead Time</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(vendor.vendorProducts || []).length === 0 ? (
                      <tr><td colSpan={9} className="py-8 text-center text-slate-400">No products mapped to this vendor. Click "Map Product" to assign items.</td></tr>
                    ) : (
                      (vendor.vendorProducts || []).map((vp: any) => (
                        <tr key={vp.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 font-bold text-slate-900">{vp.productName}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-500">{vp.productCode}</td>
                          <td className="py-2.5 px-3 font-mono text-slate-600">{vp.vendorProductCode || 'N/A'}</td>
                          <td className="py-2.5 px-3">{vp.purchaseUnit}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-blue-700">₹{Number(vp.purchasePrice).toFixed(2)}</td>
                          <td className="py-2.5 px-3 text-right text-slate-400 font-mono">
                            {vp.previousPrice ? `₹${Number(vp.previousPrice).toFixed(2)}` : 'N/A'}
                          </td>
                          <td className="py-2.5 px-3 text-slate-600">{vp.leadTimeDays} days</td>
                          <td className="py-2.5 px-3"><StatusBadge status={vp.status} /></td>
                          <td className="py-2.5 px-3 text-right">
                            <button
                              onClick={() => {
                                setEditPriceModal(vp);
                                setNewPrice(Number(vp.purchasePrice));
                                setPriceRemarks('');
                              }}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold border border-slate-300 text-[10px]"
                            >
                              Update Price
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: PURCHASE HISTORY */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="border border-slate-200 overflow-x-auto shadow-xs">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
                      <th className="py-2.5 px-3">PO Number</th>
                      <th className="py-2.5 px-3">PO Date</th>
                      <th className="py-2.5 px-3">Delivery Date</th>
                      <th className="py-2.5 px-3">Line Items</th>
                      <th className="py-2.5 px-3 text-right">Grand Total (INR)</th>
                      <th className="py-2.5 px-3">Order Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(vendor.purchaseOrders || []).length === 0 ? (
                      <tr><td colSpan={6} className="py-8 text-center text-slate-400">No purchase orders issued to this vendor yet.</td></tr>
                    ) : (
                      (vendor.purchaseOrders || []).map((po: any) => (
                        <tr key={po.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 font-mono font-bold text-blue-600">{po.poNumber}</td>
                          <td className="py-2.5 px-3 text-slate-600">{new Date(po.poDate).toLocaleDateString()}</td>
                          <td className="py-2.5 px-3 text-slate-600">{new Date(po.deliveryDate).toLocaleDateString()}</td>
                          <td className="py-2.5 px-3">
                            {(po.items || []).map((it: any, idx: number) => (
                              <div key={idx} className="text-[11px]">
                                {it.productName || it.item?.name}: {it.quantity} {it.unit} (Recv: {it.receivedQuantity})
                              </div>
                            ))}
                          </td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900">₹{Number(po.grandTotal).toLocaleString()}</td>
                          <td className="py-2.5 px-3"><StatusBadge status={po.status} /></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: FINANCIAL SUMMARY */}
          {activeTab === 'financials' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-4 border border-slate-200 bg-white shadow-xs space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase">Total PO Value</span>
                  <div className="text-lg font-bold text-slate-900">₹{(fin.totalPOValue || 0).toLocaleString()}</div>
                  <span className="text-[10px] text-slate-500">Gross committed purchase orders</span>
                </div>
                <div className="p-4 border border-slate-200 bg-white shadow-xs space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase">Total Goods Received</span>
                  <div className="text-lg font-bold text-cyan-800">₹{(fin.totalGRNValue || 0).toLocaleString()}</div>
                  <span className="text-[10px] text-slate-500">Physical stock accepted into ledger</span>
                </div>
                <div className="p-4 border border-slate-200 bg-white shadow-xs space-y-1">
                  <span className="text-[11px] font-semibold text-slate-400 uppercase">Outstanding Refunds</span>
                  <div className="text-lg font-bold text-amber-700">₹{(fin.outstandingRefund || 0).toLocaleString()}</div>
                  <span className="text-[10px] text-slate-500">Pending settlement from returns</span>
                </div>
              </div>

              <div className="p-4 bg-blue-50/60 border border-blue-200 text-blue-900 space-y-2">
                <h4 className="font-bold flex items-center space-x-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600" />
                  <span>Strict ERP Accounting Distinction</span>
                </h4>
                <p className="text-[11px] leading-relaxed">
                  Total purchase value is never calculated by blindly summing Purchase Orders and Goods Receipts.
                  Committed Order Value: <strong>₹{(fin.totalPOValue || 0).toLocaleString()}</strong> |
                  Material Received Inward Value: <strong>₹{(fin.totalGRNValue || 0).toLocaleString()}</strong> |
                  Return Dispatched Value: <strong>₹{(fin.totalReturnValue || 0).toLocaleString()}</strong>.
                </p>
              </div>
            </div>
          )}

          {/* TAB 5: RETURNS & REJECTIONS */}
          {activeTab === 'returns' && (
            <div className="space-y-4">
              <div className="border border-slate-200 overflow-x-auto shadow-xs">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px]">
                      <th className="py-2.5 px-3">Return Number</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Reason</th>
                      <th className="py-2.5 px-3 text-right">Return Value</th>
                      <th className="py-2.5 px-3">Dispatch Status</th>
                      <th className="py-2.5 px-3">Refund Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(vendor.purchaseReturns || []).length === 0 ? (
                      <tr><td colSpan={6} className="py-8 text-center text-slate-400">No returns or rejected shipments recorded for this vendor.</td></tr>
                    ) : (
                      (vendor.purchaseReturns || []).map((ret: any) => (
                        <tr key={ret.id} className="hover:bg-slate-50/50">
                          <td className="py-2.5 px-3 font-mono font-bold text-rose-600">{ret.returnNumber}</td>
                          <td className="py-2.5 px-3 text-slate-600">{new Date(ret.returnDate).toLocaleDateString()}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800">{ret.returnReason}</td>
                          <td className="py-2.5 px-3 text-right font-bold text-slate-900">₹{Number(ret.totalReturnValue).toLocaleString()}</td>
                          <td className="py-2.5 px-3"><StatusBadge status={ret.status} /></td>
                          <td className="py-2.5 px-3"><StatusBadge status={ret.refundStatus} /></td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 6: ACTIVITY TIMELINE */}
          {activeTab === 'activity' && (
            <div className="space-y-3">
              {(vendor.VendorActivity || []).length === 0 ? (
                <div className="py-8 text-center text-slate-400">No activity logs recorded yet.</div>
              ) : (
                <div className="space-y-2 border-l-2 border-slate-200 pl-4">
                  {(vendor.VendorActivity || []).map((act: any) => (
                    <div key={act.id} className="relative space-y-0.5">
                      <div className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-blue-600"></div>
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-slate-900">{act.action}</span>
                        <span className="text-[10px] text-slate-400">{new Date(act.createdAt).toLocaleString()}</span>
                      </div>
                      <p className="text-slate-600 text-[11px]">{act.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="p-3 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 font-semibold rounded-none"
          >
            Close Profile
          </button>
        </div>
      </div>

      {/* UPDATE PRICE MODAL */}
      {editPriceModal && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="bg-white border border-slate-300 max-w-sm w-full p-4 space-y-3 shadow-xl">
            <h4 className="font-bold text-slate-900 border-b border-slate-200 pb-2">
              Update Vendor Price: {editPriceModal.productName}
            </h4>
            <div className="space-y-2">
              <div>
                <span className="text-slate-400 block text-[11px]">Current Contract Price:</span>
                <strong className="text-slate-900">₹{Number(editPriceModal.purchasePrice)}/{editPriceModal.purchaseUnit}</strong>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">New Price (INR) *</label>
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(Number(e.target.value))}
                  className="w-full p-1.5 border border-slate-300 font-bold"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Price Change Remarks *</label>
                <input
                  type="text"
                  placeholder="e.g. Raw material cost revision"
                  value={priceRemarks}
                  onChange={(e) => setPriceRemarks(e.target.value)}
                  className="w-full p-1.5 border border-slate-300 text-xs"
                />
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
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
                {updatePriceMutation.isPending ? 'Saving...' : 'Save & Preserve History'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

