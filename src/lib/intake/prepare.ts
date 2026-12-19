import { PHOTO_BATCH_BYTES, PHOTO_BYTES } from './archive';
import { fetchSource } from './feed';
import { photoFile, unpackSources, type SourceFile } from './files';
import { groupLoosePhotos } from './group-photos';
import { readSheet, type SheetItem } from './sheet';

export interface ImportItem extends Omit<SheetItem, 'photos'> {
  files: File[];
  links: string[];
}

export function emptyItem(currency: string): ImportItem {
  return { title: '', description: '', price: '', currency, files: [], key: '', links: [], warnings: [] };
}

const folderOf = (path: string) => path.substring(0, path.lastIndexOf('/'));
const matches = (path: string, key: string) => path === key || path.endsWith('/' + key);

export async function prepareItems(sources: SourceFile[], currency: string, language: string) {
  const { sheet, photos, skipped } = await unpackSources(sources, language);
  const items: ImportItem[] = [];
  const assigned = new Set<File>();
  const pl = language === 'pl';
  const folders = new Map<string, File[]>();
  for (const { path, file } of photos) {
    const folder = folderOf(path);
    if (!folders.has(folder)) folders.set(folder, []);
    folders.get(folder)!.push(file);
  }

  if (sheet) {
    const rows = await readSheet(sheet, currency, language);
    for (const { photos: refs, ...row } of rows) {
      const item: ImportItem = { ...row, files: [], links: [] };
      const ambiguous = pl ? 'Sprawdź przypisanie zdjęć.' : 'Check photo assignment.';
      for (const ref of refs) {
        if (/^https:\/\//i.test(ref)) {
          item.links.push(ref);
          continue;
        }
        // Never use the first basename match across two different units.
        const candidates = photos.filter(photo => matches(photo.path, ref));
        const found = row.key && !ref.includes('/')
          ? candidates.filter(photo => photo.path === ref || matches(folderOf(photo.path), row.key))
          : candidates;
        if (found.length === 1 && !assigned.has(found[0].file)) {
          item.files.push(found[0].file);
          assigned.add(found[0].file);
        } else if (!item.warnings.includes(ambiguous)) item.warnings.push(ambiguous);
      }
      if (!refs.length && row.key) {
        const paths = [...folders.keys()].filter(folder => matches(folder, row.key));
        if (paths.length === 1 && rows.filter(other => other.key === row.key).length === 1) {
          const files = folders.get(paths[0])!;
          if (files.every(file => !assigned.has(file))) {
            item.files = files;
            files.forEach(file => assigned.add(file));
          } else item.warnings.push(ambiguous);
        } else if (paths.length) item.warnings.push(ambiguous);
      }
      items.push(item);
    }
  }

  for (const [path, files] of folders) {
    const remaining = files.filter(file => !assigned.has(file));
    if (!remaining.length) continue;
    if (path) {
      items.push({ ...emptyItem(currency), key: path, files: remaining });
    } else {
      for (const group of await groupLoosePhotos(remaining)) items.push({ ...emptyItem(currency), files: group });
    }
  }
  return { items, skipped };
}

export async function loadLinkedPhotos(items: ImportItem[], language: string) {
  const loaded = new Map<string, File>();
  const local = items.flatMap(item => item.files);
  let bytes = local.reduce((sum, file) => sum + file.size, 0);
  const result: ImportItem[] = [];
  for (const item of items) {
    const files = [...item.files];
    for (const link of item.links) {
      if (!loaded.has(link)) {
        const file = await fetchSource(link, Math.min(PHOTO_BYTES, PHOTO_BATCH_BYTES - bytes), language);
        const image = await photoFile(file).catch(() => {
          throw new Error(language === 'pl' ? 'Nieprawidłowy format zdjęcia.' : 'A linked photo has an invalid format.');
        });
        loaded.set(link, image);
        bytes += image.size;
      }
      files.push(loaded.get(link)!);
    }
    result.push({ ...item, files, links: [] });
  }
  return result;
}

export function movePhoto(items: ImportItem[], source: number, index: number, destination: number) {
  const from = items[source];
  const next = items.map(item => ({ ...item, files: [...item.files] }));
  const [file] = next[source].files.splice(index, 1);
  if (destination === items.length) next.push(emptyItem(from.currency));
  if (destination >= 0) next[destination].files.push(file);
  if (!next[source].files.length && !from.title && !from.key && !from.description && !from.price
    && !from.links.length && !from.warnings.length) next.splice(source, 1);
  return next;
}
