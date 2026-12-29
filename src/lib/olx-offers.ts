import type { MarketplaceListing } from '@/lib/api/marketplace-listings';
import { extractOfferPrices, parsePrices } from './price-comparisons';

function offerUrl(link: Element | null) {
  const href = link?.getAttribute('href')?.split(/[?#]/, 1)[0] ?? '';
  const path = /^(?:https:\/\/www\.olx\.pl)?(\/d\/oferta\/[\w%-]+-CID\d+-ID\w+\.html)$/.exec(href)?.[1];
  return path ? 'https://www.olx.pl' + path : '';
}

// Only inspect the user's selection. A selection of one card can omit its outer wrapper.
export function readOlxCards(root: DocumentFragment): MarketplaceListing[] {
  const cards = Array.from(root.querySelectorAll('[data-testid="l-card"], [data-cy="l-card"]'));
  const offers: MarketplaceListing[] = [];
  for (const card of cards.length ? cards : [root]) {
    const links = card.querySelectorAll('a[data-testid="card-title-link"][href]');
    const amounts = card.querySelectorAll('[data-testid="ad-price"]');
    if (links.length !== 1 || amounts.length !== 1) continue;
    // A clipped selection may begin at one price and end at the next title.
    if (!(links[0].compareDocumentPosition(amounts[0]) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
    const url = offerUrl(links[0]);
    const title = links[0].textContent?.replace(/\s+/g, ' ').trim();
    if (!url || !title) continue;

    const line = amounts[0].textContent?.replace(/\s+/g, ' ').replace(/do negocjacji\s*$/i, '') ?? '';
    const [price] = parsePrices(extractOfferPrices(line, 'OLX').join('\n')) ?? [];
    if (price?.currency !== 'PLN') continue;

    const photo = Array.from(card.querySelectorAll('a[href] img[src]'))
      .find(image => offerUrl(image.closest('a')) === url);
    const src = photo?.getAttribute('src')?.split(/[?#]/, 1)[0] ?? '';
    const image_url = /^https:\/\/ireland\.apollo\.olxcdn\.com(?::443)?\//.test(src) ? src : '';
    offers.push({ ...price, title, url, image_url, condition: '' });
  }
  return offers;
}
