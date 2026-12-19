import { useState } from 'react';
import { ChevronDown, CircleHelp } from 'lucide-react';
import { Link } from 'react-router-dom';

import { getCurrentLanguage, getTranslations } from '@/components/language-utils';
import { useOfferComparison } from '@/components/price-checker/useOfferComparison';
import { PriceCheckForm, type PriceSearch } from '@/components/price-checker/PriceCheckForm';
import { PriceCheckResults } from '@/components/price-checker/PriceCheckResults';
import { PriceNotebook } from '@/components/price-checker/PriceNotebook';
import { SalesHistory } from '@/components/price-checker/SalesHistory';
import { SEOHead } from '@/components/SEOHead';
import { getRoutePath } from '@/lib/localized-routes';
import metadata from '@/lib/seo-page-metadata.json';
import { priceCheckerTranslations } from './price-checker-translations';

export default function PriceCheckerPage() {
  const t = getTranslations(priceCheckerTranslations);
  const language = getCurrentLanguage();
  const seo = metadata.priceChecker[language];
  const [search, setSearch] = useState<PriceSearch | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const result = search?.result;
  const comparison = useOfferComparison(search);

  const faq = [
    [t.howTitle, t.howBody],
    [t.itemsTitle, t.itemsBody],
    [t.limitsTitle, t.limitsBody],
    [t.faq1Question, t.faq1Answer],
    [t.faq2Question, t.faq2Answer],
    [t.faq3Question, t.faq3Answer],
    [t.faq4Question, t.faq4Answer],
  ];
  const canonicalUrl = `https://myflipit.live${getRoutePath('priceChecker', language)}`;
  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: seo.title.split(' | ')[0],
      url: canonicalUrl,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web',
      isAccessibleForFree: true,
      description: seo.description,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(([question, answer]) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEOHead
        title={seo.title}
        description={seo.description}
        canonicalUrl={canonicalUrl}
        keywords={language === 'pl'
          ? ['wycena przedmiotu', 'ile wart jest używany telefon', 'wycena laptopa', 'sprawdzanie cen eBay']
          : ['used item price checker', 'how much is my item worth', 'used phone value', 'eBay price checker']}
        structuredData={structuredData}
        language={language}
      />
      <div className="container max-w-4xl px-4 pb-8">
        <div className={'mx-auto flex max-w-2xl flex-col justify-center ' +
          (hasSearched ? 'py-6' : 'min-h-[calc(100svh-10rem)] py-10 sm:pb-[12svh]')}>
          <header className={'text-center ' + (hasSearched ? 'mb-4' : 'mb-7')}>
            <h1 className={'text-balance font-bold tracking-tight ' +
              (hasSearched ? 'text-2xl' : 'text-4xl sm:text-6xl')}>{t.title}</h1>
          </header>
          <PriceCheckForm result={result} onResult={next => {
            if (next) setHasSearched(true);
            setSearch(next);
          }} />
        </div>

        <div className="space-y-4">
          {search && <PriceCheckResults key={result?.id} comparison={comparison} />}
        </div>

        {search?.term && <SalesHistory query={search.term} />}
        <details className="group mx-auto max-w-2xl scroll-mt-24 pt-3"
          onToggle={event => {
            if (event.currentTarget.open && window.location.hash !== '#compare-prices') {
              event.currentTarget.scrollIntoView({ block: 'start' });
            }
          }}>
          <summary className="mx-auto flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-md px-3 text-sm font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
            <CircleHelp className="size-4" aria-hidden="true" />{t.guideTitle}
            <ChevronDown className="size-4 group-open:rotate-180" aria-hidden="true" />
          </summary>
          <div className="mt-4">
            <PriceNotebook comparison={comparison} />
            <div className="mt-5 divide-y border-y">
              {faq.map(([question, answer]) => (
                <article key={question} className="py-4">
                  <h2 className="text-lg font-semibold leading-snug">{question}</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">{answer}</p>
                </article>
              ))}
            </div>
            <Link to={getRoutePath('priceForEbay', language)} className="mt-4 inline-flex min-h-11 items-center text-clay underline hover:text-foreground">
              {t.guideCta}
            </Link>
          </div>
        </details>
      </div>
    </div>
  );
}
