import { ListingWalkthrough } from '@/components/marketing/ListingWalkthrough';
import { SEOHead } from '@/components/SEOHead';
import { usePageLanguage } from '@/hooks/use-page-language';
import { getLocalizedPathForLanguage } from '@/components/language-utils';
import { howItWorksTranslations } from './howitworks-translations';
import { getSeoMetadata } from '@/lib/seo-metadata';

const HowItWorksPage = () => {
  const language = usePageLanguage();
  const t = howItWorksTranslations[language];
  const seo = getSeoMetadata('howItWorks', language);
  const pageTitle = seo?.title ?? t.heroTitle;
  const pageDescription = seo?.description ?? t.heroDescription;
  const keywords = [
    'automated reselling platform',
    'marketplace automation',
    'automation for marketplaces',
    'ecommerce automation',
    'OLX automation',
    'Vinted automation',
    'eBay automation',
    'Allegro automation',
    'Etsy automation',
    'Vinted app',
    'marketplace automation software',
    'AI crosslisting',
    'marketplace listing tool',
  ];

  const steps = [
    { title: t.step1Title, description: t.step1Description },
    { title: t.step2Title, description: t.step2Description },
    { title: t.step3Title, description: t.step3Description },
  ];

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'HowTo',
    name: pageTitle,
    description: pageDescription,
    step: steps.map((step, index) => ({
      '@type': 'HowToStep',
      position: index + 1,
      name: step.title,
      text: step.description,
    })),
  };

  return (
    <>
      <SEOHead
        title={pageTitle}
        description={pageDescription}
        canonicalUrl="https://myflipit.live/how-it-works"
        keywords={keywords}
        structuredData={structuredData}
        language={language}
      />
      <ListingWalkthrough
        title={t.heroTitle}
        description={t.heroDescription}
        stepsTitle={t.stepsTitle}
        steps={steps}
        action={{ label: t.primaryCta, href: getLocalizedPathForLanguage('/get-started', language) }}
        numbered
      />
    </>
  );
};

export default HowItWorksPage;
