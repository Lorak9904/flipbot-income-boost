import { Link } from 'react-router-dom';
import { CheckCircle2, ChevronDown, ImageOff, Trash2 } from 'lucide-react';
import { getLocalizedPathForCurrentLanguage } from '@/components/language-utils';
import ImageUploader from '@/components/ImageUploader';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { SUPPORTED_CURRENCIES } from '@/lib/currency';
import { intakeBlocker, supplierPriceWarning, type IntakeRow } from '@/lib/draft-intake';
import { buildListingEditorUrl } from '@/lib/listing-editor/navigation';
import { formatPrice } from '@/lib/price-checker';
import { batchCopy } from './batch-copy';
import { ManualPostActions } from './ManualPostActions';

interface Props {
  row: IntakeRow;
  number: number;
  language: string;
  busy: boolean;
  uploading: boolean;
  expanded: boolean;
  onToggle: () => void;
  onChange: (change: Partial<IntakeRow>) => void;
  onRemove: (button: HTMLButtonElement) => void;
}

export function BatchItem({ row, number, language, busy, uploading, expanded, onToggle, onChange, onRemove }: Props) {
  const locale = language === 'pl' ? 'pl' : 'en';
  const t = batchCopy[locale];
  const blocker = intakeBlocker(row);
  const saved = row.state === 'saved';
  const locked = busy || saved || row.state === 'conflict' || row.state === 'unknown';
  const name = t.item + ' ' + number;
  const fieldWarnings = { ...row.fieldWarnings };
  if (row.price_review) delete fieldWarnings.price;
  const warnings = [...(row.warnings ?? []), ...Object.values(fieldWarnings)];
  const price = row.price.trim().replace(',', '.');
  const cover = row.images[0];
  const status = saved ? t.saved : row.state === 'unknown' ? t.retryStatus
    : !row.selected ? t.excluded : row.state === 'saving' ? t.saving
    : blocker ? t.blocked : warnings.length ? t.check : t.ready;
  const fields: Record<string, string> = { title: t.title, description: t.notes, price: t.price, currency: t.currency, images: t.photos, sku: t.sku };
  const error = blocker === 'invalid'
    ? t.invalid + ': ' + (row.invalidFields ?? []).map(key => fields[key] || t.item).join(', ')
    : blocker && t[blocker];
  const toggleLabel = expanded ? t.hide : locked ? t.details : t.edit;
  const id = row.id;
  const showFields = expanded || row.images.some(image => !image.isUploaded);
  return (
    <div role="group" id={'row-' + id} tabIndex={-1} aria-labelledby={'item-' + id}
      className="min-w-0 scroll-mt-24 scroll-mb-44 focus-visible:outline focus-visible:outline-2 focus-visible:outline-clay">
      <span className="sr-only" id={'item-' + id}>{name}{row.title ? ' — ' + row.title : ''}</span>
      <div className="flex items-center gap-2 py-2">
        {!saved && <label className="-ml-2 flex size-11 shrink-0 cursor-pointer items-center justify-center">
          <Checkbox aria-label={t.selected} checked={row.selected}
            disabled={busy || row.state === 'conflict'} onCheckedChange={checked => onChange({ selected: checked === true })} />
        </label>}
        <button type="button" id={'toggle-' + id} aria-expanded={expanded} aria-controls={'details-' + id}
          aria-label={toggleLabel + ' · ' + name} aria-describedby={'summary-' + id + ' status-' + id} onClick={onToggle}
          className="grid min-h-14 min-w-0 flex-1 grid-cols-[48px_minmax(0,1fr)_16px] items-center gap-x-2 gap-y-1 rounded-md py-1 text-left hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-clay sm:gap-x-3 sm:px-2 md:grid-cols-[56px_minmax(0,1fr)_auto_16px]">
          <span className="relative row-span-2 flex size-12 items-center justify-center rounded-md bg-muted md:row-span-1 md:size-14">
            {cover ? <img src={cover.preview || cover.url} alt="" className="size-full rounded-md object-cover" />
              : <ImageOff className="size-5 text-muted-foreground" aria-label={t.noPhoto} />}
            {row.images.length > 1 && <span className="absolute bottom-0 right-0 rounded bg-preview px-1 text-xs text-inverse">{row.images.length}</span>}
          </span>
          <span className="min-w-0" id={'summary-' + id}>
            <span className={'break-words font-semibold ' + (expanded ? 'block' : 'line-clamp-2')}>{row.title || name}</span>
            {(row.sku || row.sourceLabel) && <span className={'ph-no-capture ph-mask block text-xs text-muted-foreground ' + (expanded ? 'break-all' : 'truncate')}>
              {[row.sku && 'SKU ' + row.sku, row.sourceLabel].filter(Boolean).join(' · ')}
            </span>}
            {row.description && <span className={'break-words text-sm text-muted-foreground ' + (saved && expanded ? 'block whitespace-pre-line' : 'line-clamp-2')}>{row.description}</span>}
          </span>
          <span id={'status-' + id} className="col-start-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-0.5 break-words text-sm md:col-start-3 md:flex-col md:items-end">
            <span className="font-medium tabular-nums">{price && blocker !== 'badPrice'
              ? formatPrice(Number(price), row.currency, locale) : t.noPrice}</span>
            <span className={'flex items-center gap-1 text-xs font-medium ' +
              (saved ? 'text-confirmed' : blocker || warnings.length || row.state === 'unknown' ? 'text-attention' : 'text-muted-foreground')}>
              {saved && <CheckCircle2 className="size-4" />}{status}
            </span>
          </span>
          <ChevronDown className={'col-start-3 row-start-1 row-span-2 size-4 text-muted-foreground md:col-start-4 md:row-span-1 ' + (expanded ? 'rotate-180' : '')} />
        </button>
        {saved && <Button asChild variant="outline" className="shrink-0 px-3">
          <Link aria-label={t.review} to={getLocalizedPathForCurrentLanguage(buildListingEditorUrl({ mode: 'edit', itemId: row.draftId, fromBatch: true }))}>
            <span className="sm:hidden">{t.reviewShort}</span><span className="hidden sm:inline">{t.review}</span>
          </Link>
        </Button>}
      </div>
      {row.state === 'unknown' && <p role="alert" className="pb-2 text-sm text-attention">{t.unknown}</p>}
      {row.price_review && <p className="pb-2 text-sm text-attention">{supplierPriceWarning(row.price_review, language)}</p>}
      {error && !saved && <p role={row.state === 'invalid' || row.state === 'conflict' ? 'alert' : undefined}
        className="pb-2 text-sm text-attention">{error}</p>}
      <div hidden={!expanded} id={'details-' + id} className="space-y-3 pb-4">
        {saved ? expanded && <>
          {row.existing && <p className="text-sm text-muted-foreground">{t.existing}</p>}
          {!!warnings.length && <p className="text-sm text-attention">{warnings.join(' ')}</p>}
          <ManualPostActions title={row.title} description={row.description} images={row.images.map(image => image.url)} language={language} />
        </> : showFields && <>
          {!!warnings.length && <p className="text-sm text-attention">{warnings.join(' ')}</p>}
          {row.interruptedUpload && <Button type="button" variant="outline" disabled={locked}
            onClick={() => onChange({ interruptedUpload: false })}>{t.keep}</Button>}
          <div className="grid min-w-0 items-start gap-5 pt-1 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <div className="min-w-0 rounded-lg bg-preview p-4 text-inverse sm:p-5">
              <ImageUploader compactGallery images={row.images} onChange={images => onChange({ images })} isDisabled={locked || uploading} language={language} />
              {!cover && !error && <p className="mt-2 text-sm text-inverse/80">{t.photoLater}</p>}
            </div>
            <div className="min-w-0 space-y-3">
              <div><Label htmlFor={'title-' + id}>{t.title}</Label>
                <Input id={'title-' + id} value={row.title} maxLength={255} disabled={locked} onChange={e => onChange({ title: e.target.value })} /></div>
              <div><Label htmlFor={'notes-' + id}>{t.notes}</Label>
                <Textarea id={'notes-' + id} className="resize-y border-control bg-input text-base md:text-sm" value={row.description} maxLength={10000} disabled={locked}
                  placeholder={t.notesHint} onChange={e => onChange({ description: e.target.value })} /></div>
              <div className="grid grid-cols-[minmax(0,1fr)_6rem] items-end gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
                <div><Label htmlFor={'price-' + id}>{t.price}</Label>
                  <Input id={'price-' + id} inputMode="decimal" value={row.price} disabled={locked} aria-invalid={blocker === 'badPrice'}
                    onChange={e => onChange({ price: e.target.value })} /></div>
                <div><Label htmlFor={'currency-' + id}>{t.currency}</Label>
                  <Select value={row.currency} disabled={locked} onValueChange={currency => onChange({ currency })}>
                    <SelectTrigger id={'currency-' + id} className="h-11 border-control bg-input">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SUPPORTED_CURRENCIES.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}
                    </SelectContent>
                  </Select></div>
              </div>
              <div><Label htmlFor={'sku-' + id}>{t.sku}</Label>
                <Input id={'sku-' + id} value={row.sku || ''} maxLength={128} disabled={locked} className="ph-mask"
                  onChange={e => onChange({ sku: e.target.value })} />
                <p className="mt-1 text-xs text-muted-foreground">{t.private}</p></div>
            </div>
          </div>
          {!locked && <Button type="button" variant="ghost" disabled={uploading}
            onClick={event => onRemove(event.currentTarget)}><Trash2 />{t.remove}</Button>}
        </>}
      </div>
    </div>
  );
}
