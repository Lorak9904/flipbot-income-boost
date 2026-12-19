import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { getCurrentLanguage } from '@/components/language-utils';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { fetchSalesSummary, type SalesFailure, type SalesGroup, type SalesSummary } from '@/lib/api/price-check-sales';
import { getRoutePath } from '@/lib/localized-routes';
import { formatPrice } from '@/lib/price-checker';

const copy = {
  en: {
    title: 'Your Allegro sales',
    scope: 'Check your latest 50 orders marked as picked up. Only fully paid online orders with all search terms in the offer title qualify.',
    check: 'Check my sales',
    loading: 'Checking orders…',
    login: 'Sign in to check your sales',
    connect: 'Connect Allegro and allow access to orders',
    limited: 'Too many checks. Try again later.',
    unavailable: 'Couldn’t verify orders and returns. Try again later.',
    empty: 'No eligible matches in these orders.',
    median: 'Median unit price',
    single: 'Unit price',
    lines: 'Order lines',
    latest: 'Latest purchase',
    month: 'Month',
    limitedSample: 'Fewer than 5 lines give little evidence of a typical price.',
    history: 'Purchase dates are in UTC. Months may be incomplete. Item condition is unverified.',
    checked: 'Orders checked',
    excluded: 'Matching lines excluded',
    note: 'Shipping and orders with reported returns are excluded. Separate payment refunds aren’t checked.',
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
    single: 'Cena za sztukę',
    lines: 'Pozycje',
    latest: 'Ostatni zakup',
    month: 'Miesiąc',
    limitedSample: 'Mniej niż 5 pozycji to za mało, by określić typową cenę.',
    history: 'Daty zakupów podajemy w UTC. Miesiące mogą być niepełne. Nie weryfikujemy stanu przedmiotu.',
    checked: 'Sprawdzone zamówienia',
    excluded: 'Pominięte pasujące pozycje',
    note: 'Pomijamy dostawę i zamówienia ze zgłoszonym zwrotem. Nie sprawdzamy osobnych zwrotów płatności.',
  },
};

function CurrencyHistory({ group }: { group: SalesGroup }) {
  const language = getCurrentLanguage();
  const t = copy[language];
  const { currency, count, median, months = [], latest_purchase: latest } = group;
  const price = (amount: string) => formatPrice(Number(amount), currency, language);
  const monthLabel = new Intl.DateTimeFormat(language, { month: 'short', year: 'numeric', timeZone: 'UTC' });

  return (
    <div className="space-y-2 border-t border-border pt-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h4 className="font-medium">{currency} · {count === 1 ? t.single : t.median}</h4>
        <strong className="text-lg tabular-nums">{price(median)}</strong>
      </div>
      <p className="flex flex-wrap gap-x-4 text-muted-foreground">
        <span>{t.lines} {count}</span>
        {latest && (
          <span>{t.latest} <time dateTime={latest}>
            {new Date(latest).toLocaleDateString(language, { dateStyle: 'medium', timeZone: 'UTC' })}
          </time></span>
        )}
      </p>
      {months.length > 1 && (
        <div className="max-h-60 overflow-auto">
          <table className="w-full text-right tabular-nums">
            <caption className="sr-only">{t.title} · {currency}</caption>
            <thead className="sticky top-0 bg-card text-xs text-muted-foreground">
              <tr>
                <th scope="col" className="py-2 text-left font-medium">{t.month}</th>
                <th scope="col" className="px-2 font-medium">{t.lines}</th>
                <th scope="col" className="font-medium">{t.median}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {months.map((row) => (
                <tr key={row.month}>
                  <th scope="row" className="whitespace-nowrap py-2 text-left font-normal">
                    <time dateTime={row.month}>{monthLabel.format(new Date(row.month + '-01'))}</time>
                  </th>
                  <td className="px-2">{row.count}</td>
                  <td>{price(row.median)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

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
    <section className="ph-no-capture ph-mask my-4 space-y-3 rounded-lg border border-border bg-card p-4">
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
            {result.groups.map((group) => <CurrencyHistory key={group.currency} group={group} />)}
            {result.groups.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {t.history}{' '}
                {result.groups.some((group) => group.count < 5 || group.months?.some((row) => row.count < 5)) && t.limitedSample}
              </p>
            )}
            <p className="text-muted-foreground">{t.checked} {result.orders_checked} · {t.excluded} {result.excluded_lines}</p>
          </>
        )}
      </div>
    </section>
  );
}
