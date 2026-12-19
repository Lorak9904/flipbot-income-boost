import { normalizeGtin } from '@/lib/price-checker';

type Source = File | HTMLVideoElement;
type DetectedCode = { rawValue: string; format: string };
type Scanner = new () => { detect(image: Source): Promise<DetectedCode[]> };
const BarcodeDetector = (globalThis as typeof globalThis & { BarcodeDetector?: Scanner }).BarcodeDetector;
export const canScanBarcode = Boolean(BarcodeDetector) || typeof createImageBitmap === 'function';

async function detectNative(source: Source): Promise<DetectedCode[] | null> {
  if (!BarcodeDetector) return null;
  try {
    return await new BarcodeDetector().detect(source);
  } catch {
    return null;
  }
}

export async function scanGtin(source: Source): Promise<string | null> {
  if (source instanceof File && (!source.type.startsWith('image/') || source.size > 10 * 1024 * 1024)) return null;
  try {
    const codes = await detectNative(source);
    if (codes) {
      const values = new Set(codes.filter(code => ['ean_8', 'ean_13', 'upc_a', 'itf'].includes(code.format))
        .map(code => normalizeGtin(code.rawValue)).filter(Boolean));
      if (values.size) return values.size === 1 ? [...values][0] : null;
      if (source instanceof HTMLVideoElement) return null;
    }
    const { readBarcode } = await import('./barcode-reader');
    return normalizeGtin(await readBarcode(source));
  } catch {
    return null;
  }
}
