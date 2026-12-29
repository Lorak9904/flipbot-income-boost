import type { MarketplaceListing } from './api/marketplace-listings';
import { readAllegroCards } from './allegro-offers';
import { readAmazonCards } from './amazon-offers';
import { readEbayCards } from './ebay-offers';
import { readEmpikCards } from './empik-offers';
import { readFacebookCards } from './facebook-offers';
import { readOlxCards } from './olx-offers';

const readers = [readAllegroCards, readOlxCards, readAmazonCards, readEmpikCards, readEbayCards, readFacebookCards];
const maxSize = 10 * 1024 * 1024;

export function offerKey(url: string) {
  const id = url.match(/^https:\/\/allegro\.pl\/(?:produkt\/[^?]+\?offerId=|oferta\/(?:[\w%-]+-)?)(\d{8,14})$/)?.[1];
  return id ? 'allegro:' + id : url;
}

// The inert template never enters the DOM. Only validated fields leave it, never sellers or raw HTML.
export function readSelectedOffers(html: string): MarketplaceListing[] {
  if (!html || html.length > maxSize || !/<a\b/i.test(html)) return [];
  const template = document.createElement('template');
  template.innerHTML = html;
  const rows = new Map<string, MarketplaceListing>();
  for (const read of readers) {
    for (const row of read(template.content)) {
      if (!(Number(row.price) > 0) || row.currency !== 'PLN' || !row.title || row.title.length > 255) continue;
      const key = offerKey(row.url);
      if (!rows.has(key)) rows.set(key, { ...row, imported: true });
      if (rows.size === 60) break;
    }
    if (rows.size === 60) break;
  }
  return [...rows.values()];
}

export async function readOfferFile(file: File) {
  if (file.size > maxSize || !/\.html?$/i.test(file.name)) return [];
  return readSelectedOffers(await file.text().catch(() => ''));
}
