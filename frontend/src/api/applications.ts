import { apiRequest } from './client';
import type { Application } from '../types';

export async function listApplications(): Promise<Application[]> {
  return apiRequest<Application[]>('/applications');
}

export async function getApplication(id: string): Promise<Application> {
  return apiRequest<Application>(`/applications/${id}`);
}

export async function createApplication(input: {
  name: string;
  description?: string;
  repo_url?: string;
}): Promise<Application> {
  return apiRequest<Application>('/applications', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
