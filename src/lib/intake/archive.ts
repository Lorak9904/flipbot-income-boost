import { Unzip, UnzipInflate } from 'fflate';

export const PHOTO_BATCH_BYTES = 150 * 1024 * 1024;
export const PHOTO_BYTES = 25 * 1024 * 1024;
export const PHOTO_PATH = /\.(jpe?g|png|webp|heic|heif)$/i;
export const SHEET_PATH = /\.(csv|tsv|json|xlsx)$/i;

// Consume small chunks and count actual output, including entries without a declared size.
export async function readArchive(file: File, kind: 'photos' | 'workbook'): Promise<Map<string, Uint8Array>> {
  const workbook = kind === 'workbook';
  const limit = workbook ? 12 * 1024 * 1024 : PHOTO_BATCH_BYTES;
  const entryLimit = workbook ? limit : PHOTO_BYTES;
  const entries = new Map<string, Uint8Array>();
  let total = 0;
  let count = 0;
  let pending = 0;
  if (!file.size || file.size > limit) throw new Error('archive_size');

  const stream = new Unzip(entry => {
    const path = entry.name.replace(/\\/g, '/');
    if (workbook && /vbaProject\.bin$/i.test(path)) throw new Error('invalid_workbook');
    if (++count > 300 || path.length > 512 || path.startsWith('/') || path.includes('\0')
      || path.split('/').includes('..') || /^[a-z]:/i.test(path)) throw new Error('invalid_archive');
    if (path.endsWith('/') || /(^|\/)(\.|__MACOSX\/)/.test(path)) return;
    if (workbook ? !/\.(xml|rels)$/i.test(path) : !PHOTO_PATH.test(path) && !SHEET_PATH.test(path)) return;
    if (entries.has(path) || (entry.originalSize ?? 0) > entryLimit) throw new Error('invalid_entry');
    const chunks: Uint8Array[] = [];
    let size = 0;
    pending++;
    entry.ondata = (error, data, final) => {
      if (error) throw error;
      size += data.length;
      total += data.length;
      if (size > entryLimit || total > limit) throw new Error('archive_size');
      chunks.push(data);
      if (!final) return;
      if (entry.originalSize !== undefined && entry.originalSize !== size) throw new Error('invalid_entry');
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
      }
      entries.set(path, bytes);
      pending--;
    };
    entry.start();
  });
  stream.register(UnzipInflate);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const step = 8192;
  for (let i = 0; i < bytes.length; i += step) {
    stream.push(bytes.subarray(i, i + step), i + step >= bytes.length);
  }
  if (pending || !entries.size) throw new Error('empty_or_incomplete_archive');
  return entries;
}
