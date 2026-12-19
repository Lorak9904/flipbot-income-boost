import type { ItemImage, SupplierPriceReview } from '@/types/item';
import type { DraftIntakeInput, DraftIntakeResult } from '@/lib/api/draft-intake';
import { persistableImages, type AddItemFormSnapshot } from '@/lib/listing-editor-draft';

export const MAX_INTAKE_ITEMS = 10;
export type IntakeRow = Omit<DraftIntakeInput, 'images' | 'price'> & {
  images: ItemImage[];
  price: string;
  selected: boolean;
  state: 'draft' | 'saving' | 'saved' | 'invalid' | 'unknown' | 'conflict';
  draftId?: string;
  existing?: boolean;
  invalidFields?: string[];
  sourceLabel?: string;
  warnings?: string[];
  fieldWarnings?: Partial<Record<'price' | 'title' | 'description' | 'currency', string>>;
  interruptedUpload?: boolean;
};

export function supplierPriceWarning(review: SupplierPriceReview, language: string) {
  return (language === 'pl' ? 'Cena może być nieaktualna. Sprawdź ją u źródła.' : 'Price may be out of date. Check the source.')
    + (review.as_of ? ' (' + review.as_of + ')' : '');
}

export function newIntakeRow(currency: string): IntakeRow {
  return { id: crypto.randomUUID(), images: [], title: '', description: '', price: '', currency, selected: true, state: 'draft' };
}

export function startIntakeFromItem(snapshot: AddItemFormSnapshot, imported?: IntakeRow[]): IntakeRow[] {
  const current = {
    ...newIntakeRow(snapshot.currency), title: snapshot.title, price: snapshot.expectedPrice,
    images: persistableImages(snapshot.images),
  };
  if (!imported) return [current, newIntakeRow(snapshot.currency)];
  return hasIntakeWork([current]) ? [current, ...imported] : imported;
}

export function hasIntakeWork(rows: IntakeRow[]): boolean {
  return rows.length > 1 || rows.some(row => row.images.length > 0 || row.title.trim()
    || row.description.trim() || row.sku?.trim() || row.price.trim() || row.sourceLabel || row.warnings?.length
    || row.interruptedUpload || row.state !== 'draft');
}

export function intakePayload(row: IntakeRow): DraftIntakeInput {
  return {
    id: row.id, images: row.images.map(image => image.url), title: row.title,
    description: row.description, price: row.price.trim().replace(',', '.') || null, currency: row.currency,
    ...(row.sku?.trim() && { sku: row.sku.trim() }),
    ...(row.price_review && { price_review: row.price_review }),
  };
}

export function intakeBlocker(row: IntakeRow) {
  if (row.state === 'conflict' || row.state === 'invalid') return row.state;
  if (row.images.some(image => image.isUploading || image.isCompressing)) return 'uploading';
  if (row.images.some(image => !image.isUploaded || !image.url || image.url.startsWith('blob:'))) return 'failed';
  if (row.interruptedUpload) return 'interrupted';
  if (!row.images.length && !row.title.trim() && !row.description.trim() && !row.sku?.trim()) return 'empty';
  if (row.title.length > 255 || row.description.length > 10000 || (row.sku?.length ?? 0) > 128) return 'length';
  if (row.price.trim() && !/^\d{1,10}([.,]\d{1,2})?$/.test(row.price.trim())) return 'badPrice';
  return null;
}

export function canSubmitIntakeRow(row: IntakeRow): boolean {
  return row.selected && row.state !== 'saved' && row.state !== 'saving' && !intakeBlocker(row);
}

export function editIntakeRow(row: IntakeRow, change: Partial<IntakeRow>): IntakeRow {
  if (row.state === 'unknown' || row.state === 'conflict' || row.state === 'saved') return row;
  const fieldWarnings = { ...row.fieldWarnings };
  for (const key of Object.keys(change)) delete fieldWarnings[key];
  if (row.price_review && change.currency !== undefined) delete fieldWarnings.price;
  return {
    ...row, ...change, fieldWarnings, state: 'draft', invalidFields: undefined,
    price_review: change.price !== undefined || change.currency !== undefined ? undefined : row.price_review,
    interruptedUpload: change.images ? false : change.interruptedUpload ?? row.interruptedUpload,
  };
}

export function applyIntakeResult(row: IntakeRow, result?: DraftIntakeResult): IntakeRow {
  if (result && (result.status === 'created' || result.status === 'existing') && result.draft_id === row.id) {
    return { ...row, state: 'saved', selected: false, draftId: result.draft_id, existing: result.status === 'existing' };
  }
  if (result?.status === 'invalid') return { ...row, state: 'invalid', invalidFields: Object.keys(result.errors || {}) };
  if (result?.status === 'conflict') return { ...row, state: 'conflict' };
  return { ...row, state: 'unknown' };
}

const storageKey = (userId: string | number) => `flipit:draft-intake:v1:${userId}`;

export function saveIntakeSession(userId: string | number, rows: IntakeRow[]): boolean {
  try {
    sessionStorage.setItem(storageKey(userId), JSON.stringify(rows.map(row => ({
      ...row, images: persistableImages(row.images).map(image => ({ ...image, preview: image.url })),
      interruptedUpload: !!row.interruptedUpload || row.images.some(image => !image.isUploaded),
    }))));
    return true;
  } catch {
    return false;
  }
}

export function readIntakeSession(userId: string | number): IntakeRow[] {
  try {
    const rows = JSON.parse(sessionStorage.getItem(storageKey(userId)) || '[]') as IntakeRow[];
    if (!Array.isArray(rows) || rows.length > MAX_INTAKE_ITEMS || rows.some(row =>
      !row || typeof row.id !== 'string' || !Array.isArray(row.images)
      || (row.sku !== undefined && typeof row.sku !== 'string')
      || (row.price_review && row.price_review.as_of !== null && typeof row.price_review.as_of !== 'string')
      || (row.fieldWarnings && Object.values(row.fieldWarnings).some(value => typeof value !== 'string'))
      || (row.sourceLabel !== undefined && typeof row.sourceLabel !== 'string')
      || (row.warnings !== undefined && (!Array.isArray(row.warnings) || row.warnings.some(w => typeof w !== 'string')))
      || row.images.some(image => !image || typeof image.url !== 'string')
      || (row.state === 'saved' && row.draftId !== row.id)
      || ['title', 'description', 'price', 'currency'].some(key => typeof row[key] !== 'string')
      || !['draft', 'saving', 'saved', 'invalid', 'unknown', 'conflict'].includes(row.state))) return [];
    return rows.map(row => ({ ...row, state: row.state === 'saving' ? 'unknown' : row.state }));
  } catch {
    return [];
  }
}

export const INTAKE_EDIT_SAVED = 'flipit:intake-edit-saved';

export function updateSavedIntakeRow(
  userId: string | number,
  draftId: string,
  data: Pick<IntakeRow, 'title' | 'description' | 'price' | 'currency' | 'images' | 'price_review'>,
) {
  const rows = readIntakeSession(userId);
  const saved = rows.find(row => row.draftId === draftId && row.state === 'saved');
  if (!saved) return;
  const { title, description, price, currency, images, price_review } = data;
  Object.assign(saved, { title, description, price, currency, images, price_review, fieldWarnings: {}, existing: false });
  if (saveIntakeSession(userId, rows) && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(INTAKE_EDIT_SAVED, { detail: { userId, draftId } }));
  }
}
