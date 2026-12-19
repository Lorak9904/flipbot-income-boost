import { useRef, useState } from 'react';
import { Camera, Loader2, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createPriceCheck } from '@/lib/api/price-checks';
import { canScanBarcode, scanGtin } from '@/lib/barcode-scan';
import { EBAY_PRICE_CHECK_MARKETS, normalizeGtin } from '@/lib/price-checker';
import { priceCheckerTranslations } from '@/pages/price-checker-translations';

const copy = {
  en: {
    search: 'Look up on eBay', searching: 'Searching eBay…',
    choose: 'Choose a title that matches your model. You can edit it in the draft.',
    empty: 'No matching titles on eBay. Check the number or enter the title yourself.',
    failed: 'Couldn’t search eBay. Try again or enter the title yourself.',
  },
  pl: {
    search: 'Wyszukaj na eBay', searching: 'Wyszukiwanie na eBay…',
    choose: 'Wybierz tytuł pasujący do Twojego modelu. Możesz go zmienić w szkicu.',
    empty: 'Brak pasujących tytułów na eBay. Sprawdź numer lub wpisz tytuł ręcznie.',
    failed: 'Nie udało się przeszukać eBay. Spróbuj ponownie lub wpisz tytuł ręcznie.',
  },
};

interface BarcodeLookupProps {
  language: string;
  currency: string;
  onTitle: (title: string) => void;
}

export function BarcodeLookup({ language, currency, onTitle }: BarcodeLookupProps) {
  const locale = language === 'pl' ? 'pl' : 'en';
  const t = copy[locale];
  const labels = priceCheckerTranslations[locale];
  const camera = useRef<HTMLInputElement>(null);
  const [barcode, setBarcode] = useState('');
  const [titles, setTitles] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<'scan' | 'search' | null>(null);

  function resetResults() {
    setError('');
    setTitles([]);
  }

  async function scan(file?: File) {
    if (!file || busy) return;
    resetResults();
    setBarcode('');
    setBusy('scan');
    const gtin = await scanGtin(file);
    if (gtin) setBarcode(gtin);
    else setError(labels.scanError);
    setBusy(null);
  }

  async function search() {
    if (busy) return;
    resetResults();
    const gtin = normalizeGtin(barcode);
    if (!gtin) return setError(labels.gtinError);
    setBusy('search');
    try {
      const market = EBAY_PRICE_CHECK_MARKETS.find(item => item.currency === currency);
      const result = await createPriceCheck({
        provider: 'ebay', search_mode: 'gtin', gtin, condition: '', limit: 10,
        marketplace_id: market?.id || (locale === 'pl' ? 'EBAY_PL' : 'EBAY_US'),
      });
      if (result.gtin && result.gtin !== gtin) return setError(t.failed);
      const matches = result.sampled_items.filter(item => !item.exclusion_reason)
        .map(item => item.title.trim().slice(0, 255)).filter(Boolean);
      if (result.status === 'no_results' || !matches.length) setError(t.empty);
      else setTitles([...new Set(matches)].slice(0, 3));
    } catch {
      setError(t.failed);
    } finally {
      setBusy(null);
    }
  }

  return (
    <form className="min-w-0 space-y-3" onSubmit={event => {
      event.preventDefault();
      event.stopPropagation();
      void search();
    }}>
      <fieldset disabled={!!busy} className="min-w-0 space-y-2">
        <Label htmlFor="intake-barcode">{labels.gtinLabel}</Label>
        <Input id="intake-barcode" inputMode="numeric" maxLength={32} value={barcode}
          aria-invalid={error === labels.gtinError} aria-describedby={error ? 'intake-barcode-error' : undefined}
          onChange={event => { setBarcode(event.target.value); resetResults(); }} />
        <div className="flex flex-wrap gap-2">
          {canScanBarcode && (
            <>
              <Button type="button" variant="outline" className="whitespace-normal" onClick={() => camera.current?.click()}>
                {busy === 'scan' ? <Loader2 aria-hidden className="motion-safe:animate-spin" /> : <Camera aria-hidden />}
                {labels.scan}
              </Button>
              <input ref={camera} type="file" accept="image/*" capture="environment" hidden aria-label={labels.scan}
                onChange={event => { void scan(event.target.files?.[0]); event.target.value = ''; }} />
            </>
          )}
          <Button type="submit">
            {busy === 'search' ? <Loader2 aria-hidden className="motion-safe:animate-spin" /> : <Search aria-hidden />}
            {busy === 'search' ? t.searching : t.search}
          </Button>
        </div>
      </fieldset>
      {error && <p id="intake-barcode-error" role="alert" className="text-sm text-destructive">{error}</p>}
      {titles.length > 0 && (
        <div className="space-y-2">
          <p role="status" className="text-sm">{t.choose}</p>
          {titles.map(title => (
            <Button key={title} type="button" variant="outline" onClick={() => onTitle(title)}
              className="w-full justify-start whitespace-normal text-left [overflow-wrap:anywhere]">{title}</Button>
          ))}
        </div>
      )}
    </form>
  );
}
