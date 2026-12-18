import { useAuth0 } from '@auth0/auth0-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Send } from 'lucide-react';
import { userTokenParams } from '../../auth/config';
import {
  ApiError,
  getAccountGalleryAlbum,
  getPublicEmbedTemplate,
  publishAccountGalleryPhoto,
  updateAccountGalleryAlbum,
  uploadAccountGalleryPhoto,
  type EmbedTemplate,
  type GalleryAlbum,
  type GalleryAlbumPhotoVisibility,
  type GalleryAlbumStatus,
} from '../../lib/galleryApi';
import { suggestGalleryMetadata, type GalleryMetadataSuggestion } from '../../lib/galleryMetadata';
import {
  GALLERY_UPLOAD_MAX_BYTES,
  GALLERY_UPLOAD_MAX_LONG_EDGE,
  processGalleryUploadImage,
} from '../../lib/imageProcessing';
import { DEFAULT_SUBJECT_DISTANCE_PRESET_ID } from '../../lib/subjectDistance';
import type { GalleryItem, ViewEntry } from '../../lib/types';
import { usePublicGalleryPhotos } from '../../hooks/usePublicGalleryPhotos';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useCatalog } from '../../store/CatalogProvider';
import { useGalleryAlbumQuery } from '../../hooks/queries';
import { CachedAccountImage } from './CachedAccountImage';
import { EmbedCodeDialog } from '../embed/EmbedCodeDialog';
import { normalizedFormatId } from './metadata/photoMetadataModel';
import { PhotoLightbox } from '../lightbox/PhotoLightbox';
import { Button } from '../ui/Button';
import { GallerySurface } from './GallerySurface';
import { LightboxInfo } from './LightboxInfo';
import { UploadBox } from './UploadBox';

type EmbedRequest =
  | { mode: 'selection'; photoIds: string[]; albumSlug?: string; albumTitle?: string }
  | { mode: 'album'; albumSlug: string; albumTitle: string };

interface UploadPreviewState {
  entry: ViewEntry;
  file: File;
  metadata: GalleryMetadataSuggestion;
}

interface GalleryPageProps {
  albumSlug?: string;
  closePath?: string;
}

export function GalleryPage({ albumSlug, closePath = '/gallery' }: GalleryPageProps = {}) {
  const navigate = useNavigate();
  const { photoId: initialPhotoId } = useParams();
  const { getAccessTokenSilently, isAuthenticated, loginWithRedirect, user } = useAuth0();
  const { cameras, lenses } = useCatalog();
  const publicGallery = usePublicGalleryPhotos({ enabled: !albumSlug, incremental: true });
  const ownerKey = user?.sub ?? null;
  const [busy, setBusy] = useState(false);
  const [ownerAlbum, setOwnerAlbum] = useState<GalleryAlbum | null>(null);
  const [ownerAccessToken, setOwnerAccessToken] = useState<string | null>(null);
  const [ownerBusy, setOwnerBusy] = useState(false);
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<Set<string>>(new Set());
  const [selectionAnchorId, setSelectionAnchorId] = useState<string | null>(null);
  const [embedTemplate, setEmbedTemplate] = useState<EmbedTemplate | null>(null);
  const [embedRequest, setEmbedRequest] = useState<EmbedRequest | null>(null);
  const [albumPassword, setAlbumPassword] = useState('');
  const [albumPasswordAttempt, setAlbumPasswordAttempt] = useState<{ value: string; nonce: number } | null>(null);
  const albumQuery = useGalleryAlbumQuery(albumSlug, albumPasswordAttempt);
  const album = albumQuery.data?.album;
  const albumError = albumQuery.error;
  const albumPasswordRequired = albumError instanceof ApiError &&
    !!(albumError.body as { requiresPassword?: boolean } | null)?.requiresPassword;
  const albumPasswordMessage = albumPasswordAttempt && albumPasswordAttempt.value === albumPassword.trim()
    ? albumError?.message : '';
  const [uploadPreview, setUploadPreview] = useState<UploadPreviewState | null>(null);
  const [uploadError, setUploadError] = useState('');
  const [uploadPublishLabel, setUploadPublishLabel] = useState('');
  const objectUrl = useRef<string | null>(null);

  const loadOwnerAlbum = useCallback(async () => {
    if (!albumSlug || !isAuthenticated) {
      setOwnerAlbum(null);
      setOwnerAccessToken(null);
      return null;
    }

    const token = await getAccessTokenSilently({ authorizationParams: userTokenParams });
    const data = await getAccountGalleryAlbum(albumSlug, token);
    setOwnerAccessToken(token);
    setOwnerAlbum(data.album);
    return data.album;
  }, [albumSlug, getAccessTokenSilently, isAuthenticated]);

  useEffect(() => {
    let cancelled = false;
    if (!albumSlug || !isAuthenticated) {
      setOwnerAlbum(null);
      setOwnerAccessToken(null);
      return;
    }

    loadOwnerAlbum().catch(() => {
      if (!cancelled) {
        setOwnerAlbum(null);
        setOwnerAccessToken(null);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [albumSlug, isAuthenticated, loadOwnerAlbum]);

  useEffect(() => {
    let cancelled = false;
    getPublicEmbedTemplate()
      .then((template) => {
        if (!cancelled) setEmbedTemplate(template);
      })
      .catch(() => {
        if (!cancelled) setEmbedTemplate(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const revokeUploadPreview = () => {
    if (objectUrl.current) {
      URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    }
  };

  useEffect(() => revokeUploadPreview, []);

  const activeAlbum = ownerAlbum ?? album;
  const displayItems: GalleryItem[] = albumSlug
    ? ownerAlbum?.photos ?? albumQuery.data?.photos ?? []
    : publicGallery.photos;
  const activePhoto = initialPhotoId ? displayItems.find((item) => item.id === initialPhotoId) : null;
  useDocumentTitle(albumSlug
    ? ['Albums', activeAlbum?.title ?? (albumPasswordRequired ? 'Protected album' : null), activePhoto?.title]
    : ['Gallery', activePhoto?.title]);
  const isOwnerAlbum = !!ownerAlbum;
  const selectedAlbumPhotos = useMemo(
    () => (ownerAlbum?.photos ?? []).filter((photo) => selectedPhotoIds.has(photo.id)),
    [ownerAlbum, selectedPhotoIds],
  );
  const selectedVisibleCount = selectedAlbumPhotos.filter((photo) => photo.visibility === 'visible').length;
  const selectedEmbeddableCount = ownerAlbum && ownerAlbum.status === 'published' && !ownerAlbum.hasPassword
    ? selectedVisibleCount
    : 0;
  const embedReady = !!embedTemplate;

  const onFile = async (file: File) => {
    setBusy(true);
    try {
      const metadata = await suggestGalleryMetadata(file, cameras, lenses);
      revokeUploadPreview();
      const preview = URL.createObjectURL(file);
      objectUrl.current = preview;
      setUploadPreview({
        file,
        metadata,
        entry: {
          id: 'upload',
          title: file.name,
          metaLine: `${metadata.camera} · ${metadata.lens} · shot f/${metadata.aperture}`,
          src: preview,
          camera: metadata.camera,
          lens: metadata.lens,
          formatId: metadata.formatId,
          format: metadata.format,
          focal: metadata.focal,
          aperture: metadata.aperture,
          shutterSpeed: metadata.shutterSpeed,
          iso: metadata.iso,
          capturedAt: metadata.capturedAt,
          subjectPreset: undefined,
          subjectWidthM: undefined,
          guessed: metadata.source.exif.guessedFormat && metadata.cameraConfidence === 'none',
          morph: false,
        },
      });
      setUploadError('');
    } finally {
      setBusy(false);
    }
  };

  const uploadAndSubmitPreview = async () => {
    if (!uploadPreview) return;
    if (!isAuthenticated) {
      await loginWithRedirect({ appState: { returnTo: window.location.pathname } });
      return;
    }

    setBusy(true);
    setUploadError('');
    setUploadPublishLabel('Preparing image');
    try {
      const token = await getAccessTokenSilently({ authorizationParams: userTokenParams });
      const processed = await processGalleryUploadImage(uploadPreview.file, (progress) => setUploadPublishLabel(progress.label));
      const { metadata } = uploadPreview;
      const form = new FormData();
      form.set('id', `photo-${crypto.randomUUID()}`);
      form.set('file', processed.file);
      if (processed.thumbFile) form.set('thumb', processed.thumbFile);
      form.set('title', metadata.title || uploadPreview.file.name);
      form.set('camera', metadata.camera);
      form.set('cameraCatalogId', metadata.cameraCatalogId ?? '');
      form.set('lens', metadata.lens);
      form.set('lensCatalogId', metadata.lensCatalogId ?? '');
      form.set('formatId', normalizedFormatId(metadata.formatId));
      form.set('focal', String(metadata.focal));
      form.set('aperture', String(metadata.aperture));
      form.set('subjectPreset', DEFAULT_SUBJECT_DISTANCE_PRESET_ID);
      form.set('shutterSpeed', metadata.shutterSpeed ?? '');
      form.set('iso', metadata.iso != null ? String(metadata.iso) : '');
      form.set('capturedAt', metadata.capturedAt ?? '');
      form.set('width', String(processed.width));
      form.set('height', String(processed.height));
      form.set('metadataSource', JSON.stringify({
        ...metadata.source,
        processing: {
          originalBytes: processed.originalBytes,
          processedBytes: processed.processedBytes,
          width: processed.width,
          height: processed.height,
          contentType: processed.contentType,
          maxLongEdge: GALLERY_UPLOAD_MAX_LONG_EDGE,
          maxBytes: GALLERY_UPLOAD_MAX_BYTES,
        },
      }));

      setUploadPublishLabel('Uploading');
      const uploaded = await uploadAccountGalleryPhoto(form, token);
      setUploadPublishLabel('Submitting');
      await publishAccountGalleryPhoto(uploaded.id, token);
      setUploadPreview(null);
      revokeUploadPreview();
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : 'Could not submit this photo.');
    } finally {
      setBusy(false);
      setUploadPublishLabel('');
    }
  };

  const updateOwnerAlbumStatus = async (status: GalleryAlbumStatus) => {
    if (!ownerAlbum || ownerBusy) return;
    setOwnerBusy(true);
    try {
      const token = ownerAccessToken ?? await getAccessTokenSilently({ authorizationParams: userTokenParams });
      setOwnerAccessToken(token);
      const updated = await updateAccountGalleryAlbum(ownerAlbum.slug, { status }, token);
      setOwnerAlbum(updated);
    } finally {
      setOwnerBusy(false);
    }
  };

  const updateSelectedVisibility = async (visibility: GalleryAlbumPhotoVisibility) => {
    if (!ownerAlbum || ownerBusy || selectedPhotoIds.size === 0) return;
    setOwnerBusy(true);
    try {
      const token = ownerAccessToken ?? await getAccessTokenSilently({ authorizationParams: userTokenParams });
      setOwnerAccessToken(token);
      const updated = await updateAccountGalleryAlbum(ownerAlbum.slug, {
        photos: ownerAlbum.photos.map((photo) => ({
          photoId: photo.photoId,
          caption: photo.caption ?? null,
          visibility: selectedPhotoIds.has(photo.id) ? visibility : photo.visibility,
        })),
      }, token);
      setOwnerAlbum(updated);
      setSelectedPhotoIds(new Set());
      setSelectionAnchorId(null);
    } finally {
      setOwnerBusy(false);
    }
  };

  const reloadOwner = async () => {
    if (!ownerAlbum || ownerBusy) return;
    setOwnerBusy(true);
    try {
      await loadOwnerAlbum();
    } finally {
      setOwnerBusy(false);
    }
  };

  const canShowGallery = !albumSlug || !albumPasswordRequired || !!activeAlbum;
  const loading = albumSlug ? !ownerAlbum && albumQuery.isPending : publicGallery.loading;
  const failed = albumSlug ? !ownerAlbum && albumQuery.isError : !!publicGallery.error;
  const missingAlbum = albumSlug && albumError instanceof ApiError && albumError.status === 404;
  const missingPhoto = initialPhotoId && !activePhoto && !failed && !loading;
  const collection = albumSlug ? 'album' : 'gallery';
  let status: string | null = null;
  if (missingAlbum && failed) status = 'Album not found.';
  else if (failed) status = displayItems.length ? 'Could not load all photos.' : `Could not load the ${collection}.`;
  else if (loading && initialPhotoId && !activePhoto) status = 'Finding photo…';
  else if (loading) status = displayItems.length ? 'Loading more photos…' : `Loading ${collection}…`;
  else if (missingPhoto) status = 'Photo not found in this collection.';
  const protectedLabel = activeAlbum
    ? activeAlbum.hasPassword ? 'Protected album' : isOwnerAlbum ? 'Your album' : 'Album'
    : undefined;

  return (
    <div className="flex min-h-0 flex-col">
      {albumSlug && albumPasswordRequired && !activeAlbum && (
        <section className="border-b border-line px-6 py-8">
          <form
            className="max-w-md space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (albumPassword.trim()) setAlbumPasswordAttempt({ value: albumPassword.trim(), nonce: Date.now() });
            }}
          >
            <div>
              <div className="label mb-2">Protected album</div>
              <h2 className="text-2xl font-bold tracking-tight">Enter album password</h2>
              <p className="mt-2 text-sm text-muted">
                This shared album is public, but it requires a password before the photos can load.
              </p>
            </div>
            <label className="block">
              <span className="label mb-2 block">Password</span>
              <input
                type="password"
                value={albumPassword}
                onChange={(event) => setAlbumPassword(event.target.value)}
                className="h-10 w-full border border-line bg-transparent px-3 text-sm outline-none focus:border-line-strong"
              />
            </label>
            {albumPasswordMessage && <div role="alert" className="text-xs text-muted">{albumPasswordMessage}</div>}
            <Button
              variant="solid"
              type="submit"
              disabled={!albumPassword.trim()}
            >
              Unlock album
            </Button>
          </form>
        </section>
      )}

      {canShowGallery && (
        <GallerySurface
          items={displayItems}
          title={activeAlbum?.title}
          description={activeAlbum?.description}
          ownerName={!isOwnerAlbum ? activeAlbum?.ownerName : undefined}
          protectedLabel={protectedLabel}
          enableReactions={!albumSlug}
          uploadSlot={!albumSlug ? <UploadBox onFile={onFile} busy={busy} /> : undefined}
          initialPhotoId={initialPhotoId}
          statusSlot={status && (
            <div role={failed || missingPhoto ? 'alert' : 'status'} className="flex flex-wrap items-center gap-3 border-b border-line px-6 py-4 text-sm">
              {status}
              {failed && !missingAlbum && (
                <Button onClick={() => void (albumSlug ? albumQuery.refetch() : publicGallery.reload())}>Retry</Button>
              )}
              {missingPhoto && <Button onClick={() => navigate(closePath, { replace: true })}>Back to {collection}</Button>}
              {missingAlbum && <Button onClick={() => navigate('/gallery')}>Open gallery</Button>}
            </div>
          )}
          emptyMessage={`No photos in this ${collection} yet.`}
          onOpenPhoto={(item) => navigate(`${closePath}/photo/${encodeURIComponent(item.id)}`, {
            replace: !!initialPhotoId,
          })}
          onClosePhoto={() => navigate(closePath, { replace: true })}
          selection={isOwnerAlbum ? {
            selectedIds: selectedPhotoIds,
            anchorId: selectionAnchorId,
            onChange: (ids, anchorId) => {
              setSelectedPhotoIds(ids);
              setSelectionAnchorId(anchorId);
            },
            primaryActionLabel: 'Show in public album',
            secondaryActionLabel: 'Hide from public album',
            selectedSecondaryCount: selectedVisibleCount,
            selectedEmbeddableCount,
            embedReady,
            embedSelectedLabel: selectedPhotoIds.size > 0 && selectedEmbeddableCount === 0
              ? 'Only visible photos in a public album can be embedded'
              : 'Embed selected',
            onPrimaryAction: () => void updateSelectedVisibility('visible'),
            onSecondaryAction: () => void updateSelectedVisibility('hidden'),
            onEmbedSelected: () => {
              if (!ownerAlbum) return;
              const photoIds = selectedAlbumPhotos.filter((photo) => photo.visibility === 'visible').map((photo) => photo.id);
              if (photoIds.length === 0) return;
              setEmbedRequest({
                mode: 'selection',
                photoIds,
                albumSlug: ownerAlbum.slug,
                albumTitle: ownerAlbum.title,
              });
            },
          } : undefined}
          ownerControls={ownerAlbum ? {
            visibility: {
              value: ownerAlbum.status,
              busy: ownerBusy,
              onChange: (status) => void updateOwnerAlbumStatus(status),
            },
            mode: {
              value: 'view',
              onView: () => undefined,
              onEdit: () => navigate(`/albums/${encodeURIComponent(ownerAlbum.slug)}?mode=edit`),
            },
            canEmbedAlbum: embedReady && ownerAlbum.status === 'published' && !ownerAlbum.hasPassword,
            embedAlbumDisabledReason: ownerAlbum.hasPassword
              ? 'Password-protected albums are not embeddable'
              : ownerAlbum.status === 'published'
                ? 'Embed settings are still loading'
                : 'Make the album public to embed it',
            onEmbedAlbum: () => setEmbedRequest({ mode: 'album', albumSlug: ownerAlbum.slug, albumTitle: ownerAlbum.title }),
            onReload: () => void reloadOwner(),
            onAdd: () => navigate(`/albums/${encodeURIComponent(ownerAlbum.slug)}?mode=edit`),
            addLabel: 'Upload',
          } : undefined}
          renderImage={ownerAlbum ? (item, className, context) => (
            <CachedAccountImage
              photo={item}
              accessToken={ownerAccessToken}
              ownerKey={ownerKey}
              className={className}
              alt={item.title}
              size={context === 'card' ? 'thumb' : 'full'}
            />
          ) : undefined}
        />
      )}

      {uploadPreview && (
        <PhotoLightbox
          entries={[uploadPreview.entry]}
          index={0}
          onIndex={() => undefined}
          onClose={() => {
            setUploadPreview(null);
            setUploadError('');
            revokeUploadPreview();
          }}
          renderInfo={(entry) => (
            <LightboxInfo
              entry={entry}
              enableReactions={false}
              footerActions={(
                <div className="space-y-2">
                  {uploadError && <div className="border border-line bg-faint px-3 py-2 text-xs text-muted">{uploadError}</div>}
                  <Button variant="solid" className="w-full" onClick={() => void uploadAndSubmitPreview()} disabled={busy}>
                    <Send size={14} strokeWidth={1.5} />
                    {busy ? uploadPublishLabel || 'Submitting' : isAuthenticated ? 'Upload & submit to gallery' : 'Sign in to submit'}
                  </Button>
                  <div className="text-[11px] leading-relaxed text-muted">
                    Submits this photo to the public gallery queue. If approved, it can be viewed by anyone visiting blur.
                  </div>
                </div>
              )}
            />
          )}
        />
      )}

      {embedTemplate && embedRequest && (
        <EmbedCodeDialog
          mode={embedRequest.mode}
          template={embedTemplate}
          onClose={() => setEmbedRequest(null)}
          albumSlug={embedRequest.mode === 'album' ? embedRequest.albumSlug : embedRequest.albumSlug}
          albumTitle={embedRequest.mode === 'album' ? embedRequest.albumTitle : embedRequest.albumTitle}
          photoIds={embedRequest.mode === 'selection' ? embedRequest.photoIds : undefined}
        />
      )}
    </div>
  );
}
