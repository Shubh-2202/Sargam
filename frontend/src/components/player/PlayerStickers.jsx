/** A few faint hand-drawn stickers behind the desktop player bar. */
export default function PlayerStickers() {
  return (
    <div className="sgd-player__stickers" aria-hidden="true">
      <svg className="sgd-player__sticker sgd-player__sticker--note" viewBox="0 0 80 80">
        <path d="M26 58 V22 L58 15 V50" />
        <ellipse cx="20" cy="60" rx="8" ry="6" transform="rotate(-14 20 60)" />
        <ellipse cx="52" cy="52" rx="8" ry="6" transform="rotate(-14 52 52)" />
        <path d="M31 26 L53 21" />
      </svg>
      <svg className="sgd-player__sticker sgd-player__sticker--heart" viewBox="0 0 80 80">
        <path d="M40 62 C18 48 10 36 13 26 C16 16 29 14 36 24 C40 29 40 32 40 32 C40 32 41 28 46 23 C53 15 65 18 67 28 C70 39 59 49 40 62 Z" />
      </svg>
      <svg className="sgd-player__sticker sgd-player__sticker--wave" viewBox="0 0 120 80">
        <path d="M6 48 H18 L24 24 L32 62 L40 36 L48 52 L56 18 L64 60 L72 32 L80 46 L88 26 L96 56 L104 38 L114 48" />
      </svg>
    </div>
  )
}
