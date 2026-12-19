import type { PriceCheckComparable } from '@/lib/api/price-checks';

export const EBAY_NATIVE_IMAGE_MARKETS = new Set(['EBAY_AU', 'EBAY_DE', 'EBAY_GB', 'EBAY_US']);

export function normalizeGtin(value: string): string | null {
  const digits = value.replace(/[\s-]/g, '');
  if (![8, 12, 13, 14].includes(digits.length) || !/^\d+$/.test(digits) || /^0+$/.test(digits)) return null;
  const sum = Array.from(digits).reverse().reduce(
    (total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0,
  );
  return sum % 10 === 0 ? digits : null;
}

export const EBAY_PRICE_CHECK_MARKETS = [
  { id: 'EBAY_PL', currency: 'PLN', en: 'eBay Poland', pl: 'eBay Polska' },
  { id: 'EBAY_DE', currency: 'EUR', en: 'eBay Germany', pl: 'eBay Niemcy' },
  { id: 'EBAY_GB', currency: 'GBP', en: 'eBay United Kingdom', pl: 'eBay Wielka Brytania' },
  { id: 'EBAY_US', currency: 'USD', en: 'eBay United States', pl: 'eBay USA' },
  { id: 'EBAY_AU', currency: 'AUD', en: 'eBay Australia', pl: 'eBay Australia' },
  { id: 'EBAY_FR', currency: 'EUR', en: 'eBay France', pl: 'eBay Francja' },
  { id: 'EBAY_IT', currency: 'EUR', en: 'eBay Italy', pl: 'eBay Włochy' },
  { id: 'EBAY_ES', currency: 'EUR', en: 'eBay Spain', pl: 'eBay Hiszpania' },
  { id: 'EBAY_NL', currency: 'EUR', en: 'eBay Netherlands', pl: 'eBay Holandia' },
  { id: 'EBAY_BE', currency: 'EUR', en: 'eBay Belgium', pl: 'eBay Belgia' },
  { id: 'EBAY_AT', currency: 'EUR', en: 'eBay Austria', pl: 'eBay Austria' },
  { id: 'EBAY_CH', currency: 'CHF', en: 'eBay Switzerland', pl: 'eBay Szwajcaria' },
  { id: 'EBAY_IE', currency: 'EUR', en: 'eBay Ireland', pl: 'eBay Irlandia' },
  { id: 'EBAY_CA', currency: 'CAD', en: 'eBay Canada', pl: 'eBay Kanada' },
] as const;

export interface SelectedPriceStats {
  count: number;
  selectedCount: number;
  deliveryCount: number;
  sellerCount: number;
  currency: string;
  median: number | null;
  typicalLow: number | null;
  typicalHigh: number | null;
}

export const percentile = (values: number[], fraction: number): number => {
  if (values.length === 1) return values[0];
  const position = (values.length - 1) * fraction;
  const lower = Math.floor(position);
  const upper = Math.min(lower + 1, values.length - 1);
  return values[lower] + (values[upper] - values[lower]) * (position - lower);
};

export const calculateSelectedPriceStats = (
  items: PriceCheckComparable[],
  selectedIds: Set<string>,
  currency: string,
  includeDelivery: boolean,
): SelectedPriceStats => {
  const selected = items.filter((item) =>
    selectedIds.has(item.provider_item_id) && item.currency === currency &&
    Number.isFinite(Number(item.price)) && Number(item.price) > 0,
  );
  const delivered = selected.filter(hasDeliveryPrice);
  const eligible = includeDelivery ? delivered : selected;
  const prices = eligible
    .map((item) => Number(includeDelivery ? item.delivered_price : item.price))
    .sort((a, b) => a - b);
  return {
    count: prices.length,
    selectedCount: selected.length,
    deliveryCount: delivered.length,
    sellerCount: new Set(eligible.map(item => item.seller_username).filter(Boolean)).size,
    currency,
    median: prices.length ? percentile(prices, 0.5) : null,
    typicalLow: prices.length ? percentile(prices, 0.25) : null,
    typicalHigh: prices.length ? percentile(prices, 0.75) : null,
  };
};

export const hasDeliveryPrice = (item: PriceCheckComparable) =>
  (!item.shipping_currency || item.shipping_currency === item.currency) &&
  Number.isFinite(Number(item.delivered_price)) && Number(item.delivered_price) >= Number(item.price) &&
  Number(item.delivered_price) > 0;

export const formatPrice = (value: number | null, currency: string, language: 'en' | 'pl', rounded = false) => {
  if (value === null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat(language === 'pl' ? 'pl-PL' : 'en-US', {
    style: 'currency',
    currency: currency || 'USD',
    maximumFractionDigits: rounded ? 0 : 2,
  }).format(value);
};
