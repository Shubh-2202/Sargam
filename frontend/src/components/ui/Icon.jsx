export default function Icon({ name, className = '', fill = false, size }) {
  const style = size ? { fontSize: size } : undefined
  return (
    <span
      className={`material-symbols-outlined ${fill ? 'ms-fill' : ''} ${className}`}
      style={style}
      aria-hidden="true"
    >
      {name}
    </span>
  )
}
