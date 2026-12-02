# Public API

## createFetchWorkersControlPlane

Kind: `function`
Module: `src/features/workers/adapters/outbound/createFetchWorkersControlPlane.ts`
Source: `src/features/workers/adapters/outbound/createFetchWorkersControlPlane.ts:27:1`

### Signatures

- `(fetcher?: FetchLike) => WorkersControlPlane`
  - fetcher: `FetchLike` (optional)
  - returns: `WorkersControlPlane`

## createFileArtifactSource

Kind: `function`
Module: `src/features/workers/adapters/outbound/createFileArtifactSource.ts`
Source: `src/features/workers/adapters/outbound/createFileArtifactSource.ts:9:1`

### Signatures

- `(projectRoot: string) => WorkersArtifactSource`
  - projectRoot: `string`
  - returns: `WorkersArtifactSource`

## createInfraAdapter

Kind: `function`
Module: `src/features/workers/composition/createInfraAdapter.ts`
Source: `src/features/workers/composition/createInfraAdapter.ts:28:1`

### Signatures

- `(options?: WorkersAdapterOptions) => InfraServerlessAdapter<"workers">`
  - options: `WorkersAdapterOptions` (optional)
  - returns: `InfraServerlessAdapter<"workers">`

## infraAdapterDescriptor

Kind: `value`
Module: `src/constants/infra.ts`
Source: `src/constants/infra.ts:4:14`

## WorkersAdapterOptions

Kind: `type`
Module: `src/types/workers.ts`
Source: `src/types/workers.ts:76:1`

### Members

| Name           | Kind     | Type                                 | Required | Description |
| -------------- | -------- | ------------------------------------ | -------- | ----------- |
| artifactSource | property | `WorkersArtifactSource \| undefined` | no       |             |
| controlPlane   | property | `WorkersControlPlane \| undefined`   | no       |             |
| projectRoot    | property | `string \| undefined`                | no       |             |

## WorkersArtifact

Kind: `type`
Module: `src/types/workers.ts`
Source: `src/types/workers.ts:17:1`

### Members

| Name      | Kind     | Type                          | Required | Description |
| --------- | -------- | ----------------------------- | -------- | ----------- |
| assets    | property | `readonly WorkersAsset[]`     | yes      |             |
| entry     | property | `Uint8Array<ArrayBufferLike>` | yes      |             |
| entryName | property | `string`                      | yes      |             |

## WorkersArtifactSource

Kind: `type`
Module: `src/types/workers.ts`
Source: `src/types/workers.ts:69:1`

### Members

| Name      | Kind   | Type                                                                                                                 | Required | Description |
| --------- | ------ | -------------------------------------------------------------------------------------------------------------------- | -------- | ----------- |
| readAsync | method | `(location: { readonly entry: string; readonly assetsDirectory: string; }) => Promise<InfraResult<WorkersArtifact>>` | yes      |             |

## WorkersAsset

Kind: `type`
Module: `src/types/workers.ts`
Source: `src/types/workers.ts:11:1`

### Members

| Name    | Kind     | Type                          | Required | Description |
| ------- | -------- | ----------------------------- | -------- | ----------- |
| content | property | `Uint8Array<ArrayBufferLike>` | yes      |             |
| path    | property | `string`                      | yes      |             |

## WorkersBinding

Kind: `type`
Module: `src/types/workers.ts`
Source: `src/types/workers.ts:24:1`

### Members

| Name | Kind     | Type                            | Required | Description |
| ---- | -------- | ------------------------------- | -------- | ----------- |
| name | property | `string`                        | yes      |             |
| text | property | `string`                        | yes      |             |
| type | property | `"plain_text" \| "secret_text"` | yes      |             |

## WorkersControlPlane

Kind: `type`
Module: `src/types/workers.ts`
Source: `src/types/workers.ts:40:1`

### Members

| Name                | Kind   | Type                                                                                                                                  | Required | Description |
| ------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------- |
| attachDomainAsync   | method | `(request: WorkersControlPlaneRequest & { readonly name: string; readonly hostname: string; }) => Promise<InfraResult<null>>`         | yes      |             |
| deleteScriptAsync   | method | `(request: WorkersControlPlaneRequest & { readonly name: string; }) => Promise<InfraResult<null>>`                                    | yes      |             |
| deployAsync         | method | `(request: WorkersDeployRequest) => Promise<InfraResult<null>>`                                                                       | yes      |             |
| detachDomainAsync   | method | `(request: WorkersControlPlaneRequest & { readonly name: string; readonly hostname: string; }) => Promise<InfraResult<null>>`         | yes      |             |
| domainAttachedAsync | method | `(request: WorkersControlPlaneRequest & { readonly name: string; readonly hostname: string; }) => Promise<InfraResult<boolean>>`      | yes      |             |
| listCronsAsync      | method | `(request: WorkersControlPlaneRequest & { readonly name: string; }) => Promise<InfraResult<readonly string[]>>`                       | yes      |             |
| scriptExistsAsync   | method | `(request: WorkersControlPlaneRequest & { readonly name: string; }) => Promise<InfraResult<boolean>>`                                 | yes      |             |
| setCronsAsync       | method | `(request: WorkersControlPlaneRequest & { readonly name: string; readonly crons: readonly string[]; }) => Promise<InfraResult<null>>` | yes      |             |

## WorkersControlPlaneRequest

Kind: `type`
Module: `src/types/workers.ts`
Source: `src/types/workers.ts:4:1`

### Members

| Name      | Kind     | Type                       | Required | Description |
| --------- | -------- | -------------------------- | -------- | ----------- |
| accountId | property | `string`                   | yes      |             |
| signal    | property | `AbortSignal \| undefined` | no       |             |
| token     | property | `string`                   | yes      |             |

## WorkersDeployRequest

Kind: `type`
Module: `src/types/workers.ts`
Source: `src/types/workers.ts:31:1`

### Members

| Name              | Kind     | Type                        | Required | Description |
| ----------------- | -------- | --------------------------- | -------- | ----------- |
| accountId         | property | `string`                    | yes      |             |
| apiRoutes         | property | `readonly string[]`         | yes      |             |
| artifact          | property | `WorkersArtifact`           | yes      |             |
| bindings          | property | `readonly WorkersBinding[]` | yes      |             |
| compatibilityDate | property | `string`                    | yes      |             |
| name              | property | `string`                    | yes      |             |
| signal            | property | `AbortSignal \| undefined`  | no       |             |
| token             | property | `string`                    | yes      |             |
