import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Loader2, Trash2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatPrice } from '@/lib/price-checker';
import { loadLinkedPhotos, movePhoto, type ImportItem } from '@/lib/intake/prepare';
import { uploadItems } from '@/lib/intake/upload';
import type { IntakeRow } from '@/lib/draft-intake';
import { PhotoThumbnail } from './PhotoThumbnail';

interface ReviewProps {
  language: string;
  initial: ImportItem[];
  limit: number;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onBack: () => void;
  onImport: (rows: IntakeRow[]) => void;
}

export function ImportReview({ language, initial, limit, busy, onBusy, onBack, onImport }: ReviewProps) {
  const pl = language === 'pl';
  const [history, setHistory] = useState([initial]);
  const items = history[history.length - 1];
  const [error, setError] = useState('');
  const [photo, setPhoto] = useState<{ row: number; index: number }>();
  const preview = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState<number>();
  const uploads = useRef(new Map<File, string>());
  const total = new Set(items.flatMap(item => item.files)).size;
  const hosts = [...new Set(items.flatMap(item => item.links.map(link => new URL(link).hostname)))];
  const label = (item: ImportItem, i: number) =>
    [(pl ? 'Przedmiot ' : 'Item ') + (i + 1), item.key,
      item.sku && item.sku !== item.key && 'SKU ' + item.sku, item.title].filter(Boolean).join(' · ');
  const tooMany = items.length > limit || items.some(item => item.files.length > 10);

  useEffect(() => {
    preview.current?.scrollIntoView({ block: 'nearest' });
  }, [photo]);

  function change(next: ImportItem[]) {
    setPhoto(undefined);
    setError('');
    setHistory([...history, next]);
  }

  function undo() {
    setPhoto(undefined);
    setError('');
    setHistory(history.slice(0, -1));
  }

  async function submit(loadPhotos: boolean) {
    if (!items.length) return;
    onBusy(true);
    setError('');
    setPhoto(undefined);
    try {
      if (loadPhotos) change(await loadLinkedPhotos(items, language));
      else onImport(await uploadItems(items, uploads.current, setCount));
    } catch (e) {
      setError(loadPhotos && e instanceof Error ? e.message : pl
        ? 'Przesyłanie przerwane. Spróbuj ponownie, aby dokończyć.'
        : 'Upload interrupted. Try again to finish the remaining photos.');
    } finally {
      setCount(undefined);
      onBusy(false);
    }
  }

  return <>
    {items.length ? <p className="text-sm text-muted-foreground">
      {pl ? 'Wybierz zdjęcie, aby je powiększyć, przenieść lub pominąć. Dane możesz poprawić w następnym kroku.'
        : 'Select a photo to enlarge, move or skip it. You can edit details in the next step.'}
    </p> : <p role="status" className="text-sm">
      {pl ? 'Pominięto wszystkie przedmioty. Cofnij ostatnią zmianę lub wróć.' : 'All items skipped. Undo the last change or go back.'}
    </p>}
    <div className="min-w-0 divide-y border-t">
      {items.map((item, row) => (
        <div key={row} className="py-3 space-y-2 break-words">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-base font-semibold">{label(item, row)}</h3>
              <p className="text-sm text-muted-foreground">
                {item.price && formatPrice(Number(item.price), item.currency, pl ? 'pl' : 'en') + ' · '}
                {pl ? 'Zdjęcia' : 'Photos'} {item.files.length}/10
                {!item.files.length && (pl ? ' · Zdjęcie opcjonalne w szkicu' : ' · Photo optional for draft')}
              </p>
            </div>
            <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" disabled={busy}
              aria-label={(pl ? 'Pomiń ' : 'Skip ') + label(item, row)}
              onClick={() => change(items.filter((_, i) => row !== i))}><Trash2 /></Button>
          </div>
          {item.description && <p className="whitespace-pre-line text-sm">{item.description}</p>}
          {!!item.warnings.length && <p className="text-sm text-attention">{item.warnings.join(' ')}</p>}
          {!!item.files.length && <div className="flex flex-wrap gap-2">
            {item.files.map((file, index) => {
              const selected = photo?.row === row && photo.index === index;
              return <button key={index} type="button" disabled={busy} aria-pressed={selected}
                aria-label={(pl ? 'Przenieś ' : 'Move ') + file.name + ' · ' + label(item, row)}
                className="rounded-md ring-offset-2 ring-clay aria-pressed:ring-2 focus-visible:ring-2"
                onClick={() => setPhoto(selected ? undefined : { row, index })}>
                <PhotoThumbnail file={file} />
              </button>;
            })}
          </div>}
          {photo?.row === row && <div ref={preview} className="scroll-mb-36 space-y-2 sm:scroll-mb-20">
            <PhotoThumbnail file={item.files[photo.index]} size="preview" />
            <select className="min-h-11 w-full rounded-md border border-control bg-input px-3 text-base sm:text-sm"
              aria-label={pl ? 'Przenieś zdjęcie do' : 'Move photo to'} value="" disabled={busy}
              onChange={event => change(movePhoto(items, row, photo.index, Number(event.target.value)))}>
              <option value="" disabled>{pl ? 'Przenieś zdjęcie do…' : 'Move photo to…'}</option>
              {items.map((target, i) => i !== row && target.files.length < 10 &&
                <option key={i} value={i}>{label(target, i)}</option>)}
              {items.length < limit && <option value={items.length}>{pl ? 'Nowy przedmiot' : 'New item'}</option>}
              <option value={-1}>{pl ? 'Pomiń zdjęcie' : 'Skip photo'}</option>
            </select>
          </div>}
        </div>
      ))}
    </div>
    {!!hosts.length && <div className="space-y-2">
      <p className="break-words text-sm">{pl ? 'Arkusz zawiera zdjęcia z ' : 'This sheet links to photos on '}{hosts.join(', ')}.
        {' '}{pl ? 'Wczytaj tylko zdjęcia, których możesz używać.' : 'Only load photos you have permission to use.'}</p>
      <Button type="button" variant="secondary" disabled={busy} onClick={() => submit(true)}>
        {pl ? 'Wczytaj zdjęcia z linków' : 'Load linked photos'}
      </Button>
    </div>}
    <div className="sticky -bottom-4 flex flex-wrap items-center justify-between gap-2 border-t bg-background py-3 sm:-bottom-6">
      {error && <p role="alert" className="w-full text-sm text-destructive">{error}</p>}
      {tooMany && <p role="alert" className="w-full text-sm text-attention">
        {pl ? 'Połącz grupy lub pomiń część zdjęć.' : 'Merge groups or skip photos.'}{' '}
        {pl ? 'Limit przedmiotów' : 'Item limit'} {limit} · {pl ? 'Do 10 zdjęć na przedmiot' : 'Up to 10 photos per item'}
      </p>}
      <Button type="button" variant="ghost" className="px-2 sm:px-4" disabled={busy} onClick={onBack}>{pl ? 'Wróć' : 'Back'}</Button>
      {history.length > 1 && <Button type="button" variant="secondary" disabled={busy} onClick={undo}>
          <Undo2 />{pl ? 'Cofnij' : 'Undo'}
      </Button>}
      <Button type="button" className={'ml-auto px-3 sm:px-4 ' + (history.length > 1 ? 'w-full sm:w-auto' : '')}
        disabled={busy || tooMany || !items.length} onClick={() => submit(false)}>
        {busy && <Loader2 className="motion-safe:animate-spin" />}
        {count !== undefined ? (pl ? 'Przesyłanie ' : 'Uploading ') + count + '/' + total
          : hosts.length ? (pl ? 'Pomiń linki i dalej' : 'Skip links and continue')
          : (pl ? 'Dodaj do edytora' : 'Add to editor') + ' (' + items.length + ')'}
        <ArrowRight />
      </Button>
    </div>
  </>;
}
