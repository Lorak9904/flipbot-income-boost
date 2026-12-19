import { useEffect, useState } from 'react';
import { Camera, ImageUp } from 'lucide-react';

import { getTranslations } from '@/components/language-utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useProductCamera, capturePhoto } from '@/hooks/useProductCamera';
import { scanGtin } from '@/lib/barcode-scan';
import { priceCheckerTranslations } from '@/pages/price-checker-translations';

interface Props {
  barcode: boolean;
  onClose: () => void;
  onUpload: () => void;
  onPhoto: (file: File) => void;
  onCode: (code: string) => void;
}

export function PriceCamera(props: Props) {
  return (
    <Dialog open onOpenChange={open => { if (!open) props.onClose(); }}>
      <DialogContent className="w-[calc(100%-2rem)] rounded-lg p-4 sm:p-6" closeClassName="flex size-11 items-center justify-center right-1 top-1">
        <CameraView {...props} />
      </DialogContent>
    </Dialog>
  );
}

function CameraView({ barcode, onClose, onUpload, onPhoto, onCode }: Props) {
  const t = getTranslations(priceCheckerTranslations);
  const { video, status } = useProductCamera();
  const [captureFailed, setCaptureFailed] = useState(false);
  const failed = status === 'failed' || captureFailed;

  useEffect(() => {
    const hide = () => { if (document.hidden) onClose(); };
    document.addEventListener('visibilitychange', hide);
    return () => document.removeEventListener('visibilitychange', hide);
  }, [onClose]);

  useEffect(() => {
    if (!barcode || status !== 'ready') return;
    let active = true;
    let timer: number;
    async function readFrame() {
      const code = await scanGtin(video.current);
      if (!active) return;
      if (code) onCode(code);
      else timer = window.setTimeout(readFrame, 300);
    }
    void readFrame();
    return () => { active = false; window.clearTimeout(timer); };
  }, [barcode, onCode, status, video]);

  async function takePhoto() {
    try {
      const file = await capturePhoto(video.current);
      if (video.current) onPhoto(file);
    } catch {
      setCaptureFailed(true);
    }
  }

  return (
    <>
      <DialogHeader className="pr-8 text-left">
        <DialogTitle>{barcode ? t.scanLive : t.photoTitle}</DialogTitle>
        <DialogDescription>{failed ? t.cameraError : barcode ? t.scannerHint : t.imageHint}</DialogDescription>
      </DialogHeader>
      <div hidden={failed} className="ph-no-capture ph-mask relative overflow-hidden rounded-lg bg-preview">
        <video ref={video} playsInline muted className="h-[40dvh] w-full object-contain" />
        {status === 'opening' && <p role="status" className="absolute inset-0 grid place-items-center text-inverse">{t.capturing}</p>}
        {barcode && status === 'ready' && <div className="absolute inset-x-[10%] top-1/2 h-px bg-terracotta" />}
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>{t.cancel}</Button>
        {barcode || failed
          ? <Button type="button" variant="outline" className="whitespace-normal" onClick={onUpload}><ImageUp />{barcode ? t.scanFile : t.imageDrop}</Button>
          : <Button type="button" disabled={status !== 'ready'} onClick={takePhoto}><Camera />{t.photoTitle}</Button>}
      </div>
    </>
  );
}
