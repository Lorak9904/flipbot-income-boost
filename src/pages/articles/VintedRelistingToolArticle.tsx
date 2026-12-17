import { usePageLanguage } from '@/hooks/use-page-language';
import { getLocalizedPathForLanguage } from '@/components/language-utils';
import { SeoArticleLayout } from '@/components/seo/SeoArticleLayout';
import { vintedRelistingToolTranslations } from './translations/vinted-relisting-tool.translations';

const keywords = [
  'vinted relisting tool',
  'vinted relist',
  'vinted repost item',
  'relisting automation',
  'vinted refresh listing',
  'vinted bump listing',
  'relist vinted items',
  'vinted automation',
  'vinted seller tool',
];

const VintedRelistingToolArticle = () => {
  const language = usePageLanguage();
  const t = vintedRelistingToolTranslations[language];
  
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
  ];

  const faq = [
    { q: t.faq1Question, a: t.faq1Answer },
    { q: t.faq2Question, a: t.faq2Answer },
    { q: t.faq3Question, a: t.faq3Answer },
    { q: t.faq4Question, a: t.faq4Answer },
  ];

  const relatedLinks = [
    { text: t.relatedLink1, href: getLocalizedPathForLanguage('/articles/cross-list-vinted-to-facebook-marketplace', language) },
    { text: t.relatedLink2, href: getLocalizedPathForLanguage('/articles/product-relister-for-vinted', language) },
    { text: t.relatedLink3, href: getLocalizedPathForLanguage('/automated-reselling-platform-guide', language) },
  ];
  const sourceLinks = language === 'pl'
    ? [
        { text: 'Vinted: zasady katalogu', href: 'https://www.vinted.pl/catalog-rules' },
        {
          text: 'Vinted: dlaczego ogłoszenie zostało ukryte lub usunięte',
          href: 'https://www.vinted.pl/help/62-dlaczego-ogloszenie-zostalo-ukryte-lub-usuniete',
        },
      ]
    : [
        { text: 'Vinted catalog rules', href: 'https://www.vinted.com/catalog-rules' },
        {
          text: 'Vinted: hiding, editing, or deleting listings',
          href: 'https://www.vinted.com/help/4/60-hiding-editing-or-deleting-listings',
        },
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
      routeKey={'vintedRelisting'}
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
      sourceLinks={sourceLinks}
      sourceLinksTitle={language === 'pl' ? 'Aktualne zasady Vinted' : 'Current Vinted guidance'}
    />
  );
};

export default VintedRelistingToolArticle;
