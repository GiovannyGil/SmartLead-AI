import type {
  AuthSessionResponse,
  AuthSetupStatus,
  AuthUser,
  UserRole,
} from '@smartlead/shared-types';
import { apiFetch } from './api';

export function fetchSetupStatus(signal?: AbortSignal): Promise<AuthSetupStatus> {
  return apiFetch<AuthSetupStatus>('/auth/setup-status', { signal });
}

export function fetchMe(signal?: AbortSignal): Promise<AuthUser> {
  return apiFetch<AuthUser>('/auth/me', { signal });
}

export function setupAdmin(input: {
  email: string;
  name?: string;
  password: string;
}): Promise<AuthSessionResponse> {
  return apiFetch<AuthSessionResponse>('/auth/setup', {
    method: 'POST',
    body: input,
  });
}

export function login(input: {
  email: string;
  password: string;
}): Promise<AuthSessionResponse> {
  return apiFetch<AuthSessionResponse>('/auth/login', {
    method: 'POST',
    body: input,
  });
}

export function logout(): Promise<{ ok: boolean }> {
  return apiFetch<{ ok: boolean }>('/auth/logout', { method: 'POST' });
}

export interface UserInput {
  email: string;
  name?: string;
  password: string;
  role: UserRole;
}

export function fetchUsers(signal?: AbortSignal): Promise<AuthUser[]> {
  return apiFetch<AuthUser[]>('/users', { signal });
}

export function createUser(input: UserInput): Promise<AuthUser> {
  return apiFetch<AuthUser>('/users', { method: 'POST', body: input });
}

export function updateUser(
  id: string,
  input: {
    name?: string;
    role?: UserRole;
    isActive?: boolean;
    password?: string;
  },
): Promise<AuthUser> {
  return apiFetch<AuthUser>(`/users/${id}`, { method: 'PATCH', body: input });
}
