import React, { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building,
  Calendar,
  Clock,
  DollarSign,
  FileText,
  Layers,
  ShoppingBag,
  Truck,
  PackageCheck,
  User,
  CheckCircle,
  XCircle,
  AlertTriangle,
  Download,
  Upload,
  Plus,
  Loader2,
  ExternalLink,
  ShieldAlert,
  X,
  Pencil,
  CreditCard
} from 'lucide-react';
import { api } from '../../services/api';
import { SalesOrder, OrderActivity, OrderDocument } from './types';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ApproveRejectModal } from './ApproveRejectModal';
import { CancelOrderModal } from './CancelOrderModal';
import { RecordPaymentModal } from './RecordPaymentModal';
import { CreateOrderModal } from './CreateOrderModal';
import { DispatchOrderModal } from './DispatchOrderModal';

export const OrderDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'overview' | 'products' | 'dispatches' | 'payments' | 'documents' | 'activities'>('overview');

  // Modals state
  const [approveRejectModal, setApproveRejectModal] = useState<{ isOpen: boolean; mode: 'APPROVE' | 'REJECT' }>({
    isOpen: false,
    mode: 'APPROVE'
  });
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [dispatchModalOpen, setDispatchModalOpen] = useState(false);

  // Upload Document State
  const [uploadDocModalOpen, setUploadDocModalOpen] = useState(false);
  const [docType, setDocType] = useState('PO');
  const [docName, setDocName] = useState('');
  const [docPath, setDocPath] = useState('');

  // Fetch Order
  const { data: order, isLoading, error, refetch } = useQuery<SalesOrder>({
    queryKey: ['order', id],
    queryFn: async () => (await api.get(`/orders/${id}`)).data.data,
    enabled: !!id
  });

  // Status Change Mutation
  const statusMutation = useMutation({
    mutationFn: ({ status, reason }: { status: string; reason?: string }) =>
      api.patch(`/orders/${id}/status`, { status, reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['orderMetrics'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to update order status');
    }
  });

  // Mark Dispatch Note Delivered Mutation
  const deliverMutation = useMutation({
    mutationFn: (dispatchId: string) => api.post(`/inventory/dispatch/${dispatchId}/deliver`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['orderMetrics'] });
      queryClient.invalidateQueries({ queryKey: ['stockOutward'] });
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to mark dispatch as delivered');
    }
  });

  // Add Document Mutation
  const addDocMutation = useMutation({
    mutationFn: () =>
      api.post(`/orders/${id}/documents`, {
        documentType: docType,
        fileName: docName.trim() || 'Order_Attachment.pdf',
        originalName: docName.trim() || 'Order_Attachment.pdf',
        filePath: docPath.trim() || '/uploads/orders/doc.pdf',
        fileType: 'application/pdf',
        fileSize: 102400
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['order', id] });
      setUploadDocModalOpen(false);
      setDocName('');
      setDocPath('');
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to upload document');
    }
  });

  if (isLoading) {
    return (
      <div className="h-96 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="p-8 text-center bg-white border border-slate-200">
        <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
        <h3 className="font-bold text-slate-800 text-sm">Order Not Found</h3>
        <p className="text-xs text-slate-500 mt-1">The requested sales order does not exist or has been removed.</p>
        <button
          onClick={() => navigate('/orders')}
          className="mt-4 px-4 py-1.5 bg-blue-600 text-white text-xs font-semibold rounded-none"
        >
          Back to Orders
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 1. TOP HEADER & BREADCRUMBS */}
      <div className="bg-white border border-slate-200 p-4 rounded-none shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => navigate('/orders')}
              className="p-1.5 border border-slate-300 hover:bg-slate-50 rounded-none text-slate-600 transition-colors"
              title="Back to All Orders"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg font-bold text-slate-900 font-mono tracking-tight">{order.orderNumber}</h1>
                <StatusBadge status={order.status} />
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
                <span className="px-2 py-0.5 text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-300 rounded-none">
                  Priority: {order.priority}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Ordered on {new Date(order.orderDate).toLocaleDateString('en-IN')} | Customer:{' '}
                <span className="font-semibold text-slate-800">{order.customer?.name}</span>
              </p>
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setPaymentModalOpen(true)}
              className="px-3 py-1.5 bg-emerald-50 border border-emerald-300 hover:bg-emerald-100 text-emerald-700 font-semibold text-xs flex items-center space-x-1.5 rounded-none shadow-xs"
            >
              <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
              <span>Record Payment</span>
            </button>

            {/* Edit / Update Order */}
            {!['COMPLETED', 'CANCELLED'].includes(order.status) && (
              <button
                onClick={() => setEditModalOpen(true)}
                className="px-3 py-1.5 border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold text-xs flex items-center space-x-1.5 rounded-none shadow-xs"
              >
                <Pencil className="w-3.5 h-3.5 text-amber-600" />
                <span>Edit Order</span>
              </button>
            )}

            {/* Approval Controls */}
            {['NEW', 'PENDING_APPROVAL'].includes(order.status) && (
              <>
                <button
                  onClick={() => setApproveRejectModal({ isOpen: true, mode: 'APPROVE' })}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center space-x-1.5 rounded-none shadow-xs"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>Approve Order</span>
                </button>
                <button
                  onClick={() => setApproveRejectModal({ isOpen: true, mode: 'REJECT' })}
                  className="px-3 py-1.5 bg-white border border-rose-300 text-rose-700 hover:bg-rose-50 font-bold text-xs flex items-center space-x-1.5 rounded-none shadow-xs"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>Reject</span>
                </button>
              </>
            )}

            {['CONFIRMED', 'APPROVED', 'IN_PROGRESS', 'PARTIALLY_DISPATCHED', 'PARTIALLY_COMPLETED'].includes(order.status) &&
              order.items?.some((it) => Number(it.quantity) > Number(it.dispatchedQuantity || 0)) && (
                <button
                  onClick={() => setDispatchModalOpen(true)}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center space-x-1.5 rounded-none shadow-xs"
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>Dispatch Order / Challan</span>
                </button>
              )}

            {order.status === 'DISPATCHED' && (
              <button
                onClick={async () => {
                  const activeNote = order.dispatchNotes?.find((d) => d.status !== 'DELIVERED');
                  if (activeNote) {
                    deliverMutation.mutate(activeNote.id);
                  } else {
                    statusMutation.mutate({ status: 'COMPLETED' });
                  }
                }}
                disabled={deliverMutation.isPending || statusMutation.isPending}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center space-x-1.5 rounded-none shadow-xs"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Mark Delivered & Complete</span>
              </button>
            )}

            {['APPROVED', 'CONFIRMED', 'IN_PROGRESS'].includes(order.status) &&
              order.items?.every((it) => Number(it.dispatchedQuantity || 0) >= Number(it.quantity)) && (
                <button
                  onClick={() => statusMutation.mutate({ status: 'COMPLETED' })}
                  disabled={statusMutation.isPending}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center space-x-1.5 rounded-none shadow-xs"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>Mark as Completed</span>
                </button>
              )}

            {!['COMPLETED', 'DELIVERED', 'CANCELLED'].includes(order.status) && (
              <button
                onClick={() => setCancelModalOpen(true)}
                className="px-3 py-1.5 border border-slate-300 text-slate-500 hover:text-rose-600 hover:bg-rose-50 text-xs font-semibold rounded-none"
              >
                Cancel Order
              </button>
            )}
          </div>
        </div>

        {/* End-to-End Flow Progress Stepper */}
        {(() => {
          const allStockOk = order.items?.every((it) => it.stockInfo?.isStockSufficient !== false);
          const totalOrdered = (order.items || []).reduce((s, it) => s + Number(it.quantity || 0), 0);
          const totalDispatched = (order.items || []).reduce((s, it) => s + Number(it.dispatchedQuantity || 0), 0);
          const step1Done = true;
          const step2Done = ['CONFIRMED', 'APPROVED', 'IN_PROGRESS', 'PARTIALLY_DISPATCHED', 'PARTIALLY_COMPLETED', 'DISPATCHED', 'DELIVERED', 'COMPLETED'].includes(order.status);
          const step3Done = totalDispatched > 0;
          const step4Done = ['DISPATCHED', 'DELIVERED', 'COMPLETED'].includes(order.status) && totalDispatched >= totalOrdered;
          const step5Done = ['DELIVERED', 'COMPLETED'].includes(order.status);

          return (
            <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
              <div className={`p-2 border ${step1Done ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                <span className="font-bold block">1. Inquiry / Order</span>
                <span className="text-[10px]">{order.lead ? `From ${order.lead.leadNumber}` : 'Order Logged'}</span>
              </div>
              <div className={`p-2 border ${step2Done ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800' : 'bg-amber-50/60 border-amber-200 text-amber-800'}`}>
                <span className="font-bold block">2. Order Confirmed</span>
                <span className="text-[10px]">{step2Done ? 'Approved & Active' : 'Pending Approval'}</span>
              </div>
              <div className={`p-2 border ${allStockOk ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800' : 'bg-rose-50/70 border-rose-200 text-rose-800'}`}>
                <span className="font-bold block">3. Inventory Stock</span>
                <span className="text-[10px]">{allStockOk ? 'Stock Ready / Reserved' : 'Stock Shortage (Purchase/GRN needed)'}</span>
              </div>
              <div className={`p-2 border ${step4Done ? 'bg-indigo-50/70 border-indigo-200 text-indigo-800' : step3Done ? 'bg-blue-50/70 border-blue-200 text-blue-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                <span className="font-bold block">4. Order Dispatch</span>
                <span className="text-[10px]">{totalDispatched} / {totalOrdered} units dispatched</span>
              </div>
              <div className={`p-2 border ${step5Done ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800' : 'bg-slate-50 border-slate-200 text-slate-500'}`}>
                <span className="font-bold block">5. Delivered</span>
                <span className="text-[10px]">{step5Done ? 'Order Fulfilled' : 'Awaiting Delivery'}</span>
              </div>
            </div>
          );
        })()}

        {/* 2. TAB HEADERS */}
        <div className="flex items-center space-x-1 border-t border-slate-200 mt-4 pt-3 overflow-x-auto text-xs">
          {[
            { id: 'overview', label: 'Overview' },
            { id: 'products', label: `Products & Stock (${order.items?.length || 0})` },
            { id: 'dispatches', label: `Dispatches & Challans (${order.dispatchNotes?.length || 0})` },
            { id: 'payments', label: 'Payment Information' },
            { id: 'documents', label: `Documents (${order.documents?.length || 0})` },
            { id: 'activities', label: `Activity Timeline (${order.activities?.length || 0})` }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`px-3.5 py-1.5 font-bold transition-colors whitespace-nowrap rounded-none border ${
                activeTab === tab.id
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Customer & Address Details */}
          <div className="bg-white border border-slate-200 p-5 rounded-none space-y-4">
            <div className="flex items-center space-x-2 text-blue-800 border-b border-slate-100 pb-2">
              <Building className="w-4 h-4" />
              <h3 className="text-xs font-bold uppercase tracking-wider">Customer Information</h3>
            </div>
            <div className="text-xs space-y-2">
              <div>
                <p className="text-slate-400 font-medium text-[11px]">Company Name</p>
                <p className="font-bold text-slate-800 text-sm">{order.customer?.name}</p>
                {order.customer?.customerCode && (
                  <span className="font-mono text-[10px] text-slate-500 bg-slate-100 px-1.5 py-0.5">
                    {order.customer.customerCode}
                  </span>
                )}
              </div>
              <div>
                <p className="text-slate-400 font-medium text-[11px]">Contact Person</p>
                <p className="font-semibold text-slate-700">{order.customer?.contactPerson || '-'}</p>
                <p className="text-slate-500 font-mono">{order.customer?.phone}</p>
                {order.customer?.email && <p className="text-slate-500">{order.customer.email}</p>}
              </div>
              {order.customer?.gstin && (
                <div>
                  <p className="text-slate-400 font-medium text-[11px]">GSTIN</p>
                  <p className="font-mono font-semibold text-slate-700">{order.customer.gstin}</p>
                </div>
              )}
              <div className="pt-2 border-t border-slate-100">
                <p className="text-slate-400 font-medium text-[11px]">Billing Address</p>
                <p className="text-slate-700">{order.billingAddress || order.customer?.billingAddress || '-'}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium text-[11px]">Shipping Destination</p>
                <p className="text-slate-700">{order.shippingAddress || order.customer?.shippingAddress || '-'}</p>
              </div>
            </div>
          </div>

          {/* Source Lead & Commercial Terms */}
          <div className="bg-white border border-slate-200 p-5 rounded-none space-y-4">
            <div className="flex items-center space-x-2 text-blue-800 border-b border-slate-100 pb-2">
              <FileText className="w-4 h-4" />
              <h3 className="text-xs font-bold uppercase tracking-wider">Commercial & Source Lead</h3>
            </div>

            <div className="text-xs space-y-2.5">
              {order.lead ? (
                <div className="p-3 bg-blue-50/60 border border-blue-200 space-y-1">
                  <span className="text-[10px] font-bold text-blue-900 uppercase tracking-wider block">
                    Source CRM Lead:
                  </span>
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-bold text-blue-700">{order.lead.leadNumber}</span>
                    <Link
                      to={`/leads/${order.lead.id}`}
                      className="text-blue-600 hover:text-blue-800 text-[11px] font-bold flex items-center space-x-1"
                    >
                      <span>View Lead Profile</span>
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                  <p className="text-slate-600 text-[11px]">{order.lead.companyName}</p>
                </div>
              ) : (
                <p className="text-slate-500 italic text-xs">Direct Order (No source CRM lead linked)</p>
              )}

              <div>
                <p className="text-slate-400 font-medium text-[11px]">Payment Terms</p>
                <p className="font-semibold text-slate-800">{order.paymentTerms || 'NET_30'}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium text-[11px]">Delivery Terms</p>
                <p className="text-slate-700">{order.deliveryTerms || 'Ex-Works'}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium text-[11px]">Freight Terms</p>
                <p className="text-slate-700">{order.freightTerms || 'As per actuals'}</p>
              </div>
              <div>
                <p className="text-slate-400 font-medium text-[11px]">Warranty Terms</p>
                <p className="text-slate-700">{order.warrantyTerms || '12 Months standard'}</p>
              </div>
              {order.specialInstructions && (
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-slate-400 font-medium text-[11px]">Special Instructions</p>
                  <p className="text-slate-700">{order.specialInstructions}</p>
                </div>
              )}
            </div>
          </div>

          {/* Delivery & Financial Summary */}
          <div className="bg-white border border-slate-200 p-5 rounded-none space-y-4">
            <div className="flex items-center space-x-2 text-blue-800 border-b border-slate-100 pb-2">
              <Truck className="w-4 h-4" />
              <h3 className="text-xs font-bold uppercase tracking-wider">Delivery & Summary</h3>
            </div>

            <div className="text-xs space-y-2">
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Order Date:</span>
                <span className="font-semibold text-slate-800">
                  {new Date(order.orderDate).toLocaleDateString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Expected Delivery:</span>
                <span className="font-bold text-blue-700">
                  {new Date(order.deliveryDate).toLocaleDateString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Assigned Representative:</span>
                <span className="font-semibold text-slate-800">
                  {order.assignedTo ? `${order.assignedTo.firstName} ${order.assignedTo.lastName}` : 'Unassigned'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">Created By:</span>
                <span className="text-slate-700">
                  {order.createdBy ? `${order.createdBy.firstName} ${order.createdBy.lastName}` : 'System'}
                </span>
              </div>

              {order.approvedBy && (
                <div className="flex justify-between">
                  <span className="text-slate-500 font-medium">Approved By:</span>
                  <span className="text-emerald-700 font-semibold">
                    {order.approvedBy.firstName} {order.approvedBy.lastName} (
                    {order.approvedAt ? new Date(order.approvedAt).toLocaleDateString('en-IN') : ''})
                  </span>
                </div>
              )}

              {order.cancellationReason && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800">
                  <span className="font-bold block text-[10px] uppercase">Cancellation Reason:</span>
                  <p className="text-[11px]">{order.cancellationReason}</p>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 space-y-1 font-mono text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span>₹{Number(order.subTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Discount:</span>
                  <span className="text-red-600">-₹{Number(order.discountAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST Taxes:</span>
                  <span>₹{Number(order.taxAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <div className="flex justify-between font-bold text-slate-900 text-sm pt-1 border-t border-slate-200">
                  <span>Grand Total:</span>
                  <span className="text-blue-700">₹{Number(order.grandTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 4. TAB 2: PRODUCTS TABLE */}
      {activeTab === 'products' && (
        <div className="bg-white border border-slate-200 rounded-none overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">Ordered Products & Line Items</h3>
            <span className="text-xs text-slate-500">Historical line items are locked to preserve audit integrity</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px] border-b border-slate-200">
                <tr>
                  <th className="p-3">#</th>
                  <th className="p-3">Product Name & Code</th>
                  <th className="p-3 text-right">Ordered</th>
                  <th className="p-3 text-right">Stock Available</th>
                  <th className="p-3 text-right">Reserved / Dispatched</th>
                  <th className="p-3">Unit</th>
                  <th className="p-3 text-right">Unit Rate (₹)</th>
                  <th className="p-3 text-center">GST %</th>
                  <th className="p-3 text-right">Total Amount (₹)</th>
                  <th className="p-3">Fulfillment Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {order.items?.map((it, idx) => {
                  const ordered = Number(it.quantity || 0);
                  const dispatched = Number(it.dispatchedQuantity || 0);
                  const allocated = Number(it.allocatedQuantity || 0);
                  const avail = Number(it.stockInfo?.availableStock ?? 0);
                  const baseUnit = it.stockInfo?.baseUnit || it.product?.baseUnit || it.unit || 'KG';
                  const baseQty = Number(it.baseQuantity ?? ordered);
                  const remaining = Math.max(0, ordered - dispatched);
                  const sufficient = it.stockInfo?.isStockSufficient !== false;

                  return (
                    <tr key={it.id || idx} className="hover:bg-slate-50/60">
                      <td className="p-3 font-bold text-slate-400">{idx + 1}</td>
                      <td className="p-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-bold text-slate-800">{it.productNameSnapshot || it.product?.productName}</p>
                          {it.product?.brand && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              {it.product.brand}
                            </span>
                          )}
                          {it.variant?.packLabel && (
                            <span className="px-1.5 py-0.5 text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {it.variant.packLabel}
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] font-mono text-slate-400">
                          {it.productCodeSnapshot || it.product?.productCode || 'PROD'}
                        </p>
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-slate-900">
                        <div>{ordered.toLocaleString()}</div>
                        {(it.variant || it.unit !== baseUnit) && (
                          <div className="text-[10px] font-normal text-slate-500">
                            ({baseQty.toFixed(3)} {baseUnit})
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-right font-mono">
                        <span className={`font-bold ${avail > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                          {avail.toLocaleString()} {baseUnit}
                        </span>
                      </td>
                      <td className="p-3 text-right font-mono text-xs">
                        <span className="text-blue-700 font-semibold">{allocated} {baseUnit} Res</span>
                        <span className="text-slate-300 mx-1">/</span>
                        <span className="text-indigo-700 font-bold">{dispatched} {it.unit} Disp</span>
                      </td>
                      <td className="p-3 text-slate-600">{it.unit}</td>
                      <td className="p-3 text-right font-mono text-slate-700">
                        ₹{Number(it.unitRate).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-3 text-center text-slate-600">{it.taxRate || 18}%</td>
                      <td className="p-3 text-right font-mono font-bold text-slate-900">
                        ₹{Number(it.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </td>
                      <td className="p-3">
                        {remaining === 0 ? (
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            FULLY DISPATCHED
                          </span>
                        ) : sufficient ? (
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                            READY ({remaining} left)
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            SHORT {it.stockInfo?.shortfallQty} {baseUnit}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4B. TAB: DISPATCHES & CHALLANS */}
      {activeTab === 'dispatches' && (
        <div className="bg-white border border-slate-200 rounded-none overflow-hidden shadow-xs">
          <div className="p-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">
                Dispatch Notes & Delivery Challans
              </h3>
              <p className="text-[11px] text-slate-500">
                Physical warehouse outward shipments and delivery confirmation logs
              </p>
            </div>
            {['CONFIRMED', 'APPROVED', 'IN_PROGRESS', 'PARTIALLY_DISPATCHED', 'PARTIALLY_COMPLETED'].includes(order.status) &&
              order.items?.some((it) => Number(it.quantity) > Number(it.dispatchedQuantity || 0)) && (
                <button
                  onClick={() => setDispatchModalOpen(true)}
                  className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center space-x-1.5 rounded-none"
                >
                  <Truck className="w-3.5 h-3.5" />
                  <span>New Dispatch Challan</span>
                </button>
              )}
          </div>

          {!order.dispatchNotes || order.dispatchNotes.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-400">
              <Truck className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="font-semibold text-slate-600">No dispatches recorded for this order yet.</p>
              <p className="mt-1">Approve/confirm the order and click "Dispatch Order / Challan" to deduct stock and ship.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {order.dispatchNotes.map((dn) => (
                <div key={dn.id} className="p-4 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center space-x-3">
                      <span className="font-mono font-bold text-sm text-indigo-700">{dn.dispatchNumber}</span>
                      <StatusBadge status={dn.status} />
                      <span className="text-slate-500">
                        Date: {new Date(dn.dispatchDate).toLocaleDateString('en-IN')}
                      </span>
                      <span className="text-slate-500">
                        Warehouse: <strong className="text-slate-800">{dn.warehouse?.name || 'Warehouse'}</strong>
                      </span>
                    </div>

                    {dn.status !== 'DELIVERED' && (
                      <button
                        onClick={() => deliverMutation.mutate(dn.id)}
                        disabled={deliverMutation.isPending}
                        className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-none"
                      >
                        Mark Delivered
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-slate-50 p-2.5 border border-slate-200 text-[11px]">
                    <div>
                      <span className="text-slate-400 block">Challan #</span>
                      <span className="font-mono font-semibold text-slate-800">{dn.challanNumber || dn.dispatchNumber}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Vehicle #</span>
                      <span className="font-mono font-semibold text-slate-800">{dn.vehicleNumber || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Transporter</span>
                      <span className="font-semibold text-slate-800">{dn.transporterName || 'Self Delivery'}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">LR / E-Way Bill</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {dn.lrNumber || '—'} {dn.ewayBillNumber ? `| EWB: ${dn.ewayBillNumber}` : ''}
                      </span>
                    </div>
                  </div>

                  {dn.items && dn.items.length > 0 && (
                    <table className="w-full text-left text-[11px] border border-slate-200">
                      <thead className="bg-slate-50 text-slate-600 font-bold uppercase text-[10px]">
                        <tr>
                          <th className="p-2">Item</th>
                          <th className="p-2">Batch #</th>
                          <th className="p-2 text-right">Dispatched Qty</th>
                          <th className="p-2 text-right">Delivered Qty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {dn.items.map((dit) => (
                          <tr key={dit.id}>
                            <td className="p-2 font-semibold text-slate-800">
                              {dit.item?.name} ({dit.item?.itemCode})
                            </td>
                            <td className="p-2 font-mono text-slate-600">{dit.batch?.batchNumber || '—'}</td>
                            <td className="p-2 text-right font-mono font-bold text-indigo-700">
                              {Number(dit.dispatchedQuantity)} {dit.item?.unit || 'KG'}
                            </td>
                            <td className="p-2 text-right font-mono font-bold text-emerald-700">
                              {Number(dit.deliveredQuantity)} {dit.item?.unit || 'KG'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 5. TAB 3: PAYMENT INFORMATION */}
      {activeTab === 'payments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 p-4 rounded-none shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Order Value</span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                ₹{Number(order.grandTotal).toLocaleString('en-IN')}
              </p>
              <span className="text-[10px] text-slate-400">Inclusive of all taxes & charges</span>
            </div>

            <div className="bg-white border border-slate-200 p-4 rounded-none shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Advance Required</span>
              <p className="text-2xl font-bold text-blue-700 mt-1">
                ₹{Number(order.advanceAmount || 0).toLocaleString('en-IN')}
              </p>
              <span className="text-[10px] text-slate-400">
                {order.advancePercentage}% per commercial agreement
              </span>
            </div>

            <div className="bg-white border border-slate-200 p-4 rounded-none shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Total Paid / Received</span>
              <p className="text-2xl font-bold text-emerald-700 mt-1">
                ₹{Number(order.paidAmount || 0).toLocaleString('en-IN')}
              </p>
              <span className="text-[10px] text-slate-400">Recorded against this order</span>
            </div>

            <div className="bg-white border border-slate-200 p-4 rounded-none shadow-xs">
              <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">Outstanding Balance</span>
              <p className="text-2xl font-bold text-rose-700 mt-1">
                ₹{Number(order.remainingAmount || 0).toLocaleString('en-IN')}
              </p>
              <span className="text-[10px] text-slate-400">Due before dispatch / settlement</span>
            </div>
          </div>

          <div className="bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">Payment Audit & Transactions</h3>
                <p className="text-xs text-slate-500">Record incoming advance payments, wire transfers, or cheques</p>
              </div>
              <button
                onClick={() => setPaymentModalOpen(true)}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center space-x-1.5 rounded-none shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Record New Payment</span>
              </button>
            </div>

            {(() => {
              const paymentActs = (order.activities || []).filter((a: any) => a.activityType === 'PAYMENT_RECORDED');
              if (Number(order.paidAmount || 0) === 0 && paymentActs.length === 0) {
                return (
                  <p className="text-xs text-slate-400 py-4 text-center italic">
                    No payment has been recorded yet. Click "Record New Payment" to log an advance transaction.
                  </p>
                );
              }

              return (
                <div className="space-y-4">
                  <div className="p-3 bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex justify-between items-center">
                    <div>
                      <span className="font-bold">Total ₹{Number(order.paidAmount || 0).toLocaleString('en-IN')} Received</span>
                      <span className="text-slate-500 ml-2">({order.paymentStatus})</span>
                    </div>
                    <span className="font-bold text-rose-700">
                      Remaining: ₹{Number(order.remainingAmount || 0).toLocaleString('en-IN')}
                    </span>
                  </div>

                  {paymentActs.length > 0 && (
                    <div className="overflow-x-auto border border-slate-200">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider">
                            <th className="p-2.5">Date & Time</th>
                            <th className="p-2.5">Transaction Details</th>
                            <th className="p-2.5">Recorded By</th>
                            <th className="p-2.5 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {paymentActs.map((act: any) => (
                            <tr key={act.id} className="hover:bg-slate-50">
                              <td className="p-2.5 whitespace-nowrap font-mono text-slate-600">
                                {new Date(act.createdAt).toLocaleString()}
                              </td>
                              <td className="p-2.5 font-semibold text-slate-800">
                                {act.description}
                              </td>
                              <td className="p-2.5 text-slate-600">
                                {act.performedByName || 'Accounts Rep'}
                              </td>
                              <td className="p-2.5 text-center">
                                <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase">
                                  Verified
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* 6. TAB 4: DOCUMENTS */}
      {activeTab === 'documents' && (
        <div className="bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">Order Documents & Attachments</h3>
              <p className="text-xs text-slate-500">Customer Purchase Orders, Signed Quotations, and Technical Specs</p>
            </div>
            <button
              onClick={() => setUploadDocModalOpen(true)}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center space-x-1.5 rounded-none shadow-xs"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Attach Document</span>
            </button>
          </div>

          {order.documents && order.documents.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {order.documents.map((doc) => (
                <div key={doc.id} className="py-3 flex items-center justify-between text-xs">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-[10px] rounded-none border border-blue-200">
                      {doc.documentType}
                    </div>
                    <div>
                      <p className="font-bold text-slate-800">{doc.originalName || doc.fileName}</p>
                      <p className="text-[10px] text-slate-400">
                        Uploaded by {doc.uploadedByName || 'User'} on{' '}
                        {new Date(doc.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                  </div>
                  <a
                    href={doc.filePath}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-50 border border-slate-200 rounded-none flex items-center space-x-1 text-xs"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-6 text-center italic">
              No documents attached to this order yet.
            </p>
          )}
        </div>
      )}

      {/* 7. TAB 5: ACTIVITY TIMELINE */}
      {activeTab === 'activities' && (
        <div className="bg-white border border-slate-200 p-5 rounded-none shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-2">
            <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">Audit & Status Activity Timeline</h3>
            <p className="text-xs text-slate-500">Immutable chronological log of all order modifications, approvals and status transitions</p>
          </div>

          <div className="space-y-4 pt-2">
            {order.activities?.map((act, idx) => (
              <div key={act.id || idx} className="flex items-start space-x-3 text-xs">
                <div className="w-2.5 h-2.5 bg-blue-600 rounded-none mt-1 flex-shrink-0" />
                <div className="flex-1 bg-slate-50/70 border border-slate-200 p-3 rounded-none">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold text-slate-800 uppercase text-[10px] tracking-wider px-1.5 py-0.5 bg-white border border-slate-200">
                      {act.activityType}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {new Date(act.createdAt).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <p className="text-slate-700">{act.description}</p>
                  <p className="text-[10px] text-slate-400 mt-1">Logged by: {act.performedByName || 'System'}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      <ApproveRejectModal
        isOpen={approveRejectModal.isOpen}
        mode={approveRejectModal.mode}
        order={order}
        onClose={() => setApproveRejectModal({ isOpen: false, mode: 'APPROVE' })}
      />

      <CancelOrderModal
        isOpen={cancelModalOpen}
        order={order}
        onClose={() => setCancelModalOpen(false)}
      />

      <RecordPaymentModal
        isOpen={paymentModalOpen}
        order={order}
        onClose={() => setPaymentModalOpen(false)}
        onSuccess={() => refetch()}
      />

      <DispatchOrderModal
        isOpen={dispatchModalOpen}
        order={order}
        onClose={() => setDispatchModalOpen(false)}
        onSuccess={() => refetch()}
      />

      {/* Edit Order Modal */}
      {order && (
        <CreateOrderModal
          isOpen={editModalOpen}
          orderToEdit={order}
          onClose={() => setEditModalOpen(false)}
          onSuccess={() => {
            setEditModalOpen(false);
            refetch();
            queryClient.invalidateQueries({ queryKey: ['orders'] });
            queryClient.invalidateQueries({ queryKey: ['order', id] });
            queryClient.invalidateQueries({ queryKey: ['orderMetrics'] });
          }}
        />
      )}

      {/* Upload Document Modal */}
      {uploadDocModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white border border-slate-200 shadow-2xl w-full max-w-md rounded-none overflow-hidden animate-in fade-in-50 duration-200">
            <div className="px-5 py-3.5 bg-blue-700 text-white flex items-center justify-between">
              <h3 className="font-bold text-sm tracking-tight">Attach Order Document</h3>
              <button onClick={() => setUploadDocModalOpen(false)} className="text-white hover:bg-white/20 p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addDocMutation.mutate();
              }}
              className="p-5 space-y-4 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">Document Type</label>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="w-full p-2 border border-slate-300 rounded-none bg-white"
                >
                  <option value="PO">Customer Purchase Order (PO)</option>
                  <option value="QUOTATION">Signed Quotation</option>
                  <option value="SPECIFICATION">Technical Specifications</option>
                  <option value="CONTRACT">Commercial Agreement / Contract</option>
                  <option value="OTHER">Other Supporting Document</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Document Title / File Name *</label>
                <input
                  type="text"
                  required
                  value={docName}
                  onChange={(e) => setDocName(e.target.value)}
                  placeholder="e.g. PO_APEX_2026_APPROVED.pdf"
                  className="w-full p-2 border border-slate-300 rounded-none"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">File Storage Path / Reference</label>
                <input
                  type="text"
                  value={docPath}
                  onChange={(e) => setDocPath(e.target.value)}
                  placeholder="/uploads/orders/doc.pdf"
                  className="w-full p-2 border border-slate-300 rounded-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUploadDocModalOpen(false)}
                  className="px-3.5 py-1.5 border border-slate-300 rounded-none"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addDocMutation.isPending}
                  className="px-4 py-1.5 bg-blue-600 text-white font-bold rounded-none flex items-center space-x-1"
                >
                  {addDocMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Attach Document</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
