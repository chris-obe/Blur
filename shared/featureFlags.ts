export const FEATURE_FLAG_DEFINITIONS = [
  { key: 'compare', label: 'Compare', routeSummary: '/compare' },
  { key: 'gallery', label: 'Gallery', routeSummary: '/gallery, /gallery/photo/*, /g/*' },
  { key: 'albums', label: 'Albums', routeSummary: '/albums, /albums/*' },
  { key: 'kit', label: 'My Kit', routeSummary: '/kit' },
  { key: 'suggestions', label: 'Suggestions', routeSummary: '/suggestions' },
  { key: 'settings', label: 'Settings', routeSummary: '/settings' },
  { key: 'landing', label: 'Landing page', routeSummary: '/ — when off, open Compare or the first available tool' },
] as const;

export type FeatureFlagKey = (typeof FEATURE_FLAG_DEFINITIONS)[number]['key'];
export type FeatureFlagMap = Record<FeatureFlagKey, boolean>;

export interface FeatureFlagRecord {
  key: FeatureFlagKey;
  label: string;
  routeSummary: string;
  enabled: boolean;
  updatedAt: string | null;
  updatedBy: string | null;
}

export const DEFAULT_FEATURE_FLAGS = FEATURE_FLAG_DEFINITIONS.reduce((flags, definition) => {
  flags[definition.key] = definition.key !== 'landing';
  return flags;
}, {} as FeatureFlagMap);

export function isFeatureFlagKey(value: string): value is FeatureFlagKey {
  return FEATURE_FLAG_DEFINITIONS.some((definition) => definition.key === value);
}
