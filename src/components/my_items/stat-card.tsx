import { Card } from '@/components/ui/card';

type Tint = 'cyan' | 'fuchsia' | 'violet' | 'teal';

export function StatCard({
  label,
  value,
  tint = 'cyan',
}: {
  label: string;
  value: React.ReactNode;
  tint?: Tint;
}) {
  const glow: Record<Tint, string> = {
    cyan: 'bg-[radial-gradient(190px_120px_at_45%_50%,rgba(34,211,238,0.2),transparent_80%)]',
    fuchsia: 'bg-[radial-gradient(190px_120px_at_45%_50%,rgba(236,72,153,0.2),transparent_80%)]',
    violet: 'bg-[radial-gradient(190px_120px_at_45%_50%,rgba(139,92,246,0.2),transparent_80%)]',
    teal: 'bg-[radial-gradient(190px_120px_at_45%_50%,rgba(45,212,191,0.2),transparent_80%)]',
  };

  return (
    <Card className="group relative overflow-hidden rounded-2xl border-white/5 bg-gradient-to-br from-[#0f1118]/95 via-[#141824]/90 to-[#1a1f2e]/85 ring-1 ring-white/5 backdrop-blur-xl transition-all duration-500 hover:scale-[1.02] hover:border-white/70 hover:ring-white/70 hover:shadow-[0_0_25px_-12px_rgba(34,211,238,0.35)]">
      <div className={`pointer-events-none absolute inset-0 ${glow[tint]} mix-blend-lighten opacity-80 group-hover:opacity-95`} />
      <div className="relative z-10 p-5 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-center max-sm:gap-x-1.5 max-sm:gap-y-0 max-sm:px-2.5 max-sm:py-2">
        <div className="text-sm font-medium text-white/70 max-sm:text-xs max-sm:leading-4 max-sm:[overflow-wrap:anywhere]">{label}</div>
        <div className="mt-1 text-3xl font-bold tracking-tight text-white max-sm:mt-0 max-sm:text-base max-sm:leading-5 max-sm:tabular-nums">{value}</div>
      </div>
    </Card>
  );
}

export function StatCardSkeleton() {
  return (
    <Card className="relative overflow-hidden rounded-2xl border-white/5 bg-[#0f1118]/80 ring-1 ring-white/5 backdrop-blur-xl">
      <div className="absolute inset-0 animate-pulse bg-gradient-to-br from-white/5 to-transparent" />
      <div className="relative z-10 space-y-3 p-5 max-sm:space-y-0 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-center max-sm:gap-x-1.5 max-sm:gap-y-0 max-sm:px-2.5 max-sm:py-2">
        <div className="h-4 w-32 max-sm:w-14 max-sm:max-w-full rounded bg-white/10" />
        <div className="h-8 w-20 max-sm:size-5 rounded bg-white/10" />
      </div>
    </Card>
  );
}
