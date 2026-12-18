import crypto from 'node:crypto';
import { AuditLog, DatabaseSchema, PublicUser } from '../types/domain';
import { DataRepository } from '../repository/repository';
import { TidakBerhakError } from '../core/exceptions';

export function appendAuditLog(
  db: DatabaseSchema,
  params: {
    userId: string;
    userName: string;
    action: string;
    entity: string;
    entityId: string;
    oldValue: string;
    newValue: string;
  },
): AuditLog {
  const entry: AuditLog = {
    id: crypto.randomUUID(),
    user_id: params.userId,
    user_name: params.userName,
    action: params.action,
    entity: params.entity,
    entity_id: params.entityId,
    old_value: params.oldValue,
    new_value: params.newValue,
    created_at: new Date().toISOString(),
  };
  db.auditLogs.unshift(entry);
  return entry;
}

export class AuditService {
  constructor(private readonly repo: DataRepository) {}

  public list(actor: PublicUser, entityFilter?: string): AuditLog[] {
    if (actor.role !== 'ADMIN' && actor.role !== 'OWNER') {
      throw new TidakBerhakError('Hanya Admin atau Owner yang dapat melihat Audit Log.');
    }
    const logs = this.repo.read().auditLogs;
    if (entityFilter && entityFilter !== 'ALL') {
      return logs.filter((l) => l.entity === entityFilter);
    }
    return logs;
  }
}
