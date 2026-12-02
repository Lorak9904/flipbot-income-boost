import { Card } from '@/components/ui/card';

export function StatCard({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Card className="flex min-w-0 flex-col gap-1 border-border bg-card p-4 shadow-none">
      <div className="text-2xl font-bold tabular-nums tracking-tight sm:text-3xl">{value}</div>
      <div className="text-sm text-muted-foreground">{label}</div>
    </Card>
  );
}

export function StatCardSkeleton() {
  return (
    <Card className="space-y-2 border-border bg-card p-4 shadow-none" aria-hidden="true">
      <div className="h-8 w-16 animate-pulse rounded bg-muted" />
      <div className="h-4 w-24 max-w-full animate-pulse rounded bg-muted" />
    </Card>
  );
}
