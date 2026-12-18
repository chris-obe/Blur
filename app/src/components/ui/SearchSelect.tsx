import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { ChevronDown, Check } from 'lucide-react';
import { groupByMaker } from '../../lib/group';

export interface SelectOption {
  id: string;
  label: string;
  maker: string;
}

interface Props {
  options: SelectOption[];
  value: string;
  onChange: (id: string) => void;
  placeholder?: string;
  showMakerInTrigger?: boolean;
  label?: string;
  triggerRef?: Ref<HTMLButtonElement>;
}

function searchableText(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

// Single-select searchable dropdown with brand (maker) group headers — the
// single-select sibling of LensMultiSelect, used for camera pickers.
export function SearchSelect({ options, value, onChange, placeholder, label, triggerRef, showMakerInTrigger = true }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      setOpen(false);
      ref.current?.querySelector('button')?.focus();
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const groups = useMemo(() => {
    const needle = searchableText(q.trim());
    const filtered = needle
      ? options.filter((o) => searchableText(`${o.maker} ${o.label}`).includes(needle))
      : options;
    return groupByMaker(filtered);
  }, [options, q]);

  const selected = options.find((o) => o.id === value);
  const triggerText = selected
    ? (showMakerInTrigger ? `${selected.maker} ${selected.label}` : selected.label)
    : (placeholder ?? 'Select…');

  const choose = (id: string) => {
    onChange(id);
    ref.current?.querySelector('button')?.focus();
    setOpen(false);
    setQ('');
  };

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        ref={triggerRef}
        aria-expanded={open}
        aria-label={label ? `${label}, ${triggerText}` : undefined}
        onClick={() => setOpen((o) => !o)}
        className="control-target flex w-full items-center justify-between border border-line bg-transparent px-2 py-1.5 text-xs outline-none hover:border-line-strong"
      >
        <span className={selected ? 'truncate' : 'truncate text-muted'}>{triggerText}</span>
        <ChevronDown size={14} strokeWidth={1.5} className="ml-1 shrink-0 text-muted" />
      </button>
      {open && (
        <div className="absolute z-50 mt-1 w-full overflow-hidden border border-line bg-surface">
          <div className="border-b border-line p-2">
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label={label ? `Search ${label}` : 'Search options'}
              placeholder="Search…"
              className="w-full border border-line bg-transparent px-2 py-1 text-xs outline-none focus:border-line-strong"
            />
          </div>
          <div className="max-h-56 overflow-y-auto">
            {groups.length === 0 && <div className="px-3 py-3 text-xs text-muted">No matches.</div>}
            {groups.map(([maker, opts]) => (
              <div key={maker}>
                {maker && <div className="label sticky top-0 bg-surface px-3 py-1.5">{maker}</div>}
                {opts.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => choose(o.id)}
                    className="control-target flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-faint"
                  >
                    <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center">
                      {o.id === value && <Check size={12} strokeWidth={2.5} />}
                    </span>
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{o.label}</span>
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
