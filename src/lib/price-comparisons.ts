import { EBAY_PRICE_CHECK_MARKETS, percentile } from './price-checker';

export const sources = ['OLX', 'Vinted', 'Allegro', 'Facebook', 'Shop', 'Ceneo', 'Amazon', 'Other'] as const;
export const currencies = Array.from(new Set(EBAY_PRICE_CHECK_MARKETS.map(market => market.currency)));
export const conditions = ['USED', 'NEW', 'REFURBISHED', 'DAMAGED', 'UNSPECIFIED'] as const;

export type Observation = {
  source: typeof sources[number];
  price: string;
  currency: typeof currencies[number];
};
export interface Comparison {
  label: string;
  condition: typeof conditions[number];
  observations: Observation[];
}

// Only take standalone asking prices. Ignore titles, shipping, instalments and links.
export function extractOfferPrices(text: string, source: Observation['source']): string[] {
  if (text.length > 50_000) return [];
  const rows: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    const match = /^(\d{1,8}|\d{1,3}(?:[ \u00a0\u202f]\d{3}){1,2})(?:[,.](\d{1,2}))?\s*(zł|pln|eur|€|gbp|usd)(?:\s+do negocjacji)?$/i.exec(line.trim());
    if (!match) continue;
    const unit = match[3].toUpperCase();
    const price = Number(match[1].replace(/\s/g, '') + '.' + (match[2] || '00'));
    const currency = unit === 'ZŁ' ? 'PLN' : unit === '€' ? 'EUR' : unit;
    if (price > 0 && price < 100_000_000) rows.push(source + ' ' + price.toFixed(2) + ' ' + currency);
  }
  return rows;
}

// Accept the extension's plain text format only. Never store raw clipboard data.
export function parsePrices(text: string): Observation[] | null {
  const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length > 20 || text.length > 1200) return null;
  const result: Observation[] = [];
  for (const line of lines) {
    const match = /^([a-z]+)\s+(\d{1,8}(?:[.,]\d{1,2})?)\s+([a-z]{3})$/i.exec(line);
    if (!match) return null;
    const source = sources.find(item => item.toLowerCase() === match[1].toLowerCase());
    const price = Number(match[2].replace(',', '.'));
    const currency = currencies.find(item => item === match[3].toUpperCase());
    if (!source || !currency || price <= 0) return null;
    result.push({ source, currency, price: price.toFixed(2) });
  }
  return result;
}

export function groupPrices(observations: Observation[]) {
  const groups = new Map<string, { source: string; currency: string; prices: number[] }>();
  for (const { source, currency, price } of observations) {
    const key = source + currency;
    const group = groups.get(key) ?? { source, currency, prices: [] as number[] };
    group.prices.push(Number(price));
    groups.set(key, group);
  }
  return Array.from(groups.values(), group => {
    const prices = group.prices.sort((a, b) => a - b);
    return { ...group, median: prices.length >= 3 ? percentile(prices, 0.5) : null };
  });
}
