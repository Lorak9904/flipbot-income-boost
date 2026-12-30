import { useQueries, useQuery } from '@tanstack/react-query';
import { normalizeGtin } from '@/lib/price-checker';

export interface MarketplaceListing {
  source: string;
  title: string;
  url: string;
  image_url: string;
  currency: string;
  price: string;
  condition: string;
  checked_at?: string;
  possible_match?: boolean;
  retail?: boolean;
  barcode_match?: boolean;
  sponsored?: boolean;
  imported?: boolean;
}

async function fetchListings(source: string, query: string, marketplace: string, condition: string) {
  const response = await fetch('/api/price-checks/listings/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    body: JSON.stringify({ source, marketplace_id: marketplace, condition, ...(normalizeGtin(query) ? { gtin: query } : { query }) }),
    signal: AbortSignal.timeout(normalizeGtin(query) ? 25000 : 19000),
  });
  if (!response.ok) throw new Error('Listing search unavailable');
  const data = await response.json();
  if (!Array.isArray(data.offers)) throw new Error('Invalid listings');
  return {
    offers: data.offers as MarketplaceListing[],
    fallbackName: typeof data.fallback_name === 'string' ? data.fallback_name.slice(0, 100) : '',
  };
}

// Polish catalog titles often include category and feature labels missing on other sites.
// Only shorten a catalog suggestion when at least two identifying words remain.
function catalogName(title: string) {
  const words = title.split(/\s+/).filter(word =>
    !/^(?:słuchawki|bezprzewodowe|nauszne|douszne|wokółuszne|anc|bt|nawilżacz|powietrza|smartfon)$/i.test(word));
  return (words.length >= 2 ? words.join(' ') : title).slice(0, 100);
}

export function useMarketplaceListings(
  query: string, marketplace: string, condition: string, sources: string[] = [], fallbackName = '',
) {
  const options = (source: string, term: string) => ({
    queryKey: ['price-listings', marketplace, term, condition, source],
    queryFn: () => fetchListings(source, term, marketplace, condition),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
    retry: false,
  });
  // Only Allegro can identify a catalog product from digits. Other shops need a name.
  const gtin = normalizeGtin(query);
  const catalogSource = sources.includes('sferis') ? 'sferis' : 'allegro';
  const checkCatalog = !!gtin && sources.includes(catalogSource);
  const catalog = useQuery({
    ...options(catalogSource, gtin ?? ''),
    enabled: checkCatalog,
  });
  const candidates = checkCatalog ? catalog.data?.offers ?? [] : [];
  const name = gtin ? catalogName(candidates[0]?.title ?? '') || fallbackName || catalog.data?.fallbackName || '' : query;
  const eligible = candidates.length ? sources.filter(source => source !== catalogSource) : sources;
  const ready = !catalog.isLoading && name.length >= 3 && /\p{L}/u.test(name);
  const results = useQueries({
    queries: ready ? eligible.map(source => options(source, name)) : [],
  });
  const byName = results.flatMap(result => result.data?.offers ?? []);
  return {
    resolvedName: gtin ? name : '',
    offers: gtin ? [...candidates, ...byName.map(offer => ({ ...offer, possible_match: true }))] : byName,
    loading: catalog.isLoading || results.some(result => result.isPending),
    unavailable: catalog.isError || results.some(result => result.isError),
  };
}
