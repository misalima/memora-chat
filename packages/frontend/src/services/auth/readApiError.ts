import axios from 'axios';

export function readApiError(err: unknown, fallback: string): string {
  if (!axios.isAxiosError(err)) return fallback;
  const message = (
    err.response?.data as { message?: string | string[] } | undefined
  )?.message;
  if (Array.isArray(message)) return message[0] ?? fallback;
  return message || fallback;
}
