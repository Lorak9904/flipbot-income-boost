import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { enUS, pl } from 'date-fns/locale';
import {
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  MinusCircle,
  Package,
} from 'lucide-react';

import { SEOHead } from '@/components/SEOHead';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { fetchPlatformStatistics } from '@/lib/api/items';
import { ALL_PLATFORMS, formatPlatformLabel } from '@/lib/platforms';
import { getCurrentLanguage, getLocalizedPathForCurrentLanguage, getTranslations } from '@/components/language-utils';
import { resolveStatisticMetricLabel, statisticsTranslations } from './statistics-translations';
import {
  formatStatisticDelta,
  formatStatisticMetricValue,
  getStatisticMetricNumber,
} from '@/lib/statistics-format';
import type { ListingStatisticMetric, Platform, PlatformStatisticsItem } from '@/types/item';

const statusStyles: Record<string, string> = {
  success: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  unsupported: 'bg-muted text-muted-foreground border-border',
  no_data: 'bg-amber-50 text-amber-900 border-amber-200',
  not_published: 'bg-muted text-muted-foreground border-border',
  error: 'bg-destructive/10 text-destructive border-destructive/25',
};

type MetricColumn = Pick<ListingStatisticMetric, 'key' | 'label'>;
type SortKey = 'title' | 'captured_at' | `metric:${string}`;
type SortDirection = 'asc' | 'desc';
const PAGE_SIZE = 25;

const validPlatform = (value: string | null): Platform =>
  ALL_PLATFORMS.includes(value as Platform) ? (value as Platform) : 'olx';

const deltaIcon = (metric: ListingStatisticMetric) => {
  if (metric.delta_value === null || metric.delta_value === undefined) return <MinusCircle className="h-3.5 w-3.5" />;
  return Number(metric.delta_value) >= 0
    ? <ArrowUpRight className="h-3.5 w-3.5" />
    : <ArrowDownRight className="h-3.5 w-3.5" />;
};

const latestMetric = (item: PlatformStatisticsItem, key: string): ListingStatisticMetric | undefined =>
  item.metrics.find((metric) => metric.key === key);

const capturedAtValue = (item: PlatformStatisticsItem): number => {
  if (!item.captured_at) return 0;
  const value = Date.parse(item.captured_at);
  return Number.isFinite(value) ? value : 0;
};

const metricSortKey = (key: string): SortKey => `metric:${key}`;

const sortMetricKey = (key: SortKey): string | null =>
  key.startsWith('metric:') ? key.slice('metric:'.length) : null;

const defaultSortDirection = (key: SortKey): SortDirection => key === 'title' ? 'asc' : 'desc';

const buildMetricColumns = (
  summary: ListingStatisticMetric[],
  items: PlatformStatisticsItem[]
): MetricColumn[] => {
  const columns = new Map<string, string>();

  [...summary, ...items.flatMap((item) => item.metrics)].forEach((metric) => {
    if (metric.key && !columns.has(metric.key)) {
      columns.set(metric.key, metric.label || metric.key);
    }
  });

  return Array.from(columns, ([key, label]) => ({ key, label }));
};

const UserStatisticsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [sortKey, setSortKey] = useState<SortKey>(metricSortKey('views'));
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [page, setPage] = useState(1);
  const language = getCurrentLanguage();
  const t = getTranslations(statisticsTranslations);
  const selectedPlatform = validPlatform(searchParams.get('platform'));

  const { data, isLoading, isError } = useQuery({
    queryKey: ['platform-statistics', selectedPlatform],
    queryFn: () => fetchPlatformStatistics(selectedPlatform),
    staleTime: 5 * 60 * 1000,
  });

  const summary = useMemo(() => data?.summary || [], [data?.summary]);
  const metricColumns = useMemo(
    () =>
      buildMetricColumns(summary, data?.items || []).map((metric) => ({
        ...metric,
        label: resolveStatisticMetricLabel(t, metric.key, metric.label),
      })),
    [data?.items, summary, t]
  );
  const activeSortKey = useMemo<SortKey>(() => {
    const metricKey = sortMetricKey(sortKey);
    if (!metricKey) return sortKey;
    if (metricColumns.some((metric) => metric.key === metricKey)) return sortKey;
    if (metricColumns.length > 0) return metricSortKey(metricColumns[0].key);
    return 'captured_at';
  }, [metricColumns, sortKey]);
  const sortLabel = useMemo(() => {
    if (activeSortKey === 'title') return t.titleSort;
    if (activeSortKey === 'captured_at') return t.captureDateSort;
    const metricKey = sortMetricKey(activeSortKey);
    return metricColumns.find((metric) => metric.key === metricKey)?.label.toLowerCase() || metricKey || t.metricSort;
  }, [activeSortKey, metricColumns, t.captureDateSort, t.metricSort, t.titleSort]);

  const sortedItems = useMemo(
    () =>
      [...(data?.items || [])]
        .map((item, index) => ({ item, index }))
        .sort((left, right) => {
          let comparison = 0;
          if (activeSortKey === 'title') {
            comparison = left.item.title.localeCompare(right.item.title, undefined, { sensitivity: 'base' });
          } else if (activeSortKey === 'captured_at') {
            comparison = capturedAtValue(left.item) - capturedAtValue(right.item);
          } else {
            const metricKey = sortMetricKey(activeSortKey);
            comparison =
              getStatisticMetricNumber(left.item.metrics, metricKey || '') -
              getStatisticMetricNumber(right.item.metrics, metricKey || '');
          }

          if (comparison === 0) {
            return left.index - right.index;
          }
          return sortDirection === 'asc' ? comparison : -comparison;
        })
        .map(({ item }) => item),
    [activeSortKey, data?.items, sortDirection]
  );
  const totalPages = Math.max(1, Math.ceil(sortedItems.length / PAGE_SIZE));
  const visibleItems = useMemo(
    () => sortedItems.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [page, sortedItems]
  );

  useEffect(() => {
    setPage((current) => Math.min(current, totalPages));
  }, [totalPages]);

  const handlePlatformChange = (platform: Platform) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('platform', platform);
    setSearchParams(nextParams);
    setPage(1);
  };

  const handleSort = (key: SortKey) => {
    setPage(1);
    if (activeSortKey === key) {
      setSortDirection((direction) => direction === 'asc' ? 'desc' : 'asc');
      return;
    }
    setSortKey(key);
    setSortDirection(defaultSortDirection(key));
  };

  const renderSortLabel = (key: SortKey, label: string) => {
    const active = activeSortKey === key;
    const SortIcon = active
      ? sortDirection === 'asc'
        ? ChevronUp
        : ChevronDown
      : ArrowUpDown;

    return (
      <button
        type="button"
        onClick={() => handleSort(key)}
        className="inline-flex min-h-11 items-center gap-1 rounded px-2 text-left text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label={t.sortAria(label.toLowerCase())}
      >
        {label}
        <SortIcon className={active ? 'h-3.5 w-3.5 text-clay' : 'h-3.5 w-3.5 text-muted-foreground'} />
      </button>
    );
  };

  return (
    <>
      <SEOHead
        title={t.seoTitle}
        description={t.seoDescription}
        language={language}
        robots="noindex, nofollow"
      />
      <div className="relative min-h-screen bg-background text-foreground">
        <div className="relative container mx-auto px-4 py-8 sm:py-12">
          <div className="mb-8">
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl">
                  {t.title}
                </h1>
                <p className="mt-2 max-w-2xl text-sm text-muted-foreground md:text-base">
                  {t.description}
                </p>
              </div>

              <div className="sm:hidden">
                <Select value={selectedPlatform} onValueChange={(value) => handlePlatformChange(value as Platform)}>
                  <SelectTrigger aria-label={t.platform} className="min-h-11 w-full bg-input border-control text-foreground">
                    <SelectValue placeholder={t.platform} />
                  </SelectTrigger>
                  <SelectContent className="bg-popover border-border text-foreground">
                    {ALL_PLATFORMS.map((platform) => (
                      <SelectItem key={platform} value={platform}>
                        {formatPlatformLabel(platform)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          <div className="mb-6 hidden sm:block">
            <Tabs value={selectedPlatform} onValueChange={(value) => handlePlatformChange(value as Platform)}>
              <TabsList className="h-auto flex-wrap justify-start gap-2 rounded-lg border border-border bg-muted p-2">
                {ALL_PLATFORMS.map((platform) => (
                  <TabsTrigger
                    key={platform}
                    value={platform}
                    className="min-h-11 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                  >
                    {formatPlatformLabel(platform)}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>

          {isLoading ? (
            <div role="status" aria-label={t.loading} className="flex items-center justify-center py-24">
              <Loader2 className="h-8 w-8 motion-safe:animate-spin text-clay" />
            </div>
          ) : isError ? (
            <Card className="border-destructive/25 bg-destructive/10">
              <CardContent role="alert" className="flex items-center gap-3 p-6 text-destructive">
                <AlertCircle className="h-5 w-5" />
                {t.loadError}
              </CardContent>
            </Card>
          ) : (
            <>
              {!data?.supported && (
                <div className="mb-6">
                  <div className="rounded-lg border border-control bg-muted p-4 text-sm text-muted-foreground">
                    {t.unsupported(formatPlatformLabel(selectedPlatform))}
                  </div>
                </div>
              )}

              <div
                className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4"
              >
                {summary.length > 0 ? (
                  summary.map((metric) => (
                    <Card key={metric.key} className="border-border bg-card">
                      <CardContent className="p-5">
                        <p className="text-sm text-muted-foreground">
                          {resolveStatisticMetricLabel(t, metric.key, metric.label)}
                        </p>
                        <p className="mt-2 text-3xl font-semibold tabular-nums">
                          {formatStatisticMetricValue(metric)}
                        </p>
                        {formatStatisticDelta(metric) && (
                          <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                            {deltaIcon(metric)}
                            {formatStatisticDelta(metric)}
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  ))
                ) : (
                  <Card className="col-span-full border-border bg-card">
                    <CardContent className="space-y-3 p-6 text-muted-foreground">
                      <p className="flex items-center gap-2">
                        <Package className="size-5 shrink-0" aria-hidden="true" />
                        {t.noStatistics(formatPlatformLabel(selectedPlatform))}
                      </p>
                      <Link to={getLocalizedPathForCurrentLanguage('/connect-accounts')} className="inline-flex min-h-11 items-center text-clay underline underline-offset-2">{t.connectedAccounts}</Link>
                    </CardContent>
                  </Card>
                )}
              </div>

              <div>
                <Card className="border-border bg-card">
                  <CardHeader>
                    <CardTitle className="text-foreground">{t.listingsOn(formatPlatformLabel(selectedPlatform))}</CardTitle>
                    <CardDescription className="text-muted-foreground">
                      {t.sortedBy(sortLabel, sortDirection === 'asc' ? t.ascending : t.descending)}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    {sortedItems.length === 0 ? (
                      <div className="rounded-lg border border-border bg-background p-8 text-center text-muted-foreground">
                        {t.noListings}
                      </div>
                    ) : (
                      <>
                        <div className="md:hidden">
                          <div className="mb-4 flex flex-wrap gap-2">
                            {renderSortLabel('title', t.listing)}
                            {metricColumns.map((metric) => (
                              <span key={metric.key}>{renderSortLabel(metricSortKey(metric.key), metric.label)}</span>
                            ))}
                            {renderSortLabel('captured_at', t.captured)}
                          </div>
                          <ul className="divide-y divide-border">
                            {visibleItems.map((item) => (
                              <li key={item.item_id} className="space-y-3 py-4">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <Link to={getLocalizedPathForCurrentLanguage(`/user/items/${item.item_id}`)} className="min-w-0 break-words font-semibold text-clay underline underline-offset-2">
                                    {item.title}
                                  </Link>
                                  <Badge className={statusStyles[item.status] || statusStyles.no_data}>
                                    {t.statuses[item.status] || item.status.replace('_', ' ')}
                                  </Badge>
                                </div>
                                {item.message && <p className="text-sm text-muted-foreground">{item.message}</p>}
                                <dl className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                                  {item.metrics.map((metric) => (
                                    <div key={metric.key}>
                                      <dt className="text-muted-foreground">{resolveStatisticMetricLabel(t, metric.key, metric.label)}</dt>
                                      <dd className="font-semibold tabular-nums">
                                        {formatStatisticMetricValue(metric)}
                                        {formatStatisticDelta(metric) && <span className="ml-1 font-normal text-muted-foreground">({formatStatisticDelta(metric)})</span>}
                                      </dd>
                                    </div>
                                  ))}
                                </dl>
                                {item.captured_at && <p className="text-xs text-muted-foreground">{t.captured} {format(new Date(item.captured_at), 'PPp', { locale: language === 'pl' ? pl : enUS })}</p>}
                                {item.listing_url && (
                                  <a href={item.listing_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 text-sm text-clay underline underline-offset-2">
                                    {t.openListingAria(formatPlatformLabel(item.platform))}
                                    <ExternalLink className="size-4" aria-hidden="true" />
                                  </a>
                                )}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <Table className="hidden min-w-max md:table">
                          <TableHeader>
                            <TableRow className="border-border hover:bg-transparent">
                              <TableHead>{renderSortLabel('title', t.listing)}</TableHead>
                              <TableHead className="text-muted-foreground">{t.status}</TableHead>
                              {metricColumns.map((metric) => (
                                <TableHead key={metric.key} className="min-w-[130px]">
                                  {renderSortLabel(metricSortKey(metric.key), metric.label)}
                                </TableHead>
                              ))}
                              <TableHead>{renderSortLabel('captured_at', t.captured)}</TableHead>
                              <TableHead className="text-right text-muted-foreground">{t.link}</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {visibleItems.map((item) => (
                              <TableRow key={item.item_id} className="border-border hover:bg-muted">
                                <TableCell className="min-w-[220px]">
                                  <Link to={getLocalizedPathForCurrentLanguage(`/user/items/${item.item_id}`)} className="font-medium text-foreground hover:text-clay">
                                    {item.title}
                                  </Link>
                                  {item.external_id && (
                                    <p className="mt-1 font-mono text-xs text-muted-foreground">{item.external_id}</p>
                                  )}
                                </TableCell>
                                <TableCell>
                                  <Badge className={statusStyles[item.status] || statusStyles.no_data}>
                                    {t.statuses[item.status] || item.status.replace('_', ' ')}
                                  </Badge>
                                  {item.message && (
                                    <p className="mt-1 max-w-[260px] text-xs text-muted-foreground">{item.message}</p>
                                  )}
                                </TableCell>
                                {metricColumns.map((column) => {
                                  const metric = latestMetric(item, column.key);
                                  return (
                                    <TableCell key={column.key} className="min-w-[130px]">
                                      {metric ? (
                                        <div>
                                          <p className="font-semibold text-foreground">{formatStatisticMetricValue(metric)}</p>
                                          {formatStatisticDelta(metric) && (
                                            <p className={Number(metric.delta_value) >= 0 ? 'text-xs text-emerald-800' : 'text-xs text-destructive'}>
                                              {formatStatisticDelta(metric)}
                                            </p>
                                          )}
                                        </div>
                                      ) : (
                                        <span className="text-muted-foreground">-</span>
                                      )}
                                    </TableCell>
                                  );
                                })}
                                <TableCell className="text-muted-foreground">
                                  {item.captured_at ? format(new Date(item.captured_at), 'PPp', { locale: language === 'pl' ? pl : enUS }) : '-'}
                                </TableCell>
                                <TableCell className="text-right">
                                  {item.listing_url ? (
                                    <a
                                      href={item.listing_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center justify-end text-clay hover:text-foreground"
                                      aria-label={t.openListingAria(formatPlatformLabel(item.platform))}
                                    >
                                      <ExternalLink className="h-4 w-4" />
                                    </a>
                                  ) : (
                                    <span className="text-muted-foreground">-</span>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </>
                    )}

                    {sortedItems.length > PAGE_SIZE && (
                      <div className="mt-4 flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-sm text-muted-foreground">
                          {t.pagination(
                            (page - 1) * PAGE_SIZE + 1,
                            Math.min(page * PAGE_SIZE, sortedItems.length),
                            sortedItems.length
                          )}
                        </p>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={page === 1}
                            onClick={() => setPage((current) => Math.max(1, current - 1))}
                          >
                            {t.previous}
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={page === totalPages}
                            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                          >
                            {t.next}
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default UserStatisticsPage;
