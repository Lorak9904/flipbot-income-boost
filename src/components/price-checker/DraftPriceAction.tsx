import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getCurrentLanguage } from '@/components/language-utils';
import { Button } from '@/components/ui/button';
import {
  Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { normalizeCurrency } from '@/lib/currency';
import { getRoutePath } from '@/lib/localized-routes';
import { stageCheckedPrice, validDraftPrice } from '@/lib/price-check-draft';
import { formatPrice } from '@/lib/price-checker';

interface DraftPriceActionProps {
  query: string;
  currency: string;
  median: number | null;
  condition?: string;
}

export function DraftPriceAction({ query, currency, median, condition }: DraftPriceActionProps) {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const language = getCurrentLanguage();
  const pl = language === 'pl';
  const [price, setPrice] = useState('');
  const [storageError, setStorageError] = useState(false);
  const supported = normalizeCurrency(currency);
  if (!supported || median === null || !Number.isFinite(median) || median <= 0) return null;

  const comparison = condition === 'NEW' ? (pl ? 'nowe' : 'new')
    : condition === 'USED' ? (pl ? 'używane' : 'used') : '';
  const valid = validDraftPrice(price);
  return (
    <Dialog onOpenChange={() => { setPrice(''); setStorageError(false); }}>
      <DialogTrigger asChild>
        <Button type="button" disabled={isLoading}>{pl ? 'Ustal cenę do ogłoszenia' : 'Set a listing price'}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] max-w-[calc(100%-2rem)] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{pl ? 'Cena nowego ogłoszenia' : 'Price for a new listing'}</DialogTitle>
          <DialogDescription>
            {pl ? 'Możesz zmienić cenę w szkicu. Nic nie zostanie opublikowane.'
              : 'You can edit the price in your draft. Nothing will be published.'}
            {!user && (pl ? ' Załóż konto lub zaloguj się w tej karcie w ciągu 15 minut.'
              : ' You have 15 minutes to sign up or sign in here.')}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault();
          if (!valid) return;
          const title = String(new FormData(event.currentTarget).get('title') || '');
          const id = stageCheckedPrice(title, price, supported, user?.id);
          if (!id) {
            setStorageError(true);
            return;
          }
          const target = `${getRoutePath('addItem', language)}?priceCheck=${id}`;
          navigate(user ? target : `${getRoutePath('login', language)}?register=1&returnTo=${encodeURIComponent(target)}`);
        }}>
          <div className="space-y-2">
            <Label htmlFor="checked-title">{pl ? 'Tytuł (opcjonalnie)' : 'Title (optional)'}</Label>
            <Input id="checked-title" name="title" defaultValue={query.slice(0, 255)} maxLength={255} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="checked-price">{pl ? 'Twoja cena' : 'Your price'} ({supported})</Label>
            <Input id="checked-price" inputMode="decimal" required value={price}
              onChange={event => setPrice(event.target.value)} aria-invalid={Boolean(price && !valid)} />
            {price && !valid && <p role="alert" className="text-sm text-destructive">
              {pl ? 'Wpisz dodatnią kwotę do 99 999 999,99 z maksymalnie dwoma miejscami po przecinku.'
                : 'Enter a positive amount up to 99,999,999.99 with at most two decimal places.'}
            </p>}
            <Button type="button" variant="link" className="h-auto whitespace-normal px-0"
              onClick={() => setPrice(median.toLocaleString(pl ? 'pl-PL' : 'en-US', {
                useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2,
              }))}>
              {pl ? 'Użyj mediany cen ofertowych' : 'Use median asking price'}
              {comparison && ` (${comparison})`} {formatPrice(median, supported, language)}
            </Button>
          </div>
          {storageError && <p role="alert" className="text-sm text-destructive">
            {pl ? 'Nie udało się zachować ceny w tej karcie.' : 'Could not save your price in this tab.'}
          </p>}
          <DialogFooter className="gap-2">
            <DialogClose asChild><Button type="button" variant="outline">{pl ? 'Anuluj' : 'Cancel'}</Button></DialogClose>
            <Button type="submit" className="whitespace-normal" disabled={!valid || isLoading}>
              {pl ? 'Użyj ceny w nowym szkicu' : 'Use price in new draft'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
