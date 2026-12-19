import { useRef, useState } from 'react';
import { Barcode, Camera, ChevronDown, FileUp, FolderOpen, Link2, Loader2, UploadCloud, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { IntakeRow } from '@/lib/draft-intake';
import { PHOTO_BATCH_BYTES } from '@/lib/intake/archive';
import { fetchSource } from '@/lib/intake/feed';
import { fromDrop, fromPicker, type SourceFile } from '@/lib/intake/files';
import { emptyItem, prepareItems, type ImportItem } from '@/lib/intake/prepare';
import { BarcodeLookup } from './BarcodeLookup';
import { CameraCapture } from './CameraCapture';
import { ImportReview } from './ImportReview';

interface Props {
  language: string;
  currency: string;
  limit: number;
  busy: boolean;
  camera: boolean;
  onBusy: (busy: boolean) => void;
  onCamera: (active: boolean) => void;
  onBack: () => boolean;
  onImport: (rows: IntakeRow[]) => void;
}

export default function ImportPanel({ language, currency, limit, busy, camera, onBusy, onCamera, onBack, onImport }: Props) {
  const pl = language === 'pl';
  const picker = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'files' | 'barcode' | 'link'>('files');
  const [sources, setSources] = useState<SourceFile[]>([]);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [items, setItems] = useState<ImportItem[]>([]);
  const [skipped, setSkipped] = useState(0);
  const [dragging, setDragging] = useState(false);
  const folderLabel = pl ? 'Wybierz folder' : 'Choose folder';
  const fileLabel = pl ? 'Wybierz pliki' : 'Choose files';

  function add(files: SourceFile[]) {
    setError('');
    if (files.length + sources.length > 300) {
      setError(pl ? 'Wybierz mniejszą paczkę plików.' : 'Select a smaller batch of files.');
      return;
    }
    setSources([...sources, ...files]);
    setMode('files');
  }

  async function preview() {
    onBusy(true);
    setError('');
    try {
      const result = await prepareItems(sources, currency, language);
      setSkipped(result.skipped);
      setItems(result.items);
    } catch (e) {
      setError(e instanceof Error ? e.message : pl ? 'Sprawdź pliki.' : 'Check your files.');
    } finally { onBusy(false); }
  }

  async function addLink() {
    onBusy(true);
    setError('');
    try {
      const file = await fetchSource(link, PHOTO_BATCH_BYTES, language);
      add([{ file, path: file.name }]);
      setLink('');
    } catch (e) {
      setError(e instanceof Error ? e.message : pl ? 'Sprawdź link.' : 'Check the link.');
    } finally { onBusy(false); }
  }

  if (items.length) return <>
    {!!skipped && <p className="text-sm text-attention">{pl ? 'Pominięto nieobsługiwane pliki' : 'Unsupported files skipped'} ({skipped})</p>}
    <ImportReview language={language} initial={items} limit={limit} busy={busy} onBusy={onBusy} onImport={onImport}
      onBack={() => { if (onBack()) { setItems([]); setSkipped(0); setMode('files'); } }} />
  </>;

  if (camera) return <CameraCapture language={language} limit={limit} onCancel={() => onCamera(false)}
    onComplete={captures => setItems(captures.map(item => ({ ...emptyItem(currency), ...item })))} />;

  if (mode === 'barcode') return <>
    <BarcodeLookup language={language} currency={currency} onTitle={title => setItems([{ ...emptyItem(currency), title }])} />
    <Button type="button" variant="ghost" onClick={() => setMode('files')}>{pl ? 'Wróć' : 'Back'}</Button>
  </>;

  return <>
    <div className={'flex min-w-0 flex-col items-center gap-3 rounded-lg border border-dashed px-3 py-5 text-center ' +
      (dragging ? 'border-clay bg-muted' : 'border-control bg-card')}
      onDragOver={e => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={async e => {
        e.preventDefault();
        setDragging(false);
        if (busy) return;
        onBusy(true);
        try { add(await fromDrop(e.dataTransfer)); }
        catch { setError(pl ? 'Nie udało się odczytać folderu.' : 'Could not read the folder.'); }
        finally { onBusy(false); }
      }}>
      <UploadCloud className="hidden size-7 text-clay sm:block" />
      <h3 className="hidden text-lg font-semibold sm:block">{pl ? 'Upuść foldery, zdjęcia lub arkusz' : 'Drop folders, photos or a spreadsheet'}</h3>
      <div className={'grid w-full gap-2 sm:flex sm:justify-center ' + (sources.length ? 'grid-cols-1' : 'grid-cols-2')}>
        {!sources.length && <Button type="button" variant="outline" className="px-2 max-sm:border-primary max-sm:bg-primary max-sm:text-primary-foreground max-sm:hover:bg-primary/90 max-sm:hover:text-primary-foreground sm:order-last sm:px-4" disabled={busy}
          onClick={() => onCamera(true)}><Camera />{pl ? 'Aparat' : 'Camera'}</Button>}
        <Button type="button" variant="outline" className={'gap-1 px-2 sm:gap-2 sm:px-4 ' + (!sources.length && mode === 'files' ? 'sm:border-primary sm:bg-primary sm:text-primary-foreground sm:hover:bg-primary/90 sm:hover:text-primary-foreground' : '')} disabled={busy}
          onClick={() => picker.current?.click()}><FileUp />{fileLabel}</Button>
        <input hidden ref={picker} type="file" multiple aria-label={fileLabel}
          accept=".zip,.csv,.tsv,.xlsx,.json,.jpg,.jpeg,.png,.webp,.heic,.heif" onChange={e => {
            add(fromPicker(e.target.files)); e.target.value = '';
          }} />
        <Button type="button" className="col-span-full" disabled={busy} variant="outline"
          onClick={() => folder.current?.click()}><FolderOpen />{folderLabel}</Button>
        <input hidden ref={folder} type="file" multiple aria-label={folderLabel} {...{ webkitdirectory: '' }}
          onChange={e => { add(fromPicker(e.target.files)); e.target.value = ''; }} />
      </div>
      <p className="text-sm text-muted-foreground">{pl ? 'Jeden folder na przedmiot. Zdjęcia luzem pogrupujemy do sprawdzenia.'
        : 'Use one folder per item. We’ll suggest groups for loose photos.'}</p>
      <p className="text-xs text-muted-foreground">JPG, PNG, WebP, HEIC, ZIP · CSV, XLSX, JSON</p>
    </div>

    <div className="flex flex-wrap gap-2">
      {sources.length === 0 &&
        <Button type="button" className="flex-1 px-2" variant="outline" disabled={busy} onClick={() => setMode('barcode')}><Barcode />{pl ? 'Kod kreskowy' : 'Barcode'}</Button>
      }
      <Button type="button" variant="outline" className="flex-1 px-2" disabled={busy} aria-expanded={mode === 'link'}
        onClick={() => { setError(''); setMode(mode === 'link' ? 'files' : 'link'); }}>
        <Link2 />{pl ? 'Link do danych' : 'Link or feed'}
      </Button>
    </div>
    {mode === 'files' && !sources.length && <p className="text-sm text-muted-foreground">{pl
      ? 'Import zachowuje Twoje dane. Aby AI napisała opis ze zdjęcia, wybierz „Przygotuj szkic”.'
      : 'Import keeps your details. For an AI description from a photo, choose “Prepare draft”.'}</p>}

    {mode === 'files' && <details className="group min-w-0 border-t text-sm">
        <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-3 pt-2 font-medium">
          {pl ? 'Jak połączyć arkusz ze zdjęciami?' : 'How do I match a spreadsheet to photos?'}
          <ChevronDown className="size-4 shrink-0 text-muted-foreground group-open:rotate-180" />
        </summary>
        <p className="mt-2 text-muted-foreground">{pl ? 'Nazwij folder ze zdjęciami dokładnie tak jak SKU w arkuszu. Wartość z kolumny „folder” ma pierwszeństwo.'
          : 'Name each photo folder exactly like the SKU in your sheet. A name in the “folder” column takes priority.'}</p>
        <p className="mt-2 text-muted-foreground">{pl
          ? 'W kolumnie zdjęcia możesz też podać ścieżki lub linki HTTPS oddzielone znakiem |. Pierwszy arkusz, do 10 wierszy i 2 MB.'
          : 'You can also list paths or HTTPS links in photos, separated by |. Use the first sheet, up to 10 rows and 2 MB.'}</p>
        <a className="inline-flex min-h-11 items-center text-clay underline" download="flipit.csv"
          href={'data:text/csv;charset=utf-8,' + encodeURIComponent('\uFEFF' + (pl
            ? 'folder;tytuł;opis;stan;cena;waluta;zdjęcia\nA1;Lampa;Bez klosza;Używana;35;PLN;A1/front.jpg|A1/back.jpg'
            : 'folder,title,description,condition,price,currency,photos\nA1,Lamp,No shade,Used,35,USD,A1/front.jpg|A1/back.jpg'))}>
          {pl ? 'Pobierz przykład CSV' : 'Download sample CSV'}
        </a>
    </details>}

    {!!sources.length && <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-lg bg-muted px-3 py-2 text-sm">
      <span className="min-w-0 break-all">{sources.length === 1 ? sources[0].path : (pl ? 'Wybrane pliki' : 'Selected files') + ' · ' + sources.length}</span>
      <Button type="button" disabled={busy} variant="ghost" onClick={() => { setSources([]); setError(''); }}>
        <X />{pl ? 'Wyczyść' : 'Clear'}
      </Button>
    </div>}

    {mode === 'link' && <div className="space-y-2 min-w-0">
      <Label htmlFor="intake-link">{pl ? 'Plik w chmurze lub dane magazynowe' : 'Cloud file or inventory feed'}</Label>
      <p className="text-sm text-muted-foreground">{pl
        ? 'Jednorazowy odczyt publicznego pliku lub widoku JSON. Wymaga HTTPS i CORS. Bez haseł i tokenów.'
        : 'One-time read from a public file or JSON database view. Requires HTTPS and CORS. No passwords or tokens.'}</p>
      <Input type="url" id="intake-link" autoComplete="off" disabled={busy} placeholder="https://…" value={link}
        onChange={event => setLink(event.target.value)} onKeyDown={event => {
          if (event.key === 'Enter') { event.preventDefault(); void addLink(); }
        }} />
      <Button type="button" disabled={busy || !link.trim()} onClick={addLink}>{pl ? 'Wczytaj plik' : 'Load file'}</Button>
    </div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {busy ? <Loader2 className="motion-safe:animate-spin" /> : !!sources.length &&
      <Button type="button" onClick={preview}>{pl ? 'Sprawdź przedmioty' : 'Review items'}</Button>}
  </>;
}
