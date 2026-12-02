import type { ItemStatus } from '@/types/item';

export function getListingStatusClasses(status: ItemStatus | string) {
  switch (status) {
    case 'active':
      return 'border-transparent bg-confirmed-surface text-confirmed';
    case 'blocked':
      return 'border-transparent bg-error-surface text-destructive';
    case 'sold':
    case 'draft':
    case 'removed':
      return 'border-transparent bg-muted text-neutral-status';
    default:
      return 'border-transparent bg-attention-surface text-attention';
  }
}
