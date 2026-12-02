import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, House, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { reviewItemFormTranslations } from '@/utils/translations/review-item-form-translations';
import {
  getEtsyCategoryTree,
  searchEtsyCategories,
  type EtsyCategoryNode,
} from '@/lib/api/etsy';

interface EtsyCategoryPickerModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedCategoryId: string | null;
  selectedCategoryPath?: string | null;
  language?: string;
  onSelectCategory: (node: EtsyCategoryNode) => void;
}

type ParentKey = number | null;

function normalizeCategoryId(raw: string | number | null | undefined): string | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const normalized = String(raw).trim();
  return normalized.length ? normalized : null;
}

function hasChildrenForNode(node: EtsyCategoryNode): boolean {
  if (node.has_children !== undefined) {
    return Boolean(node.has_children);
  }
  return !node.is_leaf;
}

function getPathText(nodes: EtsyCategoryNode[]): string {
  return nodes
    .map((node) => node.name)
    .filter(Boolean)
    .join(' > ');
}

function withPath(node: EtsyCategoryNode, parentNodes: EtsyCategoryNode[]): EtsyCategoryNode {
  const existingPath = node.path?.trim();
  return {
    ...node,
    path: existingPath || getPathText([...parentNodes, node]),
  };
}

export default function EtsyCategoryPickerModal({
  open,
  onOpenChange,
  selectedCategoryId,
  selectedCategoryPath,
  language = 'en',
  onSelectCategory,
}: EtsyCategoryPickerModalProps) {
  const copy = reviewItemFormTranslations[language === 'pl' ? 'pl' : 'en'].categoryPicker;
  const [pathNodes, setPathNodes] = useState<EtsyCategoryNode[]>([]);
  const [pendingLeaf, setPendingLeaf] = useState<EtsyCategoryNode | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [treeByParent, setTreeByParent] = useState<Map<ParentKey, EtsyCategoryNode[]>>(
    () => new Map()
  );
  const [loadingParent, setLoadingParent] = useState<ParentKey>(null);
  const [error, setError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<EtsyCategoryNode[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  const latestRequestId = useRef(0);
  const latestSearchRequestId = useRef(0);

  const currentParentId = pathNodes.length ? pathNodes[pathNodes.length - 1]?.category_id : null;
  const currentNodes = treeByParent.get(currentParentId) || [];
  const trimmedSearchQuery = searchQuery.trim();
  const isSearching = trimmedSearchQuery.length >= 2;
  const hasShortSearchQuery = trimmedSearchQuery.length > 0 && trimmedSearchQuery.length < 2;
  const showLoadingState =
    open && !isSearching && currentNodes.length === 0 && loadingParent === currentParentId;

  const pendingPathText = useMemo(() => pendingLeaf?.path || '', [pendingLeaf]);

  useEffect(() => {
    if (!open) {
      return;
    }

    setSearchQuery('');
    setError(null);
    setSearchResults([]);
    setSearchLoading(false);
    setSearchError(null);
    setTreeByParent(new Map());

    const normalizedSelected = normalizeCategoryId(selectedCategoryId);
    const existingPath = selectedCategoryPath?.trim() || '';
    setPathNodes([]);
    setPendingLeaf(
      normalizedSelected
        ? {
            category_id: Number(normalizedSelected),
            name: existingPath,
            path: existingPath,
            parent_id: null,
            depth: 0,
            is_leaf: true,
          }
        : null
    );
  }, [open, selectedCategoryId, selectedCategoryPath]);

  useEffect(() => {
    if (!open) {
      return;
    }

    if (!isSearching) {
      setSearchResults([]);
      setSearchLoading(false);
      setSearchError(null);
      return;
    }

    const requestId = ++latestSearchRequestId.current;
    const controller = new AbortController();
    setSearchLoading(true);
    setSearchError(null);

    (async () => {
      try {
        const payload = await searchEtsyCategories({
          query: trimmedSearchQuery,
          leafOnly: false,
          limit: 50,
          signal: controller.signal,
        });

        if (latestSearchRequestId.current !== requestId || controller.signal.aborted) {
          return;
        }

        const sorted = [...(payload.results || [])].sort((a, b) => {
          if (a.is_leaf !== b.is_leaf) {
            return a.is_leaf ? -1 : 1;
          }
          return (b.score || 0) - (a.score || 0);
        });
        setSearchResults(sorted);
      } catch {
        if (controller.signal.aborted || latestSearchRequestId.current !== requestId) {
          return;
        }
      setSearchError(copy.searchFailed('Etsy'));
      } finally {
        if (latestSearchRequestId.current === requestId) {
          setSearchLoading(false);
        }
      }
    })();

    return () => controller.abort();
  }, [open, isSearching, trimmedSearchQuery, copy]);

  useEffect(() => {
    if (!open || isSearching) {
      return;
    }

    const parentId = currentParentId;
    if (treeByParent.has(parentId)) {
      return;
    }

    const requestId = ++latestRequestId.current;
    setLoadingParent(parentId);
    setError(null);

    (async () => {
      try {
        const payload = await getEtsyCategoryTree({ parentId });
        if (latestRequestId.current !== requestId) {
          return;
        }

        setTreeByParent((prev) => {
          const next = new Map(prev);
          next.set(parentId, payload.results || []);
          return next;
        });
      } catch {
        if (latestRequestId.current !== requestId) {
          return;
        }
      setError(copy.loadFailed('Etsy'));
      } finally {
        if (latestRequestId.current === requestId) {
          setLoadingParent(null);
        }
      }
    })();
  }, [open, isSearching, currentParentId, treeByParent, copy]);

  const handleSelectNode = (node: EtsyCategoryNode) => {
    const nodeWithPath = withPath(node, pathNodes);
    if (hasChildrenForNode(node)) {
      setPathNodes([...pathNodes, nodeWithPath]);
      setPendingLeaf(null);
      return;
    }
    setPendingLeaf(nodeWithPath);
    onSelectCategory(nodeWithPath);
    onOpenChange(false);
  };

  const clearToRoot = () => {
    setPathNodes([]);
    setPendingLeaf(null);
    setSearchQuery('');
  };

  const handleSelectSearchResult = (match: EtsyCategoryNode) => {
    if (match.is_leaf) {
      setPathNodes([]);
      setPendingLeaf(match);
      setSearchQuery('');
      onSelectCategory(match);
      onOpenChange(false);
      return;
    }

    setPathNodes([match]);
    setPendingLeaf(null);
    setSearchQuery('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100vw-1rem)] h-[calc(100dvh-1rem)] max-w-none border-border bg-card p-0 text-foreground overflow-hidden sm:rounded-xl sm:w-[clamp(560px,50vw,840px)] sm:max-w-[clamp(560px,50vw,840px)] sm:h-[clamp(520px,72dvh,820px)] grid grid-rows-[auto_1fr_auto] gap-0 max-sm:bottom-0 max-sm:top-auto max-sm:w-full max-sm:translate-y-0 max-sm:rounded-t-xl">
        <DialogHeader className="border-b border-border px-5 py-3">
          <DialogTitle className="text-lg sm:text-xl font-semibold tracking-tight text-foreground">
            {copy.choose('Etsy')}
          </DialogTitle>
        </DialogHeader>

        <div className="min-h-0 px-5 py-4 flex flex-col gap-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder={copy.search}
              className="border-control bg-popover pl-12 text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={clearToRoot}
              title={copy.allCategories}
              aria-label={copy.allCategories}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-control bg-input text-foreground hover:bg-muted hover:text-foreground"
            >
              <House className="h-3.5 w-3.5" />
            </button>
            {pathNodes.map((node, index) => (
              <button
                key={`${node.category_id}-${index}`}
                type="button"
                onClick={() => setPathNodes(pathNodes.slice(0, index + 1))}
                title={node.name || copy.category}
                className="inline-flex max-w-full min-w-0 items-center rounded-full border border-clay/30 bg-clay/10 px-3 py-1 text-xs text-clay hover:bg-clay/10"
              >
                <span className="truncate">{node.name || copy.category}</span>
              </button>
            ))}
          </div>

          <div className="flex-1 min-h-0">
            {showLoadingState && (
              <div className="rounded-md border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
                {copy.loading}
              </div>
            )}

            {error && !isSearching && (
              <div className="rounded-md border border-destructive/25 bg-error-surface px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            )}

            {searchError && isSearching && (
              <div className="rounded-md border border-destructive/25 bg-error-surface px-4 py-3 text-sm text-destructive">
                {searchError}
              </div>
            )}

            {(!error || isSearching) && (
              <div className="h-full rounded-lg border border-border bg-card">
                <div className="h-full overflow-y-auto p-3">
                  {!isSearching && !hasShortSearchQuery && (
                    <div className="space-y-2">
                      {currentNodes.map((node) => {
                        const hasChildren = hasChildrenForNode(node);
                        const isSelectedLeaf = pendingLeaf?.category_id === node.category_id && !hasChildren;
                        const activeClass = isSelectedLeaf
                          ? 'border-clay/30 bg-clay/10 text-clay'
                          : 'border-control bg-input text-foreground hover:border-clay/30 hover:bg-muted hover:text-foreground';

                        return (
                          <button
                            key={node.category_id}
                            type="button"
                            onClick={() => handleSelectNode(node)}
                            className={`flex w-full items-center justify-between gap-3 min-h-11 rounded-lg border px-3 py-2 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeClass}`}
                          >
                            <span className="truncate text-left">{node.name}</span>
                            {hasChildren && (
                              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                            )}
                            {!hasChildren && isSelectedLeaf && (
                              <span className="shrink-0 text-xs font-medium text-clay">
                                {copy.selected}
                              </span>
                            )}
                          </button>
                        );
                      })}

                      {!showLoadingState && currentNodes.length === 0 && (
                        <div className="rounded-md border border-border bg-background px-4 py-3 text-sm text-muted-foreground">
                          {copy.noCategories}
                        </div>
                      )}
                    </div>
                  )}

                  {hasShortSearchQuery && (
                    <div className="rounded-md border border-border bg-background px-3 py-2 text-sm text-muted-foreground">
                      {copy.typeAtLeastTwo}
                    </div>
                  )}

                  {isSearching && (
                    <div className="space-y-2">
                      {searchLoading && (
                        <div className="rounded-md border border-border bg-background px-3 py-2 text-sm text-muted-foreground">
                          {copy.searching}
                        </div>
                      )}

                      {!searchLoading && searchResults.length === 0 && (
                        <div className="rounded-md border border-border bg-background px-3 py-2 text-sm text-muted-foreground">
                          {copy.noSearchResults}
                        </div>
                      )}

                      {searchResults.map((match) => (
                        <button
                          key={match.category_id}
                          type="button"
                          onClick={() => handleSelectSearchResult(match)}
                          className="flex w-full items-start justify-between gap-3 rounded-lg border border-control bg-input px-3 py-2 text-left text-sm text-foreground transition-colors hover:border-clay/30 hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate">{match.name}</p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                              {match.path}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="sticky bottom-0 flex flex-col gap-3 border-t border-border bg-popover px-5 py-4 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            {pendingLeaf?.category_id ? (
              <div className="rounded-md border border-clay/30 bg-clay/10 px-3 py-2">
                <p className="text-sm font-medium text-clay whitespace-normal break-words">
                  {pendingPathText || pendingLeaf.name || copy.selectedCategory}
                </p>
              </div>
            ) : (
              <div className="h-6" />
            )}
          </div>
          <Button
            type="button"
            onClick={() => {
              if (!pendingLeaf?.category_id) {
                return;
              }
              onSelectCategory(pendingLeaf);
              onOpenChange(false);
            }}
            disabled={!pendingLeaf?.category_id}
            className="w-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground sm:w-auto"
          >
            {copy.useCategory}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
