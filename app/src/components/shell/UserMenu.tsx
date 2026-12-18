import { confirmAlbumExit } from '../albums/albumExit';
import { LogOut, Settings, User } from 'lucide-react';
import { useAuth0 } from '@auth0/auth0-react';
import { Button } from '../ui/Button';
import { useFeatureFlags } from '../../store/FeatureFlagsProvider';
import { useLocation, useNavigate } from 'react-router-dom';
import { clearCachedAccountImages } from '../../lib/accountImageCache';
import { Dropdown, DropdownItem } from '../ui/Dropdown';

export function UserMenu() {
  const navigate = useNavigate();
  const { error, isAuthenticated, isLoading, loginWithRedirect, logout, user } = useAuth0();

  const { isEnabled } = useFeatureFlags();
  const { pathname, search, hash } = useLocation();
  const showAlbums = isEnabled('albums') && !pathname.startsWith('/albums');

  if (!isAuthenticated) {
    return (
      <>
        {showAlbums && (
          <Button
            disabled={isLoading}
            onClick={() => loginWithRedirect({
              appState: { returnTo: '/albums' },
              authorizationParams: { screen_hint: 'signup' },
            })}
          >
            <span>Host <span className="hidden sm:inline">your </span>albums</span>
          </Button>
        )}
        <Button
          variant="solid"
          disabled={isLoading}
          onClick={() => loginWithRedirect({ appState: { returnTo: pathname + search + hash } })}
        >
          Sign in
        </Button>
        {error && <span role="alert" className="sr-only">{error.message}</span>}
      </>
    );
  }

  const label = user?.name ?? user?.email ?? user?.nickname ?? 'Signed in';
  // Auth0 logout is a full-page redirect, so owner-change cache hooks never
  // fire — purge the persisted private-image cache before leaving.
  const signOut = async () => {
    if (!confirmAlbumExit('logout')) return;
    await clearCachedAccountImages().catch(() => undefined);
    await logout({ logoutParams: { returnTo: window.location.origin } });
  };

  return (
    <>
      {showAlbums && <Button onClick={() => navigate('/albums')}>My albums</Button>}
      <Dropdown
        align="right"
        label={`Account, ${label}`}
        trigger={
          <span className="flex h-11 w-11 lg:h-8 lg:w-8 items-center justify-center border border-line hover:border-line-strong transition-colors">
            {user?.picture ? (
              <img src={user.picture} alt="" className="h-full w-full object-cover" />
            ) : (
              <User size={15} strokeWidth={1.5} />
            )}
          </span>
        }
      >
        <div className="border-b border-line px-3 py-2">
          <div className="label">
            Signed in
          </div>
          <div className="max-w-56 truncate text-xs">{error ? error.message : label}</div>
        </div>
        {isEnabled('kit') && (
          <DropdownItem onClick={() => navigate('/kit')}>
            <User size={13} strokeWidth={1.5} />
            My Kit
          </DropdownItem>
        )}
        {isEnabled('settings') && (
          <DropdownItem onClick={() => navigate('/settings')}>
            <Settings size={13} strokeWidth={1.5} />
            Settings
          </DropdownItem>
        )}
        <DropdownItem onClick={signOut}>
          <LogOut size={13} strokeWidth={1.5} />
          Sign out
        </DropdownItem>
      </Dropdown>
    </>
  );
}
