import { useState } from 'react';
import { ExternalLink, PackageSearch } from 'lucide-react';

import { getCurrentLanguage, getTranslations } from '@/components/language-utils';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { PriceCheckComparable } from '@/lib/api/price-checks';
import { formatCountryLabel } from '@/lib/country-label';
import { formatPrice, hasDeliveryPrice } from '@/lib/price-checker';
import { priceCheckerTranslations } from '@/pages/price-checker-translations';

interface PriceCheckOffersProps {
  items: PriceCheckComparable[];
  selectedIds: Set<string>;
  includeDelivery: boolean;
  onToggle: (id: string) => void;
}

const PAGE_SIZE = 6;

export function PriceCheckOffers({ items, selectedIds, includeDelivery, onToggle }: PriceCheckOffersProps) {
  const language = getCurrentLanguage();
  const t = getTranslations(priceCheckerTranslations);
  const [visible, setVisible] = useState(PAGE_SIZE);

  return (
    <>
      <ul className="divide-y border-y">
        {items.slice(0, visible).map(item => {
          const selected = selectedIds.has(item.provider_item_id);
          const withDelivery = includeDelivery && hasDeliveryPrice(item);
          const price = formatPrice(Number(withDelivery ? item.delivered_price : item.price), item.currency, language);
          const shipping = hasDeliveryPrice(item)
            ? `${t.shipping} ${formatPrice(Number(item.shipping_price), item.currency, language)}`
            : includeDelivery && selected ? t.deliverySkipped : t.shippingUnknown;
          const location = item.item_location_country
            ? formatCountryLabel({ country_code: item.item_location_country }, language) : '';
          const reason = item.exclusion_reason && (t.excludedReasons[item.exclusion_reason] || t.excludedReasons.uncertain);

          return (
            <li key={item.provider_item_id}
              className="grid grid-cols-[auto_auto_minmax(0,1fr)] items-center gap-x-2 py-2 sm:grid-cols-[auto_auto_minmax(0,1fr)_auto] sm:gap-x-3">
              <label className="flex min-h-11 w-11 cursor-pointer items-center justify-center">
                <Checkbox aria-label={`${t.includeListing} · ${item.title}`} checked={selected}
                  disabled={item.exclusion_reason === 'duplicate'}
                  onCheckedChange={() => onToggle(item.provider_item_id)} />
              </label>
              <div className="flex size-12 items-center justify-center rounded-md bg-muted sm:size-16">
                {item.image_url ? (
                  <img src={item.image_url} alt="" className="size-full rounded-md object-contain" loading="lazy" />
                ) : <PackageSearch className="size-5 text-muted-foreground" aria-hidden="true" />}
              </div>
              <div className="min-w-0 space-y-1 break-words text-sm">
                {item.item_url ? (
                  <a href={item.item_url} target="_blank" rel="noreferrer sponsored"
                    className="font-medium underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring">
                    {item.title} <ExternalLink className="inline size-3.5 text-clay" aria-hidden="true" />
                    <span className="sr-only"> {t.viewOnEbay}</span>
                  </a>
                ) : <p className="font-medium">{item.title}</p>}
                <p className="text-xs text-muted-foreground">{[item.condition, location].filter(Boolean).join(' · ')}</p>
                {reason && <p className="text-xs font-medium text-attention">{reason}</p>}
              </div>
              <div className="col-span-2 col-start-2 mt-1 flex flex-wrap items-baseline gap-x-2 tabular-nums sm:col-auto sm:mt-0 sm:block sm:text-right">
                <p className="font-semibold">{price}</p>
                <p className="text-xs text-muted-foreground">{shipping}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {visible < items.length && (
        <Button type="button" className="w-full" variant="outline" onClick={() => setVisible(visible + PAGE_SIZE)}>
          {t.showMore} ({items.length - visible})
        </Button>
      )}
    </>
  );
}
