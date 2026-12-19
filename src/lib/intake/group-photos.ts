const MAX_PHOTOS = 10;
const PREVIEW_SIZE = 16;
const CAMERA_NAME = /^(?:_?dsc[nf]?|img|pxl|image|photo|picture|zdj[eę]cie|screenshot|whatsapp image)(?:\d|[._ (-]|$)/;

async function preview(file: File): Promise<Uint8ClampedArray | null> {
  let bitmap: ImageBitmap | undefined;
  try {
    bitmap = await createImageBitmap(file, { resizeWidth: PREVIEW_SIZE, resizeHeight: PREVIEW_SIZE });
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PREVIEW_SIZE;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(bitmap, 0, 0, PREVIEW_SIZE, PREVIEW_SIZE);
    return context.getImageData(0, 0, PREVIEW_SIZE, PREVIEW_SIZE).data;
  } catch {
    // An unsupported format can still be handled by the uploader.
    return null;
  } finally {
    bitmap?.close();
  }
}

function looksSimilar(first: Uint8ClampedArray, next: Uint8ClampedArray): boolean {
  let squaredError = 0;
  let changedPixels = 0;
  for (let i = 0; i < first.length; i += 4) {
    const error = (first[i] - next[i]) ** 2
      + (first[i + 1] - next[i + 1]) ** 2
      + (first[i + 2] - next[i + 2]) ** 2;
    squaredError += error;
    // A small but pronounced change can be hidden by a shared backdrop.
    if (error > 3 * 65 ** 2) changedPixels++;
  }
  return changedPixels <= 3 && squaredError < PREVIEW_SIZE ** 2 * 3 * 22 ** 2;
}

export async function groupLoosePhotos(files: File[]): Promise<File[][]> {
  if (files.length < 2) return files.map(file => [file]);
  const groups: File[][] = [];
  const named = new Map<string, File[]>();
  let firstPreview: Uint8ClampedArray | null = null;

  for (const file of files) {
    const stem = file.name.replace(/\.[^.]+$/, '').trim().toLowerCase();
    if (/\p{L}/u.test(stem) && !CAMERA_NAME.test(stem)) {
      firstPreview = null;
      const match = stem.match(/^(.+?)[._ -]+\d{1,3}$/);
      const group = match && named.get(match[1]);
      if (group && group.length < MAX_PHOTOS) {
        group.push(file);
      } else {
        const photos = [file];
        groups.push(photos);
        if (match) named.set(match[1], photos);
      }
      continue;
    }

    // Compare consecutive camera shots with the first to avoid gradual drift.
    // Decode one file at a time to bound memory on phones.
    const pixels = await preview(file);
    const last = groups[groups.length - 1];
    if (firstPreview && pixels && last.length < MAX_PHOTOS && looksSimilar(firstPreview, pixels)) {
      last.push(file);
    } else {
      groups.push([file]);
      firstPreview = pixels;
    }
  }
  return groups;
}
