import { useEffect, useRef, useState } from 'react';
import { Barcode, Camera, ImageUp, Loader2, Pencil, Search } from 'lucide-react';

import { getCurrentLanguage, getTranslations } from '@/components/language-utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  createPriceCheck, PriceCheckRequestError, uploadPriceCheckImage,
  type PriceCheckFailureType, type PriceCheckResult, type PriceCheckSearchMode,
} from '@/lib/api/price-checks';
import { EBAY_NATIVE_IMAGE_MARKETS, EBAY_PRICE_CHECK_MARKETS, normalizeGtin } from '@/lib/price-checker';
import { priceCheckerTranslations } from '@/pages/price-checker-translations';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
type Scanner = new () => { detect(image: File): Promise<Array<{ rawValue: string; format: string }>> };
const BarcodeDetector = (globalThis as typeof globalThis & { BarcodeDetector?: Scanner }).BarcodeDetector;
const MODES = [
  { mode: 'keyword', label: 'keywordMode', Icon: Search },
  { mode: 'gtin', label: 'gtinMode', Icon: Barcode },
  { mode: 'image', label: 'imageMode', Icon: Camera },
] as const;

const defaultMarketplace = (language: 'en' | 'pl') => {
  if (language === 'pl') return 'EBAY_PL';
  const region = navigator.language.split('-')[1]?.toUpperCase();
  return EBAY_PRICE_CHECK_MARKETS.find(market => market.id === `EBAY_${region}`)?.id || 'EBAY_US';
};

export interface PriceSearch {
  result: PriceCheckResult | null;
  term: string;
  marketplace: string;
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
  const barcodeRef = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const [mode, setMode] = useState<PriceCheckSearchMode>('keyword');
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
  const [condition, setCondition] = useState(initialCondition || 'USED');
  const conditions: Record<string, string> = {
    USED: t.usedCondition, NEW: t.newCondition, ANY: t.anyCondition, UNSPECIFIED: t.unspecifiedCondition,
  };
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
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
  };

  const scanBarcode = async (file?: File) => {
    if (!file || !BarcodeDetector) return;
    resetResult();
    setBarcode('');
    setScanning(true);
    try {
      const codes = file.size <= 10 * 1024 * 1024 ? await new BarcodeDetector().detect(file) : [];
      const values = new Set(codes.filter(code => ['ean_8', 'ean_13', 'upc_a', 'itf'].includes(code.format))
        .map(code => normalizeGtin(code.rawValue)).filter(Boolean));
      if (values.size === 1) setBarcode([...values][0]!);
      else setError(t.scanError);
    } catch {
      setError(t.scanError);
    } finally {
      setScanning(false);
    }
  };

  const runPriceCheck = async (photo = image) => {
    if (submitting.current || scanning) return;
    resetResult();
    const gtin = mode === 'gtin' ? normalizeGtin(barcode) : undefined;
    if (mode === 'gtin' && !gtin) return setError(t.gtinError);
    if (mode === 'keyword' && query.trim().length < 3) return setError(t.keywordError);
    if (mode === 'image' && !photo) return setError(t.imageHint);

    submitting.current = true;
    setIsSubmitting(true);
    const term = mode === 'image' ? '' : gtin || query.trim();
    try {
      const uploaded = mode === 'image' && photo ? await uploadPriceCheckImage(photo) : null;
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
      onResult({ result: response, term: term || response.query, marketplace });
    } catch (requestError) {
      if (term) onResult({ result: null, term, marketplace });
      setError(errorCopy[requestError instanceof PriceCheckRequestError ? requestError.failureType : 'network']);
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  const chooseImage = (file?: File) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type) || !file.size || file.size > 10 * 1024 * 1024) {
      onResult(null);
      setImage(null);
      setError(t.imageHint);
      return;
    }
    setImage(file);
    void runPriceCheck(file);
  };

  return (
    <form onSubmit={event => { event.preventDefault(); event.stopPropagation(); void runPriceCheck(); }}
      className="space-y-3 rounded-lg border bg-card p-4 sm:p-5">
      <fieldset disabled={isSubmitting || scanning} className="grid min-w-0 gap-3">
        <legend className="sr-only">{t.detailsTitle}</legend>
        <div role="group" aria-label={t.searchMode}
          className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1 sm:w-fit">
          {MODES.map(({ mode: value, label, Icon }) => (
            <Button key={value} type="button" aria-pressed={mode === value} variant="ghost"
              className="gap-1 px-1 text-sm aria-pressed:bg-input aria-pressed:shadow-sm sm:gap-2 sm:px-5"
              onClick={() => {
                if (value === mode) return;
                setMode(value);
                resetResult();
              }}>
              <Icon aria-hidden="true" />
              {t[label]}
            </Button>
          ))}
        </div>

        {mode !== 'image' && (
          <div className="space-y-1">
            <Label htmlFor="price-check-query">{mode === 'gtin' ? t.gtinLabel : t.keywordLabel}</Label>
            <Input ref={inputRef} id="price-check-query" inputMode={mode === 'gtin' ? 'numeric' : 'text'}
              value={mode === 'gtin' ? barcode : query}
              onChange={event => {
                if (mode === 'gtin') setBarcode(event.target.value);
                else setQuery(event.target.value);
                resetResult();
              }}
              placeholder={mode === 'keyword' ? t.keywordPlaceholder : undefined}
              maxLength={mode === 'keyword' ? 100 : 32}
              aria-describedby={error ? 'price-check-error' : 'price-check-hint'}
              aria-invalid={error === t.gtinError || error === t.keywordError} />
            <p id="price-check-hint" className="text-xs leading-5 text-muted-foreground">
              {mode === 'gtin' ? t.gtinHint : t.keywordHint}
            </p>
            {mode === 'gtin' && BarcodeDetector && (
              <>
                <Button type="button" variant="outline" onClick={() => barcodeRef.current?.click()}>
                  {scanning ? <Loader2 className="motion-safe:animate-spin" /> : <Camera />}{t.scan}
                </Button>
                <input ref={barcodeRef} type="file" accept="image/*" capture="environment" hidden aria-label={t.scan}
                  onChange={event => {
                    void scanBarcode(event.target.files?.[0]);
                    event.target.value = '';
                  }} />
              </>
            )}
          </div>
        )}

        <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] items-end gap-2 sm:gap-4 md:grid-cols-[1.4fr_1fr_auto]">
          <div className="space-y-1">
            <Label htmlFor="price-check-market">{t.marketLabel}</Label>
            <Select value={marketplace} disabled={isSubmitting} onValueChange={value => {
              if (value) { setMarketplace(value); resetResult(); }
            }}>
              <SelectTrigger id="price-check-market" className="h-11 border-control bg-input px-2 sm:px-3">
                <SelectValue>
                  <span className="sm:hidden">{marketplace.slice(5)} · {market?.currency}</span>
                  <span className="hidden sm:inline">{market?.[language]} · {market?.currency}</span>
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {EBAY_PRICE_CHECK_MARKETS.map(item => (
                  <SelectItem key={item.id} value={item.id}>{item[language]} · {item.currency}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="price-check-condition">{t.conditionLabel}</Label>
            <Select disabled={isSubmitting} value={condition} onValueChange={value => {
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
          {mode !== 'image' && (
            <Button type="submit" disabled={!ready} className="col-span-2 md:col-span-1 md:min-w-44 disabled:opacity-100">
              {isSubmitting ? <Loader2 className="motion-safe:animate-spin" aria-hidden="true" /> : <Search aria-hidden="true" />}
              {isSubmitting ? t.submitting : t.submit}
            </Button>
          )}
        </div>

        {mode === 'image' && (
          <div className="space-y-2">
            <p className="text-sm">{(aiSearch ? t.aiPhoto : t.directPhoto).replace('{market}', market?.[language] || marketplace)}</p>
            <p className="text-xs leading-5 text-muted-foreground">{t.privacyNote}</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="button" variant={image ? 'outline' : 'default'} className="flex-1 whitespace-normal"
                onClick={() => fileRef.current?.click()}>
                {previewUrl ? <img src={previewUrl} alt="" className="size-10 rounded object-contain" /> : <ImageUp aria-hidden="true" />}
                {image ? t.imageReplace : t.imageDrop}
              </Button>
              <input ref={fileRef} type="file" aria-label={t.imageDrop} accept={IMAGE_TYPES.join(',')} hidden
                onChange={event => {
                  chooseImage(event.target.files?.[0]);
                  event.target.value = '';
                }} />
              {image && !isSubmitting && (
                <Button type="submit" className="whitespace-normal">{error ? t.retryPhoto : t.recheckPhoto}</Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">{t.imageHint}</p>
          </div>
        )}
      </fieldset>
      {isSubmitting && (
        <p role="status" className={mode === 'image' ? 'flex items-center gap-2 text-sm' : 'sr-only'}>
          {mode === 'image' && <Loader2 className="size-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />}
          {aiSearch ? t.identifying : t.submitting}
        </p>
      )}
      {error && (
        <div id="price-check-error" role="alert" className="rounded-md bg-error-surface p-3 text-sm text-destructive">
          <p className="font-semibold">{t.errorTitle}</p>
          {error}
        </div>
      )}
      {aiSearch && result?.query && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-sm">
          <p className="break-words">{t.identified} <strong>“{result.query}”</strong></p>
          <Button type="button" variant="outline" onClick={() => {
            setQuery(result.query);
            setMode('keyword');
            resetResult();
            requestAnimationFrame(() => inputRef.current?.focus());
          }}>
            <Pencil aria-hidden="true" />{t.refineQuery}
          </Button>
        </div>
      )}
    </form>
  );
}
