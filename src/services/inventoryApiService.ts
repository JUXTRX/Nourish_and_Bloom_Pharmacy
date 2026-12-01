/**
 * MVC Service Layer — Inventory REST Client
 * Communicates with the Express + SQLite backend (`server.ts`) or a local Django/Flask server.
 */
import { auth } from './firebaseService';
import type {
  ImportedProductInput,
  InternalPricingRecord,
  NavCategory,
  Product,
} from '../models/types';

// Relative "/api/..." uses the built-in Express + SQLite backend on port 3000.
// When swapping to a local Django/Flask backend, set this to e.g. "http://127.0.0.1:8000".
const API_BASE = '';

function apiUrl(path: string): string {
  return `${API_BASE}${path}`;
}

/** Attaches the signed-in user's Firebase ID token for protected backend routes. */
async function getBearerHeaders(): Promise<Record<string, string>> {
  const token = await auth.currentUser?.getIdToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

export interface PublicInventoryResponse {
  products: Product[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminInventoryResponse {
  products: Product[];
  pricingMap: Record<string, InternalPricingRecord>;
  total: number;
  totalAll: number;
  importedCount: number;
  marginRiskCount: number;
  lowStockCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export async function fetchPublicInventoryPage(params: {
  category: NavCategory;
  q: string;
  page: number;
  pageSize: number;
  signal?: AbortSignal;
}): Promise<PublicInventoryResponse> {
  const qs = new URLSearchParams({
    category: params.category,
    q: params.q,
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  const timeoutCtrl = new AbortController();
  const timer = globalThis.setTimeout(() => timeoutCtrl.abort(), 5000);
  const onParentAbort = () => timeoutCtrl.abort();
  params.signal?.addEventListener('abort', onParentAbort, { once: true });

  try {
    const res = await fetch(apiUrl(`/api/inventory?${qs.toString()}`), {
      cache: 'no-store',
      signal: timeoutCtrl.signal,
    });
    if (!res.ok) throw new Error('Failed to load storefront inventory.');
    return (await res.json()) as PublicInventoryResponse;
  } finally {
    globalThis.clearTimeout(timer);
    params.signal?.removeEventListener('abort', onParentAbort);
  }
}

export async function fetchAutocompleteSuggestions(
  q: string,
): Promise<Product[]> {
  if (!q.trim()) return [];
  const qs = new URLSearchParams({ q });
  const res = await fetch(apiUrl(`/api/inventory/autocomplete?${qs.toString()}`));
  if (!res.ok) return [];
  const data = (await res.json()) as { items?: Product[] };
  return data.items || [];
}

export async function fetchRxInventory(q = ''): Promise<Product[]> {
  const qs = new URLSearchParams({ q });
  const res = await fetch(apiUrl(`/api/inventory/rx?${qs.toString()}`));
  if (!res.ok) return [];
  const data = (await res.json()) as { items?: Product[] };
  return data.items || [];
}

export async function decrementBackendStock(
  items: Array<{ productId: string; quantity: number }>,
): Promise<void> {
  if (items.length === 0) return;
  const headers = await getBearerHeaders();
  if (!headers.Authorization) return;
  await fetch(apiUrl('/api/inventory/decrement'), {
    method: 'POST',
    headers,
    body: JSON.stringify({ items }),
  });
}

export async function fetchAdminInventoryPage(params: {
  q: string;
  onlyMarginRisk: boolean;
  page: number;
  pageSize: number;
}): Promise<AdminInventoryResponse> {
  const headers = await getBearerHeaders();
  const qs = new URLSearchParams({
    q: params.q,
    onlyMarginRisk: String(params.onlyMarginRisk),
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  const res = await fetch(apiUrl(`/api/admin/inventory?${qs.toString()}`), {
    headers,
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to load admin inventory.');
  }
  return (await res.json()) as AdminInventoryResponse;
}

export async function createAdminProductOnBackend(
  payload: ImportedProductInput,
): Promise<Product> {
  const headers = await getBearerHeaders();
  const res = await fetch(apiUrl('/api/admin/inventory/item'), {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to add product.');
  }
  const data = (await res.json()) as { product: Product };
  return data.product;
}

export async function bulkImportSpreadsheetToBackend(
  items: ImportedProductInput[],
  onProgress?: (uploaded: number, total: number) => void,
): Promise<{ totalInserted: number; totalMarginRisk: number }> {
  const headers = await getBearerHeaders();
  const chunkSize = 5000;
  let totalInserted = 0;
  let totalMarginRisk = 0;

  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    const res = await fetch(apiUrl('/api/admin/inventory/import'), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        items: chunk,
        replaceExisting: i === 0,
      }),
    });
    if (!res.ok) {
      const err = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(err.error || 'Failed to upload inventory chunk.');
    }
    const data = (await res.json()) as {
      inserted: number;
      marginRiskCount: number;
    };
    totalInserted += data.inserted;
    totalMarginRisk += data.marginRiskCount;
    onProgress?.(Math.min(i + chunk.length, items.length), items.length);
  }

  return { totalInserted, totalMarginRisk };
}

export async function adjustBackendStock(
  productId: string,
  delta: number,
): Promise<Product> {
  const headers = await getBearerHeaders();
  const res = await fetch(
    apiUrl(`/api/admin/inventory/${encodeURIComponent(productId)}/stock`),
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ delta }),
    },
  );
  if (!res.ok) throw new Error('Failed to adjust stock.');
  const data = (await res.json()) as { product: Product };
  return data.product;
}

export async function toggleBackendVisibility(
  productId: string,
  active: boolean,
): Promise<Product> {
  const headers = await getBearerHeaders();
  const res = await fetch(
    apiUrl(`/api/admin/inventory/${encodeURIComponent(productId)}/visibility`),
    {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ active }),
    },
  );
  if (!res.ok) throw new Error('Failed to toggle visibility.');
  const data = (await res.json()) as { product: Product };
  return data.product;
}

export async function clearBackendBulkImport(): Promise<number> {
  const headers = await getBearerHeaders();
  const res = await fetch(apiUrl('/api/admin/inventory/bulk'), {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) throw new Error('Failed to clear bulk import.');
  const data = (await res.json()) as { deleted: number };
  return data.deleted;
}

export async function fetchBackendExportCatalog(): Promise<Product[]> {
  const headers = await getBearerHeaders();
  const res = await fetch(apiUrl('/api/admin/inventory/export'), { headers });
  if (!res.ok) throw new Error('Failed to export catalog.');
  const data = (await res.json()) as { items: Product[] };
  return data.items || [];
}
