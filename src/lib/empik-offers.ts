import type { MarketplaceListing } from '@/lib/api/marketplace-listings';
import { extractOfferPrices, parsePrices } from './price-comparisons';

function productUrl(link: Element | null) {
  const raw = link?.getAttribute('href') ?? '';
  if (/[?&]sponsored=true(?:[&#]|$)/i.test(raw)) return '';
  const href = raw.split(/[?#]/, 1)[0].replace(/%2c/ig, ',');
  const path = /^(?:https:\/\/www\.empik\.com)?(\/[\w-]+,p\d{6,12},[\w-]+-p)$/.exec(href)?.[1];
  return path ? 'https://www.empik.com' + path : '';
}

// Empik search selections put the price and optional star rating before the linked heading.
// Never borrow a price from a sibling result or from shipping below the title.
export function readEmpikCards(root: DocumentFragment): MarketplaceListing[] {
  const offers: MarketplaceListing[] = [];
  const seen = new Set<string>();
  // The product photo is often a sibling of the entire price and title block.
  const photos = new Map<string, string>();
  for (const image of root.querySelectorAll('a[href] img[src]')) {
    const url = productUrl(image.closest('a'));
    const src = image.getAttribute('src')?.split(/[?#]/, 1)[0] ?? '';
    if (url && /^https:\/\/ecsmedia\.pl\/[\w%./-]+$/.test(src)) photos.set(url, src);
  }
  const headings = Array.from(root.querySelectorAll('h2'));
  for (const [index, heading] of headings.entries()) {
    const url = productUrl(heading.querySelector('a[href]') ?? heading.closest('a[href]'));
    const title = heading.textContent?.replace(/\s+/g, ' ').trim();
    if (!url || !title || seen.has(url)) continue;

    const before = heading.ownerDocument.createRange();
    let card = heading.parentNode;
    for (let depth = 0; card && depth < 8; depth++, card = card.parentNode) {
      if (card.contains(headings[index - 1] ?? null) || card.contains(headings[index + 1] ?? null)) break;
      before.selectNodeContents(card);
      before.setEndBefore(heading);
      const line = before.toString().replace(/\s+/g, ' ').trim();
      if (!/(?:zł|PLN)/i.test(line)) continue;
      if (card.querySelector('del, s') || /produkt niedostępny/i.test(card.textContent ?? '')) break;
      const amount = line.replace(/^outlet\s*/i, '').replace(/(zł|PLN)\s*[0-5](?:[,.]\d)?$/i, '$1');
      const [price] = parsePrices(extractOfferPrices(amount, 'Shop').join('\n')) ?? [];
      if (price?.currency !== 'PLN') break;

      const links = Array.from(card.querySelectorAll('a[href]')).filter(productUrl);
      if (links.some(link => productUrl(link) !== url)) break;
      const condition = /^outlet/i.test(line) ? 'Outlet' : '';
      seen.add(url);
      offers.push({ ...price, source: 'Empik', title, url, image_url: photos.get(url) ?? '', condition });
      break;
    }
  }
  return offers;
}
