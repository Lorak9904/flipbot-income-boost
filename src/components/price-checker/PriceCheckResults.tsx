import { useState, type ReactNode } from 'react';
import { Info } from 'lucide-react';

import { getCurrentLanguage, getTranslations } from '@/components/language-utils';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import type { PriceCheckResult } from '@/lib/api/price-checks';
import { calculateSelectedPriceStats, EBAY_PRICE_CHECK_MARKETS, formatPrice, hasDeliveryPrice } from '@/lib/price-checker';
import { priceCheckerTranslations } from '@/pages/price-checker-translations';
import { DraftPriceAction } from './DraftPriceAction';
import { PriceCheckOffers } from './PriceCheckOffers';

interface PriceCheckResultsProps {
  result: PriceCheckResult;
  children?: ReactNode;
  draft?: { currency: string; onApply: (value: string) => void };
}

export function PriceCheckResults({ result, children, draft }: PriceCheckResultsProps) {
  const language = getCurrentLanguage();
  const t = getTranslations(priceCheckerTranslations);
  const [localOnly, setLocalOnly] = useState(false);
  const region = result.marketplace_id.slice(5);
  const canFilter = result.sampled_items.some(item => item.item_location_country) &&
    result.sampled_items.some(item => item.item_location_country !== region);
  const items = localOnly
    ? result.sampled_items.filter(item => item.item_location_country === region)
    : result.sampled_items;
  const matches = items.filter(item => !item.exclusion_reason);
  const excluded = items.filter(item => item.exclusion_reason);
  const duplicateCount = result.stats.excluded_counts?.duplicate || 0;
  const removedDuplicates = duplicateCount - result.sampled_items.filter(item => item.exclusion_reason === 'duplicate').length;
  const defaultSelection = () => new Set(result.sampled_items.filter(item => !item.exclusion_reason).map(item => item.provider_item_id));
  const [selectedIds, setSelectedIds] = useState(defaultSelection);
  const [includeDelivery, setIncludeDelivery] = useState(false);
  const stats = calculateSelectedPriceStats(items, selectedIds, result.currency, includeDelivery);
  const localCount = items.filter(item => item.item_location_country === region && selectedIds.has(item.provider_item_id)
    && (!includeDelivery || hasDeliveryPrice(item))).length;
  const wideRange = stats.median && stats.typicalHigh && stats.typicalLow &&
    stats.typicalHigh - stats.typicalLow > stats.median / 2;
  const source = EBAY_PRICE_CHECK_MARKETS.find(market => market.id === result.marketplace_id);
  const summaryPrice = (value: number | null) => formatPrice(value, stats.currency, language, true);
  const hasSelectionChanged = result.sampled_items.some(item =>
    selectedIds.has(item.provider_item_id) !== !item.exclusion_reason,
  );

  const onToggle = (id: string) => {
    setSelectedIds(current => {
      const updated = new Set(current);
      if (updated.has(id)) updated.delete(id);
      else updated.add(id);
      return updated;
    });
  };
  const offerProps = { selectedIds, includeDelivery, onToggle };

  return (
    <>
      <section className="space-y-3 rounded-lg border bg-card p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-1" role="status">
            <p className="text-sm text-muted-foreground">
              {source?.[language] || result.marketplace_id} · {stats.currency} · {t.basedOn.replace('{count}', String(stats.count))}
              {stats.sellerCount > 0 && ` · ${t.sellers.replace('{count}', String(stats.sellerCount))}`}
              {canFilter && !localOnly && ` · ${t.localCount.replace('{region}', region).replace('{count}', String(localCount))}`}
            </p>
            {stats.count >= 5 ? (
              <>
                <h2 className="text-base font-medium">{includeDelivery ? t.deliveredRange : t.rangeLabel}</h2>
                <p className="text-3xl font-semibold tracking-tight text-clay tabular-nums">
                  {summaryPrice(stats.typicalLow)} – {summaryPrice(stats.typicalHigh)}
                </p>
                <p className="text-sm">
                  <span>{includeDelivery ? t.deliveredMedian : t.medianLabel}</span> <strong>{summaryPrice(stats.median)}</strong>
                </p>
                {(stats.sellerCount < 3 || wideRange) && (
                  <p className="mt-1 max-w-prose text-sm text-muted-foreground">{stats.sellerCount < 3 ? t.narrow : t.spread}</p>
                )}
              </>
            ) : (
              <div className="flex items-start gap-2 rounded-md bg-attention-surface p-3 text-sm text-attention">
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <h2 className="text-sm font-medium">{t.lowSelection}</h2>
              </div>
            )}
          </div>
          {stats.count >= 5 && !includeDelivery && stats.median !== null && (
            !draft ? <DraftPriceAction query={result.query} currency={stats.currency} condition={result.condition}
              median={stats.median} /> : draft.currency === stats.currency ? (
              <Button type="button" className="whitespace-normal" onClick={() => draft.onApply(stats.median!.toFixed(2))}>
                {language === 'pl' ? 'Użyj mediany' : 'Use median'} · {formatPrice(stats.median, stats.currency, language)}
              </Button>
            ) : (
              <p className="text-sm">{language === 'pl' ? 'Waluta szkicu jest inna' : 'Draft currency differs'} ({draft.currency})</p>
            )
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 border-t pt-1">
          {canFilter && (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
              <Switch checked={localOnly} onCheckedChange={setLocalOnly} className="data-[state=unchecked]:bg-control" />
              {t.localOnly.replace('{region}', region)}
            </label>
          )}
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium">
            <Switch checked={includeDelivery} onCheckedChange={setIncludeDelivery}
              disabled={!includeDelivery && !stats.deliveryCount} aria-describedby="price-delivery-coverage"
              className="data-[state=unchecked]:bg-control" />
            {t.includeDelivery}
          </label>
          <span id="price-delivery-coverage" className="text-xs text-muted-foreground">
            {t.deliveryCoverage.replace('{count}', String(stats.deliveryCount)).replace('{total}', String(stats.selectedCount))}
          </span>
        </div>
        {localOnly && <p className="text-xs text-muted-foreground">{t.localNote}</p>}
      </section>

      {children}

      <section className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 className="text-lg font-semibold">{t.comparableTitle}</h2>
          <Button type="button" variant="link" className="px-0" disabled={!hasSelectionChanged}
            onClick={() => setSelectedIds(defaultSelection())}>{t.restore}</Button>
        </div>
        <p className="text-sm text-muted-foreground">{items.length ? t.refineBody : t.noLocal} {t.marketNote}</p>
        {matches.length > 0 && <PriceCheckOffers items={matches} {...offerProps} />}
        {excluded.length > 0 && (
          <details className="rounded-lg border bg-card px-3" open={!matches.length}>
            <summary className="cursor-pointer py-3 text-sm font-medium">
              {t.excluded} ({excluded.length})
            </summary>
            <PriceCheckOffers items={excluded} {...offerProps} />
          </details>
        )}
        {removedDuplicates > 0 && (
          <p className="text-xs text-muted-foreground">{t.duplicateCount.replace('{count}', String(removedDuplicates))}</p>
        )}
      </section>
    </>
  );
}
