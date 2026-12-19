import { getListingStatusClasses } from '@/lib/listing-status-styles';
import { useCallback, useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import {
  fetchUserItems,
  fetchItemStats,
  refreshListingStatuses,
  fetchDuplicateSuggestions,
  mergeDuplicateItems,
  dismissDuplicateSuggestion,
  unmergeDuplicateItem,
  bulkMergeDuplicateSuggestions,
  type DuplicateSuggestion,
  type FetchItemsParams,
} from '@/lib/api/items';
import { UserItem, ItemStats, Platform, ItemStatus } from '@/types/item';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { NotificationAction } from '@/components/ui/notification-action';
import { PaginationButton, AddItemButton } from '@/components/ui/button-presets';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, Package, Filter, ChevronLeft, ChevronRight, RefreshCw, Search } from 'lucide-react';
import { motion } from 'framer-motion';
import { SEOHead } from '@/components/SEOHead';
import { cdnGrid, resolveItemImageUrl } from '@/lib/images';
import { formatMoney } from '@/lib/currency';
import { getCurrentLanguage, getLocalizedPathForCurrentLanguage, getTranslations } from '@/components/language-utils';
import { supplierPriceWarning } from '@/lib/draft-intake';
import { userItemsTranslations } from '@/utils/translations/user-items-translations';
import { StatCard, StatCardSkeleton } from '@/components/my_items/stat-card';
import { SyncListingsButton } from '@/components/my_items/sync-listings-button';
import { PlatformLifecycleChips } from '@/components/my_items/platform-lifecycle-chips';
import { DuplicateSuggestionsPanel } from '@/components/my_items/duplicate-suggestions-panel';
import { buildListingEditorUrl } from '@/lib/listing-editor/navigation';

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i = 1) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.15 * i, duration: 0.6, ease: 'easeOut' },
  }),
};

function ItemThumbnail({
  imageUrl,
  title,
  imageUnavailable,
  noImage,
}: {
  imageUrl: string;
  title: string;
  imageUnavailable: string;
  noImage: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = imageUrl && !failed ? cdnGrid(imageUrl) : '';

  if (!src) {
    return (
      <div className="flex size-14 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
        <Package className="size-5" aria-hidden="true" />
        <span className="sr-only">{imageUrl ? imageUnavailable : noImage}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      className="size-14 rounded-md border border-border object-cover"
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}


const UserItemsPage = () => {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const t = getTranslations(userItemsTranslations);

  const [items, setItems] = useState<UserItem[]>([]);
  const [stats, setStats] = useState<ItemStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statsLoading, setStatsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshingStatuses, setRefreshingStatuses] = useState(false);
  const [duplicateSuggestions, setDuplicateSuggestions] = useState<DuplicateSuggestion[]>([]);
  const [loadingDuplicateSuggestions, setLoadingDuplicateSuggestions] = useState(false);
  const [mergingDuplicateKey, setMergingDuplicateKey] = useState<string | null>(null);
  const [dismissingDuplicateKey, setDismissingDuplicateKey] = useState<string | null>(null);
  const [bulkMergingDuplicates, setBulkMergingDuplicates] = useState(false);

  // Keep the seller's SKU out of browser history and analytics.
  const [skuInput, setSkuInput] = useState('');
  const [skuFilter, setSkuFilter] = useState('');
  const latestRequest = useRef(0);
  const page = parseInt(searchParams.get('page') || '1', 10);
  const pageSize = 10;
  const statusParam = searchParams.get('status');
  const platformParam = searchParams.get('platform');
  const statusOptions: Array<ItemStatus | 'all'> = [
    'all',
    'draft',
    'active',
    'inactive',
    'sold',
    'expired',
    'removed',
    'blocked',
  ];
  const platformOptions: Array<Platform | 'all'> = ['all', 'facebook', 'olx', 'vinted', 'ebay', 'allegro', 'etsy'];
  const statusFilter: ItemStatus | 'all' = statusParam && statusOptions.includes(statusParam as ItemStatus | 'all')
    ? (statusParam as ItemStatus | 'all')
    : 'all';
  const platformFilter: Platform | 'all' =
    platformParam && platformOptions.includes(platformParam as Platform | 'all')
      ? (platformParam as Platform | 'all')
      : 'all';
  const hasActiveFilters = statusFilter !== 'all' || platformFilter !== 'all' || Boolean(skuFilter);

  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const loginRedirect = `${getLocalizedPathForCurrentLanguage('/login')}?returnTo=${encodeURIComponent(`${location.pathname}${location.search}`)}`;
  const visibleItemIdsKey = items.map((item) => item.uuid).filter(Boolean).join(',');

  const loadItems = useCallback(
    async ({ showLoading = true }: { showLoading?: boolean } = {}) => {
      const request = ++latestRequest.current;
      if (showLoading) {
        setLoading(true);
      }
      setError(null);
      try {
        const params: FetchItemsParams = {
          page,
          page_size: pageSize,
          sku: skuFilter,
        };

        if (statusFilter !== 'all') params.status = statusFilter;
        if (platformFilter !== 'all') params.platform = platformFilter;

        const response = await fetchUserItems(params);
        if (request !== latestRequest.current) return;
        setItems(response.items);
        setTotal(response.total);
        setTotalPages(response.total_pages);
      } catch (err) {
        if (request !== latestRequest.current) return;
        const errorMessage = err instanceof Error ? err.message : 'Failed to load items';
        setError(errorMessage);
        if (errorMessage.includes('Authentication')) {
          navigate(loginRedirect, { replace: true });
        }
      } finally {
        if (request === latestRequest.current) {
          setLoading(false);
        }
      }
    },
    [loginRedirect, navigate, page, pageSize, platformFilter, skuFilter, statusFilter]
  );

  useEffect(() => {
    if (!authLoading && !isAuthenticated) {
      toast({
        title: t.authRequired,
        description: t.authMessage,
        variant: 'destructive',
      });
      navigate(loginRedirect, { replace: true });
    }
  }, [authLoading, isAuthenticated, loginRedirect, navigate, toast, t.authMessage, t.authRequired]);

  // A sync or merge may finish after the seller has changed the filters.
  const reloadItems = useRef(loadItems);
  useEffect(() => {
    reloadItems.current = loadItems;
    if (isAuthenticated) void loadItems();
  }, [isAuthenticated, loadItems]);

  useEffect(() => {
    if (!isAuthenticated) return;

    const loadStats = async () => {
      setStatsLoading(true);
      try {
        const statsData = await fetchItemStats();
        setStats(statsData);
      } catch (err) {
        console.error('Failed to load stats:', err);
      } finally {
        setStatsLoading(false);
      }
    };

    loadStats();
  }, [isAuthenticated]);

  const loadDuplicateSuggestions = useCallback(async () => {
    const itemIds = visibleItemIdsKey ? visibleItemIdsKey.split(',') : [];
    if (itemIds.length === 0) {
      setDuplicateSuggestions([]);
      return;
    }

    setLoadingDuplicateSuggestions(true);
    try {
      const response = await fetchDuplicateSuggestions({ item_ids: itemIds, limit: 10 });
      setDuplicateSuggestions(response.suggestions);
    } catch (err) {
      console.error('Failed to load duplicate suggestions:', err);
      setDuplicateSuggestions([]);
    } finally {
      setLoadingDuplicateSuggestions(false);
    }
  }, [visibleItemIdsKey]);

  useEffect(() => {
    if (!isAuthenticated || loading) return;
    loadDuplicateSuggestions();
  }, [isAuthenticated, loading, loadDuplicateSuggestions]);

  const handleFilterChange = (filterType: 'status' | 'platform', value: string) => {
    const newParams = new URLSearchParams(searchParams);
    if (filterType === 'status') {
      if (value === 'all') {
        newParams.delete('status');
      } else {
        newParams.set('status', value);
      }
    } else {
      newParams.set(filterType, value);
    }
    newParams.set('page', '1'); // Reset to first page when filtering
    setSearchParams(newParams);
  };

  const handlePageChange = (newPage: number) => {
    const newParams = new URLSearchParams(searchParams);
    newParams.set('page', newPage.toString());
    setSearchParams(newParams);
  };

  const applySkuFilter = (value: string) => {
    setSkuFilter(value.trim());
    if (page !== 1) handlePageChange(1);
  };

  const clearFilters = () => {
    setSkuInput('');
    setSkuFilter('');
    const params = new URLSearchParams(searchParams);
    for (const key of ['page', 'status', 'platform']) params.delete(key);
    setSearchParams(params);
  };

  const goToAddItemPage = () => {
    navigate(getLocalizedPathForCurrentLanguage(buildListingEditorUrl({ mode: 'add' })));
  };

  /**
   * Refresh items list and stats after sync
   */
  const handleSyncComplete = async () => {
    await reloadItems.current();

    // Reload stats
    try {
      const statsData = await fetchItemStats();
      setStats(statsData);
    } catch (err) {
      console.error('Failed to reload stats after sync:', err);
    }
  };

  const handleRefreshStatuses = async () => {
    if (items.length === 0) return;

    setRefreshingStatuses(true);
    try {
      const platforms = new Set<Platform>();
      items.forEach((item) => {
        item.platforms?.forEach((platform) => platforms.add(platform));
        item.publish_results?.forEach((result) => platforms.add(result.platform));
      });

      const response = await refreshListingStatuses({
        item_ids: items.map((item) => item.uuid),
        platforms: platformFilter !== 'all' ? [platformFilter] : Array.from(platforms),
      });

      await reloadItems.current({ showLoading: false });

      const resultValues = Object.values(response.results);
      const unsupportedCount = resultValues.filter((result) => result?.status === 'unsupported').length;
      const hasSuccessfulRefresh = resultValues.some(
        (result) => result?.status === 'success' || result?.status === 'partial_success'
      );

      if (response.status === 'error') {
        toast({
          title: t.statusRefresh.failedTitle,
          description: t.statusRefresh.failedDescription,
          variant: 'destructive',
        });
      } else if (response.status === 'unsupported' || !hasSuccessfulRefresh) {
        toast({
          title: t.statusRefresh.unavailableTitle,
          description: t.statusRefresh.unavailableDescription,
        });
      } else {
        toast({
          title: response.status === 'partial_success' ? t.statusRefresh.partialTitle : t.statusRefresh.successTitle,
          description: unsupportedCount
            ? t.statusRefresh.partialDescription
            : t.statusRefresh.successDescription,
        });
      }
    } catch (err) {
      console.error('Failed to refresh listing statuses:', err);
      toast({
        title: t.statusRefresh.failedTitle,
        description: t.statusRefresh.failedDescription,
        variant: 'destructive',
      });
    } finally {
      setRefreshingStatuses(false);
    }
  };

  const handleUnmergeDuplicates = async (mergedItemIds: string[]) => {
    if (mergedItemIds.length === 0) return;

    try {
      for (const mergedItemId of mergedItemIds) {
        await unmergeDuplicateItem(mergedItemId);
      }
      await reloadItems.current({ showLoading: false });
      await loadDuplicateSuggestions();
      try {
        const statsData = await fetchItemStats();
        setStats(statsData);
      } catch (err) {
        console.error('Failed to reload stats after duplicate unmerge:', err);
      }
      toast({
        title: t.duplicateSuggestions.unmergedTitle,
        description: t.duplicateSuggestions.unmergedDescription,
      });
    } catch (err) {
      console.error('Failed to undo duplicate merge:', err);
      toast({
        title: t.duplicateSuggestions.unmergeErrorTitle,
        description: t.duplicateSuggestions.unmergeErrorDescription,
        variant: 'destructive',
      });
    }
  };

  const handleMergeDuplicate = async (suggestion: DuplicateSuggestion, primaryItemId: string) => {
    setMergingDuplicateKey(suggestion.key);
    try {
      const duplicateItemId =
        primaryItemId === suggestion.primary_item.uuid
          ? suggestion.duplicate_item.uuid
          : suggestion.primary_item.uuid;
      const mergeResult = await mergeDuplicateItems(primaryItemId, duplicateItemId);
      setDuplicateSuggestions((current) =>
        current.filter((candidate) => candidate.key !== suggestion.key)
      );
      await reloadItems.current({ showLoading: false });
      try {
        const statsData = await fetchItemStats();
        setStats(statsData);
      } catch (err) {
        console.error('Failed to reload stats after duplicate merge:', err);
      }
      toast({
        title: t.duplicateSuggestions.mergedTitle,
        description: t.duplicateSuggestions.mergedDescription,
        action: (
          <NotificationAction
            altText={t.duplicateSuggestions.undoButton}
            onClick={() => void handleUnmergeDuplicates([mergeResult.merged_item_id])}
          >
            {t.duplicateSuggestions.undoButton}
          </NotificationAction>
        ),
      });
    } catch (err) {
      console.error('Failed to merge duplicate listings:', err);
      toast({
        title: t.duplicateSuggestions.mergeErrorTitle,
        description: t.duplicateSuggestions.mergeErrorDescription,
        variant: 'destructive',
      });
    } finally {
      setMergingDuplicateKey(null);
    }
  };

  const handleDismissDuplicate = async (suggestion: DuplicateSuggestion) => {
    setDismissingDuplicateKey(suggestion.key);
    try {
      await dismissDuplicateSuggestion(suggestion.primary_item.uuid, suggestion.duplicate_item.uuid);
      setDuplicateSuggestions((current) =>
        current.filter((candidate) => candidate.key !== suggestion.key)
      );
      toast({
        title: t.duplicateSuggestions.dismissedTitle,
        description: t.duplicateSuggestions.dismissedDescription,
      });
    } catch (err) {
      console.error('Failed to dismiss duplicate suggestion:', err);
      toast({
        title: t.duplicateSuggestions.dismissErrorTitle,
        description: t.duplicateSuggestions.dismissErrorDescription,
        variant: 'destructive',
      });
    } finally {
      setDismissingDuplicateKey(null);
    }
  };

  const handleBulkMergeDuplicates = async (suggestionsToMerge: DuplicateSuggestion[]) => {
    const safeSuggestions = suggestionsToMerge.filter(
      (suggestion) => suggestion.confidence === 'high' && (suggestion.field_conflicts?.length || 0) === 0
    );
    if (safeSuggestions.length === 0) return;

    setBulkMergingDuplicates(true);
    try {
      const response = await bulkMergeDuplicateSuggestions(
        safeSuggestions.map((suggestion) => ({
          primary_item_id: suggestion.primary_item.uuid,
          duplicate_item_id: suggestion.duplicate_item.uuid,
        }))
      );
      const mergedItemIds = response.results
        .filter((result) => result.status === 'merged' && result.merged_item_id)
        .map((result) => result.merged_item_id as string);
      if (response.merged_count === 0) {
        throw new Error('No duplicate suggestions were merged.');
      }
      const mergedIds = new Set(mergedItemIds);

      setDuplicateSuggestions((current) =>
        current.filter((suggestion) => !mergedIds.has(suggestion.duplicate_item.uuid))
      );
      await reloadItems.current({ showLoading: false });
      try {
        const statsData = await fetchItemStats();
        setStats(statsData);
      } catch (err) {
        console.error('Failed to reload stats after bulk duplicate merge:', err);
      }
      toast({
        title: t.duplicateSuggestions.bulkMergedTitle,
        description: t.duplicateSuggestions.bulkMergedDescription.replace(
          '{count}',
          response.merged_count.toString()
        ),
        action:
          mergedItemIds.length > 0 ? (
            <NotificationAction
              altText={t.duplicateSuggestions.undoButton}
              onClick={() => void handleUnmergeDuplicates(mergedItemIds)}
            >
              {t.duplicateSuggestions.undoButton}
            </NotificationAction>
          ) : undefined,
      });
    } catch (err) {
      console.error('Failed to bulk merge duplicate listings:', err);
      toast({
        title: t.duplicateSuggestions.bulkMergeErrorTitle,
        description: t.duplicateSuggestions.bulkMergeErrorDescription,
        variant: 'destructive',
      });
    } finally {
      setBulkMergingDuplicates(false);
    }
  };

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <>
      <SEOHead
        title={`${t.pageTitle} - FlipIt`}
        description={t.pageDescription}
      />
      <div className="min-h-screen bg-background text-foreground">

        <div className="relative container mx-auto px-4 py-7 md:py-12">
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            className="mb-8"
          >
            <div className="flex flex-col gap-3 mb-3 sm:flex-row sm:items-center sm:justify-between">
              <h1 className="text-3xl font-bold leading-tight text-foreground md:text-4xl">
                {t.pageTitle}
              </h1>
              {items.length > 0 && (
                <Button asChild>
                  <Link to={getLocalizedPathForCurrentLanguage('/add-item')}>{t.empty.addButton}</Link>
                </Button>
              )}
            </div>
            <p className="text-sm text-muted-foreground md:text-base">
              {t.pageDescription}
            </p>
          </motion.div>

        {/* Statistics Cards */}
        {statsLoading ? (
          <div className="mb-5 grid grid-cols-2 gap-2 sm:mb-8 sm:gap-4 md:grid-cols-4 max-sm:mb-4 max-sm:gap-1.5">
            {[...Array(4)].map((_, i) => (
              <StatCardSkeleton key={i} />
            ))}
          </div>
        ) : stats ? (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            custom={1}
            className="mb-5 grid grid-cols-2 gap-2 sm:mb-8 sm:gap-4 md:grid-cols-4 max-sm:mb-4 max-sm:gap-1.5"
          >
            <StatCard
              label={t.stats.totalItems}
              value={stats.total_items}

            />
            <StatCard
              label={t.stats.published}
              value={stats.published_items}

            />
            <StatCard
              label={t.stats.drafts}
              value={stats.draft_items}

            />
            <StatCard
              label={t.stats.successRate}
              value={(stats.publish_success_rate > 0 || stats.total_errors > 0) ? `${(stats.publish_success_rate ?? 0).toFixed(1)}%` : "—"}

            />
          </motion.div>
        ) : null}

        {/* Filters */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          custom={3}
          className="mb-6 grid grid-cols-2 gap-3 rounded-lg border border-border bg-card p-4 sm:flex sm:flex-wrap sm:items-center"
        >
          <div className="col-span-2 flex items-center gap-2">
            <Filter className="h-4 w-4 text-clay" />
            <span className="text-sm font-medium text-foreground">{t.filters.label}</span>
          </div>
          <form
            role="search"
            className="ph-no-capture ph-mask col-span-2 flex min-w-0 gap-1 sm:w-56"
            onSubmit={event => {
              event.preventDefault();
              applySkuFilter(skuInput);
            }}
          >
            <Input type="search" autoComplete="off" maxLength={128} className="min-w-0"
              aria-label={t.filters.sku} placeholder={t.filters.sku} value={skuInput}
              onChange={event => {
                setSkuInput(event.target.value);
                if (!event.target.value && skuFilter) applySkuFilter('');
              }}
            />
            <Button type="submit" variant="outline" aria-label={t.filters.sku} className="min-w-11 px-2">
              <Search aria-hidden="true" />
            </Button>
          </form>
          <Select
            value={statusFilter}
            onValueChange={(value) => handleFilterChange('status', value)}
          >
            <SelectTrigger className="w-full border-control bg-input text-foreground sm:w-[150px]">
              <SelectValue placeholder={t.filters.allStatuses} />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover text-foreground">
              <SelectItem value="all">{t.filters.allStatuses}</SelectItem>
              <SelectItem value="draft">{t.filters.draft}</SelectItem>
              <SelectItem value="active">{t.filters.active}</SelectItem>
              <SelectItem value="inactive">{t.filters.inactive}</SelectItem>
              <SelectItem value="sold">{t.filters.sold}</SelectItem>
              <SelectItem value="expired">{t.filters.expired}</SelectItem>
              <SelectItem value="removed">{t.filters.removed}</SelectItem>
              <SelectItem value="blocked">{t.filters.blocked}</SelectItem>
            </SelectContent>
          </Select>
          <Select
            value={platformFilter}
            onValueChange={(value) => handleFilterChange('platform', value)}
          >
            <SelectTrigger className="w-full border-control bg-input text-foreground sm:w-[150px]">
              <SelectValue placeholder={t.filters.allPlatforms} />
            </SelectTrigger>
            <SelectContent className="border-border bg-popover text-foreground">
              <SelectItem value="all">{t.filters.allPlatforms}</SelectItem>
              <SelectItem value="facebook">{t.filters.facebook}</SelectItem>
              <SelectItem value="olx">{t.filters.olx}</SelectItem>
              <SelectItem value="vinted">{t.filters.vinted}</SelectItem>
              <SelectItem value="ebay">{t.filters.ebay}</SelectItem>
              <SelectItem value="allegro">{t.filters.allegro}</SelectItem>
              <SelectItem value="etsy">{t.filters.etsy}</SelectItem>
            </SelectContent>
          </Select>
              <div className="col-span-2 flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleRefreshStatuses}
                  disabled={loading || refreshingStatuses || items.length === 0}
                  className="min-h-11 border-control bg-input text-foreground hover:bg-muted"
                >
                  {refreshingStatuses ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="mr-2 h-4 w-4" />
                  )}
                  {refreshingStatuses ? t.actions.refreshingStatuses : t.actions.refreshStatuses}
                </Button>
                <SyncListingsButton onSyncComplete={handleSyncComplete} />
              </div>
        </motion.div>

        {!loadingDuplicateSuggestions && duplicateSuggestions.length > 0 && (
          <DuplicateSuggestionsPanel
            suggestions={duplicateSuggestions}
            mergingKey={mergingDuplicateKey}
            dismissingKey={dismissingDuplicateKey}
            bulkMerging={bulkMergingDuplicates}
            copy={t.duplicateSuggestions}
            onMerge={handleMergeDuplicate}
            onDismiss={handleDismissDuplicate}
            onBulkMerge={handleBulkMergeDuplicates}
          />
        )}

        {/* Items List */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-clay" />
          </div>
        ) : error ? (
          <Card className="p-12 border-border bg-card">
            <div className="text-center">
              <p className="text-destructive mb-4">{error}</p>
              <AddItemButton 
                onClick={() => window.location.reload()}
              >
                {t.retry}
              </AddItemButton>
            </div>
          </Card>
        ) : items.length === 0 ? (
          <motion.div
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            custom={3}
          >
            <Card className="p-12 border-border bg-card">
              <div className="text-center">
                <Package className="h-16 w-16 mx-auto mb-4 text-neutral-500" />
                <h3 className="text-xl font-semibold mb-2 text-foreground">{t.empty.title}</h3>
                <p className="text-muted-foreground mb-4">
                  {hasActiveFilters
                    ? t.empty.description.filtered
                    : t.empty.description.noItems}
                </p>
                <AddItemButton 
                  onClick={hasActiveFilters ? clearFilters : goToAddItemPage}
                >
                  {hasActiveFilters ? t.empty.clearFilters : t.empty.addFirst}
                </AddItemButton>
              </div>
            </Card>
          </motion.div>
        ) : (
          <>
            <motion.div
              initial="hidden"
              animate="visible"
              variants={fadeUp}
              custom={3}
              className="mb-6 divide-y divide-border rounded-lg border border-border bg-card"
            >
              {items.map((item) => {
                const primaryImage = resolveItemImageUrl(item.images?.[0]);
                const title = item.title || t.item.untitled;
                const itemUrl = getLocalizedPathForCurrentLanguage(`/user/items/${item.uuid}`);
                const openListingLabel = t.item.openListing.replace('{title}', title);

                return (
                  <article key={item.uuid} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 p-4 sm:grid-cols-[auto_minmax(0,1fr)_minmax(8rem,auto)_auto] sm:items-center">
                    <Link to={itemUrl} aria-label={openListingLabel} className="row-span-2 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring sm:row-span-1">
                      <ItemThumbnail imageUrl={primaryImage} title={title} imageUnavailable={t.item.imageUnavailable} noImage={t.item.noImage} />
                    </Link>
                    <div className="min-w-0">
                      <h2 className="text-base font-semibold leading-snug">
                        <Link to={itemUrl} className="break-words rounded-sm hover:text-clay hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring">
                          {title}
                        </Link>
                      </h2>
                      {(item.intake_sku || (item.status === 'draft' && !!item.analysis?.draft_intake)) && (
                        <div className="ph-no-capture ph-mask mt-1 break-words text-sm text-muted-foreground">
                          {item.intake_sku && <p>{t.item.privateSku} <span className="font-medium text-foreground">{item.intake_sku}</span></p>}
                          {item.status === 'draft' && (
                            <p className="line-clamp-2">{item.description || item.condition}</p>
                          )}
                        </div>
                      )}
                      <p className="mt-1 text-sm font-medium tabular-nums">
                        {item.price == null || item.price === '' ? t.item.noPrice : formatMoney(item.price, item.currency)}
                      </p>
                      {item.status === 'draft' && item.analysis?.draft_intake?.price_review && (
                        <p className="text-sm text-attention">{supplierPriceWarning(item.analysis.draft_intake.price_review, getCurrentLanguage())}</p>
                      )}
                    </div>
                    <div className="col-start-2 flex min-w-0 flex-wrap items-center gap-2 sm:col-start-auto">
                      <PlatformLifecycleChips item={item} copy={t.lifecycle} />
                    </div>
                    <div className="col-start-2 flex flex-wrap items-center gap-3 sm:col-start-auto">
                      <Badge className={getListingStatusClasses(item.status)}>{t.item.statuses[item.status]}</Badge>
                      {item.status === 'draft' && (
                        <Button asChild size="sm" variant="outline" className="min-h-11">
                          <Link to={getLocalizedPathForCurrentLanguage(buildListingEditorUrl({ mode: 'edit', itemId: item.uuid }))}>{t.item.finishDraft}</Link>
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </motion.div>

            {/* Pagination */}
            {totalPages > 1 && (
              <motion.div
                initial="hidden"
                animate="visible"
                variants={fadeUp}
                custom={4}
                className="flex justify-center items-center gap-2"
              >
                <PaginationButton
                  onClick={() => handlePageChange(page - 1)}
                  disabled={page <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                  {t.pagination.previous}
                </PaginationButton>
                <span className="text-sm text-muted-foreground">
                  {t.pagination.pageInfo
                    .replace('{page}', page.toString())
                    .replace('{totalPages}', totalPages.toString())
                    .replace('{total}', total.toString())}
                </span>
                <PaginationButton
                  onClick={() => handlePageChange(page + 1)}
                  disabled={page >= totalPages}
                >
                  {t.pagination.next}
                  <ChevronRight className="h-4 w-4" />
                </PaginationButton>
              </motion.div>
            )}
          </>
        )}
        </div>
      </div>
    </>
  );
};

export default UserItemsPage;
