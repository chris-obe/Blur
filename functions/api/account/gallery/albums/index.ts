import { adminAuthError, requireAuth0User } from '../../../../_lib/admin';
import { saveAlbum } from '../../../../_lib/albumSave';
import { ownedAlbumsWithPhotos, type GalleryAlbumRow } from '../../../../_lib/embed';
import { json, type GalleryEnv } from '../../../../_lib/gallery';

type Env = GalleryEnv & {
  AUTH0_AUDIENCE?: string;
  AUTH0_DOMAIN?: string;
};

export const onRequestGet: PagesFunction<Env> = async ({ env, request }) => {
  try {
    const identity = await requireAuth0User(request, env);
    const rows = await env.GALLERY_DB.prepare('SELECT * FROM gallery_albums WHERE owner_sub = ? ORDER BY updated_at DESC')
      .bind(identity.sub)
      .all<GalleryAlbumRow>();
    return json({ albums: await ownedAlbumsWithPhotos(env, rows.results ?? [], identity.sub) });
  } catch (error) {
    return adminAuthError(error);
  }
};

export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  try {
    const identity = await requireAuth0User(request, env);
    return await saveAlbum(env, request, identity, 'account');
  } catch (error) {
    return adminAuthError(error);
  }
};
