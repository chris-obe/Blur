import {
  DEFAULT_FEATURE_FLAGS, FEATURE_FLAG_DEFINITIONS,
  type FeatureFlagKey, type FeatureFlagMap, type FeatureFlagRecord,
} from '@shared/featureFlags';
export * from '@shared/featureFlags';

interface PublicFeatureFlagsResponse {
  flags?: Partial<Record<FeatureFlagKey, boolean>>;
}

interface AdminFeatureFlagsResponse {
  ok?: true;
  flags?: FeatureFlagRecord[];
  publicFlags?: Partial<Record<FeatureFlagKey, boolean>>;
}

export function normalizeFeatureFlags(flags?: Partial<Record<FeatureFlagKey, boolean>>): FeatureFlagMap {
  const normalized: FeatureFlagMap = { ...DEFAULT_FEATURE_FLAGS };

  for (const definition of FEATURE_FLAG_DEFINITIONS) {
    const value = flags?.[definition.key];
    if (typeof value === 'boolean') normalized[definition.key] = value;
  }

  return normalized;
}

async function readJson<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);

  if (!res.ok) {
    const message =
      body && typeof body === 'object' && 'error' in body && typeof body.error === 'string'
        ? body.error
        : `Feature flags request failed with ${res.status}`;
    throw new Error(message);
  }

  return body as T;
}

function adminHeaders(accessToken?: string, body = false): Headers {
  const headers = new Headers();
  headers.set('accept', 'application/json');
  if (body) headers.set('content-type', 'application/json');
  if (accessToken) headers.set('authorization', `Bearer ${accessToken}`);
  return headers;
}

export async function getPublicFeatureFlags(): Promise<FeatureFlagMap> {
  const response = await fetch('/api/feature-flags', {
    signal: AbortSignal.timeout(10_000),
    headers: { accept: 'application/json' },
  });
  const data = await readJson<PublicFeatureFlagsResponse>(response);
  return normalizeFeatureFlags(data.flags);
}

export async function getAdminFeatureFlags(accessToken?: string): Promise<FeatureFlagRecord[]> {
  const response = await fetch('/api/admin/feature-flags', {
    headers: adminHeaders(accessToken),
  });
  const data = await readJson<AdminFeatureFlagsResponse>(response);
  return data.flags ?? [];
}

export async function updateAdminFeatureFlags(
  flags: Partial<FeatureFlagMap>,
  accessToken?: string,
): Promise<FeatureFlagRecord[]> {
  const response = await fetch('/api/admin/feature-flags', {
    method: 'PATCH',
    headers: adminHeaders(accessToken, true),
    body: JSON.stringify({ flags }),
  });
  const data = await readJson<AdminFeatureFlagsResponse>(response);
  return data.flags ?? [];
}
