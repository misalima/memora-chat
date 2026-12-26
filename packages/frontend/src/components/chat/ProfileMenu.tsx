import { useEffect, useId, useRef, useState } from 'react';
import { logout } from '../../services/auth/authService';
import type { SettingsTab } from '../settings/settingsTypes';

interface ProfileMenuProps {
  firstName?: string;
  lastName?: string;
  email?: string;
  onOpenSettings: (tab: SettingsTab) => void;
}

function initials(firstName?: string, lastName?: string, email?: string) {
  const a = firstName?.trim()?.[0];
  const b = lastName?.trim()?.[0];
  if (a && b) return `${a}${b}`.toUpperCase();
  if (a) return a.toUpperCase();
  if (email?.trim()) return email.trim()[0].toUpperCase();
  return '?';
}

export function ProfileMenu({
  firstName,
  lastName,
  email,
  onOpenSettings,
}: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const displayName =
    [firstName, lastName].filter(Boolean).join(' ').trim() ||
    email ||
    'Conta';

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const choose = (tab: SettingsTab) => {
    setOpen(false);
    onOpenSettings(tab);
  };

  return (
    <div ref={rootRef} className="relative">
      {open && (
        <div
          id={menuId}
          role="menu"
          aria-label="Menu da conta"
          className="absolute bottom-full left-0 right-0 z-20 mb-2 overflow-hidden rounded-xl border border-teal-100 bg-white py-1 shadow-lg dark:border-white/10 dark:bg-[#0a1414]"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => choose('geral')}
            className="flex w-full px-3 py-2 text-left text-sm text-teal-950 hover:bg-teal-50 dark:text-teal-50 dark:hover:bg-white/[0.06]"
          >
            Configurações
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => choose('personalizacao')}
            className="flex w-full px-3 py-2 text-left text-sm text-teal-950 hover:bg-teal-50 dark:text-teal-50 dark:hover:bg-white/[0.06]"
          >
            Personalização
          </button>
          <div
            role="separator"
            className="my-1 border-t border-teal-100 dark:border-white/10"
          />
          <button
            type="button"
            role="menuitem"
            onClick={logout}
            className="flex w-full px-3 py-2 text-left text-sm text-teal-950 hover:bg-teal-50 dark:text-teal-50 dark:hover:bg-white/[0.06]"
          >
            Sair
          </button>
        </div>
      )}

      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition hover:bg-teal-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600/40 dark:hover:bg-white/[0.06]"
      >
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-sm font-semibold text-white dark:bg-teal-600"
        >
          {initials(firstName, lastName, email)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-teal-950 dark:text-teal-50">
            {displayName}
          </span>
          {email && (
            <span className="block truncate text-xs text-teal-800/70 dark:text-teal-300/70">
              {email}
            </span>
          )}
        </span>
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="h-4 w-4 shrink-0 text-teal-800/60 dark:text-teal-300/60"
          aria-hidden="true"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>
    </div>
  );
}
