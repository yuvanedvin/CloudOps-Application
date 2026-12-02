import { apiRequest } from './client';
import type { Role, User } from '../types';

export async function listUsers(): Promise<User[]> {
  return apiRequest<User[]>('/users');
}

export async function createUser(input: {
  name: string;
  email: string;
  password: string;
  role: Role;
}): Promise<User> {
  return apiRequest<User>('/users', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
