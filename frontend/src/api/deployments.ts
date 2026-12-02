import { apiRequest } from './client';
import type { Deployment, DeploymentEvent, DeploymentStatus } from '../types';

export interface DeploymentFilters {
  application_id?: string;
  environment_id?: string;
  status?: DeploymentStatus;
}

export async function listDeployments(filters: DeploymentFilters = {}): Promise<Deployment[]> {
  const params = new URLSearchParams();
  if (filters.application_id) params.set('application_id', filters.application_id);
  if (filters.environment_id) params.set('environment_id', filters.environment_id);
  if (filters.status) params.set('status', filters.status);
  const suffix = params.toString() ? `?${params.toString()}` : '';
  return apiRequest<Deployment[]>(`/deployments${suffix}`);
}

export async function getDeployment(id: string): Promise<Deployment> {
  return apiRequest<Deployment>(`/deployments/${id}`);
}

export async function createDeployment(input: {
  application_id: string;
  environment_id: string;
  commit_sha: string;
}): Promise<Deployment> {
  return apiRequest<Deployment>('/deployments', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function listDeploymentEvents(id: string): Promise<DeploymentEvent[]> {
  return apiRequest<DeploymentEvent[]>(`/deployments/${id}/events`);
}

export async function cancelDeployment(id: string): Promise<Deployment> {
  return apiRequest<Deployment>(`/deployments/${id}/cancel`, { method: 'POST' });
}
