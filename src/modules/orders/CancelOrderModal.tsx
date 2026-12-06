import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, AlertTriangle, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { SalesOrder } from './types';

interface CancelOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  order: SalesOrder | null;
  onSuccess?: () => void;
}

export const CancelOrderModal: React.FC<CancelOrderModalProps> = ({
  isOpen,
  onClose,
  order,
  onSuccess
}) => {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');

  const mutation = useMutation({
    mutationFn: () => api.post(`/orders/${order?.id}/cancel`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', order?.id] });
      queryClient.invalidateQueries({ queryKey: ['orderMetrics'] });
      onClose();
      if (onSuccess) onSuccess();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to cancel order');
    }
  });

  if (!isOpen || !order) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      alert('Please enter a cancellation reason.');
      return;
    }
    mutation.mutate();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
      <div className="bg-white border border-slate-200 shadow-2xl w-full max-w-md rounded-none overflow-hidden animate-in fade-in-50 duration-200">
        <div className="px-5 py-3.5 bg-rose-700 text-white flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-5 h-5 text-amber-300" />
            <h3 className="font-bold text-sm tracking-tight">Cancel Sales Order</h3>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-white/20 text-white rounded-none">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="bg-rose-50 border border-rose-200 p-3 text-xs space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-600 font-medium">Order Number:</span>
              <span className="font-bold font-mono text-slate-800">{order.orderNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 font-medium">Customer:</span>
              <span className="font-semibold text-slate-800">{order.customer?.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600 font-medium">Value:</span>
              <span className="font-bold text-rose-700">₹{Number(order.grandTotal).toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Cancellation Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              rows={3}
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Customer cancelled requirement, pricing dispute, lead dropped..."
              className="w-full text-xs p-2.5 border border-slate-300 rounded-none focus:outline-none focus:border-rose-500"
            />
          </div>

          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={mutation.isPending}
              className="px-3.5 py-1.5 border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 rounded-none"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={mutation.isPending}
              className="px-4 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 flex items-center space-x-1.5 rounded-none shadow-xs"
            >
              {mutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Confirm Order Cancellation</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
