import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ShoppingCart,
  FileText,
  DollarSign,
  Plus,
  Search,
  CheckCircle,
  AlertTriangle,
  PackageCheck,
  CreditCard,
  X,
  Loader2
} from 'lucide-react';
import { api } from '../services/api';
import { StatusBadge } from '../components/common/StatusBadge';

export const SalesPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'orders' | 'invoices'>('orders');
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [stockCheckModal, setStockCheckModal] = useState<any>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<any>(null);

  const queryClient = useQueryClient();

  const { data: orders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ['salesOrders'],
    queryFn: async () => (await api.get('/sales/orders')).data.data
  });

  const { data: invoices = [], isLoading: invoicesLoading } = useQuery({
    queryKey: ['salesInvoices'],
    queryFn: async () => (await api.get('/sales/invoices')).data.data
  });

  const { data: customers = [] } = useQuery({
    queryKey: ['customersList'],
    queryFn: async () => (await api.get('/crm/customers')).data.data
  });

  const { data: items = [] } = useQuery({
    queryKey: ['itemsList'],
    queryFn: async () => (await api.get('/inventory/items')).data.data
  });

  // Check inventory stock availability
  const checkInventory = async (orderId: string) => {
    try {
      const res = await api.get(`/sales/orders/${orderId}/inventory-check`);
      setStockCheckModal(res.data.data);
    } catch (err) {
      alert('Error checking inventory availability');
    }
  };

  // Generate Tax Invoice from order
  const generateInvoiceMutation = useMutation({
    mutationFn: (order: any) =>
      api.post('/sales/invoices', {
        salesOrderId: order.id,
        customerId: order.customerId,
        items: order.items.map((i: any) => ({
          itemId: i.itemId,
          quantity: i.quantity,
          unitRate: i.unitRate,
          gstRate: i.taxRate || 18,
          hsnCode: i.item.hsnCode || '8538'
        }))
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['salesInvoices'] });
      setActiveTab('invoices');
      alert('GST Tax Invoice generated and posted to accounts!');
    }
  });

  // Record customer payment
  const [paymentData, setPaymentData] = useState({
    amount: '',
    paymentMode: 'BANK_TRANSFER',
    referenceNumber: '',
    notes: ''
  });

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/sales/payments', {
      customerId: selectedInvoice.customerId,
      invoiceId: selectedInvoice.id,
      amount: Number(paymentData.amount),
      paymentMode: paymentData.paymentMode,
      referenceNumber: paymentData.referenceNumber,
      notes: paymentData.notes
    });

    queryClient.invalidateQueries({ queryKey: ['salesInvoices'] });
    setPaymentModalOpen(false);
    alert('Payment recorded successfully! Invoice and customer balances updated.');
  };

  // Create Order state
  const [newOrder, setNewOrder] = useState({
    customerId: '',
    deliveryDate: '',
    remarks: '',
    items: [{ itemId: '', quantity: 1, unitRate: 0, taxRate: 18 }]
  });

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    await api.post('/sales/orders', newOrder);
    queryClient.invalidateQueries({ queryKey: ['salesOrders'] });
    setOrderModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight">Sales & Customer Invoicing</h1>
          <p className="text-xs text-slate-500 mt-0.5">Sales Orders, Real-time Stock Check, GST Tax Invoices & Payments</p>
        </div>

        <button
          onClick={() => setOrderModalOpen(true)}
          className="flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New Sales Order</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 space-x-6 text-xs font-semibold">
        <button
          onClick={() => setActiveTab('orders')}
          className={`flex items-center space-x-2 py-3 border-b-2 transition-all ${
            activeTab === 'orders' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500'
          }`}
        >
          <ShoppingCart className="w-4 h-4" />
          <span>Sales Orders ({orders.length})</span>
        </button>
        <button
          onClick={() => setActiveTab('invoices')}
          className={`flex items-center space-x-2 py-3 border-b-2 transition-all ${
            activeTab === 'invoices' ? 'border-blue-600 text-blue-600 font-bold' : 'border-transparent text-slate-500'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>GST Tax Invoices ({invoices.length})</span>
        </button>
      </div>

      {/* ============================================================== */}
      {/* 1. SALES ORDERS TABLE */}
      {/* ============================================================== */}
      {activeTab === 'orders' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Order Number</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Delivery Target</th>
                  <th className="py-3 px-4">Items Count</th>
                  <th className="py-3 px-4">Total (INR)</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ordersLoading ? (
                  <tr><td colSpan={7} className="py-8 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" /></td></tr>
                ) : orders.length === 0 ? (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-400">No sales orders found.</td></tr>
                ) : (
                  orders.map((so: any) => (
                    <tr key={so.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-mono font-medium text-blue-600">{so.orderNumber}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{so.customer?.name}</td>
                      <td className="py-3 px-4 text-slate-600">{new Date(so.deliveryDate).toLocaleDateString()}</td>
                      <td className="py-3 px-4 text-slate-600">{so.items.length} line items</td>
                      <td className="py-3 px-4 font-bold text-slate-900">₹{Number(so.grandTotal).toLocaleString()}</td>
                      <td className="py-3 px-4"><StatusBadge status={so.status} /></td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => checkInventory(so.id)}
                          className="px-2.5 py-1 bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 rounded-lg text-xs font-semibold"
                        >
                          Check Stock
                        </button>
                        <button
                          onClick={() => generateInvoiceMutation.mutate(so)}
                          className="px-2.5 py-1 bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 rounded-lg text-xs font-semibold"
                        >
                          Invoice
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. GST TAX INVOICES TABLE */}
      {/* ============================================================== */}
      {activeTab === 'invoices' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/75 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Invoice Date</th>
                  <th className="py-3 px-4">Taxable Value</th>
                  <th className="py-3 px-4">GST (CGST/SGST/IGST)</th>
                  <th className="py-3 px-4">Total Amount</th>
                  <th className="py-3 px-4">Paid / Balance</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoicesLoading ? (
                  <tr><td colSpan={9} className="py-8 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-600" /></td></tr>
                ) : invoices.length === 0 ? (
                  <tr><td colSpan={9} className="py-8 text-center text-slate-400">No invoices issued yet. Generate an invoice from a Sales Order.</td></tr>
                ) : (
                  invoices.map((inv: any) => (
                    <tr key={inv.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-4 font-mono font-medium text-blue-600">{inv.invoiceNumber}</td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{inv.customer?.name}</td>
                      <td className="py-3 px-4 text-slate-600">{new Date(inv.invoiceDate).toLocaleDateString()}</td>
                      <td className="py-3 px-4 text-slate-700">₹{Number(inv.taxableAmount).toLocaleString()}</td>
                      <td className="py-3 px-4 text-slate-700">₹{Number(inv.totalTax).toLocaleString()}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">₹{Number(inv.grandTotal).toLocaleString()}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-emerald-600">₹{Number(inv.paidAmount).toLocaleString()} paid</div>
                        <div className="text-[10px] text-rose-500">₹{Number(inv.balanceAmount).toLocaleString()} due</div>
                      </td>
                      <td className="py-3 px-4"><StatusBadge status={inv.paymentStatus} /></td>
                      <td className="py-3 px-4 text-right">
                        {inv.paymentStatus !== 'PAID' && (
                          <button
                            onClick={() => {
                              setSelectedInvoice(inv);
                              setPaymentData({ ...paymentData, amount: inv.balanceAmount });
                              setPaymentModalOpen(true);
                            }}
                            className="px-2.5 py-1 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-semibold"
                          >
                            Receive Payment
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* INVENTORY AVAILABILITY & SHORTAGE CHECK MODAL */}
      {/* ============================================================== */}
      {stockCheckModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="font-bold text-sm text-slate-900">Real-Time Inventory Stock Check</h3>
                <p className="text-xs text-slate-500">Order: {stockCheckModal.orderNumber}</p>
              </div>
              <button onClick={() => setStockCheckModal(null)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>

            <div className="space-y-3 mb-6">
              {stockCheckModal.items.map((item: any, i: number) => (
                <div key={i} className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">{item.itemName}</div>
                    <div className="text-[10px] text-slate-400">{item.itemCode}</div>
                  </div>
                  <div className="text-right">
                    <div>Required: <strong>{item.requiredQty} {item.unit}</strong></div>
                    <div>In Stock: <strong className={item.availableQty >= item.requiredQty ? 'text-emerald-600' : 'text-amber-600'}>{item.availableQty} {item.unit}</strong></div>
                    {item.shortage > 0 && (
                      <div className="text-rose-600 font-bold mt-0.5">Shortage: -{item.shortage} {item.unit}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button onClick={() => setStockCheckModal(null)} className="px-4 py-2 bg-slate-100 rounded-lg text-xs font-semibold">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* RECEIVE PAYMENT MODAL */}
      {/* ============================================================== */}
      {paymentModalOpen && selectedInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-sm text-slate-900">Record Customer Payment</h3>
              <button onClick={() => setPaymentModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
              <div>
                <p className="text-slate-600 mb-1">Invoice: <strong>{selectedInvoice.invoiceNumber}</strong></p>
                <p className="text-slate-600 mb-3">Balance Due: <strong className="text-rose-600">₹{Number(selectedInvoice.balanceAmount).toLocaleString()}</strong></p>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Payment Amount (INR) *</label>
                <input
                  type="number"
                  required
                  value={paymentData.amount}
                  onChange={e => setPaymentData({ ...paymentData, amount: e.target.value })}
                  className="w-full p-2 border border-slate-200 rounded-lg text-sm font-bold"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Payment Method</label>
                <select
                  value={paymentData.paymentMode}
                  onChange={e => setPaymentData({ ...paymentData, paymentMode: e.target.value })}
                  className="w-full p-2 border border-slate-200 rounded-lg bg-white"
                >
                  <option value="BANK_TRANSFER">Bank NEFT/RTGS Transfer</option>
                  <option value="UPI">UPI Payment</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 mb-1">Bank Reference / UTR Number</label>
                <input
                  value={paymentData.referenceNumber}
                  onChange={e => setPaymentData({ ...paymentData, referenceNumber: e.target.value })}
                  placeholder="e.g. HDFC20261031987654"
                  className="w-full p-2 border border-slate-200 rounded-lg"
                />
              </div>
              <div className="pt-3 flex justify-end space-x-2">
                <button type="button" onClick={() => setPaymentModalOpen(false)} className="px-4 py-2 bg-slate-100 rounded-lg">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold">Post Receipt</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE SALES ORDER MODAL */}
      {orderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl border border-slate-200">
            <div className="flex justify-between items-center mb-4">
              <h3 className="font-bold text-sm text-slate-900">Create New Sales Order</h3>
              <button onClick={() => setOrderModalOpen(false)}><X className="w-5 h-5 text-slate-400" /></button>
            </div>
            <form onSubmit={handleCreateOrder} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Customer *</label>
                  <select
                    required
                    value={newOrder.customerId}
                    onChange={e => setNewOrder({ ...newOrder, customerId: e.target.value })}
                    className="w-full p-2 border border-slate-200 rounded-lg bg-white"
                  >
                    <option value="">Select Customer</option>
                    {customers.map((c: any) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Target Delivery Date *</label>
                  <input
                    type="date"
                    required
                    value={newOrder.deliveryDate}
                    onChange={e => setNewOrder({ ...newOrder, deliveryDate: e.target.value })}
                    className="w-full p-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-800 mb-2">Order Line Items</label>
                {newOrder.items.map((it, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-slate-50 p-2 rounded-lg border border-slate-200">
                    <div className="col-span-6">
                      <select
                        required
                        value={it.itemId}
                        onChange={e => {
                          const selected = items.find((item: any) => item.id === e.target.value);
                          const updated = [...newOrder.items];
                          updated[idx].itemId = e.target.value;
                          if (selected) {
                            updated[idx].unitRate = Number(selected.sellingPrice || selected.standardCost);
                          }
                          setNewOrder({ ...newOrder, items: updated });
                        }}
                        className="w-full p-1.5 border border-slate-200 rounded bg-white text-xs"
                      >
                        <option value="">Select Item</option>
                        {items.map((item: any) => (
                          <option key={item.id} value={item.id}>{item.name} ({item.itemCode})</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        placeholder="Qty"
                        value={it.quantity}
                        onChange={e => {
                          const updated = [...newOrder.items];
                          updated[idx].quantity = Number(e.target.value);
                          setNewOrder({ ...newOrder, items: updated });
                        }}
                        className="w-full p-1.5 border border-slate-200 rounded text-xs"
                      />
                    </div>
                    <div className="col-span-3">
                      <input
                        type="number"
                        placeholder="Rate"
                        value={it.unitRate}
                        onChange={e => {
                          const updated = [...newOrder.items];
                          updated[idx].unitRate = Number(e.target.value);
                          setNewOrder({ ...newOrder, items: updated });
                        }}
                        className="w-full p-1.5 border border-slate-200 rounded text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 flex justify-end space-x-2">
                <button type="button" onClick={() => setOrderModalOpen(false)} className="px-4 py-2 bg-slate-100 rounded-lg">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium">Confirm Sales Order</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

