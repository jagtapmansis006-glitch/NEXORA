export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  className = '',
  disabled = false,
  loading = false,
  icon: Icon,
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50 disabled:cursor-not-allowed';

  const variants = {
    primary:
      'bg-accent text-surface-0 hover:bg-accent-dim active:scale-[0.98]',
    secondary:
      'bg-surface-2 text-text-primary border border-border hover:bg-surface-3 hover:border-surface-4',
    ghost:
      'text-text-secondary hover:text-text-primary hover:bg-surface-2',
    danger:
      'bg-danger/10 text-danger border border-danger/20 hover:bg-danger/20',
  };

  const sizes = {
    sm: 'text-xs px-2.5 py-1.5 rounded-md',
    md: 'text-sm px-3.5 py-2 rounded-md',
    lg: 'text-sm px-5 py-2.5 rounded-lg',
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : Icon ? (
        <Icon className="w-3.5 h-3.5" strokeWidth={2} />
      ) : null}
      {children}
    </button>
  );
}
