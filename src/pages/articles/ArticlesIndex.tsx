import { Link } from 'react-router-dom';
import { SEOHead } from '@/components/SEOHead';
import { getCurrentLanguage, getLocalizedPathForLanguage, getTranslations } from '@/components/language-utils';
import { articlesIndexTranslations } from './translations/articles-index.translations';
import { MarketingCtaBanner } from '@/components/marketing/MarketingCtaBanner';
import { FirstListingGuideCard } from '@/components/onboarding/FirstListingGuideCard';
import { getRoutePath } from '@/lib/localized-routes';
import { getSeoMetadata } from '@/lib/seo-metadata';
import {
  CUSTOMER_PROBLEM_ARTICLE_KEYS,
  getCustomerProblemArticleContent,
} from './customer-problem-articles';

const keywords = [
  'marketplace automation tutorials',
  'vinted automation guide',
  'reselling tutorials',
  'crosslisting guide',
  'ebay pricing guide',
  'allegro selling guide',
  'etsy listing tool',
  'etsy listing automation',
  'marketplace pricing',
  'facebook marketplace automation',
  'olx automation',
  'shopify to allegro',
  'bulk marketplace listings',
  'marketplace inventory sync',
  'reuse product catalogue',
  'reseller tools',
];

const ArticlesIndex = () => {
  const t = getTranslations(articlesIndexTranslations);
  const language = getCurrentLanguage();
  const canonicalUrl = `https://myflipit.live${getRoutePath('articles', language)}`;
  const seo = getSeoMetadata('articles', language);
  const getLocalized = (path: string) => getLocalizedPathForLanguage(path, language);

  const breadcrumbStructuredData = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: 'https://myflipit.live',
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: 'Articles',
        item: canonicalUrl,
      },
    ],
  };

  const customerProblemArticles = CUSTOMER_PROBLEM_ARTICLE_KEYS.map((articleKey) => {
    const content = getCustomerProblemArticleContent(articleKey, language);
    return {
      title: content.cardTitle,
      description: content.cardDescription,
      href: getRoutePath(articleKey, language),
    };
  });

  const articles = [
    ...customerProblemArticles,
    {
      title: t.article1Title,
      description: t.article1Description,
      href: getLocalized('/articles/vinted-relisting-tool'),
    },
    {
      title: t.article2Title,
      description: t.article2Description,
      href: getLocalized('/articles/cross-list-vinted-to-facebook-marketplace'),
    },
    {
      title: t.article3Title,
      description: t.article3Description,
      href: getLocalized('/articles/product-relister-for-vinted'),
    },
    {
      title: t.article4Title,
      description: t.article4Description,
      href: getLocalized('/articles/how-to-sell-on-allegro'),
    },
    {
      title: t.article5Title,
      description: t.article5Description,
      href: getLocalized('/articles/how-to-price-items-for-ebay'),
    },
    {
      title: t.article6Title,
      description: t.article6Description,
      href: getLocalized('/articles/ebay-active-listings-vs-sold-prices'),
    },
    {
      title: t.article7Title,
      description: t.article7Description,
      href: getLocalized('/articles/olx-listing-automation-by-country'),
    },
    {
      title: t.article8Title,
      description: t.article8Description,
      href: getLocalized('/articles/etsy-listing-tool'),
    },
    {
      title: t.article9Title,
      description: t.article9Description,
      href: getLocalized('/articles/how-much-is-my-used-item-worth'),
    },
  ];

  return (
    <div className="container max-sm:px-[18px] py-8 sm:py-12">
      <SEOHead
        title={seo?.title ?? t.pageTitle}
        description={seo?.description ?? t.pageDescription}
        canonicalUrl={canonicalUrl}
        type="website"
        keywords={keywords}
        structuredData={breadcrumbStructuredData}
        language={language}
      />

      <header className="mb-8 max-w-2xl space-y-3">
        <h1 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{t.heroTitle}</h1>
        <p className="leading-relaxed text-muted-foreground">{t.heroSubtitle}</p>
      </header>

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
          <li key={article.href} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
            <h2 className="text-lg font-semibold leading-snug">{article.title}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{article.description}</p>
            <Link to={article.href} aria-label={article.title} className="mt-auto inline-flex min-h-11 items-center self-start text-sm font-medium text-clay underline underline-offset-2">
              {t.readMore}
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-8 grid gap-4 lg:grid-cols-2">
        <FirstListingGuideCard source="tutorial" />
        <section className="rounded-lg border border-border bg-card p-6">
          <h2 className="mb-2 text-lg font-semibold">{t.pillarGuideTitle}</h2>
          <p className="mb-3 text-sm leading-relaxed text-muted-foreground">{t.pillarGuideDescription}</p>
          <Link to={getLocalized('/automated-reselling-platform-guide')} className="inline-flex min-h-11 items-center text-sm font-medium text-clay underline underline-offset-2">
            {t.pillarGuideLinkText}
          </Link>
        </section>
      </div>

      <div className="mt-8">
        <MarketingCtaBanner
          title={t.ctaTitle}
          description={t.ctaDescription}
          primaryAction={{ text: t.ctaButtonText, href: getLocalized('/get-started') }}
        />
      </div>
    </div>
  );
};

export default ArticlesIndex;
