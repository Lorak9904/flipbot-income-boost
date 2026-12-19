interface PriceSample {
  count: number;
  median: string;
}

export interface SalesGroup extends PriceSample {
  currency: string;
  latest_purchase?: string;
  months?: Array<PriceSample & { month: string }>;
}

export interface SalesSummary {
  orders_checked: number;
  excluded_lines: number;
  groups: SalesGroup[];
}

export type SalesFailure = 'login' | 'connect' | 'limited' | 'unavailable';

export async function fetchSalesSummary(query: string, signal: AbortSignal): Promise<SalesSummary | SalesFailure> {
  const token = localStorage.getItem('flipit_token');
  if (!token) return 'login';
  const response = await fetch('/api/price-checks/sales/', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ query }),
    signal,
    cache: 'no-store',
  });
  if (response.status === 401 || response.status === 403) return 'login';
  if (response.status === 409) return 'connect';
  if (response.status === 429) return 'limited';
  if (!response.ok) return 'unavailable';
  return response.json();
}
