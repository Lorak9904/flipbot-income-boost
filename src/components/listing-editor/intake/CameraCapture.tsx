import { useState } from 'react';
import { Camera, Mic, Square, Undo2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCameraNotes } from './useCameraNotes';
import { capturePhoto, useProductCamera } from '@/hooks/useProductCamera';
import { PhotoThumbnail } from './PhotoThumbnail';

const MAX_PHOTOS = 10;

const copy = {
  en: {
    item: 'Item', photos: 'Photos', take: 'Take photo', remove: 'Remove photo',
    removed: 'Photo removed', undo: 'Undo',
    opening: 'Opening camera…', retry: 'Retry camera', preview: 'Camera preview',
    unavailable: 'Camera unavailable. Check camera access or cancel to add photos from your device.',
    failed: 'Could not take this photo. Try again.',
    notes: 'Notes (optional)', dictate: 'Dictate', stop: 'Stop dictation',
    privacy: 'For dictation, your browser may send audio to an external speech service.',
    voiceError: 'Dictation unavailable. Type your notes instead.',
    next: 'Next item', review: 'Review items', cancel: 'Cancel',
    discard: 'Discard all photos and notes from this camera session?',
  },
  pl: {
    item: 'Przedmiot', photos: 'Zdjęcia', take: 'Zrób zdjęcie', remove: 'Usuń zdjęcie',
    removed: 'Usunięto zdjęcie', undo: 'Cofnij',
    opening: 'Uruchamianie aparatu…', retry: 'Spróbuj ponownie', preview: 'Podgląd aparatu',
    unavailable: 'Aparat niedostępny. Sprawdź dostęp do aparatu lub anuluj, aby dodać zdjęcia z urządzenia.',
    failed: 'Nie udało się zrobić zdjęcia. Spróbuj ponownie.',
    notes: 'Notatki (opcjonalnie)', dictate: 'Dyktuj', stop: 'Zatrzymaj dyktowanie',
    privacy: 'Podczas dyktowania przeglądarka może przesyłać dźwięk do zewnętrznej usługi rozpoznawania mowy.',
    voiceError: 'Dyktowanie niedostępne. Wpisz notatki ręcznie.',
    next: 'Następny przedmiot', review: 'Sprawdź przedmioty', cancel: 'Anuluj',
    discard: 'Odrzucić wszystkie zdjęcia i notatki z tej sesji aparatu?',
  },
};

type CaptureItem = { files: File[]; description: string };
interface CameraCaptureProps {
  language: string;
  limit: number;
  onComplete: (items: CaptureItem[]) => void;
  onCancel: () => void;
}

export function CameraCapture({ language, limit, onComplete, onCancel }: CameraCaptureProps) {
  const t = copy[language === 'pl' ? 'pl' : 'en'];
  const camera = useProductCamera();
  const notes = useCameraNotes(language);
  const [items, setItems] = useState<CaptureItem[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState<{ file: File; index: number }[]>([]);
  const [taking, setTaking] = useState(false);
  const [failed, setFailed] = useState(false);
  const current = { files, description: notes.description };
  const busy = taking || notes.listening;
  const canReview = files.length > 0 || (items.length > 0 && !notes.description.trim());

  async function takePhoto() {
    setTaking(true);
    setFailed(false);
    try {
      const photo = await capturePhoto(camera.video.current);
      setFiles(previous => [...previous, photo]);
    } catch {
      setFailed(true);
    } finally {
      setTaking(false);
    }
  }

  function next() {
    setItems([...items, current]);
    setFiles([]);
    setRemoved([]);
    notes.setDescription('');
    setFailed(false);
  }

  function cancel() {
    if ((items.length || files.length || removed.length || notes.description.trim() || busy) && !window.confirm(t.discard)) return;
    onCancel();
  }

  function undo() {
    const { file, index } = removed[removed.length - 1];
    setFiles([...files.slice(0, index), file, ...files.slice(index)]);
    setRemoved(removed.slice(0, -1));
  }

  return (
    <div className="ph-no-capture ph-mask min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 aria-live="polite" className="text-base font-semibold">{t.item} {items.length + 1} / {limit}</h3>
        <Button type="button" variant="ghost" onClick={cancel}>{t.cancel}</Button>
      </div>
      <video ref={camera.video} muted playsInline aria-label={t.preview}
        className="h-[25dvh] max-h-96 w-full rounded-lg bg-preview object-contain sm:h-[34dvh]" hidden={camera.status === 'failed'} />
      {camera.status === 'failed' ? (
        <div className="space-y-2">
          <p role="alert" className="text-sm text-attention">{t.unavailable}</p>
          <Button type="button" variant="secondary" onClick={camera.retry}>{t.retry}</Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button type="button" onClick={takePhoto} disabled={taking || camera.status !== 'ready' || files.length >= MAX_PHOTOS}>
            <Camera />{camera.status === 'opening' ? t.opening : t.take}
          </Button>
          <span role="status" className="text-sm">{t.photos} {files.length} / {MAX_PHOTOS}</span>
        </div>
      )}
      {failed && <p role="alert" className="text-sm text-attention">{t.failed}</p>}
      {!!files.length && (
        <div className="flex gap-2 overflow-x-auto">
          {files.map((file, index) => (
            <div key={file.name} className="relative shrink-0">
              <PhotoThumbnail file={file} size="capture" />
              <Button type="button" variant="ghost" size="icon" aria-label={`${t.remove} ${index + 1}`}
                className="absolute right-0 top-0 h-11 w-11 bg-preview text-inverse"
                onClick={() => {
                  setRemoved([...removed, { file, index }]);
                  setFiles(previous => previous.filter(photo => photo !== file));
                }}><X /></Button>
            </div>
          ))}
        </div>
      )}
      {!!removed.length && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span role="status">{t.removed} ({removed.length})</span>
          <Button type="button" variant="secondary" disabled={taking || files.length >= MAX_PHOTOS} onClick={undo}>
            <Undo2 />{t.undo}
          </Button>
        </div>
      )}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Label htmlFor="camera-notes">{t.notes}</Label>
          {notes.supported && (
            <Button type="button" variant="secondary" onClick={notes.toggle} aria-describedby="camera-privacy">
              {notes.listening ? <><Square />{t.stop}</> : <><Mic />{t.dictate}</>}
            </Button>
          )}
        </div>
        {notes.supported && <p id="camera-privacy" className="text-xs text-muted-foreground">{t.privacy}</p>}
        {notes.failed && <p role="alert" className="text-sm text-attention">{t.voiceError}</p>}
        <Textarea id="camera-notes" className="min-h-16 border-control bg-input text-foreground"
          value={notes.description} maxLength={10000} onChange={event => notes.setDescription(event.target.value)} />
      </div>
      <div className="sticky -bottom-4 flex flex-wrap justify-end gap-2 border-t bg-background pt-3 pb-4 sm:-bottom-6 sm:pb-6">
        {items.length + 1 < limit && (
          <Button type="button" className="flex-1 whitespace-normal px-2 sm:flex-none sm:px-4" variant="secondary" disabled={busy || !files.length} onClick={next}>{t.next}</Button>
        )}
        <Button type="button" className="flex-1 whitespace-normal px-2 sm:flex-none sm:px-4" disabled={busy || !canReview}
          onClick={() => onComplete(files.length ? [...items, current] : items)}>{t.review}</Button>
      </div>
    </div>
  );
}
