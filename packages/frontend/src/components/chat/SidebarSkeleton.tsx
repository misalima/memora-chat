export function SidebarSkeleton() {
  return (
    <div>
      <p className="sr-only" role="status">
        Carregando conversas
      </p>
      <div aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="border-b border-teal-50 px-4 py-4 dark:border-white/5"
          >
            <div className="h-4 w-3/4 animate-pulse rounded bg-teal-100/70 motion-reduce:animate-none dark:bg-white/[0.06]" />
            <div className="mt-2 h-3 w-full animate-pulse rounded bg-teal-100/70 motion-reduce:animate-none dark:bg-white/[0.06]" />
          </div>
        ))}
      </div>
    </div>
  );
}
