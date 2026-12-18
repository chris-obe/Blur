import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Button } from '../components/ui/Button';
import {
  DEFAULT_FEATURE_FLAGS,
  FEATURE_FLAG_DEFINITIONS,
  getPublicFeatureFlags,
  type FeatureFlagKey,
  type FeatureFlagMap,
} from '../lib/featureFlags';

interface FeatureFlagsContextValue {
  flags: FeatureFlagMap;
  ready: boolean;
  loading: boolean;
  error: string | null;
  isEnabled: (flag: FeatureFlagKey) => boolean;
  refresh: () => Promise<void>;
}

const FeatureFlagsContext = createContext<FeatureFlagsContextValue | null>(null);

export function FeatureFlagsProvider({ children }: { children: ReactNode }) {
  const [flags, setFlags] = useState<FeatureFlagMap>(DEFAULT_FEATURE_FLAGS);
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setFlags(await getPublicFeatureFlags());
      setReady(true);
    } catch (err) {
      // Keep known settings on refresh. On first load wait for a successful retry.
      setError(err instanceof Error ? err.message : 'Feature flags unavailable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const value = useMemo<FeatureFlagsContextValue>(
    () => ({
      flags,
      ready,
      loading,
      error,
      isEnabled: (flag) => ready && flags[flag] !== false,
      refresh,
    }),
    [error, flags, loading, ready, refresh],
  );

  return <FeatureFlagsContext.Provider value={value}>{children}</FeatureFlagsContext.Provider>;
}

export function useFeatureFlags() {
  const context = useContext(FeatureFlagsContext);
  if (!context) throw new Error('useFeatureFlags must be used inside FeatureFlagsProvider');
  return context;
}

export function FeatureFlagsPending() {
  const { loading, refresh } = useFeatureFlags();
  return (
    <div className="grid h-full place-content-center gap-4 p-6 text-sm" role="status">
      {loading ? 'Loading…' : (
        <>
          <p>We couldn’t check which screens are available.</p>
          <Button onClick={() => void refresh()}>Try again</Button>
        </>
      )}
    </div>
  );
}

export function FeatureFlagGate({ flag, children }: { flag: FeatureFlagKey; children: ReactNode }) {
  const { isEnabled, ready } = useFeatureFlags();

  if (!ready) return <FeatureFlagsPending />;

  if (!isEnabled(flag)) {
    const definition = FEATURE_FLAG_DEFINITIONS.find((item) => item.key === flag);
    return (
      <div className="flex min-h-full items-center justify-center px-6 py-12">
        <div className="w-full max-w-md border border-line p-5">
          <div className="label mb-3">Temporarily unavailable</div>
          <h2 className="text-lg font-bold tracking-tight">{definition?.label ?? 'This screen'} is disabled</h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            This screen has been turned off by an admin. Try again later or use another available section.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
