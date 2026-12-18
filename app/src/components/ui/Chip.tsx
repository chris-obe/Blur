import type { ReactNode } from 'react';

interface ChipProps {
  active?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  children: ReactNode;
}

// Keep the toggle and removal actions as separate keyboard targets.
export function Chip({ active, onClick, onRemove, children }: ChipProps) {
  const text = 'px-2.5 py-1';
  const target = 'min-h-11 min-w-11 lg:min-h-8 lg:min-w-8';
  const style = `inline-flex items-center border text-xs tracking-wide select-none transition-colors ${
    active ? 'bg-fg text-bg border-fg' : 'bg-transparent text-fg border-line hover:border-line-strong'
  }`;
  if (onClick && !onRemove) {
    return (
      <button type="button" className={`${style} ${text} ${target}`} aria-pressed={active} onClick={onClick}>
        {children}
      </button>
    );
  }
  return (
    <span className={style}>
      {onClick ? (
        <button type="button" className={`${text} ${target}`} onClick={onClick}>{children}</button>
      ) : <span className={text}>{children}</span>}
      {onRemove && (
        <button type="button" className={target} onClick={onRemove}>
          <span className="sr-only">Remove {children}</span>
          <span aria-hidden>×</span>
        </button>
      )}
    </span>
  );
}
