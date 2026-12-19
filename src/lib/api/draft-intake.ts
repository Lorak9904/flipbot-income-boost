import type { SupplierPriceReview } from '@/types/item';

export interface DraftIntakeInput {
  id: string;
  sku?: string;
  price_review?: SupplierPriceReview;
  images: string[];
  title: string;
  description: string;
  price: string | null;
  currency: string;
}

export interface DraftIntakeResult {
  id: string;
  status: 'created' | 'existing' | 'invalid' | 'conflict' | 'error';
  draft_id?: string;
  errors?: Record<string, unknown>;
}

export async function saveDraftIntake(items: DraftIntakeInput[]): Promise<DraftIntakeResult[]> {
  const token = localStorage.getItem('flipit_token');
  if (!token) throw new Error('authentication_required');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch('/api/items/intake/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ items }),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`intake_failed_${response.status}`);
    const data = await response.json() as { results?: DraftIntakeResult[] };
    // Treat malformed or incomplete responses as uncertain, never as success.
    if (!Array.isArray(data.results) || data.results.length !== items.length
      || items.some(item => data.results.filter(result => result.id === item.id).length !== 1)) {
      throw new Error('invalid_intake_response');
    }
    return data.results;
  } finally {
    clearTimeout(timeout);
  }
}
