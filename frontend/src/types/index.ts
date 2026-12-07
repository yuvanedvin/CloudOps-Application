export type Role = 'ADMIN' | 'DEVELOPER' | 'APPROVER';
export type EnvironmentType = 'DEVELOPMENT' | 'STAGING' | 'PRODUCTION';
export type DeploymentStatus = 'PENDING' | 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'CANCELLED';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

export interface RegistrationRequest {
  name: string;
  email: string;
  password: string;
}

export interface Application {
  id: string;
  name: string;
  description: string | null;
  repo_url: string | null;
  owner_id: string;
  created_at: string;
  updated_at: string;
}

export interface Environment {
  id: string;
  application_id: string;
  name: string;
  type: EnvironmentType;
  config: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export interface Deployment {
  id: string;
  application_id: string;
  environment_id: string;
  requested_by_id: string;
  commit_sha: string;
  status: DeploymentStatus;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export interface DeploymentEvent {
  id: string;
  deployment_id: string;
  type: string;
  message: string | null;
  occurred_at: string;
}

export interface Approval {
  id: string;
  deployment_id: string;
  requested_by_id: string;
  approver_id: string | null;
  status: ApprovalStatus;
  comments: string | null;
  requested_at: string;
  approved_at: string | null;
  deployment: Deployment | null;
}

export interface AuditEvent {
  id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  occurred_at: string;
  details: Record<string, unknown> | null;
}
