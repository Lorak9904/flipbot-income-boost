import { useState } from 'react';
import { Copy, Download, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';

interface ManualPostActionsProps {
  title: string;
  description: string;
  images: string[];
  language: string;
}

const imageBase = import.meta.env.VITE_IMAGES_BASE_URL || 'https://images.myflipit.live';
const uploadPrefix = imageBase.replace(/\/$/, '') + '/uploads/';

// A draft may also contain marketplace URLs and generated photos.
function isUploadedPhoto(url: string) {
  return url.startsWith('https://') && url.startsWith(uploadPrefix)
    && /^[\w-]+\.(?:jpe?g|png|webp|heic|heif)$/i.test(url.slice(uploadPrefix.length));
}

async function downloadPhotos(urls: string[]) {
  const files = await Promise.all(urls.map(async (url, index) => {
    const response = await fetch(url, {
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
    });
    const blob = await response.blob();
    const format = /^image\/(jpeg|png|webp|heic|heif)$/i.exec(blob.type)?.[1];
    if (!response.ok || !blob.size || !format) throw new Error('Photo unavailable');
    return new File([blob], `photo-${index + 1}.${format === 'jpeg' ? 'jpg' : format}`, { type: blob.type });
  }));
  let download = files[0];
  if (files.length > 1) {
    const { zipSync } = await import('fflate');
    const entries = await Promise.all(files.map(async file => [file.name, new Uint8Array(await file.arrayBuffer())]));
    const zip = zipSync(Object.fromEntries(entries), { level: 0 });
    download = new File([zip], 'photos.zip', { type: 'application/zip' });
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(download);
  link.download = download.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

export function ManualPostActions({ title, description, images, language }: ManualPostActionsProps) {
  const { toast } = useToast();
  const [manualCopy, setManualCopy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [manualDownload, setManualDownload] = useState(false);
  const pl = language === 'pl';
  const post = [title.trim(), description.trim()].filter(Boolean).join('\n\n');
  const photos = images.filter(isUploadedPhoto);
  if (!post && !photos.length) return null;

  async function copyPost() {
    try {
      await navigator.clipboard.writeText(post);
      setManualCopy(false);
      toast({ title: pl ? 'Skopiowano tekst posta' : 'Post text copied' });
    } catch {
      setManualCopy(true);
    }
  }

  async function savePhotos() {
    setDownloading(true);
    setManualDownload(false);
    try {
      await downloadPhotos(photos);
    } catch {
      setManualDownload(true);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="ph-no-capture ph-mask flex flex-wrap items-center gap-2 text-sm">
      {post && (
        <Button type="button" variant="outline" onClick={copyPost}>
          <Copy aria-hidden="true" />{pl ? 'Kopiuj tekst posta' : 'Copy post text'}
        </Button>
      )}
      {photos.length > 0 && (
        <Button type="button" variant="outline" onClick={savePhotos} disabled={downloading}>
          {downloading ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
          {pl ? 'Pobierz zdjęcia' : 'Download photos'}
        </Button>
      )}
      {manualCopy && post && (
        <label className="w-full">
          <span role="status">{pl ? 'Zaznacz i skopiuj tekst ręcznie.' : 'Select and copy the text manually.'}</span>
          <Textarea readOnly value={post} onFocus={event => event.target.select()} />
        </label>
      )}
      {manualDownload && photos.length > 0 && (
        <div className="w-full" role="status">
          <p>{pl ? 'Nie udało się pobrać zdjęć. Otwórz i zapisz każde osobno.' : 'Download failed. Open and save each photo separately.'}</p>
          <div className="flex flex-wrap gap-2">
            {photos.map((url, index) => (
              <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline">
                {pl ? 'Otwórz zdjęcie' : 'Open photo'} {index + 1}
              </a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
