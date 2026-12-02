import type { InfraResult } from '@ankhorage/contracts/infra';

import type { WorkersControlPlaneRequest } from '../../../../types/workers.js';

export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
export type Json = Readonly<Record<string, unknown>>;

const API = 'https://api.cloudflare.com/client/v4';

/** Build the account-scoped script path. */
export function scriptPath(request: WorkersControlPlaneRequest, name: string): string {
  return `/accounts/${encodeURIComponent(request.accountId)}/workers/scripts/${encodeURIComponent(name)}`;
}

/** Execute an endpoint whose result body is not needed. */
export async function emptyAsync(
  fetcher: FetchLike,
  request: WorkersControlPlaneRequest,
  path: string,
  method: 'PUT' | 'DELETE',
  body?: unknown,
): Promise<InfraResult<null>> {
  const response = await sendAsync(fetcher, request, path, method, body);
  return response.ok ? { ok: true, value: null, diagnostics: [] } : response;
}

/** Execute a request and return the unwrapped `result` of the Cloudflare envelope. */
export async function resultAsync(
  fetcher: FetchLike,
  request: WorkersControlPlaneRequest,
  path: string,
  method: 'GET' | 'POST',
  body?: unknown,
): Promise<InfraResult<unknown>> {
  const response = await sendAsync(fetcher, request, path, method, body);
  if (!response.ok) return response;
  try {
    const payload: unknown = await response.value.json();
    return isRecord(payload) && payload.success === true
      ? { ok: true, value: payload.result, diagnostics: [] }
      : invalidResponse();
  } catch {
    return invalidResponse();
  }
}

/** Send one authenticated request while keeping token and body out of diagnostics. */
export async function sendAsync(
  fetcher: FetchLike,
  request: WorkersControlPlaneRequest,
  path: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  body?: unknown,
): Promise<InfraResult<Response>> {
  const isForm = body instanceof FormData;
  try {
    const response = await fetcher(`${API}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${request.token}`,
        ...(body === undefined || isForm ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: isForm ? body : JSON.stringify(body) }),
      ...(request.signal === undefined ? {} : { signal: request.signal }),
    });
    return response.ok ? { ok: true, value: response, diagnostics: [] } : unavailable();
  } catch {
    return unavailable();
  }
}

/** Check a plain JSON object. */
export function isRecord(value: unknown): value is Json {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Build a sanitized failed Infra result. */
export function failure(code: string, message: string): InfraResult<never> {
  return { ok: false, diagnostics: [{ severity: 'error', code, message }] };
}

/** Return a stable sanitized availability failure. */
function unavailable(): InfraResult<never> {
  return failure(
    'workers-control-plane-unavailable',
    'The Cloudflare control plane request failed.',
  );
}

/** Return a stable sanitized schema failure. */
export function invalidResponse(): InfraResult<never> {
  return failure(
    'workers-control-plane-response-invalid',
    'The Cloudflare control plane returned an invalid response.',
  );
}
