// node --experimental-strip-types --test scripts/test-gallery-pagination.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listGalleryPhotos, listGalleryPhotosPage } from '../app/src/lib/galleryApi.ts';

test('full-list consumers reach late photos beyond fifty pages', async (t) => {
  t.mock.method(globalThis, 'fetch', (path) => {
    const start = Number(new URL(path, 'https://blur.test').searchParams.get('cursor'));
    const photos = Array.from({ length: 10 }, (_, i) => ({ id: String(start + i) }));
    return Response.json({ photos, nextCursor: start < 990 ? String(start + 10) : null });
  });
  const photos = await listGalleryPhotos();
  assert.equal(photos.length, 1000);
  assert.equal(photos.at(-1).id, '999');
});

test('a cursor cycle fails explicitly', async (t) => {
  const cursors = ['a', 'b', 'a'];
  t.mock.method(globalThis, 'fetch', () => Response.json({ photos: [], nextCursor: cursors.shift() }));
  await assert.rejects(listGalleryPhotos(), /repeated cursor/);
});

test('a failed second page can be retried independently', async (t) => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', (path) => {
    calls.push(path);
    if (calls.length === 1) return Response.json({ photos: [{ id: 'first' }], nextCursor: 'two' });
    if (calls.length === 2) return Response.json({ error: 'Unavailable' }, { status: 503 });
    return Response.json({ photos: [{ id: 'last' }], nextCursor: null });
  });
  const first = await listGalleryPhotosPage();
  const page = { cursor: first.nextCursor };
  await assert.rejects(listGalleryPhotosPage(page), /Unavailable/);
  const second = await listGalleryPhotosPage(page);
  assert.deepEqual([...first.photos, ...second.photos], [{ id: 'first' }, { id: 'last' }]);
  assert.deepEqual(calls, ['/api/gallery', '/api/gallery?cursor=two', '/api/gallery?cursor=two']);
});
