import { apiRequest } from './client';
import type {
  AuthResponse,
  LoginCredentials,
  ProfileResponse,
  RegisterPayload,
} from '../types/auth';

export async function registerApi(payload: RegisterPayload): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
    skipAuth: true,
  });
}

export async function loginApi(credentials: LoginCredentials): Promise<AuthResponse> {
  return apiRequest<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
    skipAuth: true,
  });
}

export async function getProfileApi(): Promise<ProfileResponse> {
  return apiRequest<ProfileResponse>('/auth/me', {
    method: 'GET',
  });
}
