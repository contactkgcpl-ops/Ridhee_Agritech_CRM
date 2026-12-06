import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ShoppingCart,
  ChevronDown,
  ChevronUp,
  Clock,
  Building2,
  CheckCircle2,
  Plus
} from 'lucide-react';
import { api } from '../../services/api';

interface StockShortageAlertsBannerProps {
  onViewFullScreen?: () => void;
}

export const StockShortageAlertsBanner: React.FC<StockShortageAlertsBannerProps> = ({ onViewFullScreen }) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState<any>(null);
  const [orderQty, setOrderQty] = useState<number>(0);
  const queryClient = useQueryClient();

  const { data: alerts = [], isLoading } = useQuery({
    queryKey: ['stockShortageAlerts'],
    queryFn: async () => {
      const res = await api.get('/purchase/stock-alerts');
      return res.data.data || [];
    },
    refetchInterval: 30000 // Refresh every 30s
  });

  const createReqMutation = useMutation({
    mutationFn: async (data: any) => {
      return (await api.post('/purchase/requisitions/from-shortage', data)).data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['purchaseRequisitions'] });
      queryClient.invalidateQueries({ queryKey: ['stockShortageAlerts'] });
      setSelectedAlert(null);
      alert('Purchase Requisition successfully generated from shortage alert!');
    }
  });

  if (isLoading || alerts.length === 0) return null;

  return (
    <div className="bg-amber-50 border border-amber-200 rounded-none p-4 shadow-xs text-xs">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-none bg-amber-600 text-white flex items-center justify-center font-bold">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-amber-900 text-sm">
              Material Shortage & Low Stock Alerts ({alerts.length} Items Flagged)
            </h3>
            <p className="text-amber-700 mt-0.5">
              Available stock is insufficient for active sales orders or below safe reorder thresholds.
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2">
          {onViewFullScreen && (
            <button
              onClick={onViewFullScreen}
              className="flex items-center space-x-1 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-none transition-colors"
            >
              <span>Open Full MRP Screen</span>
            </button>
          )}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center space-x-1 px-3 py-1.5 bg-amber-200 hover:bg-amber-300 text-amber-900 font-semibold rounded-none transition-colors"
          >
            <span>{isExpanded ? 'Hide Details' : `Review ${alerts.length} Shortages`}</span>
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="mt-4 pt-3 border-t border-amber-200 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {alerts.map((al: any) => (
              <div key={al.itemId} className="bg-white p-3 border border-amber-200 rounded-none shadow-xs space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <h4 className="font-bold text-slate-900">{al.itemName}</h4>
                    <span className="font-mono text-[10px] text-slate-500">{al.itemCode} • {al.category}</span>
                  </div>
                  <span className="px-2 py-0.5 bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                    Short: {al.shortageQuantity} {al.unit}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[10px] bg-slate-50 p-2 border border-slate-100">
                  <div>
                    <span className="text-slate-400 block">Physical</span>
                    <strong className="text-slate-800">{al.physicalStock} {al.unit}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Reserved</span>
                    <strong className="text-amber-700">{al.reservedStock} {al.unit}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block">Available</span>
                    <strong className="text-emerald-700">{al.availableStock} {al.unit}</strong>
                  </div>
                </div>

                {al.suggestedVendors && al.suggestedVendors.length > 0 && (
                  <div className="text-[10px] text-slate-600">
                    <span className="text-slate-400 block">Lowest Vendor:</span>
                    <strong>{al.suggestedVendors[0].vendorName}</strong> @ ₹{al.suggestedVendors[0].price}/{al.unit} ({al.suggestedVendors[0].leadTimeDays}d lead)
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    onClick={() => {
                      setSelectedAlert(al);
                      setOrderQty(al.suggestedPurchaseQty);
                    }}
                    className="flex items-center space-x-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[10px] rounded-none transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Create Requisition</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL TO CONFIRM SHORTAGE REQUISITION */}
      {selectedAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-none border border-slate-300 max-w-md w-full p-5 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-200 pb-2">
              <h3 className="font-bold text-slate-900 text-sm">Issue Shortage Requisition</h3>
              <button onClick={() => setSelectedAlert(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="space-y-2 text-xs">
              <div>
                <span className="text-slate-500">Material:</span>
                <p className="font-bold text-slate-900">{selectedAlert.itemName} ({selectedAlert.itemCode})</p>
              </div>
              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-2 border border-slate-200">
                <div>
                  <span className="text-slate-500 block">Shortage Qty:</span>
                  <strong className="text-rose-600">{selectedAlert.shortageQuantity} {selectedAlert.unit}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Reorder Level:</span>
                  <strong>{selectedAlert.reorderLevel} {selectedAlert.unit}</strong>
                </div>
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Requisition Quantity ({selectedAlert.unit}) *</label>
                <input
                  type="number"
                  value={orderQty}
                  onChange={(e) => setOrderQty(Number(e.target.value))}
                  className="w-full p-2 border border-slate-300 rounded-none font-bold text-slate-900"
                />
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setSelectedAlert(null)}
                className="px-3 py-1.5 border border-slate-300 text-slate-700 font-semibold rounded-none"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={createReqMutation.isPending}
                onClick={() => {
                  createReqMutation.mutate({
                    itemId: selectedAlert.itemId,
                    suggestedPurchaseQty: orderQty,
                    priority: 'HIGH'
                  });
                }}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-none"
              >
                {createReqMutation.isPending ? 'Submitting...' : 'Confirm Requisition'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

