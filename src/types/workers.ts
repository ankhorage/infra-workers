import type { InfraResult } from '@ankhorage/contracts/infra';

/** Authenticated Cloudflare account scope shared by every control-plane request. */
export interface WorkersControlPlaneRequest {
  readonly token: string;
  readonly accountId: string;
  readonly signal?: AbortSignal;
}

/** One built static asset addressed by its URL path. */
export interface WorkersAsset {
  readonly path: string;
  readonly content: Uint8Array;
}

/** Built Worker module and static assets read from the supplied artifact. */
export interface WorkersArtifact {
  readonly entryName: string;
  readonly entry: Uint8Array;
  readonly assets: readonly WorkersAsset[];
}

/** Worker binding sent at deploy time; secret values only travel to the control plane. */
export interface WorkersBinding {
  readonly type: 'plain_text' | 'secret_text';
  readonly name: string;
  readonly text: string;
}

/** Everything one atomic Worker version upload needs. */
export interface WorkersDeployRequest extends WorkersControlPlaneRequest {
  readonly name: string;
  readonly compatibilityDate: string;
  readonly apiRoutes: readonly string[];
  readonly bindings: readonly WorkersBinding[];
  readonly artifact: WorkersArtifact;
}

/** Narrow Cloudflare control-plane port; implementations never surface response bodies. */
export interface WorkersControlPlane {
  scriptExistsAsync(
    request: WorkersControlPlaneRequest & { readonly name: string },
  ): Promise<InfraResult<boolean>>;
  deployAsync(request: WorkersDeployRequest): Promise<InfraResult<null>>;
  deleteScriptAsync(
    request: WorkersControlPlaneRequest & { readonly name: string },
  ): Promise<InfraResult<null>>;
  listCronsAsync(
    request: WorkersControlPlaneRequest & { readonly name: string },
  ): Promise<InfraResult<readonly string[]>>;
  setCronsAsync(
    request: WorkersControlPlaneRequest & {
      readonly name: string;
      readonly crons: readonly string[];
    },
  ): Promise<InfraResult<null>>;
  domainAttachedAsync(
    request: WorkersControlPlaneRequest & { readonly name: string; readonly hostname: string },
  ): Promise<InfraResult<boolean>>;
  attachDomainAsync(
    request: WorkersControlPlaneRequest & { readonly name: string; readonly hostname: string },
  ): Promise<InfraResult<null>>;
  detachDomainAsync(
    request: WorkersControlPlaneRequest & { readonly name: string; readonly hostname: string },
  ): Promise<InfraResult<null>>;
}

/** Port that reads the supplied build output; the adapter never bundles application code. */
export interface WorkersArtifactSource {
  readAsync(location: {
    readonly entry: string;
    readonly assetsDirectory: string;
  }): Promise<InfraResult<WorkersArtifact>>;
}

export interface WorkersAdapterOptions {
  readonly controlPlane?: WorkersControlPlane;
  readonly artifactSource?: WorkersArtifactSource;
  /** Directory the project-relative artifact paths resolve against; defaults to the process cwd. */
  readonly projectRoot?: string;
}
