import { prepareListingPhoto, uploadListingPhoto } from '@/lib/api/listing-photos';
import { newIntakeRow } from '@/lib/draft-intake';
import type { ImportItem } from './prepare';

// Reuse completed uploads on retry. Keep only a few full-size decodes in memory.
export async function uploadItems(items: ImportItem[], uploaded: Map<File, string>, progress: (count: number) => void) {
  const files = [...new Set(items.flatMap(item => item.files))];
  const pending = files.filter(file => !uploaded.has(file));
  let count = files.length - pending.length;
  progress(count);
  for (let i = 0; i < pending.length; i += 3) {
    const results = await Promise.allSettled(pending.slice(i, i + 3).map(async file => {
      const prepared = await prepareListingPhoto(file);
      const url = await uploadListingPhoto(prepared);
      uploaded.set(file, url);
      progress(++count);
    }));
    if (results.some(result => result.status === 'rejected')) throw new Error('upload_failed');
  }
  return items.map(({ files, currency, title, description, price, key, sku, price_review, warnings, fieldWarnings }) => ({
    ...newIntakeRow(currency), title, description, price, sku, price_review, sourceLabel: key === sku ? '' : key,
    fieldWarnings, warnings: warnings.filter(warning => !Object.values(fieldWarnings ?? {}).includes(warning)),
    images: files.map(file => ({ id: crypto.randomUUID(), url: uploaded.get(file)!, isUploaded: true })),
  }));
}
