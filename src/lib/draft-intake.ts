import type { ItemImage } from '@/types/item';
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
};

export function newIntakeRow(currency: string): IntakeRow {
  return { id: crypto.randomUUID(), images: [], title: '', description: '', price: '', currency, selected: true, state: 'draft' };
}

export function startIntakeFromItem(snapshot: AddItemFormSnapshot): IntakeRow[] {
  return [
    { ...newIntakeRow(snapshot.currency), title: snapshot.title, price: snapshot.expectedPrice, images: persistableImages(snapshot.images) },
    newIntakeRow(snapshot.currency),
  ];
}

export function hasIntakeWork(rows: IntakeRow[]): boolean {
  return rows.length > 1 || rows.some(row => row.images.length > 0 || row.title.trim()
    || row.description.trim() || row.price.trim() || row.state !== 'draft');
}

export function intakePayload(row: IntakeRow): DraftIntakeInput {
  return {
    id: row.id, images: row.images.map(image => image.url), title: row.title,
    description: row.description, price: row.price.trim() || null, currency: row.currency,
  };
}

export function canSubmitIntakeRow(row: IntakeRow): boolean {
  return row.selected && row.state !== 'saved' && row.state !== 'conflict'
    && row.images.length > 0 && row.images.every(image => image.isUploaded && !image.isUploading && !image.isCompressing);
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
      || row.images.some(image => !image || typeof image.url !== 'string')
      || (row.state === 'saved' && row.draftId !== row.id)
      || ['title', 'description', 'price', 'currency'].some(key => typeof row[key] !== 'string')
      || !['draft', 'saving', 'saved', 'invalid', 'unknown', 'conflict'].includes(row.state))) return [];
    return rows.map(row => ({ ...row, state: row.state === 'saving' ? 'unknown' : row.state }));
  } catch {
    return [];
  }
}
