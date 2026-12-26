import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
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

function MenuIcon({ children }: { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-4 w-4 shrink-0 text-teal-800/70 dark:text-teal-300/70"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function SettingsIcon() {
  return (
    <MenuIcon>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9c.3.6.9 1 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </MenuIcon>
  );
}

function PersonalizationIcon() {
  return (
    <MenuIcon>
      <path d="M4 8h10" />
      <path d="M18 8h2" />
      <circle cx="16" cy="8" r="2" />
      <path d="M4 16h2" />
      <path d="M10 16h10" />
      <circle cx="8" cy="16" r="2" />
    </MenuIcon>
  );
}

function LogoutIcon() {
  return (
    <MenuIcon>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </MenuIcon>
  );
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
            className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-teal-950 hover:bg-teal-50 dark:text-teal-50 dark:hover:bg-white/[0.06]"
          >
            <SettingsIcon />
            Configurações
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => choose('personalizacao')}
            className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-teal-950 hover:bg-teal-50 dark:text-teal-50 dark:hover:bg-white/[0.06]"
          >
            <PersonalizationIcon />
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
            className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-sm text-teal-950 hover:bg-teal-50 dark:text-teal-50 dark:hover:bg-white/[0.06]"
          >
            <LogoutIcon />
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
