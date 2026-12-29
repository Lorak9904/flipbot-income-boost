import { useEffect, useState } from 'react';
import { Info, Plus, X } from 'lucide-react';

import { getCurrentLanguage, getTranslations } from '@/components/language-utils';
import { useMarketplaceListings } from '@/lib/api/marketplace-listings';
import { offerKey } from '@/lib/selected-offers';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { calculateSelectedPriceStats, EBAY_PRICE_CHECK_MARKETS, formatPrice, hasDeliveryPrice, normalizeGtin } from '@/lib/price-checker';
import { priceCheckerTranslations } from '@/pages/price-checker-translations';
import { DraftPriceAction } from './DraftPriceAction';
import { MarketplaceSources } from './MarketplaceSources';
import { PriceCheckOffers } from './PriceCheckOffers';
import type { OfferComparisonControls } from './useOfferComparison';

interface PriceCheckResultsProps {
  comparison: OfferComparisonControls;
  draft?: { currency: string; onApply: (value: string) => void };
}

function useOfferRequest<T>(request?: Promise<T[] | null>) {
  const [response, setResponse] = useState<{ request: typeof request; rows: T[] | null }>();
  useEffect(() => {
    let active = true;
    request?.then(rows => { if (active) setResponse({ request, rows }); });
    return () => { active = false; };
  }, [request]);
  return response?.request === request ? response?.rows : undefined;
}

export function PriceCheckResults({ comparison, draft }: PriceCheckResultsProps) {
  const language = getCurrentLanguage();
  const t = getTranslations(priceCheckerTranslations);
  const [localOnly, setLocalOnly] = useState(false);
  const { search, prices, imported } = comparison;
  const result = search.result;
  const buybox = useOfferRequest(search.buybox);
  const checkingBarcode = search.buybox && buybox === undefined && normalizeGtin(search.term);
  const barcodeTitle = buybox?.[0]?.buybox === 'gtin' ? buybox[0].title.slice(0, 100) : '';
  const listings = useMarketplaceListings(
    checkingBarcode ? '' : barcodeTitle || search.term, search.marketplace, search.condition,
    search.listingSources, search.fallbackName,
  );
  const importedKeys = new Set(imported.map(row => offerKey(row.url)));
  const liveListings = listings.offers.filter(row => !importedKeys.has(offerKey(row.url)));
  const checkingShops = (search.buybox && buybox === undefined) || listings.loading;
  const shopsUnavailable = !checkingShops && !imported.length && !listings.offers.length && (buybox === null || listings.unavailable);
  const shops = (buybox ?? []).filter(row => !listings.offers.some(offer =>
    offer.source === row.source && offer.price === row.price && offer.title === row.title));
  const addedPrices = localOnly ? [] : [...imported, ...liveListings, ...shops, ...prices];
  const sampled = result?.sandbox ? [] : result?.sampled_items ?? [];
  const region = search.marketplace.slice(5);
  const canFilter = sampled.some(item => item.item_location_country) &&
    sampled.some(item => item.item_location_country !== region);
  const items = localOnly
    ? sampled.filter(item => item.item_location_country === region)
    : sampled;
  const matches = items.filter(item => !item.exclusion_reason);
  const excluded = items.filter(item => item.exclusion_reason);
  const duplicateCount = result?.stats.excluded_counts?.duplicate || 0;
  const removedDuplicates = duplicateCount - sampled.filter(item => item.exclusion_reason === 'duplicate').length;
  const defaultSelection = () => new Set(sampled.filter(item => !item.exclusion_reason).map(item => item.provider_item_id));
  const [selectedIds, setSelectedIds] = useState(defaultSelection);
  const [includeDelivery, setIncludeDelivery] = useState(false);
  const stats = calculateSelectedPriceStats(items, selectedIds, result?.currency || '', includeDelivery);
  const localCount = items.filter(item => item.item_location_country === region && selectedIds.has(item.provider_item_id)
    && (!includeDelivery || hasDeliveryPrice(item))).length;
  const wideRange = stats.median && stats.typicalHigh && stats.typicalLow &&
    stats.typicalHigh - stats.typicalLow > stats.median / 2;
  const source = EBAY_PRICE_CHECK_MARKETS.find(market => market.id === result?.marketplace_id);
  const summaryPrice = (value: number | null) => formatPrice(value, stats.currency, language, true);
  const hasSelectionChanged = sampled.some(item =>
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
      {!!sampled.length && <section className="space-y-3 rounded-lg border bg-card p-4 sm:p-5">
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
      </section>}
      {result?.sandbox && !addedPrices.length && !shopsUnavailable && !checkingShops &&
        <p role="status" className="text-sm text-muted-foreground">{t.sandboxNote}</p>}
      {result && !result.sandbox && !sampled.length && !addedPrices.length && !checkingShops && !shopsUnavailable && (
        <div role="status" className="rounded-lg border bg-card p-4">
          <h2 className="text-lg font-semibold">{t.noResultsTitle}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{t.noResultsBody}</p>
        </div>
      )}

      <section ref={comparison.list} tabIndex={-1} aria-label={t.comparableTitle} className="scroll-mt-24 space-y-2 outline-none">
        <div className="flex flex-wrap items-center justify-between gap-x-3">
          <h2 className="text-lg font-semibold">{t.comparableTitle}</h2>
          <div className="flex flex-wrap gap-x-1 sm:gap-x-3">
            {hasSelectionChanged && <Button type="button" variant="link" className="px-0"
              onClick={() => setSelectedIds(defaultSelection())}>{t.restore}</Button>}
            {(!!prices.length || !!imported.length) && <Button type="button" variant="ghost" className="min-w-11 px-2 text-muted-foreground"
              onClick={() => comparison.remove()} aria-label={t.clearPrices} title={t.clearPrices}>
              <X aria-hidden="true" /><span className="hidden sm:inline">{t.clearPrices}</span>
            </Button>}
            <Button type="button" variant="outline" className="px-2 sm:px-3" onClick={comparison.edit}>
              <Plus aria-hidden="true" />{t.addPrices}
            </Button>
          </div>
        </div>
        {!localOnly && checkingShops && <p role="status" className="text-sm text-muted-foreground">{t.checkingShops}</p>}
        {!localOnly && shopsUnavailable && <p role="status" className="text-sm text-muted-foreground">{t.shopsUnavailable}</p>}
        {!!sampled.length && <p className="text-sm text-muted-foreground">
          {!items.length ? t.noLocal : addedPrices.length ? t.comparisonNote : t.refineBody}
        </p>}
        {(matches.length > 0 || addedPrices.length > 0) &&
          <PriceCheckOffers items={matches} prices={addedPrices} {...offerProps} />}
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
      {search.term && <MarketplaceSources query={listings.resolvedName || barcodeTitle || search.term} marketplaceId={search.marketplace} showNotebook={!draft} />}
    </>
  );
}
