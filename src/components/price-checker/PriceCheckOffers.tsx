import { useState } from 'react';
import { ExternalLink, PackageSearch } from 'lucide-react';

import { getCurrentLanguage, getTranslations } from '@/components/language-utils';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { BuyBoxOffer } from '@/lib/api/buybox-offers';
import type { MarketplaceListing } from '@/lib/api/marketplace-listings';
import type { PriceCheckComparable } from '@/lib/api/price-checks';
import { formatCountryLabel } from '@/lib/country-label';
import { formatPrice, hasDeliveryPrice } from '@/lib/price-checker';
import { priceCheckerTranslations } from '@/pages/price-checker-translations';
import type { AddedOffer } from './useOfferComparison';

type ReferenceOffer = AddedOffer | BuyBoxOffer | MarketplaceListing;

interface PriceCheckOffersProps {
  items: PriceCheckComparable[];
  prices?: ReferenceOffer[];
  selectedIds: Set<string>;
  includeDelivery: boolean;
  onToggle: (id: string) => void;
}

const PAGE_SIZE = 6;

// Show a price from each source before showing a second price from the same one.
function interleaveOffers(items: PriceCheckComparable[], observations: ReferenceOffer[]) {
  if (!observations.length) return items;
  const groups = new Map<string, ReferenceOffer[]>();
  for (const row of observations) {
    if (!groups.has(row.source)) groups.set(row.source, []);
    groups.get(row.source)!.push(row);
  }
  const sources = [items, ...groups.values()];
  const rows: (PriceCheckComparable | ReferenceOffer)[] = [];
  const maxLength = Math.max(...sources.map(source => source.length));
  for (let i = 0; i < maxLength; i++) {
    for (const source of sources) if (source[i]) rows.push(source[i]);
  }
  return rows;
}

export function PriceCheckOffers({ items, prices = [], selectedIds, includeDelivery, onToggle }: PriceCheckOffersProps) {
  const language = getCurrentLanguage();
  const t = getTranslations(priceCheckerTranslations);
  const [visible, setVisible] = useState(PAGE_SIZE);

  const rows = interleaveOffers(items, prices);
  const visibleRows = rows.slice(0, visible);
  const hasShopPrices = prices.length > 0;
  // Keep the eBay sample visually together without pushing shop prices off the first page.
  if (prices.some(row => 'buybox' in row)) {
    visibleRows.sort((a, b) => Number('provider_item_id' in b) - Number('provider_item_id' in a));
  }
  const date = new Intl.DateTimeFormat(language === 'pl' ? 'pl-PL' : 'en-GB');

  return (
    <>
      <ul className="divide-y border-y" aria-label={t.comparableTitle}>
        {visibleRows.map((row, index) => {
          const item = 'provider_item_id' in row ? row : null;
          const shop = 'buybox' in row ? row : null;
          const listing = 'url' in row && 'image_url' in row && !('buybox' in row) ? row : null;
          const imageUrl = item?.image_url || listing?.image_url || shop?.image_url;
          const selected = item && selectedIds.has(item.provider_item_id);
          const withDelivery = item && includeDelivery && hasDeliveryPrice(item);
          const price = formatPrice(Number(withDelivery ? item.delivered_price : row.price), row.currency, language);
          let detail = t.added;
          if ('savedAt' in row && row.savedAt) detail = t.saved + ' · ' + date.format(new Date(row.savedAt));
          if (item) {
            detail = hasDeliveryPrice(item)
              ? `${t.shipping} ${formatPrice(Number(item.shipping_price), item.currency, language)}`
              : includeDelivery && selected ? t.deliverySkipped : t.shippingUnknown;
          }
          const location = item?.item_location_country
            ? formatCountryLabel({ country_code: item.item_location_country }, language) : '';
          const reason = item?.exclusion_reason && (t.excludedReasons[item.exclusion_reason] || t.excludedReasons.uncertain);
          const source = 'source' in row ? row.source : 'eBay';
          const sponsored = listing && 'sponsored' in listing && listing.sponsored;
          const url = item?.item_url || listing?.url || shop?.url;
          const condition = item?.condition || listing?.condition;
          if (shop) detail = shop.buybox === 'gtin' ? t.shopCodeMatch : t.shopNameMatch;
          else if (listing?.imported) detail = language === 'pl' ? 'Dodano z przeglądarki' : 'Added from browser';
          else if (listing?.barcode_match) detail = t.shopCodeMatch;
          else if (listing?.possible_match) detail = t.shopNameMatch;
          else if (listing) detail = listing.retail || source === 'Amazon' || source === 'Empik' ? t.shopPrice : t.askingPrice;

          return (
            <li key={item ? 'live-' + item.provider_item_id : listing?.url || shop?.url || 'added-' + index}
              className={(listing ? 'relative hover:bg-muted/50 ' : '') + (item && hasShopPrices ? 'bg-muted/50 ' : '') + (item ? '' : 'ph-no-capture ph-mask ') + 'grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-2 py-2 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] sm:gap-x-3'}>
              {item ? <label className="flex min-h-11 w-11 cursor-pointer items-center justify-center">
                <Checkbox aria-label={`${t.includeListing} · ${item.title}`} checked={selected}
                  disabled={item.exclusion_reason === 'duplicate' || item.exclusion_reason === 'import_price'}
                  onCheckedChange={() => onToggle(item.provider_item_id)} />
              </label> : <span aria-hidden="true" className={items.length ? 'w-11' : ''} />}
              <div className="relative flex size-12 items-center justify-center rounded-md bg-muted sm:size-16">
                <PackageSearch className="size-5 text-muted-foreground" aria-hidden="true" />
                {imageUrl && <img key={imageUrl} src={imageUrl} alt="" className="absolute inset-0 size-full rounded-md bg-muted object-contain"
                  loading="lazy" referrerPolicy="no-referrer" onError={event => { event.currentTarget.hidden = true; }} />}
              </div>
              <div className="min-w-0 space-y-1 break-words text-sm">
                {url ? (
                  <a href={url} target="_blank" rel={shop || sponsored ? 'noreferrer sponsored' : 'noreferrer nofollow'}
                    className={(listing ? 'after:absolute after:inset-0 ' : '') +
                      'font-medium underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring'}>
                    {row.title} <ExternalLink className="inline size-3.5 text-clay" aria-hidden="true" />
                    <span className="sr-only"> {item ? t.viewOnEbay : source}</span>
                  </a>
                ) : <p className="font-medium">{row.title || t.added}</p>}
                <p className="text-xs text-muted-foreground"><strong className="font-medium text-foreground">{source}</strong>
                  {condition && ' · ' + condition}{location && ' · ' + location}{sponsored && ' · ' + t.sponsored}
                  {listing && source === 'Facebook' && !listing.imported && (language === 'pl' ? ' · do 500 km od Warszawy' : ' · within 500 km of Warsaw')}
                  {listing?.retail && source === 'MotoKorzyści.pl' && (language === 'pl'
                    ? ' · Odbiór w Szczecinie · Cena przy zwrocie starego akumulatora'
                    : ' · Pickup in Szczecin · Price with battery trade-in')}
                  {listing?.checked_at && <time dateTime={listing.checked_at}>
                    {language === 'pl' ? ' · Sprawdzono ' : ' · Checked '}
                    {new Date(listing.checked_at).toLocaleString(language === 'pl' ? 'pl-PL' : 'en-GB',
                      { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                  </time>}
                  {shop && ' · ' + t.affiliateLink}</p>
                {reason && <p className="text-xs font-medium text-attention">{reason}</p>}
              </div>
              <div className="col-span-2 col-start-2 mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums sm:col-auto sm:mt-0 sm:block sm:text-right">
                <p className="font-semibold">{price}</p>
                <p className={shop?.buybox === 'name' ? 'text-xs text-attention' : 'text-xs text-muted-foreground'}>{detail}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {visible < rows.length && (
        <Button type="button" className="w-full" variant="outline" onClick={() => setVisible(visible + PAGE_SIZE)}>
          {t.showMore} ({rows.length - visible})
        </Button>
      )}
    </>
  );
}
