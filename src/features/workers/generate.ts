import type {
  InfraExecutionContext,
  InfraGeneratedArtifact,
  InfraResult,
} from '@ankhorage/contracts/infra';

import { type Desired, identity, scriptName } from './support.js';

/** Emit local-development Worker configuration without any secret value. */
export function generate(
  context: InfraExecutionContext,
  desired: Desired,
): InfraResult<readonly InfraGeneratedArtifact[]> {
  const { selection } = desired;
  const config = {
    name: scriptName(context, desired),
    main: `../../${desired.artifact.entry}`,
    compatibility_date: selection.compatibilityDate,
    assets: {
      directory: `../../${desired.artifact.assetsDirectory}`,
      run_worker_first: selection.apiRoutes,
      not_found_handling: 'single-page-application',
    },
    ...(selection.vars === undefined ? {} : { vars: selection.vars }),
    ...(selection.crons === undefined ? {} : { triggers: { crons: selection.crons } }),
  };
  return {
    ok: true,
    value: [
      {
        owner: identity(context, 'script'),
        path: '.ankhorage/workers/wrangler.jsonc',
        content: `${JSON.stringify(config, null, 2)}\n`,
      },
    ],
    diagnostics: [],
  };
}
