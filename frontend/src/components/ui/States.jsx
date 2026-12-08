export function Loader({ label = 'Loading' }) {
  return (
    <div className="flex items-center justify-center gap-gutter-sm text-on-surface-muted py-gutter-xl">
      <span className="h-5 w-5 rounded-full border-2 border-outline border-t-primary animate-spin" />
      <span className="text-body-md">{label}</span>
    </div>
  )
}

export function Skeleton({ className = '' }) {
  return <div className={`animate-pulse rounded bg-surface-elevated ${className}`} />
}

export function SkeletonCard() {
  return (
    <div className="rounded-md bg-surface-card p-gutter-md flex flex-col gap-gutter-sm">
      <Skeleton className="aspect-square w-full" />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-3 w-1/2" />
    </div>
  )
}

export function EmptyState({ icon = 'music_off', title, message, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-gutter-md py-gutter-xl px-gutter-lg">
      <div className="w-16 h-16 rounded-full bg-surface-card flex items-center justify-center">
        <span className="material-symbols-outlined text-headline-lg text-on-surface-muted">
          {icon}
        </span>
      </div>
      <div className="flex flex-col gap-gutter-xs">
        <h3 className="font-headline text-headline-md text-on-surface">{title}</h3>
        {message && <p className="text-body-md text-on-surface-muted max-w-sm">{message}</p>}
      </div>
      {action}
    </div>
  )
}

export function ErrorState({ message = 'Something went wrong', onRetry }) {
  return (
    <div className="flex flex-col items-center justify-center text-center gap-gutter-md py-gutter-xl px-gutter-lg">
      <div className="w-16 h-16 rounded-full bg-surface-card flex items-center justify-center">
        <span className="material-symbols-outlined text-headline-lg text-error">
          error
        </span>
      </div>
      <p className="text-body-md text-on-surface-muted max-w-sm">{message}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm text-label-lg hover:bg-secondary transition-colors duration-state-change"
        >
          Try again
        </button>
      )}
    </div>
  )
}
