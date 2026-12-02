import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getLocalizedPathForCurrentLanguage } from '@/components/language-utils';
import ImageUploader from '@/components/ImageUploader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Plus, Trash2 } from 'lucide-react';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { saveDraftIntake } from '@/lib/api/draft-intake';
import {
  MAX_INTAKE_ITEMS, applyIntakeResult, canSubmitIntakeRow, intakePayload,
  newIntakeRow, saveIntakeSession, type IntakeRow,
} from '@/lib/draft-intake';
import { buildListingEditorUrl } from '@/lib/listing-editor/navigation';

const copy = {
  en: {
    intro: 'Add photos and details for each item. Up to 10 items at a time.',
    boundary: 'Save now, review each item next. Nothing is published and no AI credits are used here.',
    item: 'Item', selected: 'Include this item', title: 'Title (optional)', notes: 'Known details (optional)',
    notesHint: 'Condition, measurements, model or defects.',
    price: 'Price (optional)', currency: 'Currency', add: 'Add another item', remove: 'Remove item',
    save: 'Save drafts', saveOne: 'Save draft', saving: 'Saving…', retry: 'Save / retry selected', saved: 'Saved',
    invalid: 'Check these fields', photos: 'Photos',
    unknown: 'Save not confirmed. Retry unchanged to check safely; do not create another copy.',
    conflict: 'This ID cannot be used. Nothing was overwritten. Reload or contact support if this persists.',
    existing: 'Already saved. Any later edits were kept in the editor.', review: 'Review draft',
    progress: 'drafts saved', storage: 'Browser storage is unavailable. Keep this page open. Saving is paused until retry keys can be stored safely.',
    newBatch: 'Add more items', pending: 'Choose at least one item with all photos uploaded.',
    limit: '10 items added. Save these drafts before starting more.',
    removeTitle: 'Remove this item?', removeDescription: 'Its unsaved photos and details will be removed from this group.', cancel: 'Keep item',
  },
  pl: {
    intro: 'Dodaj zdjęcia i szczegóły każdego przedmiotu. Do 10 przedmiotów naraz.',
    boundary: 'Zapisz teraz, sprawdź każdy przedmiot później. Bez publikacji i zużycia kredytów AI.',
    item: 'Przedmiot', selected: 'Uwzględnij ten przedmiot', title: 'Tytuł (opcjonalnie)', notes: 'Znane szczegóły (opcjonalnie)',
    notesHint: 'Stan, wymiary, model lub wady.',
    price: 'Cena (opcjonalnie)', currency: 'Waluta', add: 'Dodaj kolejny przedmiot', remove: 'Usuń przedmiot',
    save: 'Zapisz szkice', saveOne: 'Zapisz szkic', saving: 'Zapisywanie…', retry: 'Zapisz / ponów wybrane', saved: 'Zapisano',
    invalid: 'Sprawdź te pola', photos: 'Zdjęcia',
    unknown: 'Zapis nie został potwierdzony. Ponów bez zmian, aby bezpiecznie sprawdzić wynik. Nie twórz kolejnej kopii.',
    conflict: 'Nie można użyć tego identyfikatora. Niczego nie nadpisano. Odśwież stronę lub skontaktuj się z pomocą, jeśli problem się powtarza.',
    existing: 'Szkic już zapisano. Późniejsze zmiany pozostały w edytorze.', review: 'Sprawdź szkic',
    progress: 'szkiców zapisanych', storage: 'Pamięć przeglądarki jest niedostępna. Nie zamykaj strony. Zapis wstrzymano do czasu bezpiecznego zachowania identyfikatorów ponowień.',
    newBatch: 'Dodaj następne przedmioty', pending: 'Wybierz przynajmniej jeden przedmiot z przesłanymi zdjęciami.',
    limit: 'Dodano 10 przedmiotów. Zapisz te szkice, zanim dodasz kolejne.',
    removeTitle: 'Usunąć ten przedmiot?', removeDescription: 'Niezapisane zdjęcia i szczegóły przedmiotu zostaną usunięte z tej grupy.', cancel: 'Zachowaj przedmiot',
  },
};

interface DraftBatchIntakeProps {
  userId: string | number;
  language: string;
  initialRows: IntakeRow[];
  initialFocusId?: string;
  onStartOver: () => void;
}

export function DraftBatchIntake({ userId, language, initialRows, initialFocusId, onStartOver }: DraftBatchIntakeProps) {
  const t = copy[language === 'pl' ? 'pl' : 'en'];
  const currency = language === 'pl' ? 'PLN' : 'USD';
  const [rows, setRows] = useState(initialRows);
  const [busy, setBusy] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [focusId, setFocusId] = useState(initialFocusId);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const focusRef = useRef<HTMLDivElement>(null);
  const removeButtonRef = useRef<HTMLButtonElement | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { setStorageFailed(!saveIntakeSession(userId, rows)); }, [userId, rows]);
  useEffect(() => { focusRef.current?.focus(); }, [focusId]);

  const update = (id: string, change: Partial<IntakeRow>) => {
    setRows(current => current.map(row => row.id === id ? { ...row, ...change } : row));
  };
  const eligible = rows.filter(canSubmitIntakeRow);
  const savedCount = rows.filter(row => row.state === 'saved').length;
  const uploading = rows.some(row => row.images.some(image => image.isUploading || image.isCompressing));

  const addItem = () => {
    const row = newIntakeRow(rows[rows.length - 1]?.currency || currency);
    setRows(current => [...current, row]);
    setFocusId(row.id);
  };

  const removeItem = (id: string) => {
    const index = rows.findIndex(row => row.id === id);
    const remaining = rows.filter(row => row.id !== id);
    setRows(remaining);
    setRemovingId(null);
    setFocusId(remaining[Math.min(index, remaining.length - 1)]?.id);
  };

  const save = async () => {
    if (inFlight.current || !eligible.length || uploading) return;
    const ids = new Set(eligible.map(row => row.id));
    const sending = rows.map(row => ids.has(row.id) ? { ...row, state: 'saving' as const } : row);
    // Persist identifiers before the request, including the ambiguous-timeout case.
    if (!saveIntakeSession(userId, sending)) { setStorageFailed(true); return; }
    inFlight.current = true;
    setBusy(true);
    setRows(sending);
    let finished: IntakeRow[];
    try {
      const results = await saveDraftIntake(eligible.map(intakePayload));
      finished = sending.map(row => ids.has(row.id) ? applyIntakeResult(row, results.find(result => result.id === row.id)) : row);
    } catch {
      finished = sending.map(row => ids.has(row.id) ? applyIntakeResult(row) : row);
    }
    saveIntakeSession(userId, finished);
    inFlight.current = false;
    if (mounted.current) { setRows(finished); setBusy(false); }
  };

  return (
    <section className="space-y-5 rounded-lg border border-border bg-card p-4 text-foreground" aria-label={language === 'pl' ? 'Szkice wielu przedmiotów' : 'Multiple item drafts'}>
      <p className="text-sm text-foreground">{t.intro}</p>
      {storageFailed && <p role="alert" className="text-sm text-attention">{t.storage}</p>}
      <p role="status" aria-live="polite" className="text-sm">{savedCount}/{rows.length} {t.progress}{busy ? ` · ${t.saving}` : ''}</p>
      {rows.map((row, index) => {
        const locked = busy || ['saved', 'unknown', 'conflict'].includes(row.state);
        return (
          <div key={row.id} role="group" aria-labelledby={`item-${row.id}`} tabIndex={-1} ref={row.id === focusId ? focusRef : undefined} className="rounded-lg border border-control p-4 space-y-4 scroll-mt-24 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 id={`item-${row.id}`} className="font-semibold">{t.item} {index + 1}{row.title ? ` — ${row.title}` : ''}</h3>
              {row.state !== 'saved' && <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={row.selected} disabled={busy || row.state === 'conflict'} onChange={event => update(row.id, { selected: event.target.checked })} />
                {t.selected}
              </label>}
            </div>
            {row.state === 'saved' ? (
              <div className="space-y-2">
                <p className="text-sm">{row.existing ? t.existing : t.saved}</p>
                <Button asChild variant="secondary" className="min-h-11"><Link to={getLocalizedPathForCurrentLanguage(buildListingEditorUrl({ mode: 'edit', itemId: row.draftId }))}>{t.review}</Link></Button>
              </div>
            ) : (
              <>
                <ImageUploader images={row.images} onChange={images => update(row.id, { images })} isDisabled={locked || uploading} language={language} />
                <div className="space-y-2">
                  <Label htmlFor={`title-${row.id}`}>{t.title}</Label>
                  <Input className="bg-input border-control text-foreground" id={`title-${row.id}`} value={row.title} maxLength={255} disabled={locked} onChange={event => update(row.id, { title: event.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`notes-${row.id}`}>{t.notes}</Label>
                  <Textarea className="bg-input border-control text-foreground" id={`notes-${row.id}`} value={row.description} maxLength={10000} disabled={locked} placeholder={t.notesHint} onChange={event => update(row.id, { description: event.target.value })} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-2"><Label htmlFor={`price-${row.id}`}>{t.price}</Label><Input className="bg-input border-control text-foreground" id={`price-${row.id}`} type="number" min="0" max="9999999999.99" step="0.01" value={row.price} disabled={locked} onChange={event => update(row.id, { price: event.target.value })} /></div>
                  <div className="space-y-2"><Label htmlFor={`currency-${row.id}`}>{t.currency}</Label><select id={`currency-${row.id}`} className="flex h-11 w-full rounded-md border border-control bg-input px-3 text-sm text-foreground" value={row.currency} disabled={locked} onChange={event => update(row.id, { currency: event.target.value })}>{['PLN', 'EUR', 'USD', 'GBP'].map(value => <option key={value}>{value}</option>)}</select></div>
                </div>
                {row.state === 'invalid' && <p role="alert" className="text-sm text-attention">{t.invalid}: {(row.invalidFields || []).map(field => ({ images: t.photos, title: t.title, description: t.notes, price: t.price, currency: t.currency }[field] || t.item)).join(', ')}.</p>}
                {['unknown', 'conflict'].includes(row.state) && <p role="alert" className="text-sm text-attention">{t[row.state as 'unknown' | 'conflict']}</p>}
                {!locked && rows.length > 1 && <Button type="button" variant="ghost" disabled={uploading} className="min-h-11" onClick={event => {
                  if (row.images.length || row.title.trim() || row.description.trim() || row.price.trim()) {
                    removeButtonRef.current = event.currentTarget;
                    setRemovingId(row.id);
                  }
                  else removeItem(row.id);
                }}><Trash2 className="h-4 w-4" />{t.remove}</Button>}
              </>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap gap-3">
        {savedCount === rows.length ? (
          <Button type="button" className="min-h-11" onClick={onStartOver}>{t.newBatch}</Button>
        ) : (
          <>
            <Button type="button" variant="secondary" className="min-h-11 whitespace-normal h-auto" disabled={busy || uploading || rows.length >= MAX_INTAKE_ITEMS} onClick={addItem}><Plus className="h-4 w-4" />{t.add}</Button>
            <Button type="button" className="min-h-11" disabled={busy || uploading || !eligible.length} onClick={save}>{busy ? t.saving : rows.some(row => row.state === 'unknown') ? t.retry : eligible.length === 1 ? t.saveOne : `${t.save}${eligible.length ? ` (${eligible.length})` : ''}`}</Button>
          </>
        )}
      </div>
      {rows.length >= MAX_INTAKE_ITEMS && savedCount < rows.length && <p className="text-sm text-muted-foreground">{t.limit}</p>}
      <p className="text-sm text-muted-foreground">{t.boundary}</p>
      {!eligible.length && savedCount !== rows.length && <p className="text-sm text-muted-foreground">{t.pending}</p>}
      <AlertDialog open={!!removingId} onOpenChange={open => { if (!open) setRemovingId(null); }}>
        <AlertDialogContent onCloseAutoFocus={event => {
          event.preventDefault();
          if (removeButtonRef.current?.isConnected) removeButtonRef.current.focus();
          else focusRef.current?.focus();
        }}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.removeTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.removeDescription}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => { if (removingId) removeItem(removingId); }}>{t.remove}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
