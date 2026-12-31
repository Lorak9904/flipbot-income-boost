import type { AllegroSellerSettings } from '@/lib/api/allegro';

export const policies = [
  { field: 'shipping_rates_id', path: 'delivery-settings', en: 'Shipping price list', pl: 'Cennik dostawy' },
  { field: 'return_policy_id', path: 'returns-terms', en: 'Return policy', pl: 'Warunki zwrotów' },
  { field: 'implied_warranty_id', path: 'complaints-terms', en: 'Complaint policy', pl: 'Warunki reklamacji' },
] as const;

export function missingPolicies(settings: AllegroSellerSettings) {
  return policies.filter(({ field }) => !settings[field]?.trim());
}
