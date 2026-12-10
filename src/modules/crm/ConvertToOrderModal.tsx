import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, ShoppingBag, ArrowRight, CheckCircle2, Loader2, Building, DollarSign } from 'lucide-react';
import { api } from '../../services/api';
import { Lead } from './types';

interface ConvertToOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  onSuccess: (order: any) => void;
}

export const ConvertToOrderModal: React.FC<ConvertToOrderModalProps> = ({
  isOpen,
  onClose,
  lead,
  onSuccess
}) => {
  const queryClient = useQueryClient();

  const [actualOrderValue, setActualOrderValue] = useState<string>('');
  const [orderDescription, setOrderDescription] = useState<string>('');
  const [orderDate, setOrderDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState<string>(
    new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]
  );
  const [paymentTerms, setPaymentTerms] = useState<string>('30% Advance, 70% Before Dispatch');
  const [specialInstructions, setSpecialInstructions] = useState<string>('');
  const [deliveryAddress, setDeliveryAddress] = useState<string>('');
  const [billingAddress, setBillingAddress] = useState<string>('');

  const [convertedResult, setConvertedResult] = useState<any>(null);

  React.useEffect(() => {
    if (lead) {
      setActualOrderValue(String(lead.expectedOrderValue || lead.estimatedBudget || ''));
      setOrderDescription(
        lead.requirementDetails || `${lead.interestedIn || 'Equipment'} order for ${lead.companyName}`
      );
      setBillingAddress(lead.address || '');
      setDeliveryAddress(lead.address || '');
      setSpecialInstructions('Deliver with standard calibration certificates and user manual');
      setConvertedResult(null);
    }
  }, [lead]);

  const convertMutation = useMutation({
    mutationFn: (payload: any) => api.post(`/crm/leads/${lead?.id}/convert`, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['lead', lead?.id] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['leadMetrics'] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      setConvertedResult(res.data.data);
      onSuccess(res.data.data.order);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to convert lead to order');
    }
  });

  if (!isOpen || !lead) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!actualOrderValue || Number(actualOrderValue) <= 0) {
      alert('Please enter a valid Actual Order Value');
      return;
    }

    convertMutation.mutate({
      actualOrderValue: Number(actualOrderValue),
      orderDescription,
      orderDate,
      expectedDeliveryDate,
      paymentTerms,
      specialInstructions,
      deliveryAddress,
      billingAddress
    });
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in-50 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-blue-700 to-indigo-700 text-white flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-xs flex items-center justify-center text-white shadow-xs">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Convert Lead to Sales Order</h2>
              <p className="text-xs text-blue-100">{lead.leadNumber} — {lead.companyName}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success View if already converted */}
        {convertedResult ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">Lead Converted Successfully!</h3>
              <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
                Customer account and official Sales Order have been recorded in the database and linked.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 max-w-md mx-auto text-left space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Sales Order No:</span>
                <span className="font-bold text-blue-700">{convertedResult.order?.orderNumber}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500">Customer Account:</span>
                <span className="font-semibold text-slate-800">
                  {convertedResult.customer?.name} ({convertedResult.customer?.customerCode})
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500">Confirmed Order Value:</span>
                <span className="font-bold text-slate-900 font-mono">
                  ₹{Number(convertedResult.order?.grandTotal || 0).toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="pt-4 flex items-center justify-center space-x-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-sm"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
            {/* Pre-filled Lead Summary Banner */}
            <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-slate-500">Customer / Entity:</span>
                  <p className="font-bold text-slate-900 mt-0.5">{lead.companyName}</p>
                  <p className="text-[11px] text-slate-500">{lead.contactPerson} ({lead.mobile})</p>
                </div>
                <div className="text-right">
                  <span className="text-slate-500">Lead Expected Value:</span>
                  <p className="font-bold text-blue-800 font-mono text-sm">
                    ₹{Number(lead.expectedOrderValue || 0).toLocaleString('en-IN')}
                  </p>
                  <span className="text-[10px] text-blue-600 font-medium">Source: {lead.source}</span>
                </div>
              </div>

              {lead.products && lead.products.length > 0 && (
                <div className="pt-2 border-t border-blue-200/60 flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Transferred Products ({lead.products.length}):
                  </span>
                  <div className="flex flex-wrap gap-1.5 justify-end">
                    {lead.products.map((lp, idx) => (
                      <span
                        key={lp.id || `${lp.productId}-${lp.variantId || idx}`}
                        className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white text-blue-800 border border-blue-200 shadow-2xs"
                      >
                        {lp.product?.productCode} — {lp.product?.productName}{lp.variant?.packLabel ? ` (${lp.variant.packLabel})` : ''} × {Number(lp.quantity || 1)} {lp.unit || lp.product?.baseUnit || 'KG'}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Actual Confirmed Order Value (₹) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  value={actualOrderValue}
                  onChange={(e) => setActualOrderValue(e.target.value)}
                  placeholder="e.g. 4500000"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500/20 font-mono font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Order Date</label>
                <input
                  type="date"
                  required
                  value={orderDate}
                  onChange={(e) => setOrderDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expected Delivery Date</label>
                <input
                  type="date"
                  required
                  value={expectedDeliveryDate}
                  onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Payment Terms</label>
                <input
                  type="text"
                  value={paymentTerms}
                  onChange={(e) => setPaymentTerms(e.target.value)}
                  placeholder="e.g. 50% advance, balance on delivery"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Order Scope / Description</label>
                <input
                  type="text"
                  required
                  value={orderDescription}
                  onChange={(e) => setOrderDescription(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Delivery / Site Address</label>
                <input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Special Instructions</label>
                <input
                  type="text"
                  value={specialInstructions}
                  onChange={(e) => setSpecialInstructions(e.target.value)}
                  placeholder="Packaging specifications, delivery gate, engineer coordination..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-800 text-[11px] leading-relaxed">
              <span className="font-bold">Conversion Notice:</span> This action will link the lead to a new Customer account, create an official confirmed Sales Order, update the lead status to CONVERTED, and record complete audit trails. Subsequent invoices and stock issues are handled separately in their respective modules.
            </div>

            <div className="pt-3 flex items-center justify-end space-x-3 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={convertMutation.isPending}
                className="inline-flex items-center space-x-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-md shadow-blue-600/30 disabled:opacity-50"
              >
                {convertMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Converting to Order...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Confirm & Create Order</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

