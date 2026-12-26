export function MessageListSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <p className="sr-only" role="status">
        Carregando mensagens
      </p>
      <div aria-hidden="true" className="flex flex-col gap-6">
        <div className="flex gap-3">
          <div className="h-7 w-7 shrink-0 animate-pulse rounded-lg bg-teal-100/70 motion-reduce:animate-none dark:bg-white/[0.06]" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="h-4 w-5/6 animate-pulse rounded bg-teal-100/70 motion-reduce:animate-none dark:bg-white/[0.06]" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-teal-100/70 motion-reduce:animate-none dark:bg-white/[0.06]" />
          </div>
        </div>
        <div className="flex justify-end">
          <div className="h-16 w-2/3 max-w-[32rem] animate-pulse rounded-2xl bg-teal-100/70 motion-reduce:animate-none dark:bg-white/[0.06]" />
        </div>
        <div className="flex gap-3">
          <div className="h-7 w-7 shrink-0 animate-pulse rounded-lg bg-teal-100/70 motion-reduce:animate-none dark:bg-white/[0.06]" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="h-4 w-4/5 animate-pulse rounded bg-teal-100/70 motion-reduce:animate-none dark:bg-white/[0.06]" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-teal-100/70 motion-reduce:animate-none dark:bg-white/[0.06]" />
            <div className="h-4 w-3/5 animate-pulse rounded bg-teal-100/70 motion-reduce:animate-none dark:bg-white/[0.06]" />
          </div>
        </div>
        <div className="flex justify-end">
          <div className="h-12 w-1/2 max-w-[32rem] animate-pulse rounded-2xl bg-teal-100/70 motion-reduce:animate-none dark:bg-white/[0.06]" />
        </div>
      </div>
    </div>
  );
}
