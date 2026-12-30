import { ExternalLink } from 'lucide-react';
import { getCurrentLanguage } from '@/components/language-utils';

type Source = [string, string];

const amazon: Record<string, string> = {
  PL: 'pl', DE: 'de', GB: 'co.uk', US: 'com', FR: 'fr', ES: 'es', IT: 'it',
  NL: 'nl', CA: 'ca', AU: 'com.au', BE: 'com.be', IE: 'ie',
};
const vinted: Record<string, string> = {
  PL: 'pl', DE: 'de', GB: 'co.uk', US: 'com', FR: 'fr', ES: 'es', IT: 'it',
  NL: 'nl', AT: 'at', BE: 'be', IE: 'ie',
};

function comparisonLinks(term: string, country: string) {
  const q = encodeURIComponent(term);
  const slug = encodeURIComponent(term.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, ''));
  const resale: Source[] = [];
  const retail: Source[] = [];
  if (country === 'PL') {
    resale.push(['Allegro', 'https://allegro.pl/listing?string=' + q]);
    resale.push(['Allegro Lokalnie', 'https://allegrolokalnie.pl/oferty/q/' + q]);
    if (slug) resale.push(['OLX', 'https://www.olx.pl/oferty/q-' + slug + '/']);
    resale.push(['eBay', 'https://www.ebay.pl/sch/i.html?_nkw=' + q]);
    const model = term.match(/\b(?:c[abcks]|e[ab]|yb)[ -]?\d{3,4}\b/i)?.[0];
    if (model || /\b(?:centra|varta|exide|akumulator\w*|car battery|\d{2,3}\s?ah)\b/i.test(term)) {
      const code = model?.replace(/[ -]/g, '').toUpperCase();
      retail.push(['MotoKorzyści.pl', 'https://motokorzysci.pl/search.php?text=' + (code || q)]);
    }
    retail.push(['Empik', 'https://www.empik.com/szukaj/produkt?q=' + q]);
    retail.push(['Ceneo', 'https://www.ceneo.pl/;szukaj-' + q]);
  }
  if (country === 'DE' && slug) {
    resale.push(['Kleinanzeigen', 'https://www.kleinanzeigen.de/s-' + slug + '/k0']);
  }
  if (vinted[country]) resale.push(['Vinted', 'https://www.vinted.' + vinted[country] + '/catalog?search_text=' + q]);
  resale.push(['Facebook Marketplace', 'https://www.facebook.com/marketplace/search/?query=' + q]);
  if (amazon[country]) retail.push(['Amazon', 'https://www.amazon.' + amazon[country] + '/s?k=' + q]);
  retail.push(['Google Shopping', 'https://www.google.com/search?tbm=shop&gl=' + country + '&q=' + q]);
  return { resale, retail, games: [['PriceCharting', 'https://www.pricecharting.com/search-products?q=' + q + '&type=prices']] as Source[] };
}

export function MarketplaceSources({ query, marketplaceId, showNotebook }: { query: string; marketplaceId: string; showNotebook?: boolean }) {
  const pl = getCurrentLanguage() === 'pl';
  const term = query.trim();
  if (!term || !/^EBAY_[A-Z]{2}$/.test(marketplaceId)) return null;
  const { resale, retail, games } = comparisonLinks(term, marketplaceId.slice(5));
  const groups: [string, Source[]][] = [
    [pl ? 'Ogłoszenia' : 'Listings', resale],
    [pl ? 'Ceny sklepowe' : 'Retail references', retail],
    [pl ? 'Gry i kolekcje' : 'Games & collectibles', games],
  ];
  return (
    <details className="ph-no-capture ph-mask my-4 rounded-lg border border-border bg-card px-4">
      <summary className="min-h-11 cursor-pointer py-3 font-medium">
        <span>{pl ? 'Porównaj na innych stronach' : 'Compare on other sites'}</span>
        {marketplaceId === 'EBAY_PL' && <span className="ml-2 inline-block text-sm font-normal text-muted-foreground">OLX · Allegro · Amazon</span>}
      </summary>
      <p className="break-words text-sm text-muted-foreground">
        {pl ? 'Po kliknięciu otworzysz wyszukiwanie w nowej karcie. Te ceny nie wchodzą do wyceny.'
          : 'Open a site to compare offers in a new tab. These prices stay separate from the estimate.'}
        {' '}<bdi className="font-medium text-foreground">“{term}”</bdi>
      </p>
      <dl className="my-3 divide-y divide-border">
        {groups.map(([label, sites]) => (
          <div key={label} className="flex flex-wrap items-center gap-x-4 py-1">
            <dt className="min-w-32 text-sm text-muted-foreground">{label}</dt>
            <dd className="flex flex-wrap gap-x-4">
              {sites.map(([name, url]) => (
                <a key={name} href={url} target="_blank" rel="noopener noreferrer nofollow"
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-medium underline underline-offset-4 hover:text-clay">
                  {name}<ExternalLink className="size-3.5" aria-hidden="true" />
                </a>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      {marketplaceId === 'EBAY_PL' && <p className="text-sm text-muted-foreground">
        {pl ? 'Skopiuj zaznaczone oferty i wklej je w pole wyszukiwania lub dodaj je do bieżącej listy.'
          : 'Copy selected listings into the search box for a new comparison, or use Add prices to keep this list.'}
      </p>}
      {showNotebook && <a className="inline-flex min-h-11 items-center text-sm font-medium text-clay underline" href="#compare-prices">
        {pl ? 'Porównaj skopiowane ceny' : 'Compare copied prices'}
      </a>}
    </details>
  );
}
