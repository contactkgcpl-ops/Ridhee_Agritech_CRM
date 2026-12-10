import React, { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Plus,
  Trash2,
  Building,
  User,
  ShoppingBag,
  DollarSign,
  Truck,
  FileText,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Layers,
  ArrowRight
} from 'lucide-react';
import { api } from '../../services/api';
import { OrderItem } from './types';

interface CreateOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialLead?: any | null;
  orderToEdit?: any | null;
  onSuccess?: (order: any) => void;
}

export const CreateOrderModal: React.FC<CreateOrderModalProps> = ({
  isOpen,
  onClose,
  initialLead,
  orderToEdit,
  onSuccess
}) => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Queries for dropdowns
  const { data: customers = [] } = useQuery({
    queryKey: ['orderCustomers'],
    queryFn: async () => (await api.get('/orders/customers')).data.data
  });

  const { data: employees = [] } = useQuery({
    queryKey: ['orderEmployees'],
    queryFn: async () => (await api.get('/orders/employees')).data.data
  });

  const { data: companyProfile } = useQuery({
    queryKey: ['companyProfile'],
    queryFn: async () => (await api.get('/orders/company-profile')).data.data
  });

  const { data: products = [] } = useQuery({
    queryKey: ['orderProductsCatalog'],
    queryFn: async () => {
      const res = await api.get('/products', { params: { limit: 100 } });
      return res.data?.data || res.data?.products || [];
    }
  });

  // State: Customer
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('NEW');
  const [customerName, setCustomerName] = useState('');
  const [customerCode, setCustomerCode] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [mobile, setMobile] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [email, setEmail] = useState('');
  const [gstin, setGstin] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('Maharashtra');
  const [pincode, setPincode] = useState('');

  // State: Lead link
  const [leadId, setLeadId] = useState<string>('');
  const [leadNumber, setLeadNumber] = useState<string>('');
  const [leadCompany, setLeadCompany] = useState<string>('');

  // State: Line Items
  const [items, setItems] = useState<OrderItem[]>([]);

  // State: Charges & Discounts
  const [overallDiscount, setOverallDiscount] = useState<number>(0);
  const [otherCharges, setOtherCharges] = useState<number>(0);
  const [freightCharges, setFreightCharges] = useState<number>(0);
  const [packagingCharges, setPackagingCharges] = useState<number>(0);

  // State: Commercial Terms
  const [paymentTerms, setPaymentTerms] = useState('30% Advance, 70% Before Dispatch');
  const [advancePercentage, setAdvancePercentage] = useState<number>(30);
  const [advanceAmount, setAdvanceAmount] = useState<number>(0);
  const [creditPeriod, setCreditPeriod] = useState<number>(30);
  const [deliveryTerms, setDeliveryTerms] = useState('Ex-Works / Door Delivery');
  const [freightTerms, setFreightTerms] = useState('Customer Account / As per actuals');
  const [warrantyTerms, setWarrantyTerms] = useState('12 Months standard manufacturing warranty');
  const [specialInstructions, setSpecialInstructions] = useState('');

  // State: Delivery & Sales Info
  const [orderDate, setOrderDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [expectedDeliveryDate, setExpectedDeliveryDate] = useState<string>(
    new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0]
  );
  const [deliveryLocation, setDeliveryLocation] = useState('');
  const [deliveryContactPerson, setDeliveryContactPerson] = useState('');
  const [deliveryContactPhone, setDeliveryContactPhone] = useState('');
  const [assignedToId, setAssignedToId] = useState('');
  const [priority, setPriority] = useState<'LOW' | 'MEDIUM' | 'HIGH'>('MEDIUM');
  const [internalRemarks, setInternalRemarks] = useState('');
  const [customerRemarks, setCustomerRemarks] = useState('');

  // State: Documents
  const [poNumber, setPoNumber] = useState('');
  const [documentNotes, setDocumentNotes] = useState('');

  // Result state after creation
  const [createdOrderResult, setCreatedOrderResult] = useState<any>(null);

  // Initialize or reset when modal opens or initialLead changes
  useEffect(() => {
    if (initialLead) {
      setLeadId(initialLead.id || '');
      setLeadNumber(initialLead.leadNumber || '');
      setLeadCompany(initialLead.companyName || initialLead.leadName || '');

      setSelectedCustomerId(initialLead.customerId || 'NEW');
      setCustomerName(initialLead.companyName || initialLead.leadName || '');
      setContactPerson(initialLead.contactPerson || initialLead.leadName || '');
      setMobile(initialLead.mobile || '');
      setWhatsapp(initialLead.whatsapp || initialLead.mobile || '');
      setEmail(initialLead.email || '');
      setBillingAddress(initialLead.address || '');
      setShippingAddress(initialLead.address || '');
      setCity(initialLead.city || '');
      setState(initialLead.state || 'Maharashtra');
      setPincode(initialLead.pincode || '');
      setDeliveryLocation(initialLead.city ? `${initialLead.city}, ${initialLead.state || ''}` : '');
      setDeliveryContactPerson(initialLead.contactPerson || '');
      setDeliveryContactPhone(initialLead.mobile || '');
      setAssignedToId(initialLead.assignedToId || '');

      // Populate line items from lead products if available
      if (initialLead.products && initialLead.products.length > 0) {
        const leadItems: OrderItem[] = initialLead.products.map((lp: any) => {
          const qty = Number(lp.quantity || 1);
          const rate = Number(lp.unitPrice || lp.variant?.sellingPrice || lp.product?.sellingPrice || 0);
          const taxable = qty * rate;
          const tax = taxable * 0.18;
          return {
            productId: lp.productId,
            variantId: lp.variantId || undefined,
            variant: lp.variant || undefined,
            productCodeSnapshot: lp.product?.productCode || 'PROD',
            productNameSnapshot: lp.variant
              ? `${lp.product?.productName || 'Product'} - ${lp.variant.packLabel}`
              : lp.product?.productName || 'Product',
            quantity: qty,
            unit: lp.unit || lp.variant?.packUnit || lp.product?.baseUnit || 'KG',
            unitRate: rate,
            discountPercent: 0,
            discountAmount: 0,
            taxRate: 18,
            taxableAmount: taxable,
            taxAmount: tax,
            totalAmount: taxable + tax,
            product: lp.product
          };
        });
        setItems(leadItems);
      } else {
        // Fallback default row
        setItems([
          {
            productNameSnapshot: initialLead.interestedIn || 'Industrial Product',
            quantity: 1,
            unit: 'KG',
            unitRate: Number(initialLead.expectedOrderValue || 0),
            discountPercent: 0,
            taxRate: 18,
            taxableAmount: Number(initialLead.expectedOrderValue || 0),
            taxAmount: Number(initialLead.expectedOrderValue || 0) * 0.18,
            totalAmount: Number(initialLead.expectedOrderValue || 0) * 1.18
          }
        ]);
      }
      setCreatedOrderResult(null);
    } else if (orderToEdit) {
      // Editing existing order
      setLeadId(orderToEdit.leadId || '');
      setLeadNumber(orderToEdit.lead?.leadNumber || '');
      setLeadCompany(orderToEdit.lead?.companyName || '');

      setSelectedCustomerId(orderToEdit.customerId || orderToEdit.customer?.id || 'NEW');
      setCustomerName(orderToEdit.customer?.name || orderToEdit.customerName || '');
      setCustomerCode(orderToEdit.customer?.customerCode || '');
      setContactPerson(orderToEdit.customer?.contactPerson || orderToEdit.deliveryContactPerson || '');
      setMobile(orderToEdit.customer?.phone || orderToEdit.deliveryContactPhone || '');
      setWhatsapp(orderToEdit.customer?.whatsapp || orderToEdit.customer?.phone || '');
      setEmail(orderToEdit.customer?.email || '');
      setGstin(orderToEdit.customer?.gstin || '');
      setBillingAddress(orderToEdit.billingAddress || orderToEdit.customer?.billingAddress || '');
      setShippingAddress(orderToEdit.shippingAddress || orderToEdit.customer?.shippingAddress || '');
      setCity(orderToEdit.customer?.city || '');
      setState(orderToEdit.customer?.state || 'Maharashtra');
      setPincode(orderToEdit.customer?.pincode || '');

      setOrderDate(orderToEdit.orderDate ? new Date(orderToEdit.orderDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
      setExpectedDeliveryDate(orderToEdit.deliveryDate ? new Date(orderToEdit.deliveryDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
      setDeliveryLocation(orderToEdit.deliveryLocation || '');
      setDeliveryContactPerson(orderToEdit.deliveryContactPerson || '');
      setDeliveryContactPhone(orderToEdit.deliveryContactPhone || '');
      setAssignedToId(orderToEdit.assignedToId || '');
      setPriority(orderToEdit.priority || 'MEDIUM');

      setDeliveryTerms(orderToEdit.deliveryTerms || 'Ex-Works / Door Delivery');
      setFreightTerms(orderToEdit.freightTerms || 'Customer Account / As per actuals');
      setWarrantyTerms(orderToEdit.warrantyTerms || '12 Months standard manufacturing warranty');
      setSpecialInstructions(orderToEdit.specialInstructions || '');
      setPaymentTerms(orderToEdit.paymentTerms || '30% Advance, 70% Before Dispatch');
      setAdvancePercentage(Number(orderToEdit.advancePercentage || 0));
      setAdvanceAmount(Number(orderToEdit.advanceAmount || 0));
      setCreditPeriod(Number(orderToEdit.creditPeriod || 30));

      setOverallDiscount(Number(orderToEdit.overallDiscount || 0));
      setOtherCharges(Number(orderToEdit.otherCharges || 0));
      setFreightCharges(Number(orderToEdit.freightCharges || 0));
      setPackagingCharges(Number(orderToEdit.packagingCharges || 0));
      setInternalRemarks(orderToEdit.internalRemarks || '');
      setCustomerRemarks(orderToEdit.customerRemarks || '');

      if (orderToEdit.items && orderToEdit.items.length > 0) {
        setItems(
          orderToEdit.items.map((it: any) => ({
            productId: it.productId,
            variantId: it.variantId || undefined,
            variant: it.variant || undefined,
            itemId: it.itemId,
            productCodeSnapshot: it.productCodeSnapshot || it.product?.productCode || 'PROD',
            productNameSnapshot: it.productNameSnapshot || it.product?.productName || 'Product',
            quantity: Number(it.quantity || 1),
            baseQuantity: it.baseQuantity !== undefined ? Number(it.baseQuantity) : undefined,
            unit: it.unit || 'KG',
            unitRate: Number(it.unitRate || 0),
            discountPercent: Number(it.discountPercent || 0),
            discountAmount: Number(it.discountAmount || 0),
            taxRate: Number(it.taxRate !== undefined ? it.taxRate : 18),
            taxableAmount: Number(it.taxableAmount || 0),
            taxAmount: Number(it.taxAmount || 0),
            totalAmount: Number(it.totalAmount || 0),
            remarks: it.remarks || ''
          }))
        );
      } else {
        setItems([
          {
            productNameSnapshot: '',
            quantity: 1,
            unit: 'KG',
            unitRate: 0,
            discountPercent: 0,
            discountAmount: 0,
            taxRate: 18,
            taxableAmount: 0,
            taxAmount: 0,
            totalAmount: 0
          }
        ]);
      }
      setCreatedOrderResult(null);
    } else {
      // Direct order creation defaults
      setLeadId('');
      setLeadNumber('');
      setLeadCompany('');
      setSelectedCustomerId('NEW');
      setCustomerName('');
      setCustomerCode('');
      setContactPerson('');
      setMobile('');
      setWhatsapp('');
      setEmail('');
      setGstin('');
      setBillingAddress('');
      setShippingAddress('');
      setCity('');
      setState('Maharashtra');
      setPincode('');
      setDeliveryLocation('');
      setDeliveryContactPerson('');
      setDeliveryContactPhone('');
      setAssignedToId('');
      setItems([
        {
          productNameSnapshot: '',
          quantity: 1,
          unit: 'KG',
          unitRate: 0,
          discountPercent: 0,
          discountAmount: 0,
          taxRate: 18,
          taxableAmount: 0,
          taxAmount: 0,
          totalAmount: 0
        }
      ]);
      setCreatedOrderResult(null);
    }
  }, [initialLead, orderToEdit, isOpen]);

  // Handle existing customer selection
  const handleSelectCustomer = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    setSelectedCustomerId(val);
    if (val === 'NEW') {
      setCustomerName('');
      setCustomerCode('');
      setContactPerson('');
      setMobile('');
      setEmail('');
      setGstin('');
      setBillingAddress('');
      setShippingAddress('');
      setCity('');
      setState('Maharashtra');
      setPincode('');
    } else {
      const cust = customers.find((c: any) => c.id === val);
      if (cust) {
        setCustomerName(cust.name || '');
        setCustomerCode(cust.customerCode || '');
        setContactPerson(cust.contactPerson || '');
        setMobile(cust.phone || '');
        setEmail(cust.email || '');
        setGstin(cust.gstin || '');
        setBillingAddress(cust.billingAddress || '');
        setShippingAddress(cust.shippingAddress || cust.billingAddress || '');
        setCity(cust.city || '');
        setState(cust.state || 'Maharashtra');
        setPincode(cust.pincode || '');
        setDeliveryLocation(cust.city ? `${cust.city}, ${cust.state || ''}` : '');
        setDeliveryContactPerson(cust.contactPerson || cust.name || '');
        setDeliveryContactPhone(cust.phone || '');
      }
    }
  };

  // Determine intra-state vs inter-state
  const sellerState = useMemo(
    () => (companyProfile?.state || 'Maharashtra').trim().toLowerCase(),
    [companyProfile]
  );
  const customerStateNorm = useMemo(() => (state || sellerState).trim().toLowerCase(), [state, sellerState]);
  const isIntraState = sellerState === customerStateNorm;

  // Item change handlers
  const handleItemChange = (index: number, field: string, value: any) => {
    setItems((prev) => {
      const updated = [...prev];
      const cur = { ...updated[index], [field]: value };

      // If productId changed, load product details
      if (field === 'productId') {
        const prod = products.find((p: any) => p.id === value);
        if (prod) {
          cur.productId = prod.id;
          cur.variantId = undefined;
          cur.variant = undefined;
          cur.itemId = prod.itemId || undefined;
          cur.productCodeSnapshot = prod.productCode;
          cur.productNameSnapshot = prod.productName;
          cur.unit = prod.baseUnit || 'KG';
          cur.unitRate = Number(prod.sellingPrice || 0);
          cur.product = prod;
        }
      }

      // If variantId changed, apply Pack Size + Packaging Pricing (or reset to Loose base unit)
      if (field === 'variantId') {
        const prod = products.find((p: any) => p.id === cur.productId) || cur.product;
        const variants = prod?.variants || [];
        const variant = variants.find((v: any) => v.id === value);
        if (variant && prod) {
          cur.variantId = variant.id;
          cur.variant = variant;
          cur.unit = variant.packUnit || 'PACK';
          cur.unitRate = Number(variant.sellingPrice || 0);
          cur.productNameSnapshot = `${prod.productName} - ${variant.packLabel}`;
        } else if (prod) {
          cur.variantId = undefined;
          cur.variant = undefined;
          cur.unit = prod.baseUnit || 'KG';
          cur.unitRate = Number(prod.sellingPrice || 0);
          cur.productNameSnapshot = prod.productName;
        }
      }

      // Calculations
      const qty = Number(cur.quantity) || 0;
      const rate = Number(cur.unitRate) || 0;
      const gross = qty * rate;
      const discPercent = Number(cur.discountPercent) || 0;
      const discAmt = gross * (discPercent / 100);
      const taxable = Math.max(0, gross - discAmt);
      const taxRate = Number(cur.taxRate !== undefined ? cur.taxRate : 18);
      const taxAmt = taxable * (taxRate / 100);
      const total = taxable + taxAmt;

      cur.discountAmount = discAmt;
      cur.taxableAmount = taxable;
      cur.taxAmount = taxAmt;
      cur.totalAmount = total;

      updated[index] = cur;
      return updated;
    });
  };

  const handleAddItem = () => {
    setItems((prev) => [
      ...prev,
      {
        productNameSnapshot: '',
        quantity: 1,
        unit: 'KG',
        unitRate: 0,
        discountPercent: 0,
        discountAmount: 0,
        taxRate: 18,
        taxableAmount: 0,
        taxAmount: 0,
        totalAmount: 0
      }
    ]);
  };

  const handleRemoveItem = (index: number) => {
    if (items.length <= 1) {
      alert('An order must contain at least one line item.');
      return;
    }
    setItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Live Summary Calculation
  const orderSummary = useMemo(() => {
    let subTotal = 0;
    let itemDiscountTotal = 0;
    let taxableTotal = 0;
    let cgstTotal = 0;
    let sgstTotal = 0;
    let igstTotal = 0;
    let taxTotal = 0;

    for (const item of items) {
      const qty = Number(item.quantity) || 0;
      const rate = Number(item.unitRate) || 0;
      const gross = qty * rate;
      const disc = Number(item.discountAmount) || 0;
      const taxable = Math.max(0, gross - disc);
      const taxRate = Number(item.taxRate || 18);

      let cgst = 0;
      let sgst = 0;
      let igst = 0;

      if (isIntraState) {
        cgst = taxable * (taxRate / 200);
        sgst = taxable * (taxRate / 200);
      } else {
        igst = taxable * (taxRate / 100);
      }

      subTotal += gross;
      itemDiscountTotal += disc;
      taxableTotal += taxable;
      cgstTotal += cgst;
      sgstTotal += sgst;
      igstTotal += igst;
      taxTotal += cgst + sgst + igst;
    }

    const netTaxable = Math.max(0, taxableTotal - Number(overallDiscount || 0));
    const netBeforeRound =
      netTaxable +
      taxTotal +
      Number(otherCharges || 0) +
      Number(freightCharges || 0) +
      Number(packagingCharges || 0);
    const grandTotal = Math.round(netBeforeRound);
    const roundOff = grandTotal - netBeforeRound;

    const advAmt = advanceAmount > 0 ? advanceAmount : grandTotal * (Number(advancePercentage || 0) / 100);
    const remaining = Math.max(0, grandTotal - advAmt);

    return {
      subTotal,
      itemDiscountTotal,
      overallDiscount: Number(overallDiscount || 0),
      totalDiscount: itemDiscountTotal + Number(overallDiscount || 0),
      taxableTotal: netTaxable,
      cgstTotal,
      sgstTotal,
      igstTotal,
      taxTotal,
      otherCharges: Number(otherCharges || 0),
      freightCharges: Number(freightCharges || 0),
      packagingCharges: Number(packagingCharges || 0),
      roundOff,
      grandTotal,
      advanceAmount: advAmt,
      remainingAmount: remaining
    };
  }, [
    items,
    isIntraState,
    overallDiscount,
    otherCharges,
    freightCharges,
    packagingCharges,
    advancePercentage,
    advanceAmount
  ]);

  // Keep advance amount updated with percentage
  useEffect(() => {
    if (advancePercentage > 0 && orderSummary.grandTotal > 0) {
      setAdvanceAmount(Math.round(orderSummary.grandTotal * (advancePercentage / 100)));
    }
  }, [advancePercentage, orderSummary.grandTotal]);

  // Mutation to create or update order
  const createOrderMutation = useMutation({
    mutationFn: (payload: any) => {
      if (orderToEdit?.id) {
        // Update existing order endpoint
        return api.put(`/orders/${orderToEdit.id}`, payload);
      } else if (initialLead?.id) {
        // Use convert lead endpoint
        return api.post(`/crm/leads/${initialLead.id}/convert`, payload);
      } else {
        // Direct order endpoint
        return api.post('/orders', payload);
      }
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['order', orderToEdit?.id] });
      queryClient.invalidateQueries({ queryKey: ['orderMetrics'] });
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['leadMetrics'] });
      queryClient.invalidateQueries({ queryKey: ['orderCustomers'] });

      const ord = res.data.data?.order || res.data.data;
      setCreatedOrderResult(ord);
      if (onSuccess) onSuccess(ord);
    },
    onError: (err: any) => {
      alert(err.response?.data?.message || 'Failed to save Sales Order');
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!customerName.trim()) {
      alert('Please enter or select Customer Name.');
      return;
    }
    if (!mobile.trim()) {
      alert('Customer mobile number is required.');
      return;
    }
    if (items.length === 0 || !items.some((it) => it.quantity > 0 && it.unitRate > 0)) {
      alert('Please configure at least one product with quantity and price.');
      return;
    }

    const payload: any = {
      customerId: selectedCustomerId !== 'NEW' ? selectedCustomerId : undefined,
      customerName: customerName.trim(),
      customerCode: customerCode.trim() || undefined,
      contactPerson: contactPerson.trim() || customerName.trim(),
      mobile: mobile.trim(),
      whatsapp: whatsapp.trim() || mobile.trim(),
      email: email.trim() || undefined,
      gstin: gstin.trim() || undefined,
      billingAddress: billingAddress.trim() || undefined,
      shippingAddress: shippingAddress.trim() || billingAddress.trim() || undefined,
      city: city.trim() || undefined,
      state: state.trim() || undefined,
      country: 'India',
      pincode: pincode.trim() || undefined,

      leadId: leadId || undefined,

      orderDate,
      expectedDeliveryDate,
      deliveryLocation: deliveryLocation.trim() || undefined,
      deliveryContactPerson: deliveryContactPerson.trim() || undefined,
      deliveryContactPhone: deliveryContactPhone.trim() || undefined,

      paymentTerms,
      advancePercentage,
      advanceAmount: orderSummary.advanceAmount,
      creditPeriod,
      deliveryTerms,
      freightTerms,
      warrantyTerms,
      specialInstructions,

      priority,
      assignedToId: assignedToId || undefined,
      internalRemarks,
      customerRemarks,

      overallDiscount: Number(overallDiscount || 0),
      otherCharges: Number(otherCharges || 0),
      freightCharges: Number(freightCharges || 0),
      packagingCharges: Number(packagingCharges || 0),

      items: items.map((it) => ({
        productId: it.productId || undefined,
        variantId: it.variantId || undefined,
        productCodeSnapshot: it.productCodeSnapshot || it.product?.productCode || undefined,
        productNameSnapshot: it.productNameSnapshot || it.product?.productName || 'Product Item',
        quantity: Number(it.quantity),
        unit: it.unit || 'KG',
        unitRate: Number(it.unitRate),
        discountPercent: Number(it.discountPercent || 0),
        taxRate: Number(it.taxRate !== undefined ? it.taxRate : 18),
        remarks: it.remarks || undefined
      })),

      documents: poNumber
        ? [
            {
              fileName: `PO_${poNumber}.pdf`,
              originalName: `Customer PO: ${poNumber}`,
              filePath: `/uploads/orders/PO_${poNumber}.pdf`,
              fileType: 'application/pdf',
              documentType: 'PO'
            }
          ]
        : undefined
    };

    createOrderMutation.mutate(payload);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="bg-white border border-slate-300 shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col rounded-none overflow-hidden animate-in fade-in-50 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-blue-700 text-white flex items-center justify-between border-b border-blue-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white/10 flex items-center justify-center text-white rounded-none border border-white/20">
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold tracking-tight">
                {orderToEdit
                  ? `Update Sales Order — ${orderToEdit.orderNumber}`
                  : initialLead
                  ? `Convert Lead to Order — ${leadNumber}`
                  : 'Create New Sales Order'}
              </h2>
              <p className="text-xs text-blue-100">
                {orderToEdit
                  ? 'Modify order items, delivery details, pricing, discounts and commercial terms.'
                  : initialLead
                  ? `Pre-filled from ${initialLead.companyName}. Complete order and commercial terms.`
                  : 'Enter customer, product catalog items, GST tax parameters and commercial terms.'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-blue-100 hover:text-white hover:bg-white/10 rounded-none transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Screen after Order Creation */}
        {createdOrderResult ? (
          <div className="p-8 text-center space-y-6 flex-1 overflow-y-auto">
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-none flex items-center justify-center mx-auto border border-emerald-300">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div className="space-y-1">
              <h3 className="text-xl font-bold text-slate-900">Sales Order Generated Successfully!</h3>
              <p className="text-xs text-slate-500">
                {initialLead
                  ? 'The lead has been converted to an official order and moved to Converted Leads history.'
                  : 'The new order has been created and logged in Order Management.'}
              </p>
            </div>

            <div className="max-w-md mx-auto bg-slate-50 border border-slate-200 p-4 text-xs space-y-2 text-left">
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500 font-semibold">Order Number:</span>
                <span className="font-bold text-blue-700 font-mono text-sm">{createdOrderResult.orderNumber}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500 font-semibold">Customer:</span>
                <span className="font-bold text-slate-800">{customerName}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-200">
                <span className="text-slate-500 font-semibold">Grand Total:</span>
                <span className="font-bold text-emerald-700 text-sm">
                  ₹{Number(createdOrderResult.grandTotal || orderSummary.grandTotal).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-slate-500 font-semibold">Status:</span>
                <span className="px-2 py-0.5 bg-blue-100 text-blue-800 font-bold text-[10px] rounded-none">
                  {createdOrderResult.status || 'NEW'}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-center space-x-3 pt-4">
              <button
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-none"
              >
                Close Window
              </button>
              <button
                onClick={() => {
                  onClose();
                  navigate(`/orders/${createdOrderResult.id}`);
                }}
                className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-none flex items-center space-x-2 shadow-xs"
              >
                <span>View Generated Order</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          /* Main Creation Form */
          <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* SECTION A: CUSTOMER INFORMATION */}
            <div className="border border-slate-200 p-4 bg-white space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                <div className="flex items-center space-x-2 text-blue-800">
                  <Building className="w-4 h-4" />
                  <h3 className="text-xs font-bold uppercase tracking-wider">A. Customer Information</h3>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[11px] text-slate-500 font-medium">Select Existing Customer:</span>
                  <select
                    value={selectedCustomerId}
                    onChange={handleSelectCustomer}
                    className="text-xs px-2 py-1 bg-slate-50 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  >
                    <option value="NEW">+ Add New Customer</option>
                    {customers.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.customerCode ? `(${c.customerCode})` : ''} — {c.phone}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Customer Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Apex Engineering Ltd"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Customer Code</label>
                  <input
                    type="text"
                    value={customerCode}
                    onChange={(e) => setCustomerCode(e.target.value)}
                    placeholder="Auto-generated if blank"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600 bg-slate-50"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Contact Person</label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    placeholder="Primary contact name"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Mobile Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">WhatsApp Number</label>
                  <input
                    type="text"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="WhatsApp contact"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="customer@domain.com"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">GSTIN Number</label>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="e.g. 27ABCDE1234F1Z5"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Customer State <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="State for GST rate determination"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Billing Address</label>
                  <input
                    type="text"
                    value={billingAddress}
                    onChange={(e) => setBillingAddress(e.target.value)}
                    placeholder="Registered tax billing address"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Shipping / Delivery Address</label>
                  <input
                    type="text"
                    value={shippingAddress}
                    onChange={(e) => setShippingAddress(e.target.value)}
                    placeholder="Physical plant / dispatch destination address"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </div>

            {/* SECTION B: LEAD REFERENCE (IF FROM LEAD) */}
            {leadNumber && (
              <div className="border border-blue-200 bg-blue-50/60 p-3.5 flex flex-wrap items-center justify-between text-xs rounded-none">
                <div className="flex items-center space-x-3">
                  <span className="font-bold text-blue-900 uppercase tracking-wider text-[11px]">
                    B. Lead Reference:
                  </span>
                  <span className="font-mono font-bold text-blue-700 bg-white px-2 py-0.5 border border-blue-200">
                    {leadNumber}
                  </span>
                  <span className="text-slate-700 font-medium">{leadCompany}</span>
                </div>
                <span className="text-[11px] text-blue-800 font-semibold">
                  Upon confirmation, this lead will be converted and archived safely.
                </span>
              </div>
            )}

            {/* SECTION C: PRODUCT DETAILS (LINE ITEMS) */}
            <div className="border border-slate-200 p-4 bg-white space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center space-x-2 text-blue-800">
                  <Layers className="w-4 h-4" />
                  <h3 className="text-xs font-bold uppercase tracking-wider">C. Product Details (Order Items)</h3>
                </div>
                <button
                  type="button"
                  onClick={handleAddItem}
                  className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs flex items-center space-x-1 border border-blue-200 rounded-none transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Line Item</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border border-slate-200">
                  <thead className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                    <tr>
                      <th className="p-2 border-r border-slate-200 w-10 text-center">#</th>
                      <th className="p-2 border-r border-slate-200 min-w-[200px]">Product / Catalog</th>
                      <th className="p-2 border-r border-slate-200 w-24">Qty</th>
                      <th className="p-2 border-r border-slate-200 w-20">Unit</th>
                      <th className="p-2 border-r border-slate-200 w-28">Price (₹)</th>
                      <th className="p-2 border-r border-slate-200 w-20">Disc %</th>
                      <th className="p-2 border-r border-slate-200 w-20">GST %</th>
                      <th className="p-2 border-r border-slate-200 w-28 text-right">Taxable (₹)</th>
                      <th className="p-2 border-r border-slate-200 w-28 text-right">Total (₹)</th>
                      <th className="p-2 w-10 text-center"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {items.map((item, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/50">
                        <td className="p-2 border-r border-slate-200 text-center font-bold text-slate-400">
                          {idx + 1}
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <select
                            value={item.productId || ''}
                            onChange={(e) => handleItemChange(idx, 'productId', e.target.value)}
                            className="w-full text-xs p-1 bg-white border border-slate-300 rounded-none mb-1 focus:outline-none focus:border-blue-500"
                          >
                            <option value="">-- Custom / Select Product --</option>
                            {products.map((p: any) => (
                              <option key={p.id} value={p.id}>
                                {p.brand ? `[${p.brand}] ` : ''}{p.productName} ({p.productCode}) — Stock: {Number(p.availableStock ?? p.currentStock ?? 0)} {p.baseUnit || 'KG'}
                              </option>
                            ))}
                          </select>

                          {(() => {
                            const matchedProd = products.find((p: any) => p.id === item.productId);
                            const variants = (matchedProd?.variants || []).filter((v: any) => v.isActive !== false);
                            if (!matchedProd || variants.length === 0) return null;
                            return (
                              <select
                                value={item.variantId || ''}
                                onChange={(e) => handleItemChange(idx, 'variantId', e.target.value)}
                                className="w-full text-[11px] p-1 bg-indigo-50/70 border border-indigo-200 rounded-none mb-1 font-semibold text-indigo-900 focus:outline-none focus:border-indigo-500"
                              >
                                <option value="">
                                  Loose / Bulk ({matchedProd.baseUnit || 'KG'}) — ₹{Number(matchedProd.sellingPrice || 0).toFixed(2)}/{matchedProd.baseUnit || 'KG'}
                                </option>
                                {variants.map((v: any) => (
                                  <option key={v.id} value={v.id}>
                                    Pack: {v.packLabel} ({Number(v.packWeight).toFixed(3)} {matchedProd.baseUnit || 'KG'}) — ₹{Number(v.sellingPrice).toFixed(2)}/{v.packUnit || 'PACK'}
                                  </option>
                                ))}
                              </select>
                            );
                          })()}

                          <input
                            type="text"
                            required
                            value={item.productNameSnapshot}
                            onChange={(e) => handleItemChange(idx, 'productNameSnapshot', e.target.value)}
                            placeholder="Product description / item name"
                            className="w-full text-xs p-1 border border-slate-200 rounded-none"
                          />
                          {(() => {
                            const matchedProd = products.find((p: any) => p.id === item.productId);
                            if (!matchedProd) return null;
                            const baseU = (matchedProd.baseUnit || 'KG').toUpperCase();
                            const itemU = (item.unit || baseU).toUpperCase();
                            const variants = matchedProd.variants || [];
                            const matchedVariant = variants.find((v: any) => v.id === item.variantId) || item.variant;
                            const qty = Number(item.quantity || 0);
                            const equivBaseQty = matchedVariant
                              ? qty * Number(matchedVariant.packWeight || 0)
                              : baseU === 'KG' && ['GM', 'GRAM', 'G'].includes(itemU)
                              ? qty / 1000
                              : baseU === 'LITRE' && itemU === 'ML'
                              ? qty / 1000
                              : qty;
                            const avail = Number(matchedProd.availableStock ?? matchedProd.currentStock ?? 0);
                            const ok = avail >= equivBaseQty;

                            const unitCost = matchedVariant
                              ? Number(matchedVariant.totalCost || (Number(matchedVariant.packWeight || 0) * Number(matchedProd.rawMaterialCost || 0) + Number(matchedVariant.packagingCost || 0)))
                              : baseU === 'KG' && ['GM', 'GRAM', 'G'].includes(itemU)
                              ? Number(matchedProd.rawMaterialCost || 0) / 1000
                              : Number(matchedProd.rawMaterialCost || 0);
                            const unitRateNum = Number(item.unitRate || 0);
                            const unitProfit = unitRateNum - unitCost;

                            return (
                              <div className="mt-1 flex flex-wrap items-center gap-1">
                                <span
                                  className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 border ${
                                    ok
                                      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                                      : 'text-amber-700 bg-amber-50 border-amber-200'
                                  }`}
                                >
                                  {matchedVariant || itemU !== baseU
                                    ? `Weight: ${equivBaseQty.toFixed(3)} ${baseU} • `
                                    : ''}
                                  {ok
                                    ? `In Stock: ${avail} ${baseU}`
                                    : `Low Stock: ${avail} ${baseU} (Need ${equivBaseQty.toFixed(3)})`}
                                </span>
                                {unitCost > 0 && (
                                  <span
                                    className={`inline-block text-[10px] font-semibold px-1.5 py-0.5 border ${
                                      unitProfit >= 0
                                        ? 'text-slate-700 bg-slate-50 border-slate-200'
                                        : 'text-red-700 bg-red-50 border-red-200'
                                    }`}
                                  >
                                    Cost: ₹{unitCost.toFixed(2)} • Margin: ₹{unitProfit.toFixed(2)}/{itemU}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                          {item.product?.recipes && item.product.recipes.length > 0 && (
                            <span className="inline-block mt-1 text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.2 border border-emerald-200">
                              Recipe BOM Available (v{item.product.recipes[0].version})
                            </span>
                          )}
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            required
                            value={item.quantity}
                            onChange={(e) => handleItemChange(idx, 'quantity', e.target.value)}
                            className="w-full text-xs p-1 border border-slate-300 rounded-none text-right font-medium"
                          />
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <input
                            type="text"
                            value={item.unit}
                            onChange={(e) => handleItemChange(idx, 'unit', e.target.value)}
                            className="w-full text-xs p-1 border border-slate-300 rounded-none text-center"
                          />
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            required
                            value={item.unitRate}
                            onChange={(e) => handleItemChange(idx, 'unitRate', e.target.value)}
                            className="w-full text-xs p-1 border border-slate-300 rounded-none text-right font-mono"
                          />
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            value={item.discountPercent || 0}
                            onChange={(e) => handleItemChange(idx, 'discountPercent', e.target.value)}
                            className="w-full text-xs p-1 border border-slate-300 rounded-none text-center"
                          />
                        </td>
                        <td className="p-2 border-r border-slate-200">
                          <select
                            value={item.taxRate !== undefined ? item.taxRate : 18}
                            onChange={(e) => handleItemChange(idx, 'taxRate', Number(e.target.value))}
                            className="w-full text-xs p-1 border border-slate-300 rounded-none bg-white text-center"
                          >
                            <option value={0}>0%</option>
                            <option value={5}>5%</option>
                            <option value={12}>12%</option>
                            <option value={18}>18%</option>
                            <option value={28}>28%</option>
                          </select>
                        </td>
                        <td className="p-2 border-r border-slate-200 text-right font-mono text-slate-700">
                          ₹{Number(item.taxableAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-2 border-r border-slate-200 text-right font-mono font-bold text-slate-900">
                          ₹{Number(item.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="p-2 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="p-1 text-slate-400 hover:text-red-600 rounded-none"
                            title="Remove line item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="text-[11px] text-slate-500 italic">
                * Note: Product Recipe is a reference standard. Production order batch scaling will be planned separately.
              </p>
            </div>

            {/* SECTION D: PRICING & ORDER SUMMARY */}
            <div className="border border-slate-200 p-4 bg-slate-50/50 space-y-4">
              <div className="flex items-center space-x-2 text-blue-800 border-b border-slate-200 pb-2">
                <DollarSign className="w-4 h-4" />
                <h3 className="text-xs font-bold uppercase tracking-wider">D. Pricing, GST & Order Summary</h3>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
                {/* Additional Charges and Discounts inputs */}
                <div className="space-y-3 bg-white p-3.5 border border-slate-200">
                  <h4 className="font-bold text-slate-700 uppercase text-[11px] mb-2">Adjustments & Other Charges</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-600 mb-0.5">Overall Discount (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={overallDiscount}
                        onChange={(e) => setOverallDiscount(Number(e.target.value) || 0)}
                        className="w-full p-1.5 border border-slate-300 rounded-none text-right font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-0.5">Freight / Transport (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={freightCharges}
                        onChange={(e) => setFreightCharges(Number(e.target.value) || 0)}
                        className="w-full p-1.5 border border-slate-300 rounded-none text-right font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-0.5">Packaging Charges (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={packagingCharges}
                        onChange={(e) => setPackagingCharges(Number(e.target.value) || 0)}
                        className="w-full p-1.5 border border-slate-300 rounded-none text-right font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-0.5">Other Surcharges (₹)</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={otherCharges}
                        onChange={(e) => setOtherCharges(Number(e.target.value) || 0)}
                        className="w-full p-1.5 border border-slate-300 rounded-none text-right font-mono"
                      />
                    </div>
                  </div>

                  <div className="p-2.5 bg-blue-50/80 border border-blue-200 text-[11px] text-blue-900 space-y-0.5">
                    <p className="font-semibold">
                      GST Treatment:{' '}
                      <span className="font-bold">
                        {isIntraState
                          ? `Intra-State Transaction (${sellerState.toUpperCase()} to ${customerStateNorm.toUpperCase()}) -> CGST + SGST`
                          : `Inter-State Transaction (${sellerState.toUpperCase()} to ${customerStateNorm.toUpperCase()}) -> IGST`}
                      </span>
                    </p>
                    <p className="text-slate-600">Calculated with backend Decimal accuracy.</p>
                  </div>
                </div>

                {/* Calculation breakdown */}
                <div className="bg-white p-3.5 border border-slate-200 space-y-1.5 font-medium">
                  <div className="flex justify-between text-slate-600 py-0.5">
                    <span>Gross Item Subtotal:</span>
                    <span className="font-mono">₹{orderSummary.subTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between text-slate-600 py-0.5">
                    <span>Total Discount:</span>
                    <span className="font-mono text-red-600">-₹{orderSummary.totalDiscount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>
                  <div className="flex justify-between text-slate-700 font-bold py-0.5 border-t border-slate-100">
                    <span>Net Taxable Value:</span>
                    <span className="font-mono">₹{orderSummary.taxableTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                  </div>

                  {isIntraState ? (
                    <>
                      <div className="flex justify-between text-slate-600 py-0.5">
                        <span>CGST:</span>
                        <span className="font-mono">₹{orderSummary.cgstTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                      </div>
                      <div className="flex justify-between text-slate-600 py-0.5">
                        <span>SGST:</span>
                        <span className="font-mono">₹{orderSummary.sgstTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between text-slate-600 py-0.5">
                      <span>IGST:</span>
                      <span className="font-mono">₹{orderSummary.igstTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                    </div>
                  )}

                  {(orderSummary.freightCharges > 0 || orderSummary.packagingCharges > 0 || orderSummary.otherCharges > 0) && (
                    <div className="flex justify-between text-slate-600 py-0.5">
                      <span>Logistics & Other Charges:</span>
                      <span className="font-mono">
                        ₹{(orderSummary.freightCharges + orderSummary.packagingCharges + orderSummary.otherCharges).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}

                  <div className="flex justify-between text-slate-500 py-0.5 text-[11px]">
                    <span>Round Off:</span>
                    <span className="font-mono">₹{orderSummary.roundOff.toFixed(2)}</span>
                  </div>

                  <div className="flex justify-between text-blue-900 font-bold text-sm pt-2 border-t border-slate-200">
                    <span>Grand Total:</span>
                    <span className="font-mono text-base text-blue-700">
                      ₹{orderSummary.grandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* SECTION E: COMMERCIAL TERMS */}
            <div className="border border-slate-200 p-4 bg-white space-y-4">
              <div className="flex items-center space-x-2 text-blue-800 border-b border-slate-100 pb-2">
                <FileText className="w-4 h-4" />
                <h3 className="text-xs font-bold uppercase tracking-wider">E. Commercial Terms</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Payment Terms</label>
                  <input
                    type="text"
                    value={paymentTerms}
                    onChange={(e) => setPaymentTerms(e.target.value)}
                    placeholder="e.g. 30% Advance, 70% Before Dispatch"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Advance Percentage (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={advancePercentage}
                    onChange={(e) => setAdvancePercentage(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600 text-right"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Advance Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={advanceAmount}
                    onChange={(e) => setAdvanceAmount(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600 text-right font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Remaining Balance (₹)</label>
                  <input
                    type="text"
                    readOnly
                    value={`₹${orderSummary.remainingAmount.toLocaleString('en-IN')}`}
                    className="w-full px-2.5 py-1.5 border border-slate-200 bg-slate-50 text-slate-700 font-mono font-bold text-right rounded-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Credit Period (Days)</label>
                  <input
                    type="number"
                    min="0"
                    value={creditPeriod}
                    onChange={(e) => setCreditPeriod(Number(e.target.value) || 0)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600 text-right"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Delivery Terms</label>
                  <input
                    type="text"
                    value={deliveryTerms}
                    onChange={(e) => setDeliveryTerms(e.target.value)}
                    placeholder="e.g. Ex-Works / Door Delivery"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Freight Terms</label>
                  <input
                    type="text"
                    value={freightTerms}
                    onChange={(e) => setFreightTerms(e.target.value)}
                    placeholder="e.g. Paid by Customer / Actuals"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Warranty Terms</label>
                  <input
                    type="text"
                    value={warrantyTerms}
                    onChange={(e) => setWarrantyTerms(e.target.value)}
                    placeholder="Warranty duration & clauses"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </div>

            {/* SECTION F: ORDER & DELIVERY INFO */}
            <div className="border border-slate-200 p-4 bg-white space-y-4">
              <div className="flex items-center space-x-2 text-blue-800 border-b border-slate-100 pb-2">
                <Truck className="w-4 h-4" />
                <h3 className="text-xs font-bold uppercase tracking-wider">F. Order & Delivery Information</h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Order Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={orderDate}
                    onChange={(e) => setOrderDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Expected Delivery Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={expectedDeliveryDate}
                    onChange={(e) => setExpectedDeliveryDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Assigned Sales Employee</label>
                  <select
                    value={assignedToId}
                    onChange={(e) => setAssignedToId(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 bg-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="">-- Unassigned --</option>
                    {employees.map((emp: any) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.firstName} {emp.lastName} ({emp.email})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Order Priority</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as any)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 bg-white focus:outline-none focus:border-blue-600"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High (Urgent)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Delivery Destination / City</label>
                  <input
                    type="text"
                    value={deliveryLocation}
                    onChange={(e) => setDeliveryLocation(e.target.value)}
                    placeholder="Plant site / warehouse city"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Delivery Contact Person</label>
                  <input
                    type="text"
                    value={deliveryContactPerson}
                    onChange={(e) => setDeliveryContactPerson(e.target.value)}
                    placeholder="Consignee contact"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Delivery Contact Mobile</label>
                  <input
                    type="text"
                    value={deliveryContactPhone}
                    onChange={(e) => setDeliveryContactPhone(e.target.value)}
                    placeholder="Consignee phone"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Customer PO Number</label>
                  <input
                    type="text"
                    value={poNumber}
                    onChange={(e) => setPoNumber(e.target.value)}
                    placeholder="e.g. PO/2026/9821"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600 font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Special Instructions</label>
                  <input
                    type="text"
                    value={specialInstructions}
                    onChange={(e) => setSpecialInstructions(e.target.value)}
                    placeholder="Specific packaging, certificates, inspection requirements"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Internal Notes</label>
                  <input
                    type="text"
                    value={internalRemarks}
                    onChange={(e) => setInternalRemarks(e.target.value)}
                    placeholder="Visible to internal sales & production team only"
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded-none text-slate-800 focus:outline-none focus:border-blue-600"
                  />
                </div>
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-100 rounded-none transition-colors"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={createOrderMutation.isPending}
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-none flex items-center space-x-2 shadow-xs transition-colors"
              >
                {createOrderMutation.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {orderToEdit
                    ? 'Save & Update Sales Order'
                    : initialLead
                    ? 'Confirm & Convert to Sales Order'
                    : 'Create Sales Order'}{' '}
                  (₹{orderSummary.grandTotal.toLocaleString('en-IN')})
                </span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
