// Run from the repository root with Node 22.13+ and app dependencies installed:
// node scripts/test-albums.mjs
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';

const { build } = createRequire(new URL('../app/package.json', import.meta.url))('esbuild');
const bundle = await build({
  stdin: {
    contents: `
      export * as account from './functions/api/account/gallery/albums/index';
      export * as accountDetail from './functions/api/account/gallery/albums/[slug]';
      export * as admin from './functions/api/admin/gallery/albums/index';
      export * as adminDetail from './functions/api/admin/gallery/albums/[slug]';
      export { publicAlbumWithPhotos } from './functions/_lib/embed';
    `,
    resolveDir: process.cwd(),
  },
  plugins: [{
    name: 'local-identities',
    setup(builder) {
      builder.onLoad({ filter: /_lib\/admin\.ts$/ }, () => ({
        contents: `
          export const requireAuth0User = () => ({ sub: 'owner' });
          export const requireAdmin = () => ({ sub: 'admin' });
          export const adminAuthError = (error) => Response.json({ error: error.message }, { status: error.statusCode ?? 500 });
        `,
      }));
    },
  }],
  bundle: true, write: false, platform: 'node', format: 'esm',
});
const routes = await import('data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64'));

for (const role of ['account', 'admin']) {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const file of readdirSync('migrations/gallery').sort()) {
    if (file.endsWith('.sql')) db.exec(readFileSync('migrations/gallery/' + file, 'utf8'));
  }
  const seed = db.prepare(`INSERT INTO gallery_photos
    (id,title,object_key,format_id,camera,lens,focal,aperture,submitted_by,gallery_status,created_at,updated_at)
    VALUES (?,?,?,'ff','Canon','RF',50,1.8,?,?,'2026','2026')`);
  const owner = role === 'account';
  const ids = Array.from({ length: 200 }, (_, i) => 'p' + i);
  for (const id of ids) seed.run(id, id, id, owner ? 'owner' : 'other', owner ? 'not_submitted' : 'approved');
  seed.run('bad', 'bad', 'bad', 'other', owner ? 'approved' : 'not_submitted');

  let peak = 0;
  let batches = 0;
  let beforeBatch;
  const env = { GALLERY_DB: {
    prepare(sql) {
      const statement = db.prepare(sql);
      const bound = (...args) => {
        peak = Math.max(peak, args.length);
        assert.ok(args.length <= 100, 'D1 parameter limit exceeded');
        return {
          bind: bound,
          first: () => statement.get(...args),
          all: () => ({ results: statement.all(...args) }),
          run: () => ({ meta: statement.run(...args) }),
        };
      };
      return bound();
    },
    batch(statements) {
      batches++;
      beforeBatch?.();
      db.exec('BEGIN');
      try {
        const results = statements.map((statement) => statement.run());
        db.exec('COMMIT');
        return results;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  } };
  async function call(method, body, status, slug = 'demo') {
    const route = routes[method === 'Patch' || method === 'Delete' ? role + 'Detail' : role];
    const request = new Request('https://local.invalid/', { method, body: JSON.stringify(body) });
    const response = await route['onRequest' + method]({ request, env, params: { slug } });
    const result = await response.json();
    assert.equal(response.status, status, result.error);
    return result;
  }
  const snapshot = () => [
    db.prepare('SELECT * FROM gallery_albums ORDER BY slug').all(),
    db.prepare('SELECT * FROM gallery_album_photos ORDER BY album_slug, sort_order').all(),
  ];
  const sizes = [0, 1, 99, 100, 101, 200];
  let count = 0;
  for (const n of sizes) {
    const created = await call('Post', { slug: 'sample', photoIds: ids.slice(0, n) }, 201);
    assert.deepEqual(created.album.photos.map((p) => p.id), ids.slice(0, n));
    await call('Delete', undefined, 200, 'sample');
    while (count < n) {
      await call('Post', { slug: count ? 'extra-' + count : 'demo', photoIds: ['p0'] }, 201);
      count++;
    }
    const photos = ids.slice(0, n);
    if (n) await call('Patch', { photoIds: photos }, 200);
    const { albums } = await call('Get', undefined, 200);
    assert.equal(albums.length, n);
    for (const album of albums) {
      assert.deepEqual(album.photos.map((p) => p.id), album.slug === 'demo' ? photos : ['p0']);
    }
  }
  const photos = [{ photoId: 'p1', caption: 'first', visibility: 'hidden' }, { photoId: 'p0', caption: 'second' }];
  await call('Patch', {
    title: 'Original', description: 'description', status: 'published', coverPhotoId: 'p0', photos, albumPassword: 'original',
  }, 200);
  if (owner) {
    assert.equal(await routes.publicAlbumWithPhotos(env, 'demo'), null);
    const response = await routes.accountDetail.onRequestGet({
      request: new Request('https://local.invalid/'), params: { slug: 'demo' }, env,
    });
    assert.deepEqual((await response.json()).photos.map((photo) => photo.id), ['p1', 'p0']);
  }
  const visible = await routes.publicAlbumWithPhotos(env, 'demo', 'original');
  assert.deepEqual(visible.photos.map((photo) => photo.id), ['p0']);
  assert.equal(visible.ownerSub, undefined);
  const before = snapshot();
  const changed = { title: 'Changed', slug: 'changed', status: 'draft', albumPassword: null };
  const priorBatches = batches;
  for (const invalid of [
    { photos: null }, { photos: {} }, { photoIds: ['p0', ' p0 '] }, { photos: ['p0', 'bad'] },
    { photos: ['missing'] }, { photos: [''] }, { photos: [null] }, { photos: [{ photoId: 4 }] },
    { photos: [{ photoId: 'p1', visibility: 'typo' }] }, { photos: [], photoIds: [] }, { coverPhotoId: 'bad' },
  ]) {
    for (const method of ['Post', 'Patch']) await call(method, { ...changed, ...invalid }, 400);
  }
  assert.equal(batches, priorBatches);
  assert.deepEqual(snapshot(), before);

  // A photo can lose eligibility after validation but before the batch starts.
  beforeBatch = () => db.exec("UPDATE gallery_photos SET submitted_by = 'other', gallery_status = 'rejected' WHERE id = 'p2'");
  assert.match((await call('Patch', { ...changed, photoIds: ids }, 500)).error, /NOT NULL/);
  assert.deepEqual(snapshot(), before);
  beforeBatch = undefined;
  db.prepare("UPDATE gallery_photos SET submitted_by = ?, gallery_status = ? WHERE id = 'p2'")
    .run(owner ? 'owner' : 'other', owner ? 'not_submitted' : 'approved');

  db.exec(`CREATE TRIGGER fail_insert BEFORE INSERT ON gallery_album_photos WHEN NEW.sort_order = 1
           BEGIN SELECT RAISE(ABORT, 'forced insert failure'); END`);
  for (const method of ['Post', 'Patch']) {
    const result = await call(method, { ...changed, photoIds: ids, coverPhotoId: 'p2' }, 500);
    assert.match(result.error, /forced insert failure/);
    assert.deepEqual(snapshot(), before);
  }
  db.exec(`DROP TRIGGER fail_insert;
           CREATE TRIGGER fail_update AFTER UPDATE ON gallery_albums
           BEGIN SELECT RAISE(ABORT, 'forced update failure'); END`);
  assert.match((await call('Patch', { ...changed, photos: [] }, 500)).error, /forced update failure/);
  assert.deepEqual(snapshot(), before);
  db.exec('DROP TRIGGER fail_update');
  const renamed = await call('Patch', { slug: 'renamed' }, 200);
  assert.deepEqual(renamed.album.photos.map((p) => p.id), ['p1', 'p0']);
  assert.equal(renamed.album.hasPassword, owner);
  assert.deepEqual((await call('Patch', { photos: [] }, 200, 'renamed')).album.photos, []);
  assert.equal(db.prepare("SELECT cover_photo_id FROM gallery_albums WHERE slug='renamed'").get().cover_photo_id, null);
  db.close();
  console.log(role, 'passed sizes', sizes.join(', '), 'validation, rollback, rename and clearing. Peak parameters:', peak);
}
