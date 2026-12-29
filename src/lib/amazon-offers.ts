import type { MarketplaceListing } from '@/lib/api/marketplace-listings';
import { extractOfferPrices, parsePrices } from './price-comparisons';

function productId(link: Element | null) {
  const path = link?.getAttribute('href')?.split(/[?#]/, 1)[0] ?? '';
  return /^(?:https:\/\/(?:www\.)?amazon\.pl)?\/(?:(?:[\w%-]+\/)?dp|gp\/product)\/([A-Z0-9]{10})(?:\/ref=[\w-]+)?\/?$/.exec(path)?.[1];
}

function amazonPrice(price: Element) {
  // The screen reader label already combines the separated whole and fractional digits.
  let text = price.querySelector('.a-offscreen')?.textContent;
  if (!text) {
    const whole = price.querySelector('.a-price-whole')?.textContent?.trim().replace(/[,.]$/, '');
    const fraction = price.querySelector('.a-price-fraction')?.textContent?.trim();
    const unit = price.querySelector('.a-price-symbol')?.textContent?.trim();
    if (!whole || !fraction || !/^\d{2}$/.test(fraction) || !unit) return;
    text = `${whole},${fraction} ${unit}`;
  }
  const [amount] = parsePrices(extractOfferPrices(text.replace(/\s+/g, ' '), 'Amazon').join('\n')) ?? [];
  return amount?.currency === 'PLN' ? amount : undefined;
}

// Operate only on a detached clipboard fragment, including a selection inside one result.
export function readAmazonCards(root: DocumentFragment): MarketplaceListing[] {
  const cards = root.querySelectorAll('[data-component-type="s-search-result"], .s-result-item[data-asin], [role="listitem"][data-asin]');
  const offers: MarketplaceListing[] = [];
  const seen = new Set<string>();
  for (const card of cards.length ? cards : [root]) {
    if (card instanceof Element && card.classList.contains('AdHolder')) continue;
    if (card.querySelector(
      '.puis-sponsored-label-text, .s-sponsored-label-info-icon, [data-component-type="sp-sponsored-result"], a[href*="/sspa/click"]',
    )) continue;
    const titles = card.querySelectorAll('h2 a[href], a[href] h2');
    const prices = (card.querySelector('[data-cy="price-recipe"]') ?? card)
      .querySelectorAll('.a-price:not(.a-text-price):not([data-a-strike="true"])');
    if (titles.length !== 1 || prices.length !== 1) continue;
    if (!(titles[0].compareDocumentPosition(prices[0]) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;

    const asin = productId(titles[0].closest('a[href]'));
    if (!asin || seen.has(asin) || (card instanceof Element && card.getAttribute('data-asin') !== asin)) continue;
    const priceLink = prices[0].closest('a[href]');
    if (priceLink && productId(priceLink) !== asin) continue;
    const title = titles[0].textContent?.replace(/\s+/g, ' ').trim();
    const label = titles[0].closest('[data-cy="title-recipe"]')?.textContent?.trim() || title;
    const price = amazonPrice(prices[0]);
    if (!title || /^(?:sponsored|sponsorowan[eya])\b/i.test(label) || !price) continue;

    const image = Array.from(card.querySelectorAll('img.s-image[src]'))
      .find(img => productId(img.closest('a')) === asin);
    const src = image?.getAttribute('src')?.split(/[?#]/, 1)[0] ?? '';
    const image_url = /^https:\/\/m\.media-amazon\.com\/images\/(?:W\/[\w-]+\/images\/)?I\/[\w%+.-]+\.(?:jpg|jpeg|png|webp)$/i.test(src) ? src : '';
    seen.add(asin);
    offers.push({ ...price, title, url: 'https://www.amazon.pl/dp/' + asin, image_url, condition: '' });
  }
  return offers;
}
