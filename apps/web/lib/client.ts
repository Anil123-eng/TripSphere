const RAW_API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || '';
// Strip leading/trailing slashes and a leading 'api' segment to prevent double /api/ prefix
const API_BASE = RAW_API_BASE
  .replace(/^\/+|\/+$/g, '')
  .replace(/^api(\/|$)/i, '');

const ENDPOINTS = {
  properties: `${API_BASE}/api/v1/properties`,
  property: (id: string) => `${API_BASE}/api/v1/properties/${id}`,
  roomTypes: (id: string) => `${API_BASE}/api/v1/properties/${id}/room-types`,
  availability: `${API_BASE}/api/v1/inventory/availability`,
  holds: `${API_BASE}/api/v1/holds`,
  reservations: `${API_BASE}/api/v1/reservations`,
  reservation: (id: string) => `${API_BASE}/api/v1/reservations/${id}`,
  payments: `${API_BASE}/api/v1/payments`,
  cancellations: `${API_BASE}/api/v1/cancellations`,
  guests: `${API_BASE}/api/v1/guests`,
  itinerary: `${API_BASE}/api/v1/itinerary`,
  login: `${API_BASE}/api/v1/public/auth/login`,
  register: `${API_BASE}/api/v1/public/auth/register`,
  refresh: `${API_BASE}/api/v1/public/auth/refresh`,
  logout: `${API_BASE}/api/v1/public/auth/logout`,
  me: `${API_BASE}/api/v1/auth/me`,
  search: `${API_BASE}/api/v1/search/properties`,
  pricing: `${API_BASE}/api/v1/pricing/calculate`,
};

export type Json = Record<string, unknown>;

async function request(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const res = await fetch(input.toString(), {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err: any = new Error(body?.error?.message || `Request failed: ${res.status}`);
    err.status = res.status;
    err.body = body;
    throw err;
  }
  return res;
}

export async function getJson(path: string, init?: RequestInit): Promise<unknown> {
  const res = await request(path, { ...init, cache: 'no-store' });
  return res.json();
}

export async function postJson(path: string, body: unknown, init?: RequestInit): Promise<unknown> {
  const res = await request(path, {
    ...init,
    method: 'POST',
    body: JSON.stringify(body),
  });
  return res.json();
}

export async function delJson(path: string, init?: RequestInit): Promise<unknown> {
  const res = await request(path, { ...init, method: 'DELETE' });
  if (res.status === 204) return {};
  return res.json();
}

export { ENDPOINTS };
