export default function Button({ children, loading, variant = 'primary', className = '', ...props }) {
  const base = 'w-full rounded-lg py-2.5 font-medium text-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed active:scale-[0.98]';

  const variants = {
    primary: 'bg-ink text-paper hover:bg-ink-soft',
    gold: 'bg-gold text-ink hover:brightness-95',
    ghost: 'bg-transparent text-ink border border-hairline hover:bg-paper',
  };

  return (
    <button className={`${base} ${variants[variant]} ${className}`} disabled={loading || props.disabled} {...props}>
      {loading ? (
        <span className="inline-flex items-center justify-center gap-2">
          <span className="h-3.5 w-3.5 rounded-full border-2 border-current border-t-transparent animate-spin" />
          Please wait
        </span>
      ) : (
        children
      )}
    </button>
  );
}
