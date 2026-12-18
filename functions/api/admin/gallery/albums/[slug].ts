import { adminAuthError, requireAdmin } from '../../../../_lib/admin';
import { saveAlbum } from '../../../../_lib/albumSave';
import { json, type GalleryEnv } from '../../../../_lib/gallery';

type Env = GalleryEnv & {
  AUTH0_AUDIENCE?: string;
  AUTH0_DOMAIN?: string;
  ADMIN_API_OPEN?: string;
  ADMIN_API_TOKEN?: string;
};

export const onRequestPatch: PagesFunction<Env> = async ({ env, params, request }) => {
  try {
    const identity = await requireAdmin(request, env, ['admin:access']);
    return await saveAlbum(env, request, identity, 'admin', String(params.slug));
  } catch (error) {
    return adminAuthError(error);
  }
};

export const onRequestDelete: PagesFunction<Env> = async ({ env, params, request }) => {
  try {
    await requireAdmin(request, env, ['admin:access']);
  } catch (error) {
    return adminAuthError(error);
  }

  await env.GALLERY_DB.prepare('DELETE FROM gallery_albums WHERE slug = ?').bind(String(params.slug)).run();
  return json({ ok: true });
};
