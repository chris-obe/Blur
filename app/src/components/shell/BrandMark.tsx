import { Link } from 'react-router-dom';

// The "blur" wordmark: links home (Gallery) and racks focus (optical blur) on hover.
export function BrandMark({ className = '' }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="blur — home"
      className={['brand-rack inline-flex min-h-11 min-w-11 items-center text-lg lg:min-h-9 lg:min-w-9 font-bold tracking-tight text-fg', className].join(' ')}
    >
      blur
    </Link>
  );
}
