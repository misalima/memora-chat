import type { ThemePreference } from '../../hooks/useTheme';
import type { DictationLang } from '../../hooks/useDictationLang';
import { Select } from '../ui/Select';

interface GeneralSettingsProps {
  themePreference: ThemePreference;
  onThemeChange: (value: ThemePreference) => void;
  dictationLang: DictationLang;
  onDictationLangChange: (value: DictationLang) => void;
}

const THEME_OPTIONS: Array<{ id: ThemePreference; label: string }> = [
  { id: 'light', label: 'Claro' },
  { id: 'dark', label: 'Escuro' },
  { id: 'system', label: 'Sistema' },
];

const LANG_OPTIONS: Array<{ id: DictationLang; label: string }> = [
  { id: 'pt-BR', label: 'Português (Brasil)' },
  { id: 'en-US', label: 'Inglês (EUA)' },
  { id: 'es-ES', label: 'Espanhol' },
];

export function GeneralSettings({
  themePreference,
  onThemeChange,
  dictationLang,
  onDictationLangChange,
}: GeneralSettingsProps) {
  return (
    <div className="flex flex-col gap-8">
      <section>
        <h3 className="font-display text-base font-semibold text-teal-950 dark:text-teal-50">
          Aparência
        </h3>
        <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
          Escolha como o Memora aparece na tela.
        </p>
        <div
          role="group"
          aria-label="Aparência"
          className="mt-3 inline-flex rounded-xl border border-teal-100 bg-teal-50/40 p-1 dark:border-white/10 dark:bg-[#0a1414]"
        >
          {THEME_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={themePreference === option.id}
              onClick={() => onThemeChange(option.id)}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                themePreference === option.id
                  ? 'bg-white text-teal-950 shadow-sm dark:bg-white/10 dark:text-teal-50'
                  : 'text-teal-800 hover:text-teal-950 dark:text-teal-300 dark:hover:text-teal-50'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="font-display text-base font-semibold text-teal-950 dark:text-teal-50">
          Idioma do ditado
        </h3>
        <p className="mt-1 text-sm text-teal-800/80 dark:text-teal-300/70">
          Usado quando você fala no microfone do chat.
        </p>
        <label className="sr-only" htmlFor="dictation-lang">
          Idioma do ditado
        </label>
        <Select
          id="dictation-lang"
          value={dictationLang}
          options={LANG_OPTIONS.map((option) => ({
            value: option.id,
            label: option.label,
          }))}
          onChange={onDictationLangChange}
          className="mt-3 w-full max-w-sm"
        />
      </section>
    </div>
  );
}
