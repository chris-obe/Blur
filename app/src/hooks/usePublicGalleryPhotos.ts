import { useEffect, useMemo } from 'react';
import type { GalleryItem } from '../lib/types';
import { useReactions } from '../store/ReactionsProvider';
import { useGalleryPhotosQuery } from './queries';

interface UsePublicGalleryPhotosOptions {
  enabled?: boolean;
  incremental?: boolean;
}

const EMPTY: GalleryItem[] = [];

export function usePublicGalleryPhotos({
  enabled = true,
  incremental = false,
}: UsePublicGalleryPhotosOptions = {}) {
  const { registerCounts } = useReactions();
  const query = useGalleryPhotosQuery(enabled);
  const { data, hasNextPage, isFetching, isError, fetchNextPage } = query;
  const nextCursor = data?.pages.at(-1)?.nextCursor;
  const repeated = !!nextCursor && !hasNextPage;
  const incomplete = hasNextPage || repeated;
  const fetchingMore = incomplete && (isFetching || (!isError && !repeated));

  useEffect(() => {
    if (enabled && hasNextPage && !isFetching && !isError) {
      void fetchNextPage({ cancelRefetch: false });
    }
  }, [enabled, hasNextPage, isFetching, isError, fetchNextPage, data]);

  // Matching and taste profiles must never rank a partial collection.
  const photos = useMemo(() => {
    if (!enabled || !data || (!incremental && incomplete)) return EMPTY;
    return data.pages.flatMap((page) => page.photos);
  }, [data, enabled, incremental, incomplete]);

  useEffect(() => {
    if (photos.length) registerCounts(photos);
  }, [photos, registerCounts]);

  return {
    photos,
    loading: enabled && (query.isPending || fetchingMore),
    error: repeated ? 'Gallery returned a repeated cursor.' : query.error?.message ?? null,
    reload: async () => {
      if (query.isFetchNextPageError) await fetchNextPage({ cancelRefetch: false });
      else await query.refetch();
    },
  };
}
