import api from '../api';
import { readApiError } from '../auth/readApiError';

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  memoryEnabled: boolean;
  customInstructions: string | null;
  createdAt: string;
}

export interface UpdateProfileData {
  firstName?: string;
  lastName?: string;
  memoryEnabled?: boolean;
  customInstructions?: string | null;
}

export function persistUser(user: AuthUser) {
  localStorage.setItem('user', JSON.stringify(user));
  window.dispatchEvent(new CustomEvent('memora:user-updated', { detail: user }));
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const response = await api.get('/api/users/me');
  const user = response.data as AuthUser;
  persistUser(user);
  return user;
}

export async function updateProfile(data: UpdateProfileData): Promise<AuthUser> {
  const response = await api.patch('/api/users/me', data);
  const user = response.data as AuthUser;
  persistUser(user);
  return user;
}

export async function changePassword(data: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  try {
    await api.patch('/api/users/me/password', data);
  } catch (error) {
    throw new Error(
      readApiError(error, 'Não foi possível alterar a senha. Tente de novo.'),
    );
  }
}

export async function deleteAllConversations(): Promise<{ deletedCount: number }> {
  const response = await api.delete('/api/users/me/conversations');
  return response.data as { deletedCount: number };
}
