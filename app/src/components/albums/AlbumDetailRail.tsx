import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight, PanelLeft, PanelRight } from 'lucide-react';

export function AlbumDetailRail({
  side,
  label,
  open,
  onToggle,
  children,
}: {
  side: 'left' | 'right';
  label: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const Icon = side === 'left' ? PanelLeft : PanelRight;
  const Arrow = side === 'left'
    ? open ? ChevronLeft : ChevronRight
    : open ? ChevronRight : ChevronLeft;

  return (
    <aside className="flex min-w-0 flex-col xl:min-h-0 xl:overflow-hidden border border-line bg-bg/70">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label={label}
        className={[
          'flex h-11 w-full shrink-0 items-center justify-center gap-2 border-b border-line px-2 text-[11px] uppercase tracking-[0.18em] transition-colors hover:border-line-strong',
          open ? 'bg-fg text-bg dark:border-[var(--control-edge)] dark:bg-faint dark:text-fg' : 'bg-transparent text-muted hover:text-fg',
        ].join(' ')}
      >
        <Icon size={14} strokeWidth={1.5} />
        <span className={open ? 'min-w-0 truncate' : 'xl:hidden'}>{label}</span>
        <Arrow size={13} strokeWidth={1.5} />
      </button>

      <div
        aria-hidden={!open}
        className={open ? 'p-3 xl:min-h-0 xl:flex-1 xl:overflow-y-auto xl:[scrollbar-gutter:stable]' : 'hidden'}
      >
        {children}
      </div>

      <div
        aria-hidden={open}
        className={open ? 'hidden' : 'hidden min-h-0 flex-1 items-start justify-center px-1 py-4 xl:flex'}
      >
        <span className="[writing-mode:vertical-rl] rotate-180 text-[10px] uppercase tracking-[0.22em] text-muted">
          {label}
        </span>
      </div>
    </aside>
  );
}
