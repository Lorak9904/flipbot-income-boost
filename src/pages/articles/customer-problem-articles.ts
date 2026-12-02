import type { AppLanguage, LocalizedRouteKey } from '@/lib/localized-routes';
import rawContent from './content/customer-problem-articles.content.json';

export const CUSTOMER_PROBLEM_ARTICLE_KEYS = [
  'shopifyToAllegro',
  'bulkMarketplaceListings',
  'reuseProductCatalogue',
  'stockSyncAcrossChannels',
] as const;

export type CustomerProblemArticleKey = (typeof CUSTOMER_PROBLEM_ARTICLE_KEYS)[number];

interface ArticleSection {
  heading: string;
  bodyParagraphs: string[];
}

interface ArticleFaq {
  q: string;
  a: string;
}

interface ArticleRelatedLink {
  routeKey: LocalizedRouteKey;
  text: string;
}

interface ArticleSource {
  text: string;
  href: string;
}

export interface CustomerProblemArticleContent {
  pageTitle: string;
  pageDescription: string;
  cardTitle: string;
  cardDescription: string;
  cardBadge: string;
  heroLabel: string;
  heroTitle: string;
  heroTitleHighlight: string;
  heroSubtitle: string;
  heroBadges: string[];
  highlightsTitle: string;
  highlights: string[];
  sections: ArticleSection[];
  faq: ArticleFaq[];
  relatedLinksTitle: string;
  relatedLinks: ArticleRelatedLink[];
  sourcesTitle: string;
  sources: ArticleSource[];
  ctaTitle: string;
  ctaDescription: string;
  ctaButtonText: string;
  ctaFooterText: string;
  ctaFooterLinkText: string;
  keywords: string[];
}

type CustomerProblemArticleContentMap = Record<
  CustomerProblemArticleKey,
  Record<AppLanguage, CustomerProblemArticleContent>
>;

const content = rawContent as CustomerProblemArticleContentMap;

export const getCustomerProblemArticleContent = (
  articleKey: CustomerProblemArticleKey,
  language: AppLanguage,
): CustomerProblemArticleContent => content[articleKey][language];
