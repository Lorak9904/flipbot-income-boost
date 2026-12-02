import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ImageUp, Info, Loader2, Search } from 'lucide-react';
import { Link } from 'react-router-dom';

import { getCurrentLanguage, getTranslations } from '@/components/language-utils';
import { PriceCheckResults, type PriceCheckResultCopy } from '@/components/price-checker/PriceCheckResults';
import { SEOHead } from '@/components/SEOHead';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  createPriceCheck,
  PriceCheckRequestError,
  uploadPriceCheckImage,
  type PriceCheckFailureType,
  type PriceCheckResult,
} from '@/lib/api/price-checks';
import { EBAY_PRICE_CHECK_MARKETS, IMAGE_SEARCH_MARKETS } from '@/lib/price-checker';
import { getRoutePath } from '@/lib/localized-routes';
import { priceCheckerTranslations } from './price-checker-translations';

type SearchMode = 'keyword' | 'image';

const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

const BROWSER_MARKETS: Record<string, string> = {
  AU: 'EBAY_AU',
  AT: 'EBAY_AT',
  BE: 'EBAY_BE',
  CA: 'EBAY_CA',
  CH: 'EBAY_CH',
  DE: 'EBAY_DE',
  ES: 'EBAY_ES',
  FR: 'EBAY_FR',
  GB: 'EBAY_GB',
  IE: 'EBAY_IE',
  IT: 'EBAY_IT',
  NL: 'EBAY_NL',
  PL: 'EBAY_PL',
  US: 'EBAY_US',
};

const defaultMarketplace = (language: 'en' | 'pl') => {
  if (language === 'pl') return 'EBAY_PL';
  const region = navigator.language.split('-')[1]?.toUpperCase();
  return (region && BROWSER_MARKETS[region]) || 'EBAY_US';
};

export default function PriceCheckerPage() {
  const t = getTranslations(priceCheckerTranslations);
  const language = getCurrentLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const temporaryPhotoFallbackRef = useRef(false);
  const [mode, setMode] = useState<SearchMode>('keyword');
  const [query, setQuery] = useState('');
  const [marketplace, setMarketplace] = useState(() => defaultMarketplace(language));
  const [condition, setCondition] = useState('ANY');
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [result, setResult] = useState<PriceCheckResult | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const availableMarkets = useMemo(
    () => EBAY_PRICE_CHECK_MARKETS.filter((market) => mode !== 'image' || IMAGE_SEARCH_MARKETS.has(market.id)),
    [mode],
  );

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const switchMode = (nextMode: SearchMode) => {
    setMode(nextMode);
    setError('');
    setResult(null);
    if (nextMode === 'image' && !IMAGE_SEARCH_MARKETS.has(marketplace)) {
      setMarketplace(language === 'pl' ? 'EBAY_DE' : 'EBAY_US');
      temporaryPhotoFallbackRef.current = true;
    } else if (nextMode === 'keyword' && temporaryPhotoFallbackRef.current) {
      setMarketplace(language === 'pl' ? 'EBAY_PL' : defaultMarketplace(language));
      temporaryPhotoFallbackRef.current = false;
    }
  };

  const errorCopy = (failureType: PriceCheckFailureType) => {
    if (failureType === 'timeout') return t.timeoutError;
    if (failureType === 'rate_limited') return t.rateLimitError;
    if (failureType === 'invalid_request') return t.invalidRequestError;
    if (failureType === 'upload_failed') return t.uploadError;
    if (failureType === 'network') return t.networkError;
    return t.providerError;
  };

  const runPriceCheck = async ({ nextMode = mode, nextImage = image }: { nextMode?: SearchMode; nextImage?: File | null } = {}) => {
    if (submittingRef.current) return;

    const trimmedQuery = query.trim();
    if (nextMode === 'keyword' && trimmedQuery.length < 3) {
      setError(t.keywordHint);
      return;
    }
    if (nextMode === 'image' && !nextImage) {
      setError(t.imageHint);
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    setError('');
    setResult(null);
    try {
      const uploaded = nextMode === 'image' && nextImage ? await uploadPriceCheckImage(nextImage) : null;
      const nextResult = await createPriceCheck({
        provider: 'ebay',
        marketplace_id: marketplace,
        search_mode: nextMode,
        query: nextMode === 'keyword' ? trimmedQuery : undefined,
        condition: condition === 'ANY' ? '' : condition,
        limit: 12,
        images: uploaded
          ? [{
              key: uploaded.key,
              filename: uploaded.filename,
              content_type: uploaded.content_type,
              size: uploaded.size,
            }]
          : undefined,
      });
      setResult(nextResult);
      setSelectedIds(new Set(nextResult.sampled_items.map((item) => item.provider_item_id)));
    } catch (requestError) {
      const failureType = requestError instanceof PriceCheckRequestError ? requestError.failureType : 'network';
      setError(errorCopy(failureType));
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  const chooseImage = (file: File | null) => {
    setError('');
    if (!file) return;
    if (!ACCEPTED_IMAGE_TYPES.has(file.type) || file.size > MAX_IMAGE_BYTES) {
      setError(t.imageHint);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImage(file);
    setPreviewUrl(URL.createObjectURL(file));
    setResult(null);
    void runPriceCheck({ nextMode: 'image', nextImage: file });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    void runPriceCheck();
  };

  const toggleComparable = (providerItemId: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(providerItemId)) next.delete(providerItemId);
      else next.add(providerItemId);
      return next;
    });
  };

  const faq = [
    [t.faq1Question, t.faq1Answer],
    [t.faq2Question, t.faq2Answer],
    [t.faq3Question, t.faq3Answer],
    [t.faq4Question, t.faq4Answer],
  ];
  const canonicalUrl = `https://myflipit.live${getRoutePath('priceChecker', language)}`;
  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: t.title,
      url: canonicalUrl,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web',
      isAccessibleForFree: true,
      description: t.pageDescription,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faq.map(([question, answer]) => ({
        '@type': 'Question',
        name: question,
        acceptedAnswer: { '@type': 'Answer', text: answer },
      })),
    },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEOHead
        title={t.pageTitle}
        description={t.pageDescription}
        canonicalUrl={canonicalUrl}
        keywords={language === 'pl'
          ? ['wycena przedmiotu', 'ile wart jest używany telefon', 'wycena laptopa', 'sprawdzanie cen eBay']
          : ['used item price checker', 'how much is my item worth', 'used phone value', 'eBay price checker']}
        structuredData={structuredData}
        language={language}
      />
      <div className="container max-sm:px-[18px] max-w-6xl py-8 sm:py-12">
        <header className="mb-7 max-w-3xl space-y-3">
          <h1 className="text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{t.title}</h1>
          <p className="max-w-2xl leading-relaxed text-muted-foreground">{t.subtitle}</p>
        </header>

        <section>
          <form onSubmit={submit} className="grid items-start gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <section className="min-w-0 space-y-5 rounded-lg border border-border bg-card p-5 sm:p-6">
              <h2 className="text-lg font-semibold">{t.detailsTitle}</h2>
              {mode === 'keyword' ? (
                <div className="space-y-2">
                  <Label htmlFor="price-check-query">{t.keywordLabel}</Label>
                  <Input
                    id="price-check-query"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t.keywordPlaceholder}
                    maxLength={100}
                    className="min-h-11 text-base"
                  />
                  <p className="text-sm leading-6 text-muted-foreground">{t.keywordHint}</p>
                </div>
              ) : (
                <Button type="button" variant="outline" className="min-h-11" disabled={isSubmitting} onClick={() => switchMode('keyword')}>
                  <Search className="size-4" aria-hidden="true" />
                  {t.keywordMode}
                </Button>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="price-check-market">{t.marketLabel}</Label>
                  <Select disabled={isSubmitting} value={marketplace} onValueChange={(value) => {
                    if (!value) return;
                    temporaryPhotoFallbackRef.current = false;
                    setMarketplace(value);
                  }}>
                    <SelectTrigger id="price-check-market" className="min-h-11 border-control bg-input text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {availableMarkets.map((market) => (
                        <SelectItem key={market.id} value={market.id}>
                          {market[language]} · {market.currency}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="price-check-condition">{t.conditionLabel}</Label>
                  <Select disabled={isSubmitting} value={condition} onValueChange={setCondition}>
                    <SelectTrigger id="price-check-condition" className="min-h-11 border-control bg-input text-foreground">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ANY">{t.anyCondition}</SelectItem>
                      <SelectItem value="USED">{t.usedCondition}</SelectItem>
                      <SelectItem value="NEW">{t.newCondition}</SelectItem>
                      <SelectItem value="UNSPECIFIED">{t.unspecifiedCondition}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {mode === 'keyword' && (
                <Button type="submit" disabled={isSubmitting} className="min-h-11 px-5">
                  {isSubmitting ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" /> : <Search className="size-4" aria-hidden="true" />}
                  {isSubmitting ? t.submitting : t.submit}
                </Button>
              )}
              <p className="text-xs leading-relaxed text-muted-foreground">{t.activeOnly}</p>
            </section>

            <section className="min-w-0 space-y-4 rounded-lg border border-border bg-card p-5 sm:p-6">
              <h2 className="text-lg font-semibold">{t.photoTitle}</h2>
              {mode === 'image' ? (
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">{t.privacyNote}</p>
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      if (inputRef.current) {
                        inputRef.current.value = '';
                        inputRef.current.click();
                      }
                    }}
                    className="flex min-h-48 w-full items-center justify-center overflow-hidden rounded-md border border-dashed border-control bg-background text-left transition-colors hover:border-clay focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {previewUrl ? (
                      <div className="grid w-full gap-4 p-4 sm:grid-cols-[12rem_1fr] sm:items-center">
                        <img src={previewUrl} alt="" className="h-44 w-full rounded object-contain bg-header" />
                        <div>
                          <ImageUp className="h-5 w-5 text-clay" aria-hidden="true" />
                          <div className="mt-2 font-medium text-foreground">{t.imageReplace}</div>
                          <div className="mt-1 break-all text-sm text-muted-foreground">{image?.name}</div>
                        </div>
                      </div>
                  ) : (
                    <div className="p-6 text-center">
                      <ImageUp className="mx-auto h-8 w-8 text-clay" aria-hidden="true" />
                      <div className="mt-3 font-medium text-foreground">{t.imageDrop}</div>
                      <div className="mt-2 text-sm text-muted-foreground">{t.imageHint}</div>
                    </div>
                  )}
                </button>
                <input
                  ref={inputRef}
                  type="file"
                  aria-label={t.imageDrop}
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  tabIndex={-1}
                  disabled={isSubmitting}
                  onChange={(event) => {
                    const file = event.target.files?.[0] || null;
                    event.target.value = '';
                    chooseImage(file);
                  }}
                />
                <div className="flex items-start gap-2 text-sm leading-6 text-muted-foreground">
                  <Info className="mt-1 h-4 w-4 shrink-0 text-clay" aria-hidden="true" />
                  <span>{t.photoMarketNote}</span>
                </div>
              </div>
              ) : (
                <>
                  <img src="/homepage/womens-brown-leather-bag-original-amateur.webp" alt="" className="aspect-[3/2] w-full rounded-md object-cover" />
                  <p className="text-sm leading-relaxed text-muted-foreground">{t.privacyNote}</p>
                  <Button type="button" variant="outline" className="min-h-11" disabled={isSubmitting} onClick={() => switchMode('image')}>
                    <Camera className="size-4" aria-hidden="true" />
                    {t.imageMode}
                  </Button>
                </>
              )}
              {mode === 'image' && isSubmitting && (
                <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
                  {t.submitting}
                </div>
              )}
              {mode === 'image' && image && !isSubmitting && (
                <Button type="submit" className="min-h-11">
                  {error ? t.retryPhoto : t.recheckPhoto}
                </Button>
              )}
            </section>

            {error && (
              <div role="alert" className="rounded-md border border-destructive/25 bg-destructive/10 p-4 text-destructive md:col-span-2">
                <p className="font-semibold">{t.errorTitle}</p>
                <p className="mt-1 text-sm">{error}</p>
              </div>
            )}
          </form>

          {result?.status === 'completed' && result.sampled_items.length > 0 && (
            <PriceCheckResults
              result={result}
              selectedIds={selectedIds}
              language={language}
              copy={t as unknown as PriceCheckResultCopy}
              onToggle={(item) => toggleComparable(item.provider_item_id)}
            />
          )}
          {result && (result.status === 'no_results' || (result.status === 'completed' && result.sampled_items.length === 0)) && (
            <div role="status" className="mt-8 rounded-md border border-border bg-card p-5">
              <h2 className="font-semibold text-foreground">{t.noResultsTitle}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{t.noResultsBody}</p>
            </div>
          )}
        </section>

        <section className="mt-16 grid gap-8 lg:grid-cols-3">
          {[
            [t.howTitle, t.howBody],
            [t.itemsTitle, t.itemsBody],
            [t.limitsTitle, t.limitsBody],
          ].map(([heading, body]) => (
            <div key={heading} className="border-t border-border pt-5">
              <h2 className="text-xl font-semibold text-foreground">{heading}</h2>
              <p className="mt-3 text-sm leading-7 text-muted-foreground">{body}</p>
            </div>
          ))}
        </section>

        <section className="mt-16 max-w-4xl">
          <h2 className="text-2xl font-semibold text-foreground">{t.questionsTitle}</h2>
          <div className="mt-6 divide-y divide-border border-y border-border">
            {faq.map(([question, answer]) => (
              <article key={question} className="py-5">
                <h3 className="font-medium text-foreground">{question}</h3>
                <p className="mt-2 text-sm leading-7 text-muted-foreground">{answer}</p>
              </article>
            ))}
          </div>
          <Link to={getRoutePath('priceForEbay', language)} className="mt-6 inline-flex min-h-11 items-center text-clay underline hover:text-foreground">
            {t.guideCta}
          </Link>
        </section>
      </div>
    </div>
  );
}
