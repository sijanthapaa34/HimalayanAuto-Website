// Append-only audit trail for every important staff action.
import { db } from '@/lib/db';

export interface AuditInput {
  staffName: string;
  staffRole: string;
  action: string;
  entityType: string;
  entityId: string;
  entityLabel: string;
  details?: string;
}

export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await db.auditLog.create({
      data: {
        staffName: input.staffName,
        staffRole: input.staffRole,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        entityLabel: input.entityLabel,
        details: input.details ?? '',
      },
    });
  } catch {
    // auditing must never break the primary operation
  }
}
