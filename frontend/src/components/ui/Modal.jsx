import { useEffect } from 'react'

export default function Modal({ open, onClose, title, children, footer }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e) => e.key === 'Escape' && onClose?.()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-gutter-md">
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative w-full max-w-md rounded-lg bg-surface-container border border-outline p-gutter-lg flex flex-col gap-gutter-md animate-[fadeIn_150ms_ease-out]">
        <div className="flex items-center justify-between gap-gutter-md">
          <h2 className="font-headline text-headline-md text-on-surface">{title}</h2>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated"
          >
            <span className="material-symbols-outlined text-title-md">close</span>
          </button>
        </div>
        <div>{children}</div>
        {footer && <div className="flex justify-end gap-gutter-sm pt-gutter-sm">{footer}</div>}
      </div>
    </div>
  )
}
