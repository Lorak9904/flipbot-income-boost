import { ExternalLink, Info, PackageSearch } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { PriceCheckComparable, PriceCheckResult } from '@/lib/api/price-checks';
import { calculateSelectedPriceStats, EBAY_PRICE_CHECK_MARKETS, formatPrice } from '@/lib/price-checker';

export interface PriceCheckResultCopy {
  resultsTitle: string;
  resultsSubtitle: string;
  medianLabel: string;
  averageLabel: string;
  rangeLabel: string;
  basedOn: string;
  sourceMarket: string;
  lowSelection: string;
  refineTitle: string;
  refineBody: string;
  comparableTitle: string;
  includeListing: string;
  shipping: string;
  shippingUnknown: string;
  viewOnEbay: string;
  sourceNote: string;
}

interface PriceCheckResultsProps {
  result: PriceCheckResult;
  selectedIds: Set<string>;
  language: 'en' | 'pl';
  copy: PriceCheckResultCopy;
  onToggle: (item: PriceCheckComparable) => void;
}

export function PriceCheckResults({ result, selectedIds, language, copy, onToggle }: PriceCheckResultsProps) {
  const stats = calculateSelectedPriceStats(result.sampled_items, selectedIds);
  const allSelected = stats.count === result.sampled_items.length;
  const apiLow = typeof result.typical_low_price === 'string' ? Number(result.typical_low_price) : null;
  const apiHigh = typeof result.typical_high_price === 'string' ? Number(result.typical_high_price) : null;
  const typicalLow = allSelected && apiLow !== null && Number.isFinite(apiLow) ? apiLow : stats.typicalLow;
  const typicalHigh = allSelected && apiHigh !== null && Number.isFinite(apiHigh) ? apiHigh : stats.typicalHigh;
  const sourceMarket = EBAY_PRICE_CHECK_MARKETS.find((market) => market.id === result.marketplace_id);
  const sourceMarketName = sourceMarket?.[language] || result.marketplace_id;

  return (
    <section className="mt-8 space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-foreground">{copy.resultsTitle}</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">{copy.resultsSubtitle}</p>
      </div>

      <div aria-live="polite" className="rounded-lg border border-border bg-card p-5 sm:p-6">
        <p className="text-sm font-medium text-muted-foreground">{copy.medianLabel}</p>
        <p className="mt-1 text-3xl font-semibold tracking-tight tabular-nums sm:text-4xl">{formatPrice(stats.median, stats.currency, language)}</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <ResultMetric
            label={copy.rangeLabel}
            value={`${formatPrice(typicalLow, stats.currency, language)} – ${formatPrice(typicalHigh, stats.currency, language)}`}
          />
          <ResultMetric label={copy.averageLabel} value={formatPrice(stats.average, stats.currency, language)} />
        </div>
        <p className="mt-4 text-sm text-muted-foreground">
          {copy.basedOn.replace('{count}', String(stats.count))} · {copy.sourceMarket}: {sourceMarketName}
        </p>
      </div>

      {stats.count < 5 && (
        <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{copy.lowSelection}</span>
        </div>
      )}

      <div className="border-t border-border pt-6">
        <h3 className="text-lg font-semibold text-foreground">{copy.refineTitle}</h3>
        <p className="mt-1 text-sm text-muted-foreground">{copy.refineBody}</p>
      </div>

      <div className="flex items-center gap-2">
        <img src="/platform-logos/ebay-bag.svg" alt="eBay" className="h-6 w-6 object-contain" />
        <h3 className="text-lg font-semibold text-foreground">{copy.comparableTitle}</h3>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {result.sampled_items.map((item) => {
          const selected = selectedIds.has(item.provider_item_id);
          const price = formatPrice(Number(item.price), item.currency, language);
          const shipping = item.shipping_price
            ? formatPrice(Number(item.shipping_price), item.shipping_currency || item.currency, language)
            : copy.shippingUnknown;
          return (
            <article
              key={item.provider_item_id}
              className={`overflow-hidden rounded-lg border bg-card transition-colors ${
                selected ? 'border-clay' : 'border-border'
              }`}
            >
              <div className="aspect-[4/3] bg-muted">
                {item.image_url ? (
                  <img src={item.image_url} alt="" className="h-full w-full object-contain" loading="lazy" />
                ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                    <PackageSearch className="h-8 w-8" aria-hidden="true" />
                  </div>
                )}
              </div>
              <div className="space-y-3 p-4">
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-foreground">
                  <Checkbox aria-label={`${copy.includeListing} · ${item.title}`} checked={selected} onCheckedChange={() => onToggle(item)} />
                  <span>{copy.includeListing}</span>
                </label>
                <h4 className="line-clamp-2 min-h-12 font-medium leading-6 text-foreground">{item.title}</h4>
                <div className="flex items-end justify-between gap-4">
                  <div>
                    <div className="text-xl font-semibold text-foreground">{price}</div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {item.shipping_price ? `${copy.shipping}: ${shipping}` : shipping}
                    </div>
                  </div>
                  {item.condition && <span className="text-xs text-muted-foreground">{item.condition}</span>}
                </div>
                <Button asChild variant="outline" className="min-h-11 w-full border-control bg-card">
                  <a href={item.item_url} target="_blank" rel="noreferrer sponsored">
                    {copy.viewOnEbay}
                    <ExternalLink className="ml-2 h-4 w-4" aria-hidden="true" />
                  </a>
                </Button>
              </div>
            </article>
          );
        })}
      </div>

      <p className="text-xs leading-5 text-muted-foreground">{copy.sourceNote}</p>
    </section>
  );
}

function ResultMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-border bg-muted p-4">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 text-xl font-semibold text-foreground">{value}</div>
    </div>
  );
}
