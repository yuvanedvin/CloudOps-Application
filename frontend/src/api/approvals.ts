import { apiRequest } from './client';
import type { Approval, ApprovalStatus } from '../types';

export async function listApprovals(status: ApprovalStatus = 'PENDING'): Promise<Approval[]> {
  return apiRequest<Approval[]>(`/approvals?status=${status}`);
}

export async function decideApproval(
  id: string,
  decision: 'approve' | 'reject',
  comments?: string,
): Promise<Approval> {
  return apiRequest<Approval>(`/approvals/${id}/${decision}`, {
    method: 'POST',
    body: JSON.stringify({ comments: comments || null }),
  });
}
