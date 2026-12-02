import { apiRequest } from './client';
import type { AuditEvent } from '../types';

export async function listAuditEvents(): Promise<AuditEvent[]> {
  return apiRequest<AuditEvent[]>('/audit-events');
}
