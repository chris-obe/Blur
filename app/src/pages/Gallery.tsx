import { useAuth0 } from '@auth0/auth0-react';
import { useParams } from 'react-router-dom';
import { GalleryPage } from '../components/gallery/GalleryPage';

// Keep the same component mounted on the grid and photo routes.
export { GalleryPage as GalleryRoute };

export function AlbumGalleryRoute() {
  const { user } = useAuth0();
  const { albumSlug = '' } = useParams();
  return (
    <GalleryPage
      albumSlug={albumSlug}
      key={JSON.stringify([albumSlug, user?.sub])}
      closePath={`/g/${encodeURIComponent(albumSlug)}`}
    />
  );
}
