import { Card } from '@/components/ui/card';

export function StatCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card className="flex min-w-0 flex-col gap-1 border-border bg-card p-4 shadow-none max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-center max-sm:gap-x-1.5 max-sm:gap-y-0 max-sm:px-2.5 max-sm:py-2">
      <div className="text-2xl font-bold tabular-nums tracking-tight sm:text-3xl max-sm:order-last max-sm:text-base max-sm:leading-5 max-sm:tabular-nums">{value}</div>
      <div className="text-sm text-muted-foreground max-sm:text-xs max-sm:leading-4 max-sm:[overflow-wrap:anywhere]">{label}</div>
    </Card>
  );
}

export function StatCardSkeleton() {
  return (
    <Card className="space-y-2 border-border bg-card p-4 shadow-none max-sm:space-y-0 max-sm:grid max-sm:grid-cols-[minmax(0,1fr)_auto] max-sm:items-center max-sm:gap-x-1.5 max-sm:gap-y-0 max-sm:px-2.5 max-sm:py-2" aria-hidden="true">
      <div className="h-8 w-16 max-sm:order-last max-sm:size-5 animate-pulse rounded bg-muted" />
      <div className="h-4 w-24 max-sm:w-14 max-w-full animate-pulse rounded bg-muted" />
    </Card>
  );
}
