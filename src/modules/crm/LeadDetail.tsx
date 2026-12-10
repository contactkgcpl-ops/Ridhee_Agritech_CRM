import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Clock,
  DollarSign,
  Tag,
  Edit,
  RefreshCw,
  PhoneCall,
  ShoppingBag,
  XCircle,
  RotateCcw,
  MessageSquare,
  FileText,
  Send,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  Loader2,
  Users,
  Package,
  Layers
} from 'lucide-react';
import { api } from '../../services/api';
import { Lead, Assignee } from './types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { EditLeadModal } from './EditLeadModal';
import { UpdateStatusModal } from './UpdateStatusModal';
import { ScheduleFollowUpModal } from './ScheduleFollowUpModal';
import { CreateOrderModal } from '../orders/CreateOrderModal';

interface LeadDetailProps {
  leadId: string;
  onBack: () => void;
  assignees: Assignee[];
}

export const LeadDetail: React.FC<LeadDetailProps> = ({
  leadId,
  onBack,
  assignees
}) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'followups'>('overview');

  // Modals state
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [followUpModalOpen, setFollowUpModalOpen] = useState(false);
  const [convertModalOpen, setConvertModalOpen] = useState(false);

  // Quick note state
  const [noteText, setNoteText] = useState('');

  // Fetch full lead details
  const { data: lead, isLoading, refetch } = useQuery<Lead>({
    queryKey: ['lead', leadId],
    queryFn: async () => {
      const res = await api.get(`/crm/leads/${leadId}`);
      return res.data.data;
    }
  });

  // Add Note Mutation
  const addNoteMutation = useMutation({
    mutationFn: (text: string) => api.post(`/crm/leads/${leadId}/notes`, { note: text }),
    onSuccess: () => {
      setNoteText('');
      refetch();
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to add note');
    }
  });

  // Reopen Lead Mutation
  const reopenMutation = useMutation({
    mutationFn: () =>
      api.patch(`/crm/leads/${leadId}/reopen`, {
        remarks: 'Lead reopened by user for renewed business opportunity'
      }),
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['leadMetrics'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to reopen lead');
    }
  });

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin mx-auto text-blue-600 mb-3" />
        <p className="text-xs font-semibold">Loading lead profile...</p>
      </div>
    );
  }

  if (!lead) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <h3 className="text-sm font-bold text-slate-800">Lead Not Found</h3>
        <button
          onClick={onBack}
          className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg text-xs font-semibold"
        >
          Back to Leads
        </button>
      </div>
    );
  }

  const isConverted = lead.status === 'CONVERTED';
  const isLost = lead.status === 'LOST';

  return (
    <div className="space-y-6">
      {/* 1. BREADCRUMB & TOP HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs text-slate-500 mb-1">
            <button onClick={onBack} className="hover:text-blue-600 flex items-center space-x-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Leads</span>
            </button>
            <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
            <span className="font-mono text-slate-700 font-semibold">{lead.leadNumber}</span>
          </div>
          <div className="flex items-center space-x-3">
            <h1 className="text-xl font-bold text-slate-900">{lead.companyName}</h1>
            <StatusBadge status={lead.status} />
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                lead.priority === 'HIGH'
                  ? 'bg-rose-100 text-rose-700 border border-rose-200'
                  : lead.priority === 'MEDIUM'
                  ? 'bg-amber-100 text-amber-700 border border-amber-200'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              {lead.priority} Priority
            </span>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {!isConverted && !isLost && (
            <>
              <button
                onClick={() => setEditModalOpen(true)}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors shadow-2xs"
              >
                <Edit className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>

              <button
                onClick={() => setStatusModalOpen(true)}
                className="inline-flex items-center space-x-1.5 px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors shadow-2xs"
              >
                <RefreshCw className="w-3.5 h-3.5 text-blue-600" />
                <span>Change Status</span>
              </button>

              <button
                onClick={() => setFollowUpModalOpen(true)}
                className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-700 text-xs font-semibold rounded-xl transition-colors"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Schedule Follow-up</span>
              </button>

              <button
                onClick={() => setConvertModalOpen(true)}
                className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm shadow-emerald-600/30 transition-colors"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Convert to Order</span>
              </button>
            </>
          )}

          {isLost && (
            <button
              onClick={() => reopenMutation.mutate()}
              disabled={reopenMutation.isPending}
              className="inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reopen Lost Lead</span>
            </button>
          )}

          {isConverted && lead.order && (
            <button
              onClick={() => navigate(`/orders/${lead.order!.id}`)}
              className="inline-flex items-center space-x-2 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Converted to {lead.order.orderNumber}</span>
              <ExternalLink className="w-3.5 h-3.5 text-emerald-600" />
            </button>
          )}
        </div>
      </div>

      {/* 2. CONVERTED OR LOST BANNER */}
      {isConverted && lead.order && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between text-xs">
          <div className="flex items-center space-x-3">
            <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0" />
            <div>
              <p className="font-bold text-emerald-900 text-sm">
                Official Sales Order Confirmed: {lead.order.orderNumber}
              </p>
              <p className="text-emerald-700 text-[11px] mt-0.5">
                Converted on {lead.convertedAt ? new Date(lead.convertedAt).toLocaleDateString('en-IN') : '-'} for ₹{Number(lead.order.grandTotal).toLocaleString('en-IN')}
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate(`/orders/${lead.order!.id}`)}
            className="inline-flex items-center space-x-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-xs transition-colors shadow-xs"
          >
            <ShoppingBag className="w-4 h-4" />
            <span>View Order</span>
          </button>
        </div>
      )}

      {isLost && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between text-xs">
          <div className="flex items-center space-x-3">
            <XCircle className="w-6 h-6 text-rose-600 flex-shrink-0" />
            <div>
              <p className="font-bold text-rose-900 text-sm">
                Opportunity Closed as Lost — {lead.lostReason}
              </p>
              <p className="text-rose-700 text-[11px] mt-0.5">
                {lead.lostRemarks || 'No further remarks documented.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => reopenMutation.mutate()}
            className="px-3 py-1.5 bg-white border border-rose-300 hover:bg-rose-100 text-rose-800 font-semibold rounded-lg text-xs"
          >
            Reopen Lead
          </button>
        </div>
      )}

      {/* 3. TABS NAVIGATION */}
      <div className="border-b border-slate-200 flex items-center space-x-6 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('overview')}
          className={`pb-3 border-b-2 transition-colors ${
            activeTab === 'overview'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          Lead Overview & Scope
        </button>

        <button
          onClick={() => setActiveTab('timeline')}
          className={`pb-3 border-b-2 transition-colors flex items-center space-x-1.5 ${
            activeTab === 'timeline'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <span>Activity Timeline</span>
          <span className="px-1.5 py-0.2 bg-slate-100 rounded-full text-[10px] text-slate-600">
            {lead.activities?.length || 0}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('followups')}
          className={`pb-3 border-b-2 transition-colors flex items-center space-x-1.5 ${
            activeTab === 'followups'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-700'
          }`}
        >
          <span>Follow-up History</span>
          <span className="px-1.5 py-0.2 bg-slate-100 rounded-full text-[10px] text-slate-600">
            {lead.followUps?.length || 0}
          </span>
        </button>
      </div>

      {/* 4. TAB CONTENTS */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Commercial & Requirement Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Scope Box & Linked Products */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="pb-2 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center space-x-2">
                  <Package className="w-4 h-4 text-blue-600" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Interested Finished Products & Requirements
                  </h3>
                </div>
                <span className="text-xs text-slate-500 font-medium">
                  {lead.products?.length || 0} product(s) linked
                </span>
              </div>

              {/* Linked Products Cards */}
              {lead.products && lead.products.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {lead.products.map((lp, idx) => {
                    const prod = lp.product;
                    const hasActiveRecipe = prod.recipes && prod.recipes.length > 0;
                    const lineUnit = lp.unit || lp.variant?.packUnit || prod.baseUnit;
                    const lineQty = Number(lp.quantity || 1);
                    const equivWeight = lp.variant?.packWeight
                      ? lineQty * Number(lp.variant.packWeight)
                      : null;
                    return (
                      <div
                        key={lp.id || `${prod.id}-${lp.variantId || idx}`}
                        onClick={() => navigate(`/products/${prod.id}`)}
                        className="p-3.5 rounded-xl border border-blue-100 bg-blue-50/40 hover:bg-blue-50 hover:border-blue-300 transition-all cursor-pointer group flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between">
                            <span className="font-mono text-[10px] font-bold text-blue-700 bg-white px-2 py-0.5 rounded border border-blue-200">
                              {prod.productCode}
                            </span>
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                hasActiveRecipe
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {hasActiveRecipe ? 'Recipe Configured' : 'No Recipe'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            <h4 className="text-xs font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                              {prod.productName}
                            </h4>
                            {prod.brand && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 rounded">
                                {prod.brand}
                              </span>
                            )}
                            {lp.variant?.packLabel && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200 rounded">
                                {lp.variant.packLabel}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Category: {prod.category} • Base Unit: {prod.baseUnit}
                          </p>

                          {/* Pricing & Quantity Scope */}
                          <div className="mt-2.5 pt-2 border-t border-blue-100/70 grid grid-cols-3 gap-2 text-[11px] font-mono bg-white/70 p-1.5 rounded-none border border-blue-100">
                            <div>
                              <span className="text-[9px] text-slate-400 block font-sans uppercase font-bold">Qty</span>
                              <span className="font-bold text-slate-800">{lineQty} {lineUnit}</span>
                              {equivWeight !== null && (
                                <span className="text-[9px] text-indigo-700 block">
                                  ({equivWeight.toFixed(3)} {prod.baseUnit})
                                </span>
                              )}
                            </div>
                            <div>
                              <span className="text-[9px] text-slate-400 block font-sans uppercase font-bold">Price</span>
                              <span className="font-bold text-slate-800">{Number(lp.unitPrice) > 0 ? `₹${Number(lp.unitPrice).toLocaleString()}` : (Number(prod.sellingPrice) > 0 ? `₹${Number(prod.sellingPrice).toLocaleString()}` : '-')}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[9px] text-slate-400 block font-sans uppercase font-bold">Line Total</span>
                              <span className="font-bold text-blue-700">{Number(lp.totalAmount) > 0 ? `₹${Number(lp.totalAmount).toLocaleString()}` : '-'}</span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 pt-2 border-t border-blue-100/70 flex items-center justify-between text-[11px] font-semibold text-blue-600 group-hover:text-blue-700">
                          <span className="inline-flex items-center space-x-1">
                            <Layers className="w-3.5 h-3.5" />
                            <span>View Recipe Formulation</span>
                          </span>
                          <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 text-xs text-slate-600 flex items-center justify-between">
                  <span>General Requirement: <strong className="text-slate-800">{lead.interestedIn || 'General Inquiry'}</strong></span>
                  <button
                    onClick={() => setEditModalOpen(true)}
                    className="text-blue-600 hover:underline font-semibold text-xs"
                  >
                    + Link Products
                  </button>
                </div>
              )}

              {/* Requirement Details */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 text-xs text-slate-800 leading-relaxed">
                <span className="block text-[10px] uppercase font-bold text-slate-400 mb-1">Scope & Technical Notes</span>
                {lead.requirementDetails || 'No technical specifications documented yet.'}
              </div>

              {/* Commercial Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100">
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">Expected Order Value</span>
                  <p className="text-base font-bold text-blue-900 font-mono mt-0.5">
                    ₹{Number(lead.expectedOrderValue || 0).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">Estimated Budget</span>
                  <p className="text-base font-bold text-slate-900 font-mono mt-0.5">
                    ₹{Number(lead.estimatedBudget || 0).toLocaleString('en-IN')}
                  </p>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-semibold text-slate-500 uppercase">Expected Closing Date</span>
                  <p className="text-xs font-bold text-slate-900 mt-1">
                    {lead.expectedClosingDate
                      ? new Date(lead.expectedClosingDate).toLocaleDateString('en-IN')
                      : 'Not specified'}
                  </p>
                </div>
              </div>
            </div>

            {/* Quick Discussion Note Post */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3 flex items-center space-x-1.5">
                <MessageSquare className="w-4 h-4 text-blue-600" />
                <span>Add Progress Note</span>
              </h3>
              <div className="flex space-x-2">
                <input
                  type="text"
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Type updates or notes from customer discussions..."
                  className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:bg-white"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && noteText.trim()) {
                      addNoteMutation.mutate(noteText.trim());
                    }
                  }}
                />
                <button
                  disabled={!noteText.trim() || addNoteMutation.isPending}
                  onClick={() => addNoteMutation.mutate(noteText.trim())}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-semibold transition-colors disabled:opacity-40"
                >
                  Post Note
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Company & Contact Profile */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 pb-2 border-b border-slate-100">
                Contact & Account Details
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-slate-400 text-[11px] block">Contact Person</span>
                  <p className="font-bold text-slate-900">{lead.contactPerson}</p>
                  {lead.designation && <span className="text-[11px] text-slate-500">{lead.designation}</span>}
                </div>

                <div>
                  <span className="text-slate-400 text-[11px] block">Mobile & WhatsApp</span>
                  <p className="font-mono text-slate-800 font-semibold">{lead.mobile}</p>
                  {lead.whatsapp && lead.whatsapp !== lead.mobile && (
                    <span className="text-[11px] text-emerald-600 font-mono">WhatsApp: {lead.whatsapp}</span>
                  )}
                </div>

                {lead.email && (
                  <div>
                    <span className="text-slate-400 text-[11px] block">Email</span>
                    <a href={`mailto:${lead.email}`} className="text-blue-600 hover:underline">
                      {lead.email}
                    </a>
                  </div>
                )}

                <div>
                  <span className="text-slate-400 text-[11px] block">Location & Address</span>
                  <p className="text-slate-700">
                    {lead.address ? `${lead.address}, ` : ''}
                    {lead.city ? `${lead.city}, ` : ''}
                    {lead.state || 'Maharashtra'}
                    {lead.pincode ? ` - ${lead.pincode}` : ''}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <span className="text-slate-400 text-[11px] block">Lead Source</span>
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-medium rounded text-[11px]">
                    {lead.source}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 text-[11px] block">Assigned Representative</span>
                  <div className="flex items-center space-x-2 mt-0.5">
                    <User className="w-3.5 h-3.5 text-slate-400" />
                    <span className="font-semibold text-slate-800">
                      {lead.assignedTo
                        ? `${lead.assignedTo.firstName} ${lead.assignedTo.lastName}`
                        : 'Unassigned'}
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-slate-400 text-[11px] block">Created Date</span>
                  <span className="text-slate-600 font-medium">
                    {new Date(lead.createdAt).toLocaleDateString('en-IN', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric'
                    })}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TIMELINE TAB */}
      {activeTab === 'timeline' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-6 pb-2 border-b border-slate-100">
            Chronological Activity & Status Timeline
          </h3>

          <div className="space-y-6 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-slate-200">
            {lead.activities && lead.activities.length > 0 ? (
              lead.activities.map((act) => (
                <div key={act.id} className="relative flex items-start space-x-4 pl-8 group">
                  <div
                    className={`absolute left-1.5 top-1 w-4 h-4 rounded-full border-2 bg-white transition-transform group-hover:scale-125 ${
                      act.activityType === 'CREATED'
                        ? 'border-blue-600'
                        : act.activityType === 'CONVERTED'
                        ? 'border-emerald-600'
                        : act.activityType === 'MARKED_LOST'
                        ? 'border-rose-600'
                        : act.activityType === 'FOLLOWUP_SCHEDULED'
                        ? 'border-amber-500'
                        : 'border-slate-400'
                    }`}
                  />
                  <div className="flex-1 bg-slate-50/70 p-3.5 rounded-xl border border-slate-200/80 text-xs">
                    <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                      <span className="font-bold text-slate-700 uppercase tracking-wider">
                        {act.activityType.replace(/_/g, ' ')}
                      </span>
                      <span>
                        {new Date(act.createdAt).toLocaleString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                    <p className="text-slate-800 font-medium">{act.description}</p>
                    {act.performedByName && (
                      <span className="block text-[10px] text-slate-400 mt-1">
                        By {act.performedByName}
                      </span>
                    )}
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 pl-8">No activity history recorded yet.</p>
            )}
          </div>
        </div>
      )}

      {/* FOLLOW-UP HISTORY TAB */}
      {activeTab === 'followups' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Complete Follow-up Record
            </h3>
            {!isConverted && !isLost && (
              <button
                onClick={() => setFollowUpModalOpen(true)}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Schedule New Follow-up</span>
              </button>
            )}
          </div>

          <div className="space-y-3">
            {lead.followUps && lead.followUps.length > 0 ? (
              lead.followUps.map((fu) => (
                <div
                  key={fu.id}
                  className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span className="font-mono font-bold text-blue-700">{fu.followUpNumber}</span>
                      <span className="px-2 py-0.5 bg-white border rounded text-[10px] font-semibold text-slate-700">
                        {fu.followUpType}
                      </span>
                    </div>
                    <StatusBadge status={fu.status} />
                  </div>

                  <div className="flex items-center space-x-4 text-slate-600 text-[11px]">
                    <span className="flex items-center space-x-1">
                      <Calendar className="w-3 h-3 text-slate-400" />
                      <span>{new Date(fu.scheduledDate).toLocaleDateString('en-IN')}</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <Clock className="w-3 h-3 text-slate-400" />
                      <span>{fu.scheduledTime}</span>
                    </span>
                    {fu.assignedTo && (
                      <span className="flex items-center space-x-1">
                        <User className="w-3 h-3 text-slate-400" />
                        <span>{fu.assignedTo.firstName} {fu.assignedTo.lastName}</span>
                      </span>
                    )}
                  </div>

                  {fu.purpose && (
                    <p className="text-slate-800 font-semibold">{fu.purpose}</p>
                  )}

                  {fu.discussionSummary && (
                    <div className="p-2.5 bg-white rounded-lg border border-slate-200 text-[11px] text-slate-700">
                      <span className="font-bold text-emerald-800 block mb-0.5">Discussion Outcome:</span>
                      {fu.discussionSummary}
                    </div>
                  )}

                  {fu.notes && (
                    <p className="text-[11px] text-slate-500 italic whitespace-pre-line">{fu.notes}</p>
                  )}
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-400 py-6 text-center">No follow-ups recorded yet for this lead.</p>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <EditLeadModal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        lead={lead}
        assignees={assignees}
        onSuccess={() => refetch()}
      />

      <UpdateStatusModal
        isOpen={statusModalOpen}
        onClose={() => setStatusModalOpen(false)}
        lead={lead}
        onSuccess={() => refetch()}
      />

      <ScheduleFollowUpModal
        isOpen={followUpModalOpen}
        onClose={() => setFollowUpModalOpen(false)}
        lead={lead}
        assignees={assignees}
        onSuccess={() => refetch()}
      />

      <CreateOrderModal
        isOpen={convertModalOpen}
        onClose={() => setConvertModalOpen(false)}
        initialLead={lead}
        onSuccess={() => refetch()}
      />
    </div>
  );
};

