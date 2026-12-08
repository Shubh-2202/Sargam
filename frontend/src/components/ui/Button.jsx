export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  className = '',
  as: Tag = 'button',
  ...props
}) {
  const variants = {
    primary:
      'bg-primary text-on-primary hover:bg-secondary',
    secondary:
      'bg-surface-card text-on-surface border border-outline hover:bg-surface-elevated',
    ghost:
      'bg-transparent text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated',
    outline:
      'bg-transparent text-on-surface border border-outline hover:bg-surface-elevated',
  }
  const sizes = {
    sm: 'px-gutter-md py-gutter-xs text-label-sm',
    md: 'px-gutter-lg py-gutter-sm text-label-lg',
    lg: 'px-gutter-xl py-gutter-md text-title-md',
  }
  return (
    <Tag
      className={`inline-flex items-center justify-center gap-gutter-sm rounded-full font-body font-semibold transition-colors duration-state-change disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {icon && <span className="material-symbols-outlined text-title-md">{icon}</span>}
      {children}
      {iconRight && <span className="material-symbols-outlined text-title-md">{iconRight}</span>}
    </Tag>
  )
}
