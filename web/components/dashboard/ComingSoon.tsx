export function ComingSoon({ title, blurb, fr }: { title: string; blurb: string; fr: string }) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">{title}</h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{blurb}</p>
      </div>

      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-ink-800">
        <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          Coming soon
        </span>
        <p className="mx-auto mt-4 max-w-md text-sm text-slate-500 dark:text-slate-400">
          {fr} isn&apos;t built yet — it lands as its own isolated microservice with its own database, same
          as Accounts, so a problem here can never take payments or accounts down with it.
        </p>
      </div>
    </div>
  );
}
