import type { AdminIdentity } from './admin';
import {
  adminAlbumWithPhotos, cleanAlbumSlug, hashAlbumPassword, normalizeAlbumStatus,
  ownedAlbumWithPhotos, ownerNameForIdentity, type GalleryAlbumPhotoInput, type GalleryAlbumRow,
} from './embed';
import { json, type GalleryEnv } from './gallery';

function invalid(message: string): never {
  throw Object.assign(new Error(message), { statusCode: 400 });
}

function parsePhotos(value: unknown): GalleryAlbumPhotoInput[] {
  if (!Array.isArray(value)) invalid('album photos must be an array');
  const seen = new Set<string>();
  return value.map((item) => {
    const photo = typeof item === 'string' ? { photoId: item } : item;
    const photoId = typeof photo?.photoId === 'string' ? photo.photoId.trim() : '';
    if (!photoId || seen.has(photoId)) invalid('invalid or duplicate album photo');
    seen.add(photoId);
    if (photo.caption != null && typeof photo.caption !== 'string') invalid('invalid photo caption');
    const visibility = photo.visibility ?? 'visible';
    if (visibility !== 'visible' && visibility !== 'hidden') invalid('invalid photo visibility');
    return { photoId, caption: photo.caption?.trim() || null, visibility };
  });
}

export async function saveAlbum(
  env: GalleryEnv,
  request: Request,
  identity: AdminIdentity,
  scope: 'account' | 'admin',
  originalSlug?: string,
) {
  const db = env.GALLERY_DB;
  const owner = scope === 'account';
  const current = originalSlug === undefined ? null : await db.prepare(
    'SELECT * FROM gallery_albums WHERE slug = ?' + (owner ? ' AND owner_sub = ?' : ''),
  ).bind(originalSlug, ...(owner ? [identity.sub] : [])).first<GalleryAlbumRow>();
  if (originalSlug !== undefined && !current) return json({ error: 'album not found' }, { status: 404 });

  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  if (!body || typeof body !== 'object' || Array.isArray(body)) invalid('invalid album body');
  if ('photos' in body && 'photoIds' in body) invalid('supply photos or photoIds, not both');
  const photos = 'photos' in body ? parsePhotos(body.photos)
    : 'photoIds' in body ? parsePhotos(body.photoIds) : undefined;
  const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim() : current?.title ?? 'Untitled album';
  const description = typeof body.description === 'string' ? body.description.trim() : current?.description ?? '';
  const slug = current && body.slug == null ? current.slug : cleanAlbumSlug(body.slug, current?.title ?? title);
  if (!slug) invalid('album slug is required');
  if (slug !== current?.slug && await db.prepare('SELECT slug FROM gallery_albums WHERE slug = ?').bind(slug).first()) {
    return json({ error: 'album slug already exists' }, { status: 409 });
  }

  let cover = current?.cover_photo_id ?? null;
  if ('coverPhotoId' in body) {
    if (body.coverPhotoId != null && typeof body.coverPhotoId !== 'string') invalid('invalid album cover');
    cover = body.coverPhotoId?.trim() || null;
    if (cover && !(photos ?? []).some((photo) => photo.photoId === cover)) {
      if (photos || !current || !await db.prepare(
        'SELECT 1 FROM gallery_album_photos WHERE album_slug = ? AND photo_id = ?',
      ).bind(current.slug, cover).first()) invalid('cover must belong to album');
    }
  } else if (photos && !photos.some((photo) => photo.photoId === cover)) {
    cover = null;
  }

  // A JSON array keeps parameter count independent of album size. Account
  // photos need ownership, while admin selections require gallery approval.
  const eligible = owner ? 'submitted_by = ?' : "gallery_status = 'approved'";
  const ownerBinds = owner ? [identity.sub] : [];
  const ids = photos?.map((photo) => photo.photoId) ?? (cover && 'coverPhotoId' in body ? [cover] : []);
  if (ids.length) {
    const result = await db.prepare(
      `SELECT COUNT(*) AS total FROM gallery_photos
       WHERE id IN (SELECT value FROM json_each(?)) AND ${eligible}`,
    ).bind(JSON.stringify(ids), ...ownerBinds).first<{ total: number }>();
    if (result?.total !== ids.length) invalid('one or more album photos are unavailable');
  }

  const status = normalizeAlbumStatus(body.status, current?.status);
  const now = new Date().toISOString();
  const published = status === 'published' ? current?.published_at ?? now : null;
  if (owner && body.albumPassword != null && typeof body.albumPassword !== 'string') invalid('invalid album password');
  const password = owner && 'albumPassword' in body
    ? await hashAlbumPassword(String(body.albumPassword ?? '').trim())
    : { hash: current?.password_hash, salt: current?.password_salt };
  const ownerName = owner ? ownerNameForIdentity(identity) : current?.owner_name ?? '';
  const writes: D1PreparedStatement[] = [];
  if (!current) {
    writes.push(db.prepare(
      `INSERT INTO gallery_albums (slug, title, description, status, owner_sub, owner_name, cover_photo_id,
         password_hash, password_salt, created_at, updated_at, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(slug, title, description, status, identity.sub, ownerName, cover,
      password?.hash ?? null, password?.salt ?? null, now, now, published));
  }

  // Guard every patch statement against a concurrent change or reassignment.
  // Rename last so ON UPDATE CASCADE carries the complete membership along.
  const match = 'slug = ? AND updated_at = ?' + (owner ? ' AND owner_sub = ?' : '');
  const matchBinds = [current?.slug ?? slug, current?.updated_at ?? now, ...ownerBinds];
  if (current && photos) {
    writes.push(db.prepare(
      `DELETE FROM gallery_album_photos WHERE album_slug IN (SELECT slug FROM gallery_albums WHERE ${match})`,
    ).bind(...matchBinds));
  }
  if (photos?.length) {
    // Recheck eligibility inside the batch. A lost match yields NULL for
    // photo_id, so the NOT NULL constraint rolls back the entire save.
    writes.push(db.prepare(
      `INSERT INTO gallery_album_photos (album_slug, photo_id, sort_order, caption, visibility, created_at, updated_at)
       SELECT a.slug, (SELECT id FROM gallery_photos WHERE id = json_extract(p.value, '$.photoId') AND ${eligible}),
              p.key, json_extract(p.value, '$.caption'), json_extract(p.value, '$.visibility'), ?, ?
       FROM (SELECT slug FROM gallery_albums WHERE ${match}) a CROSS JOIN json_each(?) p`,
    ).bind(...ownerBinds, now, now, ...matchBinds, JSON.stringify(photos)));
  }
  if (current) {
    writes.push(db.prepare(
      `UPDATE gallery_albums SET slug = ?, title = ?, description = ?, status = ?, owner_name = ?, cover_photo_id = ?,
         password_hash = ?, password_salt = ?, updated_at = ?, published_at = ? WHERE ${match}`,
    ).bind(slug, title, description, status, ownerName, cover, password?.hash ?? null,
      password?.salt ?? null, now, published, ...matchBinds));
  }
  const results = await db.batch(writes);
  if (current && !results[results.length - 1].meta.changes) {
    return json({ error: 'album changed during save' }, { status: 409 });
  }
  if (owner) return json({ album: await ownedAlbumWithPhotos(env, slug, identity.sub) }, { status: current ? 200 : 201 });
  const row = await db.prepare('SELECT * FROM gallery_albums WHERE slug = ?').bind(slug).first<GalleryAlbumRow>();
  return json({ album: row ? await adminAlbumWithPhotos(env, row) : null }, { status: current ? 200 : 201 });
}
