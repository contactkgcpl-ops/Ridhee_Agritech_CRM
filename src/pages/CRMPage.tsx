import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Users,
  CalendarCheck
} from 'lucide-react';
import { api } from '../services/api';
import { LeadsListing } from '../modules/crm/LeadsListing';
import { LeadDetail } from '../modules/crm/LeadDetail';
import { FollowUpsPage } from '../modules/crm/FollowUpsPage';
import { Assignee } from '../modules/crm/types';

export const CRMPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useParams();

  // Active view: 'leads' | 'followups'
  const [activeTab, setActiveTab] = useState<'leads' | 'followups'>('leads');
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);

  // Sync tab with URL path
  useEffect(() => {
    if (location.pathname.includes('/follow-ups')) {
      setActiveTab('followups');
      setSelectedLeadId(null);
    } else if (location.pathname.startsWith('/leads/') || location.pathname.startsWith('/crm/leads/')) {
      const parts = location.pathname.split('/');
      const id = parts[parts.length - 1];
      if (id && id !== 'leads' && id !== 'follow-ups') {
        setSelectedLeadId(id);
      } else {
        setSelectedLeadId(null);
        setActiveTab('leads');
      }
    } else {
      setActiveTab('leads');
      setSelectedLeadId(null);
    }
  }, [location.pathname]);

  // Fetch sales representatives / assignees
  const { data: assignees = [] } = useQuery<Assignee[]>({
    queryKey: ['assignees'],
    queryFn: async () => {
      const res = await api.get('/crm/assignees');
      return res.data.data || [];
    }
  });

  const handleTabChange = (tab: 'leads' | 'followups') => {
    setActiveTab(tab);
    setSelectedLeadId(null);
    if (tab === 'followups') {
      navigate('/leads/follow-ups');
    } else {
      navigate('/leads');
    }
  };

  const handleSelectLead = (id: string) => {
    setSelectedLeadId(id);
  };

  const handleBackToLeads = () => {
    setSelectedLeadId(null);
    navigate('/leads');
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Module Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center space-x-2">
            <Users className="w-5 h-5 text-blue-600" />
            <span>Leads</span>
          </h1>
        </div>

        {/* Module Sub-Navigation Pills: Leads & Follow-ups */}
        <div className="flex items-center space-x-1.5 p-1 bg-slate-100 rounded-none text-xs font-semibold">
          <button
            onClick={() => handleTabChange('leads')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-none transition-all ${
              activeTab === 'leads' && !selectedLeadId
                ? 'bg-white text-blue-700 shadow-xs font-bold border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Leads</span>
          </button>

          <button
            onClick={() => handleTabChange('followups')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-none transition-all ${
              activeTab === 'followups'
                ? 'bg-white text-blue-700 shadow-xs font-bold border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>Follow-ups</span>
          </button>
        </div>
      </div>

      {/* RENDER ACTIVE VIEW */}

      {/* 1. Lead Detail View */}
      {selectedLeadId ? (
        <LeadDetail
          leadId={selectedLeadId}
          onBack={handleBackToLeads}
          assignees={assignees}
        />
      ) : activeTab === 'followups' ? (
        /* 2. Follow-ups Management View */
        <FollowUpsPage
          onSelectLead={handleSelectLead}
          assignees={assignees}
        />
      ) : (
        /* 3. Leads Listing View */
        <LeadsListing
          onSelectLead={handleSelectLead}
          assignees={assignees}
        />
      )}
    </div>
  );
};
