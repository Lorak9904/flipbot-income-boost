import { normalizeGtin } from '@/lib/price-checker';

export interface BuyBoxOffer {
  source: string;
  currency: 'PLN';
  price: string;
  title: string;
  url: string;
  image_url: string;
  buybox: 'gtin' | 'name';
  live: true;
}

export async function fetchBuyBoxOffers(term: string, fallbackName = ''): Promise<BuyBoxOffer[] | null> {
  const gtin = normalizeGtin(term) ?? undefined;
  const candidate = (gtin ? fallbackName : term).trim();
  const name = candidate.length >= 3 && /\p{L}/u.test(candidate) ? candidate : undefined;
  if (!gtin && !name) return [];
  try {
    const response = await fetch('/api/price-checks/buybox/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'omit',
      body: JSON.stringify({ gtin, name }),
      signal: AbortSignal.timeout(14000),
    });
    if (!response.ok) return null;
    const { offers, matched_by } = await response.json();
    if (!Array.isArray(offers)) return null;
    return offers.map(offer => ({ ...offer, buybox: matched_by, live: true }));
  } catch {
    return null;
  }
}
