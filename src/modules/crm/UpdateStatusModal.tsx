import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { Lead } from './types';

interface UpdateStatusModalProps {
  isOpen: boolean;
  onClose: () => void;
  lead: Lead | null;
  onSuccess: (updated: Lead) => void;
}

export const UpdateStatusModal: React.FC<UpdateStatusModalProps> = ({
  isOpen,
  onClose,
  lead,
  onSuccess
}) => {
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<string>('CONTACTED');
  const [lostReason, setLostReason] = useState<string>('Budget Issue');
  const [lostRemarks, setLostRemarks] = useState<string>('');

  React.useEffect(() => {
    if (lead) {
      setStatus(lead.status === 'NEW' ? 'CONTACTED' : lead.status);
      setLostReason('Budget Issue');
      setLostRemarks('');
    }
  }, [lead]);

  const updateStatusMutation = useMutation({
    mutationFn: (payload: { status: string; lostReason?: string; lostRemarks?: string }) =>
      api.patch(`/crm/leads/${lead?.id}/status`, payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['lead', lead?.id] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['leadMetrics'] });
      onSuccess(res.data.data);
      onClose();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to update status');
    }
  });

  if (!isOpen || !lead) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'CONVERTED') {
      alert('Lead cannot be directly marked as Converted here. Please use the "Convert to Order" action button.');
      return;
    }
    if (status === 'LOST' && !lostReason) {
      alert('Lost Reason is mandatory when marking a lead as Lost.');
      return;
    }

    updateStatusMutation.mutate({
      status,
      lostReason: status === 'LOST' ? lostReason : undefined,
      lostRemarks: status === 'LOST' ? lostRemarks : undefined
    });
  };

  const statusOptions = [
    { value: 'NEW', label: 'New Lead', desc: 'Created but not yet contacted' },
    { value: 'CONTACTED', label: 'Contacted', desc: 'Initial communication established' },
    { value: 'ONGOING', label: 'Ongoing Discussion', desc: 'Requirement discovery in progress' },
    { value: 'QUALIFIED', label: 'Qualified', desc: 'Requirements & budget confirmed' },
    { value: 'PROPOSAL_SENT', label: 'Proposal Sent', desc: 'Quotation/offer shared with client' },
    { value: 'NEGOTIATION', label: 'Commercial Negotiation', desc: 'Final pricing discussions' },
    { value: 'ON_HOLD', label: 'On Hold', desc: 'Client postponed evaluation temporarily' },
    { value: 'LOST', label: 'Mark as Lost', desc: 'Opportunity closed without conversion' }
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in-50 duration-200">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Update Lead Status</h2>
            <p className="text-xs text-slate-500">{lead.leadNumber} — {lead.companyName}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-2">Select New Status</label>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {statusOptions.map((opt) => (
                <label
                  key={opt.value}
                  className={`flex items-start space-x-3 p-2.5 rounded-xl border text-xs cursor-pointer transition-all ${
                    status === opt.value
                      ? opt.value === 'LOST'
                        ? 'border-rose-400 bg-rose-50/50'
                        : 'border-blue-500 bg-blue-50/50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="status"
                    value={opt.value}
                    checked={status === opt.value}
                    onChange={(e) => setStatus(e.target.value)}
                    className="mt-0.5 text-blue-600 focus:ring-blue-500"
                  />
                  <div className="flex-1">
                    <span className="font-bold text-slate-800">{opt.label}</span>
                    <p className="text-[11px] text-slate-500">{opt.desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Lost Details Section */}
          {status === 'LOST' && (
            <div className="p-3.5 bg-rose-50/70 border border-rose-200 rounded-xl space-y-3 animate-in fade-in-50">
              <div className="flex items-center space-x-2 text-rose-800 text-xs font-bold">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Lost Opportunity Details (Mandatory)</span>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-rose-900 mb-1">
                  Primary Lost Reason *
                </label>
                <select
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white border border-rose-300 rounded-lg focus:ring-2 focus:ring-rose-500/20"
                >
                  <option value="Budget Issue">Budget Issue / Price Too High</option>
                  <option value="Competitor Selected">Competitor Selected</option>
                  <option value="No Requirement">No Requirement / Wrong Inquiry</option>
                  <option value="Not Interested">Client Not Interested</option>
                  <option value="No Response">Client Unresponsive (Ghosted)</option>
                  <option value="Project Cancelled">Client's Project Cancelled</option>
                  <option value="Other">Other Reason</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-rose-900 mb-1">
                  Additional Remarks / Competitor Name
                </label>
                <input
                  type="text"
                  value={lostRemarks}
                  onChange={(e) => setLostRemarks(e.target.value)}
                  placeholder="e.g. Bought from XYZ machinery at 10% lower pricing"
                  className="w-full px-3 py-1.5 text-xs bg-white border border-rose-300 rounded-lg"
                />
              </div>
            </div>
          )}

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
              disabled={updateStatusMutation.isPending}
              className={`inline-flex items-center space-x-2 px-5 py-2 text-white text-xs font-semibold rounded-lg shadow-sm disabled:opacity-50 ${
                status === 'LOST'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {updateStatusMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Updating...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Confirm Status</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

