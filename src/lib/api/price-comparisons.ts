import type { Comparison } from '@/lib/price-comparisons';

export type SavedComparison = Comparison & { id: string; created_at: string };
export type ComparisonPage = { results: SavedComparison[]; next: string | null };

const endpoint = '/api/price-checks/comparisons/';

async function request(path: string, method: 'GET' | 'POST' | 'DELETE', body?: Comparison) {
  const token = localStorage.getItem('flipit_token');
  if (!token) throw new Error('login');
  const response = await fetch(endpoint + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error([401, 403].includes(response.status) ? 'login' : 'failed');
  return response;
}

export async function saveComparison(data: Comparison): Promise<SavedComparison> {
  return (await request('', 'POST', data)).json();
}

export async function listComparisons(next?: string): Promise<ComparisonPage> {
  // Never send the bearer token to a server-provided URL.
  const cursor = next && new URL(next, window.location.origin).searchParams.get('cursor');
  return (await request(cursor ? '?cursor=' + encodeURIComponent(cursor) : '', 'GET')).json();
}

export async function deleteComparison(id: string) {
  await request(encodeURIComponent(id) + '/', 'DELETE');
}
