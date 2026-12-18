import { adminAuthError, requireAuth0User } from '../../../../_lib/admin';
import { saveAlbum } from '../../../../_lib/albumSave';
import { ownedAlbumWithPhotos } from '../../../../_lib/embed';
import { json, type GalleryEnv } from '../../../../_lib/gallery';

type Env = GalleryEnv & {
  AUTH0_AUDIENCE?: string;
  AUTH0_DOMAIN?: string;
};

export const onRequestGet: PagesFunction<Env> = async ({ env, params, request }) => {
  try {
    const identity = await requireAuth0User(request, env);
    const album = await ownedAlbumWithPhotos(env, String(params.slug), identity.sub);
    if (!album) return json({ error: 'album not found' }, { status: 404 });
    return json({ album, photos: album.photos });
  } catch (error) {
    return adminAuthError(error);
  }
};

export const onRequestPatch: PagesFunction<Env> = async ({ env, params, request }) => {
  try {
    const identity = await requireAuth0User(request, env);
    return await saveAlbum(env, request, identity, 'account', String(params.slug));
  } catch (error) {
    return adminAuthError(error);
  }
};

export const onRequestDelete: PagesFunction<Env> = async ({ env, params, request }) => {
  try {
    const identity = await requireAuth0User(request, env);
    await env.GALLERY_DB.prepare('DELETE FROM gallery_albums WHERE slug = ? AND owner_sub = ?')
      .bind(String(params.slug), identity.sub)
      .run();
    return json({ ok: true });
  } catch (error) {
    return adminAuthError(error);
  }
};
