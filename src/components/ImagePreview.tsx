import { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getCurrentLanguage } from './language-utils';

interface ImagePreviewProps {
  images: string[];
  initialIndex?: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ImagePreview({ images, initialIndex = 0, open, onOpenChange }: ImagePreviewProps) {
  const [index, setIndex] = useState(initialIndex);
  const trigger = useRef<HTMLElement | null>(null);
  const currentIndex = Math.min(index, images.length - 1);
  const pl = getCurrentLanguage() === 'pl';
  const position = (i: number) => pl ? `Zdjęcie ${i + 1} z ${images.length}` : `Photo ${i + 1} of ${images.length}`;
  const move = (offset: number) => setIndex(current => (current + offset + images.length) % images.length);
  const control = 'absolute top-1/2 size-11 -translate-y-1/2 rounded-full bg-preview/90 text-inverse hover:bg-header hover:text-inverse focus-visible:ring-terracotta';

  useEffect(() => {
    if (open) setIndex(initialIndex);
  }, [open, initialIndex]);

  if (images.length === 0) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-dvh max-w-[95vw] gap-3 overflow-y-auto border-0 bg-preview px-3 pb-4 pt-16 text-inverse md:max-w-5xl"
        closeClassName="grid size-11 place-items-center bg-preview text-inverse data-[state=open]:bg-preview data-[state=open]:text-inverse focus:ring-terracotta focus:ring-offset-preview"
        aria-describedby={undefined}
        onOpenAutoFocus={() => { trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }}
        onCloseAutoFocus={event => {
          if (trigger.current?.isConnected) {
            event.preventDefault();
            trigger.current.focus();
          }
        }}
        onKeyDown={event => {
          if (images.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
          event.preventDefault();
          move(event.key === 'ArrowLeft' ? -1 : 1);
        }}
      >
        <DialogTitle className="sr-only">{pl ? 'Podgląd zdjęć' : 'Photo preview'}</DialogTitle>
        <div className="relative flex min-h-40 items-center justify-center">
          <img src={images[currentIndex]} alt={position(currentIndex)} className="max-h-[70dvh] w-full object-contain" draggable={false} />
          {images.length > 1 && (
            <>
              <Button type="button" className={`${control} left-1`} aria-label={pl ? 'Poprzednie zdjęcie' : 'Previous photo'} onClick={() => move(-1)}>
                <ChevronLeft aria-hidden="true" />
              </Button>
              <Button type="button" className={`${control} right-1`} aria-label={pl ? 'Następne zdjęcie' : 'Next photo'} onClick={() => move(1)}>
                <ChevronRight aria-hidden="true" />
              </Button>
            </>
          )}
        </div>
        <p className="text-center text-sm" aria-live="polite">{position(currentIndex)}</p>
        {images.length > 1 && (
          <div className="hidden max-w-full gap-2 overflow-x-auto px-1 py-2 md:flex md:justify-center">
            {images.map((src, i) => (
              <button key={`${src}-${i}`} type="button" aria-label={position(i)} aria-pressed={i === currentIndex} onClick={() => setIndex(i)} className="size-14 shrink-0 overflow-hidden rounded-md outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-terracotta aria-pressed:ring-2 aria-pressed:ring-terracotta">
                <img src={src} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
