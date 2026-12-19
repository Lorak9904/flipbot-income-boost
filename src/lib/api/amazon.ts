export type AmazonSearchType = 'keywords' | 'ean' | 'asin';

export type AmazonProduct = {
  asin: string;
  title: string;
  brand: string;
  url: string;
};

export type AmazonOffer = {
  asin: string;
  sku: string;
  condition: string;
  price: string;
  quantity: number;
};

export type AmazonPreview = {
  status: 'VALID' | 'INVALID';
  issues: Array<{ code: string; severity: string; message: string }>;
};

async function amazonRequest<T>(action: 'status' | 'search' | 'preview', body?: object): Promise<T> {
  const token = localStorage.getItem('flipit_token');
  if (!token) throw new Error('401');
  const response = await fetch(`/api/amazon/${action}/`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    cache: 'no-store',
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.code === 'amazon_authorization_failed' ? data.code : String(response.status));
  }
  return response.json();
}

export const getAmazonStatus = () => amazonRequest<{ available: boolean }>('status');
export const searchAmazon = (type: AmazonSearchType, query: string) =>
  amazonRequest<{ items: AmazonProduct[] }>('search', { type, query });
export const previewAmazon = (offer: AmazonOffer) => amazonRequest<AmazonPreview>('preview', offer);
