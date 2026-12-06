import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, CheckCircle, XCircle, AlertCircle, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { SalesOrder } from './types';

interface ApproveRejectModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: SalesOrder | null;
  mode: 'APPROVE' | 'REJECT';
  onSuccess?: () => void;
}

export const ApproveRejectModal: React.FC<ApproveRejectModalProps> = ({
  isOpen,
  onClose,
  order,
  mode,
  onSuccess
}) => {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: () => {
      if (mode === 'APPROVE') {
        return api.post(`/orders/${order?.id}/approve`);
      } else {
        return api.post(`/orders/${order?.id}/reject`, { reason });
      }
    },
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', order?.id] });
      queryClient.invalidateQueries({ queryKey: ['orderMetrics'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryProducts'] });
      queryClient.invalidateQueries({ queryKey: ['inventoryDashboard'] });
      queryClient.invalidateQueries({ queryKey: ['ordersForDispatch'] });
      const stockCheck = res?.data?.data?.stockCheck;
      if (mode === 'APPROVE' && stockCheck && !stockCheck.allInStock && stockCheck.shortages?.length > 0) {
        const msg = stockCheck.shortages
          .map((s: any) => `• ${s.productName}: Need ${s.required} ${s.unit}, Available ${s.available} ${s.unit}`)
          .join('\n');
        alert(`Order Approved! Note — Stock Shortage detected for:\n${msg}\n\nPlease purchase/inward stock before dispatch.`);
      }
      onClose();
      if (onSuccess) onSuccess();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || `Failed to ${mode.toLowerCase()} order`);
    }
  });

  if (!isOpen || !order) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'REJECT' && !reason.trim()) {
      alert('Please provide a reason for rejection.');
      return;
    }
    mutation.mutate();
  };

  const isApprove = mode === 'APPROVE';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white border border-slate-200 shadow-2xl w-full max-w-md rounded-none overflow-hidden animate-in fade-in-50 duration-200">
        <div
          className={`px-5 py-3.5 flex items-center justify-between text-white ${
            isApprove ? 'bg-blue-600' : 'bg-rose-600'
          }`}
        >
          <div className="flex items-center space-x-2">
            {isApprove ? <CheckCircle className="w-5 h-5" /> : <XCircle className="w-5 h-5" />}
            <h3 className="font-bold text-sm tracking-tight">
              {isApprove ? 'Approve Sales Order' : 'Reject Sales Order'}
            </h3>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/20 text-white rounded-none">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Order Number:</span>
              <span className="font-bold font-mono text-slate-800">{order.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Customer:</span>
              <span className="font-semibold text-slate-800">{order.customer?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">Grand Total:</span>
              <span className="font-bold text-emerald-700">₹{Number(order.grandTotal).toLocaleString('en-IN')}</span>
            </div>
          </div>

          {isApprove ? (
            <p className="text-xs text-slate-600">
              Are you sure you want to approve this order? Once approved, the order will advance to 
              <span className="font-bold text-blue-700"> APPROVED</span> status and proceed to production planning and dispatch.
            </p>
          ) : (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Rejection Reason <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Specify the reason why this order is rejected..."
                className="w-full text-xs p-2.5 border border-slate-300 rounded-none focus:outline-none focus:border-rose-500"
              />
            </div>
          )}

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
              className={`px-4 py-1.5 text-xs font-bold text-white flex items-center space-x-1.5 rounded-none shadow-xs ${
                isApprove
                  ? 'bg-blue-600 hover:bg-blue-700'
                  : 'bg-rose-600 hover:bg-rose-700'
              }`}
            >
              {mutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{isApprove ? 'Confirm Approval' : 'Confirm Rejection'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
