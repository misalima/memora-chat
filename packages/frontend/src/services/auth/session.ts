export function clearSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
}

export function handleUnauthorized() {
  clearSession();
  if (window.location.pathname !== '/login') {
    window.location.href = '/login?expired=1';
  }
}
