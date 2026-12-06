import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  ShoppingBag,
  Plus,
  Search,
  Filter,
  Download,
  Printer,
  Eye,
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  AlertTriangle,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Layers,
  DollarSign,
  User,
  Truck,
  Loader2,
  TrendingUp,
  Pencil,
  CreditCard
} from 'lucide-react';
import { api, downloadAuthorizedFile } from '../../services/api';
import { SalesOrder, OrderDashboardMetrics } from './types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { CreateOrderModal } from './CreateOrderModal';
import { RecordPaymentModal } from './RecordPaymentModal';
import { ApproveRejectModal } from './ApproveRejectModal';
import { CancelOrderModal } from './CancelOrderModal';

export const OrdersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Current status from URL or state
  const statusParam = searchParams.get('status') || 'ALL';

  // Filters State
  const [activeStatus, setActiveStatus] = useState<string>(statusParam);
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('ALL');
  const [customerFilter, setCustomerFilter] = useState('ALL');
  const [assignedFilter, setAssignedFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [deliveryFromDate, setDeliveryFromDate] = useState('');
  const [deliveryToDate, setDeliveryToDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editOrder, setEditOrder] = useState<SalesOrder | null>(null);
  const [paymentOrder, setPaymentOrder] = useState<SalesOrder | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<SalesOrder | null>(null);
  const [approveRejectModal, setApproveRejectModal] = useState<{
    isOpen: boolean;
    mode: 'APPROVE' | 'REJECT';
  }>({
    isOpen: false,
    mode: 'APPROVE'
  });
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  // Sync state when URL status query changes (e.g. from sidebar submenus)
  useEffect(() => {
    const s = searchParams.get('status') || 'ALL';
    setActiveStatus(s);
    setPage(1);
  }, [searchParams]);

  // Dropdown data
  const { data: customers = [] } = useQuery({
    queryKey: ['orderCustomers'],
    queryFn: async () => (await api.get('/orders/customers')).data.data
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['orderEmployees'],
    queryFn: async () => (await api.get('/orders/employees')).data.data
  });

  // Top Metrics Query
  const { data: metrics } = useQuery<OrderDashboardMetrics>({
    queryKey: ['orderMetrics', fromDate, toDate],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (fromDate) params.append('startDate', fromDate);
      if (toDate) params.append('endDate', toDate);
      return (await api.get(`/orders/dashboard-metrics?${params.toString()}`)).data.data;
    }
  });

  // Orders Table Query
  const { data: ordersData, isLoading } = useQuery({
    queryKey: [
      'orders',
      activeStatus,
      paymentStatusFilter,
      customerFilter,
      assignedFilter,
      search,
      fromDate,
      toDate,
      deliveryFromDate,
      deliveryToDate,
      page,
      pageSize,
      sortBy,
      sortOrder
    ],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('page', String(page));
      params.append('limit', String(pageSize));
      params.append('sortBy', sortBy);
      params.append('sortOrder', sortOrder);

      if (activeStatus && activeStatus !== 'ALL') params.append('status', activeStatus);
      if (paymentStatusFilter !== 'ALL') params.append('paymentStatus', paymentStatusFilter);
      if (customerFilter !== 'ALL') params.append('customerId', customerFilter);
      if (assignedFilter !== 'ALL') params.append('assignedToId', assignedFilter);
      if (search.trim()) params.append('search', search.trim());
      if (fromDate) params.append('startDate', fromDate);
      if (toDate) params.append('endDate', toDate);
      if (deliveryFromDate) params.append('deliveryStartDate', deliveryFromDate);
      if (deliveryToDate) params.append('deliveryEndDate', deliveryToDate);

      const res = await api.get(`/orders?${params.toString()}`);
      return res.data;
    }
  });

  const orders: SalesOrder[] = ordersData?.data || [];
  const totalRecords = ordersData?.pagination?.total || 0;
  const totalPages = ordersData?.pagination?.totalPages || 1;

  // Handle Tab Switch
  const handleTabChange = (status: string) => {
    setActiveStatus(status);
    setPage(1);
    if (status === 'ALL') {
      searchParams.delete('status');
      setSearchParams(searchParams);
    } else {
      setSearchParams({ status });
    }
  };

  // Excel Export
  const handleExportExcel = async () => {
    try {
      const params = new URLSearchParams();
      params.append('export', 'excel');
      if (activeStatus && activeStatus !== 'ALL') params.append('status', activeStatus);
      if (paymentStatusFilter !== 'ALL') params.append('paymentStatus', paymentStatusFilter);
      if (customerFilter !== 'ALL') params.append('customerId', customerFilter);
      if (assignedFilter !== 'ALL') params.append('assignedToId', assignedFilter);
      if (search.trim()) params.append('search', search.trim());
      if (fromDate) params.append('startDate', fromDate);
      if (toDate) params.append('endDate', toDate);

      await downloadAuthorizedFile(
        `/orders?${params.toString()}`,
        `Sales_Orders_${new Date().toISOString().split('T')[0]}.xlsx`
      );
    } catch (err: any) {
      alert('Failed to export orders');
    }
  };

  const handlePrintPdf = async (orderId: string) => {
    try {
      await downloadAuthorizedFile(`/orders/${orderId}/pdf`, `Order_${orderId}.pdf`, true);
    } catch (err: any) {
      alert('Failed to generate order PDF');
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. TOP VIEW SWITCHER & ACTIONS */}
      <div className="bg-white border border-slate-200 p-2.5 rounded-none shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        {/* Switcher Tabs */}
        <div className="flex items-center space-x-1 text-xs">
          <button
            type="button"
            onClick={() => navigate('/orders/analytics')}
            className="px-4 py-2 font-semibold text-slate-600 hover:text-slate-900 border-b-2 border-transparent hover:border-slate-300 flex items-center space-x-2 rounded-none transition-all"
          >
            <TrendingUp className="w-3.5 h-3.5 text-slate-400" />
            <span>Order Analytics Dashboard</span>
          </button>
          <button
            type="button"
            className="px-4 py-2 font-bold bg-blue-50 text-blue-700 border-b-2 border-blue-600 flex items-center space-x-2 rounded-none transition-all"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-blue-600" />
            <span>All Orders & Detail</span>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center space-x-2">
          <button
            onClick={handleExportExcel}
            className="px-3.5 py-1.5 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center space-x-1.5 rounded-none shadow-xs transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>Export Excel</span>
          </button>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center space-x-1.5 rounded-none shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Create New Order</span>
          </button>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {/* Total Orders */}
        <div
          onClick={() => handleTabChange('ALL')}
          className={`p-3.5 border rounded-none transition-all cursor-pointer ${
            activeStatus === 'ALL'
              ? 'bg-blue-50/80 border-blue-500 ring-1 ring-blue-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Orders</span>
          <p className="text-xl font-bold text-slate-900 mt-0.5">{metrics?.totalOrders || 0}</p>
          <span className="text-[10px] text-slate-400">All lifetime records</span>
        </div>

        {/* New Orders */}
        <div
          onClick={() => handleTabChange('NEW')}
          className={`p-3.5 border rounded-none transition-all cursor-pointer ${
            activeStatus === 'NEW'
              ? 'bg-sky-50/80 border-sky-500 ring-1 ring-sky-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-sky-600">New Orders</span>
          <p className="text-xl font-bold text-sky-700 mt-0.5">{metrics?.newOrders || 0}</p>
          <span className="text-[10px] text-slate-400">Recently booked</span>
        </div>

        {/* Pending Orders */}
        <div
          onClick={() => handleTabChange('PENDING')}
          className={`p-3.5 border rounded-none transition-all cursor-pointer ${
            activeStatus === 'PENDING' || activeStatus === 'PENDING_APPROVAL'
              ? 'bg-amber-50/80 border-amber-500 ring-1 ring-amber-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Pending Approval</span>
          <p className="text-xl font-bold text-amber-700 mt-0.5">{metrics?.pendingOrders || 0}</p>
          <span className="text-[10px] text-slate-400">Awaiting manager sign-off</span>
        </div>

        {/* In Progress */}
        <div
          onClick={() => handleTabChange('IN_PROGRESS')}
          className={`p-3.5 border rounded-none transition-all cursor-pointer ${
            activeStatus === 'IN_PROGRESS'
              ? 'bg-indigo-50/80 border-indigo-500 ring-1 ring-indigo-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">In Progress</span>
          <p className="text-xl font-bold text-indigo-700 mt-0.5">{metrics?.inProgressOrders || 0}</p>
          <span className="text-[10px] text-slate-400">In production / execution</span>
        </div>

        {/* Completed */}
        <div
          onClick={() => handleTabChange('COMPLETED')}
          className={`p-3.5 border rounded-none transition-all cursor-pointer ${
            activeStatus === 'COMPLETED'
              ? 'bg-emerald-50/80 border-emerald-500 ring-1 ring-emerald-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Completed</span>
          <p className="text-xl font-bold text-emerald-700 mt-0.5">{metrics?.completedOrders || 0}</p>
          <span className="text-[10px] text-slate-400">Delivered & closed</span>
        </div>

        {/* Cancelled */}
        <div
          onClick={() => handleTabChange('CANCELLED')}
          className={`p-3.5 border rounded-none transition-all cursor-pointer ${
            activeStatus === 'CANCELLED'
              ? 'bg-rose-50/80 border-rose-500 ring-1 ring-rose-500'
              : 'bg-white border-slate-200 hover:border-slate-300'
          }`}
        >
          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Cancelled</span>
          <p className="text-xl font-bold text-rose-700 mt-0.5">{metrics?.cancelledOrders || 0}</p>
          <span className="text-[10px] text-slate-400">Revoked orders</span>
        </div>

        {/* Total Order Value */}
        <div className="p-3.5 border border-slate-200 bg-white rounded-none">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total Order Value</span>
          <p className="text-xl font-bold text-blue-700 mt-0.5 font-mono">
            ₹{Number(metrics?.totalOrderValue || 0).toLocaleString('en-IN')}
          </p>
          <span className="text-[10px] text-slate-400">Net active bookings</span>
        </div>
      </div>

      {/* 2. SUBMENUS / STATUS TABS & SEARCH / FILTER CONTROLS */}
      <div className="bg-white border border-slate-200 p-4 rounded-none shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          {/* Submenu Filter Tabs */}
          <div className="flex items-center space-x-1 overflow-x-auto pb-1 sm:pb-0 text-xs">
            {[
              { id: 'ALL', label: 'All Orders' },
              { id: 'NEW', label: 'New Orders' },
              { id: 'PENDING', label: 'Pending Approval' },
              { id: 'IN_PROGRESS', label: 'In Progress' },
              { id: 'COMPLETED', label: 'Completed Orders' },
              { id: 'CANCELLED', label: 'Cancelled Orders' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`px-3 py-1.5 font-bold transition-colors whitespace-nowrap rounded-none border ${
                  activeStatus === tab.id
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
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
              placeholder="Search order #, customer, contact, product..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-none focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>
        </div>

        {/* Dropdown Filters & Date Range Filter */}
        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            {/* Order Date Filter */}
            <div className="flex items-center space-x-1.5 bg-slate-50 px-2.5 py-1 border border-slate-300 rounded-none">
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-[11px] font-semibold text-slate-600">Order From:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => {
                  setFromDate(e.target.value);
                  setPage(1);
                }}
                className="px-1.5 py-0.5 text-xs bg-white border border-slate-200 rounded-none text-slate-800 focus:outline-none"
              />
              <span className="text-[11px] font-semibold text-slate-600 ml-1">To:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => {
                  setToDate(e.target.value);
                  setPage(1);
                }}
                className="px-1.5 py-0.5 text-xs bg-white border border-slate-200 rounded-none text-slate-800 focus:outline-none"
              />
              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                    setPage(1);
                  }}
                  className="ml-1 text-slate-400 hover:text-red-600"
                  title="Clear order dates"
                >
                  <XCircle className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Customer Dropdown */}
            <div className="flex items-center space-x-1.5">
              <span className="text-slate-500 text-[11px] font-medium">Customer:</span>
              <select
                value={customerFilter}
                onChange={(e) => {
                  setCustomerFilter(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-none text-slate-700"
              >
                <option value="ALL">All Customers</option>
                {customers.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Payment Status Dropdown */}
            <div className="flex items-center space-x-1.5">
              <span className="text-slate-500 text-[11px] font-medium">Payment Status:</span>
              <select
                value={paymentStatusFilter}
                onChange={(e) => {
                  setPaymentStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-none text-slate-700"
              >
                <option value="ALL">All Payment Statuses</option>
                <option value="UNPAID">Unpaid</option>
                <option value="PARTIALLY_PAID">Partially Paid</option>
                <option value="PAID">Paid (Settled)</option>
              </select>
            </div>

            {/* Assigned Employee Dropdown */}
            <div className="flex items-center space-x-1.5">
              <span className="text-slate-500 text-[11px] font-medium">Representative:</span>
              <select
                value={assignedFilter}
                onChange={(e) => {
                  setAssignedFilter(e.target.value);
                  setPage(1);
                }}
                className="px-2.5 py-1 bg-slate-50 border border-slate-200 rounded-none text-slate-700"
              >
                <option value="ALL">All Sales Reps</option>
                {employees.map((emp: any) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.firstName} {emp.lastName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* 3. ORDERS TABLE */}
      <div className="bg-white border border-slate-200 rounded-none shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="px-4 py-3">Order Number</th>
                <th className="px-4 py-3">Order Date</th>
                <th className="px-4 py-3">Customer & Contact</th>
                <th className="px-4 py-3">Source Lead</th>
                <th className="px-4 py-3">Products & Quantities</th>
                <th className="px-4 py-3 text-right">Order Value (₹)</th>
                <th className="px-4 py-3 text-center">Payment</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3">Expected Delivery</th>
                <th className="px-4 py-3">Assigned Rep</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                    <span>Loading sales orders...</span>
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-12 text-center text-slate-400">
                    <ShoppingBag className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                    <p className="font-semibold text-slate-600">No Sales Orders Found</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {search || fromDate || activeStatus !== 'ALL'
                        ? 'Try clearing or relaxing your active search and filters.'
                        : 'Click "Create New Order" to record an order or convert a qualified lead.'}
                    </p>
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  const itemsCount = order.items?.length || 0;
                  const totalQty = order.items?.reduce((s, it) => s + Number(it.quantity || 0), 0) || 0;

                  return (
                    <tr key={order.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Order Number */}
                      <td className="px-4 py-3">
                        <Link
                          to={`/orders/${order.id}`}
                          className="font-bold font-mono text-blue-600 hover:text-blue-800 block text-xs"
                        >
                          {order.orderNumber}
                        </Link>
                      </td>

                      {/* Order Date */}
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {new Date(order.orderDate).toLocaleDateString('en-IN')}
                      </td>

                      {/* Customer & Contact */}
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-900">{order.customer?.name || 'Customer'}</p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {order.customer?.contactPerson ? `${order.customer.contactPerson} • ` : ''}
                          {order.customer?.phone}
                        </p>
                      </td>

                      {/* Source Lead */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        {order.lead ? (
                          <Link
                            to={`/leads/${order.lead.id}`}
                            className="font-mono text-blue-600 hover:text-blue-800 font-semibold text-[11px] flex items-center space-x-1"
                          >
                            <span>{order.lead.leadNumber}</span>
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Direct Order</span>
                        )}
                      </td>

                      {/* Products Summary */}
                      <td className="px-4 py-3 max-w-xs">
                        <p className="font-semibold text-slate-800 truncate">
                          {order.items && order.items.length > 0
                            ? order.items.map((it) => it.productNameSnapshot || it.product?.productName).join(', ')
                            : 'Order items'}
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {itemsCount} {itemsCount === 1 ? 'item' : 'items'} • {totalQty} total units
                        </p>
                      </td>

                      {/* Order Value */}
                      <td className="px-4 py-3 text-right whitespace-nowrap font-mono font-bold text-slate-900 text-xs">
                        ₹{Number(order.grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>

                      {/* Payment Status */}
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-none border ${
                            order.paymentStatus === 'PAID'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                              : order.paymentStatus === 'PARTIALLY_PAID'
                              ? 'bg-amber-50 text-amber-700 border-amber-300'
                              : 'bg-rose-50 text-rose-700 border-rose-300'
                          }`}
                        >
                          {order.paymentStatus}
                        </span>
                      </td>

                      {/* Order Status */}
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <StatusBadge status={order.status} />
                      </td>

                      {/* Expected Delivery Date */}
                      <td className="px-4 py-3 whitespace-nowrap text-slate-700 font-medium">
                        {new Date(order.deliveryDate).toLocaleDateString('en-IN')}
                      </td>

                      {/* Assigned Employee */}
                      <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                        {order.assignedTo
                          ? `${order.assignedTo.firstName} ${order.assignedTo.lastName}`
                          : 'Unassigned'}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end space-x-1">
                          <Link
                            to={`/orders/${order.id}`}
                            title="View Full Order"
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 rounded-none transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Link>

                          {/* Edit / Update Order */}
                          {!['COMPLETED', 'CANCELLED'].includes(order.status) && (
                            <button
                              onClick={() => setEditOrder(order)}
                              title="Edit / Update Order"
                              className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-amber-50 border border-slate-200 rounded-none transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {/* Record Payment */}
                          {order.paymentStatus !== 'PAID' && order.status !== 'CANCELLED' && (
                            <button
                              onClick={() => setPaymentOrder(order)}
                              title="Record Customer Payment"
                              className="p-1.5 text-emerald-600 hover:bg-emerald-50 border border-emerald-200 rounded-none transition-colors"
                            >
                              <CreditCard className="w-3.5 h-3.5" />
                            </button>
                          )}

                          <button
                            onClick={() => handlePrintPdf(order.id)}
                            title="Print / Download PDF Confirmation"
                            className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-blue-50 border border-slate-200 rounded-none transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>

                          {['NEW', 'PENDING_APPROVAL'].includes(order.status) && (
                            <button
                              onClick={() => {
                                setSelectedOrder(order);
                                setApproveRejectModal({ isOpen: true, mode: 'APPROVE' });
                              }}
                              title="Approve & Reserve Stock"
                              className="px-2 py-1 bg-blue-50 hover:bg-blue-600 hover:text-white text-blue-700 font-bold border border-blue-200 text-[11px] rounded-none transition-colors"
                            >
                              Approve
                            </button>
                          )}

                          {['APPROVED', 'CONFIRMED', 'IN_PROGRESS', 'PARTIALLY_DISPATCHED'].includes(order.status) && (
                            <Link
                              to={`/orders/${order.id}`}
                              title="Dispatch Order / Create Challan"
                              className="px-2 py-1 bg-indigo-50 hover:bg-indigo-600 hover:text-white text-indigo-700 font-bold border border-indigo-200 text-[11px] rounded-none transition-colors flex items-center space-x-1"
                            >
                              <Truck className="w-3 h-3" />
                              <span>Dispatch</span>
                            </Link>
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
            Showing {orders.length} of {totalRecords} sales orders
          </span>

          <div className="flex items-center space-x-1">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 border border-slate-200 bg-white rounded-none hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4 text-slate-600" />
            </button>
            <span className="px-3 py-1 font-semibold text-slate-700">
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 border border-slate-200 bg-white rounded-none hover:bg-slate-100 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4 text-slate-600" />
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      <CreateOrderModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
      />

      {/* Edit Order Modal */}
      {editOrder && (
        <CreateOrderModal
          isOpen={!!editOrder}
          orderToEdit={editOrder}
          onClose={() => setEditOrder(null)}
          onSuccess={() => {
            setEditOrder(null);
            queryClient.invalidateQueries({ queryKey: ['orders'] });
            queryClient.invalidateQueries({ queryKey: ['orderMetrics'] });
          }}
        />
      )}

      {/* Record Payment Modal */}
      {paymentOrder && (
        <RecordPaymentModal
          isOpen={!!paymentOrder}
          order={paymentOrder}
          onClose={() => setPaymentOrder(null)}
          onSuccess={() => {
            setPaymentOrder(null);
            queryClient.invalidateQueries({ queryKey: ['orders'] });
            queryClient.invalidateQueries({ queryKey: ['orderMetrics'] });
          }}
        />
      )}

      <ApproveRejectModal
        isOpen={approveRejectModal.isOpen}
        mode={approveRejectModal.mode}
        order={selectedOrder}
        onClose={() => setApproveRejectModal({ isOpen: false, mode: 'APPROVE' })}
      />

      <CancelOrderModal
        isOpen={cancelModalOpen}
        order={selectedOrder}
        onClose={() => setCancelModalOpen(false)}
      />
    </div>
  );
};
