import { getCurrentLanguage } from '@/components/language-utils';
import { SeoArticleLayout } from '@/components/seo/SeoArticleLayout';
import { getRoutePath } from '@/lib/localized-routes';
import {
  getCustomerProblemArticleContent,
  type CustomerProblemArticleKey,
} from './customer-problem-articles';

interface CustomerProblemArticleProps {
  articleKey: CustomerProblemArticleKey;
}

const CustomerProblemArticle = ({ articleKey }: CustomerProblemArticleProps) => {
  const language = getCurrentLanguage();
  const content = getCustomerProblemArticleContent(articleKey, language);
  const canonicalUrl = `https://myflipit.live${getRoutePath(articleKey, language)}`;

  const articleStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: content.pageTitle.replace(/\s*\|\s*FlipIt$/i, ''),
    description: content.pageDescription,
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
    datePublished: '2026-08-20',
    dateModified: '2026-08-20',
    inLanguage: language,
    keywords: content.keywords,
  };

  return (
    <SeoArticleLayout
      title={content.pageTitle}
      description={content.pageDescription}
      canonicalUrl={canonicalUrl}
      keywords={content.keywords}
      articleStructuredData={articleStructuredData}
      heroLabel={content.heroLabel}
      heroTitle={content.heroTitle}
      heroTitleHighlight={content.heroTitleHighlight}
      heroSubtitle={content.heroSubtitle}
      heroBadges={content.heroBadges}
      highlightsTitle={content.highlightsTitle}
      highlights={content.highlights}
      sections={content.sections}
      faq={content.faq}
      relatedLinksTitle={content.relatedLinksTitle}
      relatedLinks={content.relatedLinks.map((link) => ({
        text: link.text,
        href: getRoutePath(link.routeKey, language),
      }))}
      sourceLinksTitle={content.sourcesTitle}
      sourceLinks={content.sources}
      cta={{
        title: content.ctaTitle,
        description: content.ctaDescription,
        buttonText: content.ctaButtonText,
        buttonLink: getRoutePath('getStarted', language),
        footerText: content.ctaFooterText,
        footerLinkText: content.ctaFooterLinkText,
        footerLinkHref: getRoutePath('login', language),
      }}
    />
  );
};

export default CustomerProblemArticle;
