import type { MarketplaceListing } from '@/lib/api/marketplace-listings';
import { extractOfferPrices, parsePrices } from './price-comparisons';

export type AllegroOffer = {
  source: 'Allegro';
  currency: 'PLN';
  title: string;
  url: string;
  price: string;
};

const adPath = 'https://allegro.pl/events/clicks';

function offerUrl(link: Element | null) {
  const [href, query] = (link?.getAttribute('href') ?? '').split('#', 1)[0].split('?', 2);
  if (href === adPath) {
    // Keep only a single direct Allegro offer ID. Never follow a click tracker.
    const targets = new URLSearchParams(query).getAll('redirect');
    const id = targets.length === 1 && /^https:\/\/allegro\.pl\/oferta\/([1-9]\d{7,13})\/?(?:\?|$)/.exec(targets[0])?.[1];
    return id ? 'https://allegro.pl/oferta/' + id : '';
  }
  const path = /^(?:https:\/\/(?:www\.)?allegro\.pl)?(\/(?:produkt|oferta)\/[\w%-]+)\/?$/.exec(href)?.[1];
  if (!path || /%(?:2e|2f|5c)/i.test(path)) return '';
  // A product can have several sellers. Preserve the selected offer, discard tracking.
  const id = path.startsWith('/produkt/') && new URLSearchParams(query).get('offerId');
  return 'https://allegro.pl' + path + (id && /^[1-9]\d{7,13}$/.test(id) ? '?offerId=' + id : '');
}

function photoUrl(card: Element | DocumentFragment, url: string, title: string) {
  const images = card.querySelectorAll('img[src], img[data-src]');
  for (const img of images) {
    const link = img.closest('a[href]');
    const alt = img.getAttribute('alt')?.trim();
    const onlyPhoto = card.nodeType === Node.ELEMENT_NODE && images.length === 1 && !alt;
    if (link ? offerUrl(link) !== url : !onlyPhoto && alt !== title) continue;
    for (const attribute of ['src', 'data-src']) {
      const src = img.getAttribute(attribute)?.split(/[?#]/, 1)[0] ?? '';
      if (/^https:\/\/a\.allegroimg\.com\/[\w%./-]+$/.test(src)) return src;
    }
  }
  return '';
}

export function readAllegroCards(root: DocumentFragment): MarketplaceListing[] {
  const cards = root.querySelectorAll('article');
  const offers: MarketplaceListing[] = [];
  const seen = new Set<string>();
  for (const card of cards.length ? cards : [root]) {
    const links = card.querySelectorAll('h2 a[href]');
    const prices = card.querySelectorAll('p[aria-label$="aktualna cena" i]');
    if (links.length !== 1 || prices.length !== 1) continue;
    // A clipped selection may include the price from the preceding article.
    if (card === root && !(links[0].compareDocumentPosition(prices[0]) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
    const title = links[0].textContent?.replace(/\s+/g, ' ').trim();
    const url = offerUrl(links[0]);
    if (!title || !url || seen.has(url)) continue;
    const label = prices[0].getAttribute('aria-label')?.replace(/\s+/g, ' ').replace(/ aktualna cena$/i, '') ?? '';
    const [price] = parsePrices(extractOfferPrices(label, 'Allegro').join('\n')) ?? [];
    if (price?.currency !== 'PLN') continue;
    seen.add(url);
    const sponsored = links[0].getAttribute('href')?.startsWith(adPath + '?');
    offers.push({ ...price, title, url, image_url: photoUrl(card, url, title), condition: '',
      ...(sponsored && { sponsored: true }) });
  }
  return offers;
}

export function parseAllegroOffers(html: string): AllegroOffer[] {
  // Keep the entire document inert. Only text and validated links leave the template.
  const template = document.createElement('template');
  template.innerHTML = html;
  return readAllegroCards(template.content).filter(row => !row.sponsored).map(({ title, url, price }) => ({
    title, url, price, source: 'Allegro', currency: 'PLN',
  }));
}
