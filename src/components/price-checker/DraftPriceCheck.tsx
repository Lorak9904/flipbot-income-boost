import { useState } from 'react';
import { getCurrentLanguage } from '@/components/language-utils';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { MarketplaceSources } from './MarketplaceSources';
import { PriceCheckForm, type PriceSearch } from './PriceCheckForm';
import { PriceCheckResults } from './PriceCheckResults';

interface Props {
  title: string;
  currency: string;
  condition?: string;
  disabled: boolean;
  onApply: (price: string) => void;
}

const markets: Record<string, string> = { PLN: 'EBAY_PL', EUR: 'EBAY_DE', USD: 'EBAY_US', GBP: 'EBAY_GB' };

export function DraftPriceCheck({ title, currency, condition, disabled, onApply }: Props) {
  const pl = getCurrentLanguage() === 'pl';
  const [open, setOpen] = useState(false);
  const label = pl ? 'Porównaj ceny' : 'Compare prices';
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button type="button" disabled={disabled} variant="link" className="px-0">{label}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[96vw] max-w-3xl overflow-y-auto p-3 sm:p-5">
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>
            {pl ? 'Sprawdź model, stan i kraj przed wyszukaniem. Tylko Ty możesz zmienić cenę szkicu.'
              : 'Check the model, condition and market before searching. Your draft price only changes if you apply the median.'}
          </DialogDescription>
        </DialogHeader>
        {open && <DraftComparison title={title} currency={currency} condition={condition}
          onApply={price => { onApply(price); setOpen(false); }} />}
      </DialogContent>
    </Dialog>
  );
}

function DraftComparison({ title, currency, condition, onApply }: Omit<Props, 'disabled'>) {
  const [search, setSearch] = useState<PriceSearch | null>(null);
  const result = search?.result;
  const sources = search?.term ? <MarketplaceSources query={search.term} marketplaceId={search.marketplace} /> : null;
  return (
    <>
      <PriceCheckForm initialQuery={title} initialMarket={markets[currency]}
        initialCondition={/^(new|now[aye])$/i.test(condition?.trim() || '') ? 'NEW' : 'USED'}
        result={result} onResult={setSearch} />
      {result?.sampled_items.length ? (
        <PriceCheckResults key={result.id} result={result} draft={{ currency, onApply }}>{sources}</PriceCheckResults>
      ) : (
        <>
          {result && <p role="status">{getCurrentLanguage() === 'pl' ? 'Brak pasujących ofert.' : 'No comparable offers found.'}</p>}
          {sources}
        </>
      )}
    </>
  );
}
