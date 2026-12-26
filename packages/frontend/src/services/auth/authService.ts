import api from '../api';
import type { AuthUser } from '../users/userService';
import { persistUser } from '../users/userService';
import { clearSession } from './session';

export type { AuthUser };

export interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface LoginData {
  email: string;
  password: string;
}

export const register = async (data: RegisterData) => {
  const response = await api.post('/api/auth/register', data);
  if (response.data.token) {
    localStorage.setItem('token', response.data.token);
    persistUser(response.data.user as AuthUser);
  }
  return response.data;
};

export const login = async (data: LoginData) => {
  const response = await api.post('/api/auth/login', data);
  if (response.data.token) {
    localStorage.setItem('token', response.data.token);
    persistUser(response.data.user as AuthUser);
  }
  return response.data;
};

export const logout = () => {
  clearSession();
  window.location.href = '/login';
};

export const getCurrentUser = (): AuthUser | null => {
  const user = localStorage.getItem('user');
  if (!user) return null;
  try {
    const parsed = JSON.parse(user) as Partial<AuthUser>;
    if (!parsed?.id || !parsed.email) return null;
    return {
      id: parsed.id,
      email: parsed.email,
      firstName: parsed.firstName ?? '',
      lastName: parsed.lastName ?? '',
      memoryEnabled: parsed.memoryEnabled ?? true,
      customInstructions: parsed.customInstructions ?? null,
      createdAt: parsed.createdAt ?? '',
    };
  } catch {
    return null;
  }
};
