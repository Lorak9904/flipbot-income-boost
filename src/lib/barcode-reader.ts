import { BarcodeFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatOneDReader, RGBLuminanceSource } from '@zxing/library';

const formats = [BarcodeFormat.EAN_8, BarcodeFormat.EAN_13, BarcodeFormat.UPC_A, BarcodeFormat.ITF];
const hints = new Map([[DecodeHintType.POSSIBLE_FORMATS, formats]]);

// Decode locally, bounding the frame size for phones without BarcodeDetector.
export async function readBarcode(source: File | HTMLVideoElement): Promise<string> {
  const frame = source instanceof File ? await createImageBitmap(source) : source;
  const canvas = document.createElement('canvas');
  try {
    const width = frame instanceof HTMLVideoElement ? frame.videoWidth : frame.width;
    const height = frame instanceof HTMLVideoElement ? frame.videoHeight : frame.height;
    const scale = Math.min(1, 1440 / Math.max(width, height));
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext('2d');
    if (!context || !canvas.width || !canvas.height) return '';
    context.drawImage(frame, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const luminance = new RGBLuminanceSource(new Int32Array(pixels.data.buffer), canvas.width, canvas.height);
    const bitmap = new BinaryBitmap(new HybridBinarizer(luminance));
    return new MultiFormatOneDReader(hints).decode(bitmap, hints).getText();
  } finally {
    if (frame instanceof ImageBitmap) frame.close();
  }
}
