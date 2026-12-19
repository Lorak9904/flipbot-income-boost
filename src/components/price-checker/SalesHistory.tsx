import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { getCurrentLanguage } from '@/components/language-utils';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { fetchSalesSummary, type SalesFailure, type SalesSummary } from '@/lib/api/price-check-sales';
import { getRoutePath } from '@/lib/localized-routes';
import { formatPrice } from '@/lib/price-checker';

const copy = {
  en: {
    title: 'Your Allegro sales',
    scope: 'Check the latest 50 orders marked as picked up. Only fully paid online orders with all search terms in the title qualify.',
    check: 'Check my sales',
    loading: 'Checking orders…',
    login: 'Sign in to check your sales',
    connect: 'Connect Allegro and allow access to orders',
    limited: 'Too many checks. Try again later.',
    unavailable: 'Couldn’t verify orders and returns. Try again later.',
    empty: 'No eligible matches in these orders.',
    median: 'Median unit price',
    lines: 'Matching order lines',
    checked: 'Orders checked',
    excluded: 'Matching lines excluded',
    note: 'Excludes shipping and orders with reported returns. Separate payment refunds aren’t checked.',
  },
  pl: {
    title: 'Twoja sprzedaż na Allegro',
    scope: 'Sprawdź 50 ostatnich zamówień oznaczonych jako odebrane. Uwzględniamy tylko zamówienia w pełni opłacone online, gdy tytuł oferty zawiera wszystkie szukane słowa.',
    check: 'Sprawdź moją sprzedaż',
    loading: 'Sprawdzanie zamówień…',
    login: 'Zaloguj się, aby sprawdzić sprzedaż',
    connect: 'Połącz Allegro i zezwól na dostęp do zamówień',
    limited: 'Osiągnięto limit sprawdzeń. Spróbuj później.',
    unavailable: 'Nie udało się potwierdzić zamówień i zwrotów. Spróbuj później.',
    empty: 'Brak pasujących pozycji spełniających kryteria.',
    median: 'Mediana ceny za sztukę',
    lines: 'Pasujące pozycje',
    checked: 'Sprawdzone zamówienia',
    excluded: 'Pominięte pasujące pozycje',
    note: 'Pomijamy dostawę i zamówienia ze zgłoszonym zwrotem. Nie sprawdzamy osobnych zwrotów płatności.',
  },
};

export function SalesHistory({ query }: { query: string }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const term = query.trim();
  if (isLoading || !isAuthenticated || !user || term.length > 100 || !/[\p{L}\p{N}]/u.test(term)) return null;
  return <PrivateSales key={`${user.id}:${term}`} query={term} />;
}

function PrivateSales({ query }: { query: string }) {
  const language = getCurrentLanguage();
  const t = copy[language];
  const [result, setResult] = useState<SalesSummary | SalesFailure | 'loading' | null>(null);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const checkSales = async () => {
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort(), 20_000);
    setResult('loading');
    try {
      setResult(await fetchSalesSummary(query, controller.signal));
    } catch {
      setResult('unavailable');
    } finally {
      window.clearTimeout(timeout);
    }
  };

  return (
    <section className="ph-no-capture ph-mask space-y-3 border-t border-border pt-5">
      <h3 className="text-lg font-semibold">{t.title}</h3>
      <p className="text-sm text-muted-foreground">{t.scope} {t.note}</p>
      {result === 'login' || result === 'connect' ? (
        <Link className="block text-sm font-medium underline" to={getRoutePath(result === 'login' ? 'login' : 'connectAccounts', language)}>
          {t[result]}
        </Link>
      ) : (
        <Button type="button" variant="outline" disabled={result === 'loading'} onClick={checkSales}>
          {result === 'loading' ? t.loading : t.check}
        </Button>
      )}
      <div role="status" className="space-y-2 text-sm">
        {(result === 'limited' || result === 'unavailable') && <p>{t[result]}</p>}
        {result && typeof result === 'object' && (
          <>
            {!result.groups.length && <p>{t.empty}</p>}
            {result.groups.map(({ currency, count, median }) => (
              <p key={currency}>
                {t.median} <strong>{formatPrice(Number(median), currency, language)}</strong> · {t.lines} {count}
              </p>
            ))}
            <p className="text-muted-foreground">{t.checked} {result.orders_checked} · {t.excluded} {result.excluded_lines}</p>
          </>
        )}
      </div>
    </section>
  );
}
