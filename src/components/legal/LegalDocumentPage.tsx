import { Link } from 'react-router-dom';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ReadingLayout } from '@/components/ReadingLayout';
import { SEOHead } from '@/components/SEOHead';
import type { Language } from '@/components/language-utils';
import { usePageLanguage } from '@/hooks/use-page-language';
import type { ReactNode } from 'react';

const SITE_URL = 'https://myflipit.live';

export interface LegalDocumentCopy {
  title: string;
  eyebrow: string;
  description: string;
  canonicalPath: string;
  alternatePath: string;
  alternateLabel: string;
  keywords: string[];
  content: string;
}

interface LegalDocumentPageProps {
  documents: Record<Language, LegalDocumentCopy>;
  dateModified: string;
  afterContent?: ReactNode;
}

const lastUpdatedPrefixes: Record<Language, string> = {
  en: 'Last updated',
  pl: 'Ostatnia aktualizacja',
};

const markdownComponents: Components = {
  h2: ({ node: _node, ...props }) => (
    <h2
      id={_node?.position ? `policy-section-${_node.position.start.line}` : undefined}
      className="mt-8 scroll-mt-24 text-2xl font-semibold tracking-tight text-foreground"
      {...props}
    />
  ),
  table: ({ node: _node, ...props }) => (
    <div className="my-4 overflow-x-auto">
      <table className="w-full border-collapse text-sm" {...props} />
    </div>
  ),
  th: ({ node: _node, ...props }) => <th className="border border-border bg-muted p-2 text-left" {...props} />,
  td: ({ node: _node, ...props }) => <td className="border border-border p-2 align-top" {...props} />,
  h3: ({ node: _node, ...props }) => (
    <h3 className="mt-8 text-xl font-semibold tracking-tight text-foreground" {...props} />
  ),
  p: ({ node: _node, ...props }) => <p className="mt-4 leading-8 text-foreground" {...props} />,
  ul: ({ node: _node, ...props }) => (
    <ul className="mt-4 list-disc space-y-3 pl-6 text-foreground" {...props} />
  ),
  ol: ({ node: _node, ...props }) => (
    <ol className="mt-4 list-decimal space-y-3 pl-6 text-foreground" {...props} />
  ),
  li: ({ node: _node, ...props }) => <li className="leading-7 marker:text-clay" {...props} />,
  a: ({ node: _node, ...props }) => (
    <a
      className="font-medium break-words text-clay underline underline-offset-4"
      {...props}
    />
  ),
  code: ({ node: _node, ...props }) => (
    <code
      className="rounded-md border border-border bg-muted px-1.5 py-0.5 text-sm text-clay"
      {...props}
    />
  ),
  strong: ({ node: _node, ...props }) => <strong className="font-semibold text-foreground" {...props} />,
};

export function LegalDocumentPage({ documents, dateModified, afterContent }: LegalDocumentPageProps) {
  const language = usePageLanguage();
  const copy = documents[language] ?? documents.en;
  const formattedModifiedDate = new Intl.DateTimeFormat(language === 'pl' ? 'pl-PL' : 'en-GB', {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${dateModified}T00:00:00Z`));
  const contents = copy.content.split(/\r?\n/).flatMap((line, index) => {
    const heading = /^## (.+)$/.exec(line);
    return heading ? [{ id: `policy-section-${index + 1}`, label: heading[1] }] : [];
  });
  const canonicalUrl = `${SITE_URL}${copy.canonicalPath}`;
  const alternateUrls = [
    { hrefLang: 'en', href: `${SITE_URL}${documents.en.canonicalPath}` },
    { hrefLang: 'pl', href: `${SITE_URL}${documents.pl.canonicalPath}` },
    { hrefLang: 'x-default', href: `${SITE_URL}${documents.en.canonicalPath}` },
  ];

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: copy.title,
    description: copy.description,
    url: canonicalUrl,
    inLanguage: language,
    dateModified,
    isPartOf: {
      '@type': 'WebSite',
      name: 'FlipIt',
      url: SITE_URL,
    },
  };

  return (
    <div className="container max-sm:px-[18px] py-8 sm:py-12">
      <SEOHead
        title={copy.title}
        description={copy.description}
        canonicalUrl={canonicalUrl}
        keywords={copy.keywords}
        language={language}
        structuredData={structuredData}
        alternateUrls={alternateUrls}
      />
      <ReadingLayout
        contentsLabel={language === 'pl' ? 'Spis treści' : 'On this page'}
        contents={contents}
        header={
          <>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{copy.title}</h1>
            <p className="leading-relaxed text-muted-foreground">{copy.description}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-muted-foreground">
              <span>{lastUpdatedPrefixes[language]} <time dateTime={dateModified}>{formattedModifiedDate}</time></span>
              <Link to={copy.alternatePath} className="font-medium text-clay underline underline-offset-4">
                {copy.alternateLabel}
              </Link>
            </div>
          </>
        }
      >
        <ReactMarkdown remarkPlugins={[remarkGfm]} components={markdownComponents}>
          {copy.content}
        </ReactMarkdown>
        {!import.meta.env.SSR && afterContent}
      </ReadingLayout>
    </div>
  );
}
