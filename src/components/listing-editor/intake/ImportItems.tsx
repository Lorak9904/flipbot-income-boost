import { lazy, Suspense, useState } from 'react';
import { FolderInput, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import type { IntakeRow } from '@/lib/draft-intake';

const ImportPanel = lazy(() => import('./ImportPanel'));

interface Props {
  language: string;
  currency: string;
  limit: number;
  compact?: boolean;
  disabled: boolean;
  onImport: (rows: IntakeRow[]) => void;
}

export function ImportItems({ language, currency, limit, compact, disabled, onImport }: Props) {
  const pl = language === 'pl';
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [camera, setCamera] = useState(false);
  const title = pl ? 'Importuj przedmioty' : 'Import items';
  function leaveCamera() {
    if (camera && !window.confirm(pl ? 'Odrzucić zdjęcia i notatki z aparatu?' : 'Discard camera photos and notes?')) return false;
    setCamera(false);
    return true;
  }
  return <Dialog open={open} onOpenChange={value => { if (!busy && (value || leaveCamera())) setOpen(value); }}>
    <DialogTrigger asChild>
      <Button type="button" variant="outline" aria-label={title} className="px-3 text-foreground sm:px-4" disabled={disabled || limit < 1}>
        <FolderInput />{compact ? <><span className="sm:hidden">{pl ? 'Importuj' : 'Import'}</span><span className="hidden sm:inline">{title}</span></> : title}
      </Button>
    </DialogTrigger>
    <DialogContent className="ph-no-capture ph-mask w-[calc(100%-1rem)] max-w-2xl max-h-[92dvh] overflow-y-auto rounded-lg p-4 sm:p-6"
      onInteractOutside={event => event.preventDefault()} closeClassName={busy ? 'hidden' : 'right-2 top-2 flex size-11 items-center justify-center focus:ring-0 focus-visible:ring-2 sm:right-3 sm:top-3'}>
      <DialogHeader className="pr-9 text-left">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>
          {limit}/10 {pl ? 'wolnych miejsc · Bez publikacji i zużycia kredytów AI' : 'slots left · No publishing or credit use'}
        </DialogDescription>
      </DialogHeader>
      <Suspense fallback={<Loader2 className="animate-spin" />}>
        <ImportPanel language={language} currency={currency} limit={limit} busy={busy} onBusy={setBusy}
          camera={camera} onCamera={setCamera} onBack={leaveCamera}
          onImport={rows => {
            if (!rows.length) return;
            setCamera(false);
            setOpen(false);
            onImport(rows);
          }} />
      </Suspense>
    </DialogContent>
  </Dialog>;
}
