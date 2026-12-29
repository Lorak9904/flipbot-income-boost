import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import type { MarketplaceListing } from '@/lib/api/marketplace-listings';
import { offerKey } from '@/lib/selected-offers';
import { listComparisons, type SavedComparison } from '@/lib/api/price-comparisons';
import type { Comparison, Observation } from '@/lib/price-comparisons';
import type { PriceSearch } from './PriceCheckForm';

export type AddedOffer = Observation & { title: string; savedAt?: string };
type OfferComparison = Comparison | SavedComparison;

function recordId(row: OfferComparison) {
  return 'id' in row ? row.id : null;
}

export function useOfferComparison(search: PriceSearch | null) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const owner = !isLoading && isAuthenticated ? user?.id : null;
  const [selection, setSelection] = useState<{
    search: PriceSearch;
    owner: typeof owner;
    groups: OfferComparison[];
    imported?: MarketplaceListing[];
  } | null>(null);
  const editor = useRef<HTMLDetailsElement>(null);
  const list = useRef<HTMLElement>(null);
  const selected = selection?.search === search && selection.owner === owner ? selection : null;
  const groups = selected?.groups ?? [];
  const imported = selected?.imported ?? (selection?.search === search && selection.owner !== owner
    ? [] : search?.initialOffers ?? []);
  const prices: AddedOffer[] = groups.flatMap(group => group.observations.map(row => ({
    ...row, title: group.label, savedAt: 'created_at' in group ? group.created_at : undefined,
  })));

  useEffect(() => {
    if (!search?.term || !owner || selected) return;
    // Only reuse a recent private comparison for the exact item and condition.
    let active = true;
    const label = search.term.trim().toLowerCase();
    const condition = search.condition;
    listComparisons().then(page => {
      const matches = page.results.filter(row =>
        row.label.trim().toLowerCase() === label && (condition === 'ANY' || row.condition === condition));
      if (active && matches.length) setSelection({ search, owner, groups: matches });
    }).catch(() => {
      // Private history is optional. Its own panel handles errors and retries.
    });
    return () => { active = false; };
  }, [search, owner, selected]);

  function remove(id?: string) {
    setSelection({ search, owner, groups: id ? groups.filter(group => recordId(group) !== id) : [],
      imported: id ? imported : [] });
  }

  function show(group: OfferComparison) {
    if (!search) return;
    // Editing the current notes or reopening the same saved set must not duplicate it.
    const others = groups.filter(row => recordId(row) !== recordId(group));
    setSelection({ search, owner, groups: [group, ...others], imported });
    revealOffers();
  }

  function addOffers(offers: MarketplaceListing[]) {
    if (!search || !offers.length) return;
    const rows = new Map([...imported, ...offers].map(row => [offerKey(row.url), row]));
    setSelection({ search, owner, groups, imported: [...rows.values()].slice(-60) });
    revealOffers();
  }

  function revealOffers() {
    if (editor.current) {
      editor.current.open = false;
      const guide = editor.current.parentElement?.closest('details');
      if (guide) guide.open = false;
    }
    requestAnimationFrame(() => {
      list.current?.focus({ preventScroll: true });
      list.current?.scrollIntoView({ block: 'start' });
    });
  }

  function edit() {
    const panel = editor.current;
    if (!panel) return;
    const guide = panel.parentElement?.closest('details');
    if (guide) guide.open = true;
    panel.open = true;
    panel.scrollIntoView({ block: 'start' });
    panel.querySelector('select')?.focus({ preventScroll: true });
  }

  return { prices, imported, addOffers, remove, show, edit, editor, list, search };
}

export type OfferComparisonControls = ReturnType<typeof useOfferComparison>;
