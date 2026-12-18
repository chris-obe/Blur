import type { GalleryEnv } from './gallery';

import {
  DEFAULT_FEATURE_FLAGS, FEATURE_FLAG_DEFINITIONS as FEATURE_FLAGS, isFeatureFlagKey,
  type FeatureFlagKey, type FeatureFlagRecord,
} from '../../shared/featureFlags';
export { FEATURE_FLAGS, isFeatureFlagKey, type FeatureFlagKey, type FeatureFlagRecord };

export interface FeatureFlagRow {
  key: string;
  enabled: number;
  updated_at: string;
  updated_by: string | null;
}

export async function loadFeatureFlags(env: Pick<GalleryEnv, 'GALLERY_DB'>): Promise<FeatureFlagRecord[]> {
  await ensureFeatureFlags(env);
  const rows = await env.GALLERY_DB.prepare('SELECT key, enabled, updated_at, updated_by FROM app_feature_flags').all<FeatureFlagRow>();
  const byKey = new Map((rows.results ?? []).map((row) => [row.key, row]));

  return FEATURE_FLAGS.map((flag) => {
    const row = byKey.get(flag.key);
    return {
      ...flag,
      enabled: row ? row.enabled === 1 : DEFAULT_FEATURE_FLAGS[flag.key],
      updatedAt: row?.updated_at ?? null,
      updatedBy: row?.updated_by ?? null,
    };
  });
}

export function publicFlags(records: FeatureFlagRecord[]): Record<FeatureFlagKey, boolean> {
  return Object.fromEntries(records.map((flag) => [flag.key, flag.enabled])) as Record<FeatureFlagKey, boolean>;
}

export async function updateFeatureFlags(
  env: Pick<GalleryEnv, 'GALLERY_DB'>,
  updates: Partial<Record<FeatureFlagKey, boolean>>,
  updatedBy: string,
): Promise<FeatureFlagRecord[]> {
  await ensureFeatureFlags(env);
  const now = new Date().toISOString();
  for (const [key, enabled] of Object.entries(updates)) {
    if (!isFeatureFlagKey(key) || typeof enabled !== 'boolean') continue;
    await env.GALLERY_DB.prepare(
      `INSERT INTO app_feature_flags (key, enabled, updated_at, updated_by)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET enabled = excluded.enabled, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    )
      .bind(key, enabled ? 1 : 0, now, updatedBy)
      .run();
  }

  return loadFeatureFlags(env);
}

async function ensureFeatureFlags(env: Pick<GalleryEnv, 'GALLERY_DB'>) {
  await env.GALLERY_DB.prepare(
    `CREATE TABLE IF NOT EXISTS app_feature_flags (
      key TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1 CHECK (enabled IN (0, 1)),
      updated_at TEXT NOT NULL,
      updated_by TEXT
    )`,
  ).run();
}
