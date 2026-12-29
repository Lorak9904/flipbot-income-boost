import type { MarketplaceListing } from '@/lib/api/marketplace-listings';
import { extractOfferPrices, parsePrices } from './price-comparisons';

function itemId(link: Element | null) {
  const path = link?.getAttribute('href')?.split(/[?#]/, 1)[0] ?? '';
  return /^(?:https:\/\/(?:www\.)?ebay\.pl)?\/itm\/(?:[\w%-]+\/)?([1-9]\d{8,14})\/?$/.exec(path)?.[1];
}

// A selected eBay card can have two links, one on the image and one on the title.
export function readEbayCards(root: DocumentFragment): MarketplaceListing[] {
  const cards = root.querySelectorAll('.su-card-container, .s-card:not(:has(.su-card-container)), .s-item');
  const offers: MarketplaceListing[] = [];
  const seen = new Set<string>();
  for (const card of cards.length ? cards : [root]) {
    const titles = card.querySelectorAll('.s-card__title, .s-item__title');
    const amounts = card.querySelectorAll('.s-card__price, .s-item__price');
    if (titles.length !== 1 || amounts.length !== 1) continue;
    if (!(titles[0].compareDocumentPosition(amounts[0]) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
    if (card.querySelector('.s-item__bids, .s-card__bids') ||
        /\b(?:licytacj[aei]|bids?|sponsorowan[eya]|sponsored)\b/i.test(card.textContent ?? '')) continue;
    const id = itemId(titles[0].closest('a[href]'));
    // The title can also contain a clipped announcement about opening a new tab.
    const label = titles[0].querySelector('.su-styled-text.primary') ?? titles[0];
    const title = label.textContent?.replace(/\s+/g, ' ').trim();
    if (!id || seen.has(id) || !title) continue;
    const priceLink = amounts[0].closest('a[href]');
    if (priceLink && itemId(priceLink) !== id) continue;

    const line = amounts[0].textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const [price] = parsePrices(extractOfferPrices(line, 'Shop').join('\n')) ?? [];
    if (price?.currency !== 'PLN') continue;
    const image = Array.from(card.querySelectorAll('a[href] img[src]'))
      .find(img => itemId(img.closest('a')) === id);
    const src = image?.getAttribute('src')?.split(/[?#]/, 1)[0] ?? '';
    const image_url = /^https:\/\/i\.ebayimg\.com\/(?:thumbs\/)?images\/[\w%+./~-]+$/i.test(src) ? src : '';
    seen.add(id);
    offers.push({ ...price, source: 'eBay', title, url: 'https://www.ebay.pl/itm/' + id, image_url, condition: '' });
  }
  return offers;
}
