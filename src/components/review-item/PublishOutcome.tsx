import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { Platform } from '@/types/item';

export type PublishingOutcome = {
  status: 'published' | 'failed' | 'unconfirmed';
  message?: string;
  retryable: boolean;
  reviewField?: 'price' | 'currency';
};

type PublishOutcomeProps = {
  outcomes: Partial<Record<Platform, PublishingOutcome>>;
  platformNames: Record<Platform, string>;
  language: string;
  busy: boolean;
  onRetry: (platform: Platform) => void;
  onReviewPrice: (platform: Platform, field: 'price' | 'currency') => void;
  onOpenListing: () => void;
};

export function PublishOutcome({ outcomes, platformNames, language, busy, onRetry, onReviewPrice, onOpenListing }: PublishOutcomeProps) {
  const copy = language === 'pl'
    ? { title: 'Wynik publikacji', published: 'Opublikowano', failed: 'Nie udało się', unconfirmed: 'Brak potwierdzenia', retry: 'Spróbuj ponownie', open: 'Otwórz ogłoszenie' }
    : { title: 'Publishing result', published: 'Published', failed: 'Failed', unconfirmed: 'Unconfirmed', retry: 'Retry', open: 'Open listing' };
  const statusStyles = {
    published: 'bg-confirmed-surface text-confirmed',
    failed: 'bg-error-surface text-destructive',
    unconfirmed: 'bg-attention-surface text-attention',
  };
  return (
    <section className="space-y-4 rounded-lg border border-border bg-card p-4 sm:p-5" aria-labelledby="publish-outcome-title">
      <h2 id="publish-outcome-title" tabIndex={-1} className="scroll-mt-24 text-xl">{copy.title}</h2>
      <ul className="space-y-2" aria-live="polite">
        {Object.entries(outcomes).map(([platform, outcome]) => (
          <li key={platform} className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border bg-input p-3">
            <div className="min-w-0 flex-1">
              <strong className="mr-2">{platformNames[platform as Platform] ?? platform}</strong>
              <Badge className={statusStyles[outcome.status]}>{copy[outcome.status]}</Badge>
              {outcome.message && <p className="mt-1 break-words text-sm text-muted-foreground">{outcome.message}</p>}
            </div>
            {outcome.reviewField ? (
              <Button variant="outline" type="button" className="min-h-11" disabled={busy} onClick={() => onReviewPrice(platform as Platform, outcome.reviewField!)}>
                {language === 'pl' ? 'Sprawdź cenę' : 'Review price'}
              </Button>
            ) : outcome.retryable && (
              <Button variant="outline" type="button" className="min-h-11" disabled={busy} onClick={() => onRetry(platform as Platform)}>
                {copy.retry}
              </Button>
            )}
          </li>
        ))}
      </ul>
      <Button variant="outline" type="button" onClick={onOpenListing} disabled={busy}>{copy.open}</Button>
    </section>
  );
}
