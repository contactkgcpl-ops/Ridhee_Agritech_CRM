import { prisma } from '../../config/db';
import { generateDocumentNumber } from '../../services/documentSequence.service';
import { OrderService } from '../orders/order.service';
import ExcelJS from 'exceljs';

export class CRMService {
  // ==========================================
  // 1. LEADS METRICS & HELPERS
  // ==========================================

  static async getLeadMetrics(companyId: string) {
    const totalLeads = await prisma.lead.count({ where: { companyId } });
    const newLeads = await prisma.lead.count({ where: { companyId, status: 'NEW' } });
    const ongoingLeads = await prisma.lead.count({
      where: {
        companyId,
        status: { in: ['CONTACTED', 'ONGOING', 'QUALIFIED', 'PROPOSAL_SENT', 'NEGOTIATION'] }
      }
    });
    const convertedLeads = await prisma.lead.count({ where: { companyId, status: 'CONVERTED' } });
    const lostLeads = await prisma.lead.count({ where: { companyId, status: 'LOST' } });

    // Follow-ups pending: leads that have at least one scheduled/pending follow-up
    const followUpPending = await prisma.lead.count({
      where: {
        companyId,
        followUps: {
          some: {
            status: { in: ['SCHEDULED', 'PENDING', 'RESCHEDULED'] }
          }
        }
      }
    });

    return {
      totalLeads,
      newLeads,
      ongoingLeads,
      followUpPending,
      convertedLeads,
      lostLeads
    };
  }

  static async getAssignees(companyId: string) {
    return prisma.user.findMany({
      where: { companyId, isActive: true },
      select: { id: true, firstName: true, lastName: true, email: true },
      orderBy: { firstName: 'asc' }
    });
  }

  static async checkDuplicateLead(
    companyId: string,
    params: { mobile?: string; email?: string; excludeId?: string }
  ) {
    const conditions: any[] = [];
    if (params.mobile && params.mobile.trim()) {
      conditions.push({ mobile: params.mobile.trim() });
    }
    if (params.email && params.email.trim()) {
      conditions.push({ email: params.email.trim() });
    }

    if (conditions.length === 0) {
      return { hasDuplicate: false, duplicates: [] };
    }

    const where: any = {
      companyId,
      OR: conditions
    };

    if (params.excludeId) {
      where.id = { not: params.excludeId };
    }

    const duplicates = await prisma.lead.findMany({
      where,
      select: {
        id: true,
        leadNumber: true,
        companyName: true,
        contactPerson: true,
        mobile: true,
        email: true,
        status: true
      }
    });

    return {
      hasDuplicate: duplicates.length > 0,
      duplicates
    };
  }

  // ==========================================
  // 2. LEADS LISTING & CRUD
  // ==========================================

  static async getLeads(
    companyId: string,
    query: {
      page?: number | string;
      limit?: number | string;
      search?: string;
      status?: string;
      source?: string;
      assignedToId?: string;
      startDate?: string;
      endDate?: string;
      sortBy?: string;
      sortOrder?: 'asc' | 'desc';
    }
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));
    const skip = (page - 1) * limit;

    const where: any = { companyId };

    // Separate Lead Views & Active Leads default logic
    const viewTab = (query as any).viewTab;
    if (viewTab === 'converted') {
      where.status = 'CONVERTED';
    } else if (viewTab === 'lost') {
      where.status = 'LOST';
    } else if (viewTab === 'active' || (!viewTab && (!query.status || query.status === 'ACTIVE'))) {
      where.status = { notIn: ['CONVERTED', 'LOST'] };
      if (query.status && !['ALL', 'ACTIVE'].includes(query.status)) {
        where.status = query.status;
      }
    } else if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }

    if (query.source && query.source !== 'ALL') {
      where.source = query.source;
    }
    if (query.assignedToId && query.assignedToId !== 'ALL') {
      where.assignedToId = query.assignedToId;
    }

    if (query.startDate || query.endDate) {
      where.createdAt = {};
      if (query.startDate) {
        where.createdAt.gte = new Date(query.startDate);
      }
      if (query.endDate) {
        const eDate = new Date(query.endDate);
        eDate.setHours(23, 59, 59, 999);
        where.createdAt.lte = eDate;
      }
    }

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { companyName: { contains: s } },
        { contactPerson: { contains: s } },
        { mobile: { contains: s } },
        { email: { contains: s } },
        { leadNumber: { contains: s } }
      ];
    }

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder || 'desc';

    const [total, leads, metrics] = await Promise.all([
      prisma.lead.count({ where }),
      prisma.lead.findMany({
        where,
        skip,
        take: limit,
        orderBy: { [sortBy]: sortOrder },
        include: {
          assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } },
          createdBy: { select: { id: true, firstName: true, lastName: true } },
          convertedBy: { select: { id: true, firstName: true, lastName: true } },
          customer: { select: { id: true, customerCode: true, name: true } },
          order: {
            select: {
              id: true,
              orderNumber: true,
              grandTotal: true,
              status: true,
              orderDate: true,
              createdAt: true
            }
          },
          products: {
            include: {
              variant: true,
              product: {
                select: {
                  id: true,
                  productCode: true,
                  productName: true,
                  brand: true,
                  category: true,
                  baseUnit: true,
                  sellingPrice: true,
                  variants: {
                    where: { isActive: true },
                    orderBy: { packWeight: 'asc' }
                  }
                }
              }
            }
          },
          _count: { select: { followUps: true, quotations: true } }
        }
      }),
      this.getLeadMetrics(companyId)
    ]);

    return {
      leads,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      },
      metrics
    };
  }

  static async getLeadById(id: string, companyId?: string) {
    const where: any = { id };
    if (companyId) where.companyId = companyId;

    const lead = await prisma.lead.findFirst({
      where,
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true, phone: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        customer: {
          select: {
            id: true,
            customerCode: true,
            name: true,
            phone: true,
            email: true,
            currentBalance: true
          }
        },
        order: {
          select: {
            id: true,
            orderNumber: true,
            orderDate: true,
            grandTotal: true,
            status: true
          }
        },
        followUps: {
          include: {
            assignedTo: { select: { id: true, firstName: true, lastName: true } }
          },
          orderBy: { scheduledDate: 'desc' }
        },
        activities: {
          orderBy: { createdAt: 'desc' }
        },
        quotations: {
          orderBy: { createdAt: 'desc' }
        },
        products: {
          include: {
            variant: true,
            product: {
              include: {
                variants: {
                  where: { isActive: true },
                  orderBy: { packWeight: 'asc' }
                },
                recipes: {
                  where: { status: 'ACTIVE' },
                  take: 1,
                  include: {
                    items: {
                      include: {
                        rawMaterial: true
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!lead) throw new Error('Lead not found');
    return lead;
  }

  static async createLead(
    companyId: string,
    userId: string,
    userName: string,
    data: any,
    ignoreDuplicateWarning = false
  ) {
    if (!data.companyName?.trim()) throw new Error('Company Name is required');
    if (!data.contactPerson?.trim()) throw new Error('Contact Person Name is required');
    if (!data.mobile?.trim()) throw new Error('Mobile Number is required');

    // Duplicate check
    if (!ignoreDuplicateWarning) {
      const dupCheck = await this.checkDuplicateLead(companyId, {
        mobile: data.mobile,
        email: data.email
      });
      if (dupCheck.hasDuplicate) {
        const error: any = new Error('A lead with matching mobile number or email already exists.');
        error.isDuplicate = true;
        error.duplicates = dupCheck.duplicates;
        throw error;
      }
    }

    const leadNumber = await generateDocumentNumber(companyId, 'LEAD', 'LD');

    const lead = await prisma.lead.create({
      data: {
        companyId,
        leadNumber,
        leadName: data.companyName.trim(),
        companyName: data.companyName.trim(),
        industry: data.industry,
        website: data.website,
        country: data.country || 'India',
        state: data.state || 'Maharashtra',
        city: data.city,
        address: data.address,
        pincode: data.pincode,
        contactPerson: data.contactPerson.trim(),
        designation: data.designation,
        mobile: data.mobile.trim(),
        whatsapp: data.whatsapp || data.mobile.trim(),
        email: data.email?.trim() || null,
        alternatePhone: data.alternatePhone,
        source: data.source || 'WEBSITE',
        interestedIn: data.interestedIn,
        requirementDetails: data.requirementDetails,
        estimatedBudget: data.estimatedBudget ? Number(data.estimatedBudget) : (data.expectedOrderValue ? Number(data.expectedOrderValue) : 0),
        expectedOrderValue: data.expectedOrderValue ? Number(data.expectedOrderValue) : 0,
        expectedValue: data.expectedOrderValue ? Number(data.expectedOrderValue) : 0,
        expectedClosingDate: data.expectedClosingDate ? new Date(data.expectedClosingDate) : null,
        priority: data.priority || 'MEDIUM',
        status: 'NEW',
        assignedToId: data.assignedToId || userId,
        createdById: userId,
        notes: data.notes
      },
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true } },
        createdBy: { select: { id: true, firstName: true, lastName: true } }
      }
    });

    // Link products if provided (supporting variantId, unit, quantity, unitPrice, totalAmount)
    if (data.products && Array.isArray(data.products) && data.products.length > 0) {
      await prisma.leadProduct.createMany({
        data: data.products.map((item: any) => {
          const qty = Number(item.quantity) || 1;
          const price = Number(item.unitPrice) || 0;
          return {
            leadId: lead.id,
            productId: item.productId || item.id,
            variantId: item.variantId || null,
            unit: (item.unit || 'KG').toUpperCase(),
            quantity: qty,
            unitPrice: price,
            totalAmount: Number((qty * price).toFixed(2))
          };
        })
      });
    } else if (data.productIds && Array.isArray(data.productIds) && data.productIds.length > 0) {
      await prisma.leadProduct.createMany({
        data: data.productIds.map((pId: string) => ({
          leadId: lead.id,
          productId: pId,
          quantity: 1,
          unitPrice: 0,
          totalAmount: 0
        }))
      });
    }

    // Create Initial Activity
    await prisma.leadActivity.create({
      data: {
        leadId: lead.id,
        activityType: 'CREATED',
        newValue: 'NEW',
        description: `Lead created with initial status NEW by ${userName}`,
        performedById: userId,
        performedByName: userName
      }
    });

    return lead;
  }

  static async updateLead(
    id: string,
    companyId: string,
    userId: string,
    userName: string,
    data: any
  ) {
    const existing = await prisma.lead.findUnique({
      where: { id },
      include: { assignedTo: true }
    });
    if (!existing || existing.companyId !== companyId) throw new Error('Lead not found');

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        companyName: data.companyName?.trim() || existing.companyName,
        leadName: data.companyName?.trim() || existing.leadName,
        industry: data.industry !== undefined ? data.industry : existing.industry,
        website: data.website !== undefined ? data.website : existing.website,
        country: data.country !== undefined ? data.country : existing.country,
        state: data.state !== undefined ? data.state : existing.state,
        city: data.city !== undefined ? data.city : existing.city,
        address: data.address !== undefined ? data.address : existing.address,
        pincode: data.pincode !== undefined ? data.pincode : existing.pincode,
        contactPerson: data.contactPerson?.trim() || existing.contactPerson,
        designation: data.designation !== undefined ? data.designation : existing.designation,
        mobile: data.mobile?.trim() || existing.mobile,
        whatsapp: data.whatsapp !== undefined ? data.whatsapp : existing.whatsapp,
        email: data.email !== undefined ? (data.email ? data.email.trim() : null) : existing.email,
        alternatePhone: data.alternatePhone !== undefined ? data.alternatePhone : existing.alternatePhone,
        source: data.source || existing.source,
        interestedIn: data.interestedIn !== undefined ? data.interestedIn : existing.interestedIn,
        requirementDetails: data.requirementDetails !== undefined ? data.requirementDetails : existing.requirementDetails,
        estimatedBudget: data.estimatedBudget !== undefined ? Number(data.estimatedBudget) : existing.estimatedBudget,
        expectedOrderValue: data.expectedOrderValue !== undefined ? Number(data.expectedOrderValue) : existing.expectedOrderValue,
        expectedValue: data.expectedOrderValue !== undefined ? Number(data.expectedOrderValue) : existing.expectedValue,
        expectedClosingDate: data.expectedClosingDate ? new Date(data.expectedClosingDate) : existing.expectedClosingDate,
        priority: data.priority || existing.priority,
        assignedToId: data.assignedToId !== undefined ? data.assignedToId : existing.assignedToId,
        notes: data.notes !== undefined ? data.notes : existing.notes
      },
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true } }
      }
    });

    // Update products if provided (prefer structured products with variantId/unit/qty/price)
    if (data.products && Array.isArray(data.products)) {
      await prisma.leadProduct.deleteMany({ where: { leadId: id } });
      if (data.products.length > 0) {
        await prisma.leadProduct.createMany({
          data: data.products.map((item: any) => {
            const qty = Number(item.quantity) || 1;
            const price = Number(item.unitPrice) || 0;
            return {
              leadId: id,
              productId: item.productId || item.id,
              variantId: item.variantId || null,
              unit: (item.unit || 'KG').toUpperCase(),
              quantity: qty,
              unitPrice: price,
              totalAmount: Number((qty * price).toFixed(2))
            };
          })
        });
      }
    } else if (data.productIds && Array.isArray(data.productIds)) {
      await prisma.leadProduct.deleteMany({ where: { leadId: id } });
      if (data.productIds.length > 0) {
        await prisma.leadProduct.createMany({
          data: data.productIds.map((pId: string) => ({
            leadId: id,
            productId: pId
          }))
        });
      }
    }

    // Check if assignee changed
    if (data.assignedToId && data.assignedToId !== existing.assignedToId) {
      await prisma.leadActivity.create({
        data: {
          leadId: id,
          activityType: 'ASSIGNED',
          oldValue: existing.assignedTo ? `${existing.assignedTo.firstName} ${existing.assignedTo.lastName}` : 'Unassigned',
          newValue: updated.assignedTo ? `${updated.assignedTo.firstName} ${updated.assignedTo.lastName}` : 'Unassigned',
          description: `Lead reassigned to ${updated.assignedTo ? `${updated.assignedTo.firstName} ${updated.assignedTo.lastName}` : 'Unassigned'}`,
          performedById: userId,
          performedByName: userName
        }
      });
    } else {
      await prisma.leadActivity.create({
        data: {
          leadId: id,
          activityType: 'UPDATED',
          description: `Lead profile updated by ${userName}`,
          performedById: userId,
          performedByName: userName
        }
      });
    }

    return updated;
  }

  static async updateLeadStatus(
    id: string,
    companyId: string,
    userId: string,
    userName: string,
    payload: { status: string; lostReason?: string; lostRemarks?: string }
  ) {
    const existing = await prisma.lead.findUnique({ where: { id } });
    if (!existing || existing.companyId !== companyId) throw new Error('Lead not found');

    if (payload.status === 'CONVERTED') {
      throw new Error(
        'Lead cannot be directly changed to CONVERTED status. Use the Convert to Order workflow.'
      );
    }

    if (payload.status === 'LOST' && !payload.lostReason?.trim()) {
      throw new Error('Lost Reason is required when marking a lead as Lost.');
    }

    const oldStatus = existing.status;
    const newStatus = payload.status;

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        status: newStatus,
        lostReason: newStatus === 'LOST' ? payload.lostReason : existing.lostReason,
        lostRemarks: newStatus === 'LOST' ? payload.lostRemarks : existing.lostRemarks
      }
    });

    // Log Activity
    const isLost = newStatus === 'LOST';
    await prisma.leadActivity.create({
      data: {
        leadId: id,
        activityType: isLost ? 'MARKED_LOST' : 'STATUS_CHANGED',
        oldValue: oldStatus,
        newValue: newStatus,
        description: isLost
          ? `Lead marked as LOST. Reason: ${payload.lostReason}${payload.lostRemarks ? ` (${payload.lostRemarks})` : ''}`
          : `Status changed from ${oldStatus} to ${newStatus}`,
        performedById: userId,
        performedByName: userName
      }
    });

    return updated;
  }

  static async reopenLead(
    id: string,
    companyId: string,
    userId: string,
    userName: string,
    payload: { remarks?: string; newStatus?: string }
  ) {
    const existing = await prisma.lead.findUnique({ where: { id } });
    if (!existing || existing.companyId !== companyId) throw new Error('Lead not found');

    if (existing.status !== 'LOST') {
      throw new Error('Only Lost leads can be reopened.');
    }

    const nextStatus = payload.newStatus || 'CONTACTED';

    const updated = await prisma.lead.update({
      where: { id },
      data: {
        status: nextStatus,
        lostReason: null,
        lostRemarks: null
      }
    });

    await prisma.leadActivity.create({
      data: {
        leadId: id,
        activityType: 'REOPENED',
        oldValue: 'LOST',
        newValue: nextStatus,
        description: `Lead reopened from LOST to ${nextStatus}. ${payload.remarks ? `Remarks: ${payload.remarks}` : ''}`,
        performedById: userId,
        performedByName: userName
      }
    });

    return updated;
  }

  static async addLeadNote(
    id: string,
    companyId: string,
    userId: string,
    userName: string,
    note: string
  ) {
    if (!note?.trim()) throw new Error('Note text is required');

    const existing = await prisma.lead.findUnique({ where: { id } });
    if (!existing || existing.companyId !== companyId) throw new Error('Lead not found');

    // Create Activity
    const activity = await prisma.leadActivity.create({
      data: {
        leadId: id,
        activityType: 'NOTE_ADDED',
        description: note.trim(),
        performedById: userId,
        performedByName: userName
      }
    });

    return activity;
  }

  static async getLeadProducts(leadId: string, companyId?: string) {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        products: {
          include: {
            variant: true,
            product: {
              include: {
                variants: {
                  where: { isActive: true },
                  orderBy: { packWeight: 'asc' }
                },
                recipes: {
                  where: { status: 'ACTIVE' },
                  take: 1,
                  include: {
                    items: {
                      include: {
                        rawMaterial: true
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    if (!lead || (companyId && lead.companyId !== companyId)) {
      throw new Error('Lead not found');
    }

    return lead.products.map((lp) => lp.product);
  }

  static async setLeadProducts(leadId: string, companyId: string, productIds: string[]) {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      select: { companyId: true }
    });

    if (!lead || lead.companyId !== companyId) {
      throw new Error('Lead not found');
    }

    await prisma.leadProduct.deleteMany({ where: { leadId } });

    if (productIds && productIds.length > 0) {
      await prisma.leadProduct.createMany({
        data: productIds.map((pId) => ({ leadId, productId: pId }))
      });
    }

    return prisma.leadProduct.findMany({
      where: { leadId },
      include: { product: true }
    });
  }

  // ==========================================
  // 3. CONVERT LEAD TO ORDER
  // ==========================================

  static async convertLeadToOrder(
    leadId: string,
    companyId: string,
    userId: string,
    userName: string,
    data: {
      actualOrderValue?: number | string;
      orderDescription?: string;
      orderDate?: string;
      expectedDeliveryDate?: string;
      paymentTerms?: string;
      specialInstructions?: string;
      deliveryAddress?: string;
      billingAddress?: string;
      items?: any[];
      advancePercentage?: number;
      advanceAmount?: number;
      overallDiscount?: number;
      otherCharges?: number;
      freightCharges?: number;
      packagingCharges?: number;
    }
  ) {
    const lead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: {
        customer: true,
        order: true,
        products: { include: { product: true, variant: true } }
      }
    });

    if (!lead || lead.companyId !== companyId) {
      throw new Error('Lead not found');
    }

    // Check if already converted
    if (lead.status === 'CONVERTED' || lead.orderId) {
      if (lead.order) {
        return {
          alreadyConverted: true,
          message: 'Lead was already converted to an Order',
          order: lead.order,
          customer: lead.customer
        };
      }
      throw new Error(`Lead ${lead.leadNumber} is already converted.`);
    }

    if (lead.status === 'LOST') {
      throw new Error('Cannot convert a Lost lead. Please reopen the lead first.');
    }

    // Prepare items from lead products if not explicitly passed
    let items = data.items;
    if (!items || items.length === 0) {
      if (lead.products && lead.products.length > 0) {
        items = lead.products.map((lp) => ({
          productId: lp.productId,
          variantId: lp.variantId || undefined,
          productCodeSnapshot: lp.product.productCode,
          productNameSnapshot: lp.variant ? `${lp.product.productName} - ${lp.variant.packLabel}` : lp.product.productName,
          quantity: Number(lp.quantity || 1),
          unit: lp.unit || lp.variant?.packUnit || lp.product.baseUnit || 'KG',
          unitRate: Number(lp.unitPrice || lp.variant?.sellingPrice || lp.product.sellingPrice || 0),
          discountPercent: 0,
          taxRate: 18
        }));
      } else {
        const val = Number(data.actualOrderValue || lead.expectedOrderValue || 0);
        items = [
          {
            productNameSnapshot: lead.interestedIn || 'General Products',
            quantity: 1,
            unit: 'LOT',
            unitRate: val,
            taxRate: 18
          }
        ];
      }
    }

    const order = await OrderService.createOrder(
      companyId,
      {
        leadId: lead.id,
        customerId: lead.customerId || undefined,
        customerName: lead.companyName || lead.leadName,
        contactPerson: lead.contactPerson || lead.leadName,
        mobile: lead.mobile,
        whatsapp: lead.whatsapp || undefined,
        email: lead.email || undefined,
        billingAddress: data.billingAddress || lead.address || undefined,
        shippingAddress: data.deliveryAddress || data.billingAddress || lead.address || undefined,
        city: lead.city || undefined,
        state: lead.state || undefined,
        pincode: lead.pincode || undefined,
        orderDate: data.orderDate,
        expectedDeliveryDate: data.expectedDeliveryDate || new Date(Date.now() + 14 * 86400000).toISOString(),
        paymentTerms: data.paymentTerms || 'NET_30',
        specialInstructions: data.specialInstructions,
        items,
        overallDiscount: data.overallDiscount,
        freightCharges: data.freightCharges,
        packagingCharges: data.packagingCharges,
        otherCharges: data.otherCharges,
        advancePercentage: data.advancePercentage,
        advanceAmount: data.advanceAmount
      },
      userId,
      userName
    );

    const updatedLead = await prisma.lead.findUnique({
      where: { id: leadId },
      include: { customer: true, order: true }
    });

    return {
      alreadyConverted: false,
      message: 'Lead successfully converted to Order',
      lead: updatedLead,
      customer: updatedLead?.customer,
      order
    };
  }

  // ==========================================
  // 4. FOLLOW-UPS SYSTEM
  // ==========================================

  static async getFollowUps(
    companyId: string,
    query: {
      tab?: string; // today, tomorrow, this_week, overdue, completed, upcoming, all
      status?: string;
      followUpType?: string;
      assignedToId?: string;
      leadId?: string;
      startDate?: string;
      endDate?: string;
      search?: string;
      page?: number | string;
      limit?: number | string;
    }
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    const tomorrowStart = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
    const tomorrowEnd = new Date(todayEnd.getTime() + 24 * 60 * 60 * 1000);

    const weekEnd = new Date(todayStart.getTime() + 7 * 24 * 60 * 60 * 1000);

    const where: any = { companyId };

    if (query.leadId) {
      where.leadId = query.leadId;
    }

    if (query.assignedToId && query.assignedToId !== 'ALL') {
      where.assignedToId = query.assignedToId;
    }

    if (query.followUpType && query.followUpType !== 'ALL') {
      where.followUpType = query.followUpType;
    }

    // Tab-based date and status filtering
    const tab = query.tab || 'all';
    if (tab === 'today') {
      where.scheduledDate = { gte: todayStart, lte: todayEnd };
      if (!query.status) where.status = { not: 'COMPLETED' };
    } else if (tab === 'tomorrow') {
      where.scheduledDate = { gte: tomorrowStart, lte: tomorrowEnd };
    } else if (tab === 'this_week') {
      where.scheduledDate = { gte: todayStart, lte: weekEnd };
    } else if (tab === 'overdue') {
      where.scheduledDate = { lt: todayStart };
      where.status = { in: ['SCHEDULED', 'PENDING', 'RESCHEDULED', 'MISSED'] };
    } else if (tab === 'completed') {
      where.status = 'COMPLETED';
    } else if (tab === 'upcoming') {
      where.scheduledDate = { gte: todayStart };
      where.status = { in: ['SCHEDULED', 'PENDING', 'RESCHEDULED'] };
    }

    if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }

    const filterFrom = query.startDate || (query as any).fromDate;
    const filterTo = query.endDate || (query as any).toDate;

    if (filterFrom || filterTo) {
      where.scheduledDate = {};
      if (filterFrom) where.scheduledDate.gte = new Date(filterFrom);
      if (filterTo) {
        const eDate = new Date(filterTo);
        eDate.setHours(23, 59, 59, 999);
        where.scheduledDate.lte = eDate;
      }
    }

    if (query.search && query.search.trim()) {
      const s = query.search.trim();
      where.OR = [
        { followUpNumber: { contains: s } },
        { purpose: { contains: s } },
        {
          lead: {
            OR: [
              { companyName: { contains: s } },
              { contactPerson: { contains: s } },
              { mobile: { contains: s } }
            ]
          }
        }
      ];
    }

    // Metrics for follow-up dashboard
    const [todayCount, upcomingCount, pendingCount, completedCount, missedCount] = await Promise.all([
      prisma.leadFollowUp.count({
        where: {
          companyId,
          scheduledDate: { gte: todayStart, lte: todayEnd },
          status: { not: 'CANCELLED' }
        }
      }),
      prisma.leadFollowUp.count({
        where: {
          companyId,
          scheduledDate: { gt: todayEnd },
          status: { in: ['SCHEDULED', 'PENDING', 'RESCHEDULED'] }
        }
      }),
      prisma.leadFollowUp.count({
        where: {
          companyId,
          status: { in: ['SCHEDULED', 'PENDING', 'RESCHEDULED'] }
        }
      }),
      prisma.leadFollowUp.count({
        where: {
          companyId,
          status: 'COMPLETED'
        }
      }),
      prisma.leadFollowUp.count({
        where: {
          companyId,
          scheduledDate: { lt: todayStart },
          status: { in: ['SCHEDULED', 'PENDING', 'RESCHEDULED', 'MISSED'] }
        }
      })
    ]);

    const [total, followUps] = await Promise.all([
      prisma.leadFollowUp.count({ where }),
      prisma.leadFollowUp.findMany({
        where,
        skip,
        take: limit,
        orderBy: [{ scheduledDate: 'desc' }, { scheduledTime: 'asc' }],
        include: {
          lead: {
            select: {
              id: true,
              leadNumber: true,
              companyName: true,
              contactPerson: true,
              mobile: true,
              email: true,
              status: true
            }
          },
          assignedTo: {
            select: { id: true, firstName: true, lastName: true }
          }
        }
      })
    ]);

    // Check if any scheduled items are overdue and annotate
    const enriched = followUps.map((fu) => {
      const isPast = new Date(fu.scheduledDate).getTime() < todayStart.getTime();
      const isOverdue = isPast && ['SCHEDULED', 'PENDING', 'RESCHEDULED'].includes(fu.status);
      return {
        ...fu,
        isOverdue,
        computedStatus: isOverdue ? 'MISSED' : fu.status
      };
    });

    return {
      followUps: enriched,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit)
      },
      metrics: {
        todayCount,
        upcomingCount,
        pendingCount,
        completedCount,
        missedCount
      }
    };
  }

  static async getFollowUpById(id: string, companyId?: string) {
    const where: any = { id };
    if (companyId) where.companyId = companyId;

    const followUp = await prisma.leadFollowUp.findFirst({
      where,
      include: {
        lead: true,
        assignedTo: { select: { id: true, firstName: true, lastName: true, email: true } }
      }
    });

    if (!followUp) throw new Error('Follow-up record not found');
    return followUp;
  }

  static async createFollowUp(
    companyId: string,
    userId: string,
    userName: string,
    data: {
      leadId: string;
      scheduledDate: string | Date;
      scheduledTime: string;
      followUpType: string;
      assignedToId?: string;
      purpose?: string;
      notes?: string;
      reminderBefore?: string;
    }
  ) {
    if (!data.leadId) throw new Error('Lead ID is required');
    if (!data.scheduledDate) throw new Error('Follow-up Date is required');
    if (!data.scheduledTime) throw new Error('Follow-up Time is required');

    const lead = await prisma.lead.findUnique({
      where: { id: data.leadId }
    });
    if (!lead || lead.companyId !== companyId) throw new Error('Lead not found');

    if (lead.status === 'CONVERTED' || lead.status === 'LOST') {
      throw new Error(`Cannot schedule follow-up for a lead with status ${lead.status}`);
    }

    const followUpNumber = await generateDocumentNumber(companyId, 'FOLLOW_UP', 'FU');
    const scheduledDateObj = new Date(data.scheduledDate);

    const followUp = await prisma.leadFollowUp.create({
      data: {
        companyId,
        followUpNumber,
        leadId: data.leadId,
        scheduledDate: scheduledDateObj,
        scheduledTime: data.scheduledTime,
        followUpType: data.followUpType || 'PHONE_CALL',
        assignedToId: data.assignedToId || lead.assignedToId || userId,
        purpose: data.purpose,
        notes: data.notes,
        reminderBefore: data.reminderBefore || 'NO_REMINDER',
        status: 'SCHEDULED',
        createdById: userId
      },
      include: {
        assignedTo: { select: { id: true, firstName: true, lastName: true } },
        lead: { select: { id: true, leadNumber: true, companyName: true } }
      }
    });

    // Update Next Follow-up Date on Lead
    await prisma.lead.update({
      where: { id: data.leadId },
      data: { nextFollowUpAt: scheduledDateObj }
    });

    // Activity Log
    await prisma.leadActivity.create({
      data: {
        leadId: data.leadId,
        activityType: 'FOLLOWUP_SCHEDULED',
        newValue: `${data.scheduledDate} ${data.scheduledTime}`,
        description: `Follow-up (${data.followUpType}) scheduled for ${new Date(data.scheduledDate).toLocaleDateString('en-IN')} at ${data.scheduledTime}. Purpose: ${data.purpose || 'Follow-up'}`,
        performedById: userId,
        performedByName: userName
      }
    });

    return followUp;
  }

  static async completeFollowUp(
    id: string,
    companyId: string,
    userId: string,
    userName: string,
    data: {
      discussionSummary: string;
      customerResponse?: string;
      nextAction?: string;
      nextFollowUpRequired?: boolean;
      nextFollowUp?: {
        scheduledDate: string | Date;
        scheduledTime: string;
        followUpType: string;
        purpose?: string;
        notes?: string;
        reminderBefore?: string;
        assignedToId?: string;
      };
    }
  ) {
    if (!data.discussionSummary?.trim()) {
      throw new Error('Discussion Summary is required to complete follow-up');
    }

    const followUp = await prisma.leadFollowUp.findUnique({
      where: { id },
      include: { lead: true }
    });
    if (!followUp || followUp.companyId !== companyId) throw new Error('Follow-up record not found');

    const leadId = followUp.leadId;

    // 1. Mark Current Follow-Up as Completed
    const completed = await prisma.leadFollowUp.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        completedById: userId,
        discussionSummary: data.discussionSummary.trim(),
        customerResponse: data.customerResponse,
        nextAction: data.nextAction
      }
    });

    // Activity for completed follow-up
    await prisma.leadActivity.create({
      data: {
        leadId,
        activityType: 'FOLLOWUP_COMPLETED',
        description: `Follow-up completed: ${data.discussionSummary.trim()}${data.nextAction ? ` | Next: ${data.nextAction}` : ''}`,
        performedById: userId,
        performedByName: userName
      }
    });

    let nextFollowUpRecord = null;

    // 2. Schedule next follow-up if required
    if (data.nextFollowUpRequired && data.nextFollowUp && data.nextFollowUp.scheduledDate) {
      nextFollowUpRecord = await this.createFollowUp(companyId, userId, userName, {
        leadId,
        scheduledDate: data.nextFollowUp.scheduledDate,
        scheduledTime: data.nextFollowUp.scheduledTime || '10:00 AM',
        followUpType: data.nextFollowUp.followUpType || 'PHONE_CALL',
        purpose: data.nextFollowUp.purpose || data.nextAction || 'Next Follow-up',
        notes: data.nextFollowUp.notes,
        reminderBefore: data.nextFollowUp.reminderBefore || 'NO_REMINDER',
        assignedToId: data.nextFollowUp.assignedToId || followUp.assignedToId || undefined
      });
    } else {
      // Find remaining scheduled follow-up
      const nextUpcoming = await prisma.leadFollowUp.findFirst({
        where: {
          leadId,
          status: { in: ['SCHEDULED', 'PENDING', 'RESCHEDULED'] },
          scheduledDate: { gte: new Date() }
        },
        orderBy: { scheduledDate: 'asc' }
      });

      await prisma.lead.update({
        where: { id: leadId },
        data: { nextFollowUpAt: nextUpcoming ? nextUpcoming.scheduledDate : null }
      });
    }

    return {
      completed,
      nextFollowUp: nextFollowUpRecord
    };
  }

  static async rescheduleFollowUp(
    id: string,
    companyId: string,
    userId: string,
    userName: string,
    data: {
      newScheduledDate: string | Date;
      newScheduledTime: string;
      rescheduleReason?: string;
    }
  ) {
    if (!data.newScheduledDate) throw new Error('New Follow-up Date is required');
    if (!data.newScheduledTime) throw new Error('New Follow-up Time is required');

    const followUp = await prisma.leadFollowUp.findUnique({
      where: { id },
      include: { lead: true }
    });
    if (!followUp || followUp.companyId !== companyId) throw new Error('Follow-up record not found');

    const oldDateStr = `${new Date(followUp.scheduledDate).toLocaleDateString('en-IN')} ${followUp.scheduledTime}`;
    const newDateObj = new Date(data.newScheduledDate);
    const newDateStr = `${newDateObj.toLocaleDateString('en-IN')} ${data.newScheduledTime}`;

    const updatedNotes = followUp.notes
      ? `${followUp.notes}\n[Rescheduled from ${oldDateStr}. Reason: ${data.rescheduleReason || 'Client request'}]`
      : `[Rescheduled from ${oldDateStr}. Reason: ${data.rescheduleReason || 'Client request'}]`;

    const updated = await prisma.leadFollowUp.update({
      where: { id },
      data: {
        scheduledDate: newDateObj,
        scheduledTime: data.newScheduledTime,
        status: 'RESCHEDULED',
        notes: updatedNotes
      }
    });

    // Update lead's next follow-up date
    await prisma.lead.update({
      where: { id: followUp.leadId },
      data: { nextFollowUpAt: newDateObj }
    });

    // Activity
    await prisma.leadActivity.create({
      data: {
        leadId: followUp.leadId,
        activityType: 'UPDATED',
        oldValue: oldDateStr,
        newValue: newDateStr,
        description: `Follow-up rescheduled from ${oldDateStr} to ${newDateStr}. Reason: ${data.rescheduleReason || 'N/A'}`,
        performedById: userId,
        performedByName: userName
      }
    });

    return updated;
  }

  static async cancelFollowUp(
    id: string,
    companyId: string,
    userId: string,
    userName: string,
    cancelReason?: string
  ) {
    const followUp = await prisma.leadFollowUp.findUnique({
      where: { id },
      include: { lead: true }
    });
    if (!followUp || followUp.companyId !== companyId) throw new Error('Follow-up record not found');

    const updated = await prisma.leadFollowUp.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        notes: followUp.notes
          ? `${followUp.notes}\n[Cancelled: ${cancelReason || 'Cancelled by user'}]`
          : `[Cancelled: ${cancelReason || 'Cancelled by user'}]`
      }
    });

    // Recalculate lead's next follow-up date
    const nextUpcoming = await prisma.leadFollowUp.findFirst({
      where: {
        leadId: followUp.leadId,
        id: { not: id },
        status: { in: ['SCHEDULED', 'PENDING', 'RESCHEDULED'] },
        scheduledDate: { gte: new Date() }
      },
      orderBy: { scheduledDate: 'asc' }
    });

    await prisma.lead.update({
      where: { id: followUp.leadId },
      data: { nextFollowUpAt: nextUpcoming ? nextUpcoming.scheduledDate : null }
    });

    await prisma.leadActivity.create({
      data: {
        leadId: followUp.leadId,
        activityType: 'UPDATED',
        oldValue: followUp.status,
        newValue: 'CANCELLED',
        description: `Follow-up cancelled. Reason: ${cancelReason || 'No reason provided'}`,
        performedById: userId,
        performedByName: userName
      }
    });

    return updated;
  }

  // ==========================================
  // 5. EXPORT TO EXCEL
  // ==========================================

  static async exportLeadsToExcel(companyId: string, query: any) {
    const where: any = { companyId };
    if (query.status && query.status !== 'ALL') where.status = query.status;
    if (query.source && query.source !== 'ALL') where.source = query.source;
    if (query.assignedToId && query.assignedToId !== 'ALL') where.assignedToId = query.assignedToId;

    const leads = await prisma.lead.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        assignedTo: { select: { firstName: true, lastName: true } },
        customer: { select: { customerCode: true } }
      }
    });

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Leads Register');

    worksheet.columns = [
      { header: 'Lead ID', key: 'leadNumber', width: 16 },
      { header: 'Company Name', key: 'companyName', width: 25 },
      { header: 'Contact Person', key: 'contactPerson', width: 20 },
      { header: 'Mobile Number', key: 'mobile', width: 15 },
      { header: 'Email', key: 'email', width: 25 },
      { header: 'City', key: 'city', width: 15 },
      { header: 'State', key: 'state', width: 15 },
      { header: 'Lead Source', key: 'source', width: 15 },
      { header: 'Interested In', key: 'interestedIn', width: 20 },
      { header: 'Status', key: 'status', width: 15 },
      { header: 'Priority', key: 'priority', width: 12 },
      { header: 'Expected Order Value', key: 'expectedOrderValue', width: 20 },
      { header: 'Assigned To', key: 'assignedTo', width: 20 },
      { header: 'Next Follow-up Date', key: 'nextFollowUpAt', width: 20 },
      { header: 'Created Date', key: 'createdAt', width: 18 }
    ];

    // Style Header Row
    const headerRow = worksheet.getRow(1);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E40AF' } // Blue 800
    };

    leads.forEach((l) => {
      worksheet.addRow({
        leadNumber: l.leadNumber,
        companyName: l.companyName || l.leadName,
        contactPerson: l.contactPerson,
        mobile: l.mobile,
        email: l.email || '-',
        city: l.city || '-',
        state: l.state || '-',
        source: l.source,
        interestedIn: l.interestedIn || '-',
        status: l.status,
        priority: l.priority,
        expectedOrderValue: Number(l.expectedOrderValue || 0),
        assignedTo: l.assignedTo ? `${l.assignedTo.firstName} ${l.assignedTo.lastName}` : 'Unassigned',
        nextFollowUpAt: l.nextFollowUpAt ? new Date(l.nextFollowUpAt).toLocaleDateString('en-IN') : '-',
        createdAt: new Date(l.createdAt).toLocaleDateString('en-IN')
      });
    });

    const buffer = await workbook.xlsx.writeBuffer();
    return Buffer.from(buffer);
  }

  // ==========================================
  // 6. LEGACY CUSTOMER & QUOTATION OPERATIONS
  // ==========================================

  static async getCustomers(companyId: string, query: { search?: string; category?: string }) {
    const where: any = { companyId, isActive: true };
    if (query.category) where.category = query.category;
    if (query.search) {
      where.OR = [
        { name: { contains: query.search } },
        { customerCode: { contains: query.search } },
        { phone: { contains: query.search } },
        { gstin: { contains: query.search } }
      ];
    }

    return prisma.customer.findMany({
      where,
      orderBy: { name: 'asc' }
    });
  }

  static async createCustomer(companyId: string, data: any) {
    const customerCode = data.customerCode || (await generateDocumentNumber(companyId, 'CUSTOMER', 'CUST'));

    return prisma.customer.create({
      data: {
        companyId,
        customerCode,
        name: data.name,
        contactPerson: data.contactPerson,
        gstin: data.gstin,
        pan: data.pan,
        email: data.email,
        phone: data.phone,
        billingAddress: data.billingAddress,
        shippingAddress: data.shippingAddress || data.billingAddress,
        city: data.city,
        state: data.state || 'Maharashtra',
        pincode: data.pincode,
        paymentTerms: data.paymentTerms || 'NET_30',
        creditLimit: data.creditLimit ? Number(data.creditLimit) : 0,
        category: data.category || 'WHOLESALE'
      }
    });
  }

  static async getCustomerById(id: string) {
    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        quotations: { orderBy: { createdAt: 'desc' }, take: 5 },
        salesOrders: { orderBy: { createdAt: 'desc' }, take: 5 },
        salesInvoices: { orderBy: { createdAt: 'desc' }, take: 5 },
        payments: { orderBy: { createdAt: 'desc' }, take: 5 },
        leads: { orderBy: { createdAt: 'desc' }, take: 5 }
      }
    });
    if (!customer) throw new Error('Customer not found');
    return customer;
  }

  static async updateCustomer(id: string, companyId: string, data: any) {
    return prisma.customer.update({
      where: { id },
      data: {
        name: data.name,
        contactPerson: data.contactPerson,
        gstin: data.gstin,
        pan: data.pan,
        email: data.email,
        phone: data.phone,
        billingAddress: data.billingAddress,
        shippingAddress: data.shippingAddress,
        city: data.city,
        state: data.state,
        pincode: data.pincode,
        paymentTerms: data.paymentTerms,
        creditLimit: data.creditLimit ? Number(data.creditLimit) : undefined,
        category: data.category
      }
    });
  }

  static async getQuotations(companyId: string) {
    return prisma.quotation.findMany({
      where: { companyId },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        lead: { select: { id: true, leadName: true, leadNumber: true } },
        items: { include: { item: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
  }

  static async createQuotation(companyId: string, userId: string, data: any) {
    const quotationNumber = await generateDocumentNumber(companyId, 'QUOTATION', 'QTN');

    let subTotal = 0;
    let totalTax = 0;
    const itemsData = (data.items || []).map((i: any) => {
      const qty = Number(i.quantity);
      const rate = Number(i.unitRate);
      const taxRate = Number(i.taxRate || 18);
      const lineTotal = qty * rate;
      const lineTax = (lineTotal * taxRate) / 100;
      subTotal += lineTotal;
      totalTax += lineTax;
      return {
        itemId: i.itemId,
        quantity: qty,
        unit: i.unit || 'PCS',
        unitRate: rate,
        taxRate,
        taxAmount: lineTax,
        totalAmount: lineTotal + lineTax
      };
    });

    const discount = Number(data.discountAmount || 0);
    const grandTotal = subTotal + totalTax - discount;

    return prisma.quotation.create({
      data: {
        companyId,
        quotationNumber,
        customerId: data.customerId || null,
        leadId: data.leadId || null,
        validUntil: data.validUntil ? new Date(data.validUntil) : new Date(Date.now() + 30 * 86400000),
        subTotal,
        discountAmount: discount,
        taxAmount: totalTax,
        totalAmount: grandTotal,
        termsAndConditions: data.termsAndConditions,
        notes: data.notes,
        createdBy: userId,
        items: { create: itemsData }
      },
      include: { items: true, customer: true, lead: true }
    });
  }

  static async updateQuotationStatus(id: string, status: string) {
    return prisma.quotation.update({
      where: { id },
      data: { status }
    });
  }
}
