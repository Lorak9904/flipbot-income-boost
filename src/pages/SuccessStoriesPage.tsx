import { Link } from 'react-router-dom';

import { SEOHead } from '@/components/SEOHead';
import { usePageLanguage } from '@/hooks/use-page-language';
import { getLocalizedPathForLanguage } from '@/components/language-utils';
import { getRoutePath } from '@/lib/localized-routes';
import { getSeoMetadata } from '@/lib/seo-metadata';
import { successStoriesTranslations } from './successstories-translations';

const SuccessStoriesPage = () => {
  const language = usePageLanguage();
  const t = successStoriesTranslations[language];
  const seo = getSeoMetadata('successStories', language);
  const localized = (path: string) => getLocalizedPathForLanguage(path, language);
  const workflows = [
    { title: t.prepareTitle, description: t.prepareDescription, link: t.prepareLink, href: localized('/how-it-works') },
    { title: t.catalogueTitle, description: t.catalogueDescription, link: t.catalogueLink, href: getRoutePath('reuseProductCatalogue', language) },
  ];

  return (
    <div className="container max-sm:px-[18px] max-w-5xl py-8 sm:py-12">
      <SEOHead title={seo?.title} description={seo?.description} language={language} />
      <header className="mb-8 max-w-2xl space-y-3">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.heroTitle}</h1>
        <p className="leading-relaxed text-muted-foreground">{t.heroDescription}</p>
      </header>

      <div className="grid gap-4 md:grid-cols-2">
        {workflows.map((workflow) => (
          <section key={workflow.href} className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5 sm:p-6">
            <h2 className="text-xl font-semibold">{workflow.title}</h2>
            <p className="text-sm leading-relaxed text-muted-foreground">{workflow.description}</p>
            <Link to={workflow.href} className="mt-auto inline-flex min-h-11 items-center self-start text-sm font-medium text-clay underline underline-offset-2">{workflow.link}</Link>
          </section>
        ))}
      </div>
    </div>
  );
};

export default SuccessStoriesPage;
