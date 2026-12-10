export interface Lead {
  id: string;
  leadNumber: string;
  companyName: string;
  leadName?: string;
  industry?: string;
  website?: string;
  country?: string;
  state?: string;
  city?: string;
  address?: string;
  pincode?: string;
  contactPerson: string;
  designation?: string;
  mobile: string;
  whatsapp?: string;
  email?: string;
  alternatePhone?: string;
  source: string;
  interestedIn?: string;
  requirementDetails?: string;
  estimatedBudget: number | string;
  expectedOrderValue: number | string;
  expectedClosingDate?: string;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  status: 'NEW' | 'CONTACTED' | 'ONGOING' | 'QUALIFIED' | 'PROPOSAL_SENT' | 'NEGOTIATION' | 'CONVERTED' | 'LOST' | 'ON_HOLD';
  assignedToId?: string;
  assignedTo?: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
  };
  createdById?: string;
  createdBy?: {
    id: string;
    firstName: string;
    lastName: string;
  };
  nextFollowUpAt?: string;
  convertedAt?: string;
  convertedById?: string;
  convertedBy?: {
    id: string;
    firstName: string;
    lastName: string;
  };
  customerId?: string;
  customer?: {
    id: string;
    customerCode: string;
    name: string;
    phone?: string;
    email?: string;
    currentBalance?: number | string;
  };
  orderId?: string;
  order?: {
    id: string;
    orderNumber: string;
    orderDate: string;
    grandTotal: number | string;
    status: string;
  };
  lostReason?: string;
  lostRemarks?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  products?: LeadProductItem[];
  productIds?: string[];
  followUps?: LeadFollowUp[];
  activities?: LeadActivity[];
  _count?: {
    followUps: number;
    quotations: number;
  };
}

export interface LeadProductItem {
  id?: string;
  leadId?: string;
  productId: string;
  variantId?: string | null;
  unit?: string;
  quantity?: number;
  unitPrice?: number;
  totalAmount?: number;
  variant?: {
    id: string;
    packLabel: string;
    packWeight: number;
    packUnit: string;
    packagingCost: number;
    sellingPrice: number;
    sku?: string | null;
  } | null;
  product: {
    id: string;
    productCode: string;
    productName: string;
    brand?: string | null;
    category: string;
    baseUnit: string;
    sellingPrice?: number;
    rawMaterialCost?: number;
    recipeStatus?: string;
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
      status: string;
      recipeVersion: number;
    }>;
  };
}

export interface LeadFollowUp {
  id: string;
  followUpNumber: string;
  leadId: string;
  scheduledDate: string;
  scheduledTime: string;
  followUpType: 'PHONE_CALL' | 'WHATSAPP' | 'EMAIL' | 'MEETING' | 'VIDEO_CALL' | 'SITE_VISIT' | 'OTHER';
  assignedToId?: string;
  assignedTo?: {
    id: string;
    firstName: string;
    lastName: string;
    email?: string;
  };
  lead?: {
    id: string;
    leadNumber: string;
    companyName: string;
    contactPerson: string;
    mobile: string;
    email?: string;
    status: string;
  };
  purpose?: string;
  notes?: string;
  reminderBefore?: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'PENDING' | 'RESCHEDULED' | 'CANCELLED' | 'MISSED';
  isOverdue?: boolean;
  computedStatus?: string;
  completedAt?: string;
  discussionSummary?: string;
  customerResponse?: string;
  nextAction?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LeadActivity {
  id: string;
  leadId: string;
  activityType: 'CREATED' | 'UPDATED' | 'STATUS_CHANGED' | 'FOLLOWUP_SCHEDULED' | 'FOLLOWUP_COMPLETED' | 'NOTE_ADDED' | 'ASSIGNED' | 'CONVERTED' | 'MARKED_LOST' | 'REOPENED';
  oldValue?: string;
  newValue?: string;
  description: string;
  performedById?: string;
  performedByName?: string;
  createdAt: string;
}

export interface LeadMetrics {
  totalLeads: number;
  newLeads: number;
  ongoingLeads: number;
  followUpPending: number;
  convertedLeads: number;
  lostLeads: number;
}

export interface FollowUpMetrics {
  todayCount: number;
  upcomingCount: number;
  pendingCount: number;
  completedCount: number;
  missedCount: number;
}

export interface Assignee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
}

