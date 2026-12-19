import { normalizeGtin } from '@/lib/price-checker';

type Scanner = new () => { detect(image: File): Promise<Array<{ rawValue: string; format: string }>> };
const BarcodeDetector = (globalThis as typeof globalThis & { BarcodeDetector?: Scanner }).BarcodeDetector;
export const canScanBarcode = Boolean(BarcodeDetector);

export async function scanGtin(file: File): Promise<string | null> {
  if (!BarcodeDetector || file.size > 10 * 1024 * 1024) return null;
  try {
    const codes = await new BarcodeDetector().detect(file);
    const values = new Set(codes.filter(code => ['ean_8', 'ean_13', 'upc_a', 'itf'].includes(code.format))
      .map(code => normalizeGtin(code.rawValue)).filter(Boolean));
    return values.size === 1 ? [...values][0] : null;
  } catch {
    return null;
  }
}
