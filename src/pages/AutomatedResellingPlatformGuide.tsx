import { Link } from 'react-router-dom';
import { ReadingLayout } from '@/components/ReadingLayout';
import { SEOHead } from '@/components/SEOHead';
import { usePageLanguage } from '@/hooks/use-page-language';
import { getLocalizedPathForLanguage } from '@/components/language-utils';
import { guideTranslations } from './guide-translations';
import { MarketingCtaBanner } from '@/components/marketing/MarketingCtaBanner';
import { getRoutePath } from '@/lib/localized-routes';
import { getSeoMetadata } from '@/lib/seo-metadata';

const keywords = [
  'automated reselling platform',
  'AI crosslisting',
  'marketplace automation software',
  'OLX crosslisting tool',
  'Vinted crosslisting automation',
  'one photo crosslisting',
  'seller automation',
  'automation for marketplaces',
  'ecommerce automation',
  'OLX automation',
  'Vinted automation',
  'Allegro automation',
  'Etsy automation',
  'Vinted app',
];

const AutomatedResellingPlatformGuide = () => {
  const language = usePageLanguage();
  const t = guideTranslations[language];
  const getLocalized = (path: string) => getLocalizedPathForLanguage(path, language);

  const seo = getSeoMetadata('guide', language);
  const pageTitle = seo?.title ?? t.pageTitle;
  const pageDescription = seo?.description ?? t.pageDescription;
  const canonicalUrl = `https://myflipit.live${getRoutePath('guide', language)}`;

  const articleStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: pageTitle,
    description: pageDescription,
    author: {
      '@type': 'Organization',
      name: 'FlipIt',
      url: 'https://myflipit.live',
    },
    publisher: {
      '@type': 'Organization',
      name: 'FlipIt',
      logo: {
        '@type': 'ImageObject',
        url: 'https://myflipit.live/flipit-social-preview.png',
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    datePublished: '2025-09-23',
    dateModified: seo.lastModified,
    keywords,
  };

  const crosslistingHighlights = [t.crosslistingPoint1, t.crosslistingPoint2, t.crosslistingPoint3];
  const contents = [
    { id: 'key-points', label: t.widgetTitle },
    { id: 'overview', label: t.section1Title },
    { id: 'crosslisting', label: t.section2Title },
    { id: 'platforms', label: t.section3Title },
    { id: 'steps', label: t.stepsTitle },
    { id: 'sellers', label: t.whoBenefitsTitle },
    { id: 'roadmap', label: t.futureTitle },
    { id: 'questions', label: t.faqTitle },
  ];

  return (
    <div className="container max-sm:px-[18px] py-8 sm:py-12">
      <SEOHead
        title={pageTitle}
        description={pageDescription}
        canonicalUrl={canonicalUrl}
        type="article"
        keywords={keywords}
        structuredData={articleStructuredData}
        language={language}
      />

      <nav aria-label={language === 'pl' ? 'Ścieżka nawigacji' : 'Breadcrumb'} className="mb-6 text-sm">
        <Link to={getLocalized('/articles')} className="text-clay underline underline-offset-2">{language === 'pl' ? 'Poradniki' : 'Seller guides'}</Link>
      </nav>
      <ReadingLayout
        contentsLabel={language === 'pl' ? 'W tym poradniku' : 'In this guide'}
        contents={contents}
        header={
          <>
            <h1 className="text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{t.heroTitle} {t.heroTitleHighlight} {t.heroTitleEnd} {t.heroTitleBrand}</h1>
            <p className="text-lg leading-relaxed text-muted-foreground">{t.heroDescription}</p>
          </>
        }
      >
        <div className="space-y-7">
          <section id="key-points" className="scroll-mt-24 space-y-3 border-t border-border pt-6">
            <span className="text-sm font-medium text-clay">{t.widgetLabel}</span>
            <h2 className="mt-4 text-2xl font-semibold text-foreground sm:text-3xl">{t.widgetTitle}</h2>
            <ul className="mt-6 space-y-3 text-left text-foreground max-w-xl mx-auto">
              {crosslistingHighlights.map((point) => (
                <li key={point} className="flex items-start gap-2">
                  <span className="mt-[6px] h-2 w-2 flex-shrink-0 rounded-full bg-clay" aria-hidden="true" />
                  <span>{point}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Related Tutorials Section */}
          <section className="scroll-mt-24 space-y-3 border-t border-border pt-6">
            <h2 className="text-xl font-bold text-foreground mb-2">{t.relatedTutorialsTitle}</h2>
            <p className="text-muted-foreground text-sm mb-4">{t.relatedTutorialsDesc}</p>
            <ul className="space-y-2 mb-4">
              <li>
                <Link to={getLocalized('/articles/vinted-relisting-tool')} className="text-clay hover:text-foreground underline transition-colors">
                  {t.relatedTutorial1}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/articles/cross-list-vinted-to-facebook-marketplace')} className="text-clay hover:text-foreground underline transition-colors">
                  {t.relatedTutorial2}
                </Link>
              </li>
              <li>
                <Link to={getLocalized('/articles/product-relister-for-vinted')} className="text-clay hover:text-foreground underline transition-colors">
                  {t.relatedTutorial3}
                </Link>
              </li>
            </ul>
            <Link to={getLocalized('/articles')} className="text-clay hover:text-clay font-medium transition-colors">
              {t.viewAllTutorials}
            </Link>
          </section>

          {/* First content section */}
          <section id="overview" className="scroll-mt-24 space-y-3 border-t border-border pt-6">
            <h2 className="text-2xl font-bold text-foreground mb-6">{t.section1Title}</h2>
            <p className="text-foreground mb-4">
              {t.section1Para1}
            </p>
            <p className="text-foreground">
              {t.section1Para2}
            </p>
          </section>

          {/* What is section with gradient background */}
          <section id="crosslisting" className="scroll-mt-24 space-y-3 border-t border-border pt-6">
            <h2 className="text-2xl font-bold text-foreground mb-6">{t.section2Title}</h2>
            <p className="text-foreground mb-4">
              {t.section2Para1}
            </p>
            <p className="text-foreground">
              {t.section2Para2}
            </p>
          </section>

          {/* Introduction section with featured styling */}
          <section id="platforms" className="scroll-mt-24 space-y-3 border-t border-border pt-6">
            <h2 className="text-2xl font-bold text-foreground mb-6">{t.section3Title}</h2>
            <p className="text-foreground mb-4">
              {t.section3Para1}
            </p>
            <p className="text-foreground">
              {t.section3Para2} <Link to={getLocalized('/how-it-works')} className="text-clay underline hover:text-foreground">{t.section3LinkText}</Link>.
            </p>
          </section>

          {/* Steps section with cards */}
          <section id="steps" className="scroll-mt-24 space-y-3 border-t border-border pt-6">
            <h2 className="text-2xl font-bold text-foreground mb-4">{t.stepsTitle}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-border bg-background p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-clay/10 mb-4 border border-clay/20">
                  <span className="font-bold text-xl text-clay">1</span>
                </div>
                <p className="font-semibold text-foreground text-lg mb-2">{t.step1Title}</p>
                <p className="text-foreground">
                  {t.step1Description} <Link to={getLocalized('/login')} className="text-clay underline hover:text-foreground">{t.step1LinkText}</Link> {t.step1DescriptionEnd}
                </p>
              </div>

              <div className="rounded-lg border border-border bg-background p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-clay/10 mb-4 border border-clay/20">
                  <span className="font-bold text-xl text-clay">2</span>
                </div>
                <p className="font-semibold text-foreground text-lg mb-2">{t.step2Title}</p>
                <p className="text-foreground">
                  {t.step2Description}
                </p>
              </div>

              <div className="rounded-lg border border-border bg-background p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-clay/10 mb-4 border border-clay/20">
                  <span className="font-bold text-xl text-clay">3</span>
                </div>
                <p className="font-semibold text-foreground text-lg mb-2">{t.step3Title}</p>
                <p className="text-foreground">
                  {t.step3Description}
                </p>
              </div>

              <div className="rounded-lg border border-border bg-background p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-clay/10 mb-4 border border-clay/20">
                  <span className="font-bold text-xl text-clay">4</span>
                </div>
                <p className="font-semibold text-foreground text-lg mb-2">{t.step4Title}</p>
                <p className="text-foreground">
                  {t.step4Description}
                </p>
              </div>
            </div>
          </section>

          {/* Who can benefit section */}
          <section id="sellers" className="scroll-mt-24 space-y-3 border-t border-border pt-6">
            <h2 className="text-2xl font-bold text-foreground mb-6">{t.whoBenefitsTitle}</h2>
            <p className="text-foreground mb-4">
              {t.whoBenefitsText1}
            </p>
            <p className="text-foreground">
              {t.whoBenefitsText2}
            </p>
          </section>

          {/* What's next section */}
                  {/* What's next section */}
          <section id="roadmap" className="scroll-mt-24 space-y-3 border-t border-border pt-6">
            <h2 className="text-2xl font-bold text-foreground mb-4">{t.futureTitle}</h2>
            <div className="rounded-lg border border-border bg-muted p-5">
              <span className="text-sm font-medium text-clay">{t.roadmapHighlights}</span>
              <p className="mt-4 text-foreground">
                {t.futureDescription}
              </p>
              <ul className="mt-6 space-y-4 text-left text-foreground max-w-2xl mx-auto">
                <li className="flex items-start gap-3">
                  <span className="mt-[6px] h-3 w-3 flex-shrink-0 rounded-full bg-clay" aria-hidden="true" />
                  <span>{t.futurePoint1}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-[6px] h-3 w-3 flex-shrink-0 rounded-full bg-clay" aria-hidden="true" />
                  <span>{t.futurePoint2}</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-[6px] h-3 w-3 flex-shrink-0 rounded-full bg-clay" aria-hidden="true" />
                  <span>{t.futurePoint3}</span>
                </li>
              </ul>
            </div>
          </section>

          {/* FAQ section */}
          <section id="questions" className="scroll-mt-24 space-y-3 border-t border-border pt-6">
            <h2 className="text-2xl font-bold text-foreground mb-4">{t.faqTitle}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="rounded-lg border border-border bg-background p-4">
                <p className="font-semibold text-foreground text-lg mb-3">{t.faq1Question}</p>
                <p className="text-foreground">
                  {t.faq1Answer}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-background p-4">
                <p className="font-semibold text-foreground text-lg mb-3">{t.faq2Question}</p>
                <p className="text-foreground">
                  {t.faq2Answer}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-background p-4">
                <p className="font-semibold text-foreground text-lg mb-3">{t.faq3Question}</p>
                <p className="text-foreground">
                  {t.faq3Answer}
                </p>
              </div>
              <div className="rounded-lg border border-border bg-background p-4">
                <p className="font-semibold text-foreground text-lg mb-3">{t.faq4Question}</p>
                <p className="text-foreground">
                  {t.faq4Answer}
                </p>
              </div>
            </div>
          </section>

          {/* Call to Action Section */}
          <section className="scroll-mt-24 space-y-3 border-t border-border pt-6">
            <MarketingCtaBanner
              title={t.ctaTitle}
              description={t.ctaDescription}
              primaryAction={{ text: t.ctaButton, href: getLocalized('/get-started') }}
              footer={
                <>
                  {t.ctaFooterText}{' '}
                  <Link to={getLocalized('/login')} className="text-clay underline hover:text-foreground">
                    {t.ctaLoginLink}
                  </Link>
                  {t.ctaFooterMiddle}{' '}
                  <Link to={getLocalized('/how-it-works')} className="text-clay underline hover:text-foreground">
                    {t.ctaHowItWorksLink}
                  </Link>
                  .
                </>
              }
            />
          </section>
        </div>
      </ReadingLayout>
    </div>
  );
};

export default AutomatedResellingPlatformGuide;
