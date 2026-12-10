export interface OrderItemStockInfo {
  itemId?: string | null;
  baseUnit?: string;
  totalStock: number;
  availableStock: number;
  allocatedForOrder: number;
  dispatchedQty: number;
  pendingQty: number;
  pendingBaseQty?: number;
  shortfallQty: number;
  isStockSufficient: boolean;
  batches?: Array<{
    id: string;
    batchNumber: string;
    warehouseId: string;
    warehouseName: string;
    packLabel?: string | null;
    sku?: string | null;
    expiryDate?: string | null;
    quantity: number;
    allocatedQuantity: number;
    availableQuantity: number;
    costPerUnit: number;
  }>;
}

export interface OrderItem {
  id?: string;
  productId?: string | null;
  variantId?: string | null;
  itemId?: string | null;
  productCodeSnapshot?: string | null;
  productNameSnapshot: string;
  quantity: number;
  baseQuantity?: number;
  allocatedQuantity?: number;
  dispatchedQuantity?: number;
  unit: string;
  unitRate: number;
  discountPercent?: number;
  discountAmount?: number;
  taxRate?: number;
  taxableAmount?: number;
  taxAmount?: number;
  totalAmount: number;
  remarks?: string | null;
  stockInfo?: OrderItemStockInfo;
  variant?: {
    id: string;
    packLabel: string;
    packWeight: number;
    packUnit: string;
    packagingCost: number;
    sellingPrice: number;
    sku?: string | null;
  } | null;
  product?: {
    id: string;
    productCode: string;
    productName: string;
    brand?: string | null;
    category: string;
    baseUnit: string;
    sellingPrice: number;
    rawMaterialCost?: number;
    variants?: Array<{
      id: string;
      packLabel: string;
      packWeight: number;
      packUnit: string;
      packagingCost: number;
      sellingPrice: number;
      sku?: string | null;
      rawMaterialCost?: number;
      totalCost?: number;
      isActive?: boolean;
    }>;
    recipes?: Array<{
      id: string;
      version: string;
      status: string;
      yieldQuantity: number;
    }>;
  } | null;
}

export interface OrderCustomer {
  id: string;
  customerCode?: string;
  name: string;
  contactPerson?: string;
  phone: string;
  email?: string;
  gstin?: string;
  billingAddress?: string;
  shippingAddress?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export interface OrderActivity {
  id: string;
  activityType: string;
  description: string;
  oldValue?: string | null;
  newValue?: string | null;
  performedById?: string | null;
  performedByName?: string | null;
  createdAt: string;
}

export interface OrderDocument {
  id: string;
  documentType: string;
  fileName: string;
  originalName: string;
  filePath: string;
  fileType: string;
  fileSize?: number;
  uploadedByName?: string | null;
  createdAt: string;
}

export interface SalesOrder {
  id: string;
  orderNumber: string;
  orderDate: string;
  deliveryDate: string;
  customerId: string;
  customer: OrderCustomer;
  leadId?: string | null;
  lead?: {
    id: string;
    leadNumber: string;
    companyName: string;
    contactPerson?: string;
    mobile?: string;
    assignedTo?: { firstName: string; lastName: string };
  } | null;

  subTotal: number;
  discountAmount: number;
  overallDiscount: number;
  taxableAmount: number;
  taxAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  otherCharges: number;
  freightCharges: number;
  packagingCharges: number;
  roundOff: number;
  grandTotal: number;

  status: 'DRAFT' | 'NEW' | 'PENDING_APPROVAL' | 'CONFIRMED' | 'APPROVED' | 'IN_PROGRESS' | 'PARTIALLY_DISPATCHED' | 'PARTIALLY_COMPLETED' | 'DISPATCHED' | 'DELIVERED' | 'COMPLETED' | 'ON_HOLD' | 'CANCELLED';
  paymentStatus: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';
  advancePercentage: number;
  advanceAmount: number;
  paidAmount: number;
  remainingAmount: number;
  creditPeriod?: number;

  paymentTerms?: string | null;
  deliveryTerms?: string | null;
  freightTerms?: string | null;
  warrantyTerms?: string | null;
  specialInstructions?: string | null;
  billingAddress?: string | null;
  shippingAddress?: string | null;
  deliveryLocation?: string | null;
  deliveryContactPerson?: string | null;
  deliveryContactPhone?: string | null;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  remarks?: string | null;
  internalRemarks?: string | null;
  customerRemarks?: string | null;

  assignedToId?: string | null;
  assignedTo?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  createdById?: string | null;
  createdBy?: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  approvedById?: string | null;
  approvedBy?: {
    id: string;
    firstName: string;
    lastName: string;
  } | null;
  approvedAt?: string | null;
  rejectionReason?: string | null;
  cancellationReason?: string | null;
  createdAt: string;
  updatedAt: string;

  items: OrderItem[];
  activities?: OrderActivity[];
  documents?: OrderDocument[];
  dispatchNotes?: Array<{
    id: string;
    dispatchNumber: string;
    dispatchDate: string;
    challanNumber?: string | null;
    vehicleNumber?: string | null;
    transporterName?: string | null;
    lrNumber?: string | null;
    ewayBillNumber?: string | null;
    status: string;
    warehouse?: { id: string; name: string; code: string } | null;
    items?: Array<{
      id: string;
      itemId: string;
      orderQuantity: number;
      dispatchedQuantity: number;
      deliveredQuantity: number;
      item?: { id: string; itemCode: string; name: string; unit: string } | null;
      batch?: { id: string; batchNumber: string; costPerUnit: number } | null;
    }>;
  }>;
  invoices?: any[];
}

export interface OrderDashboardMetrics {
  totalOrders: number;
  newOrders: number;
  pendingOrders: number;
  inProgressOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  totalOrderValue: number;
}
