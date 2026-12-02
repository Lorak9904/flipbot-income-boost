import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  FileText,
  ListChecks,
  MoveHorizontal,
  ShieldCheck,
  Sparkles,
  Store,
  UploadCloud,
} from 'lucide-react';
import { HeroCTA, SecondaryAction } from '@/components/ui/button-presets';
import { SEOHead } from '@/components/SEOHead';
import {
  getCurrentLanguage,
  getLocalizedPathForLanguage,
  getTranslations,
} from '../components/language-utils';
import { getSeoMetadata } from '@/lib/seo-metadata';
import { homePageTranslations } from './homepage-translations';
import { HomepageListingDeck } from './HomepageListingDeck';
import { getHomepageListingExamples } from './homepage-listing-examples';

const HERO_IMAGE_SIZES = '(min-width: 1024px) 32rem, (min-width: 640px) 70vw, calc(100vw - 3rem)';
const MARKETPLACE_LOGOS = {
  OLX: {
    src: '/platform-logos/olx-display.svg',
    className: 'h-8 w-auto',
  },
  Vinted: {
    src: '/platform-logos/vinted-display.png',
    className: 'h-8 w-auto',
  },
  eBay: {
    src: '/platform-logos/ebay-display.svg',
    className: 'h-8 w-auto',
  },
  Allegro: {
    src: '/platform-logos/allegro-display.svg',
    className: 'h-8 w-auto',
  },
  Etsy: {
    src: '/platform-logos/etsy-display.svg',
    className: 'h-9 w-auto',
  },
};
const READINESS_LOGOS = {
  OLX: { src: '/platform-logos/olx-logo.svg', className: 'h-3.5 w-5' },
  Vinted: { src: '/platform-logos/vinted-icon.jpg', className: 'h-5 w-5 rounded-[0.3rem]' },
  eBay: { src: '/platform-logos/ebay-bag.svg', className: 'h-5 w-5' },
  Allegro: { src: '/platform-logos/allegro-icon.svg', className: 'h-5 w-5' },
  Etsy: { src: '/platform-logos/etsy-icon.svg', className: 'h-5 w-5' },
};
function ListingWorkspace({ t, reviewPath, firstExample, showHint, onComparisonUse, onComparisonHold }) {
  const [comparisonPosition, setComparisonPosition] = useState(50);
  const selectedMarketplaces = t.workspace.selected ?? [];
  const updateComparisonFromPointer = (event) => {
    if (event.pointerType !== 'mouse') return;
    onComparisonUse();
    const bounds = event.currentTarget.getBoundingClientRect();
    const nextPosition = ((event.clientX - bounds.left) / bounds.width) * 100;
    setComparisonPosition(Math.min(100, Math.max(0, nextPosition)));
  };

  return (
    <div className="overflow-hidden rounded-[1.5rem] border border-border bg-card shadow-lg shadow-primary/10">
      <div className="flex items-center min-h-16 justify-between gap-2 border-b border-border px-4 py-3 text-xs text-muted-foreground sm:px-5">
        <span className="inline-flex items-center gap-1.5"><Store className="h-3.5 w-3.5" aria-hidden="true" />{t.workspace.back}</span>
        <span className="font-medium text-foreground">{t.workspace.itemName}</span>
        <span className="hidden items-center gap-1 text-confirmed sm:inline-flex"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />{t.workspace.saved}</span>
      </div>

      <div className="grid gap-3 p-3 lg:grid-cols-[0.88fr_1fr_0.84fr] lg:p-4">
        <section className="rounded-xl border border-border bg-background p-3">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-control text-xs font-semibold text-clay">1</span>
            <div>
              <h2 className="text-sm font-semibold text-foreground">{t.workspace.photos}</h2>
              <p className="text-xs text-muted-foreground">{t.workspace.photosHint}</p>
            </div>
          </div>
          <div
            onPointerMove={updateComparisonFromPointer}
            data-comparison-hint={showHint || undefined}
            style={{ '--listing-split': `${comparisonPosition}%` }}
            className={`relative ${t.workspace.squarePhoto ? 'aspect-square' : 'aspect-[4/3]'} cursor-ew-resize touch-pan-y overflow-hidden rounded-lg bg-neutral-950 outline-none ring-ring transition-shadow focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-offset-card`}
          >
            <img
              src={t.workspace.originalImageSrc}
              sizes={HERO_IMAGE_SIZES}
              alt={t.workspace.imageAlt}
              width={t.workspace.squarePhoto ? 768 : 1200}
              height={t.workspace.squarePhoto ? 768 : 900}
              loading="eager"
              decoding="async"
              fetchpriority={firstExample ? 'high' : 'low'}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <img
              src={t.workspace.imageSrc}
              srcSet={t.workspace.imageSrcSet}
              sizes={HERO_IMAGE_SIZES}
              alt=""
              aria-hidden="true"
              width={t.workspace.squarePhoto ? 768 : 1200}
              height={t.workspace.squarePhoto ? 768 : 900}
              loading="eager"
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
              style={{ clipPath: 'inset(0 0 0 var(--listing-split))' }}
            />
            <div
              aria-hidden="true"
              className="absolute inset-y-0 z-10 w-px bg-white shadow-[0_0_0_1px_rgba(8,11,12,0.5)]"
              style={{ left: 'var(--listing-split)' }}
            >
              <span className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/60 bg-preview text-inverse shadow-lg">
                <MoveHorizontal className="h-4 w-4" />
              </span>
            </div>
            <span className="absolute bottom-8 left-2 z-20 rounded-full bg-preview px-2 py-1 text-[10px] font-medium text-inverse ring-1 ring-white/10">
              {t.workspace.originalLabel}
            </span>
            <span className="absolute bottom-8 right-2 z-20 rounded-full bg-card px-2 py-1 text-[10px] font-semibold text-neutral-950">
              {t.workspace.enhancedLabel}
            </span>
            <input
              type="range"
              min="0"
              max="100"
              value={comparisonPosition}
              onFocus={event => {
                if (showHint) {
                  const split = getComputedStyle(event.currentTarget.parentElement).getPropertyValue('--listing-split');
                  setComparisonPosition(Math.round(parseFloat(split)));
                }
                onComparisonUse();
              }}
              onPointerDown={event => {
                if (!event.isPrimary || event.button !== 0) return;
                onComparisonUse();
                event.currentTarget.setPointerCapture(event.pointerId);
                onComparisonHold(true);
              }}
              onLostPointerCapture={() => onComparisonHold(false)}
              onKeyDown={() => onComparisonHold(true)}
              onChange={event => {
                onComparisonUse();
                setComparisonPosition(Number(event.target.value));
              }}
              aria-label={t.workspace.comparisonControl}
              className="absolute inset-0 z-30 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2 text-xs font-medium text-foreground"><Sparkles className="h-3.5 w-3.5 shrink-0 text-clay" aria-hidden="true" />{t.workspace.enhanceImage}</div>
          <p className="mt-2 text-xs leading-5 text-muted-foreground">{t.workspace.enhanceHint}</p>
        </section>

        <section className="rounded-xl border border-border bg-background p-3">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-control text-xs font-semibold text-clay">2</span>
            <div>
              <h2 className="text-sm font-semibold text-foreground">{t.workspace.preview}</h2>
              <p className="text-xs text-muted-foreground">{t.workspace.previewHint}</p>
            </div>
          </div>
          <div className="space-y-2">
            <div className="rounded-lg border border-border bg-input p-2.5">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{t.workspace.titleLabel}</p>
              <p className="mt-1 min-h-10 text-sm font-medium text-foreground">{t.workspace.draftTitle}</p>
            </div>
            <div className="rounded-lg border border-border bg-input p-2.5">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{t.workspace.descriptionLabel}</p>
              <p className="mt-1 min-h-20 text-xs leading-5 text-muted-foreground">{t.workspace.description}</p>
            </div>
            <div className="rounded-lg border border-border bg-input p-2.5">
              <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{t.workspace.categoryLabel}</p>
              <p className="mt-1 min-h-8 text-xs text-foreground">{t.workspace.category}</p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {t.workspace.attributes.map((attribute) => (
                <div key={attribute.label} className="rounded-lg border border-border bg-input p-2">
                  <p className="text-[10px] text-muted-foreground">{attribute.label}</p>
                  <p className="mt-0.5 text-xs font-medium text-foreground">{attribute.value}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-background p-3">
          <div className="mb-3 flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-control text-xs font-semibold text-clay">3</span>
            <div>
              <h2 className="text-sm font-semibold text-foreground">{t.workspace.readiness}</h2>
              <p className="text-xs text-muted-foreground">{t.workspace.selectedCount.replace('{count}', selectedMarketplaces.length)}</p>
            </div>
          </div>
          <ul className="space-y-1.5" aria-label={t.workspace.readiness}>
            {t.marketplaces.map((marketplace) => {
              const logo = READINESS_LOGOS[marketplace];
              const isSelected = selectedMarketplaces.includes(marketplace);

              return (
                <li key={marketplace} className="flex min-h-9 items-center justify-between gap-2 rounded-lg border border-border bg-input px-2.5 py-1.5">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="flex h-6 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-white/[0.04]">
                      {marketplace === 'Facebook Marketplace' ? (
                        <Store className="h-4 w-4 text-blue-400" aria-hidden="true" />
                      ) : logo ? (
                        <img src={logo.src} alt="" className={`${logo.className} object-contain`} />
                      ) : null}
                    </span>
                    <span className="text-[11px] font-medium leading-tight text-foreground">{marketplace}</span>
                  </span>
                  <span
                    role="img"
                    aria-label={isSelected ? t.workspace.selectedLabel : t.workspace.unselectedLabel}
                    className={`grid size-4 shrink-0 place-items-center rounded border ${isSelected ? 'border-confirmed bg-confirmed text-inverse' : 'border-control bg-card'}`}
                  >
                    {isSelected && <Check size={12} strokeWidth={2.5} aria-hidden="true" />}
                  </span>
                </li>
              );
            })}
          </ul>
          <div className="mt-3 rounded-lg border border-border bg-muted p-3">
            <div className="flex gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-clay" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-foreground">{t.workspace.reviewTitle}</p>
                <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{t.workspace.reviewDescription}</p>
              </div>
            </div>
          </div>
          <Link to={reviewPath} className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-xs font-bold text-primary-foreground transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card">
            {t.workspace.reviewAction}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </section>
      </div>
    </div>
  );
}

const HomePage = () => {
  const t = getTranslations(homePageTranslations);
  const language = getCurrentLanguage();
  const examples = getHomepageListingExamples(t.workspace);
  const localized = (path) => getLocalizedPathForLanguage(path, language);
  const seo = getSeoMetadata('home', language);
  const pageTitle = seo?.title ?? t.pageTitle;
  const pageDescription = seo?.description ?? t.pageDescription;
  const workflowSteps = [
    { Icon: UploadCloud, ...t.workflowSteps[0] },
    { Icon: Sparkles, ...t.workflowSteps[1] },
    { Icon: ListChecks, ...t.workflowSteps[2] },
  ];
  const seoKeywords = [
    'automated reselling platform',
    'AI crosslisting',
    'automation for marketplaces',
    'marketplace listing tool',
    'AI listing generator',
    'OLX listing tool',
    'Vinted listing tool',
    'Facebook Marketplace listing tool',
    'eBay listing tool',
    'Allegro listing tool',
    'Etsy listing tool',
  ];
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'FlipIt',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'PLN' },
    featureList: [
      'AI-generated listing drafts from photos',
      'Marketplace-specific listing drafts with manual approval',
      'Category mapping and required attributes',
      'Optional AI image enhancement',
    ],
  };

  return (
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      <SEOHead
        title={pageTitle}
        description={pageDescription}
        canonicalUrl="https://myflipit.live/"
        keywords={seoKeywords}
        structuredData={structuredData}
        language={language}
      />
      <Helmet>
        <link rel="preload" as="image" href={t.workspace.imageSrc} type="image/webp" imageSrcSet={t.workspace.imageSrcSet} imageSizes={HERO_IMAGE_SIZES} />
      </Helmet>

      <section className="relative isolate overflow-hidden border-b border-border">
        <div className="container max-sm:px-[18px] py-10 sm:py-16 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-[0.8fr_1.25fr] lg:gap-12">
            <div>
              <h1 className="max-w-xl text-[2.5rem] font-bold leading-[1.05] tracking-[-0.04em] sm:text-5xl lg:text-6xl">
                {t.heroTitleBefore}{t.heroTitleHighlight}{t.heroTitleAfter}
              </h1>
              <p className="mt-6 max-w-lg text-lg leading-8 text-muted-foreground">{t.heroDescription}</p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <HeroCTA asChild><Link to={localized('/login?register=1')}>{t.primaryCta}</Link></HeroCTA>
                <SecondaryAction asChild><Link to={localized('/how-it-works')}>{t.secondaryCta}</Link></SecondaryAction>
              </div>
              <p className="mt-5 inline-flex items-center gap-2 text-sm text-muted-foreground"><ShieldCheck className="h-4 w-4 text-clay" aria-hidden="true" />{t.heroReassurance}</p>
            </div>
            <HomepageListingDeck
              examples={examples}
              labels={t.workspace}
              renderListing={(workspace, comparison) => <ListingWorkspace t={{ ...t, workspace }} {...comparison} reviewPath={localized('/login?register=1')} />}
            />
          </div>
        </div>
      </section>

      <section id="marketplaces" className="scroll-mt-20 border-y border-border bg-background py-7">
        <div className="container max-sm:px-[18px]">
          <div className="mb-6 flex items-center justify-center gap-5">
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
            <p className="shrink-0 text-center text-[10px] font-semibold uppercase tracking-[0.25em] text-muted-foreground sm:text-xs">{t.marketplaceLabel}</p>
            <span aria-hidden="true" className="h-px flex-1 bg-border" />
          </div>
          <div className="grid grid-cols-2 items-center gap-x-8 gap-y-7 sm:grid-cols-3 lg:grid-cols-6 lg:gap-x-10">
            {t.marketplaces.map((marketplace) => {
              const logo = MARKETPLACE_LOGOS[marketplace];

              if (marketplace === 'Facebook Marketplace') {
                return (
                  <span key={marketplace} className="inline-flex min-h-11 items-center justify-center gap-2.5 text-foreground opacity-55">
                    <Store className="h-7 w-7 shrink-0 stroke-[1.9]" aria-hidden="true" />
                    <span className="text-left text-[12px] font-semibold leading-[0.95] tracking-tight">Facebook<br />Marketplace</span>
                  </span>
                );
              }

              return (
                <span key={marketplace} className="inline-flex min-h-11 items-center justify-center">
                  {logo ? (
                    <img
                      src={logo.src}
                      alt={marketplace}
                      className={`${logo.className} max-w-[7.5rem] object-contain grayscale brightness-0 opacity-55`}
                    />
                  ) : (
                    <span className="text-xl font-semibold tracking-tight text-muted-foreground opacity-70">{marketplace}</span>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </section>

      <section id="workflow" className="container max-sm:px-[18px] scroll-mt-20 py-16 sm:py-20 lg:py-24">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-clay">{t.workflowEyebrow}</p>
          <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{t.workflowTitle}</h2>
          <p className="mt-4 text-lg leading-8 text-muted-foreground">{t.workflowDescription}</p>
        </div>
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {workflowSteps.map(({ Icon, title, description }, index) => (
            <article key={title} className="border-t border-white/15 pt-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-clay ring-1 ring-ring/20"><Icon className="h-5 w-5" aria-hidden="true" /></span>
              <p className="mt-5 text-sm font-medium text-clay">0{index + 1}</p>
              <h3 className="mt-1 text-xl font-semibold text-foreground">{title}</h3>
              <p className="mt-3 max-w-sm leading-7 text-muted-foreground">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="container max-sm:px-[18px] grid gap-12 py-16 lg:grid-cols-2 lg:py-20">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-clay">{t.preparesEyebrow}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{t.preparesTitle}</h2>
            <ul className="mt-7 space-y-4">
              {t.preparesItems.map((item) => <li key={item} className="flex gap-3 text-muted-foreground"><CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-clay" aria-hidden="true" />{item}</li>)}
            </ul>
          </div>
          <div className="lg:border-l lg:border-border lg:pl-12">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-clay">{t.approvesEyebrow}</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">{t.approvesTitle}</h2>
            <ul className="mt-7 space-y-4">
              {t.approvesItems.map((item) => <li key={item} className="flex gap-3 text-muted-foreground"><CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-clay" aria-hidden="true" />{item}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section id="faq" className="container max-sm:px-[18px] scroll-mt-20 py-16 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <p className="text-center text-sm font-semibold uppercase tracking-[0.2em] text-clay">{t.faqEyebrow}</p>
          <h2 className="mt-3 text-center text-3xl font-bold tracking-tight sm:text-4xl">{t.faqTitle}</h2>
          <div className="mt-9 divide-y divide-border border-y border-border">
            {t.faqs.map((faq) => (
              <details key={faq.question} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-left font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  {faq.question}<span aria-hidden="true" className="text-xl text-clay transition group-open:rotate-45">+</span>
                </summary>
                <p className="max-w-2xl pt-3 leading-7 text-muted-foreground">{faq.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-border bg-card py-16 sm:py-20">
        <div className="container max-sm:px-[18px] text-center">
          <FileText className="mx-auto h-7 w-7 text-clay" aria-hidden="true" />
          <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-bold tracking-tight sm:text-4xl">{t.finalTitle}</h2>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-8 text-muted-foreground">{t.finalDescription}</p>
          <div className="mt-8 flex justify-center"><HeroCTA asChild><Link to={localized('/login?register=1')}>{t.finalCta}<ArrowRight className="ml-2 h-5 w-5" aria-hidden="true" /></Link></HeroCTA></div>
          <p className="mt-4 text-sm text-muted-foreground">{t.finalReassurance}</p>
        </div>
      </section>
    </div>
  );
};

export default HomePage;
