import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  FileBarChart,
  Download,
  Calendar,
  Building2,
  Package,
  Filter,
  CheckCircle,
  AlertTriangle
} from 'lucide-react';
import { api } from '../../services/api';

export const PurchaseReportsTab: React.FC = () => {
  const [reportType, setReportType] = useState('vendor-summary');
  const [dateRange, setDateRange] = useState('THIS_MONTH');
  const [vendorFilter, setVendorFilter] = useState('');
  const [productFilter, setProductFilter] = useState('');

  // Fetch report data from backend
  const { data: reportData = [], isLoading } = useQuery({
    queryKey: ['purchaseReports', reportType, dateRange, vendorFilter, productFilter],
    queryFn: async () => {
      let query = `?dateRange=${dateRange}`;
      if (vendorFilter) query += `&supplierId=${vendorFilter}`;
      if (productFilter) query += `&itemId=${productFilter}`;
      const res = await api.get(`/purchase/reports/${reportType}${query}`);
      return res.data.data;
    }
  });

  const { data: vendors = [] } = useQuery({
    queryKey: ['vendorsListReports'],
    queryFn: async () => (await api.get('/purchase/vendors')).data.data
  });

  const { data: items = [] } = useQuery({
    queryKey: ['itemsListReports'],
    queryFn: async () => (await api.get('/inventory/items')).data.data
  });

  const reportOptions = [
    { id: 'vendor-summary', title: '1. Vendor-wise Purchase Summary', desc: 'Total orders, purchase volume, and net billing by supplier.' },
    { id: 'product-summary', title: '2. Product-wise Purchase Summary', desc: 'Raw material procurement volumes, average costs, and total spend.' },
    { id: 'po-register', title: '3. Purchase Order Register', desc: 'Chronological log of all issued purchase orders and fulfillment status.' },
    { id: 'grn-register', title: '4. Goods Receipt Note (GRN) Register', desc: 'Consignments accepted into warehouse with batch traceability.' },
    { id: 'pending-deliveries', title: '5. Pending Deliveries & Delayed POs', desc: 'Orders awaiting vendor fulfillment beyond expected delivery date.' },
    { id: 'price-history', title: '6. Vendor Price Audit & History', desc: 'Historical price fluctuations and contract rates by supplier.' },
    { id: 'stock-shortage', title: '7. Shortage & Reorder Alert Report', desc: 'Critical stock levels below safety threshold reserved for sales orders.' },
    { id: 'qc-report', title: '8. Quality Inspection & Rejections', desc: 'QA inspection pass rates, defect counts, and vendor compliance.' },
    { id: 'purchase-returns', title: '9. Purchase Returns & Debit Register', desc: 'Material returned to vendors, reasons, and physical dispatch state.' },
    { id: 'vendor-refunds', title: '10. Vendor Refunds & Settlements', desc: 'Recovery of funds via credit notes, bank transfers, and aging.' },
    { id: 'itc-report', title: '11. GST Input Tax Credit (ITC) Report', desc: 'Eligible CGST, SGST, IGST input tax credits on purchases.' },
    { id: 'spend-analysis', title: '12. Procurement Spend Analysis', desc: 'High-level procurement budget tracking and variance analytics.' }
  ];

  // CSV Export utility
  const handleExportCSV = () => {
    if (!reportData || reportData.length === 0) {
      alert('No data available to export.');
      return;
    }

    const headers = Object.keys(reportData[0]);
    const csvRows = [
      headers.join(','),
      ...reportData.map((row: any) =>
        headers
          .map((h) => {
            const val = row[h];
            const clean = typeof val === 'object' && val !== null ? JSON.stringify(val) : String(val ?? '');
            return `"${clean.replace(/"/g, '""')}"`;
          })
          .join(',')
      )
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `PurchaseReport_${reportType}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Report Selection Grid */}
      <div className="bg-white border border-slate-200 p-4">
        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide mb-3 flex items-center space-x-2">
          <FileBarChart className="w-4 h-4 text-blue-600" />
          <span>Procurement & Purchase Intelligence Reports Hub</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
          {reportOptions.map((opt) => (
            <button
              key={opt.id}
              onClick={() => setReportType(opt.id)}
              className={`text-left p-2.5 border transition-all ${
                reportType === opt.id
                  ? 'border-blue-600 bg-blue-50/50 shadow-xs'
                  : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              <div className={`text-xs font-semibold ${reportType === opt.id ? 'text-blue-700' : 'text-slate-800'}`}>
                {opt.title}
              </div>
              <div className="text-[10px] text-slate-500 mt-1 line-clamp-2">
                {opt.desc}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Filter and Export Bar */}
      <div className="bg-white border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center space-x-1 text-xs text-slate-600">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="border border-slate-200 px-2 py-1.5 text-xs bg-white rounded-none focus:outline-none focus:border-blue-500"
            >
              <option value="TODAY">Today</option>
              <option value="THIS_WEEK">This Week</option>
              <option value="THIS_MONTH">This Month</option>
              <option value="LAST_MONTH">Last Month</option>
              <option value="THIS_QUARTER">This Quarter</option>
              <option value="FINANCIAL_YEAR">Current Financial Year</option>
              <option value="ALL_TIME">All Time</option>
            </select>
          </div>

          <div className="flex items-center space-x-1 text-xs text-slate-600">
            <Building2 className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={vendorFilter}
              onChange={(e) => setVendorFilter(e.target.value)}
              className="border border-slate-200 px-2 py-1.5 text-xs bg-white rounded-none focus:outline-none focus:border-blue-500"
            >
              <option value="">All Vendors</option>
              {vendors.map((v: any) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
          </div>

          <div className="flex items-center space-x-1 text-xs text-slate-600">
            <Package className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="border border-slate-200 px-2 py-1.5 text-xs bg-white rounded-none focus:outline-none focus:border-blue-500"
            >
              <option value="">All Products / Materials</option>
              {items.map((i: any) => (
                <option key={i.id} value={i.id}>{i.name}</option>
              ))}
            </select>
          </div>
        </div>

        <button
          onClick={handleExportCSV}
          disabled={reportData.length === 0}
          className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center space-x-1.5 transition-colors disabled:opacity-50"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export to Excel / CSV</span>
        </button>
      </div>

      {/* Report Data Table */}
      <div className="bg-white border border-slate-200 overflow-x-auto">
        {isLoading ? (
          <div className="py-12 text-center text-slate-400 text-xs">Generating report data from database...</div>
        ) : reportData.length === 0 ? (
          <div className="py-12 text-center text-slate-400 text-xs">
            No records found for the selected report filters.
          </div>
        ) : (
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase tracking-wider text-[11px] font-semibold">
              <tr>
                {Object.keys(reportData[0]).map((key) => (
                  <th key={key} className="py-2.5 px-3 whitespace-nowrap">
                    {key.replace(/([A-Z])/g, ' $1').replace(/^./, (str) => str.toUpperCase())}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono">
              {reportData.map((row: any, idx: number) => (
                <tr key={idx} className="hover:bg-slate-50/70 transition-colors">
                  {Object.keys(reportData[0]).map((key) => (
                    <td key={key} className="py-2 px-3 text-slate-700 whitespace-nowrap">
                      {typeof row[key] === 'number'
                        ? row[key].toLocaleString('en-IN', { maximumFractionDigits: 2 })
                        : String(row[key] ?? '—')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

