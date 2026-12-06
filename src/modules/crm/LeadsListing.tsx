import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  Users,
  Target,
  PhoneCall,
  FileSpreadsheet,
  Plus,
  Search,
  Filter,
  CheckCircle,
  XCircle,
  Clock,
  Calendar,
  Eye,
  ArrowUpDown,
  Download,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Building,
  UserCheck,
  ShoppingBag,
  ExternalLink
} from 'lucide-react';
import { api } from '../../services/api';
import { Lead, LeadMetrics, Assignee } from './types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { AddLeadModal } from './AddLeadModal';

interface LeadsListingProps {
  onSelectLead: (leadId: string) => void;
  assignees: Assignee[];
}

export const LeadsListing: React.FC<LeadsListingProps> = ({
  onSelectLead,
  assignees
}) => {
  const navigate = useNavigate();

  // View Tab: 'active' | 'converted' | 'lost' | 'all'
  const [viewTab, setViewTab] = useState<'active' | 'converted' | 'lost' | 'all'>('active');

  // Filters & Pagination State
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [assignedFilter, setAssignedFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [addModalOpen, setAddModalOpen] = useState(false);

  // Leads Query
  const { data, isLoading, refetch } = useQuery({
    queryKey: [
      'leads',
      viewTab,
      page,
      pageSize,
      search,
      statusFilter,
      sourceFilter,
      assignedFilter,
      startDate,
      endDate,
      sortBy,
      sortOrder
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('viewTab', viewTab);
      params.append('page', String(page));
      params.append('limit', String(pageSize));
      if (search.trim()) params.append('search', search.trim());
      if (statusFilter !== 'ALL') params.append('status', statusFilter);
      if (sourceFilter !== 'ALL') params.append('source', sourceFilter);
      if (assignedFilter !== 'ALL') params.append('assignedToId', assignedFilter);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      params.append('sortBy', sortBy);
      params.append('sortOrder', sortOrder);

      const res = await api.get(`/crm/leads?${params.toString()}`);
      return res.data;
    }
  });

  const leads: Lead[] = data?.leads || [];
  const metrics: LeadMetrics = data?.metrics || {
    totalLeads: 0,
    newLeads: 0,
    ongoingLeads: 0,
    followUpPending: 0,
    convertedLeads: 0,
    lostLeads: 0
  };
  const totalPages = data?.pagination?.totalPages || 1;
  const totalRecords = data?.pagination?.total || 0;

  const handleSort = (column: string) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(column);
      setSortOrder('desc');
    }
    setPage(1);
  };

  const clearAllFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setSourceFilter('ALL');
    setAssignedFilter('ALL');
    setStartDate('');
    setEndDate('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  };

  const handleExportExcel = async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.append('status', statusFilter);
      if (sourceFilter !== 'ALL') params.append('source', sourceFilter);
      if (assignedFilter !== 'ALL') params.append('assignedToId', assignedFilter);

      const response = await api.get(`/crm/leads/export/excel?${params.toString()}`, {
        responseType: 'blob'
      });

      const blob = new Blob([response.data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `leads_export_${new Date().toISOString().split('T')[0]}.xlsx`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert('Failed to export leads to Excel.');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP SUMMARY CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
        {/* Total Leads */}
        <div
          onClick={() => {
            setViewTab('all');
            setStatusFilter('ALL');
            setPage(1);
          }}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            viewTab === 'all'
              ? 'bg-blue-50/60 border-blue-400 ring-2 ring-blue-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Leads</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900">{metrics.totalLeads}</p>
          <span className="text-[10px] text-slate-500">All registered inquiries</span>
        </div>

        {/* New Leads */}
        <div
          onClick={() => {
            setViewTab('active');
            setStatusFilter('NEW');
            setPage(1);
          }}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            viewTab === 'active' && statusFilter === 'NEW'
              ? 'bg-blue-50 border-blue-400 ring-2 ring-blue-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between text-blue-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">New Leads</span>
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse" />
          </div>
          <p className="text-2xl font-bold text-blue-700">{metrics.newLeads}</p>
          <span className="text-[10px] text-slate-500">Awaiting contact</span>
        </div>

        {/* Ongoing Leads */}
        <div
          onClick={() => {
            setViewTab('active');
            setStatusFilter('ONGOING');
            setPage(1);
          }}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            viewTab === 'active' && statusFilter === 'ONGOING'
              ? 'bg-indigo-50 border-indigo-400 ring-2 ring-indigo-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between text-indigo-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Ongoing</span>
            <Target className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-indigo-700">{metrics.ongoingLeads}</p>
          <span className="text-[10px] text-slate-500">Active discussions</span>
        </div>

        {/* Follow-up Pending */}
        <div
          onClick={() => {
            setViewTab('active');
            setStatusFilter('ALL');
            setPage(1);
          }}
          className="p-4 rounded-xl border bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between text-amber-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Follow-up Due</span>
            <PhoneCall className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-amber-700">{metrics.followUpPending}</p>
          <span className="text-[10px] text-slate-500">Action items pending</span>
        </div>

        {/* Converted Leads */}
        <div
          onClick={() => {
            setViewTab('converted');
            setStatusFilter('ALL');
            setPage(1);
          }}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            viewTab === 'converted'
              ? 'bg-emerald-50 border-emerald-400 ring-2 ring-emerald-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between text-emerald-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Converted</span>
            <CheckCircle className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-emerald-700">{metrics.convertedLeads}</p>
          <span className="text-[10px] text-slate-500">Won into Orders</span>
        </div>

        {/* Lost Leads */}
        <div
          onClick={() => {
            setViewTab('lost');
            setStatusFilter('ALL');
            setPage(1);
          }}
          className={`p-4 rounded-xl border transition-all cursor-pointer ${
            viewTab === 'lost'
              ? 'bg-rose-50 border-rose-400 ring-2 ring-rose-500/20'
              : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between text-rose-600 mb-2">
            <span className="text-[11px] font-bold uppercase tracking-wider">Lost</span>
            <XCircle className="w-4 h-4" />
          </div>
          <p className="text-2xl font-bold text-rose-700">{metrics.lostLeads}</p>
          <span className="text-[10px] text-slate-500">Unconverted inquiries</span>
        </div>
      </div>

      {/* 2. VIEW TABS */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs px-2 pt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => {
            setViewTab('active');
            setStatusFilter('ALL');
            setPage(1);
          }}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all flex items-center space-x-2 ${
            viewTab === 'active'
              ? 'border-blue-600 text-blue-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>Active Leads</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-blue-100 text-blue-700 font-bold">
            {Math.max(0, metrics.totalLeads - metrics.convertedLeads - metrics.lostLeads)}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewTab('converted');
            setStatusFilter('ALL');
            setPage(1);
          }}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all flex items-center space-x-2 ${
            viewTab === 'converted'
              ? 'border-emerald-600 text-emerald-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
          <span>Converted Leads</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-800 font-bold">
            {metrics.convertedLeads}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewTab('lost');
            setStatusFilter('ALL');
            setPage(1);
          }}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all flex items-center space-x-2 ${
            viewTab === 'lost'
              ? 'border-rose-600 text-rose-600'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <XCircle className="w-3.5 h-3.5 text-rose-600" />
          <span>Lost Leads</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-rose-100 text-rose-800 font-bold">
            {metrics.lostLeads}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setViewTab('all');
            setStatusFilter('ALL');
            setPage(1);
          }}
          className={`px-4 py-2.5 text-xs font-bold border-b-2 transition-all flex items-center space-x-2 ${
            viewTab === 'all'
              ? 'border-slate-800 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <span>All Leads</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-100 text-slate-700 font-bold">
            {metrics.totalLeads}
          </span>
        </button>
      </div>

      {/* 2. ACTIONS & FILTERS BAR */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-xl">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by company, contact person, mobile, email, lead ID..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:bg-white transition-all"
            />
          </div>

          {/* Quick Buttons */}
          <div className="flex items-center space-x-2">
            <button
              onClick={handleExportExcel}
              className="inline-flex items-center space-x-1.5 px-3 py-2 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-xl transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export Excel</span>
            </button>

            <button
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm shadow-blue-600/30 transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add Lead</span>
            </button>
          </div>
        </div>

        {/* Filter Row */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
          {/* Status Filter */}
          <div className="flex items-center space-x-1.5">
            <span className="text-slate-400 text-[11px] font-medium">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium"
            >
              <option value="ALL">All Statuses</option>
              <option value="NEW">New</option>
              <option value="CONTACTED">Contacted</option>
              <option value="ONGOING">Ongoing</option>
              <option value="QUALIFIED">Qualified</option>
              <option value="PROPOSAL_SENT">Proposal Sent</option>
              <option value="NEGOTIATION">Negotiation</option>
              <option value="CONVERTED">Converted</option>
              <option value="LOST">Lost</option>
              <option value="ON_HOLD">On Hold</option>
            </select>
          </div>

          {/* Source Filter */}
          <div className="flex items-center space-x-1.5">
            <span className="text-slate-400 text-[11px] font-medium">Source:</span>
            <select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium"
            >
              <option value="ALL">All Sources</option>
              <option value="WEBSITE">Website</option>
              <option value="WHATSAPP">WhatsApp</option>
              <option value="INSTAGRAM">Instagram</option>
              <option value="FACEBOOK">Facebook</option>
              <option value="LINKEDIN">LinkedIn</option>
              <option value="INDIAMART">IndiaMART</option>
              <option value="TRADEINDIA">TradeIndia</option>
              <option value="REFERRAL">Referral</option>
              <option value="EXHIBITION">Exhibition</option>
              <option value="COLD_CALLING">Cold Calling</option>
              <option value="OTHER">Other</option>
            </select>
          </div>

          {/* Assigned Employee */}
          <div className="flex items-center space-x-1.5">
            <span className="text-slate-400 text-[11px] font-medium">Assigned To:</span>
            <select
              value={assignedFilter}
              onChange={(e) => {
                setAssignedFilter(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700 font-medium"
            >
              <option value="ALL">All Representatives</option>
              {assignees.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.firstName} {a.lastName}
                </option>
              ))}
            </select>
          </div>

          {/* Date Range */}
          <div className="flex items-center space-x-1.5">
            <span className="text-slate-400 text-[11px] font-medium">From:</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
              className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            />
            <span className="text-slate-400 text-[11px]">To:</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
              className="px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            />
          </div>

          {/* Clear Filters */}
          {(search ||
            statusFilter !== 'ALL' ||
            sourceFilter !== 'ALL' ||
            assignedFilter !== 'ALL' ||
            startDate ||
            endDate) && (
            <button
              onClick={clearAllFilters}
              className="inline-flex items-center space-x-1 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear Filters</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. LEADS DATA TABLE */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          {viewTab === 'converted' ? (
            /* CONVERTED LEADS VIEW */
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th
                    onClick={() => handleSort('leadNumber')}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-100/70"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Lead ID</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('companyName')}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-100/70"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Company Name</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="px-4 py-3">Contact Person</th>
                  <th className="px-4 py-3">Mobile</th>
                  <th className="px-4 py-3">Interested Products</th>
                  <th className="px-4 py-3">Converted Order</th>
                  <th className="px-4 py-3">Order Value</th>
                  <th
                    onClick={() => handleSort('convertedAt')}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-100/70"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Converted Date</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="px-4 py-3">Converted By</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={10} className="text-center py-12 text-slate-400">
                      Loading converted leads...
                    </td>
                  </tr>
                ) : leads.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center py-12">
                      <CheckCircle className="w-8 h-8 text-emerald-300 mx-auto mb-2" />
                      <p className="text-xs font-semibold text-slate-600">No converted leads found</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Leads converted to sales orders will appear here</p>
                    </td>
                  </tr>
                ) : (
                  leads.map((l) => (
                    <tr
                      key={l.id}
                      onClick={() => onSelectLead(l.id)}
                      className="hover:bg-emerald-50/30 transition-colors cursor-pointer group"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                        {l.leadNumber}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 max-w-xs truncate">
                        {l.companyName || l.leadName}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {l.contactPerson}
                        {l.designation && <span className="block text-[10px] text-slate-400">{l.designation}</span>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                        <div>{l.mobile}</div>
                        {l.email && <div className="text-[10px] text-slate-400 font-sans">{l.email}</div>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {l.products && l.products.length > 0 ? (
                          <div className="flex flex-wrap gap-1 max-w-[220px]">
                            {l.products.map((p) => (
                              <span
                                key={p.productId}
                                className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-semibold border border-blue-200 truncate max-w-[160px]"
                                title={p.product?.productName}
                              >
                                {p.product?.productName}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-700">{l.interestedIn || '-'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        {l.order?.orderNumber ? (
                          <Link
                            to={`/orders/${l.order.id}`}
                            className="inline-flex items-center space-x-1.5 px-2 py-1 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 text-emerald-800 font-mono font-bold text-xs rounded transition-colors"
                          >
                            <ShoppingBag className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{l.order.orderNumber}</span>
                          </Link>
                        ) : (
                          <span className="text-slate-400 font-mono text-xs">{l.orderId || '-'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-semibold text-slate-900">
                        {l.order?.grandTotal != null
                          ? `₹${Number(l.order.grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`
                          : l.expectedOrderValue
                          ? `₹${Number(l.expectedOrderValue).toLocaleString('en-IN')}`
                          : '-'}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-[11px]">
                        {l.convertedAt
                          ? new Date(l.convertedAt).toLocaleDateString('en-IN')
                          : l.order?.orderDate
                          ? new Date(l.order.orderDate).toLocaleDateString('en-IN')
                          : '-'}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap text-xs">
                        {l.convertedBy
                          ? `${l.convertedBy.firstName} ${l.convertedBy.lastName}`
                          : l.assignedTo
                          ? `${l.assignedTo.firstName} ${l.assignedTo.lastName}`
                          : '-'}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => onSelectLead(l.id)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded transition-colors"
                          >
                            <Eye className="w-3 h-3" />
                            <span>View Lead</span>
                          </button>
                          {l.order?.id && (
                            <button
                              onClick={() => navigate(`/orders/${l.order!.id}`)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded shadow-xs transition-colors"
                            >
                              <ExternalLink className="w-3 h-3" />
                              <span>View Order</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            /* ACTIVE / LOST / ALL LEADS VIEW */
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                <tr>
                  <th
                    onClick={() => handleSort('leadNumber')}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-100/70"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Lead ID</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('companyName')}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-100/70"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Company Name</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="px-4 py-3">Contact Person</th>
                  <th className="px-4 py-3">Phone & Email</th>
                  <th className="px-4 py-3">City</th>
                  <th className="px-4 py-3">Source</th>
                  <th className="px-4 py-3">Interested In</th>
                  <th
                    onClick={() => handleSort('status')}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-100/70"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Status</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="px-4 py-3">Assigned To</th>
                  <th
                    onClick={() => handleSort('nextFollowUpAt')}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-100/70"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Next Follow-up</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('createdAt')}
                    className="px-4 py-3 cursor-pointer hover:bg-slate-100/70"
                  >
                    <div className="flex items-center space-x-1">
                      <span>Created Date</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr>
                    <td colSpan={12} className="text-center py-12 text-slate-400">
                      Loading business leads...
                    </td>
                  </tr>
                ) : leads.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="text-center py-12">
                      <Building className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-xs font-semibold text-slate-600">No leads matching your criteria</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">Try clearing filters or add a new business lead</p>
                    </td>
                  </tr>
                ) : (
                  leads.map((l) => (
                    <tr
                      key={l.id}
                      onClick={() => onSelectLead(l.id)}
                      className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                    >
                      <td className="px-4 py-3 font-mono font-bold text-blue-700 whitespace-nowrap">
                        {l.leadNumber}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 max-w-xs truncate">
                        {l.companyName || l.leadName}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        {l.contactPerson}
                        {l.designation && <span className="block text-[10px] text-slate-400">{l.designation}</span>}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap font-mono text-[11px]">
                        <div>{l.mobile}</div>
                        {l.email && <div className="text-[10px] text-slate-400 font-sans">{l.email}</div>}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{l.city || '-'}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-600 rounded text-[10px] font-medium">
                          {l.source}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {l.products && l.products.length > 0 ? (
                          <div className="flex flex-wrap gap-1 max-w-[220px]">
                            {l.products.map((p) => (
                              <span
                                key={p.productId}
                                className="px-1.5 py-0.5 bg-blue-50 text-blue-700 rounded text-[10px] font-semibold border border-blue-200 truncate max-w-[160px]"
                                title={p.product?.productName}
                              >
                                {p.product?.productName}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-slate-700">{l.interestedIn || '-'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <StatusBadge status={l.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                        {l.assignedTo ? `${l.assignedTo.firstName} ${l.assignedTo.lastName}` : 'Unassigned'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[11px]">
                        {l.nextFollowUpAt ? (
                          <span className="font-semibold text-amber-700 flex items-center space-x-1">
                            <Calendar className="w-3 h-3 text-amber-500" />
                            <span>{new Date(l.nextFollowUpAt).toLocaleDateString('en-IN')}</span>
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap text-[11px]">
                        {new Date(l.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => onSelectLead(l.id)}
                          className="inline-flex items-center space-x-1 px-2.5 py-1 bg-slate-100 group-hover:bg-blue-600 group-hover:text-white text-slate-700 text-xs font-semibold rounded-lg transition-colors"
                        >
                          <Eye className="w-3 h-3" />
                          <span>View</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* 4. PAGINATION FOOTER */}
        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2 text-slate-500">
            <span>Showing</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="px-2 py-1 bg-white border border-slate-200 rounded-md text-slate-700 font-semibold"
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>of {totalRecords} total leads</span>
          </div>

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

      {/* Add Lead Modal */}
      <AddLeadModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        assignees={assignees}
        onSuccess={(created) => {
          refetch();
          onSelectLead(created.id);
        }}
      />
    </div>
  );
};

