interface EmptyChatStateProps {
  firstName?: string;
  onPickSuggestion: (text: string) => void;
}

const SUGGESTIONS = [
  'Me ajude a organizar minha semana',
  'Quero planejar meus estudos desta semana',
  'Me ajude a revisar um trecho de código',
  'Vou te contar algo para você lembrar depois',
];

export function EmptyChatState({
  firstName,
  onPickSuggestion,
}: EmptyChatStateProps) {
  const title = firstName
    ? `Olá, ${firstName}! Sobre o que vamos conversar?`
    : 'Sobre o que vamos conversar?';

  return (
    <div className="mt-10 text-center">
      <img
        src="/favicon.svg"
        alt=""
        width={48}
        height={48}
        className="mx-auto mb-4 h-12 w-12"
      />
      <h2 className="font-display text-2xl font-semibold tracking-tight text-teal-900 dark:text-teal-100">
        {title}
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-sm text-teal-800/80 dark:text-teal-300/70">
        Pode contar comigo: eu lembro do que você me conta, mesmo em outras
        conversas.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {SUGGESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => onPickSuggestion(suggestion)}
            className="rounded-full border border-teal-100 bg-white px-3 py-1.5 text-sm text-teal-800 transition hover:bg-teal-50 dark:border-white/10 dark:bg-[#0a1414] dark:text-teal-200 dark:hover:bg-white/[0.06]"
          >
            {suggestion}
          </button>
        ))}
      </div>
    </div>
  );
}
