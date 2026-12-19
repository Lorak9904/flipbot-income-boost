import { PHOTO_BATCH_BYTES, PHOTO_BYTES, PHOTO_PATH, readArchive, SHEET_PATH } from './archive';

export interface SourceFile {
  path: string;
  file: File;
}

export const fromPicker = (files: FileList) =>
  Array.from(files, file => ({ file, path: file.webkitRelativePath || file.name }));

export async function fromDrop(data: DataTransfer): Promise<SourceFile[]> {
  // Read entries while the drop event still grants access. Directory readers return pages.
  const entries = Array.from(data.items, item => item.webkitGetAsEntry?.());
  if (!entries.length || entries.some(entry => !entry)) return fromPicker(data.files);
  const files: SourceFile[] = [];
  let visited = 0;
  async function visit(entry: FileSystemEntry) {
    if (++visited > 300) throw new Error('too_many_files');
    if (entry.name.startsWith('.')) return;
    if (entry.isFile) {
      const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
      files.push({ file, path: entry.fullPath.slice(1) });
    } else {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      while (true) {
        const page = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject));
        if (!page.length) break;
        for (const child of page) await visit(child);
      }
    }
  }
  for (const entry of entries) await visit(entry);
  return files;
}

export async function photoFile(file: File): Promise<File> {
  if (!file.size || file.size > PHOTO_BYTES) throw new Error('photo_size');
  const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const head = String.fromCharCode(...bytes);
  const type = head.startsWith('\xff\xd8\xff') ? 'image/jpeg'
    : head.startsWith('\x89PNG\r\n\x1a\n') ? 'image/png'
    : /^RIFF.{4}WEBP/s.test(head) ? 'image/webp'
    : /^.{4}ftyp(heic|heix|hevc|hevx|mif1|msf1)/s.test(head) ? 'image/heic' : '';
  if (!type) throw new Error('photo_type');
  return file.type === type ? file : new File([file], file.name, { type });
}

export async function unpackSources(sources: SourceFile[], language: string) {
  const pl = language === 'pl';
  const limit = new Error(pl
    ? 'Wybierz do 100 zdjęć, maks. 25 MB na zdjęcie i 150 MB łącznie.'
    : 'Choose up to 100 photos, 25 MB per photo and 150 MB in total.');
  if (sources.length > 300 || sources.reduce((sum, entry) => sum + entry.file.size, 0) > PHOTO_BATCH_BYTES) throw limit;
  const multipleArchives = sources.filter(source => /\.zip$/i.test(source.path)).length > 1;
  let sheet: File | undefined;
  const photos: SourceFile[] = [];
  const paths = new Set<string>();
  let total = 0;
  let skipped = 0;
  const add = async ({ file, path }: SourceFile) => {
    total += file.size;
    if (total > PHOTO_BATCH_BYTES) throw limit;
    if (SHEET_PATH.test(path)) {
      if (sheet) throw new Error(pl ? 'Wybierz jeden arkusz na raz.' : 'Choose one spreadsheet at a time.');
      sheet = file;
    } else if (PHOTO_PATH.test(path)) {
      if (file.size > PHOTO_BYTES || photos.length >= 100) throw limit;
      if (path.includes('/') && paths.has(path)) throw new Error(pl
        ? 'Ścieżki zdjęć się powtarzają. Sprawdź nazwy folderów.' : 'Duplicate photo paths. Check the folder names.');
      paths.add(path);
      try {
        photos.push({ path, file: await photoFile(file) });
      } catch {
        throw new Error((pl ? 'Sprawdź plik zdjęcia ' : 'Check the image file ') + file.name);
      }
    } else skipped++;
  };
  for (const source of sources) {
    if (/(^|\/)\./.test(source.path)) continue;
    if (!/\.zip$/i.test(source.path)) {
      await add(source);
      continue;
    }
    const archive = await readArchive(source.file, 'photos').catch(() => {
      throw new Error(pl ? 'Sprawdź archiwum ZIP i jego rozmiar.' : 'Check the ZIP contents and size.');
    });
    for (const [name, bytes] of archive) {
      const path = multipleArchives ? source.path + '/' + name : name;
      await add({ path, file: new File([bytes.slice().buffer], name.split('/').pop()!) });
    }
  }
  if (!photos.length && !sheet) throw new Error(pl
    ? 'Wybierz zdjęcia, ZIP, CSV, XLSX lub JSON.' : 'Choose photos, ZIP, CSV, XLSX or JSON.');
  return { photos, sheet, skipped };
}
