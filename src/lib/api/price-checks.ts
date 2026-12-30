export type PriceCheckSearchMode = 'keyword' | 'gtin' | 'image';

export interface PriceCheckImage {
  key: string;
  url: string;
  filename: string;
  content_type: string;
  size: number;
}

export interface PriceCheckComparable {
  provider_item_id: string;
  exclusion_reason: '' | 'duplicate' | 'condition' | 'variant' | 'accessory' | 'damage' | 'bundle' | 'model' | 'uncertain' | 'location' | 'import_price';
  item_location_country: string;
  title: string;
  condition: string;
  price: string;
  currency: string;
  shipping_price: string;
  shipping_currency: string;
  delivered_price: string;
  item_url: string;
  image_url: string;
  marketplace_id: string;
  seller_username: string;
  buying_options: string[];
  item_end_date: string;
}

export interface PriceCheckResult {
  sandbox?: boolean;
  listing_sources?: string[];
  id: string;
  provider: 'ebay';
  marketplace_id: string;
  search_mode: PriceCheckSearchMode;
  query: string;
  gtin: string;
  condition: string;
  images: PriceCheckImage[];
  sampled_items: PriceCheckComparable[];
  stats: { excluded_counts?: Record<string, number> };
  currency: string;
  sample_count: number;
  lowest_price: string | null;
  highest_price: string | null;
  median_price: string | null;
  typical_low_price?: string | null;
  typical_high_price?: string | null;
  status: 'pending' | 'completed' | 'no_results' | 'failed';
  error_message: string;
}

export type PriceCheckFailureType =
  | 'invalid_request'
  | 'image_unrecognized'
  | 'identification_unavailable'
  | 'rate_limited'
  | 'upload_failed'
  | 'provider_unavailable'
  | 'timeout'
  | 'network';

export class PriceCheckRequestError extends Error {
  constructor(
    public readonly failureType: PriceCheckFailureType,
    public readonly identifiedQuery?: string,
    public readonly listingSources?: string[],
  ) {
    super(failureType);
    this.name = 'PriceCheckRequestError';
  }
}

interface PriceCheckCreatePayload {
  provider: 'ebay';
  marketplace_id: string;
  search_mode: PriceCheckSearchMode;
  query?: string;
  gtin?: string;
  condition?: string;
  limit?: number;
  images?: Array<{
    key: string;
    filename: string;
    content_type: string;
    size: number;
  }>;
}

type CompletedPriceCheckResult = PriceCheckResult & { status: 'completed' | 'no_results' };

interface PresignedPriceCheckImage {
  uploaded?: boolean;
  url: string;
  key: string;
  public_url: string;
  content_type: string;
  size: number;
}

const requestHeaders = (contentType = 'application/json'): HeadersInit => {
  const headers: Record<string, string> = { 'Content-Type': contentType };
  const token = window.localStorage.getItem('flipit_token');
  if (token) headers.Authorization = `Bearer ${token}`;
  return headers;
};

const failureTypeForStatus = (status: number): PriceCheckFailureType => {
  if (status === 429) return 'rate_limited';
  if (status >= 400 && status < 500) return 'invalid_request';
  return 'provider_unavailable';
};

const request = async (input: RequestInfo | URL, init: RequestInit, timeoutMs = 10_000): Promise<Response> => {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new PriceCheckRequestError('timeout');
    }
    throw new PriceCheckRequestError('network');
  } finally {
    window.clearTimeout(timeout);
  }
};

export async function uploadPriceCheckImage(file: File): Promise<PriceCheckImage> {
  // The local bucket only allows browser uploads from localhost:5173.
  const localPreview = import.meta.env.DEV && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
    && location.origin !== 'http://localhost:5173';
  const headers = new Headers(requestHeaders());
  const form = new FormData();
  if (localPreview) {
    headers.delete('Content-Type');
    form.append('photo', file);
  }
  const presignResponse = await request('/api/price-checks/images/presign/', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: localPreview ? form : JSON.stringify({
      filename: file.name,
      content_type: file.type,
      size: file.size,
    }),
  });
  if (!presignResponse.ok) throw new PriceCheckRequestError(failureTypeForStatus(presignResponse.status));
  const presigned = (await presignResponse.json()) as PresignedPriceCheckImage;

  if (!presigned.uploaded) {
    const upload = await request(presigned.url, {
      method: 'PUT', headers: { 'Content-Type': file.type }, body: file,
    }).catch(() => null);
    if (!upload?.ok) throw new PriceCheckRequestError('upload_failed');
  }

  return {
    key: presigned.key,
    url: presigned.public_url,
    filename: file.name,
    content_type: file.type,
    size: file.size,
  };
}

export async function createPriceCheck(payload: PriceCheckCreatePayload): Promise<CompletedPriceCheckResult> {
  const response = await request('/api/price-checks/', {
    method: 'POST',
    credentials: 'include',
    headers: requestHeaders(),
    body: JSON.stringify(payload),
  }, payload.search_mode === 'image' ? 25_000 : undefined);
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    if (error?.error_code === 'image_unrecognized' || error?.error_code === 'identification_unavailable') {
      throw new PriceCheckRequestError(error.error_code);
    }
    // A provider can fail after identification. Other marketplaces can still search.
    const identified = payload.search_mode === 'image' && error?.search_mode === 'image'
      && error.marketplace_id === payload.marketplace_id && typeof error.query === 'string'
      ? error.query.trim().slice(0, 100) : undefined;
    throw new PriceCheckRequestError(failureTypeForStatus(response.status), identified, error?.listing_sources);
  }
  const data = (await response.json()) as PriceCheckResult;
  if (data.status !== 'completed' && data.status !== 'no_results') {
    throw new PriceCheckRequestError('provider_unavailable');
  }
  return data as CompletedPriceCheckResult;
}
