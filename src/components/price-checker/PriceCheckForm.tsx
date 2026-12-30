import { useEffect, useRef, useState } from 'react';
import { Barcode, Camera, ImageUp, Keyboard, Loader2, Pencil, Search, SlidersHorizontal, X } from 'lucide-react';

import { getCurrentLanguage, getTranslations } from '@/components/language-utils';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { PriceCamera } from './PriceCamera';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  createPriceCheck, PriceCheckRequestError, uploadPriceCheckImage,
  type PriceCheckFailureType, type PriceCheckResult, type PriceCheckSearchMode,
} from '@/lib/api/price-checks';
import { fetchBuyBoxOffers } from '@/lib/api/buybox-offers';
import { scanGtin } from '@/lib/barcode-scan';
import type { MarketplaceListing } from '@/lib/api/marketplace-listings';
import { readOfferFile, readSelectedOffers } from '@/lib/selected-offers';
import { EBAY_NATIVE_IMAGE_MARKETS, EBAY_PRICE_CHECK_MARKETS, normalizeGtin } from '@/lib/price-checker';
import { priceCheckerTranslations } from '@/pages/price-checker-translations';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const toolButton = 'gap-1 px-1.5 sm:gap-2 sm:px-3';

const defaultMarketplace = (language: 'en' | 'pl') => {
  if (language === 'pl') return 'EBAY_PL';
  const region = navigator.language.split('-')[1]?.toUpperCase();
  return EBAY_PRICE_CHECK_MARKETS.find(market => market.id === `EBAY_${region}`)?.id || 'EBAY_US';
};

export interface PriceSearch {
  buybox?: ReturnType<typeof fetchBuyBoxOffers>;
  result: PriceCheckResult | null;
  term: string;
  fallbackName?: string;
  listingSources?: string[];
  initialOffers?: MarketplaceListing[];
  marketplace: string;
  condition: string;
}

interface PriceCheckFormProps {
  result: PriceCheckResult | null;
  onResult: (search: PriceSearch | null) => void;
  initialQuery?: string;
  initialMarket?: string;
  initialCondition?: string;
}

export function PriceCheckForm({ result, onResult, initialQuery, initialMarket, initialCondition }: PriceCheckFormProps) {
  const language = getCurrentLanguage();
  const t = getTranslations(priceCheckerTranslations);
  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [filters, setFilters] = useState(false);
  const submitting = useRef(false);
  const [useBarcode, setUseBarcode] = useState(false);
  const [query, setQuery] = useState(initialQuery?.trim().slice(0, 100) || '');
  const [barcode, setBarcode] = useState('');
  const [ready, setReady] = useState(false);
  // A visitor can type while the script is still downloading.
  useEffect(() => {
    if (inputRef.current?.value) setQuery(inputRef.current.value);
    setReady(true);
  }, []);
  const [marketplace, setMarketplace] = useState(initialMarket || (language === 'pl' ? 'EBAY_PL' : 'EBAY_US'));
  useEffect(() => {
    if (!initialMarket) setMarketplace(defaultMarketplace(language));
  }, [initialMarket, language]);
  const defaultCondition = initialCondition || (marketplace === 'EBAY_PL' ? 'ANY' : 'USED');
  const [selectedCondition, setCondition] = useState<string>();
  const condition = selectedCondition || defaultCondition;
  const conditions: Record<string, string> = {
    USED: t.usedCondition, NEW: t.newCondition, ANY: t.anyCondition, UNSPECIFIED: t.unspecifiedCondition,
  };
  const [image, setImage] = useState<File | null>(null);
  const mode: PriceCheckSearchMode = useBarcode ? 'gtin' : image ? 'image' : 'keyword';
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [identifiedQuery, setIdentifiedQuery] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [scanning, setScanning] = useState(false);
  const market = EBAY_PRICE_CHECK_MARKETS.find(item => item.id === marketplace);
  const aiSearch = mode === 'image' && !EBAY_NATIVE_IMAGE_MARKETS.has(marketplace);
  const errorCopy: Record<PriceCheckFailureType, string> = {
    timeout: t.timeoutError,
    rate_limited: t.rateLimitError,
    invalid_request: t.invalidRequestError,
    upload_failed: t.uploadError,
    network: t.networkError,
    provider_unavailable: t.providerError,
    image_unrecognized: t.imageUnrecognized,
    identification_unavailable: t.identificationUnavailable,
  };

  useEffect(() => {
    if (!image) {
      setPreviewUrl('');
      return;
    }
    const url = URL.createObjectURL(image);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);

  const resetResult = () => {
    onResult(null);
    setError('');
    setIdentifiedQuery('');
  };

  const showCode = (code: string) => {
    setCamera(false);
    setBarcode(code);
    resetResult();
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const runPriceCheck = async () => {
    if (submitting.current || scanning) return;
    resetResult();
    const gtin = mode === 'gtin' ? normalizeGtin(barcode) : undefined;
    if (mode === 'gtin' && !gtin) return setError(t.gtinError);
    if (mode === 'keyword' && query.trim().length < 3) return setError(t.keywordError);

    submitting.current = true;
    setIsSubmitting(true);
    const term = mode === 'image' ? '' : gtin || query.trim();
    const lookup = (value: string) => marketplace === 'EBAY_PL' && value
      ? fetchBuyBoxOffers(value, gtin ? query : '') : undefined;
    // Photos need the identified name. Text and barcodes can start immediately.
    const buybox = lookup(term);
    const finish = (result: PriceCheckResult | null, value: string, listingSources = result?.listing_sources) => {
      if (fileRef.current) onResult({
        result, term: value, marketplace, condition, buybox: buybox ?? lookup(value),
        fallbackName: gtin ? query.trim() : undefined, listingSources,
      });
    };
    try {
      const uploaded = mode === 'image' && image ? await uploadPriceCheckImage(image) : null;
      const response = await createPriceCheck({
        provider: 'ebay',
        marketplace_id: marketplace,
        search_mode: mode,
        query: mode === 'keyword' ? query.trim() : undefined,
        gtin,
        condition: condition === 'ANY' ? '' : condition,
        limit: 60,
        images: uploaded ? [{
          key: uploaded.key, filename: uploaded.filename,
          content_type: uploaded.content_type, size: uploaded.size,
        }] : undefined,
      });
      finish(response, term || response.query);
    } catch (requestError) {
      const identified = aiSearch && requestError instanceof PriceCheckRequestError ? requestError.identifiedQuery : '';
      if (identified) setIdentifiedQuery(identified);
      if (term || identified) finish(null, term || identified, requestError instanceof PriceCheckRequestError ? requestError.listingSources : undefined);
      setError(errorCopy[requestError instanceof PriceCheckRequestError ? requestError.failureType : 'network']);
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  const busy = scanning || isSubmitting;
  function compareSelection(offers: MarketplaceListing[]) {
    setImage(null);
    setError('');
    setIdentifiedQuery('');
    setQuery(offers[0].title.slice(0, 100));
    setMarketplace('EBAY_PL');
    onResult({ result: null, term: '', marketplace: 'EBAY_PL', condition, initialOffers: offers });
  }

  async function chooseImage(files: File[]) {
    if (busy || !files.length) return;
    setCamera(false);
    resetResult();
    const [file] = files;
    if (!useBarcode && files.length === 1 && /\.html?$/i.test(file.name)) {
      const offers = await readOfferFile(file);
      if (!fileRef.current) return;
      if (offers.length) compareSelection(offers);
      else setError(language === 'pl' ? 'Wybierz plik HTML z ofertami do 10 MB.' : 'Choose a results page saved as HTML, up to 10 MB.');
      return;
    }
    if (files.length !== 1 || !IMAGE_TYPES.includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
      if (useBarcode) setBarcode('');
      else setImage(null);
      setError(t.imageHint);
      return;
    }
    if (useBarcode) {
      setScanning(true);
      const code = await scanGtin(file);
      setScanning(false);
      showCode(code || '');
      if (!code) setError(t.scanError);
      return;
    }
    setImage(file);
  }

  function toggleBarcode() {
    setUseBarcode(!useBarcode);
    setImage(null);
    resetResult();
    requestAnimationFrame(() => inputRef.current?.focus());
  }

  function openFilePicker() {
    setCamera(false);
    fileRef.current?.click();
  }

  return (
    <form className="min-w-0 space-y-3" role="search" aria-label={t.detailsTitle}
      onSubmit={event => { event.preventDefault(); event.stopPropagation(); void runPriceCheck(); }}>
      <fieldset disabled={busy} className="min-w-0 space-y-3">
        <legend className="sr-only">{t.searchMode}</legend>
        <div className={'ph-no-capture ph-mask relative rounded-2xl border bg-input p-2 shadow-sm transition-colors focus-within:border-clay focus-within:ring-2 focus-within:ring-clay/20 sm:p-3 ' +
          (dragging ? 'border-clay' : 'border-control')}
          onDragOver={event => {
            if (!event.dataTransfer.types.includes('Files')) return;
            event.preventDefault();
            if (!busy) setDragging(true);
          }}
          onDragLeave={event => {
            if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
          }}
          onDrop={event => {
            if (!event.dataTransfer.files.length) return;
            event.preventDefault();
            setDragging(false);
            void chooseImage(Array.from(event.dataTransfer.files));
          }}
          onPaste={event => {
            if (!useBarcode && !busy) {
              const offers = readSelectedOffers(event.clipboardData.getData('text/html'));
              if (offers.length) {
                event.preventDefault();
                compareSelection(offers);
                return;
              }
            }
            if (!event.clipboardData.files.length) return;
            event.preventDefault();
            void chooseImage(Array.from(event.clipboardData.files));
          }}>
          {dragging && <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center rounded-2xl border-2 border-dashed border-clay bg-card font-semibold text-clay">
            {t.dropNow}
          </div>}
          <div className="flex min-h-14 items-center gap-2 pl-2 sm:pl-3">
            {image ? (
              <div className="flex min-w-0 flex-1 items-center gap-3">
                {previewUrl && <img src={previewUrl} alt="" className="size-12 rounded-md object-cover" />}
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{image.name}</span>
                <Button type="button" className="size-11" size="icon" variant="ghost" aria-label={t.removePhoto}
                  onClick={() => { setImage(null); resetResult(); requestAnimationFrame(() => inputRef.current?.focus()); }}>
                  <X />
                </Button>
              </div>
            ) : (
              <input ref={inputRef} id="price-check-query" inputMode={useBarcode ? 'numeric' : 'text'}
                className="h-14 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-lg"
                aria-label={useBarcode ? t.gtinLabel : t.keywordLabel}
                value={useBarcode ? barcode : query} autoComplete="off"
                onChange={event => {
                  if (useBarcode) setBarcode(event.target.value);
                  else setQuery(event.target.value);
                  resetResult();
                }}
                placeholder={useBarcode ? t.barcodePlaceholder : t.keywordPlaceholder}
                maxLength={useBarcode ? 32 : 100}
                aria-describedby={error ? 'price-check-error' : useBarcode ? 'price-check-hint' : undefined}
                aria-invalid={error === t.gtinError || error === t.keywordError} />
            )}
            <Button type="submit" size="icon" className="size-12 shrink-0 rounded-xl disabled:opacity-100 [&_svg]:size-6"
              disabled={!ready || busy} aria-label={t.submit} title={t.submit}>
              {busy ? <Loader2 className="motion-safe:animate-spin" aria-hidden="true" /> : <Search aria-hidden="true" />}
            </Button>
          </div>
          {useBarcode && marketplace === 'EBAY_PL' && (
            <input aria-label={t.barcodeFallback} placeholder={t.barcodeFallback} value={query} maxLength={100}
              autoComplete="off" className="min-h-11 w-full border-t bg-transparent px-2 text-base outline-none placeholder:text-muted-foreground"
              onChange={event => { setQuery(event.target.value); resetResult(); }} />
          )}
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-1 sm:gap-x-2">
            {useBarcode ? (
              <Button type="button" variant="ghost" className={toolButton} aria-label={t.scanLive} onClick={() => setCamera(true)}>
                <Camera /><span className="sm:hidden">{t.scanShort}</span><span className="hidden sm:inline">{t.scanLive}</span>
              </Button>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button type="button" variant="ghost" className={toolButton}><Camera />{image ? t.imageReplace : t.imageMode}</Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start">
                  <DropdownMenuItem className="min-h-11" onSelect={() => setCamera(true)}><Camera />{t.photoTitle}</DropdownMenuItem>
                  <DropdownMenuItem className="min-h-11" onSelect={openFilePicker}><ImageUp />{t.imageDrop}</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <input ref={fileRef} type="file" aria-label={useBarcode ? t.scanFile : t.imageDrop}
              accept={IMAGE_TYPES.join(',')} hidden onChange={event => {
                void chooseImage(Array.from(event.target.files || []));
                event.target.value = '';
              }} />
            <Button type="button" variant="ghost" aria-pressed={useBarcode} className={toolButton} onClick={toggleBarcode}>
              {useBarcode ? <Keyboard /> : <Barcode />}{useBarcode ? t.keywordMode : t.gtinMode}
            </Button>
            <Button type="button" variant="ghost" aria-expanded={filters} aria-controls="price-filters"
              className="ml-auto min-w-11 px-2 text-muted-foreground aria-expanded:bg-muted sm:px-3"
              aria-label={t.settings} title={t.settings} onClick={() => setFilters(!filters)}>
              <SlidersHorizontal /><span className="hidden sm:inline">{t.settings}</span>
              {(condition !== defaultCondition || (ready && marketplace !== (initialMarket || defaultMarketplace(language)))) &&
                <span className="size-2 rounded-full bg-clay" />}
            </Button>
          </div>
        </div>
        {useBarcode && <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm text-muted-foreground">
          <p id="price-check-hint">{t.gtinHint}</p>
          <Button type="button" variant="link" className="px-0" onClick={openFilePicker}><ImageUp />{t.scanFile}</Button>
        </div>}
        {image && <div className="space-y-1 text-sm">
          <p>{(aiSearch ? t.aiPhoto : t.directPhoto).replace('{market}', market?.[language] || marketplace)}</p>
          <p className="text-xs leading-5 text-muted-foreground">{t.privacyNote}</p>
        </div>}
        <div id="price-filters" hidden={!filters}>
          <div className="grid items-end gap-3 rounded-lg border bg-card p-3 sm:grid-cols-[1.4fr_1fr]">
            <div className="space-y-1">
              <Label htmlFor="price-check-market">{t.marketLabel}</Label>
              <Select value={marketplace} disabled={busy} onValueChange={value => {
                if (value) { setMarketplace(value); resetResult(); }
              }}>
                <SelectTrigger id="price-check-market" className="h-11 border-control bg-input px-2 sm:px-3">
                  <SelectValue>
                    <span className="sm:hidden">{marketplace.slice(5)} · {market?.currency}</span>
                    <span className="hidden sm:inline">{market?.[language].replace(/^eBay /, '')} · {market?.currency}</span>
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {EBAY_PRICE_CHECK_MARKETS.map(item => (
                    <SelectItem key={item.id} value={item.id}>{item[language].replace(/^eBay /, '')} · {item.currency}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="price-check-condition">{t.conditionLabel}</Label>
              <Select disabled={busy} value={condition} onValueChange={value => {
                if (value) { setCondition(value); resetResult(); }
              }}>
                <SelectTrigger id="price-check-condition" className="h-11 border-control bg-input px-2 sm:px-3">
                  <SelectValue>{conditions[condition]}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(conditions).map(([value, label]) => (
                    <SelectItem key={value} value={value}>{label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </fieldset>
      {isSubmitting && <p role="status" className="text-center text-sm text-muted-foreground">{aiSearch ? t.identifying : t.submitting}</p>}
      {error && (
        <div id="price-check-error" role="alert" className="rounded-md bg-error-surface p-3 text-sm text-destructive">
          <p className="font-semibold">{t.errorTitle}</p>
          {error}
        </div>
      )}
      {aiSearch && (result?.query || identifiedQuery) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-sm">
          <p className="min-w-0 break-words">{t.identified} <strong>“{result?.query || identifiedQuery}”</strong></p>
          <Button type="button" variant="outline" onClick={() => {
            setQuery(result?.query || identifiedQuery);
            setImage(null);
            resetResult();
            requestAnimationFrame(() => inputRef.current?.focus());
          }}>
            <Pencil aria-hidden="true" />{t.refineQuery}
          </Button>
        </div>
      )}
      {camera && <PriceCamera barcode={useBarcode} onClose={() => setCamera(false)} onUpload={openFilePicker}
        onPhoto={file => void chooseImage([file])} onCode={showCode} />}
    </form>
  );
}
