import type { MarketplaceListing } from '@/lib/api/marketplace-listings';
import { extractOfferPrices, parsePrices } from './price-comparisons';

// Only inspect the selected card itself. A clipped selection may contain another
// item's price or a location instead of its title.
export function readFacebookCards(root: DocumentFragment): MarketplaceListing[] {
  const offers = new Map<string, MarketplaceListing>();
  for (const card of root.querySelectorAll('a[href]')) {
    const path = card.getAttribute('href')?.split(/[?#]/, 1)[0] ?? '';
    const id = /^(?:https:\/\/(?:(?:www|m)\.)?facebook\.com)?\/marketplace\/item\/([1-9]\d{0,19})\/?$/.exec(path)?.[1];
    if (!id || offers.has(id) || card.querySelector('s, del, strike, [style*="line-through"]')) continue;
    // Keep an old nested price together with its current price so the pair is rejected.
    const labels = Array.from(card.querySelectorAll('span[dir="auto"]'))
      .filter(node => !node.parentElement?.closest('span[dir="auto"]') && !node.closest('[hidden], [aria-hidden="true"]'))
      .map(node => node.textContent?.replace(/\s+/g, ' ').trim() ?? '')
      .filter(Boolean);
    const [amount, title] = labels;
    if (!title || title.length > 255) continue;
    const alt = card.querySelector('img[alt]')?.getAttribute('alt')?.replace(/\s+/g, ' ').trim();
    if (!alt || !(alt === title || [' in ', ' w ', ' w: '].some(prefix => alt.startsWith(title + prefix)))) continue;
    const prices = extractOfferPrices(labels.join('\n'), 'Facebook');
    if (prices.length !== 1 || !extractOfferPrices(amount, 'Facebook').length) continue;
    const [price] = parsePrices(prices[0]) ?? [];
    if (price?.currency !== 'PLN') continue;

    // Signed CDN URLs from a private selection must never be replayed.
    const url = 'https://www.facebook.com/marketplace/item/' + id;
    offers.set(id, { ...price, title, url, image_url: '', condition: '' });
  }
  return [...offers.values()];
}
