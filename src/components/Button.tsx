interface Props {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: 'gold' | 'ghost';
  className?: string;
  disabled?: boolean;
}

export default function Button({ children, onClick, variant = 'gold', className = '', disabled }: Props) {
  const base =
    'group relative inline-flex items-center justify-center gap-3 rounded-full px-9 py-4 text-[13px] font-medium uppercase tracking-[0.22em] transition-all duration-500 focus:outline-none focus-visible:ring-2 focus-visible:ring-champagne-300/60 disabled:opacity-40 disabled:pointer-events-none';
  const styles =
    variant === 'gold'
      ? 'bg-champagne-300/95 text-ink hover:bg-champagne-200 shadow-[0_0_35px_rgba(207,168,96,0.25)] hover:shadow-[0_0_55px_rgba(207,168,96,0.45)]'
      : 'border border-white/15 text-neutral-300 hover:border-champagne-300/50 hover:text-champagne-100 bg-white/[0.02] hover:bg-white/[0.05] backdrop-blur-sm';

  return (
    <button type="button" onClick={onClick} disabled={disabled} className={`${base} ${styles} ${className}`}>
      {variant === 'gold' && (
        <span className="halo pointer-events-none absolute -inset-1 rounded-full bg-champagne-300/25 blur-xl" aria-hidden />
      )}
      <span className="relative">{children}</span>
    </button>
  );
}
