import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { enUS, pl } from 'date-fns/locale';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  ImageIcon,
  Layers3,
  Link2,
  Package,
  RotateCcw,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Separator } from '@/components/ui/separator';
import { cdnThumb } from '@/lib/images';
import { refreshListingStatuses } from '@/lib/api/items';
import { formatMoney } from '@/lib/currency';
import type { ItemDetailTranslations } from '@/utils/translations/item-detail-translations';
import type { Platform, PlatformPublishResult, UserItem } from '@/types/item';
import { getLocalizedPathForCurrentLanguage, type Language } from '@/components/language-utils';
import { buildListingEditorUrl } from '@/lib/listing-editor/navigation';
import { isVintedVerificationRequired } from '@/lib/vinted-publish-result';

interface ListingDetailSectionProps {
  item: UserItem;
  formatPlatformLabel: (platform: Platform | string) => string;
  t: ItemDetailTranslations;
  language: Language;
}

interface ListingMediaPanelProps {
  item: UserItem;
  imageUrls: string[];
  onPreview: (index: number) => void;
  t: ItemDetailTranslations;
}

interface ListingActionPanelProps extends ListingDetailSectionProps {
  actions: ReactNode;
  statusBadgeClass: (statusValue: string) => string;
  dirtySyncCount: number;
}

interface PendingPublishBannerProps {
  count: number;
  marketplaceLabels: string;
  actionLabel: string;
  t: ItemDetailTranslations;
}

interface ListingOverviewGridProps extends ListingDetailSectionProps {
  statusBadgeClass: (statusValue: string) => string;
}

interface PublishingStatusPanelProps extends ListingDetailSectionProps {
  t: ItemDetailTranslations;
  onOfferChanged: () => Promise<void>;
  onRemovePlatform: (platform: Platform, trigger: HTMLButtonElement) => void;
}

const formatDateTime = (value: string | null | undefined, language: Language) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return format(date, 'PPp', { locale: language === 'pl' ? pl : enUS });
};

const statusLabel = (status: string | null | undefined, t: ItemDetailTranslations) => {
  if (!status) return t.status.unknown;
  return (t.status as Record<string, string>)[status] || status.replace(/_/g, ' ');
};

const publishStatusTone = (result: PlatformPublishResult, t: ItemDetailTranslations) => {
  if (result.status === 'removed') {
    return {
      icon: <CheckCircle2 className="h-5 w-5 text-muted-foreground" />,
      label: t.sections.publishRemoved,
      badgeClass: 'bg-muted text-foreground border-border',
      borderClass: 'border-neutral-700',
    };
  }

  if (result.status === 'success' || result.success) {
    return {
      icon: <CheckCircle2 className="h-5 w-5 text-confirmed" />,
      label: t.sections.publishSuccess,
      badgeClass: 'bg-confirmed-surface text-confirmed border-confirmed/30',
      borderClass: 'border-emerald-500/30',
    };
  }

  if (isVintedVerificationRequired(result)) {
    return {
      icon: <ShieldAlert className="h-5 w-5 text-attention" />,
      label: t.sections.publishVerificationRequired,
      badgeClass: 'border-attention/30 bg-attention-surface text-attention',
      borderClass: 'border-attention/30',
    };
  }

  if (result.status === 'error' || result.error_message) {
    return {
      icon: <XCircle className="h-5 w-5 text-destructive" />,
      label: t.sections.publishError,
      badgeClass: 'bg-error-surface text-destructive border-destructive/30',
      borderClass: 'border-red-500/30',
    };
  }

  if (result.status === 'pending') {
    return {
      icon: <Clock className="h-5 w-5 text-attention" />,
      label: t.sections.publishPendingStatus,
      badgeClass: 'bg-attention-surface text-attention border-attention/30',
      borderClass: 'border-amber-500/30',
    };
  }

  return {
    icon: <Clock className="h-5 w-5 text-muted-foreground" />,
    label: result.status ? statusLabel(result.status, t) : t.sections.publishUnknown,
    badgeClass: 'bg-muted text-foreground border-border',
    borderClass: 'border-neutral-700',
  };
};

export function ListingMediaPanel({ item, imageUrls, onPreview, t }: ListingMediaPanelProps) {
  const primaryImage = imageUrls[0];

  return (
    <Card className="overflow-hidden border-preview bg-preview text-inverse">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base text-inverse">
              <ImageIcon className="h-4 w-4 text-inverse" />
              {t.sections.photosTitle}
            </CardTitle>
            <CardDescription className="text-inverse/80">
              {imageUrls.length > 0 ? t.sections.photoCount(imageUrls.length) : t.sections.noPhotos}
            </CardDescription>
          </div>
          {imageUrls.length > 0 && (
            <Badge className="bg-white/10 text-inverse border-white/30">
              {imageUrls.length}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {primaryImage ? (
          <button
            type="button"
            onClick={() => onPreview(0)}
            className="group relative block aspect-[4/3] w-full overflow-hidden rounded-lg border border-neutral-800 bg-neutral-950 focus:outline-none focus:ring-2 focus:ring-terracotta"
          >
            <img
              src={cdnThumb(primaryImage)}
              alt={t.sections.mainPhotoAlt(item.title || t.inlineEdit.untitled)}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.01]"
              loading="lazy"
            />
            <span className="absolute bottom-3 left-3 rounded-full border border-white/10 bg-neutral-950/80 px-3 py-1 text-xs text-neutral-200 backdrop-blur">
              {t.sections.openPreview}
            </span>
          </button>
        ) : (
          <div className="flex aspect-[4/3] w-full flex-col items-center justify-center rounded-lg border border-dashed border-neutral-700 bg-neutral-950/70 text-inverse/75">
            <Package className="mb-2 h-10 w-10" />
            <span className="text-sm">{t.sections.noImage}</span>
          </div>
        )}

        {imageUrls.length > 1 && (
          <div className="grid grid-cols-4 gap-2">
            {imageUrls.slice(0, 8).map((imageUrl, index) => (
              <button
                key={`${imageUrl}-${index}`}
                type="button"
                onClick={() => onPreview(index)}
                className="aspect-square overflow-hidden rounded-md border border-neutral-800 bg-neutral-950 focus:outline-none focus:ring-2 focus:ring-terracotta"
              >
                <img
                  src={cdnThumb(imageUrl)}
                  alt={t.sections.photoAlt(item.title || t.inlineEdit.untitled, index + 1)}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ListingActionPanel({
  item,
  actions,
  statusBadgeClass,
  dirtySyncCount,
  formatPlatformLabel,
  t,
}: ListingActionPanelProps) {
  const platforms = Array.isArray(item.platforms) ? item.platforms : [];

  return (
    <Card className="border-border bg-card">
      <CardHeader className="pb-3">
        <CardTitle className="text-base text-foreground">{t.sections.controlsTitle}</CardTitle>
        <CardDescription className="text-muted-foreground">
          {t.sections.controlsDescription}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-lg border border-border bg-muted p-4">
          <p className="text-xs uppercase tracking-wide text-clay">{t.sections.currentPrice}</p>
          <p className="mt-2 break-words text-3xl font-bold text-foreground">
            {formatMoney(item.price, item.currency)}
          </p>
        </div>

        <div className="rounded-lg bg-background p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.status}</p>
          <Badge className={`mt-2 ${statusBadgeClass(item.status)}`}>{statusLabel(item.status, t)}</Badge>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <div className="rounded-lg bg-background p-3">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.lifecycle}</p>
            <p className="mt-2 text-sm text-foreground">
              {item.status === 'draft'
                ? t.sections.lifecycleDraft
                : item.status === 'active'
                  ? t.sections.lifecycleActive
                  : t.sections.lifecycleOther}
            </p>
          </div>
        </div>

        {dirtySyncCount > 0 && (
          <div className="rounded-lg border border-attention/30 bg-attention-surface p-3 text-sm text-attention">
            <div className="flex items-center gap-2 font-semibold text-attention">
              <AlertTriangle className="h-4 w-4" />
              {t.sections.publishPending}
            </div>
            <p className="mt-1 text-attention">
              {t.sections.pendingChanges(dirtySyncCount)}
            </p>
          </div>
        )}

        <div className="space-y-2">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.targetMarketplaces}</p>
          {platforms.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {platforms.map((platform) => (
                <Badge key={platform} className="bg-neutral-800/70 text-foreground border-neutral-700">
                  {formatPlatformLabel(platform)}
                </Badge>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">{t.sections.noTargetMarketplaces}</p>
          )}
        </div>

        <Separator className="bg-neutral-800" />

        {actions}
      </CardContent>
    </Card>
  );
}

export function PendingPublishBanner({ count, marketplaceLabels, actionLabel, t }: PendingPublishBannerProps) {
  if (count === 0) return null;

  return (
    <div className="rounded-xl border border-attention/30 bg-attention-surface p-4 shadow-lg shadow-amber-950/20">
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="flex gap-3">
          <div className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-attention ring-1 ring-amber-500/40">
            <AlertTriangle className="h-4 w-4" />
          </div>
          <div>
            <p className="font-semibold text-attention">{t.sections.pendingBannerTitle}</p>
            <p className="mt-1 text-sm text-attention">
              {t.sections.pendingBannerDescription(actionLabel, marketplaceLabels)}
            </p>
          </div>
        </div>
        <Badge className="w-fit bg-attention-surface text-attention border-attention/30">
          {t.sections.pendingActions(count)}
        </Badge>
      </div>
    </div>
  );
}

export function ListingOverviewGrid({
  item,
  statusBadgeClass,
  t,
}: ListingOverviewGridProps) {
  const editableFields: Array<{
    key: string;
    label: string;
    value?: string;
  }> = [
    { key: 'category', label: t.sections.category, value: item.category },
    {
      key: 'condition',
      label: t.sections.condition,
      value: item.condition ? t.sections.conditionValue(item.condition) : item.condition,
    },
    { key: 'brand', label: t.sections.brand, value: item.brand },
    { key: 'size', label: t.sections.size, value: item.size },
  ];

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          <Layers3 className="h-5 w-5 text-clay" />
          <div>
            <CardTitle className="text-lg text-foreground">{t.sections.overviewTitle}</CardTitle>
            <CardDescription className="text-muted-foreground">
              {t.sections.overviewDescription}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-lg bg-background p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.status}</p>
            <Badge className={`mt-2 ${statusBadgeClass(item.status)}`}>{statusLabel(item.status, t)}</Badge>
          </div>
          <div className="rounded-lg bg-background p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.price}</p>
            <p className="mt-2 text-2xl font-bold text-foreground">
              {formatMoney(item.price, item.currency)}
            </p>
          </div>
          {editableFields.map(({ key, label, value }) => (
            <div key={key} className="rounded-lg bg-background p-4">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
              <p className="mt-2 text-sm text-foreground">{value || t.sections.notSet}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export function ListingActivityPanel({ item, formatPlatformLabel, t, language }: ListingDetailSectionProps) {
  const lifecycleEntries = item.platform_lifecycle_status
    ? Object.entries(item.platform_lifecycle_status)
    : [];

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <div className="flex items-center gap-2">
          <CalendarClock className="h-5 w-5 text-clay" />
          <div>
            <CardTitle className="text-lg text-foreground">{t.sections.activityTitle}</CardTitle>
            <CardDescription className="text-muted-foreground">
              {t.sections.activityDescription}
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {item.created_at && (
          <div className="flex flex-col gap-1 rounded-lg bg-background p-3 sm:flex-row sm:justify-between">
            <dt className="text-sm text-muted-foreground">{t.sections.created}</dt>
            <dd className="text-foreground">{formatDateTime(item.created_at, language)}</dd>
          </div>
        )}
        {item.updated_at && (
          <div className="flex flex-col gap-1 rounded-lg bg-background p-3 sm:flex-row sm:justify-between">
            <dt className="text-sm text-muted-foreground">{t.sections.lastUpdated}</dt>
            <dd className="text-foreground">{formatDateTime(item.updated_at, language)}</dd>
          </div>
        )}
        {item.published_at && (
          <div className="flex flex-col gap-1 rounded-lg bg-background p-3 sm:flex-row sm:justify-between">
            <dt className="text-sm text-muted-foreground">{t.sections.firstPublished}</dt>
            <dd className="text-foreground">{formatDateTime(item.published_at, language)}</dd>
          </div>
        )}

        {lifecycleEntries.length > 0 && (
          <div className="space-y-2 rounded-lg border border-border bg-background p-3">
            <p className="text-sm font-medium text-foreground">{t.sections.timeline}</p>
            {lifecycleEntries.map(([platform, lifecycle]) => (
              <div key={platform} className="flex flex-col gap-1 text-sm sm:flex-row sm:justify-between">
                <span className="text-muted-foreground">{formatPlatformLabel(platform)}</span>
                <span className="text-foreground">
                  {lifecycle?.last_operation_type?.replace(/_/g, ' ') || t.sections.noOperations}
                  {lifecycle?.last_result ? ` · ${statusLabel(lifecycle.last_result, t)}` : ''}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function PublishingStatusPanel({
  item,
  t,
  onOfferChanged,
  onRemovePlatform,
  formatPlatformLabel,
  language,
}: PublishingStatusPanelProps) {
  const results = item.publish_results || [];
  const [checking, setChecking] = useState(false);
  const [checkFailed, setCheckFailed] = useState(false);
  const checkAllegro = async () => {
    setChecking(true);
    setCheckFailed(false);
    try {
      const { results } = await refreshListingStatuses({ item_ids: [item.uuid], platforms: ['allegro'] });
      if (!['success', 'partial_success'].includes(results?.allegro?.status ?? '')) setCheckFailed(true);
      await onOfferChanged();
    } catch {
      setCheckFailed(true);
    } finally {
      setChecking(false);
    }
  };

  if (results.length === 0) {
    return (
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-lg text-foreground">{t.sections.publishingTitle}</CardTitle>
          <CardDescription className="text-muted-foreground">
            {t.sections.notPublished}
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="border-border bg-card">
      <CardHeader>
        <CardTitle className="text-lg text-foreground">{t.sections.publishingTitle}</CardTitle>
        <CardDescription className="text-muted-foreground">
          {t.sections.publishingDescription}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {results.map((result) => {
          const tone = publishStatusTone(result, t);
          const allegroPending = result.platform === 'allegro' && result.status === 'pending';
          const isSuccess = !allegroPending && (result.status === 'success' || result.success);
          const rejected = result.response?.code === 'allegro_update_rejected' ? t.toasts.allegroUpdateRejected
            : result.response?.code === 'allegro_end_rejected' ? t.toasts.allegroEndRejected : null;
          const canRemove =
            isSuccess &&
            (result.platform === 'olx' ||
              result.platform === 'ebay' ||
              result.platform === 'allegro' ||
              result.platform === 'etsy');
          const timestamp = formatDateTime(result.updated_at || result.published_at, language);
          const verificationRequired = isVintedVerificationRequired(result);
          const returnPath = getLocalizedPathForCurrentLanguage(`/user/items/${item.uuid}`);
          const connectionParams = new URLSearchParams({
            reconnect: 'vinted',
            reason: 'verification_required',
            returnTo: returnPath,
          });
          const connectionPath = `${getLocalizedPathForCurrentLanguage('/connect-accounts')}?${connectionParams}`;
          const retryPath = getLocalizedPathForCurrentLanguage(
            buildListingEditorUrl({
              mode: 'republish',
              itemId: item.uuid,
              publishPlatform: 'vinted',
            })
          );

          return (
            <div
              key={`${result.platform}-${result.external_id || result.post_id || result.status}`}
              className={`rounded-lg border ${tone.borderClass} bg-card p-4`}
            >
              <div className="flex flex-col items-start gap-3 sm:flex-row">
                <div className="flex min-w-0 flex-1 gap-3">
                  <div className="mt-0.5 flex-shrink-0">{tone.icon}</div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">{formatPlatformLabel(result.platform)}</span>
                      <Badge className={tone.badgeClass}>{tone.label}</Badge>
                    </div>

                    {result.listing_url && (
                      <a
                        href={result.listing_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-sm text-clay hover:text-clay hover:underline"
                      >
                        {t.sections.viewLive}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}

                    {(result.external_id || result.post_id) && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        ID: {result.external_id || result.post_id}
                      </p>
                    )}

                    {allegroPending ? (
                      <div className="mt-2 space-y-2 text-sm" aria-busy={checking}>
                        <p>{t.toasts.allegroPending}</p>
                        <Button type="button" size="sm" variant="outline" className="min-h-11" disabled={checking} onClick={checkAllegro}>
                          {t.toasts.allegroCheck}
                        </Button>
                        {checkFailed && <p role="alert" className="text-destructive">{t.toasts.allegroCheckFailed}</p>}
                      </div>
                    ) : rejected ? (
                      <p role="alert" className="mt-2 text-sm text-destructive">{rejected}</p>
                    ) : verificationRequired ? (
                      <p className="mt-2 max-w-2xl text-sm leading-6 text-attention">
                        {t.sections.publishVerificationDescription}
                      </p>
                    ) : (result.message || result.error_message) && (
                      <p className={`mt-1 text-sm ${result.error_message ? 'text-destructive' : 'text-muted-foreground'}`}>
                        {result.error_message ? `${t.sections.providerError}: ${result.error_message}` : result.message}
                      </p>
                    )}

                    {verificationRequired && (
                      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                        <Button asChild size="sm" variant="outline" className="min-h-10 border-attention/30 bg-attention-surface text-attention hover:bg-attention-surface hover:text-foreground">
                          <a href="https://www.vinted.pl/items/new" target="_blank" rel="noopener noreferrer">
                            <ExternalLink className="mr-2 h-4 w-4" />
                            {t.sections.openVinted}
                          </a>
                        </Button>
                        <Button asChild size="sm" className="min-h-10 bg-primary text-primary-foreground hover:bg-primary/90">
                          <Link to={connectionPath}>
                            <Link2 className="mr-2 h-4 w-4" />
                            {t.sections.updateVintedConnection}
                          </Link>
                        </Button>
                        <Button asChild size="sm" variant="ghost" className="min-h-10 text-foreground hover:bg-muted hover:text-foreground">
                          <Link to={retryPath}>
                            <RotateCcw className="mr-2 h-4 w-4" />
                            {t.sections.retryVintedPublishing}
                          </Link>
                        </Button>
                      </div>
                    )}

                    {timestamp && <p className="mt-1 text-xs text-muted-foreground">{timestamp}</p>}
                  </div>
                </div>

                {canRemove && (
                  <Button
                    variant="destructive"
                    size="sm"
                    className="min-h-11 w-full shrink-0 sm:w-auto"
                    onClick={(event) => onRemovePlatform(result.platform, event.currentTarget)}
                  >
                    <Trash2 className="h-4 w-4 sm:mr-2" />
                    <span className="sm:inline">{t.actions.deleteFromPlatform}</span>
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export function ListingAdvancedDetails({ item, formatPlatformLabel, t }: ListingDetailSectionProps) {
  const analysis = Object.fromEntries(Object.entries(item.analysis ?? {}).filter(([key]) => key !== 'draft_intake'));
  return (
    <Collapsible className="rounded-xl border border-border bg-card p-4">
      <CollapsibleTrigger asChild>
        <Button type="button" variant="ghost" className="min-h-11 w-full justify-between text-foreground hover:bg-muted">
          {t.sections.advancedTitle}
          <ChevronDown className="h-4 w-4" />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-4 space-y-4">
        <div className="rounded-lg bg-background p-4">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">UUID</p>
          <p className="mt-2 break-all font-mono text-xs text-foreground">{item.uuid}</p>
        </div>

        {item.description_full && (
          <div className="rounded-lg bg-background p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.fullDescription}</p>
            <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{item.description_full}</p>
          </div>
        )}

        {(item.catalog_path || item.weight_kg || item.dimensions_cm || item.shipping_advice) && (
          <div className="space-y-3 rounded-lg bg-background p-4">
            {item.catalog_path && (
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.catalogPath}</p>
                <p className="mt-1 text-sm text-foreground">{item.catalog_path}</p>
              </div>
            )}
            {item.weight_kg && (
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.weight}</p>
                <p className="mt-1 text-sm text-foreground">{item.weight_kg} kg</p>
              </div>
            )}
            {item.dimensions_cm && (
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.dimensions}</p>
                <pre className="mt-1 overflow-auto rounded border border-border bg-background p-2 text-xs text-foreground">
                  {JSON.stringify(item.dimensions_cm, null, 2)}
                </pre>
              </div>
            )}
            {item.shipping_advice && (
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.shippingAdvice}</p>
                <pre className="mt-1 overflow-auto rounded border border-border bg-background p-2 text-xs text-foreground">
                  {JSON.stringify(item.shipping_advice, null, 2)}
                </pre>
              </div>
            )}
          </div>
        )}

        {Object.keys(analysis).length > 0 && (
          <div className="rounded-lg bg-background p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.analysisPayload}</p>
            <pre className="mt-2 max-h-96 overflow-auto rounded border border-border bg-background p-2 text-xs text-foreground">
              {JSON.stringify(analysis, null, 2)}
            </pre>
          </div>
        )}

        {item.recent_lifecycle_events && item.recent_lifecycle_events.length > 0 && (
          <div className="rounded-lg bg-background p-4">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.sections.recentEvents}</p>
            <div className="mt-2 space-y-1 text-xs text-foreground">
              {item.recent_lifecycle_events.slice(0, 8).map((event, index) => (
                <div key={`${event.platform}-${event.operation_type}-${event.attempted_at || index}`}>
                  {formatPlatformLabel(event.platform)} · {event.operation_type} · {event.status}
                </div>
              ))}
            </div>
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
}

export function ListingIdentityBar({ item, t, language }: { item: UserItem; t: ItemDetailTranslations; language: Language }) {
  const updatedAt = formatDateTime(item.updated_at, language);
  const publishedAt = formatDateTime(item.published_at, language);

  return (
    <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
      {updatedAt && (
        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1">
          <Clock className="h-3.5 w-3.5 text-clay" />
          {t.sections.identityUpdated} {updatedAt}
        </span>
      )}
      {publishedAt && (
        <span className="inline-flex items-center gap-1 rounded-full border border-border bg-card px-3 py-1">
          <Link2 className="h-3.5 w-3.5 text-confirmed" />
          {t.sections.identityPublished} {publishedAt}
        </span>
      )}
    </div>
  );
}
