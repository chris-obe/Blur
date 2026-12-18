import {
  useCallback,
  useEffect,
  lazy,
  useMemo,
  useRef,
  useState,
  Suspense,
  type CSSProperties,
  type Dispatch,
  type ReactNode,
  type RefObject,
  type SetStateAction,
} from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Eye, FolderOpen, Grid3X3, ImagePlus, Plus, Rows3, Save, Send, Settings2, X } from 'lucide-react';
import { userTokenParams } from '../../auth/config';
import {
  createAccountGalleryAlbum,
  getPublicEmbedTemplate,
  listAccountGalleryAlbums,
  listAccountGalleryPhotos,
  publishAccountGalleryPhoto,
  unpublishAccountGalleryPhoto,
  updateAccountGalleryAlbum,
  updateAccountGalleryPhoto,
  uploadAccountGalleryPhoto,
  type AdminGalleryPhoto,
  type GalleryAlbumPhotoVisibility,
  type EmbedTemplate,
  type GalleryAlbum,
} from '../../lib/galleryApi';
import {
  missingThumbnailPhotos,
  regenerateAccountThumbnails,
  type ThumbnailRegenerationProgress,
} from '../../lib/galleryThumbnails';
import { useCachedAccountImageUrls, usePruneCachedAccountImages } from '../../lib/accountImageCache';
import { suggestGalleryMetadata } from '../../lib/galleryMetadata';
import {
  GALLERY_UPLOAD_MAX_BYTES,
  GALLERY_UPLOAD_MAX_LONG_EDGE,
  processGalleryUploadImage,
  type ImageProcessingProgress,
} from '../../lib/imageProcessing';
import { DEFAULT_SUBJECT_DISTANCE_PRESET_ID } from '../../lib/subjectDistance';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { useCatalog } from '../../store/CatalogProvider';
import { GallerySurface } from '../gallery/GallerySurface';
import {
  metadataRowFromPhoto,
  normalizedFormatId,
  type PhotoMetadataCatalog,
  type PhotoMetadataRow,
} from '../gallery/metadata/photoMetadataModel';
import { EmbedCodeDialog } from '../embed/EmbedCodeDialog';
import { PhotoLightbox } from '../lightbox/PhotoLightbox';
import { Button } from '../ui/Button';
import { ErrorBanner } from '../ui/ErrorBanner';
import { Modal } from '../ui/Modal';
import { AccountLightboxInfo } from './AccountLightboxInfo';
import { AccountPhotoImage } from './AccountPhotoImage';
import { ActionIconButton, AlbumActionBar, SelectionPill } from './AlbumActionBar';
import { confirmAlbumExit, useAlbumExit } from './albumExit';
import { AlbumCard } from './AlbumCard';
import { AlbumDetailRail } from './AlbumDetailRail';
import { AlbumDropZone, UploadProgress } from './AlbumDropZone';
import { AlbumEditWorkspace } from './AlbumEditWorkspace';
import { AlbumNav } from './AlbumNav';
import { AlbumOptionsRail } from './AlbumOptionsRail';
import { AlbumPreferencesPanel } from './AlbumPreferencesPanel';
import {
  EMPTY_ALBUM,
  addPhotosToAlbumDraft,
  albumPayload,
  albumPhotoView,
  draftFromAlbum,
  mergePhotos,
  photoDraftChanged,
  photoUpdatePayload,
  readAlbumPreferences,
  replaceAlbum,
  toggleSetValue,
  updatePhotoSelection,
  writeAlbumPreferences,
  type AlbumDefaultMode,
  type AlbumDisplayPreferences,
  type AlbumDraft,
  type AlbumEditSurface,
  type AlbumPhotoView,
  type PhotoDraft,
} from './albumModel';

const PhotoMetadataGrid = lazy(() => import('../gallery/metadata/PhotoMetadataGrid').then((module) => ({ default: module.PhotoMetadataGrid })));

interface Props {
  mode: 'page' | 'settings';
  routeAlbumSlug?: string;
}


type EmbedRequest =
  | { mode: 'photo'; photo: { id: string; title: string }; albumSlug?: string }
  | { mode: 'selection'; photoIds: string[]; albumSlug?: string; albumTitle?: string }
  | { mode: 'album'; albumSlug: string; albumTitle: string };

interface PublicGallerySubmissionRequest {
  ids: string[];
  label: string;
}

export function AccountAlbumsManager(props: Props) {
  const { user, isAuthenticated } = useAuth0();
  return <OwnerAlbums key={isAuthenticated ? user?.sub : 'signed-out'} {...props} />;
}

function OwnerAlbums({ mode, routeAlbumSlug }: Props) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { getAccessTokenSilently, isAuthenticated, loginWithRedirect, user } = useAuth0();
  const { cameras, lenses } = useCatalog();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const ownerKey = user?.sub ?? null;
  const isNewRoute = mode === 'page' && routeAlbumSlug === 'new';
  const [albums, setAlbums] = useState<GalleryAlbum[]>([]);
  const [photos, setPhotos] = useState<AdminGalleryPhoto[]>([]);
  const [selectedAlbumSlug, setSelectedAlbumSlug] = useState('');
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<Set<string>>(new Set());
  const [selectionAnchorId, setSelectionAnchorId] = useState<string | null>(null);
  const [albumDraft, setAlbumDraft] = useState<AlbumDraft>(EMPTY_ALBUM);
  const [photoDrafts, setPhotoDrafts] = useState<Record<string, PhotoDraft>>({});
  const [pageSurface, setPageSurface] = useState<'albums' | 'all'>(() => {
    if (typeof window === 'undefined') return 'albums';
    return window.localStorage.getItem('blur.albumPageSurface') === 'all' ? 'all' : 'albums';
  });
  const [preferences, setPreferences] = useState<AlbumDisplayPreferences>(readAlbumPreferences);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [viewPhotoId, setViewPhotoId] = useState<string | null>(null);
  const [embedTemplate, setEmbedTemplate] = useState<EmbedTemplate | null>(null);
  const [embedRequest, setEmbedRequest] = useState<EmbedRequest | null>(null);
  const [publicGallerySubmission, setPublicGallerySubmission] = useState<PublicGallerySubmissionRequest | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<ImageProcessingProgress | null>(null);
  const [thumbnailProgress, setThumbnailProgress] = useState<ThumbnailRegenerationProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedAlbum = albums.find((album) => album.slug === selectedAlbumSlug) ?? null;
  const photosById = useMemo(() => new Map(photos.map((photo) => [photo.id, photo])), [photos]);
  const albumDraftPhotoIds = useMemo(() => new Set(albumDraft.photos.map((photo) => photo.photoId)), [albumDraft.photos]);
  const modeParam = searchParams.get('mode');
  const detailMode: AlbumDefaultMode = modeParam === 'edit' || (!modeParam && preferences.defaultAlbumMode === 'edit') || isNewRoute ? 'edit' : 'view';
  useDocumentTitle(mode === 'page' ? ['Albums', selectedAlbum?.title ?? (isNewRoute ? 'New album' : null)] : ['Settings', 'Albums']);
  const albumPhotos = useMemo(
    () => albumDraft.photos
      .map((item, index) => {
        const photo = photosById.get(item.photoId);
        return photo ? albumPhotoView(photo, item, index) : null;
      })
      .filter((photo): photo is AlbumPhotoView => photo != null),
    [albumDraft.photos, photosById],
  );
  const availablePhotos = useMemo(
    () => photos.filter((photo) => !albumDraftPhotoIds.has(photo.id)),
    [albumDraftPhotoIds, photos],
  );
  const lightboxPhotos = useMemo(() => {
    if (selectedAlbum) {
      return selectedAlbum.photos
        .map((item) => photosById.get(item.id))
        .filter((photo): photo is AdminGalleryPhoto => !!photo);
    }
    return photos;
  }, [photos, photosById, selectedAlbum]);
  const lightboxIndex = viewPhotoId ? lightboxPhotos.findIndex((photo) => photo.id === viewPhotoId) : -1;
  const selectedApprovedPhotoIds = useMemo(
    () => photos
      .filter((photo) => selectedPhotoIds.has(photo.id) && photo.galleryStatus === 'approved')
      .map((photo) => photo.id),
    [photos, selectedPhotoIds],
  );
  const missingAccountThumbnails = useMemo(() => missingThumbnailPhotos(photos), [photos]);
  const embedReady = !!embedTemplate;

  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const dirty = useMemo(() => {
    const baseline = selectedAlbum ? draftFromAlbum(selectedAlbum) : EMPTY_ALBUM;
    return JSON.stringify(albumDraft) !== JSON.stringify(baseline)
      || albumPhotos.some((photo) => photoDrafts[photo.id] && photoDraftChanged(photo, photoDrafts[photo.id]));
  }, [albumDraft, albumPhotos, photoDrafts, selectedAlbum]);
  useAlbumExit(dirty, busy);
  usePruneCachedAccountImages(ownerKey, libraryLoaded && !busy ? photos : null);

  // Navigate after the saved baseline and exit guard have committed.
  useEffect(() => {
    if (!savedSlug) return;
    setSavedSlug(null);
    navigate(`/albums/${encodeURIComponent(savedSlug)}?mode=edit`, { replace: true });
  }, [navigate, savedSlug]);

  const changeMode = (nextMode: AlbumDefaultMode) => setSearchParams({ mode: nextMode });

  const getToken = async () => getAccessTokenSilently({ authorizationParams: userTokenParams });

  const loadGeneration = useRef(0);
  const load = async () => {
    if (!isAuthenticated || busy || loading || !confirmAlbumExit()) return null;
    const generation = ++loadGeneration.current;
    setLoading(true);
    setError(null);
    try {
      const token = await getToken();
      setAccessToken(token);
      const [nextPhotos, nextAlbums] = await Promise.all([
        listAccountGalleryPhotos(token),
        listAccountGalleryAlbums(token),
      ]);
      if (generation !== loadGeneration.current) return null;
      setLibraryLoaded(true);
      setPhotos(nextPhotos);
      setAlbums(nextAlbums);
      if (mode === 'settings') {
        selectAlbum(nextAlbums.find((album) => album.slug === selectedAlbumSlug) ?? nextAlbums[0] ?? null);
      }
      return { photos: nextPhotos, albums: nextAlbums };
    } catch (err) {
      if (generation === loadGeneration.current) setError(err instanceof Error ? err.message : 'Albums failed to load');
      return null;
    } finally {
      if (generation === loadGeneration.current) setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    return () => { loadGeneration.current += 1; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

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

  useEffect(() => {
    window.localStorage.setItem('blur.albumPageSurface', pageSurface);
  }, [pageSurface]);

  useEffect(() => {
    if (selectedPhotoIds.size === 0) setSelectionAnchorId(null);
  }, [selectedPhotoIds]);

  useEffect(() => {
    writeAlbumPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    if (mode !== 'page') return;
    selectAlbum(isNewRoute ? null : albums.find((item) => item.slug === routeAlbumSlug) ?? null);
  }, [routeAlbumSlug, albums, mode, isNewRoute]);

  function selectAlbum(album: GalleryAlbum | null) {
    setSelectedPhotoIds(new Set());
    setPhotoDrafts({});
    setSelectedAlbumSlug(album?.slug ?? '');
    setAlbumDraft(album ? draftFromAlbum(album) : EMPTY_ALBUM);
  }

  const openAlbum = (album: GalleryAlbum | null) => {
    if (mode === 'page') {
      navigate(album ? `/albums/${encodeURIComponent(album.slug)}` : '/albums');
    } else if (album !== selectedAlbum && confirmAlbumExit()) {
      selectAlbum(album);
    }
  };

  const startNewAlbum = () => {
    if (!isNewRoute) navigate('/albums/new?mode=edit');
    else if (confirmAlbumExit()) selectAlbum(null);
  };

  const uploadFiles = async (files: FileList | File[] | null) => {
    const incoming = files ? Array.from(files) : [];
    if (!incoming.length || busy || loading) return;
    if (detailMode !== 'edit') changeMode('edit');
    let completed = 0;
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      setAccessToken(token);
      for (const file of incoming) {
        const metadata = await suggestGalleryMetadata(file, cameras, lenses);
        const processed = await processGalleryUploadImage(file, setProgress);
        const form = new FormData();
        form.set('id', `photo-${crypto.randomUUID()}`);
        form.set('file', processed.file);
        if (processed.thumbFile) form.set('thumb', processed.thumbFile);
        form.set('title', metadata.title);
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
        const photo = await uploadAccountGalleryPhoto(form, token);
        completed += 1;
        setPhotos((current) => mergePhotos(current, [photo]));
        setAlbumDraft((current) => addPhotosToAlbumDraft(current, [photo.id]));
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Upload failed';
      setError(`${completed} of ${incoming.length} uploaded to your library. Album changes are unsaved. ${reason}`);
    } finally {
      setBusy(false);
      setProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const saveAlbum = async () => {
    if (!albumDraft.title.trim() || busy || loading) return;
    let completed = 0;
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      setAccessToken(token);
      for (const photo of albumPhotos) {
        const draft = photoDrafts[photo.id];
        if (!draft || !photoDraftChanged(photo, draft)) continue;
        const updated = await updateAccountGalleryPhoto(photo.id, photoUpdatePayload(photo, draft), token);
        completed += 1;
        setPhotos((current) => mergePhotos(current, [updated]));
        setPhotoDrafts((current) => {
          const next = { ...current };
          delete next[photo.id];
          return next;
        });
      }
      const album = selectedAlbumSlug
        ? await updateAccountGalleryAlbum(selectedAlbumSlug, albumPayload(albumDraft), token)
        : await createAccountGalleryAlbum(albumPayload(albumDraft), token);
      setAlbums((current) => replaceAlbum(
        album.slug === selectedAlbumSlug ? current : current.filter((item) => item.slug !== selectedAlbumSlug),
        album,
      ));
      selectAlbum(album);
      if (mode === 'page') setSavedSlug(album.slug);
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Album save failed';
      const saved = completed ? `Details saved for ${completed} photo${completed === 1 ? '' : 's'}. ` : '';
      setError(`${saved}Album save not confirmed. Your draft is still here. ${reason}`);
    } finally {
      setBusy(false);
    }
  };

  // Gallery moderation is independent of the open album draft.
  const refreshLibrary = async (token: string) => {
    setPhotos(await listAccountGalleryPhotos(token));
  };

  const submitSelectedToGallery = async () => {
    const ids = [...selectedPhotoIds];
    if (ids.length === 0) return;
    setPublicGallerySubmission({
      ids,
      label: `${ids.length} selected photo${ids.length === 1 ? '' : 's'}`,
    });
  };

  const confirmPublicGallerySubmission = async () => {
    if (!publicGallerySubmission) return;
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      setAccessToken(token);
      for (const id of publicGallerySubmission.ids) await publishAccountGalleryPhoto(id, token);
      setSelectedPhotoIds(new Set());
      setPublicGallerySubmission(null);
      await refreshLibrary(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Publish request failed');
    } finally {
      setBusy(false);
    }
  };

  const withdrawSelectedFromGallery = async () => {
    setBusy(true);
    setError(null);
    try {
      const token = await getToken();
      setAccessToken(token);
      for (const id of selectedPhotoIds) await unpublishAccountGalleryPhoto(id, token);
      setSelectedPhotoIds(new Set());
      await refreshLibrary(token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unpublish request failed');
    } finally {
      setBusy(false);
    }
  };

  const publishOne = async (photoId: string) => {
    const photo = photosById.get(photoId);
    setPublicGallerySubmission({
      ids: [photoId],
      label: photo?.title || 'this photo',
    });
  };

  const regenerateAccountPhotoThumbnails = async (photosToFix: AdminGalleryPhoto[]) => {
    if (photosToFix.length === 0) return;
    setError(null);
    setThumbnailProgress(null);
    try {
      const token = accessToken ?? await getToken();
      setAccessToken(token);
      const updated = await regenerateAccountThumbnails(photosToFix, token, setThumbnailProgress);
      setPhotos((current) => mergePhotos(current, updated));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Thumbnail generation failed');
    } finally {
      setThumbnailProgress(null);
    }
  };

  const openSelectionEmbed = (options: { photoIds?: string[]; albumSlug?: string; albumTitle?: string } = {}) => {
    const photoIds = options.photoIds ?? selectedApprovedPhotoIds;
    if (photoIds.length === 0) return;
    setEmbedRequest({
      mode: 'selection',
      photoIds,
      albumSlug: options.albumSlug,
      albumTitle: options.albumTitle,
    });
  };

  const openAlbumEmbed = (album: GalleryAlbum) => {
    if (album.status !== 'published') return;
    setEmbedRequest({ mode: 'album', albumSlug: album.slug, albumTitle: album.title });
  };

  if (!isAuthenticated) {
    return (
      <div className="border border-line p-6">
        <div className="mb-3 text-sm font-bold">Sign in to manage albums</div>
        <Button onClick={() => loginWithRedirect({ appState: { returnTo: '/albums' } })}>Sign in</Button>
      </div>
    );
  }

  const manager = isNewRoute ? (
    <AlbumBuilder
      bounded={mode === 'page'}
      albums={albums}
      photos={photos}
      availablePhotos={availablePhotos}
      albumPhotos={albumPhotos}
      selectedAlbumSlug={selectedAlbumSlug}
      selectedPhotoIds={selectedPhotoIds}
      selectionAnchorId={selectionAnchorId}
      albumDraft={albumDraft}
      photoDrafts={photoDrafts}
      catalog={{ cameras, lenses }}
      accessToken={accessToken}
      ownerKey={ownerKey}
      fileInputRef={fileInputRef}
      loading={loading}
      busy={busy}
      progress={progress}
      error={error}
      selectAlbum={openAlbum}
      startNewAlbum={startNewAlbum}
      setAlbumDraft={setAlbumDraft}
      setDrafts={setPhotoDrafts}
      setSelectedPhotoIds={setSelectedPhotoIds}
      setSelectionAnchorId={setSelectionAnchorId}
      uploadFiles={uploadFiles}
      saveAlbum={saveAlbum}
      submitSelectedToGallery={submitSelectedToGallery}
      withdrawSelectedFromGallery={withdrawSelectedFromGallery}
      reload={load}
    />
  ) : null;

  const showPageHeader = !(mode === 'page' && selectedAlbum);

  return (
    <section
      ref={(element) => { if (element) element.inert = busy || loading; }}
      className={mode === 'page' ? 'flex h-full min-h-0 flex-col gap-5' : 'space-y-5'}
    >
      {dirty && <div role="status" className="shrink-0 text-xs text-muted">Unsaved album changes. Uploaded files stay in your library.</div>}
      {showPageHeader && (
        <div className="shrink-0 flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div>
            <div className="label mb-2">Albums</div>
            <h2 className="text-2xl font-bold tracking-tight">Your photos and albums</h2>
          </div>
        </div>
      )}

      {mode === 'page' && (
        <div className="min-h-0 flex-1">
          <AlbumViewer
            albums={albums}
            photos={photos}
            availablePhotos={availablePhotos}
            albumPhotos={albumPhotos}
            selectedAlbum={selectedAlbum}
            isNewRoute={isNewRoute}
            detailMode={detailMode}
            pageSurface={pageSurface}
            preferences={preferences}
            selectedPhotoIds={selectedPhotoIds}
            selectionAnchorId={selectionAnchorId}
            selectedGalleryApprovedCount={selectedApprovedPhotoIds.length}
            albumDraft={albumDraft}
            photoDrafts={photoDrafts}
            catalog={{ cameras, lenses }}
            accessToken={accessToken}
            ownerKey={ownerKey}
            fileInputRef={fileInputRef}
            loading={loading}
            busy={busy}
            progress={progress}
            thumbnailProgress={thumbnailProgress}
            embedReady={embedReady}
            error={error}
            manager={manager}
            startNewAlbum={startNewAlbum}
            reload={load}
            setDetailMode={changeMode}
            setPageSurface={setPageSurface}
            setSelectedPhotoIds={setSelectedPhotoIds}
            setSelectionAnchorId={setSelectionAnchorId}
            setAlbumDraft={setAlbumDraft}
            setDrafts={setPhotoDrafts}
            setViewPhotoId={setViewPhotoId}
            uploadFiles={uploadFiles}
            saveAlbum={saveAlbum}
            submitSelectedToGallery={submitSelectedToGallery}
            withdrawSelectedFromGallery={withdrawSelectedFromGallery}
            publishOne={publishOne}
            regenerateThumbnails={regenerateAccountPhotoThumbnails}
            onEmbedSelected={openSelectionEmbed}
            onEmbedPhoto={(photo, albumSlug) => setEmbedRequest({
              mode: 'photo',
              photo: { id: photo.id, title: photo.title },
              albumSlug,
            })}
            onEmbedAlbum={openAlbumEmbed}
            goToAlbums={() => openAlbum(null)}
            openAlbum={openAlbum}
          />
        </div>
      )}

      {mode === 'settings' && (
        <>
          <AlbumPreferencesPanel preferences={preferences} onChange={setPreferences} />
          <AlbumThumbnailMaintenance
            photoCount={photos.length}
            missingCount={missingAccountThumbnails.length}
            busy={busy || loading}
            thumbnailProgress={thumbnailProgress}
            onRegenerateMissing={() => regenerateAccountPhotoThumbnails(missingAccountThumbnails)}
            onRegenerateAll={() => regenerateAccountPhotoThumbnails(photos)}
          />
          <div className="h-[min(72rem,calc(100vh-17rem))] min-h-[42rem]">
            <AlbumViewer
              albums={albums}
              photos={photos}
              availablePhotos={availablePhotos}
              albumPhotos={albumPhotos}
              selectedAlbum={selectedAlbum}
              isNewRoute={false}
              detailMode={detailMode}
              pageSurface={pageSurface}
              preferences={preferences}
              selectedPhotoIds={selectedPhotoIds}
              selectionAnchorId={selectionAnchorId}
              selectedGalleryApprovedCount={selectedApprovedPhotoIds.length}
              albumDraft={albumDraft}
              photoDrafts={photoDrafts}
              catalog={{ cameras, lenses }}
              accessToken={accessToken}
              ownerKey={ownerKey}
              fileInputRef={fileInputRef}
              loading={loading}
              busy={busy}
              progress={progress}
              thumbnailProgress={thumbnailProgress}
              embedReady={embedReady}
              error={error}
              manager={null}
              startNewAlbum={startNewAlbum}
              reload={load}
              setDetailMode={changeMode}
              setPageSurface={setPageSurface}
              setSelectedPhotoIds={setSelectedPhotoIds}
              setSelectionAnchorId={setSelectionAnchorId}
              setAlbumDraft={setAlbumDraft}
              setDrafts={setPhotoDrafts}
              setViewPhotoId={setViewPhotoId}
              uploadFiles={uploadFiles}
              saveAlbum={saveAlbum}
              submitSelectedToGallery={submitSelectedToGallery}
              withdrawSelectedFromGallery={withdrawSelectedFromGallery}
              publishOne={publishOne}
              regenerateThumbnails={regenerateAccountPhotoThumbnails}
              onEmbedSelected={openSelectionEmbed}
              onEmbedPhoto={(photo, albumSlug) => setEmbedRequest({
                mode: 'photo',
                photo: { id: photo.id, title: photo.title },
                albumSlug,
              })}
              onEmbedAlbum={openAlbumEmbed}
              goToAlbums={() => openAlbum(null)}
              openAlbum={openAlbum}
            />
          </div>
        </>
      )}

      {mode === 'page' && lightboxIndex >= 0 && (
        <PhotoLightbox
          entries={lightboxPhotos}
          index={lightboxIndex}
          onIndex={(nextIndex) => setViewPhotoId(lightboxPhotos[nextIndex]?.id ?? null)}
          onClose={() => setViewPhotoId(null)}
          renderImage={(photo, className) => (
            <AccountPhotoImage photo={photo} accessToken={accessToken} ownerKey={ownerKey} className={className} size="full" />
          )}
          renderInfo={(photo) => (
            <AccountLightboxInfo
              photo={photo}
              busy={busy}
              canEmbed={selectedAlbum ? selectedAlbum.status === 'published' && !selectedAlbum.hasPassword : photo.galleryStatus === 'approved'}
              onEdit={() => {
                setViewPhotoId(null);
                if (selectedAlbum) navigate(`/albums/${encodeURIComponent(selectedAlbum.slug)}?mode=edit`);
                else navigate('/albums?mode=edit');
              }}
              onPublish={() => void publishOne(photo.id)}
              onEmbed={() => setEmbedRequest({
                mode: 'photo',
                photo: { id: photo.id, title: photo.title },
                albumSlug: selectedAlbum?.slug,
              })}
              embedReady={embedReady}
            />
          )}
        />
      )}

      {publicGallerySubmission && (
        <Modal onClose={() => setPublicGallerySubmission(null)} labelledBy="public-gallery-submit-title">
          <div className="space-y-4 p-5">
            <div className="flex gap-3">
              <AlertTriangle size={18} strokeWidth={1.5} className="mt-0.5 shrink-0" />
              <div>
                <h2 id="public-gallery-submit-title" className="text-base font-bold tracking-tight">Submit to public gallery?</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {publicGallerySubmission.label} will be sent to the blur gallery moderation queue. If approved, anyone visiting the site can view it.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button onClick={() => setPublicGallerySubmission(null)} disabled={busy}>Cancel</Button>
              <Button variant="solid" onClick={() => void confirmPublicGallerySubmission()} disabled={busy}>
                <Send size={14} strokeWidth={1.5} />
                {busy ? 'Submitting' : 'Submit'}
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {embedTemplate && embedRequest && (
        <EmbedCodeDialog
          mode={embedRequest.mode}
          template={embedTemplate}
          onClose={() => setEmbedRequest(null)}
          photo={embedRequest.mode === 'photo' ? embedRequest.photo : undefined}
          albumSlug={embedRequest.mode === 'photo' ? embedRequest.albumSlug : embedRequest.mode === 'album' ? embedRequest.albumSlug : undefined}
          albumTitle={embedRequest.mode === 'album' ? embedRequest.albumTitle : undefined}
          photoIds={embedRequest.mode === 'selection' ? embedRequest.photoIds : undefined}
        />
      )}
    </section>
  );
}

function AlbumViewModeSwitch({
  mode,
  onView,
  onEdit,
}: {
  mode: AlbumDefaultMode;
  onView: () => void;
  onEdit: () => void;
}) {
  return (
    <div className="flex gap-2">
      <ActionIconButton label="View album" active={mode === 'view'} onClick={onView}>
        <Eye size={14} strokeWidth={1.5} />
      </ActionIconButton>
      <ActionIconButton label="Edit album" active={mode === 'edit'} onClick={onEdit}>
        <Settings2 size={14} strokeWidth={1.5} />
      </ActionIconButton>
    </div>
  );
}

function AlbumThumbnailMaintenance({
  photoCount,
  missingCount,
  busy,
  thumbnailProgress,
  onRegenerateMissing,
  onRegenerateAll,
}: {
  photoCount: number;
  missingCount: number;
  busy: boolean;
  thumbnailProgress: ThumbnailRegenerationProgress | null;
  onRegenerateMissing: () => void;
  onRegenerateAll: () => void;
}) {
  return (
    <section className="border border-line p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2 text-sm font-bold">
            <ImagePlus size={15} strokeWidth={1.5} />
            Thumbnail maintenance
          </div>
          <div className="text-xs text-muted">
            {missingCount > 0
              ? `${missingCount} of ${photoCount} uploaded photos are missing thumbnail metadata.`
              : `${photoCount} uploaded photo${photoCount === 1 ? '' : 's'} have thumbnail metadata. Regenerate all if cards look stale or blank.`}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {missingCount > 0 && (
            <Button type="button" onClick={onRegenerateMissing} disabled={busy || !!thumbnailProgress}>
              <ImagePlus size={14} strokeWidth={1.5} />
              Generate missing
            </Button>
          )}
          <Button type="button" variant="solid" onClick={onRegenerateAll} disabled={busy || !!thumbnailProgress || photoCount === 0}>
            <ImagePlus size={14} strokeWidth={1.5} />
            Regenerate all
          </Button>
        </div>
      </div>
      {thumbnailProgress && (
        <div className="mt-3 text-xs">
          <div className="mb-1 flex justify-between gap-3 text-muted">
            <span>{thumbnailProgress.label}</span>
            <span>{thumbnailProgress.current}/{thumbnailProgress.total}</span>
          </div>
          <div className="h-1.5 w-full bg-line">
            <div
              className="h-full bg-fg transition-all"
              style={{ width: `${Math.round((thumbnailProgress.current / thumbnailProgress.total) * 100)}%` }}
            />
          </div>
        </div>
      )}
    </section>
  );
}

function AlbumEditorModeSwitch({
  visible,
  surface,
  onSurface,
}: {
  visible: boolean;
  surface: AlbumEditSurface;
  onSurface: (surface: AlbumEditSurface) => void;
}) {
  return (
    <div
      aria-hidden={!visible}
      className={[
        'flex gap-2 transition-opacity',
        visible ? 'opacity-100' : 'invisible pointer-events-none opacity-0',
      ].join(' ')}
    >
      <ActionIconButton label="Arrange photos" active={surface === 'photos'} onClick={() => onSurface('photos')}>
        <Grid3X3 size={14} strokeWidth={1.5} />
      </ActionIconButton>
      <ActionIconButton label="Edit details" active={surface === 'details'} onClick={() => onSurface('details')}>
        <Rows3 size={14} strokeWidth={1.5} />
      </ActionIconButton>
    </div>
  );
}

function AlbumBuilder({
  bounded,
  albums,
  photos,
  availablePhotos,
  albumPhotos,
  selectedAlbumSlug,
  selectedPhotoIds,
  selectionAnchorId,
  albumDraft,
  photoDrafts,
  catalog,
  accessToken,
  ownerKey,
  fileInputRef,
  loading,
  busy,
  progress,
  error,
  selectAlbum,
  startNewAlbum,
  setAlbumDraft,
  setDrafts,
  setSelectedPhotoIds,
  setSelectionAnchorId,
  uploadFiles,
  saveAlbum,
  submitSelectedToGallery,
  withdrawSelectedFromGallery,
  reload,
}: {
  bounded: boolean;
  albums: GalleryAlbum[];
  photos: AdminGalleryPhoto[];
  availablePhotos: AdminGalleryPhoto[];
  albumPhotos: AlbumPhotoView[];
  selectedAlbumSlug: string;
  selectedPhotoIds: Set<string>;
  selectionAnchorId: string | null;
  albumDraft: AlbumDraft;
  photoDrafts: Record<string, PhotoDraft>;
  catalog: PhotoMetadataCatalog;
  accessToken: string | null;
  ownerKey: string | null;
  fileInputRef: RefObject<HTMLInputElement>;
  loading: boolean;
  busy: boolean;
  progress: ImageProcessingProgress | null;
  error: string | null;
  selectAlbum: (album: GalleryAlbum | null) => void;
  startNewAlbum: () => void;
  setAlbumDraft: Dispatch<SetStateAction<AlbumDraft>>;
  setDrafts: Dispatch<SetStateAction<Record<string, PhotoDraft>>>;
  setSelectedPhotoIds: Dispatch<SetStateAction<Set<string>>>;
  setSelectionAnchorId: Dispatch<SetStateAction<string | null>>;
  uploadFiles: (files: FileList | File[] | null) => Promise<void>;
  saveAlbum: () => Promise<void>;
  submitSelectedToGallery: () => Promise<void>;
  withdrawSelectedFromGallery: () => Promise<void>;
  reload: () => Promise<{ photos: AdminGalleryPhoto[]; albums: GalleryAlbum[] } | null>;
}) {
  const rootClass = bounded ? 'flex h-full min-h-0 flex-col gap-4' : 'space-y-4';
  const gridClass = bounded
    ? 'grid min-h-0 flex-1 gap-4 xl:grid-cols-[14rem_minmax(0,1fr)_18rem] xl:items-start xl:overflow-hidden'
    : 'grid gap-4 xl:grid-cols-[14rem_minmax(0,1fr)_18rem]';
  const albumNavClass = bounded
    ? 'space-y-3 xl:flex xl:h-full xl:flex-col xl:overflow-hidden'
    : 'space-y-3';
  const albumListClass = bounded
    ? 'divide-y divide-line border border-line xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:[scrollbar-gutter:stable]'
    : 'divide-y divide-line border border-line';
  const editorClass = bounded
    ? 'min-w-0 space-y-5 xl:h-full xl:overflow-y-auto xl:pr-2 xl:[scrollbar-gutter:stable]'
    : 'min-w-0 space-y-5';
  const optionsClass = bounded
    ? 'space-y-4 xl:h-full xl:overflow-y-auto xl:pr-1 xl:[scrollbar-gutter:stable]'
    : 'space-y-4';

  return (
    <div className={rootClass}>
      {error && <ErrorBanner message={error} />}
      {progress && <UploadProgress progress={progress} />}

      <div className={gridClass}>
        <aside className={albumNavClass}>
          <AlbumNav
            albums={albums}
            selectedAlbumSlug={selectedAlbumSlug}
            listClassName={albumListClass}
            onSelectAlbum={selectAlbum}
            onNewAlbum={startNewAlbum}
          />
        </aside>

        <AlbumEditWorkspace
          availablePhotos={availablePhotos}
          albumPhotos={albumPhotos}
          photos={photos}
          selectedAlbumSlug={selectedAlbumSlug}
          selectedPhotoIds={selectedPhotoIds}
          albumDraft={albumDraft}
          photoDrafts={photoDrafts}
          catalog={catalog}
          accessToken={accessToken}
          ownerKey={ownerKey}
          fileInputRef={fileInputRef}
          loading={loading}
          busy={busy}
          setAlbumDraft={setAlbumDraft}
          setDrafts={setDrafts}
          setSelectedPhotoIds={setSelectedPhotoIds}
          setSelectionAnchorId={setSelectionAnchorId}
          uploadFiles={uploadFiles}
          saveAlbum={saveAlbum}
          submitSelectedToGallery={submitSelectedToGallery}
          withdrawSelectedFromGallery={withdrawSelectedFromGallery}
          reload={reload}
          editorClass={editorClass}
          optionsClass={optionsClass}
          selectionAnchorId={selectionAnchorId}
        />
      </div>
    </div>
  );
}

function AlbumViewer({
  albums,
  photos,
  availablePhotos,
  albumPhotos,
  selectedAlbum,
  isNewRoute,
  detailMode,
  pageSurface,
  preferences,
  selectedPhotoIds,
  selectionAnchorId,
  selectedGalleryApprovedCount,
  albumDraft,
  photoDrafts,
  catalog,
  accessToken,
  ownerKey,
  fileInputRef,
  loading,
  busy,
  progress,
  thumbnailProgress,
  embedReady,
  error,
  manager,
  startNewAlbum,
  reload,
  setDetailMode,
  setPageSurface,
  setSelectedPhotoIds,
  setSelectionAnchorId,
  setAlbumDraft,
  setDrafts,
  setViewPhotoId,
  uploadFiles,
  saveAlbum,
  submitSelectedToGallery,
  withdrawSelectedFromGallery,
  publishOne,
  regenerateThumbnails,
  onEmbedSelected,
  onEmbedPhoto,
  onEmbedAlbum,
  goToAlbums,
  openAlbum,
}: {
  albums: GalleryAlbum[];
  photos: AdminGalleryPhoto[];
  availablePhotos: AdminGalleryPhoto[];
  albumPhotos: AlbumPhotoView[];
  selectedAlbum: GalleryAlbum | null;
  isNewRoute: boolean;
  detailMode: AlbumDefaultMode;
  pageSurface: 'albums' | 'all';
  preferences: AlbumDisplayPreferences;
  selectedPhotoIds: Set<string>;
  selectionAnchorId: string | null;
  selectedGalleryApprovedCount: number;
  albumDraft: AlbumDraft;
  photoDrafts: Record<string, PhotoDraft>;
  catalog: PhotoMetadataCatalog;
  accessToken: string | null;
  ownerKey: string | null;
  fileInputRef: RefObject<HTMLInputElement>;
  loading: boolean;
  busy: boolean;
  progress: ImageProcessingProgress | null;
  thumbnailProgress: ThumbnailRegenerationProgress | null;
  embedReady: boolean;
  error: string | null;
  manager: ReactNode;
  startNewAlbum: () => void;
  reload: () => Promise<{ photos: AdminGalleryPhoto[]; albums: GalleryAlbum[] } | null>;
  setDetailMode: (mode: AlbumDefaultMode) => void;
  setPageSurface: Dispatch<SetStateAction<'albums' | 'all'>>;
  setSelectedPhotoIds: Dispatch<SetStateAction<Set<string>>>;
  setSelectionAnchorId: Dispatch<SetStateAction<string | null>>;
  setAlbumDraft: Dispatch<SetStateAction<AlbumDraft>>;
  setDrafts: Dispatch<SetStateAction<Record<string, PhotoDraft>>>;
  setViewPhotoId: Dispatch<SetStateAction<string | null>>;
  uploadFiles: (files: FileList | File[] | null) => Promise<void>;
  saveAlbum: () => Promise<void>;
  submitSelectedToGallery: () => Promise<void>;
  withdrawSelectedFromGallery: () => Promise<void>;
  publishOne: (photoId: string) => Promise<void>;
  regenerateThumbnails: (photos: AdminGalleryPhoto[]) => Promise<void>;
  onEmbedSelected: (options?: { photoIds?: string[]; albumSlug?: string; albumTitle?: string }) => void;
  onEmbedPhoto: (photo: AdminGalleryPhoto, albumSlug?: string) => void;
  onEmbedAlbum: (album: GalleryAlbum) => void;
  goToAlbums: () => void;
  openAlbum: (album: GalleryAlbum) => void;
}) {
  const editing = detailMode === 'edit';
  const photosById = useMemo(() => new Map(photos.map((photo) => [photo.id, photo])), [photos]);
  const selectedAlbumPhotos = useMemo(
    () => selectedAlbum
      ? selectedAlbum.photos
          .map((item, index) => {
            const photo = photosById.get(item.id);
            return photo ? albumPhotoView(photo, item, item.sortOrder ?? index) : null;
          })
          .filter((photo): photo is AlbumPhotoView => photo != null)
      : [],
    [photosById, selectedAlbum],
  );
  const [editorSurface, setEditorSurface] = useState<AlbumEditSurface>('photos');
  const [draggedPhotoId, setDraggedPhotoId] = useState<string | null>(null);
  const [albumRailOpen, setAlbumRailOpen] = useState(editing);
  const [optionsRailOpen, setOptionsRailOpen] = useState(editing);
  const drafting = editing;
  const detailItems = useMemo(
    () => drafting ? albumPhotos : selectedAlbumPhotos,
    [albumPhotos, drafting, selectedAlbumPhotos],
  );
  const visiblePhotoIds = useMemo(
    () => selectedAlbum ? detailItems.map((photo) => photo.id) : pageSurface === 'all' ? photos.map((photo) => photo.id) : [],
    [detailItems, pageSurface, photos, selectedAlbum],
  );
  const allVisibleSelected = visiblePhotoIds.length > 0 && visiblePhotoIds.every((id) => selectedPhotoIds.has(id));
  const selectedAlbumScopedPhotos = useMemo(
    () => detailItems.filter((photo) => selectedPhotoIds.has(photo.id)),
    [detailItems, selectedPhotoIds],
  );
  const selectedLibraryPhotos = useMemo(
    () => photos.filter((photo) => selectedPhotoIds.has(photo.id)),
    [photos, selectedPhotoIds],
  );
  const selectedPhotos = selectedAlbum ? selectedAlbumScopedPhotos : selectedLibraryPhotos;
  const selectedVisibleAlbumCount = useMemo(
    () => selectedAlbum ? selectedAlbumScopedPhotos.filter((photo) => photo.visibility === 'visible').length : 0,
    [selectedAlbum, selectedAlbumScopedPhotos],
  );
  const selectedEmbeddableCount = useMemo(
    () => selectedAlbum
      ? selectedAlbum.status === 'published' && !selectedAlbum.hasPassword
        ? selectedVisibleAlbumCount
        : 0
      : selectedGalleryApprovedCount,
    [selectedAlbum, selectedGalleryApprovedCount, selectedVisibleAlbumCount],
  );
  const selectedPendingGalleryCount = useMemo(
    () => selectedPhotos.filter((photo) => photo.galleryStatus === 'pending').length,
    [selectedPhotos],
  );
  const missingDetailThumbnails = useMemo(() => missingThumbnailPhotos(detailItems), [detailItems]);
  const previewUrls = useCachedAccountImageUrls(editing && editorSurface === 'details' ? albumPhotos : [], accessToken, ownerKey, 'thumb');
  const metadataRows = useMemo(
    () => albumPhotos.map((photo) => ({
      ...metadataRowFromPhoto(photo, {
        ...(photoDrafts[photo.id] ?? {}),
        id: photo.id,
        previewSrc: previewUrls[photo.id],
        previewLabel: photo.title,
        albumVisibility: photo.visibility,
        galleryStatus: photo.galleryStatus,
      }),
    })),
    [albumPhotos, photoDrafts, previewUrls],
  );

  const setMetadataRows = useCallback((rows: PhotoMetadataRow[]) => {
    setDrafts((current) => ({
      ...current,
      ...Object.fromEntries(rows.map((row) => [row.id, row])),
    }));
    setAlbumDraft((current) => ({
      ...current,
      photos: current.photos.map((item) => {
        const row = rows.find((entry) => entry.id === item.photoId);
        return row ? { ...item, visibility: row.albumVisibility ?? item.visibility } : item;
      }),
    }));
  }, [setAlbumDraft, setDrafts]);

  const setAllVisible = useCallback((checked: boolean) => {
    setSelectedPhotoIds(checked ? new Set(visiblePhotoIds) : new Set());
    setSelectionAnchorId(checked ? visiblePhotoIds[0] ?? null : null);
  }, [setSelectedPhotoIds, setSelectionAnchorId, visiblePhotoIds]);

  const togglePhotoSelection = useCallback((photoId: string, orderedIds: string[], shiftKey: boolean) => {
    const nextChecked = !selectedPhotoIds.has(photoId);
    const { next, anchor } = updatePhotoSelection(
      selectedPhotoIds,
      orderedIds,
      photoId,
      nextChecked,
      shiftKey,
      selectionAnchorId,
    );
    setSelectedPhotoIds(next);
    setSelectionAnchorId(anchor);
  }, [selectedPhotoIds, selectionAnchorId, setSelectedPhotoIds, setSelectionAnchorId]);

  const setAllAlbumPhotosSelected = useCallback((checked: boolean) => {
    setSelectedPhotoIds(checked ? new Set(detailItems.map((photo) => photo.id)) : new Set());
    setSelectionAnchorId(checked ? detailItems[0]?.id ?? null : null);
  }, [detailItems, setSelectedPhotoIds, setSelectionAnchorId]);

  const toggleAlbumRail = useCallback(() => {
    setAlbumRailOpen((current) => !current);
  }, []);

  const toggleOptionsRail = useCallback(() => {
    setOptionsRailOpen((current) => !current);
  }, []);

  const removePhotoFromAlbum = useCallback((photoId: string) => {
    setAlbumDraft((current) => ({
      ...current,
      photos: current.photos.filter((item) => item.photoId !== photoId),
      coverPhotoId: current.coverPhotoId === photoId ? '' : current.coverPhotoId,
    }));
    setSelectedPhotoIds((current) => toggleSetValue(current, photoId, false));
  }, [setAlbumDraft, setSelectedPhotoIds]);

  const reorderAlbumPhoto = useCallback((photoId: string, targetPhotoId: string) => {
    if (photoId === targetPhotoId) return;
    setAlbumDraft((current) => {
      const nextPhotos = [...current.photos];
      const from = nextPhotos.findIndex((item) => item.photoId === photoId);
      const to = nextPhotos.findIndex((item) => item.photoId === targetPhotoId);
      if (from < 0 || to < 0) return current;
      const [moved] = nextPhotos.splice(from, 1);
      if (!moved) return current;
      nextPhotos.splice(to, 0, moved);
      return { ...current, photos: nextPhotos };
    });
  }, [setAlbumDraft]);

  const stageSelectedAlbumPhotoVisibility = useCallback((visibility: GalleryAlbumPhotoVisibility) => {
    if (!selectedAlbum || selectedPhotoIds.size === 0) return;
    setAlbumDraft((current) => ({
      ...current,
      photos: current.photos.map((photo) => (
        selectedPhotoIds.has(photo.photoId)
          ? { ...photo, visibility }
          : photo
      )),
    }));
  }, [selectedAlbum, selectedPhotoIds, setAlbumDraft]);

  const renderAccountPhotoImage = useCallback((photo: AlbumPhotoView, className: string, context: 'card' | 'lightbox') => (
    <AccountPhotoImage photo={photo} accessToken={accessToken} ownerKey={ownerKey} className={className} size={context === 'card' ? 'thumb' : 'full'} />
  ), [accessToken, ownerKey]);

  const albumCardDecorations = useMemo(() => {
    if (!editing || editorSurface !== 'photos') return undefined;
    return (photo: AlbumPhotoView, index: number) => (
      <>
        <div className="pointer-events-none absolute bottom-2 left-2 z-10 border border-line bg-surface/90 px-1.5 py-1 text-[10px] uppercase tracking-wide">
          {String(index + 1).padStart(2, '0')}
        </div>
        {albumDraft.coverPhotoId === photo.id && (
          <div className="pointer-events-none absolute bottom-2 right-2 z-10 border border-line bg-surface/90 px-1.5 py-1 text-[10px] uppercase tracking-wide">
            Cover
          </div>
        )}
      </>
    );
  }, [albumDraft.coverPhotoId, editing, editorSurface]);

  const albumCardActions = useMemo(() => {
    if (!editing || editorSurface !== 'photos') return undefined;
    return (photo: AlbumPhotoView) => (
      <button
        type="button"
        onClick={() => removePhotoFromAlbum(photo.id)}
        className="absolute right-2 top-2 z-20 flex h-8 w-8 items-center justify-center border border-line bg-surface/90 opacity-100 transition-opacity hover:border-line-strong md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
        aria-label={`Remove ${photo.title}`}
      >
        <X size={13} strokeWidth={1.5} />
      </button>
    );
  }, [editing, editorSurface, removePhotoFromAlbum]);

  const albumCardDrag = useMemo(() => {
    if (!editing || editorSurface !== 'photos') return undefined;
    return {
      draggedId: draggedPhotoId,
      enabled: () => albumPhotos.length > 1,
      onDragStart: (photo: AlbumPhotoView) => setDraggedPhotoId(photo.id),
      onDrop: (draggedId: string, target: AlbumPhotoView) => {
        reorderAlbumPhoto(draggedId, target.id);
        setDraggedPhotoId(null);
      },
      onDragEnd: () => setDraggedPhotoId(null),
    };
  }, [albumPhotos.length, draggedPhotoId, editing, editorSurface, reorderAlbumPhoto]);

  const albumSelection = useMemo(() => {
    if (!editing || !selectedAlbum) return undefined;
    return {
      selectedIds: selectedPhotoIds,
      anchorId: selectionAnchorId,
      onChange: (ids: Set<string>, anchorId: string | null) => {
        setSelectedPhotoIds(ids);
        setSelectionAnchorId(anchorId);
      },
      primaryActionLabel: 'Show in public album',
      secondaryActionLabel: 'Hide from public album',
      selectedSecondaryCount: selectedVisibleAlbumCount,
      selectedEmbeddableCount,
      embedReady,
      embedSelectedLabel: selectedPhotoIds.size > 0 && selectedEmbeddableCount === 0
        ? 'Only visible photos in a public album can be embedded'
        : 'Embed selected',
      onPrimaryAction: () => stageSelectedAlbumPhotoVisibility('visible'),
      onSecondaryAction: () => stageSelectedAlbumPhotoVisibility('hidden'),
      onEmbedSelected: () => onEmbedSelected({
        photoIds: selectedAlbumScopedPhotos.filter((photo) => photo.visibility === 'visible').map((photo) => photo.id),
        albumSlug: selectedAlbum.slug,
        albumTitle: selectedAlbum.title,
      }),
    };
  }, [
    editing,
    embedReady,
    onEmbedSelected,
    selectedAlbum,
    selectedAlbumScopedPhotos,
    selectedEmbeddableCount,
    selectedPhotoIds,
    selectedVisibleAlbumCount,
    selectionAnchorId,
    setSelectedPhotoIds,
    setSelectionAnchorId,
    stageSelectedAlbumPhotoVisibility,
  ]);
  const mediaHealthSlot = missingDetailThumbnails.length > 0 ? (
    <div className="px-6 pt-6">
      <section className="border border-line bg-faint p-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-bold tracking-tight">Missing grid thumbnails</div>
            <div className="mt-1 text-xs text-muted">
              {missingDetailThumbnails.length} photo{missingDetailThumbnails.length === 1 ? '' : 's'} in this view {missingDetailThumbnails.length === 1 ? 'needs a thumbnail' : 'need thumbnails'}.
            </div>
          </div>
          <Button
            type="button"
            onClick={() => void regenerateThumbnails(missingDetailThumbnails)}
            disabled={busy || !!thumbnailProgress}
          >
            <ImagePlus size={14} strokeWidth={1.5} />
            Generate
          </Button>
        </div>
        {thumbnailProgress && (
          <div className="mt-3 text-xs">
            <div className="mb-1 flex justify-between gap-3 text-muted">
              <span>{thumbnailProgress.label}</span>
              <span>{thumbnailProgress.current}/{thumbnailProgress.total}</span>
            </div>
            <div className="h-1.5 w-full bg-line">
              <div
                className="h-full bg-fg transition-all"
                style={{ width: `${Math.round((thumbnailProgress.current / thumbnailProgress.total) * 100)}%` }}
              />
            </div>
          </div>
        )}
      </section>
    </div>
  ) : null;
  const uploadSlot = (
    <>
      {mediaHealthSlot}
      {editing && editorSurface === 'photos' && (
        <div className={albumPhotos.length ? 'hidden pt-3 sm:block xl:px-4' : 'pt-3 xl:px-4'}>
          <AlbumDropZone
            empty={albumPhotos.length === 0}
            busy={busy}
            onChoose={() => fileInputRef.current?.click()}
            onFiles={(files) => void uploadFiles(files)}
          />
        </div>
      )}
    </>
  );

  useEffect(() => {
    if (!editing || !selectedAlbum) return undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase();
      const isTyping = tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable;

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        void saveAlbum();
        return;
      }
      if (isTyping) return;

      if (event.key.toLowerCase() === 'u') {
        event.preventDefault();
        fileInputRef.current?.click();
      } else if (event.key.toLowerCase() === 'a') {
        event.preventDefault();
        setAllAlbumPhotosSelected(true);
      } else if (event.key === 'Escape') {
        setSelectedPhotoIds(new Set());
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailItems, editing, fileInputRef, saveAlbum, selectedAlbum]);

  useEffect(() => {
    if (!selectedAlbum) return;
    // The stacked layout keeps photos close to the controls. The desktop
    // workspace has dedicated room for both open rails.
    const showRails = editing && window.matchMedia('(min-width: 80rem)').matches;
    setAlbumRailOpen(showRails);
    setOptionsRailOpen(showRails);
  }, [editing, selectedAlbum]);

  if (isNewRoute) return manager;

  if (albums.length === 0 && photos.length === 0) {
    return (
      <section className="flex min-h-[24rem] flex-col items-center justify-center border border-line p-8 text-center">
        {error && <ErrorBanner message={error} />}
        <FolderOpen size={32} strokeWidth={1.3} />
        <h3 className="mt-4 text-lg font-bold tracking-tight">Create your first album</h3>
        <p className="mt-2 max-w-md text-sm text-muted">
          Name the album, add a description, then drop in a batch of photos.
        </p>
        <Button variant="solid" className="mt-5" onClick={startNewAlbum}>
          <Plus size={14} strokeWidth={1.5} />
          New album
        </Button>
      </section>
    );
  }

  if (selectedAlbum) {
    const headerTitle = drafting ? albumDraft.title || selectedAlbum.title : selectedAlbum.title;
    const headerDescription = drafting ? albumDraft.description || selectedAlbum.description : selectedAlbum.description;
    const gridColumns = `${albumRailOpen ? '14rem' : '3rem'} minmax(0,1fr) ${optionsRailOpen ? '18rem' : '3rem'}`;
    const detailsSlot = editing && editorSurface === 'details' ? (
      <section className="p-6">
        <div className="mb-3">
          <div className="text-sm font-bold">Photo details</div>
          <div className="label mt-1">Bulk spreadsheet edits stay staged until Save.</div>
        </div>
        <Suspense fallback={<div className="border border-line bg-faint px-3 py-8 text-center text-xs text-muted">Loading metadata grid...</div>}>
          <PhotoMetadataGrid
            rows={metadataRows}
            context="album"
            catalog={catalog}
            onRowsChange={setMetadataRows}
            selectedRowIds={selectedPhotoIds}
            onSelectedRowIdsChange={(ids) => {
              setSelectedPhotoIds(ids);
              setSelectionAnchorId(ids.values().next().value ?? null);
            }}
            readonlyColumns={['galleryStatus']}
            minHeight={360}
            maxHeight={760}
          />
        </Suspense>
      </section>
    ) : undefined;

    return (
      <div className="album-detail flex min-h-0 flex-col gap-3 xl:h-full xl:gap-5">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(event) => void uploadFiles(event.target.files)}
        />
        {error && <ErrorBanner message={error} />}
        {progress && <UploadProgress progress={progress} />}
        <div className="shrink-0 space-y-2 border-b border-line pb-3 xl:max-h-[30dvh] xl:overflow-y-auto xl:pb-5">
          <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.18em] text-muted">
            <button
              type="button"
              onClick={goToAlbums}
              className="min-h-11 text-xs transition-colors hover:text-fg lg:min-h-8"
              title="Back to albums"
            >
              ALBUMS
            </button>
            <ChevronRight size={12} strokeWidth={1.5} className="hidden sm:block" />
            <span className="hidden min-w-0 [overflow-wrap:anywhere] text-fg sm:inline">{headerTitle.toUpperCase()}</span>
          </div>

          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:flex-nowrap sm:gap-4">
            <h3 className="min-w-0 basis-full [overflow-wrap:anywhere] text-2xl font-bold tracking-tight sm:basis-auto sm:text-3xl">{headerTitle}</h3>
            <div className="h-px min-w-6 flex-1 bg-line" />
            <div className="flex shrink-0 items-center gap-4">
              <AlbumEditorModeSwitch
                visible={editing}
                surface={editorSurface}
                onSurface={setEditorSurface}
              />
              <AlbumViewModeSwitch
                mode={detailMode}
                onView={() => setDetailMode('view')}
                onEdit={() => setDetailMode('edit')}
              />
            </div>
          </div>

          {headerDescription && <p className="max-w-3xl [overflow-wrap:anywhere] text-sm text-muted">{headerDescription}</p>}
        </div>

        <div
          className={[
            !albumRailOpen && !optionsRailOpen ? 'grid-cols-2 sm:grid-cols-1' : 'grid-cols-1',
            'grid min-h-0 gap-2 sm:gap-3 xl:flex-1 xl:gap-4 xl:transition-[grid-template-columns] xl:duration-500 xl:ease-[cubic-bezier(0.22,1,0.36,1)] xl:grid-cols-[var(--album-detail-columns)] xl:overflow-hidden',
          ].join(' ')}
          style={{ '--album-detail-columns': gridColumns } as CSSProperties}
        >
          <AlbumDetailRail side="left" label="Albums" open={albumRailOpen} onToggle={toggleAlbumRail}>
            <AlbumNav
              albums={albums}
              selectedAlbumSlug={selectedAlbum.slug}
              listClassName="divide-y divide-line border border-line"
              onSelectAlbum={openAlbum}
              onNewAlbum={startNewAlbum}
            />
          </AlbumDetailRail>

          <div className="order-last col-span-full min-w-0 xl:order-none xl:col-span-1 xl:min-h-0 xl:overflow-y-auto xl:[scrollbar-gutter:stable]">
            <GallerySurface
              items={detailItems}
              enableReactions={false}
              filterMode="compact"
              emptyMessage="No photos in this album yet."
              selection={albumSelection}
              ownerControls={{
                visibility: editing || optionsRailOpen ? undefined : {
                  value: albumDraft.status,
                  busy,
                  onChange: (status) => {
                    setAlbumDraft((current) => ({ ...current, status }));
                    setDetailMode('edit');
                  },
                },
                canEmbedAlbum: embedReady && selectedAlbum.status === 'published' && !selectedAlbum.hasPassword,
                embedAlbumDisabledReason: selectedAlbum.hasPassword
                  ? 'Password-protected albums are not embeddable'
                  : selectedAlbum.status === 'published'
                    ? 'Embed settings are still loading'
                    : 'Make the album public to embed it',
                onEmbedAlbum: editing ? undefined : () => onEmbedAlbum(selectedAlbum),
                onReload: () => void reload(),
                onAdd: () => fileInputRef.current?.click(),
                addLabel: 'Upload',
              }}
              toolbarExtras={(
                <>
                  {editing && (
                    <Button variant="solid" className="h-9" onClick={() => void saveAlbum()} disabled={busy || !albumDraft.title.trim()}>
                      <Save size={14} strokeWidth={1.5} />
                      Save
                    </Button>
                  )}
                </>
              )}
              uploadSlot={uploadSlot}
              contentSlot={detailsSlot}
              showCardDetails={editing || preferences.showPhotoTitles}
              cardDecorations={albumCardDecorations}
              cardActions={albumCardActions}
              cardDrag={albumCardDrag}
              renderImage={renderAccountPhotoImage}
              renderInfo={(photo, { close }) => (
                <AccountLightboxInfo
                  photo={photo}
                  busy={busy}
                  canEmbed={selectedAlbum.status === 'published' && !selectedAlbum.hasPassword && photo.visibility === 'visible'}
                  onEdit={() => {
                    close();
                    setDetailMode('edit');
                  }}
                  onPublish={() => void publishOne(photo.id)}
                  onEmbed={() => onEmbedPhoto(photo, selectedAlbum.slug)}
                  embedReady={embedReady}
                />
              )}
            />
          </div>

          <AlbumDetailRail side="right" label="Options" open={optionsRailOpen} onToggle={toggleOptionsRail}>
            <AlbumOptionsRail
              availablePhotos={availablePhotos}
              albumPhotos={albumPhotos}
              photos={photos}
              selectedAlbumSlug={selectedAlbum.slug}
              selectedPhotoIds={selectedPhotoIds}
              albumDraft={albumDraft}
              loading={loading}
              busy={busy}
              selectedPendingGalleryCount={selectedPendingGalleryCount}
              showDetailsFields
              setAlbumDraft={setAlbumDraft}
              saveAlbum={saveAlbum}
              submitSelectedToGallery={submitSelectedToGallery}
              withdrawSelectedFromGallery={withdrawSelectedFromGallery}
              reload={reload}
              className="space-y-4"
            />
          </AlbumDetailRail>
        </div>
      </div>
    );
  }

  if (pageSurface === 'all') {
    return (
      <div className="space-y-5">
        {error && <ErrorBanner message={error} />}
        <AlbumActionBar
          surface={pageSurface}
          selectedCount={selectedPhotoIds.size}
          selectedEmbeddableCount={selectedEmbeddableCount}
          selectedSecondaryCount={selectedPendingGalleryCount}
          visibleCount={photos.length}
          busy={busy}
          embedReady={embedReady}
          allVisibleSelected={allVisibleSelected}
          hasSelectablePhotos={visiblePhotoIds.length > 0}
          onSurface={setPageSurface}
          onReload={() => void reload()}
          onNew={startNewAlbum}
          primaryActionLabel="Submit to public gallery"
          secondaryActionLabel="Withdraw from gallery"
          onPrimaryAction={() => void submitSelectedToGallery()}
          onSecondaryAction={() => void withdrawSelectedFromGallery()}
          onEmbedSelected={() => onEmbedSelected()}
          onSelectAll={() => setAllVisible(!allVisibleSelected)}
        />
        <div className="columns-2 gap-3 sm:columns-3 xl:columns-4">
          {photos.map((photo) => {
            const selected = selectedPhotoIds.has(photo.id);
            return (
            <div key={photo.id} className="group mb-3 break-inside-avoid border border-line">
              <div className="relative">
                <button
                  type="button"
                  onClick={(event) => {
                    if (event.shiftKey) {
                      togglePhotoSelection(photo.id, photos.map((item) => item.id), true);
                      return;
                    }
                    setViewPhotoId(photo.id);
                  }}
                  className="block w-full text-left"
                  aria-label={`Open ${photo.title}`}
                >
                  <AccountPhotoImage photo={photo} accessToken={accessToken} ownerKey={ownerKey} className="w-full object-cover" size="thumb" />
                </button>
                <SelectionPill
                  selected={selected}
                  label={`Select ${photo.title}`}
                  onClick={(event) => togglePhotoSelection(photo.id, photos.map((item) => item.id), event.shiftKey)}
                  className={[
                    'absolute left-2 top-2',
                    selected ? '' : 'opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 focus-visible:opacity-100',
                  ].join(' ')}
                />
              </div>
              {preferences.showPhotoTitles && (
                <div className="border-t border-line p-2">
                  <div className="truncate text-xs font-bold">{photo.title}</div>
                </div>
              )}
            </div>
            );
          })}
          {photos.length === 0 && (
            <div className="border border-line px-6 py-12 text-center text-xs text-muted">
              No images uploaded yet.
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {error && <ErrorBanner message={error} />}
      <AlbumActionBar
        surface={pageSurface}
        selectedCount={selectedPhotoIds.size}
        selectedEmbeddableCount={selectedEmbeddableCount}
        selectedSecondaryCount={selectedPendingGalleryCount}
        visibleCount={albums.length}
        busy={busy}
        embedReady={embedReady}
        allVisibleSelected={false}
        hasSelectablePhotos={false}
        onSurface={setPageSurface}
        onReload={() => void reload()}
        onNew={startNewAlbum}
        primaryActionLabel="Submit to public gallery"
        secondaryActionLabel="Withdraw from gallery"
        onPrimaryAction={() => void submitSelectedToGallery()}
        onSecondaryAction={() => void withdrawSelectedFromGallery()}
        onEmbedSelected={() => onEmbedSelected()}
        onSelectAll={() => undefined}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {albums.map((album) => (
          <AlbumCard
            key={album.slug}
            album={album}
            photos={photos}
            accessToken={accessToken}
            ownerKey={ownerKey}
            preferences={preferences}
            onOpen={() => openAlbum(album)}
          />
        ))}
        {albums.length === 0 && (
          <button
            type="button"
            onClick={startNewAlbum}
            className="flex min-h-64 flex-col items-center justify-center border border-dashed border-line p-8 text-center hover:border-line-strong"
          >
            <FolderOpen size={24} strokeWidth={1.4} />
            <span className="mt-3 text-sm font-bold">Create an album</span>
            <span className="mt-1 text-xs text-muted">Add a title, description, and photos.</span>
          </button>
        )}
      </div>
    </div>
  );
}
