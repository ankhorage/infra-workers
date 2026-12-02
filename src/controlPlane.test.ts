import { describe, expect, it } from 'bun:test';

import { createFetchWorkersControlPlane } from './index.js';
import { bytes } from './testing/fixtures.js';

interface Call {
  readonly url: string;
  readonly method: string;
  readonly auth: string;
  readonly body: BodyInit | null | undefined;
}

/** Scripted Cloudflare API: manifest session, one upload bucket, then the Worker PUT. */
function scriptedFetch(calls: Call[]) {
  return (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const headers = new Headers(init?.headers);
    calls.push({
      url,
      method: init?.method ?? 'GET',
      auth: headers.get('authorization') ?? '',
      body: init?.body,
    });
    if (url.endsWith('/assets-upload-session')) {
      const manifest = JSON.parse(init?.body as string) as {
        manifest: Record<string, { hash: string }>;
      };
      const { hash } = manifest.manifest['/index.html'];
      return Promise.resolve(
        Response.json({ success: true, result: { jwt: 'upload-jwt', buckets: [[hash]] } }),
      );
    }
    return Promise.resolve(
      url.includes('/workers/assets/upload')
        ? Response.json({ success: true, result: { jwt: 'done-jwt' } }, { status: 201 })
        : Response.json({ success: true, result: {} }),
    );
  };
}

describe('Cloudflare control plane', () => {
  it('registers a manifest, uploads buckets and attaches the completion token', async () => {
    const calls: Call[] = [];
    const result = await createFetchWorkersControlPlane(scriptedFetch(calls)).deployAsync({
      token: 'cf-token',
      accountId: 'acct',
      name: 'zefix-production',
      compatibilityDate: '2026-11-01',
      apiRoutes: ['/api/*'],
      bindings: [{ type: 'secret_text', name: 'DATABASE_URL', text: 'postgres://private' }],
      artifact: {
        entryName: 'index.js',
        entry: bytes('export default {}'),
        assets: [{ path: '/index.html', content: bytes('<html></html>') }],
      },
    });
    expect(result.ok).toBe(true);
    expect(calls.map((call) => call.method)).toEqual(['POST', 'POST', 'PUT']);
    expect(calls[1]?.auth).toBe('Bearer upload-jwt');
    expect(calls[2]?.auth).toBe('Bearer cf-token');
    const form = calls[2]?.body as FormData;
    const metadata = JSON.parse(await (form.get('metadata') as Blob).text()) as {
      assets: { jwt: string; config: { run_worker_first: string[]; not_found_handling: string } };
    };
    expect(metadata.assets.jwt).toBe('done-jwt');
    expect(metadata.assets.config.run_worker_first).toEqual(['/api/*']);
    expect(metadata.assets.config.not_found_handling).toBe('single-page-application');
  });

  it('keeps tokens out of failures', async () => {
    const controlPlane = createFetchWorkersControlPlane(() =>
      Promise.resolve(new Response('unavailable', { status: 503 })),
    );
    const result = await controlPlane.scriptExistsAsync({
      token: 'cf-token',
      accountId: 'acct',
      name: 'x',
    });
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain('cf-token');
  });
});
