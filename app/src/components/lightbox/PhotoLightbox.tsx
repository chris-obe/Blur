import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';
import { useModalDialog } from '../../hooks/useModalDialog';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface PhotoLightboxEntry {
  id: string;
  title: string;
  src?: string;
  morph?: boolean;
}

interface Props<T extends PhotoLightboxEntry> {
  entries: T[];
  index: number;
  onIndex: (index: number) => void;
  onClose: () => void;
  getAnchorRect?: (id: string) => DOMRect | null;
  renderInfo: (entry: T, context: { index: number; count: number; close: () => void }) => ReactNode;
  renderImage?: (entry: T, className: string) => ReactNode;
}

const FRAME_SPRING = { type: 'spring', stiffness: 320, damping: 34 } as const;
const LIGHTBOX_EASE = [0.22, 1, 0.36, 1] as const;
const FADE_DURATION = 0.2;
const PANEL_DURATION = 0.24;

const slide = {
  enter: (d: number) => ({ x: d >= 0 ? 28 : -28, opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (d: number) => ({ x: d >= 0 ? -28 : 28, opacity: 0 }),
};

function flip(target: DOMRect, base: DOMRect) {
  return {
    x: target.left - base.left,
    y: target.top - base.top,
    scaleX: target.width / base.width,
    scaleY: target.height / base.height,
  };
}

export function PhotoLightbox<T extends PhotoLightboxEntry>({
  entries,
  index,
  onIndex,
  onClose,
  getAnchorRect,
  renderInfo,
  renderImage,
}: Props<T>) {
  const [dir, setDir] = useState(0);
  const current = entries[index];
  const dialog = useModalDialog(!!current);
  const reduce = useReducedMotion();
  const many = entries.length > 1;

  const frameRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const closingRef = useRef(false);
  const currentIdRef = useRef(current?.id);
  const morphRef = useRef(current?.morph);
  currentIdRef.current = current?.id;
  morphRef.current = current?.morph;

  const go = useCallback(
    (delta: number) => {
      setDir(delta);
      onIndex((index + delta + entries.length) % entries.length);
    },
    [entries.length, index, onIndex],
  );

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (reduce) return;
    if (backdropRef.current) animate(backdropRef.current, { opacity: [0, 1] }, { duration: FADE_DURATION, ease: LIGHTBOX_EASE });
    if (panelRef.current) animate(panelRef.current, { opacity: [0, 1], x: [18, 0] }, { duration: PANEL_DURATION, ease: LIGHTBOX_EASE });
    if (!frame) return;
    const origin = morphRef.current && getAnchorRect ? getAnchorRect(currentIdRef.current!) : null;
    if (origin) {
      const t = flip(origin, frame.getBoundingClientRect());
      animate(
        frame,
        { x: [t.x, 0], y: [t.y, 0], scaleX: [t.scaleX, 1], scaleY: [t.scaleY, 1], opacity: [0.5, 1] },
        FRAME_SPRING,
      );
    } else {
      animate(frame, { opacity: [0, 1], scale: [0.965, 1] }, { duration: FADE_DURATION, ease: LIGHTBOX_EASE });
    }
    // run once on open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    if (reduce) { onClose(); return; }
    const frame = frameRef.current;
    if (backdropRef.current) animate(backdropRef.current, { opacity: 0 }, { duration: FADE_DURATION, ease: LIGHTBOX_EASE });
    if (panelRef.current) animate(panelRef.current, { opacity: 0, x: 18 }, { duration: 0.18, ease: LIGHTBOX_EASE });
    const target = morphRef.current && getAnchorRect ? getAnchorRect(currentIdRef.current!) : null;
    if (frame && target) {
      const t = flip(target, frame.getBoundingClientRect());
      animate(frame, { ...t, opacity: 0.5 }, FRAME_SPRING).then(onClose);
    } else if (frame) {
      animate(frame, { opacity: 0, scale: 0.965 }, { duration: 0.18, ease: LIGHTBOX_EASE }).then(onClose);
    } else {
      onClose();
    }
  }, [getAnchorRect, onClose, reduce]);

  if (!current) return null;

  const imageClassName = 'h-full w-full object-contain p-2';

  return (
    <dialog
      ref={dialog}
      aria-label={current.title || 'Photo viewer'}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-transparent p-0 text-fg backdrop:bg-transparent"
      onCancel={(event) => { event.preventDefault(); doClose(); }}
      onKeyDown={(event) => {
        if (!many || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        if ((event.target as HTMLElement).closest('input, textarea, select, [contenteditable], [role="combobox"]')) return;
        if (event.key === 'ArrowRight') go(1);
        if (event.key === 'ArrowLeft') go(-1);
      }}
    >
      <div
        ref={backdropRef}
        className="fixed inset-0 z-40 bg-bg/90 backdrop-blur-sm"
        style={{ opacity: reduce ? 1 : 0 }}
        onClick={doClose}
      />

      <div className="pointer-events-none fixed inset-0 z-50 flex flex-col pt-12 md:flex-row md:pt-0">
        <div className="relative flex h-[46dvh] min-h-0 shrink-0 p-3 md:h-auto md:flex-1 md:p-10">
          {many && (
            <NavButton side="left" onClick={() => go(-1)}>
              <ChevronLeft size={22} strokeWidth={1.5} />
            </NavButton>
          )}

          <div
            ref={frameRef}
            style={{ transformOrigin: 'top left' }}
            className="pointer-events-auto relative mx-auto h-full w-full max-w-[1100px] overflow-hidden border border-line-strong bg-surface"
          >
            <AnimatePresence custom={dir} initial={false}>
              <motion.div
                key={current.id}
                custom={dir}
                variants={slide}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: reduce ? 0 : 0.24, ease: LIGHTBOX_EASE }}
                className="absolute inset-0"
              >
                {renderImage ? (
                  renderImage(current, imageClassName)
                ) : (
                  <img src={current.src} alt={current.title} className={imageClassName} />
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          {many && (
            <NavButton side="right" onClick={() => go(1)}>
              <ChevronRight size={22} strokeWidth={1.5} />
            </NavButton>
          )}
        </div>

        <div
          ref={panelRef}
          style={{ opacity: reduce ? 1 : 0 }}
          className="pointer-events-auto flex min-h-0 w-full flex-1 flex-col border-t border-line bg-surface md:w-[400px] md:flex-none md:border-l md:border-t-0 xl:w-[420px]"
        >
          <div className="absolute inset-x-0 top-0 flex h-12 shrink-0 items-center justify-between border-b border-line bg-surface px-4 md:static md:h-14 md:px-5">
            <span aria-live="polite" className="label tabular-nums">
              {index + 1} / {entries.length}
            </span>
            <button type="button" className="grid h-11 w-11 place-items-center lg:h-9 lg:w-9" onClick={doClose} aria-label="Close">
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4 md:p-5">
            {renderInfo(current, { index, count: entries.length, close: doClose })}
          </div>
        </div>
      </div>
    </dialog>
  );
}

function NavButton({
  side,
  onClick,
  children,
}: {
  side: 'left' | 'right';
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={side === 'left' ? 'Previous' : 'Next'}
      className={[
        'pointer-events-auto absolute top-1/2 z-10 flex h-12 w-12 -translate-y-1/2 items-center justify-center border border-line bg-surface transition-colors hover:border-line-strong',
        side === 'left' ? 'left-2 md:left-4' : 'right-2 md:right-4',
      ].join(' ')}
    >
      {children}
    </button>
  );
}
