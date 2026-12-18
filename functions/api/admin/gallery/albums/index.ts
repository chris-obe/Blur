import { adminAuthError, requireAdmin } from '../../../../_lib/admin';
import { saveAlbum } from '../../../../_lib/albumSave';
import { adminAlbumsWithPhotos, type GalleryAlbumRow } from '../../../../_lib/embed';
import { json, type GalleryEnv } from '../../../../_lib/gallery';

type Env = GalleryEnv & {
  AUTH0_AUDIENCE?: string;
  AUTH0_DOMAIN?: string;
  ADMIN_API_OPEN?: string;
  ADMIN_API_TOKEN?: string;
};

export const onRequestGet: PagesFunction<Env> = async ({ env, request }) => {
  try {
    await requireAdmin(request, env, ['admin:access']);
  } catch (error) {
    return adminAuthError(error);
  }

  const rows = await env.GALLERY_DB.prepare('SELECT * FROM gallery_albums ORDER BY updated_at DESC').all<GalleryAlbumRow>();
  return json({ albums: await adminAlbumsWithPhotos(env, rows.results ?? []) });
};

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  try {
    const identity = await requireAdmin(request, env, ['admin:access']);
    return await saveAlbum(env, request, identity, 'admin');
  } catch (error) {
    return adminAuthError(error);
  }
};
