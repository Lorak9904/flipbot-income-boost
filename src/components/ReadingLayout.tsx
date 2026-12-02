import type { ReactNode } from 'react';

interface ReadingLayoutProps {
  header: ReactNode;
  contentsLabel: string;
  contents: { id: string; label: string }[];
  children: ReactNode;
}

export function ReadingLayout({ header, contentsLabel, contents, children }: ReadingLayoutProps) {
  return (
    <article className="grid items-start gap-4 lg:grid-cols-[14rem_minmax(0,44rem)] lg:gap-x-10 lg:gap-y-0">
      <header className="min-w-0 space-y-3 rounded-xl border border-border bg-card p-5 sm:p-8 lg:col-start-2 lg:row-start-1 lg:rounded-b-none lg:border-b-0 lg:pb-0">
        {header}
      </header>
      <nav aria-label={contentsLabel} className="rounded-lg border border-border bg-card p-4 lg:sticky lg:top-24 lg:col-start-1 lg:row-start-1 lg:row-span-2 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
        <h2 className="mb-2 text-sm font-semibold">{contentsLabel}</h2>
        <ul className="space-y-1">
          {contents.map(({ id, label }) => (
            <li key={id}>
              <a href={`#${id}`} className="block rounded px-2 py-2 text-sm text-clay hover:bg-muted hover:underline">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0 rounded-xl border border-border bg-card p-5 sm:p-8 lg:col-start-2 lg:row-start-2 lg:rounded-t-none lg:border-t-0">
        {children}
      </div>
    </article>
  );
}
