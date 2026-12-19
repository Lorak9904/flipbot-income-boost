import { useState } from 'react';
import { Link } from 'react-router-dom';

import { getCurrentLanguage, getTranslations } from '@/components/language-utils';
import { MarketplaceSources } from '@/components/price-checker/MarketplaceSources';
import { PriceCheckForm, type PriceSearch } from '@/components/price-checker/PriceCheckForm';
import { PriceCheckResults } from '@/components/price-checker/PriceCheckResults';
import { PriceNotebook } from '@/components/price-checker/PriceNotebook';
import { SalesHistory } from '@/components/price-checker/SalesHistory';
import { SEOHead } from '@/components/SEOHead';
import { getRoutePath } from '@/lib/localized-routes';
import { priceCheckerTranslations } from './price-checker-translations';

export default function PriceCheckerPage() {
  const t = getTranslations(priceCheckerTranslations);
  const language = getCurrentLanguage();
  const [search, setSearch] = useState<PriceSearch | null>(null);
  const result = search?.result;
  const sources = search?.term ? (
    <>
      <MarketplaceSources query={search.term} marketplaceId={search.marketplace} />
      <SalesHistory query={search.term} />
    </>
  ) : null;

  const faq = [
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
      name: t.title,
      url: canonicalUrl,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web',
      isAccessibleForFree: true,
      description: t.pageDescription,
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
        title={t.pageTitle}
        description={t.pageDescription}
        canonicalUrl={canonicalUrl}
        keywords={language === 'pl'
          ? ['wycena przedmiotu', 'ile wart jest używany telefon', 'wycena laptopa', 'sprawdzanie cen eBay']
          : ['used item price checker', 'how much is my item worth', 'used phone value', 'eBay price checker']}
        structuredData={structuredData}
        language={language}
      />
      <div className="container max-w-4xl px-4 py-6 sm:py-10">
        <header className="mb-5 space-y-2">
          <h1 className="text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{t.title}</h1>
          <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">{t.subtitle}</p>
        </header>

        <div className="space-y-4">
          <PriceCheckForm result={result} onResult={setSearch} />
          <PriceNotebook />
          {result?.sampled_items.length ? (
            <PriceCheckResults key={result.id} result={result}>{sources}</PriceCheckResults>
          ) : (
            <>
              {result && <div role="status" className="rounded-lg border bg-card p-4">
                <h2 className="text-lg font-semibold">{t.noResultsTitle}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t.noResultsBody}</p>
              </div>}
              {sources}
            </>
          )}
        </div>

        <section className="mt-10 grid gap-5 lg:grid-cols-3">
          {[
            [t.howTitle, t.howBody],
            [t.itemsTitle, t.itemsBody],
            [t.limitsTitle, t.limitsBody],
          ].map(([heading, body]) => (
            <div key={heading} className="border-t border-border pt-5">
              <h2 className="text-xl font-semibold text-foreground">{heading}</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{body}</p>
            </div>
          ))}
        </section>

        <section className="mt-10">
          <h2 className="text-2xl font-semibold text-foreground">{t.questionsTitle}</h2>
          <div className="mt-6 divide-y divide-border border-y border-border">
            {faq.map(([question, answer]) => (
              <article key={question} className="py-5">
                <h3 className="text-base font-medium text-foreground">{question}</h3>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">{answer}</p>
              </article>
            ))}
          </div>
          <Link to={getRoutePath('priceForEbay', language)} className="mt-6 inline-flex min-h-11 items-center text-clay underline hover:text-foreground">
            {t.guideCta}
          </Link>
        </section>
      </div>
    </div>
  );
}
