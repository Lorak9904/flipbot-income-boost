import { useEffect, useRef, useState } from 'react';
import { getCurrentLanguage } from '@/components/language-utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { readOfferFile, readSelectedOffers } from '@/lib/selected-offers';
import { deleteComparison, listComparisons, saveComparison, type ComparisonPage } from '@/lib/api/price-comparisons';
import { conditions, currencies, extractOfferPrices, groupPrices, parsePrices, sources, type Observation } from '@/lib/price-comparisons';
import { formatPrice } from '@/lib/price-checker';
import type { OfferComparisonControls } from './useOfferComparison';

const conditionNames = {
  en: { NEW: 'New', USED: 'Used', DAMAGED: 'Damaged', REFURBISHED: 'Refurbished', UNSPECIFIED: 'Unspecified' },
  pl: { NEW: 'Nowy', USED: 'Używany', DAMAGED: 'Uszkodzony', REFURBISHED: 'Odnowiony', UNSPECIFIED: 'Nie określono' },
};

function PriceGroups({ rows }: { rows: Observation[] }) {
  const language = getCurrentLanguage();
  const pl = language === 'pl';
  return (
    <ul className="divide-y text-sm">
      {groupPrices(rows).map(({ source, currency, prices, median }) => (
        <li key={source + currency} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
          <strong>{pl && source === 'Shop' ? 'Sklep' : pl && source === 'Other' ? 'Inne' : source} · {currency} ({prices.length})</strong>
          {median !== null && <span>{pl ? 'Mediana' : 'Median'} <strong>{formatPrice(median, currency, language)}</strong></span>}
          <span className="w-full break-words text-muted-foreground">
            {prices.map(price => formatPrice(price, currency, language)).join(' · ')}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function PriceNotebook({ comparison }: { comparison: OfferComparisonControls }) {
  const { isAuthenticated, user } = useAuth();
  const owner = isAuthenticated && user ? user.id : null;
  return <Notebook key={owner ?? 'guest'} signedIn={owner !== null} comparison={comparison} />;
}

function Notebook({ signedIn, comparison }: { signedIn: boolean; comparison: OfferComparisonControls }) {
  const language = getCurrentLanguage();
  const pl = language === 'pl';
  const [label, setLabel] = useState('');
  const [condition, setCondition] = useState<typeof conditions[number]>('USED');
  const [text, setText] = useState('');
  const [pasteSource, setPasteSource] = useState<Observation['source'] | ''>('');
  const [history, setHistory] = useState<ComparisonPage | null>(null);
  const [pendingDelete, setPendingDelete] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const rows = parsePrices(text);
  const panel = comparison.editor;
  const showResults = pl ? 'Pokaż w wynikach' : 'Show in results';
  const canReadOffers = comparison.search?.marketplace === 'EBAY_PL';
  const notes = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (notes.current?.value) setText(notes.current.value);
    function revealNotebook() {
      if (!panel.current || window.location.hash !== '#compare-prices') return;
      const guide = panel.current.parentElement?.closest('details');
      if (guide) guide.open = true;
      panel.current.open = true;
      panel.current.scrollIntoView({ block: 'start' });
    }
    revealNotebook();
    window.addEventListener('hashchange', revealNotebook);
    return () => window.removeEventListener('hashchange', revealNotebook);
  }, [panel]);

  const perform = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setNotice('');
    setPendingDelete('');
    try {
      await action();
    } catch (error) {
      if (error instanceof Error && error.message === 'login') {
        setHistory(null);
        setNotice(pl ? 'Zaloguj się ponownie.' : 'Sign in again to access your history.');
      } else {
        setNotice(pl ? 'Nie udało się potwierdzić operacji. Sprawdź historię.' : 'Could not confirm the change. Check your saved comparisons.');
      }
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    if (!signedIn || !label.trim() || !rows?.length) return;
    void perform(async () => {
      await saveComparison({ label: label.trim(), condition, observations: rows });
      setLabel('');
      setText('');
      setHistory(null);
      setNotice(pl ? 'Zapisano na Twoim koncie.' : 'Comparison saved to your account.');
    });
  };

  return (
    <details id="compare-prices" ref={panel}
      className="ph-no-capture ph-mask scroll-mt-24 rounded-lg border bg-card px-4">
      <summary className="cursor-pointer py-3 font-medium">
        {pl ? 'Porównaj własne ceny i sprawdź historię' : 'Compare your own prices and view history'}
      </summary>
      <div className="space-y-3 pb-4">
        {comparison.search ? <p className="text-sm text-muted-foreground">
          {pl ? 'Dodaj ceny z innych serwisów do tej samej listy ofert.' :
            'Add prices from other marketplaces to the same list of offers.'}
        </p> : <p className="text-sm text-muted-foreground">
          {pl ? 'Wpisz ceny ofertowe podobnych przedmiotów lub wklej je z rozszerzenia FlipIt. Każde źródło i walutę liczymy osobno, poza wyceną eBay. Medianę pokazujemy od 3 cen.'
            : 'Enter asking prices for comparable items or paste them from the FlipIt extension. Each source and currency stays separate from eBay. The median appears from three prices.'}
        </p>}
        <fieldset className="space-y-2" disabled={busy}>
          <label className="flex flex-wrap items-center gap-2 text-sm">
            {pl ? 'Źródło wklejanych cen' : 'Source for pasted prices'}
            <select className="min-h-11 rounded-md border border-control bg-input px-3" value={pasteSource}
              onChange={event => { setPasteSource(event.target.value as typeof pasteSource); setNotice(''); }}>
              <option value="">{pl ? 'Własne wpisy' : 'Manual entries'}</option>
              {sources.map(source => <option key={source} value={source}>
                {pl && source === 'Shop' ? 'Sklep' : pl && source === 'Other' ? 'Inne' : source}
              </option>)}
            </select>
          </label>
          {pasteSource && <p className="text-sm text-muted-foreground">
            {pl ? 'Wklej tekst ofert. Pobierzemy tylko ceny w osobnych wierszach, np. 1 200 zł. Sprawdź je przed zapisaniem.'
              : 'Paste listing text. Only standalone prices like 1 200 zł or 45 EUR are extracted locally. Review them before saving.'}
          </p>}
          {canReadOffers && !pasteSource && <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <p className="flex-1 basis-64 text-muted-foreground">
              {pl ? 'Wklej skopiowane oferty z OLX, Allegro, Amazon, Empik, eBay lub Facebooka. Plik zostaje na urządzeniu.'
                : 'Paste listings from OLX, Allegro, Amazon, Empik, eBay or Facebook. Files stay on this device.'}
            </p>
            <label className="inline-flex min-h-11 cursor-pointer items-center rounded-md border border-control bg-input px-3 font-medium focus-within:ring-2 focus-within:ring-ring">
              {pl ? 'Wczytaj HTML' : 'Import HTML'}
              <input type="file" accept=".htm,.html,text/html" className="sr-only" onChange={async event => {
                const input = event.currentTarget;
                const file = input.files?.[0];
                input.value = '';
                if (!file) return;
                const offers = await readOfferFile(file);
                if (!input.isConnected) return;
                if (offers.length) {
                  setNotice('');
                  comparison.addOffers(offers);
                } else setNotice(pl ? 'Wybierz stronę HTML z ofertami do 10 MB.' : 'Choose a saved HTML results page up to 10 MB.');
              }} />
            </label>
          </div>}
          <Label htmlFor="compare-rows">{pl ? 'Jedna oferta w wierszu, np. OLX 120 PLN' : 'One offer per line, e.g. OLX 120 PLN'}</Label>
          <Textarea ref={notes} id="compare-rows" value={text} onChange={event => { setText(event.target.value); setNotice(''); }}
            onPaste={event => {
              if (canReadOffers) {
                const cards = readSelectedOffers(event.clipboardData.getData('text/html'));
                if (cards.length) {
                  event.preventDefault();
                  setNotice('');
                  comparison.addOffers(cards);
                  return;
                }
              }
              if (!pasteSource) return;
              event.preventDefault();
              const offers = extractOfferPrices(event.clipboardData.getData('text/plain'), pasteSource);
              const next = [text.trim(), ...offers].filter(Boolean).join('\n');
              if (!offers.length || !parsePrices(next)) {
                setNotice(pl ? 'Nie dodano cen. Sprawdź format i limit 20 ofert.' : 'No prices added. Check the format and the 20-offer limit.');
                return;
              }
              setText(next);
              setNotice((pl ? 'Dodane ceny' : 'Prices added') + ' · ' + offers.length);
            }}
            placeholder={'OLX 120 PLN\nOLX 150 PLN\nVinted 35 EUR'} spellCheck={false}
            className="min-h-24 text-base" aria-invalid={!rows} aria-describedby="compare-help" />
          <p id="compare-help" className="text-xs leading-5 text-muted-foreground">
            {sources.join(' · ')}<br />
            {currencies.join(' · ')}
          </p>
          {!rows && <p role="alert" className="text-sm text-destructive">
            {pl ? 'Sprawdź źródło, dodatnią cenę i walutę w każdym wierszu. Maksymalnie 20 ofert. Bez linków.' :
              'Check the source, positive price and currency on every line. Up to 20 offers. Leave out links.'}
          </p>}
          {!!rows?.length && comparison.search && (
            <Button type="button" onClick={() => comparison.show({
              label: label.trim() || comparison.search.term, condition, observations: rows,
            })}>{showResults}</Button>
          )}
          {!!rows?.length && !comparison.search && <PriceGroups rows={rows} />}
          {signedIn && !!rows?.length && (
            <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
              <div className="space-y-1">
                <Label htmlFor="comparison-name">{pl ? 'Przedmiot i wariant' : 'Item and variant'}</Label>
                <Input id="comparison-name" value={label} maxLength={100} placeholder="iPhone 13 128 GB"
                  onChange={event => setLabel(event.target.value)} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="comparison-condition">{pl ? 'Stan przedmiotu' : 'Item condition'}</Label>
                <select id="comparison-condition" className="block h-11 w-full rounded-md border border-control bg-input px-3 text-sm"
                  value={condition} onChange={event => setCondition(event.target.value as typeof condition)}>
                  {conditions.map(key => <option value={key} key={key}>{conditionNames[language][key]}</option>)}
                </select>
              </div>
              <Button type="button" onClick={save} disabled={!label.trim()}>{pl ? 'Zapisz porównanie' : 'Save comparison'}</Button>
            </div>
          )}
        </fieldset>
        {!signedIn && <p className="text-sm text-muted-foreground">
          {pl ? 'Ceny pozostają na tej stronie. Aby zapisać porównanie, zaloguj się przed wklejeniem cen.' :
            'Prices stay on this page. To save a comparison, sign in before pasting prices.'}
        </p>}
        <div role="status" className="text-sm">{busy ? (pl ? 'Chwileczkę…' : 'Working…') : notice}</div>
        {signedIn && <Button type="button" variant="outline" disabled={busy} onClick={() => {
          if (history) setHistory(null);
          else void perform(async () => setHistory(await listComparisons()));
        }}>{history ? (pl ? 'Ukryj historię' : 'Hide history') : (pl ? 'Moje porównania' : 'Saved comparisons')}</Button>}
        {history && (
          <div className="divide-y">
            {!history.results.length && <p className="text-sm">{pl ? 'Nie masz jeszcze zapisanych porównań.' : 'No saved comparisons yet.'}</p>}
            {history.results.map(item => (
              <div key={item.id} className="py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="break-words text-base font-medium">{item.label}</h3>
                    <p className="text-sm text-muted-foreground">{conditionNames[language][item.condition]} · {new Date(item.created_at).toLocaleString(pl ? 'pl-PL' : 'en-GB')}</p>
                  </div>
                  {comparison.search && <Button type="button" variant="outline" disabled={busy}
                    onClick={() => comparison.show(item)}>{showResults}</Button>}
                  {pendingDelete === item.id ? (
                    <div className="flex flex-wrap gap-1">
                      <Button type="button" variant="ghost" onClick={() => setPendingDelete('')}>{pl ? 'Anuluj' : 'Cancel'}</Button>
                      <Button type="button" variant="destructive" onClick={() => void perform(async () => {
                        await deleteComparison(item.id);
                        comparison.remove(item.id);
                        setHistory({ ...history, results: history.results.filter(other => other.id !== item.id) });
                      })}>{pl ? 'Potwierdź usunięcie' : 'Confirm deletion'}</Button>
                    </div>
                  ) : <Button type="button" variant="ghost" disabled={busy} onClick={() => setPendingDelete(item.id)}>
                    {pl ? 'Usuń' : 'Delete'}
                  </Button>}
                </div>
                <PriceGroups rows={item.observations} />
              </div>
            ))}
            {history.next && <Button type="button" variant="link" disabled={busy} onClick={() => void perform(async () => {
              const next = await listComparisons(history.next!);
              setHistory({ ...next, results: [...history.results, ...next.results] });
            })}>{pl ? 'Pokaż starsze' : 'Show older comparisons'}</Button>}
          </div>
        )}
      </div>
    </details>
  );
}
