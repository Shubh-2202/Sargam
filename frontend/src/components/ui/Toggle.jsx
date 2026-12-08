export default function Toggle({ checked, onChange, disabled = false, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-state-change disabled:opacity-50 ${
        checked ? 'bg-primary' : 'bg-surface-elevated border border-outline'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 rounded-full transition-transform duration-state-change ${
          checked
            ? 'translate-x-6 bg-on-primary'
            : 'translate-x-1 bg-on-surface-muted'
        }`}
      />
    </button>
  )
}
