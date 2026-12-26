import { useEffect, useState } from 'react';
import type { UserMemoryCategory } from '../../pages/chat/types';
import type { AuthUser } from '../../services/users/userService';
import { updateProfile } from '../../services/users/userService';
import { readApiError } from '../../services/auth/readApiError';
import type { SavedMemory } from '../../services/memory/userMemoryService';
import { SavedMemoriesPanel } from '../memory/SavedMemoriesPanel';

const MAX_INSTRUCTIONS = 1000;

interface PersonalizationSettingsProps {
  user: AuthUser;
  onUserChange: (user: AuthUser) => void;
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
}

export function PersonalizationSettings({
  user,
  onUserChange,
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
}: PersonalizationSettingsProps) {
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState('');
  const [instructions, setInstructions] = useState(
    () => user.customInstructions ?? '',
  );
  const [savingInstructions, setSavingInstructions] = useState(false);
  const [instructionsFeedback, setInstructionsFeedback] = useState('');
  const [instructionsError, setInstructionsError] = useState('');
  const memoryEnabled = user.memoryEnabled;

  useEffect(() => {
    if (!instructionsFeedback) return;
    const timer = window.setTimeout(() => setInstructionsFeedback(''), 2500);
    return () => window.clearTimeout(timer);
  }, [instructionsFeedback]);

  const onToggleMemory = async (next: boolean) => {
    setToggleError('');
    setToggling(true);
    try {
      const updated = await updateProfile({ memoryEnabled: next });
      onUserChange(updated);
    } catch (error) {
      setToggleError(
        readApiError(error, 'Não foi possível atualizar a memória.'),
      );
    } finally {
      setToggling(false);
    }
  };

  const saveInstructions = async () => {
    setInstructionsError('');
    setSavingInstructions(true);
    try {
      const trimmed = instructions.trim();
      const updated = await updateProfile({
        customInstructions: trimmed.length === 0 ? null : trimmed,
      });
      onUserChange(updated);
      setInstructions(updated.customInstructions ?? '');
      setInstructionsFeedback('Salvo');
    } catch (error) {
      setInstructionsError(
        readApiError(error, 'Não foi possível salvar as instruções.'),
      );
    } finally {
      setSavingInstructions(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <section>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-teal-950 dark:text-teal-50">
              Lembrar entre conversas
            </h3>
            <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
              Permite que o Memora salve e use fatos importantes sobre você em
              novas conversas.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={memoryEnabled}
            aria-busy={toggling}
            disabled={toggling}
            onClick={() => void onToggleMemory(!memoryEnabled)}
            className={`relative mt-1 h-7 w-12 shrink-0 rounded-full transition ${
              memoryEnabled
                ? 'bg-teal-700 dark:bg-teal-600'
                : 'bg-teal-100 dark:bg-white/15'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition ${
                memoryEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
        {toggleError && (
          <p className="mt-2 text-sm text-rose-700 dark:text-rose-400">
            {toggleError}
          </p>
        )}
      </section>

      <section>
        <h3 className="font-display text-base font-semibold text-teal-950 dark:text-teal-50">
          Instruções personalizadas
        </h3>
        <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
          Diga como você prefere as respostas. Isso vale para todas as
          conversas.
        </p>
        <label className="sr-only" htmlFor="custom-instructions">
          Instruções personalizadas
        </label>
        <textarea
          id="custom-instructions"
          value={instructions}
          maxLength={MAX_INSTRUCTIONS}
          onChange={(event) => setInstructions(event.target.value)}
          rows={5}
          placeholder="Ex.: Prefiro respostas diretas, em português, com exemplos práticos."
          className="mt-3 w-full resize-y rounded-xl border border-teal-100 bg-white px-3 py-2 text-sm text-teal-950 placeholder:text-gray-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/30 dark:border-white/10 dark:bg-[#0a1414] dark:text-teal-50 dark:placeholder:text-teal-400/60"
        />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-teal-800/70 dark:text-teal-400/70">
            {instructions.length}/{MAX_INSTRUCTIONS}
          </span>
          <div className="flex items-center gap-2">
            {instructionsFeedback && (
              <span className="text-sm text-teal-700 dark:text-teal-300">
                {instructionsFeedback}
              </span>
            )}
            <button
              type="button"
              disabled={savingInstructions}
              onClick={() => void saveInstructions()}
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-sm text-white transition hover:bg-teal-800 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
            >
              {savingInstructions ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </div>
        {instructionsError && (
          <p className="mt-2 text-sm text-rose-700 dark:text-rose-400">
            {instructionsError}
          </p>
        )}
      </section>

      <section>
        <h3 className="font-display text-base font-semibold text-teal-950 dark:text-teal-50">
          Memórias salvas
        </h3>
        <p className="mt-1 mb-3 text-sm text-teal-800/80 dark:text-teal-300/70">
          O que o Memora lembra sobre você de uma conversa para outra.
        </p>
        <SavedMemoriesPanel
          memories={memories}
          loading={memoriesLoading}
          error={memoriesError}
          actionError={actionError}
          liveMessage={liveMessage}
          memoryEnabled={memoryEnabled}
          onClearLiveMessage={onClearLiveMessage}
          onRetry={onRetryMemories}
          onEdit={onEditMemory}
          onDelete={onDeleteMemory}
          onClearAll={onClearMemories}
        />
      </section>
    </div>
  );
}
