import { ReadingLayout } from '@/components/ReadingLayout';
import { Link } from 'react-router-dom';
import { SEOHead } from '@/components/SEOHead';
import { usePageLanguage } from '@/hooks/use-page-language';
import { getRoutePath, type LocalizedRouteKey } from '@/lib/localized-routes';
import { getSeoMetadata } from '@/lib/seo-metadata';
import { MarketingCtaBanner } from '@/components/marketing/MarketingCtaBanner';

interface Section {
  heading: string;
  bodyParagraphs: string[];
}

interface FAQ {
  q: string;
  a: string;
}

interface RelatedLink {
  text: string;
  href: string;
}

interface CTA {
  title: string;
  description: string;
  buttonText: string;
  buttonLink: string;
  footerText?: string;
  footerLinkText?: string;
  footerLinkHref?: string;
}

interface SeoArticleLayoutProps {
  // SEO props
  routeKey: LocalizedRouteKey;
  keywords: string[];
  
  // Hero props
  heroLabel: string;
  heroTitle: string;
  heroTitleHighlight?: string;
  heroSubtitle: string;
  heroBadges?: string[];
  
  // Content props
  sections: Section[];
  faq?: FAQ[];
  
  // CTA props
  cta: CTA;
  
  // Related links
  relatedLinks: RelatedLink[];
  relatedLinksTitle?: string;
  sourceLinks?: RelatedLink[];
  sourceLinksTitle?: string;
  
  // Optional highlights box
  highlightsTitle?: string;
  highlights?: string[];
}

export const SeoArticleLayout = ({
  routeKey,
  keywords,
  heroLabel,
  heroTitle,
  heroTitleHighlight,
  heroSubtitle,
  heroBadges,
  sections,
  faq,
  cta,
  relatedLinks,
  relatedLinksTitle = 'Related Tutorials',
  sourceLinks,
  sourceLinksTitle,
  highlightsTitle,
  highlights,
}: SeoArticleLayoutProps) => {
  const language = usePageLanguage();
  const { title, description, lastModified, datePublished } = getSeoMetadata(routeKey, language);
  const canonicalUrl = `https://myflipit.live${getRoutePath(routeKey, language)}`;
  const publisher = { '@type': 'Organization', name: 'FlipIt', url: 'https://myflipit.live' };
  const articleStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: title,
    description,
    author: publisher,
    publisher,
    mainEntityOfPage: canonicalUrl,
    datePublished,
    dateModified: lastModified,
    inLanguage: language,
    keywords,
  };
  const polish = language === 'pl';
  const guidesPath = getRoutePath('articles', language);
  const guidesLabel = polish ? 'Poradniki' : 'Seller guides';
  const onThisPage = polish ? 'W tym poradniku' : 'In this guide';
  const highlightsLabel = language === 'pl' ? 'Najważniejsze punkty' : 'Key Points';
  const faqTitle = language === 'pl' ? 'Najczęstsze pytania' : 'Frequently Asked Questions';
  const sourcesTitle = sourceLinksTitle || (language === 'pl' ? 'Źródła' : 'Sources');
  
  // Build FAQ structured data if FAQ exists
  const faqStructuredData = faq && faq.length > 0 ? {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faq.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.a,
      },
    })),
  } : null;

  // Combine structured data
  const allStructuredData = faqStructuredData 
    ? [articleStructuredData, faqStructuredData]
    : articleStructuredData;

  return (
    <div className="container max-sm:px-[18px] py-8 sm:py-12">
      <SEOHead
        title={title}
        description={description}
        canonicalUrl={canonicalUrl}
        type="article"
        keywords={keywords}
        structuredData={allStructuredData}
        language={language}
      />
      {import.meta.env.SSR && faqStructuredData && (
        <script type="application/ld+json" data-seo-prerender
          dangerouslySetInnerHTML={{ __html: JSON.stringify(faqStructuredData).replace(/</g, '\\u003c') }}
        />
      )}

      <nav aria-label={polish ? 'Ścieżka nawigacji' : 'Breadcrumb'} className="mb-6 text-sm text-muted-foreground">
        <Link to={guidesPath} className="text-clay underline underline-offset-2">{guidesLabel}</Link>
        <span aria-hidden="true"> / </span>
        <span aria-current="page">{heroTitle}{heroTitleHighlight && ` ${heroTitleHighlight}`}</span>
      </nav>

      <ReadingLayout
        contentsLabel={onThisPage}
        contents={sections.map((section, index) => ({ id: `guide-section-${index + 1}`, label: section.heading }))}
        header={
          <>
            <p className="text-sm font-medium text-clay">{heroLabel}</p>
            <h1 className="text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
              {heroTitle}{heroTitleHighlight && ` ${heroTitleHighlight}`}
            </h1>
            <p className="text-lg leading-relaxed text-muted-foreground">{heroSubtitle}</p>
            {heroBadges && heroBadges.length > 0 && (
              <ul className="flex flex-wrap gap-2 text-sm">
                {heroBadges.map((badge) => (
                  <li key={badge} className="rounded-full border border-border bg-muted px-3 py-1">{badge}</li>
                ))}
              </ul>
            )}
          </>
        }
      >
        <div className="space-y-8">
          {highlights && highlights.length > 0 && (
            <section className="space-y-3 rounded-lg border border-border bg-muted p-4 sm:p-5">
              <h2 className="text-lg font-semibold">{highlightsTitle || highlightsLabel}</h2>
              <ul className="list-disc space-y-2 pl-5">
                {highlights.map((point) => <li key={point}>{point}</li>)}
              </ul>
            </section>
          )}

          {sections.map((section, index) => (
            <section key={section.heading} id={`guide-section-${index + 1}`} className="scroll-mt-24 space-y-3">
              <h2 className="text-2xl font-semibold tracking-tight">{section.heading}</h2>
              {section.bodyParagraphs.map((paragraph, paragraphIndex) => (
                <p key={paragraphIndex} className="leading-relaxed">{paragraph}</p>
              ))}
            </section>
          ))}

          {faq && faq.length > 0 && (
            <section className="space-y-4 border-t border-border pt-6">
              <h2 className="text-2xl font-semibold">{faqTitle}</h2>
              <div className="divide-y divide-border">
                {faq.map((item) => (
                  <div key={item.q} className="space-y-2 py-3">
                    <h3 className="font-semibold">{item.q}</h3>
                    <p className="leading-relaxed">{item.a}</p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {sourceLinks && sourceLinks.length > 0 && (
            <section className="space-y-3 border-t border-border pt-6">
              <h2 className="text-lg font-semibold">{sourcesTitle}</h2>
              <ul className="space-y-3 text-sm">
                {sourceLinks.map((source) => (
                  <li key={source.href}>
                    <a href={source.href} className="break-words text-clay underline underline-offset-2" rel="noreferrer">{source.text}</a>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {relatedLinks.length > 0 && (
            <section className="space-y-3 border-t border-border pt-6">
              <h2 className="text-lg font-semibold">{relatedLinksTitle}</h2>
              <ul className="space-y-3 text-sm">
                {relatedLinks.map((link) => (
                  <li key={link.href}>
                    <Link to={link.href} className="text-clay underline underline-offset-2">{link.text}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <MarketingCtaBanner
            title={cta.title}
            description={cta.description}
            primaryAction={{ text: cta.buttonText, href: cta.buttonLink }}
            footer={cta.footerText && (
              <>
                {cta.footerText}
                {cta.footerLinkText && cta.footerLinkHref && (
                  <>
                    {' '}
                    <Link to={cta.footerLinkHref} className="underline underline-offset-2">{cta.footerLinkText}</Link>
                  </>
                )}
              </>
            )}
          />
          <Link to={guidesPath} className="inline-block text-clay underline underline-offset-2">
            {polish ? 'Wróć do poradników' : 'Back to seller guides'}
          </Link>
        </div>
      </ReadingLayout>
    </div>
  );
};

export default SeoArticleLayout;
