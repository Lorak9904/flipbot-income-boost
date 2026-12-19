import axios from "axios";
import imageCompression from "browser-image-compression";
import heic2any from "heic2any";

// Public base for served images (configure via VITE_IMAGES_BASE_URL)
const PUBLIC_IMAGES_BASE = import.meta.env.VITE_IMAGES_BASE_URL || 'https://images.myflipit.live/';
const MARKETPLACE_SAFE_MAX_BYTES = 4_500_000;
const MARKETPLACE_TARGET_LONG_EDGE = 2560;

/**
 * Convert source formats that cannot be uploaded consistently as a JPEG.
 * Handles HEIC (iPhone), PNG, WebP, and other formats.
 */
const convertToJPEG = async (file: File): Promise<File> => {
  try {
    const fileName = file.name.toLowerCase();
    const fileType = file.type.toLowerCase();

    const isHEIC = fileType === 'image/heic' ||
                   fileType === 'image/heif' ||
                   fileName.endsWith('.heic') ||
                   fileName.endsWith('.heif');

    // Convert HEIC to JPEG
    if (isHEIC) {
      const convertedBlob = await heic2any({
        blob: file,
        toType: 'image/jpeg',
        quality: 0.95,
      });

      // heic2any can return Blob or Blob[], handle both
      const blob = Array.isArray(convertedBlob) ? convertedBlob[0] : convertedBlob;
      const newFileName = file.name.replace(/\.(heic|heif)$/i, '.jpg');
      return new File([blob], newFileName, { type: 'image/jpeg' });
    }

    // Browser Image Compression performs the JPEG conversion for browser-
    // decodable PNG/WebP inputs in one rasterization pass.
    return file;
  } catch (error) {
    console.warn('Format conversion failed, using original:', error);
    return file; // Fallback to original on any error
  }
};

/**
 * Preserve an already suitable JPEG. Other images get one normalized export
 * with enough room for marketplace detail photos without exceeding Vinted's
 * documented 5 MB photo limit.
 */
export async function prepareListingPhoto(source: File): Promise<File> {
  const file = await convertToJPEG(source);
  try {
    if (source.type === 'image/jpeg' && file.size <= MARKETPLACE_SAFE_MAX_BYTES) {
      return file;
    }

    const options = {
      maxWidthOrHeight: MARKETPLACE_TARGET_LONG_EDGE,
      initialQuality: 0.92,
      maxSizeMB: MARKETPLACE_SAFE_MAX_BYTES / (1024 * 1024),
      useWebWorker: true,
      fileType: 'image/jpeg',
    };

    return await imageCompression(file, options);
  } catch (error) {
    console.warn("Image compression failed, using original:", error);
    // Fallback to original file on compression error
    return file;
  }
}

export async function uploadListingPhoto(file: File, progress?: (percent: number) => void): Promise<string> {
  const token = window.localStorage.getItem('flipit_token');
  const { data } = await axios.post('/api/get-presigned-url/', {
    filename: file.name,
    content_type: file.type,
  }, {
    headers: token ? { Authorization: 'Bearer ' + token } : undefined,
    timeout: 15000,
  });
  await axios.put(data.url, file, {
    headers: { 'Content-Type': file.type },
    timeout: 90000,
    onUploadProgress: progress && (event => {
      if (event.total) progress(Math.round(100 * event.loaded / event.total));
    }),
  });
  return PUBLIC_IMAGES_BASE.replace(/\/$/, '') + '/' + data.key;
}
