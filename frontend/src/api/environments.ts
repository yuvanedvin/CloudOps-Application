import { apiRequest } from './client';
import type { Environment, EnvironmentType } from '../types';

export async function listEnvironments(applicationId: string): Promise<Environment[]> {
  return apiRequest<Environment[]>(`/applications/${applicationId}/environments`);
}

export async function createEnvironment(
  applicationId: string,
  input: { name: string; type: EnvironmentType; config?: Record<string, unknown> },
): Promise<Environment> {
  return apiRequest<Environment>(`/applications/${applicationId}/environments`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
