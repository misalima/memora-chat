import { useEffect, useRef } from 'react';
import type { AuthUser } from '../../services/users/userService';
import type { UserMemoryCategory } from '../../pages/chat/types';
import type { SavedMemory } from '../../services/memory/userMemoryService';
import type { ThemePreference } from '../../hooks/useTheme';
import type { DictationLang } from '../../hooks/useDictationLang';
import { AccountSettings } from './AccountSettings';
import { GeneralSettings } from './GeneralSettings';
import { PersonalizationSettings } from './PersonalizationSettings';
import { SETTINGS_TABS, type SettingsTab } from './settingsTypes';

interface SettingsModalProps {
  open: boolean;
  tab: SettingsTab;
  onTabChange: (tab: SettingsTab) => void;
  onClose: () => void;
  user: AuthUser;
  onUserChange: (user: AuthUser) => void;
  themePreference: ThemePreference;
  onThemeChange: (value: ThemePreference) => void;
  dictationLang: DictationLang;
  onDictationLangChange: (value: DictationLang) => void;
  memories: SavedMemory[];
  memoriesLoading: boolean;
  memoriesError: string;
  actionError: string;
  liveMessage: string;
  onClearLiveMessage: () => void;
  onRetryMemories: () => void;
  onEditMemory: (
    id: string,
    data: { content?: string; category?: UserMemoryCategory },
  ) => Promise<unknown>;
  onDeleteMemory: (id: string) => Promise<void>;
  onClearMemories: () => Promise<void>;
  onAllConversationsDeleted: () => void;
}

export function SettingsModal({
  open,
  tab,
  onTabChange,
  onClose,
  user,
  onUserChange,
  themePreference,
  onThemeChange,
  dictationLang,
  onDictationLangChange,
  memories,
  memoriesLoading,
  memoriesError,
  actionError,
  liveMessage,
  onClearLiveMessage,
  onRetryMemories,
  onEditMemory,
  onDeleteMemory,
  onClearMemories,
  onAllConversationsDeleted,
}: SettingsModalProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (document.querySelector('[role="listbox"]')) return;
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const focusable = panelRef.current.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="dialog-backdrop fixed inset-0 z-[70] flex items-end justify-center bg-teal-950/30 p-0 sm:items-center sm:p-4 dark:bg-black/70">
      <button
        type="button"
        aria-label="Fechar configurações"
        className="absolute inset-0"
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        className="dialog-panel relative flex h-[min(90dvh,44rem)] w-full max-w-3xl flex-col overflow-hidden rounded-t-2xl border border-teal-100 bg-white sm:rounded-2xl dark:border-white/10 dark:bg-[#020808]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-teal-100 px-5 py-4 dark:border-white/10">
          <h2
            id="settings-title"
            className="font-display text-lg font-semibold tracking-tight text-teal-950 dark:text-teal-50"
          >
            Configurações
          </h2>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Fechar configurações"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-teal-800 hover:bg-teal-50 dark:text-teal-200 dark:hover:bg-white/[0.06]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <nav
            aria-label="Seções das configurações"
            className="flex shrink-0 gap-1 overflow-x-auto border-b border-teal-100 px-3 py-2 md:w-48 md:flex-col md:overflow-visible md:border-r md:border-b-0 md:px-3 md:py-4 dark:border-white/10"
          >
            {SETTINGS_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-current={tab === item.id ? 'page' : undefined}
                onClick={() => onTabChange(item.id)}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm transition ${
                  tab === item.id
                    ? 'bg-teal-50 font-medium text-teal-950 dark:bg-white/[0.08] dark:text-teal-50'
                    : 'text-teal-800 hover:bg-teal-50/70 dark:text-teal-200 dark:hover:bg-white/[0.04]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
            {tab === 'geral' && (
              <GeneralSettings
                themePreference={themePreference}
                onThemeChange={onThemeChange}
                dictationLang={dictationLang}
                onDictationLangChange={onDictationLangChange}
              />
            )}
            {tab === 'personalizacao' && (
              <PersonalizationSettings
                key={`personalizacao-${user.id}-${user.customInstructions ?? ''}`}
                user={user}
                onUserChange={onUserChange}
                memories={memories}
                memoriesLoading={memoriesLoading}
                memoriesError={memoriesError}
                actionError={actionError}
                liveMessage={liveMessage}
                onClearLiveMessage={onClearLiveMessage}
                onRetryMemories={onRetryMemories}
                onEditMemory={onEditMemory}
                onDeleteMemory={onDeleteMemory}
                onClearMemories={onClearMemories}
              />
            )}
            {tab === 'conta' && (
              <AccountSettings
                key={`conta-${user.id}-${user.firstName}-${user.lastName}`}
                user={user}
                onUserChange={onUserChange}
                onAllConversationsDeleted={onAllConversationsDeleted}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
