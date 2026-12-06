import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Receipt,
  Plus,
  Search,
  Filter,
  DollarSign,
  Calendar,
  CreditCard,
  Building,
  Trash2,
  FileText,
  Tag,
  TrendingDown,
  Clock,
  CheckCircle,
  X,
  Loader2,
  PieChart as PieChartIcon
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { api } from '../services/api';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

export const ExpensesPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedMethod, setSelectedMethod] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [newCategoryModalOpen, setNewCategoryModalOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');

  // Add Expense Form State
  const [formData, setFormData] = useState({
    categoryId: '',
    title: '',
    description: '',
    amount: '',
    gstAmount: '0',
    expenseDate: new Date().toISOString().split('T')[0],
    paymentMethod: 'BANK_TRANSFER',
    paidTo: '',
    referenceNumber: '',
    notes: ''
  });

  // Queries
  const { data: dashboardData, isLoading: loadingDash } = useQuery({
    queryKey: ['expensesDashboard'],
    queryFn: async () => (await api.get('/expenses/dashboard')).data.data
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['expenseCategories'],
    queryFn: async () => (await api.get('/expenses/categories')).data.data
  });

  const { data: expensesData, isLoading: loadingExpenses } = useQuery({
    queryKey: ['expensesList', search, selectedCategory, selectedMethod, startDate, endDate, page],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search) params.append('search', search);
      if (selectedCategory !== 'ALL') params.append('categoryId', selectedCategory);
      if (selectedMethod !== 'ALL') params.append('paymentMethod', selectedMethod);
      if (startDate) params.append('startDate', startDate);
      if (endDate) params.append('endDate', endDate);
      params.append('page', String(page));
      params.append('limit', '15');
      return (await api.get(`/expenses?${params.toString()}`)).data;
    }
  });

  // Mutations
  const createExpenseMutation = useMutation({
    mutationFn: async (payload: any) => await api.post('/expenses', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expensesList'] });
      queryClient.invalidateQueries({ queryKey: ['expensesDashboard'] });
      queryClient.invalidateQueries({ queryKey: ['businessProfitLoss'] });
      setModalOpen(false);
      setFormData({
        categoryId: '',
        title: '',
        description: '',
        amount: '',
        gstAmount: '0',
        expenseDate: new Date().toISOString().split('T')[0],
        paymentMethod: 'BANK_TRANSFER',
        paidTo: '',
        referenceNumber: '',
        notes: ''
      });
    },
    onError: (err: any) => {
      alert(err.response?.data?.error || 'Failed to create expense');
    }
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (payload: { name: string; description?: string }) =>
      await api.post('/expenses/categories', payload),
    onSuccess: (res: any) => {
      queryClient.invalidateQueries({ queryKey: ['expenseCategories'] });
      setNewCategoryModalOpen(false);
      setNewCategoryName('');
      setNewCategoryDesc('');
      if (res.data?.data?.id) {
        setFormData(prev => ({ ...prev, categoryId: res.data.data.id }));
      }
    },
    onError: (err: any) => {
      alert(err.response?.data?.error || 'Failed to create category');
    }
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: async (id: string) => await api.delete(`/expenses/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['expensesList'] });
      queryClient.invalidateQueries({ queryKey: ['expensesDashboard'] });
      queryClient.invalidateQueries({ queryKey: ['businessProfitLoss'] });
    }
  });

  const handleSubmitExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.categoryId || !formData.title || !formData.amount) {
      alert('Please fill all required fields (Category, Title, Amount)');
      return;
    }
    createExpenseMutation.mutate({
      ...formData,
      amount: Number(formData.amount),
      gstAmount: Number(formData.gstAmount || 0)
    });
  };

  const expenses = expensesData?.data || [];
  const pagination = expensesData?.pagination || { total: 0, totalPages: 1 };

  const thisMonthExpenses = Number(dashboardData?.thisMonthExpenses ?? dashboardData?.totalExpensesThisMonth ?? 0);
  const todayExpenses = Number(dashboardData?.todayExpenses ?? dashboardData?.totalExpensesToday ?? 0);
  const topCategory = dashboardData?.categoryBreakdown?.[0];
  const topCategoryAmount = Number(topCategory?.value ?? topCategory?.amount ?? 0);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Action Bar (Clean Header) */}
      <div className="bg-white border border-slate-200 p-3 shadow-2xs flex justify-end">
        <button
          onClick={() => setModalOpen(true)}
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs flex items-center space-x-2 shadow-xs transition-colors rounded-none"
        >
          <Plus className="w-4 h-4" />
          <span>Record New Expense</span>
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">This Month Expenses</span>
            <DollarSign className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">
            ₹{thisMonthExpenses.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Current calendar month overheads</p>
        </div>

        <div className="bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Today's Expenses</span>
            <Clock className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">
            ₹{todayExpenses.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">Cash & electronic outlays recorded today</p>
        </div>

        <div className="bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Top Expense Category</span>
            <Tag className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-lg font-bold text-slate-900 truncate">
            {topCategory?.name || 'N/A'}
          </div>
          <p className="text-[11px] text-slate-400 mt-1">
            {topCategory
              ? `₹${topCategoryAmount.toLocaleString('en-IN')} this month`
              : 'No entries recorded'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Active Categories</span>
            <Building className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-black text-slate-900">{categories.length}</div>
          <p className="text-[11px] text-slate-400 mt-1">Configured expenditure heads</p>
        </div>
      </div>

      {/* Analytics Charts */}
      {dashboardData?.categoryBreakdown && dashboardData.categoryBreakdown.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 p-4 shadow-2xs">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4 flex items-center space-x-2">
              <PieChartIcon className="w-4 h-4 text-blue-600" />
              <span>Expenditure by Category (This Month)</span>
            </h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={dashboardData.categoryBreakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    innerRadius={45}
                    paddingAngle={3}
                  >
                    {dashboardData.categoryBreakdown.map((_: any, index: number) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: any) => [
                      `₹${Number(val).toLocaleString('en-IN')}`,
                      'Amount'
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-4 shadow-2xs">
            <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-4 flex items-center space-x-2">
              <TrendingDown className="w-4 h-4 text-emerald-600" />
              <span>Monthly Expense Trend (Last 6 Months)</span>
            </h3>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboardData.monthlyTrend || []}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(val) => `₹${val >= 1000 ? `${(val / 1000).toFixed(0)}k` : val}`}
                  />
                  <Tooltip
                    formatter={(val: any) => [
                      `₹${Number(val).toLocaleString('en-IN')}`,
                      'Total Expenses'
                    ]}
                  />
                  <Bar dataKey="total" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 p-3 shadow-2xs flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search by title, description, payee or ref #..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-none"
          />
        </div>

        <select
          value={selectedCategory}
          onChange={(e) => {
            setSelectedCategory(e.target.value);
            setPage(1);
          }}
          className="text-xs border border-slate-300 py-1.5 px-3 focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
        >
          <option value="ALL">All Categories</option>
          {categories.map((c: any) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>

        <select
          value={selectedMethod}
          onChange={(e) => {
            setSelectedMethod(e.target.value);
            setPage(1);
          }}
          className="text-xs border border-slate-300 py-1.5 px-3 focus:outline-none focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
        >
          <option value="ALL">All Payment Methods</option>
          <option value="CASH">Cash</option>
          <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
          <option value="UPI">UPI</option>
          <option value="CHEQUE">Cheque</option>
          <option value="CARD">Credit/Debit Card</option>
        </select>

        <div className="flex items-center space-x-2 text-xs">
          <input
            type="date"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 py-1.5 px-2 text-xs rounded-none"
            title="From Date"
          />
          <span className="text-slate-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
            className="border border-slate-300 py-1.5 px-2 text-xs rounded-none"
            title="To Date"
          />
        </div>
      </div>

      {/* Expenses Register Table */}
      <div className="bg-white border border-slate-200 overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                <th className="p-3">Date</th>
                <th className="p-3">Expense #</th>
                <th className="p-3">Category</th>
                <th className="p-3">Title & Details</th>
                <th className="p-3">Paid To</th>
                <th className="p-3">Payment Method</th>
                <th className="p-3">Ref #</th>
                <th className="p-3 text-right">Taxable</th>
                <th className="p-3 text-right">GST</th>
                <th className="p-3 text-right">Total Amount</th>
                <th className="p-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingExpenses ? (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" />
                    <span className="block mt-2">Loading expenses...</span>
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-slate-400">
                    No expense records found matching current criteria.
                  </td>
                </tr>
              ) : (
                expenses.map((exp: any) => (
                  <tr key={exp.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3 whitespace-nowrap text-slate-700 font-medium">
                      {new Date(exp.expenseDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </td>
                    <td className="p-3 font-mono font-semibold text-blue-600">
                      {exp.expenseNumber || 'EXP-AUTO'}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 bg-slate-100 text-slate-800 font-semibold rounded-none border border-slate-200">
                        {exp.category?.name || 'General'}
                      </span>
                    </td>
                    <td className="p-3 max-w-xs">
                      <p className="font-semibold text-slate-900 truncate">{exp.title}</p>
                      {exp.description && (
                        <p className="text-[11px] text-slate-500 truncate">{exp.description}</p>
                      )}
                    </td>
                    <td className="p-3 whitespace-nowrap text-slate-700 font-medium">
                      {exp.paidTo || '—'}
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-700 font-medium text-[11px] border border-blue-100">
                        {exp.paymentMethod.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-slate-600 whitespace-nowrap">
                      {exp.referenceNumber || '—'}
                    </td>
                    <td className="p-3 text-right font-medium text-slate-700">
                      ₹{Number(exp.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-3 text-right text-slate-500">
                      ₹{Number(exp.gstAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-3 text-right font-bold text-slate-900">
                      ₹{Number(exp.totalAmount || exp.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={() => {
                          if (confirm(`Are you sure you want to delete expense "${exp.title}"?`)) {
                            deleteExpenseMutation.mutate(exp.id);
                          }
                        }}
                        className="p-1 text-slate-400 hover:text-rose-600 transition-colors"
                        title="Delete expense"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        {pagination.totalPages > 1 && (
          <div className="p-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 bg-slate-50">
            <span>
              Showing Page {page} of {pagination.totalPages} ({pagination.total} records)
            </span>
            <div className="flex space-x-1">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-2.5 py-1 bg-white border border-slate-300 disabled:opacity-50"
              >
                Previous
              </button>
              <button
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-2.5 py-1 bg-white border border-slate-300 disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add Expense Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <div className="flex items-center space-x-2">
                <Receipt className="w-4 h-4 text-blue-600" />
                <h2 className="font-bold text-sm text-slate-800">Record Other Business Expense</h2>
              </div>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitExpense} className="p-4 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Expense Date *</label>
                  <input
                    type="date"
                    required
                    value={formData.expenseDate}
                    onChange={(e) => setFormData({ ...formData, expenseDate: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-slate-700 font-semibold">Category *</label>
                    <button
                      type="button"
                      onClick={() => setNewCategoryModalOpen(true)}
                      className="text-blue-600 hover:underline text-[11px] font-semibold"
                    >
                      + New Category
                    </button>
                  </div>
                  <select
                    required
                    value={formData.categoryId}
                    onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
                  >
                    <option value="">Select Category</option>
                    {categories.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Expense Title / Particulars *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Factory Electricity Bill - Torrent Power"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Taxable Amount (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    placeholder="0.00"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none font-bold"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">GST Amount (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    placeholder="0.00"
                    value={formData.gstAmount}
                    onChange={(e) => setFormData({ ...formData, gstAmount: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Payment Method</label>
                  <select
                    value={formData.paymentMethod}
                    onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none bg-white"
                  >
                    <option value="BANK_TRANSFER">Bank Transfer / NEFT / RTGS</option>
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI / QR Code</option>
                    <option value="CHEQUE">Cheque</option>
                    <option value="CARD">Credit/Debit Card</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Paid To / Beneficiary</label>
                  <input
                    type="text"
                    placeholder="e.g. Torrent Power Ltd / Landlord / Staff Name"
                    value={formData.paidTo}
                    onChange={(e) => setFormData({ ...formData, paidTo: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Transaction / Reference #</label>
                  <input
                    type="text"
                    placeholder="e.g. UTR-982348, CHQ-00129"
                    value={formData.referenceNumber}
                    onChange={(e) => setFormData({ ...formData, referenceNumber: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Notes / Narration</label>
                  <input
                    type="text"
                    placeholder="Optional remarks"
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-600 hover:bg-slate-50 font-semibold rounded-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createExpenseMutation.isPending}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center space-x-2 shadow-xs rounded-none disabled:opacity-50"
                >
                  {createExpenseMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle className="w-4 h-4" />
                  )}
                  <span>Save Expense</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Category Modal */}
      {newCategoryModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 z-60 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 shadow-xl w-full max-w-md">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
              <h3 className="font-bold text-sm text-slate-800">Add New Expense Category</h3>
              <button
                onClick={() => setNewCategoryModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Category Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Legal & Professional Fees"
                  value={newCategoryName}
                  onChange={(e) => setNewCategoryName(e.target.value)}
                  className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Description</label>
                <input
                  type="text"
                  placeholder="Optional details"
                  value={newCategoryDesc}
                  onChange={(e) => setNewCategoryDesc(e.target.value)}
                  className="w-full border border-slate-300 p-2 focus:ring-1 focus:ring-blue-500 rounded-none"
                />
              </div>
              <div className="pt-3 border-t border-slate-200 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setNewCategoryModalOpen(false)}
                  className="px-3 py-1.5 border border-slate-300 text-slate-600 hover:bg-slate-50 font-semibold rounded-none"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!newCategoryName.trim()) {
                      alert('Category name is required');
                      return;
                    }
                    createCategoryMutation.mutate({
                      name: newCategoryName.trim(),
                      description: newCategoryDesc.trim()
                    });
                  }}
                  disabled={createCategoryMutation.isPending}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-none disabled:opacity-50"
                >
                  Create Category
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

