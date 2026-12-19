import { normalizeCurrency } from '@/lib/currency';
import { hasIntakeWork, readIntakeSession } from '@/lib/draft-intake';
import { persistListingEditorDraft, readListingEditorDraft } from '@/lib/listing-editor-draft';

const storageKey = 'flipit:price-check-draft:v1';
const lifetime = 15 * 60 * 1000;

export function validDraftPrice(value: string) {
  return /^\d{1,8}(?:[.,]\d{1,2})?$/.test(value) && Number(value.replace(',', '.')) > 0;
}

export function stageCheckedPrice(
  title: string, price: string, currency: string, userId?: string | number,
): string | null {
  if (!validDraftPrice(price) || !normalizeCurrency(currency) || title.length > 255) return null;
  try {
    const id = crypto.randomUUID();
    sessionStorage.setItem(storageKey, JSON.stringify({
      id, owner: userId ?? null, expires: Date.now() + lifetime,
      title: title.trim(), price: price.replace(',', '.'), currency,
    }));
    return id;
  } catch {
    return null;
  }
}

// Only an explicit return to the new listing route may claim this tab's pending price.
export function applyCheckedPrice(id: string, userId: string | number): 'applied' | 'conflict' | 'unavailable' {
  try {
    const pending = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
    if (!pending || pending.id !== id) return 'unavailable';
    sessionStorage.removeItem(storageKey);

    const { owner, expires, title, price, currency } = pending;
    if ((owner !== null && owner !== userId) || !Number.isFinite(expires) || expires <= Date.now()
      || typeof title !== 'string' || title.length > 255 || typeof price !== 'string' || !validDraftPrice(price)
      || typeof currency !== 'string' || !normalizeCurrency(currency)) return 'unavailable';

    const saved = readListingEditorDraft(userId);
    if (saved?.kind === 'review' || saved?.data.title || saved?.data.expectedPrice
      || saved?.data.images.length || saved?.data.generateEnhancedImage
      || hasIntakeWork(readIntakeSession(userId))) return 'conflict';

    persistListingEditorDraft(userId, {
      version: 1,
      kind: 'add',
      data: { title, expectedPrice: price, currency, images: [], generateEnhancedImage: false },
    });
    const draft = readListingEditorDraft(userId);
    return draft?.kind === 'add' && draft.data.expectedPrice === price ? 'applied' : 'unavailable';
  } catch {
    return 'unavailable';
  }
}
