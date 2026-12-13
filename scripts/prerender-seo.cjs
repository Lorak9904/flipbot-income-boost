#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const SITE_URL = 'https://myflipit.live';
const DEFAULT_LAST_MODIFIED = '2026-07-12';
const DEFAULT_IMAGE = `${SITE_URL}/flipit-social-preview.png`;
const routeManifest = require('../src/lib/localized-routes.json');
const pageMetadata = require('../src/lib/seo-page-metadata.json');
const productRelisterQuestions = require('../src/pages/articles/content/product-relister-vinted.questions.json');
const customerProblemArticles = require('../src/pages/articles/content/customer-problem-articles.content.json');

const baseHtmlPath = path.join(DIST_DIR, 'index.html');
if (!fs.existsSync(baseHtmlPath)) {
  throw new Error(`Missing Vite output: ${baseHtmlPath}`);
}
const baseHtml = fs.readFileSync(baseHtmlPath, 'utf8');

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function absoluteUrl(routePath) {
  return routePath === '/' ? `${SITE_URL}/` : `${SITE_URL}${routePath}`;
}

function ensureSiteTitle(title) {
  return title.includes('FlipIt') ? title : `${title} | FlipIt`;
}

function pagePath(routeKey, language) {
  return routeManifest.routes[routeKey][language];
}

function lastModified(routeKey) {
  return pageMetadata[routeKey]?.lastModified || DEFAULT_LAST_MODIFIED;
}

function alternateLinks(routeKey) {
  const en = absoluteUrl(pagePath(routeKey, 'en'));
  const pl = absoluteUrl(pagePath(routeKey, 'pl'));
  return [
    { language: 'en', url: en },
    { language: 'pl', url: pl },
    { language: 'x-default', url: en },
  ];
}

function stripManagedHead(html) {
  return html
    .replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/\s*<meta\s+(?:name|property)=["'](?:description|title|robots|og:[^"']+|twitter:[^"']+)["'][^>]*\/?>(?:\s*)/gi, '\n')
    .replace(/\s*<link\s+rel=["'](?:canonical|alternate)["'][^>]*\/?>(?:\s*)/gi, '\n')
    .replace(/\s*<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>(?:\s*)/gi, '\n')
    .replace(/\s*<style\s+data-seo-prerender[^>]*>[\s\S]*?<\/style>(?:\s*)/gi, '\n');
}

function articleAnswerContent(routeKey, language) {
  return routeKey === 'productRelisterVinted'
    ? productRelisterQuestions[language]
    : customerProblemArticles[routeKey]?.[language];
}

function buildStructuredData(routeKey, language, metadata, canonicalUrl) {
  const routeType = pageMetadata[routeKey]?.type === 'article' ? 'Article' : 'WebPage';
  const graph = [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: 'FlipIt',
      url: `${SITE_URL}/`,
      logo: `${SITE_URL}/brand/flipit-icon.svg`,
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: 'FlipIt',
      url: `${SITE_URL}/`,
      inLanguage: ['en', 'pl'],
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
    {
      '@type': routeType,
      '@id': `${canonicalUrl}#page`,
      url: canonicalUrl,
      name: metadata.title,
      headline: metadata.title,
      description: metadata.description,
      inLanguage: language,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      publisher: { '@id': `${SITE_URL}/#organization` },
      ...(routeType === 'Article' ? { dateModified: lastModified(routeKey) } : {}),
    },
  ];

  if (routeKey === 'home') {
    graph.push({
      '@type': 'SoftwareApplication',
      name: 'FlipIt',
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web',
      url: canonicalUrl,
      inLanguage: language,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'PLN' },
    });
  }

  if (routeKey === 'priceChecker') {
    graph.push({
      '@type': 'WebApplication',
      name: metadata.title.replace(/\s*\|\s*FlipIt$/i, ''),
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web',
      url: canonicalUrl,
      inLanguage: language,
      isAccessibleForFree: true,
      offers: { '@type': 'Offer', price: '0', priceCurrency: language === 'pl' ? 'PLN' : 'USD' },
    });
  }

  const answerContent = articleAnswerContent(routeKey, language);
  if (answerContent?.faq?.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonicalUrl}#faq`,
      mainEntity: answerContent.faq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.a,
        },
      })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

function localizedNav(language) {
  const links = {
    home: { en: 'Home', pl: 'Strona główna' },
    howItWorks: { en: 'How it works', pl: 'Jak to działa' },
    priceChecker: { en: 'Used item price checker', pl: 'Wycena używanego przedmiotu' },
    guide: { en: 'Marketplace automation guide', pl: 'Przewodnik po automatyzacji ogłoszeń' },
    articles: { en: 'Guides', pl: 'Poradniki' },
    successStories: { en: 'Seller workflows', pl: 'Procesy sprzedawcy' },
    pricing: { en: 'Pricing', pl: 'Cennik' },
    faq: { en: 'FAQ', pl: 'FAQ' },
    getStarted: { en: 'Get started', pl: 'Zacznij' },
    terms: { en: 'Terms', pl: 'Regulamin' },
    privacy: { en: 'Privacy policy', pl: 'Polityka prywatności' },
    cookies: { en: 'Cookies policy', pl: 'Polityka cookies' },
  };
  return Object.entries(links)
    .map(([key, label]) => `<a href="${escapeHtml(pagePath(key, language))}">${escapeHtml(label[language])}</a>`)
    .join('');
}

function answerMarkup(routeKey, language) {
  const content = articleAnswerContent(routeKey, language);
  if (!content) return '';

  const highlights = content.highlights?.length
    ? `
        <section>
          <h2>${escapeHtml(content.highlightsTitle)}</h2>
          <ul>${content.highlights.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>
        </section>`
    : '';
  const sections = content.sections
    .map((section) => `
        <section>
          <h2>${escapeHtml(section.heading)}</h2>
          ${section.bodyParagraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')}
        </section>`)
    .join('');
  const faqTitle = language === 'pl' ? 'Najczęstsze pytania' : 'Frequently asked questions';
  const faq = `
        <section>
          <h2>${escapeHtml(faqTitle)}</h2>
          ${content.faq.map((item) => `<h3>${escapeHtml(item.q)}</h3><p>${escapeHtml(item.a)}</p>`).join('')}
        </section>`;
  const sources = `
        <section>
          <h2>${escapeHtml(content.sourcesTitle)}</h2>
          <ul>${content.sources.map((source) => `<li><a href="${escapeHtml(source.href)}">${escapeHtml(source.text)}</a></li>`).join('')}</ul>
        </section>`;
  const relatedLinks = content.relatedLinks?.length
    ? `
        <section>
          <h2>${escapeHtml(content.relatedLinksTitle)}</h2>
          <ul>${content.relatedLinks.map((link) => `<li><a href="${escapeHtml(pagePath(link.routeKey, language))}">${escapeHtml(link.text)}</a></li>`).join('')}</ul>
        </section>`
    : '';
  return `${highlights}${sections}${faq}${relatedLinks}${sources}`;
}

function articleIndexMarkup(language) {
  const links = Object.entries(routeManifest.routes)
    .filter(([key, route]) => route.indexable && pageMetadata[key]?.type === 'article')
    .map(([key, route]) => {
      const title = pageMetadata[key][language].title.replace(/\s*\|\s*FlipIt$/i, '');
      return `<li><a href="${escapeHtml(route[language])}">${escapeHtml(title)}</a></li>`;
    });
  return `<ul>${links.join('')}</ul>`;
}

function fallbackMarkup(routeKey, language, metadata) {
  const navLabel = language === 'pl' ? 'Główna nawigacja' : 'Primary navigation';
  return `
    <div id="seo-prerender" class="seo-prerender">
      <header><a class="seo-prerender__brand" href="${pagePath('home', language)}"><img src="/brand/folded-palm.svg" width="32" height="28" alt="" />FlipIt</a></header>
      <main>
        <h1>${escapeHtml(metadata.title.replace(/\s*\|\s*FlipIt$/i, ''))}</h1>
        <p>${escapeHtml(metadata.description)}</p>
        ${answerMarkup(routeKey, language)}
        ${routeKey === 'articles' ? articleIndexMarkup(language) : ''}
      </main>
      <nav aria-label="${escapeHtml(navLabel)}">${localizedNav(language)}<a href="${pagePath(routeKey, language === 'pl' ? 'en' : 'pl')}">${language === 'pl' ? 'English' : 'Polski'}</a></nav>
    </div>`;
}

function buildPage(routeKey, language) {
  const metadata = pageMetadata[routeKey]?.[language];
  if (!metadata) throw new Error(`Missing SEO metadata for ${routeKey}.${language}`);

  const routePath = pagePath(routeKey, language);
  const canonicalUrl = absoluteUrl(routePath);
  const title = ensureSiteTitle(metadata.title);
  const alternates = alternateLinks(routeKey);
  const locale = language === 'pl' ? 'pl_PL' : 'en_US';
  const alternateLocale = language === 'pl' ? 'en_US' : 'pl_PL';
  const structuredData = buildStructuredData(routeKey, language, metadata, canonicalUrl);
  const managedHead = `
    <title>${escapeHtml(title)}</title>
    <meta name="description" content="${escapeHtml(metadata.description)}" />
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
    ${alternates.map((item) => `<link rel="alternate" hreflang="${item.language}" href="${escapeHtml(item.url)}" />`).join('\n    ')}
    <meta property="og:type" content="${pageMetadata[routeKey]?.type === 'article' ? 'article' : 'website'}" />
    <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
    <meta property="og:title" content="${escapeHtml(title)}" />
    <meta property="og:description" content="${escapeHtml(metadata.description)}" />
    <meta property="og:image" content="${DEFAULT_IMAGE}" />
    <meta property="og:site_name" content="FlipIt" />
    <meta property="og:locale" content="${locale}" />
    <meta property="og:locale:alternate" content="${alternateLocale}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(title)}" />
    <meta name="twitter:description" content="${escapeHtml(metadata.description)}" />
    <meta name="twitter:image" content="${DEFAULT_IMAGE}" />
    <script type="application/ld+json" data-seo-prerender>${JSON.stringify(structuredData).replaceAll('<', '\\u003c')}</script>
    <style data-seo-prerender>
      .seo-prerender{min-height:100vh;background:#efede7;color:#252524;font:16px/1.6 Inter,system-ui,sans-serif}
      .seo-prerender header,.seo-prerender main,.seo-prerender nav{padding-inline:max(1rem,calc((100vw - 72rem)/2))}
      .seo-prerender header{display:flex;min-height:56px;align-items:center;background:#181818}
      .seo-prerender__brand{display:inline-flex;align-items:center;gap:8px;color:#f3f4ee;font-size:1.25rem;font-weight:700;text-decoration:none}
      .seo-prerender main{box-sizing:content-box;max-width:44rem;padding-block:2rem}
      .seo-prerender h1{font-size:clamp(2rem,4vw,2.5rem);line-height:1.2;font-weight:700}.seo-prerender p{color:#625f58}
      .seo-prerender nav{display:flex;flex-wrap:wrap;gap:1rem;padding-block:1.5rem}.seo-prerender nav a,.seo-prerender main a{color:#854c3c;text-decoration:underline}
    </style>`;

  let html = stripManagedHead(baseHtml)
    .replace(/<html\s+lang=["'][^"']*["']>/i, `<html lang="${language}">`)
    .replace('</head>', `${managedHead}\n  </head>`);
  html = html.replace('<div id="root"></div>', `${fallbackMarkup(routeKey, language, metadata)}\n    <div id="root"></div>`);
  return html;
}

function outputPath(routePath) {
  if (routePath === '/') return path.join(DIST_DIR, 'index.html');
  return path.join(DIST_DIR, routePath.replace(/^\//, ''), 'index.html');
}

function writePage(routePath, html) {
  const target = outputPath(routePath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, html, 'utf8');
}

function buildLegacyAlias(alias) {
  const targetPath = pagePath(alias.key, alias.language);
  const canonical = absoluteUrl(targetPath);
  const metadata = pageMetadata[alias.key][alias.language];
  return `<!doctype html><html lang="${alias.language}"><head><meta charset="utf-8"><meta name="robots" content="noindex, follow"><link rel="canonical" href="${escapeHtml(canonical)}"><meta http-equiv="refresh" content="0;url=${escapeHtml(targetPath)}"><title>${escapeHtml(ensureSiteTitle(metadata.title))}</title></head><body><p><a href="${escapeHtml(targetPath)}">${escapeHtml(metadata.title)}</a></p></body></html>`;
}

function buildAppShell() {
  const managedHead = `
    <title>FlipIt seller workspace</title>
    <meta name="description" content="Sign in to manage marketplace listings, connected accounts, publishing settings, and seller workflows in FlipIt." />
    <meta name="robots" content="noindex, nofollow" />`;
  return stripManagedHead(baseHtml)
    .replace(/<html\s+lang=["'][^"']*["']>/i, '<html lang="en">')
    .replace('</head>', `${managedHead}\n  </head>`);
}

function buildSitemap() {
  const entries = [];
  for (const [routeKey, definition] of Object.entries(routeManifest.routes)) {
    if (!definition.indexable || definition.en.includes(':') || !pageMetadata[routeKey]) continue;
    const alternates = alternateLinks(routeKey);
    for (const language of ['en', 'pl']) {
      const loc = absoluteUrl(definition[language]);
      entries.push(`  <url>\n    <loc>${escapeHtml(loc)}</loc>\n${alternates.map((item) => `    <xhtml:link rel="alternate" hreflang="${item.language}" href="${escapeHtml(item.url)}" />`).join('\n')}\n    <lastmod>${lastModified(routeKey)}</lastmod>\n  </url>`);
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${entries.join('\n')}\n</urlset>\n`;
}

let pageCount = 0;
for (const [routeKey, definition] of Object.entries(routeManifest.routes)) {
  if (!definition.indexable || definition.en.includes(':') || !pageMetadata[routeKey]) continue;
  for (const language of ['en', 'pl']) {
    writePage(definition[language], buildPage(routeKey, language));
    pageCount += 1;
  }
}

for (const alias of routeManifest.legacyAliases) {
  writePage(alias.path, buildLegacyAlias(alias));
}

fs.writeFileSync(path.join(DIST_DIR, 'app.html'), buildAppShell(), 'utf8');

const sitemap = buildSitemap();
fs.writeFileSync(path.join(DIST_DIR, 'sitemap.xml'), sitemap, 'utf8');
fs.writeFileSync(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemap, 'utf8');

console.log(`Prerendered ${pageCount} localized public pages and ${routeManifest.legacyAliases.length} legacy redirects.`);
