import { lazy, Suspense } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { PRIMARY_NAV } from '../components/shell/navItems';
import { FeatureFlagsPending, useFeatureFlags } from '../store/FeatureFlagsProvider';

const LandingGate = lazy(() => import('./LandingGate'));

export function RootGate() {
  const { ready, isEnabled } = useFeatureFlags();
  const { isLoading } = useAuth0();
  const [params] = useSearchParams();

  // Let Auth0 consume the callback and restore its requested destination first.
  if (isLoading && params.has('state') && (params.has('code') || params.has('error'))) {
    return <div role="status">Signing in…</div>;
  }
  if (!ready) return <FeatureFlagsPending />;
  if (isEnabled('landing')) {
    return <Suspense fallback={null}><LandingGate /></Suspense>;
  }

  const first = PRIMARY_NAV.find(({ featureFlag }) => !featureFlag || isEnabled(featureFlag));
  return <Navigate replace to={first?.to ?? (isEnabled('settings') ? '/settings' : '/compare')} />;
}
