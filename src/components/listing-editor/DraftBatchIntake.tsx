import { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { saveDraftIntake } from '@/lib/api/draft-intake';
import {
  MAX_INTAKE_ITEMS, applyIntakeResult, canSubmitIntakeRow, editIntakeRow, hasIntakeWork, intakeBlocker,
  INTAKE_EDIT_SAVED, intakePayload, newIntakeRow, readIntakeSession, saveIntakeSession, type IntakeRow,
} from '@/lib/draft-intake';
import { ImportItems } from './intake/ImportItems';
import { BatchItem } from './intake/BatchItem';
import { batchCopy } from './intake/batch-copy';

interface DraftBatchIntakeProps {
  userId: string | number;
  language: string;
  initialRows: IntakeRow[];
  initialFocusId?: string;
  onStartOver: () => void;
}

export function DraftBatchIntake({ userId, language, initialRows, initialFocusId, onStartOver }: DraftBatchIntakeProps) {
  const t = batchCopy[language === 'pl' ? 'pl' : 'en'];
  const currency = language === 'pl' ? 'PLN' : 'USD';
  const [rows, setRows] = useState(initialRows);
  const [expanded, setExpanded] = useState(() => initialRows.filter((row, index) =>
    !hasIntakeWork([row]) || (!index && (intakeBlocker(row) || row.state === 'unknown'))).map(row => row.id));
  const [busy, setBusy] = useState(false);
  const [storageFailed, setStorageFailed] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const removeButtonRef = useRef<HTMLButtonElement | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => { setStorageFailed(!saveIntakeSession(userId, rows)); }, [userId, rows]);
  useEffect(() => { if (initialFocusId) focusRow(initialFocusId); }, [initialFocusId]);
  // Browser Back can restore the batch while a draft edit is still saving.
  useEffect(() => {
    function onEditSaved({ detail }: CustomEvent<{ userId: string | number; draftId: string }>) {
      if (detail.userId !== userId) return;
      const saved = readIntakeSession(userId).find(row => row.draftId === detail.draftId);
      if (saved) setRows(current => current.map(row => row.draftId === saved.draftId ? saved : row));
    }
    window.addEventListener(INTAKE_EDIT_SAVED, onEditSaved);
    return () => window.removeEventListener(INTAKE_EDIT_SAVED, onEditSaved);
  }, [userId]);

  function focusRow(id: string, keepToggleFocus = false) {
    requestAnimationFrame(() => {
      const row = document.getElementById('row-' + id);
      if (!keepToggleFocus) row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'nearest' });
    });
  }

  const eligible = rows.filter(canSubmitIntakeRow);
  const started = rows.filter(row => hasIntakeWork([row]));
  const savedCount = rows.filter(row => row.state === 'saved').length;
  const complete = savedCount === rows.length;
  const progress = savedCount + '/' + rows.length + ' ' + t.progress;
  const uploading = rows.some(row => row.images.some(image => image.isUploading || image.isCompressing));
  const blocked = rows.filter(row => row.selected && intakeBlocker(row));
  const firstBlocked = blocked[0];
  const retrying = eligible.some(row => row.state === 'unknown');

  function update(id: string, change: Partial<IntakeRow>) {
    setRows(current => current.map(row => {
      if (row.id !== id) return row;
      if (change.selected !== undefined) return { ...row, selected: change.selected };
      return editIntakeRow(row, change);
    }));
  }

  function addItem() {
    const row = newIntakeRow(rows[rows.length - 1]?.currency || currency);
    setRows(current => [...current, row]);
    setExpanded([row.id]);
    focusRow(row.id);
  }

  function removeItem(id: string) {
    if (rows.length === 1) return onStartOver();
    const remaining = rows.filter(row => row.id !== id);
    const index = rows.findIndex(row => row.id === id);
    setRows(remaining);
    setRemovingId(null);
    setExpanded(current => current.filter(key => key !== id));
    focusRow(remaining[Math.min(index, remaining.length - 1)].id);
  }

  async function save() {
    if (inFlight.current || !eligible.length || uploading) return;
    const ids = new Set(eligible.map(row => row.id));
    const sending = rows.map(row => ids.has(row.id) ? { ...row, state: 'saving' as const } : row);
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
    if (!mounted.current) return;
    setRows(finished);
    setBusy(false);
    const errors = finished.filter(row => row.state === 'invalid' || row.state === 'conflict');
    setExpanded(errors.map(row => row.id));
    if (errors.length) focusRow(errors[0].id);
  }

  return (
    <section className="min-w-0 space-y-3" aria-label={language === 'pl' ? 'Szkice wielu przedmiotów' : 'Multiple item drafts'}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="flex items-center gap-2 text-lg font-semibold sm:text-xl">
            {complete ? <><CheckCircle2 className="size-5 shrink-0 text-confirmed" /><span role="status">{progress}</span></> : t.heading}
          </h2>
          {!complete && <Badge role="status" variant="secondary" className="px-2 font-medium tabular-nums">
            {progress}{busy ? ' · ' + t.saving : ''}
          </Badge>}
        </div>
        {started.length < MAX_INTAKE_ITEMS && !complete &&
          <ImportItems compact language={language} currency={currency} limit={MAX_INTAKE_ITEMS - started.length}
            disabled={busy || uploading} onImport={imported => {
              setRows([...started, ...imported]);
              setExpanded([]);
              focusRow(imported[0].id);
            }} />}
        <p className="col-span-2 text-sm text-muted-foreground">{complete ? t.complete : t.intro}</p>
      </div>
      {storageFailed && <p role="alert" className="text-sm text-attention">{t.storage}</p>}
      <div className="divide-y border-t">
        {rows.map((row, index) => (
          <BatchItem key={row.id} row={row} number={index + 1} language={language} busy={busy} uploading={uploading}
            expanded={expanded.includes(row.id)}
            onToggle={() => {
              if (!expanded.includes(row.id)) focusRow(row.id, true);
              setExpanded(current => current.includes(row.id) ? current.filter(key => key !== row.id) : [...current, row.id]);
            }}
            onChange={change => update(row.id, change)}
            onRemove={button => {
              if (!hasIntakeWork([row])) return removeItem(row.id);
              removeButtonRef.current = button;
              setRemovingId(row.id);
            }} />
        ))}
      </div>
      {complete ? <div className="flex justify-end border-t pt-4">
        <Button type="button" className="w-full sm:w-auto" onClick={onStartOver}><Plus />{t.newBatch}</Button>
      </div> : <>
        {rows.length >= MAX_INTAKE_ITEMS && <p className="text-sm text-muted-foreground">{t.limit}</p>}
        <div className="sticky bottom-0 z-10 space-y-2 border-t bg-card py-3">
          {firstBlocked && <div className="flex flex-wrap items-center gap-x-3 text-sm text-attention">
            <span>{t.skipped} ({blocked.length})</span>
            <button type="button" className="min-h-11 text-left underline underline-offset-4"
              onClick={() => { setExpanded([firstBlocked.id]); focusRow(firstBlocked.id); }}>
              {t.item} {rows.indexOf(firstBlocked) + 1} · {t[intakeBlocker(firstBlocked)]}
            </button>
          </div>}
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 sm:flex sm:justify-end sm:gap-3">
            <Button type="button" variant="outline" aria-label={t.add} className="px-3 sm:px-4" disabled={busy || uploading || rows.length >= MAX_INTAKE_ITEMS}
              onClick={addItem}><Plus /><span className="sm:hidden">{t.addShort}</span><span className="hidden sm:inline">{t.add}</span></Button>
            <Button type="button" className="whitespace-normal px-2 sm:min-w-40 sm:px-4" disabled={busy || uploading || !eligible.length} onClick={save}>
              {busy ? t.saving : retrying ? t.retry : eligible.length === 1 ? t.saveOne : t.save + (eligible.length ? ' (' + eligible.length + ')' : '')}
            </Button>
            <p className="col-span-2 text-center text-xs text-muted-foreground sm:order-first sm:mr-auto sm:text-left">
              {!busy && !eligible.length && !blocked.length ? t.pending : t.boundary}
            </p>
          </div>
        </div>
      </>}
      <AlertDialog open={!!removingId} onOpenChange={open => { if (!open) setRemovingId(null); }}>
        <AlertDialogContent onCloseAutoFocus={event => {
          event.preventDefault();
          if (removeButtonRef.current?.isConnected) removeButtonRef.current.focus();
        }}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t.removeTitle}</AlertDialogTitle>
            <AlertDialogDescription>{t.removeDescription}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t.cancel}</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => { if (removingId) removeItem(removingId); }}>{t.remove}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
