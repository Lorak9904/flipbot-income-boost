import { ListingWalkthrough } from '@/components/marketing/ListingWalkthrough';
import { SEOHead } from '@/components/SEOHead';
import { usePageLanguage } from '@/hooks/use-page-language';
import { getLocalizedPathForLanguage } from '@/components/language-utils';
import { getStartedTranslations } from './getstarted-translations';
import { getRoutePath } from '@/lib/localized-routes';
import { getSeoMetadata } from '@/lib/seo-metadata';

const keywords = [
  'marketplace automation',
  'AI crosslisting',
  'crosslisting automation',
  'OLX listing tool',
  'Vinted listing tool',
  'Facebook Marketplace listing tool',
  'eBay listing tool',
  'Allegro listing tool',
  'Etsy listing tool',
  'reseller tools',
  'ecommerce automation',
  'reselling side hustle',
];

const GetStartedPage = () => {
  const language = usePageLanguage();
  const t = getStartedTranslations[language];

  const seo = getSeoMetadata('getStarted', language);
  const pageTitle = seo?.title ?? t.pageTitle;
  const pageDescription = seo?.description ?? t.pageDescription;
  const localized = (path: string) => getLocalizedPathForLanguage(path, language);

  const steps = [
    { title: t.step1Title, description: t.step1Description },
    { title: t.step2Title, description: t.step2Description },
    { title: t.step3Title, description: t.step3Description },
  ];

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: pageTitle,
    description: pageDescription,
    url: `https://myflipit.live${getRoutePath('getStarted', language)}`,
    inLanguage: language === 'pl' ? 'pl-PL' : 'en-US',
    potentialAction: {
      '@type': 'RegisterAction',
      target: `https://myflipit.live${localized('/login?register=1')}`,
      name: t.primaryCta,
    },
  };

  return (
    <>
      <SEOHead
        title={pageTitle}
        description={pageDescription}
        canonicalUrl="https://myflipit.live/get-started"
        keywords={keywords}
        structuredData={structuredData}
        language={language}
      />
      <ListingWalkthrough
        title={t.heroTitle}
        description={t.heroDescription}
        stepsTitle={t.stepsTitle}
        steps={steps}
        action={{ label: t.primaryCta, href: localized('/login?register=1') }}
      />
    </>
  );
};

export default GetStartedPage;
