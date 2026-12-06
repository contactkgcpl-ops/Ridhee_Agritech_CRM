import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, DollarSign, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { SalesOrder } from './types';

interface RecordPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: SalesOrder | null;
  onSuccess?: () => void;
}

export const RecordPaymentModal: React.FC<RecordPaymentModalProps> = ({
  isOpen,
  onClose,
  order,
  onSuccess
}) => {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState('BANK_TRANSFER');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [remarks, setRemarks] = useState('');

  React.useEffect(() => {
    if (order) {
      const remaining = Number(order.remainingAmount || 0);
      setAmount(remaining > 0 ? String(remaining) : '');
      setReferenceNumber('');
      setRemarks('');
    }
  }, [order]);

  const mutation = useMutation({
    mutationFn: () =>
      api.post(`/orders/${order?.id}/payments`, {
        amount: Number(amount),
        paymentMode,
        referenceNumber,
        remarks
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', order?.id] });
      queryClient.invalidateQueries({ queryKey: ['orderMetrics'] });
      onClose();
      if (onSuccess) onSuccess();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to record payment');
    }
  });

  if (!isOpen || !order) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(amount);
    if (isNaN(num) || num <= 0) {
      alert('Please enter a valid payment amount greater than zero.');
      return;
    }
    mutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white border border-slate-200 shadow-2xl w-full max-w-md rounded-none overflow-hidden animate-in fade-in-50 duration-200">
        <div className="px-5 py-3.5 bg-emerald-700 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <DollarSign className="w-5 h-5 text-emerald-200" />
            <h3 className="font-bold text-sm tracking-tight">Record Order Payment</h3>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/20 text-white rounded-none">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="bg-emerald-50/60 border border-emerald-200 p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-600 font-medium">Order Number:</span>
              <span className="font-bold font-mono text-slate-800">{order.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 font-medium">Grand Total:</span>
              <span className="font-bold text-slate-800">₹{Number(order.grandTotal).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 font-medium">Already Paid:</span>
              <span className="font-semibold text-emerald-700">₹{Number(order.paidAmount || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between pt-1 border-t border-emerald-200">
              <span className="text-slate-700 font-bold">Remaining Balance:</span>
              <span className="font-bold text-rose-700">₹{Number(order.remainingAmount || 0).toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Payment Amount (₹) <span className="text-rose-500">*</span>
            </label>
            <input
              type="number"
              step="any"
              required
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="e.g. 50000"
              className="w-full text-xs p-2 border border-slate-300 rounded-none focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Payment Mode</label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value)}
              className="w-full text-xs p-2 border border-slate-300 rounded-none bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="BANK_TRANSFER">Bank Transfer / NEFT / RTGS</option>
              <option value="UPI">UPI / QR Code</option>
              <option value="CHEQUE">Cheque / Demand Draft</option>
              <option value="CASH">Cash</option>
              <option value="CREDIT_CARD">Credit / Debit Card</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Transaction / Reference Number</label>
            <input
              type="text"
              value={referenceNumber}
              onChange={(e) => setReferenceNumber(e.target.value)}
              placeholder="UTR number, cheque number, or transaction ID"
              className="w-full text-xs p-2 border border-slate-300 rounded-none focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Notes / Remarks</label>
            <input
              type="text"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Optional payment notes"
              className="w-full text-xs p-2 border border-slate-300 rounded-none focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="px-3.5 py-1.5 border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-none"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="px-4 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 flex items-center space-x-1.5 rounded-none shadow-xs"
            >
              {mutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Save Payment Record</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
