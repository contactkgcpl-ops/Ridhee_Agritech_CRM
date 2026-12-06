import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, CheckCircle, Calendar, Plus, Loader2 } from 'lucide-react';
import { api } from '../../services/api';
import { LeadFollowUp, Assignee } from './types';

interface CompleteFollowUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  followUp: LeadFollowUp | null;
  assignees: Assignee[];
  onSuccess?: () => void;
}

export const CompleteFollowUpModal: React.FC<CompleteFollowUpModalProps> = ({
  isOpen,
  onClose,
  followUp,
  assignees,
  onSuccess
}) => {
  const queryClient = useQueryClient();

  const [discussionSummary, setDiscussionSummary] = useState('');
  const [customerResponse, setCustomerResponse] = useState('');
  const [nextAction, setNextAction] = useState('');
  const [nextFollowUpRequired, setNextFollowUpRequired] = useState(false);

  // Next follow-up fields
  const nextWeekStr = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];
  const [nextDate, setNextDate] = useState(nextWeekStr);
  const [nextTime, setNextTime] = useState('11:00 AM');
  const [nextType, setNextType] = useState('PHONE_CALL');
  const [nextPurpose, setNextPurpose] = useState('');
  const [nextNotes, setNextNotes] = useState('');

  React.useEffect(() => {
    if (followUp) {
      setDiscussionSummary('');
      setCustomerResponse('');
      setNextAction('');
      setNextFollowUpRequired(false);
      setNextPurpose('');
      setNextNotes('');
    }
  }, [followUp]);

  const completeMutation = useMutation({
    mutationFn: (payload: any) =>
      api.patch(`/crm/follow-ups/${followUp?.id}/complete`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['followUps'] });
      queryClient.invalidateQueries({ queryKey: ['lead', followUp?.leadId] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      if (onSuccess) onSuccess();
      onClose();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to complete follow-up');
    }
  });

  if (!isOpen || !followUp) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!discussionSummary.trim()) {
      alert('Discussion Summary is required');
      return;
    }

    const payload: any = {
      discussionSummary: discussionSummary.trim(),
      customerResponse: customerResponse.trim() || undefined,
      nextAction: nextAction.trim() || undefined,
      nextFollowUpRequired
    };

    if (nextFollowUpRequired) {
      if (!nextDate || !nextTime) {
        alert('Next Follow-up Date and Time are required');
        return;
      }
      payload.nextFollowUp = {
        scheduledDate: nextDate,
        scheduledTime: nextTime,
        followUpType: nextType,
        purpose: nextPurpose || nextAction || 'Next Follow-up',
        notes: nextNotes
      };
    }

    completeMutation.mutate(payload);
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in fade-in-50 duration-200">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white">
              <CheckCircle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Mark Follow-up as Completed</h2>
              <p className="text-xs text-slate-500">
                {followUp.lead?.companyName || 'Lead'} — {followUp.followUpNumber}
              </p>
            </div>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Discussion Summary <span className="text-rose-500">*</span>
            </label>
            <textarea
              required
              rows={3}
              value={discussionSummary}
              onChange={(e) => setDiscussionSummary(e.target.value)}
              placeholder="What was discussed with the client? What did they confirm or ask for?"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Response / Sentiment</label>
              <select
                value={customerResponse}
                onChange={(e) => setCustomerResponse(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="">Select Response...</option>
                <option value="Very Positive / Ready to Purchase">Very Positive / Ready to Purchase</option>
                <option value="Interested, Reviewing Specs">Interested, Reviewing Specs</option>
                <option value="Price Sensitive, Asking Discount">Price Sensitive, Asking Discount</option>
                <option value="Evaluating Competitors">Evaluating Competitors</option>
                <option value="Postponed Decision">Postponed Decision</option>
                <option value="Unfavorable / Not Interested">Unfavorable / Not Interested</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Next Action Required</label>
              <input
                type="text"
                value={nextAction}
                onChange={(e) => setNextAction(e.target.value)}
                placeholder="e.g. Share revised proforma, send drawing"
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {/* Next Follow-up Toggle */}
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-slate-800">Is Another Follow-up Required?</span>
                <p className="text-[11px] text-slate-500">Continue conversation flow with a future scheduled follow-up</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={nextFollowUpRequired}
                  onChange={(e) => setNextFollowUpRequired(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-9 h-5 bg-slate-300 peer-focus:outline-hidden rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-600"></div>
              </label>
            </div>

            {nextFollowUpRequired && (
              <div className="pt-3 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-in fade-in-50">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Next Date *</label>
                  <input
                    type="date"
                    required
                    value={nextDate}
                    onChange={(e) => setNextDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Next Time *</label>
                  <input
                    type="text"
                    required
                    value={nextTime}
                    onChange={(e) => setNextTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Type</label>
                  <select
                    value={nextType}
                    onChange={(e) => setNextType(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="PHONE_CALL">Phone Call</option>
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="EMAIL">Email</option>
                    <option value="MEETING">Meeting</option>
                    <option value="VIDEO_CALL">Video Call</option>
                    <option value="SITE_VISIT">Site Visit</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">Purpose</label>
                  <input
                    type="text"
                    value={nextPurpose}
                    onChange={(e) => setNextPurpose(e.target.value)}
                    placeholder="Agenda for next follow-up"
                    className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
            )}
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
              disabled={completeMutation.isPending}
              className="inline-flex items-center space-x-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-sm disabled:opacity-50"
            >
              {completeMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Completing...</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>Mark as Completed</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

