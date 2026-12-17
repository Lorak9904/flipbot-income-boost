import { usePageLanguage } from '@/hooks/use-page-language';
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
  const language = usePageLanguage();
  const content = getCustomerProblemArticleContent(articleKey, language);

  return (
    <SeoArticleLayout
      routeKey={articleKey}
      keywords={content.keywords}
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
