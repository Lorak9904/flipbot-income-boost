import { Link } from 'react-router-dom';
import { ChevronDown } from 'lucide-react';

import { SEOHead } from '@/components/SEOHead';
import { getCurrentLanguage, getLocalizedPathForLanguage } from '@/components/language-utils';
import { getSeoMetadata } from '@/lib/seo-metadata';
import { faqContent } from './faq-content';

const FAQPage = () => {
  const language = getCurrentLanguage();
  const copy = faqContent[language];
  const seo = getSeoMetadata('faq', language);
  const localized = (path: string) => getLocalizedPathForLanguage(path, language);
  const faqStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: language,
    mainEntity: copy.sections.flatMap((section) =>
      section.items.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: { '@type': 'Answer', text: item.answer },
      })),
    ),
  };

  return (
    <div className="container max-sm:px-[18px] max-w-4xl py-8 sm:py-12">
      <SEOHead
        title={seo?.title}
        description={seo?.description}
        structuredData={faqStructuredData}
        language={language}
      />

      <header className="mb-8 max-w-2xl space-y-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{copy.heroTitle}</h1>
        <p className="text-muted-foreground">{copy.heroDescription}</p>
      </header>

      <div className="space-y-6">
        {copy.sections.map((section) => (
          <section key={section.title} className="rounded-lg border border-border bg-card px-5 pt-4 sm:px-6">
            <h2 className="mb-2 text-lg font-semibold">{section.title}</h2>
            <div className="divide-y divide-border">
              {section.items.map((item) => (
                <details key={item.question} name="faq" className="group">
                  <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium hover:underline">
                    {item.question}
                    <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="pb-4 text-sm leading-relaxed text-muted-foreground">
                    <p>{item.answer}</p>
                    {'linkHref' in item && item.linkHref && (
                      <Link to={localized(item.linkHref)} className="mt-1 inline-flex min-h-11 items-center font-medium text-clay underline underline-offset-2">{item.linkText}</Link>
                    )}
                  </div>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>

      <section className="mt-8 border-t border-border pt-6">
        <h2 className="text-lg font-semibold">{copy.contactTitle}</h2>
        <p className="mt-2 leading-relaxed text-muted-foreground">
          {copy.contactBefore} <a href="mailto:myflipit@arrpo.com" className="text-clay underline underline-offset-2">myflipit@arrpo.com</a>, {copy.contactAfter}
        </p>
      </section>
    </div>
  );
};

export default FAQPage;
