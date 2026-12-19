import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ChevronRight, ExternalLink, Search } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  getAmazonStatus, previewAmazon, searchAmazon,
  type AmazonProduct, type AmazonSearchType,
} from '@/lib/api/amazon';

const selectClass = 'min-h-11 w-full rounded-md border border-control bg-input px-3 text-base';
const fieldClass = 'flex min-w-0 flex-col gap-1 text-sm font-medium';

function requestError(error: Error, pl: boolean) {
  if (error.message === '400') return pl ? 'Sprawdź format wpisanych danych.' : 'Check the format of your entries.';
  if (error.message === '429') return pl ? 'Odczekaj chwilę i spróbuj ponownie.' : 'Wait a moment and try again.';
  if (error.message === 'amazon_authorization_failed') return pl ? 'Amazon odmówił dostępu. Sprawdź uprawnienia sprzedawcy.' : 'Amazon denied access. Check seller authorization.';
  if (['401', '403'].includes(error.message)) return pl ? 'Sprawdź, czy używasz właściwego konta FlipIt.' : 'Check that you are using the right FlipIt account.';
  return pl ? 'Nie udało się sprawdzić danych w Amazon. Spróbuj ponownie.' : 'Amazon could not complete this check. Try again.';
}

function AmazonOfferCheck({ product, pl }: { product: AmazonProduct; pl: boolean }) {
  const preview = useMutation({ mutationFn: previewAmazon, retry: false });
  const [priceError, setPriceError] = useState(false);
  return (
    <form
      className="space-y-4 border-t border-border pt-4"
      onChange={() => preview.reset()}
      onSubmit={event => {
        event.preventDefault();
        const fields = new FormData(event.currentTarget);
        const price = String(fields.get('price')).trim().replace(',', '.');
        if (Number(price) < 0.01) {
          setPriceError(true);
          event.currentTarget.querySelector<HTMLInputElement>('[name="price"]')?.focus();
          return;
        }
        preview.mutate({
          asin: product.asin,
          sku: String(fields.get('sku')).trim(),
          price,
          quantity: Number(fields.get('quantity')),
          condition: String(fields.get('condition')),
        });
      }}
    >
      <a className="inline-flex items-center gap-2 break-all text-sm underline" href={product.url} target="_blank" rel="noopener noreferrer">
        {pl ? 'Sprawdź produkt' : 'View product'} · {product.asin} <ExternalLink size={14} aria-hidden />
      </a>
      <fieldset disabled={preview.isPending} className="grid min-w-0 gap-4 sm:grid-cols-2">
        <label className={fieldClass}>SKU
          <Input name="sku" required maxLength={40} pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{0,39}" placeholder="SKU-001" />
        </label>
        <label className={fieldClass}>{pl ? 'Stan' : 'Condition'}
          <select className={selectClass} name="condition" required defaultValue="">
            <option value="" disabled>{pl ? 'Wybierz stan' : 'Select condition'}</option>
            <option value="new_new">{pl ? 'Nowy' : 'New'}</option>
            <option value="used_like_new">{pl ? 'Jak nowy' : 'Used – like new'}</option>
            <option value="used_very_good">{pl ? 'Używany – bardzo dobry' : 'Used – very good'}</option>
            <option value="used_good">{pl ? 'Używany – dobry' : 'Used – good'}</option>
            <option value="used_acceptable">{pl ? 'Używany – akceptowalny' : 'Used – acceptable'}</option>
          </select>
        </label>
        <label className={fieldClass}>{pl ? 'Cena (PLN)' : 'Price (PLN)'}
          <Input name="price" required inputMode="decimal" pattern="[0-9]{1,8}([.,][0-9]{1,2})?" placeholder={pl ? '49,99' : '49.99'}
            aria-invalid={priceError} onChange={() => setPriceError(false)} />
          {priceError && <span role="alert" className="text-destructive">{pl ? 'Minimalna cena to 0,01 zł.' : 'Enter at least 0.01 PLN.'}</span>}
        </label>
        <label className={fieldClass}>{pl ? 'Liczba sztuk' : 'Quantity'}
          <Input name="quantity" type="number" min={1} max={999} required defaultValue={1} />
        </label>
        <Button type="submit" className="min-h-11" disabled={preview.isPending}>
          {preview.isPending ? (pl ? 'Sprawdzam…' : 'Checking…') : (pl ? 'Sprawdź ofertę' : 'Validate offer')}
        </Button>
      </fieldset>
      <div role="status" className="space-y-1 break-words text-sm">
        {preview.error && <p className="text-destructive">{requestError(preview.error, pl)}</p>}
        {preview.data && (
          <>
            <p className="font-medium">{preview.data.status === 'VALID'
              ? (pl ? 'Oferta przeszła weryfikację. Nic nie opublikowano.' : 'Validation passed. Nothing was published.')
              : (pl ? 'Amazon wymaga zmian lub zgody na sprzedaż.' : 'Amazon requires changes or selling approval.')}</p>
            {preview.data.issues.map((issue, index) => <p key={index}>{issue.message}</p>)}
          </>
        )}
      </div>
    </form>
  );
}

export function AmazonCatalog({ userId, polish: pl }: { userId: string; polish: boolean }) {
  const access = useQuery({
    queryKey: ['amazon-status', userId], queryFn: getAmazonStatus, retry: false,
    gcTime: 0, staleTime: 0, refetchOnMount: 'always',
  });
  const [selected, setSelected] = useState<AmazonProduct | null>(null);
  const search = useMutation({
    mutationFn: ({ type, query }: { type: AmazonSearchType; query: string }) => searchAmazon(type, query),
    retry: false,
  });
  if (!access.isSuccess || !access.isFetchedAfterMount || access.data.available !== true) return null;

  return (
    <details className="group mt-5 rounded-lg border border-border bg-card p-4 sm:p-5">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-semibold">
        {pl ? 'Amazon.pl — wyszukaj produkt i sprawdź ofertę' : 'Amazon.pl — search and validate an offer'}
        <ChevronRight className="shrink-0 group-open:rotate-90" size={18} aria-hidden />
      </summary>
      <p className="mb-4 text-sm text-muted-foreground">
        {pl ? 'Wybierz produkt z katalogu Amazon.pl. Sprawdzisz ograniczenia i dane oferty bez publikacji.'
          : 'Match an existing Amazon.pl product and check selling restrictions and offer details without publishing.'}
      </p>
      <form className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-end" onChange={() => {
        search.reset();
        setSelected(null);
      }} onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setSelected(null);
        search.mutate({ type: data.get('type') as AmazonSearchType, query: String(data.get('query')).trim() });
      }}>
        <label className={fieldClass}>{pl ? 'Szukaj według' : 'Search by'}
          <select className={selectClass} name="type">
            <option value="keywords">{pl ? 'Słowa kluczowe' : 'Keywords'}</option>
            <option value="asin">ASIN</option>
            <option value="ean">EAN</option>
          </select>
        </label>
        <label className={`${fieldClass} flex-1`}>{pl ? 'Produkt lub kod' : 'Product or code'}
          <Input className="min-h-11" name="query" minLength={2} maxLength={200} required />
        </label>
        <Button className="min-h-11" type="submit" disabled={search.isPending}>
          <Search size={16} aria-hidden /> {pl ? 'Szukaj' : 'Search'}
        </Button>
      </form>
      <div className="mt-3 text-sm" role="status">
        {search.isPending && (pl ? 'Wyszukuję…' : 'Searching…')}
        {search.error && <p className="text-destructive">{requestError(search.error, pl)}</p>}
        {search.data?.items.length === 0 && (pl ? 'Brak wyników. Spróbuj innej nazwy lub kodu.' : 'No matches. Try another name or code.')}
      </div>
      {search.data && (
        <ul className="mb-4 divide-y divide-border">
          {search.data.items.map(item => (
            <li key={item.asin}>
              <button type="button" aria-pressed={selected?.asin === item.asin} onClick={() => setSelected(item)}
                className="w-full rounded-md p-3 text-left hover:bg-muted aria-pressed:bg-muted aria-pressed:ring-1 aria-pressed:ring-clay">
                <span className="block break-words text-sm font-medium">{item.title}</span>
                <span className="break-words text-xs text-muted-foreground">{[item.brand, item.asin].filter(Boolean).join(' · ')}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {selected && <AmazonOfferCheck key={selected.asin} product={selected} pl={pl} />}
    </details>
  );
}
