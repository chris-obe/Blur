import { useQuery } from '@tanstack/react-query';
import { listGalleryPhotosPage } from '../lib/galleryApi';

// The hero reuses the first frame in the strip. No full-gallery request is needed.
export function useLandingPhotos(enabled: boolean) {
  return useQuery({
    queryKey: ['gallery', 'landing', 8],
    queryFn: () => listGalleryPhotosPage({ limit: 8 }),
    enabled,
    select: (page) => page.photos.slice(0, 8),
  });
}
