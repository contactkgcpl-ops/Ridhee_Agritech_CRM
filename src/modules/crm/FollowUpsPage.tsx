import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Calendar,
  Clock,
  CheckCircle,
  PhoneCall,
  AlertTriangle,
  RotateCcw,
  Search,
  Filter,
  Eye,
  XCircle,
  ChevronLeft,
  ChevronRight,
  User,
  Building,
  CalendarCheck2
} from 'lucide-react';
import { api } from '../../services/api';
import { LeadFollowUp, FollowUpMetrics, Assignee } from './types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { CompleteFollowUpModal } from './CompleteFollowUpModal';
import { RescheduleFollowUpModal } from './RescheduleFollowUpModal';

interface FollowUpsPageProps {
  onSelectLead: (leadId: string) => void;
  assignees: Assignee[];
}

export const FollowUpsPage: React.FC<FollowUpsPageProps> = ({
  onSelectLead,
  assignees
}) => {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<
    'today' | 'tomorrow' | 'overdue' | 'completed' | 'all'
  >('today');

  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [assignedFilter, setAssignedFilter] = useState('ALL');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  // Modals
  const [selectedFollowUp, setSelectedFollowUp] = useState<LeadFollowUp | null>(null);
  const [completeModalOpen, setCompleteModalOpen] = useState(false);
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);

  // Follow-ups Query
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['followUps', activeTab, fromDate, toDate, assignedFilter, typeFilter, search, page, pageSize],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('tab', activeTab);
      params.append('page', String(page));
      params.append('limit', String(pageSize));
      if (fromDate) params.append('fromDate', fromDate);
      if (toDate) params.append('toDate', toDate);
      if (assignedFilter !== 'ALL') params.append('assignedToId', assignedFilter);
      if (typeFilter !== 'ALL') params.append('followUpType', typeFilter);
      if (search.trim()) params.append('search', search.trim());

      const res = await api.get(`/crm/follow-ups?${params.toString()}`);
      return res.data;
    }
  });

  const followUps: LeadFollowUp[] = data?.followUps || [];
  const metrics: FollowUpMetrics = data?.metrics || {
    todayCount: 0,
    upcomingCount: 0,
    pendingCount: 0,
    completedCount: 0,
    missedCount: 0
  };
  const totalPages = data?.pagination?.totalPages || 1;
  const totalRecords = data?.pagination?.total || 0;

  // Cancel Mutation
  const cancelMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.patch(`/crm/follow-ups/${id}/cancel`, { cancelReason: reason }),
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to cancel follow-up');
    }
  });

  const handleCancel = (fu: LeadFollowUp) => {
    const reason = window.prompt('Enter reason for cancelling this follow-up:');
    if (reason && reason.trim()) {
      cancelMutation.mutate({ id: fu.id, reason: reason.trim() });
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP METRICS CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {/* Today's Follow-ups */}
        <div
          onClick={() => {
            setActiveTab('today');
            setPage(1);
          }}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'today'
              ? 'bg-blue-50/70 border-blue-400 ring-2 ring-blue-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-blue-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Today's Due</span>
            <Calendar className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-blue-700">{metrics.todayCount}</p>
          <span className="text-[10px] text-slate-500">Scheduled for today</span>
        </div>

        {/* Tomorrow Follow-ups */}
        <div
          onClick={() => {
            setActiveTab('tomorrow');
            setPage(1);
          }}
          className={`p-4 rounded-none border transition-all cursor-pointer ${
            activeTab === 'tomorrow'
              ? 'bg-indigo-50/70 border-indigo-400 ring-2 ring-indigo-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-indigo-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Tomorrow's Due</span>
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-indigo-700">{metrics.upcomingCount}</p>
          <span className="text-[10px] text-slate-500">Scheduled for tomorrow</span>
        </div>

        {/* Pending Follow-ups */}
        <div
          onClick={() => {
            setActiveTab('all');
            setPage(1);
          }}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'all'
              ? 'bg-amber-50/70 border-amber-400 ring-2 ring-amber-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-amber-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Active</span>
            <PhoneCall className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-amber-700">{metrics.pendingCount}</p>
          <span className="text-[10px] text-slate-500">Active pipeline tasks</span>
        </div>

        {/* Completed Follow-ups */}
        <div
          onClick={() => {
            setActiveTab('completed');
            setPage(1);
          }}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'completed'
              ? 'bg-emerald-50/70 border-emerald-400 ring-2 ring-emerald-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-emerald-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Completed</span>
            <CheckCircle className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-emerald-700">{metrics.completedCount}</p>
          <span className="text-[10px] text-slate-500">Successfully closed discussions</span>
        </div>

        {/* Missed / Overdue Follow-ups */}
        <div
          onClick={() => {
            setActiveTab('overdue');
            setPage(1);
          }}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            activeTab === 'overdue'
              ? 'bg-rose-50/70 border-rose-400 ring-2 ring-rose-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between text-rose-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Missed / Overdue</span>
            <AlertTriangle className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-rose-700">{metrics.missedCount}</p>
          <span className="text-[10px] text-slate-500">Past scheduled date</span>
        </div>
      </div>

      {/* 2. TAB BUTTONS & FILTERS */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Filter Tabs */}
          <div className="flex items-center space-x-1 overflow-x-auto pb-1 sm:pb-0">
            {[
              { id: 'today', label: 'Today' },
              { id: 'tomorrow', label: 'Tomorrow' },
              { id: 'this_week', label: 'This Week' },
              { id: 'overdue', label: 'Overdue / Missed' },
              { id: 'completed', label: 'Completed' },
              { id: 'all', label: 'All Follow-ups' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setActiveTab(tab.id as any);
                  setPage(1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full lg:w-72">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search company, contact, purpose..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>

        {/* Dropdown Filters */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center space-x-1.5">
            <span className="text-slate-400 text-[11px] font-medium">Assigned Representative:</span>
            <select
              value={assignedFilter}
              onChange={(e) => {
                setAssignedFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            >
              <option value="ALL">All Representatives</option>
              {assignees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.firstName} {a.lastName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-1.5">
            <span className="text-slate-400 text-[11px] font-medium">Type:</span>
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            >
              <option value="ALL">All Communication Types</option>
              <option value="PHONE_CALL">Phone Call</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="EMAIL">Email</option>
              <option value="MEETING">Meeting</option>
              <option value="VIDEO_CALL">Video Call</option>
              <option value="SITE_VISIT">Site Visit</option>
            </select>
          </div>
        </div>
      </div>

      {/* 3. FOLLOW-UPS TABLE */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Follow-up Ref</th>
                <th className="px-4 py-3">Company / Customer</th>
                <th className="px-4 py-3">Contact Person & Phone</th>
                <th className="px-4 py-3">Scheduled Date & Time</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Assigned To</th>
                <th className="px-4 py-3">Purpose & Discussion Notes</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={9} className="text-center py-12 text-slate-400">
                    Loading follow-up records...
                  </td>
                </tr>
              ) : followUps.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-12">
                    <CalendarCheck2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs font-semibold text-slate-600">No follow-ups in this section</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">Switch tabs or schedule a new follow-up from any lead</p>
                  </td>
                </tr>
              ) : (
                followUps.map((fu) => {
                  const isCompleted = fu.status === 'COMPLETED';
                  const isCancelled = fu.status === 'CANCELLED';

                  return (
                    <tr key={fu.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                        {fu.followUpNumber}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => fu.lead && onSelectLead(fu.lead.id)}
                          className="font-bold text-slate-900 hover:text-blue-600 text-left block"
                        >
                          {fu.lead?.companyName || 'Lead Entity'}
                        </button>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {fu.lead?.leadNumber}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-semibold text-slate-700">{fu.lead?.contactPerson || '-'}</p>
                        <p className="text-[11px] text-slate-500 font-mono">{fu.lead?.mobile}</p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-medium text-slate-800">
                        <div className="flex items-center space-x-1.5">
                          <Calendar className="w-3.5 h-3.5 text-blue-600" />
                          <span>{new Date(fu.scheduledDate).toLocaleDateString('en-IN')}</span>
                        </div>
                        <span className="text-[10px] text-slate-500 block pl-5">{fu.scheduledTime}</span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 bg-slate-100 rounded text-[10px] font-semibold text-slate-700">
                          {fu.followUpType}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {fu.assignedTo ? `${fu.assignedTo.firstName} ${fu.assignedTo.lastName}` : 'Unassigned'}
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        <p className="font-semibold text-slate-800 truncate">{fu.purpose || 'Follow-up'}</p>
                        {fu.discussionSummary && (
                          <p className="text-[10px] text-emerald-700 font-medium truncate mt-0.5">
                            Outcome: {fu.discussionSummary}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={fu.computedStatus || fu.status} />
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            title="View Lead Profile"
                            onClick={() => fu.lead && onSelectLead(fu.lead.id)}
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          {!isCompleted && !isCancelled && (
                            <>
                              <button
                                title="Mark as Completed"
                                onClick={() => {
                                  setSelectedFollowUp(fu);
                                  setCompleteModalOpen(true);
                                }}
                                className="px-2 py-1 bg-emerald-50 hover:bg-emerald-600 hover:text-white text-emerald-700 font-bold rounded-lg text-[11px] transition-colors"
                              >
                                Complete
                              </button>

                              <button
                                title="Reschedule"
                                onClick={() => {
                                  setSelectedFollowUp(fu);
                                  setRescheduleModalOpen(true);
                                }}
                                className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 rounded-lg transition-colors"
                              >
                                <Clock className="w-3.5 h-3.5" />
                              </button>

                              <button
                                title="Cancel Follow-up"
                                onClick={() => handleCancel(fu)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 4. PAGINATION FOOTER */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
          <span className="text-slate-500">
            Showing {followUps.length} of {totalRecords} follow-up records
          </span>

          <div className="flex items-center space-x-1">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 border border-slate-200 bg-white rounded-lg hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4 text-slate-600" />
            </button>
            <span className="px-3 py-1 font-semibold text-slate-700">
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 border border-slate-200 bg-white rounded-lg hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4 text-slate-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <CompleteFollowUpModal
        isOpen={completeModalOpen}
        onClose={() => setCompleteModalOpen(false)}
        followUp={selectedFollowUp}
        assignees={assignees}
        onSuccess={() => refetch()}
      />

      <RescheduleFollowUpModal
        isOpen={rescheduleModalOpen}
        onClose={() => setRescheduleModalOpen(false)}
        followUp={selectedFollowUp}
        onSuccess={() => refetch()}
      />
    </div>
  );
};

