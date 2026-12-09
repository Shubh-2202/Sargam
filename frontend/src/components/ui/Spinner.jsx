import './spinner.css'

/** Small theme spinner used while a track/connection is loading. */
export default function Spinner({ light = false, size = 20, className = '' }) {
  return (
    <span
      className={`sg-spinner ${light ? 'sg-spinner--light' : ''} ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  )
}
