import { describe, expect, it } from 'bun:test';

import { createInfraAdapter } from './index.js';
import { artifactSource, context, desired, fakeControlPlane } from './testing/fixtures.js';

describe('Workers adapter output bindings', () => {
  it('binds public sibling outputs without overriding declared vars', async () => {
    const fake = fakeControlPlane({ exists: false, domain: false });
    const adapter = createInfraAdapter({ controlPlane: fake.controlPlane, artifactSource });
    const owner = {
      projectId: 'zefix',
      environment: 'production' as const,
      adapter: 'neon' as const,
      resourceId: 'auth',
    };
    await adapter.ensureAsync(context(), {
      ...desired,
      availableOutputs: [
        {
          owner,
          name: 'auth-base-url',
          visibility: 'public',
          value: 'https://auth.example/db/auth',
          environmentVariable: 'NEON_AUTH_BASE_URL',
        },
        {
          owner,
          name: 'mode',
          visibility: 'public',
          value: 'ignored',
          environmentVariable: 'PUBLIC_MODE',
        },
      ],
    });
    const bindings = fake.deploys[0]?.bindings ?? [];
    expect(bindings).toContainEqual({
      type: 'plain_text',
      name: 'NEON_AUTH_BASE_URL',
      text: 'https://auth.example/db/auth',
    });
    expect(bindings.filter((binding) => binding.name === 'PUBLIC_MODE')).toEqual([
      { type: 'plain_text', name: 'PUBLIC_MODE', text: 'production' },
    ]);
  });
});
