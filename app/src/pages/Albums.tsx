import { useParams } from 'react-router-dom';
import { AccountAlbumsManager } from '../components/albums/AccountAlbumsManager';

export function Albums() {
  const { albumSlug } = useParams();

  return (
    <div className="flex min-h-0 flex-col p-4 sm:p-6 xl:h-full">
      <AccountAlbumsManager mode="page" routeAlbumSlug={albumSlug} />
    </div>
  );
}
