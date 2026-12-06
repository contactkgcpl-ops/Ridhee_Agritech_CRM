import React from 'react';

interface StatusBadgeProps {
  status: string;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status }) => {
  const getStyle = (s: string) => {
    switch (s?.toUpperCase()) {
      case 'CONFIRMED':
      case 'APPROVED':
      case 'DELIVERED':
      case 'COMPLETED':
      case 'PAID':
      case 'PASSED':
      case 'WON':
      case 'PRESENT':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-600/20';

      case 'DISPATCHED':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200 ring-indigo-600/20';

      case 'IN_PROGRESS':
      case 'MATERIAL_ISSUED':
      case 'PARTIALLY_DISPATCHED':
      case 'PARTIALLY_RECEIVED':
      case 'PARTIAL':
      case 'QUALIFIED':
      case 'PROPOSAL':
        return 'bg-blue-50 text-blue-700 border-blue-200 ring-blue-600/20';

      case 'PENDING':
      case 'PENDING_APPROVAL':
      case 'PENDING_QC':
      case 'SUBMITTED':
      case 'PLANNED':
      case 'MATERIAL_PENDING':
      case 'CONTACTED':
      case 'NEW':
        return 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-600/20';

      case 'CANCELLED':
      case 'REJECTED':
      case 'LOST':
      case 'UNPAID':
      case 'ABSENT':
        return 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-600/20';

      case 'DRAFT':
      case 'VIEWED':
      default:
        return 'bg-slate-50 text-slate-700 border-slate-200 ring-slate-600/20';
    }
  };

  const formatted = status ? status.replace(/_/g, ' ') : 'N/A';

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStyle(status)}`}>
      {formatted}
    </span>
  );
};

