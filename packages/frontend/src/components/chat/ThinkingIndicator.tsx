export function ThinkingIndicator() {
  return (
    <span
      className="inline-flex items-center gap-1"
      role="status"
      aria-label="Memora está pensando"
    >
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 [animation-delay:-0.2s] motion-reduce:animate-none dark:bg-teal-300" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 [animation-delay:-0.1s] motion-reduce:animate-none dark:bg-teal-300" />
      <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 motion-reduce:animate-none dark:bg-teal-300" />
    </span>
  );
}
