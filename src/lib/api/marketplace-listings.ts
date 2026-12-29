import { useQueries } from '@tanstack/react-query';
import { normalizeGtin } from '@/lib/price-checker';

export interface MarketplaceListing {
  source: string;
  title: string;
  url: string;
  image_url: string;
  currency: string;
  price: string;
  condition: string;
  possible_match?: boolean;
}

async function fetchListings(source: string, query: string, marketplace: string, condition: string) {
  const response = await fetch('/api/price-checks/listings/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'omit',
    body: JSON.stringify({ source, marketplace_id: marketplace, condition, ...(normalizeGtin(query) ? { gtin: query } : { query }) }),
    signal: AbortSignal.timeout(14000),
  });
  if (!response.ok) throw new Error('Listing search unavailable');
  const data = await response.json();
  if (!Array.isArray(data.offers)) throw new Error('Invalid listings');
  return data.offers as MarketplaceListing[];
}

export function useMarketplaceListings(query: string, marketplace: string, condition: string, sources: string[] = []) {
  // A raw barcode used as a keyword can return entirely unrelated products.
  const gtin = normalizeGtin(query);
  const eligible = gtin ? sources.filter(source => source === 'allegro') : sources;
  const hasInput = gtin || (query.length >= 3 && /\p{L}/u.test(query));
  const results = useQueries({
    queries: (hasInput ? eligible : []).map(source => ({
      queryKey: ['price-listings', marketplace, query, condition, source],
      queryFn: () => fetchListings(source, gtin || query, marketplace, condition),
      staleTime: 5 * 60 * 1000,
      refetchOnWindowFocus: false,
      retry: false,
    })),
  });
  return {
    offers: results.flatMap(result => result.data ?? []),
    loading: results.some(result => result.isPending),
    unavailable: results.some(result => result.isError),
  };
}
