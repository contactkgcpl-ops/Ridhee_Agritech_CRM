import { prisma } from '../config/db';

export interface AuditParams {
  companyId: string;
  userId?: string | null;
  module: string;
  action: string;
  entityId?: string | null;
  entityType?: string | null;
  details?: Record<string, any>;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function logActivity(params: AuditParams) {
  try {
    await prisma.activityLog.create({
      data: {
        companyId: params.companyId,
        userId: params.userId,
        module: params.module,
        action: params.action,
        entityId: params.entityId,
        entityType: params.entityType,
        details: params.details ? JSON.stringify(params.details) : null,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent
      }
    });
  } catch (err) {
    console.error('Failed to write activity log:', err);
  }
}

