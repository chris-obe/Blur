import { useEffect, useMemo, useRef, useState } from 'react';
import type { AdminGalleryPhoto } from './galleryApi';
import { thumbSrc } from './imageSrc';

const CACHE_NAME = 'blur-account-images-v1';
const CACHE_ORIGIN = 'https://blur.local-cache';

// Stop queued preview workers from refilling the cache after logout.
let logoutGeneration = 0;
const objectUrls = new Map<string, string>();
const inflight = new Map<string, { controller: AbortController; promise: Promise<string | null> }>();

type AccountImagePhoto = Pick<AdminGalleryPhoto, 'id' | 'src' | 'updatedAt' | 'hasThumbnail'>;
export type AccountImageSize = 'thumb' | 'full';

function safePart(value: string) {
  return encodeURIComponent(value.replace(/\s+/g, ' ').trim() || 'unknown');
}

function versionForPhoto(photo: AccountImagePhoto) {
  return safePart(`${photo.updatedAt ?? photo.src ?? 'current'}:${photo.hasThumbnail ? 'thumb' : 'no-thumb'}`);
}

function cacheKey(ownerKey: string, photo: AccountImagePhoto, size: AccountImageSize) {
  return `${safePart(ownerKey)}/${safePart(photo.id)}/${versionForPhoto(photo)}/${size}`;
}

function cacheRequest(key: string) {
  return new Request(`${CACHE_ORIGIN}/account-images/${key}`);
}

function withSize(url: string, size: AccountImageSize) {
  return size === 'thumb' ? thumbSrc(url) : url;
}

function accountImageUrl(photo: AccountImagePhoto, size: AccountImageSize) {
  return withSize(`/api/account/gallery/photos/${encodeURIComponent(photo.id)}/image`, size);
}

function isPublicImage(photo: AccountImagePhoto) {
  return photo.src?.startsWith('/api/gallery/');
}

async function imageCache() {
  try {
    return await window.caches?.open(CACHE_NAME);
  } catch {
    return null;
  }
}

function objectUrlForBlob(key: string, blob: Blob) {
  const existing = objectUrls.get(key);
  if (existing) return existing;
  const url = URL.createObjectURL(blob);
  objectUrls.set(key, url);
  return url;
}

export async function cachedAccountImageUrl(
  photo: AccountImagePhoto,
  accessToken: string | null,
  ownerKey: string | null,
  size: AccountImageSize = 'full',
) {
  if (size === 'thumb' && photo.hasThumbnail === false) return null;
  if (isPublicImage(photo)) return photo.src ? withSize(photo.src, size) : null;
  if (!accessToken || !ownerKey) return null;

  const key = cacheKey(ownerKey, photo, size);
  const existing = objectUrls.get(key);
  if (existing) return existing;

  const pending = inflight.get(key);
  if (pending) return pending.promise;

  const controller = new AbortController();
  const { signal } = controller;

  const promise = (async () => {
    const cache = await imageCache();
    const request = cacheRequest(key);
    const cached = cache ? await cache.match(request).catch(() => null) : null;
    if (cached) {
      const blob = await cached.blob();
      return signal.aborted ? null : objectUrlForBlob(key, blob);
    }

    const response = await fetch(accountImageUrl(photo, size), {
      signal,
      headers: { authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) return null;

    const blob = await response.blob();
    if (cache && !signal.aborted) {
      await cache.put(request, new Response(blob, {
        headers: { 'content-type': blob.type || response.headers.get('content-type') || 'application/octet-stream' },
      })).catch(() => undefined);
    }
    return signal.aborted ? null : objectUrlForBlob(key, blob);
  })().catch(() => null).finally(() => {
    if (inflight.get(key)?.controller === controller) inflight.delete(key);
  });

  inflight.set(key, { controller, promise });
  return promise;
}

export async function pruneCachedAccountImages(ownerKey: string | null, photos: AccountImagePhoto[]) {
  if (!ownerKey) return;
  const ownerPrefix = `${safePart(ownerKey)}/`;
  const valid = new Set(photos.filter((photo) => !isPublicImage(photo)).flatMap((photo) => [
    cacheKey(ownerKey, photo, 'full'),
    cacheKey(ownerKey, photo, 'thumb'),
  ]));

  await removeImages((key) => key.startsWith(ownerPrefix) && !valid.has(key));
}

export async function clearCachedAccountImages(ownerKey?: string | null) {
  if (!ownerKey) logoutGeneration += 1;
  const prefix = ownerKey ? `${safePart(ownerKey)}/` : null;
  await removeImages((key) => !prefix || key.startsWith(prefix));
}

async function removeImages(matches: (key: string) => boolean) {
  // Await pending cache writes before deleting, or logout can leave private blobs behind.
  const pending = [];
  for (const [key, { controller, promise }] of inflight) {
    if (!matches(key)) continue;
    controller.abort();
    inflight.delete(key);
    pending.push(promise);
  }
  for (const [key, url] of objectUrls) {
    if (!matches(key)) continue;
    URL.revokeObjectURL(url);
    objectUrls.delete(key);
  }
  await Promise.all(pending);
  const cache = await imageCache();
  if (!cache) return;
  const requests = await cache.keys();
  await Promise.all(requests.map(async (request) => {
    const key = new URL(request.url).pathname.replace(/^\/account-images\//, '');
    if (matches(key)) await cache.delete(request);
  }));
}

export function useCachedAccountImage(
  photo: AccountImagePhoto,
  accessToken: string | null,
  ownerKey: string | null,
  size: AccountImageSize = 'full',
) {
  const key = ownerKey && accessToken && !isPublicImage(photo) ? cacheKey(ownerKey, photo, size) : null;
  const [result, setResult] = useState<{ key: string; src: string | null } | null>(null);

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    void cachedAccountImageUrl(photo, accessToken, ownerKey, size).then((src) => {
      if (!cancelled) setResult({ key, src });
    });
    return () => {
      cancelled = true;
    };
  }, [accessToken, key, ownerKey, photo.hasThumbnail, photo.id, photo.src, photo.updatedAt, size]);

  if (size === 'thumb' && photo.hasThumbnail === false) return null;
  if (isPublicImage(photo) && photo.src) return withSize(photo.src, size);
  return result?.key === key ? result.src : null;
}

// Batch fetches run through a small worker pool: an unbounded Promise.all
// would fire one authenticated request per photo simultaneously (hundreds on
// large accounts) and starve the page's real traffic.
const BATCH_FETCH_CONCURRENCY = 8;

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

export function useCachedAccountImageUrls(
  photos: AccountImagePhoto[],
  accessToken: string | null,
  ownerKey: string | null,
  size: AccountImageSize = 'full',
) {
  const key = useMemo(() => photos.map((photo) => `${photo.id}:${photo.src}:${photo.updatedAt ?? ''}:${photo.hasThumbnail ? 'thumb' : 'no-thumb'}`).join('|'), [photos]);
  const [urls, setUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const generation = logoutGeneration;
    const load = async () => {
      const entries = await mapWithConcurrency(photos, BATCH_FETCH_CONCURRENCY, async (photo) => {
        if (cancelled || generation !== logoutGeneration) return null;
        const url = await cachedAccountImageUrl(photo, accessToken, ownerKey, size);
        return url ? ([photo.id, url] as const) : null;
      });
      if (!cancelled && generation === logoutGeneration) setUrls(Object.fromEntries(entries.filter((entry): entry is readonly [string, string] => !!entry)));
    };
    void load();
    return () => {
      cancelled = true;
    };
    // `key` captures photo identity/version changes without depending on array identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, ownerKey, key, size]);

  return urls;
}

// null means no complete library response yet. An empty response is authoritative.
export function usePruneCachedAccountImages(ownerKey: string | null, photos: AccountImagePhoto[] | null) {
  useEffect(() => {
    if (photos) void pruneCachedAccountImages(ownerKey, photos).catch(() => undefined);
  }, [ownerKey, photos]);
}

export function useClearCachedAccountImagesOnOwnerChange(ownerKey: string | null) {
  const previousOwner = useRef<string | null>(ownerKey);

  useEffect(() => {
    if (previousOwner.current && previousOwner.current !== ownerKey) {
      void clearCachedAccountImages(previousOwner.current).catch(() => undefined);
    }
    previousOwner.current = ownerKey;
  }, [ownerKey]);
}
