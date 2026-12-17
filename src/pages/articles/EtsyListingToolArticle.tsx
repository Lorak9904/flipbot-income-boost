import { usePageLanguage } from '@/hooks/use-page-language';
import { getLocalizedPathForLanguage } from '@/components/language-utils';
import { SeoArticleLayout } from '@/components/seo/SeoArticleLayout';
import { getRoutePath } from '@/lib/localized-routes';
import { etsyListingToolTranslations } from './translations/etsy-listing-tool.translations';

const keywords = [
  'etsy listing tool',
  'etsy listing automation',
  'etsy listing draft',
  'etsy seller tool',
  'etsy listing generator',
  'etsy product listing',
  'etsy shipping profile',
  'etsy active listings import',
  'narzedzie do ofert etsy',
  'automatyzacja etsy',
];

const EtsyListingToolArticle = () => {
  const language = usePageLanguage();
  const t = etsyListingToolTranslations[language];

  const sections = [
    {
      heading: t.section1Title,
      bodyParagraphs: [t.section1Para1, t.section1Para2],
    },
    {
      heading: t.section2Title,
      bodyParagraphs: [t.section2Para1, t.section2Para2],
    },
    {
      heading: t.section3Title,
      bodyParagraphs: [t.section3Para1, t.section3Para2],
    },
    {
      heading: t.section4Title,
      bodyParagraphs: [t.section4Para1, t.section4Para2],
    },
    {
      heading: t.section5Title,
      bodyParagraphs: [t.section5Para1, t.section5Para2],
    },
    {
      heading: t.section6Title,
      bodyParagraphs: [t.section6Para1, t.section6Para2],
    },
  ];

  const faq = [
    { q: t.faq1Question, a: t.faq1Answer },
    { q: t.faq2Question, a: t.faq2Answer },
    { q: t.faq3Question, a: t.faq3Answer },
    { q: t.faq4Question, a: t.faq4Answer },
    { q: t.faq5Question, a: t.faq5Answer },
  ];

  const relatedLinks = [
    {
      text: t.relatedLink1,
      href: getLocalizedPathForLanguage('/articles/how-to-price-items-for-ebay', language),
    },
    {
      text: t.relatedLink2,
      href: getLocalizedPathForLanguage('/articles/how-to-sell-on-allegro', language),
    },
    { text: t.relatedLink3, href: getRoutePath('guide', language) },
  ];

  const cta = {
    title: t.ctaTitle,
    description: t.ctaDescription,
    buttonText: t.ctaButtonText,
    buttonLink: getLocalizedPathForLanguage('/get-started', language),
    footerText: t.ctaFooterText,
    footerLinkText: t.ctaFooterLinkText,
    footerLinkHref: getLocalizedPathForLanguage('/login', language),
  };

  const highlights = [t.highlight1, t.highlight2, t.highlight3];

  return (
    <SeoArticleLayout
      routeKey={'etsyListingTool'}
      keywords={keywords}
      heroLabel={t.heroLabel}
      heroTitle={t.heroTitle}
      heroTitleHighlight={t.heroTitleHighlight}
      heroSubtitle={t.heroSubtitle}
      heroBadges={[t.heroBadge1, t.heroBadge2, t.heroBadge3]}
      highlightsTitle={t.highlightsTitle}
      highlights={highlights}
      sections={sections}
      faq={faq}
      cta={cta}
      relatedLinks={relatedLinks}
      relatedLinksTitle={t.relatedLinksTitle}
    />
  );
};

export default EtsyListingToolArticle;
