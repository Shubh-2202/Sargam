import './decor.css'

/**
 * SARGAM hand-drawn doodle background.
 *
 * Decorative only. The full 15-illustration set from the design package is
 * reproduced here as inline vectors (no stock images, no emoji), then scattered
 * per screen with different coordinates. Everything is static and painted on a
 * non-interactive layer that sits behind the interface (`.sgd-doodles`).
 *
 * Colour balance follows the design system: ~55% white (#FFFFFF) strokes and
 * ~45% SARGAM red (#E50914) strokes, transparent interiors, marker-style caps.
 */

const WHITE = '#FFFFFF'
const RED = '#E50914'

const svgBase = {
  fill: 'none',
  stroke: WHITE,
  strokeWidth: 2.2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
}

/* ------------------------------------------------------------------ the 15 */

function Headphones() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} strokeWidth={2.4}>
      <path d="M26 66 C24 34, 42 20, 60 20 C79 20, 96 35, 94 66" />
      <path d="M31 62 C30 39, 45 26, 60 26 C75 26, 89 39, 89 62" strokeWidth={1.5} opacity="0.7" />
      <rect x="18" y="60" width="16" height="32" rx="7" transform="rotate(-6 26 76)" />
      <rect x="86" y="60" width="16" height="32" rx="7" transform="rotate(6 94 76)" />
      <path d="M22 68 L22 84 M98 68 L98 84" strokeWidth={1.6} />
      <path d="M44 102 C50 107, 62 108, 66 98" stroke={RED} strokeWidth={1.8} />
    </svg>
  )
}

function Guitar() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} stroke={RED} strokeWidth={2.3}>
      <g transform="rotate(-32 60 60)">
        <path d="M55 16 L65 14 L67 28 L53 28 Z" />
        <path d="M56 28 L57 60 M64 28 L63 60" />
        <path d="M48 62 C38 64, 34 74, 41 82 C36 90, 42 104, 58 104 C74 104, 82 92, 76 82 C83 73, 78 62, 68 60 L64 60 L56 60 Z" />
        <rect x="52" y="72" width="16" height="6" rx="2" stroke={WHITE} strokeWidth={1.6} />
        <circle cx="70" cy="90" r="2.2" />
        <circle cx="64" cy="94" r="2.2" />
      </g>
    </svg>
  )
}

function Vinyl() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} strokeWidth={2.2}>
      <path d="M60 16 C85 15, 104 35, 104 60 C104 86, 84 104, 59 104 C33 104, 16 84, 16 59 C16 35, 35 16, 60 16 Z" />
      <path d="M60 26 C79 26, 94 41, 94 60 C94 79, 78 94, 59 94" strokeWidth={1.4} opacity="0.65" />
      <path d="M30 46 C26 55, 26 67, 31 76" strokeWidth={1.4} opacity="0.65" />
      <circle cx="60" cy="60" r="15" stroke={RED} strokeWidth={2.3} />
      <circle cx="60" cy="60" r="4" stroke={RED} strokeWidth={2} />
    </svg>
  )
}

function Cassette() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} strokeWidth={2.2}>
      <rect x="16" y="34" width="88" height="54" rx="6" transform="rotate(-4 60 61)" />
      <rect x="26" y="43" width="68" height="26" rx="3" transform="rotate(-4 60 56)" strokeWidth={1.6} />
      <circle cx="42" cy="57" r="7" />
      <circle cx="77" cy="54" r="7" />
      <path d="M49 56 L70 54" stroke={RED} strokeWidth={1.8} />
      <path d="M34 86 L40 76 L80 73 L86 83" strokeWidth={1.6} />
    </svg>
  )
}

function Keyboard() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} strokeWidth={2.1}>
      <path d="M16 40 L104 36 L102 82 L18 86 Z" />
      <path d="M34 39 L35 85 M52 38 L53 84 M70 37 L71 83 M88 37 L89 82" strokeWidth={1.6} />
      <path d="M29 40 L30 64 L39 64 L38 39" stroke={RED} strokeWidth={2.4} />
      <path d="M47 39 L48 63 L57 63 L56 38" stroke={RED} strokeWidth={2.4} />
      <path d="M83 37 L84 61 L93 61 L92 37" stroke={RED} strokeWidth={2.4} />
    </svg>
  )
}

function Notes() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} stroke={RED} strokeWidth={2.5}>
      <path d="M36 82 L38 30 L84 22 L82 74" />
      <path d="M38 40 L84 32" strokeWidth={2} />
      <ellipse cx="29" cy="83" rx="10" ry="7" transform="rotate(-18 29 83)" />
      <ellipse cx="73" cy="75" rx="10" ry="7" transform="rotate(-18 73 75)" />
      <path d="M96 42 L97 68" stroke={WHITE} strokeWidth={2} />
      <ellipse cx="91" cy="69" rx="6" ry="4.5" transform="rotate(-18 91 69)" stroke={WHITE} strokeWidth={2} />
    </svg>
  )
}

function SoundWaves() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} strokeWidth={2.2}>
      <circle cx="28" cy="60" r="6" stroke={RED} strokeWidth={2.4} />
      <path d="M44 45 C52 54, 52 66, 44 75" />
      <path d="M58 34 C72 48, 72 72, 58 86" />
      <path d="M74 24 C94 44, 94 76, 74 96" stroke={RED} />
    </svg>
  )
}

function Waveform() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} stroke={RED} strokeWidth={2.4}>
      <path d="M12 60 L22 60 L28 42 L35 78 L43 26 L51 92 L59 38 L67 74 L75 20 L83 88 L91 48 L98 64 L108 60" />
    </svg>
  )
}

function Microphone() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} strokeWidth={2.2}>
      <rect x="46" y="20" width="28" height="44" rx="14" transform="rotate(8 60 42)" />
      <path d="M50 34 L72 37 M48 44 L71 47" strokeWidth={1.6} />
      <path d="M36 52 C34 74, 48 82, 58 82 C70 82, 82 72, 82 54" stroke={RED} />
      <path d="M58 82 L56 102 M42 102 L72 100" />
    </svg>
  )
}

function Equalizer() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} strokeWidth={2.6} strokeLinejoin="miter">
      <path d="M24 88 L24 52" />
      <path d="M40 88 L40 30" stroke={RED} />
      <path d="M56 88 L56 44" />
      <path d="M72 88 L72 22" stroke={RED} />
      <path d="M88 88 L88 58" />
      <path d="M18 96 L96 95" strokeWidth={1.8} opacity="0.6" />
    </svg>
  )
}

function Crown() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} stroke={RED} strokeWidth={2.4}>
      <path d="M22 82 L18 42 L42 60 L60 32 L78 60 L102 42 L96 82 Z" />
      <path d="M24 90 L94 89" strokeWidth={2} />
      <circle cx="60" cy="25" r="3" stroke={WHITE} strokeWidth={1.8} />
    </svg>
  )
}

function Sparkles() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} strokeWidth={2.2}>
      <path d="M48 24 C49 42, 54 47, 72 48 C54 49, 49 54, 48 72 C47 54, 42 49, 24 48 C42 47, 47 42, 48 24 Z" />
      <path d="M86 64 C87 74, 90 77, 100 78 C90 79, 87 82, 86 92 C85 82, 82 79, 72 78 C82 77, 85 74, 86 64 Z" stroke={RED} />
      <path d="M28 78 L36 86 M36 78 L28 86" stroke={RED} strokeWidth={2} />
    </svg>
  )
}

function Heart() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} stroke={RED} strokeWidth={2.5}>
      <path d="M60 94 C34 76, 20 60, 22 42 C24 28, 38 22, 50 30 C55 34, 58 39, 60 44 C62 38, 66 33, 72 29 C84 22, 98 29, 98 44 C98 62, 82 78, 60 94 Z" />
      <path d="M34 40 C36 35, 42 32, 46 34" stroke={WHITE} strokeWidth={1.6} />
    </svg>
  )
}

function Bolt() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} strokeWidth={2.4}>
      <path d="M68 18 L34 62 L58 62 L48 102 L86 52 L61 52 Z" />
    </svg>
  )
}

function Arrows() {
  return (
    <svg viewBox="0 0 120 120" {...svgBase} stroke={RED} strokeWidth={2.2}>
      <path d="M22 78 C36 44, 62 34, 92 40" />
      <path d="M78 30 L94 40 L80 52" />
      <path d="M26 94 C44 88, 68 90, 88 96" stroke={WHITE} strokeWidth={1.8} />
      <path d="M32 24 C38 20, 44 26, 50 22" stroke={WHITE} strokeWidth={1.8} />
    </svg>
  )
}

const DOODLES = {
  headphones: Headphones,
  guitar: Guitar,
  vinyl: Vinyl,
  cassette: Cassette,
  keyboard: Keyboard,
  notes: Notes,
  soundwaves: SoundWaves,
  waveform: Waveform,
  microphone: Microphone,
  equalizer: Equalizer,
  crown: Crown,
  sparkles: Sparkles,
  heart: Heart,
  bolt: Bolt,
  arrows: Arrows,
}

/* ---------------------------------------------------------- compositions */
/* Every screen gets a different tail. Sizes use viewport units so the layer
   scales cleanly from 1280px to 1920px without re-laying out. */

const EDGE_TOP_LEFT = { top: '-9vh', left: '-7vw', width: '19vw', rotate: -12, opacity: 0.32 }
const EDGE_TOP_RIGHT = { top: '-7vh', right: '-6vw', width: '17vw', rotate: 14, opacity: 0.3 }
const EDGE_BOTTOM_LEFT = { bottom: '-6vh', left: '-5vw', width: '15vw', rotate: 8, opacity: 0.3 }
const EDGE_BOTTOM_RIGHT = { bottom: '-4vh', right: '-4vw', width: '16vw', rotate: -10, opacity: 0.34 }

const COMPOSITIONS = {
  home: [
    { name: 'vinyl', ...EDGE_TOP_LEFT, opacity: 0.38 },
    { name: 'headphones', top: '4vh', right: '14vw', width: '11vw', rotate: 12, opacity: 0.4 },
    { name: 'notes', top: '7vh', right: '1vw', width: '7vw', rotate: -8, opacity: 0.5 },
    { name: 'waveform', top: '1.5vh', left: '30vw', width: '22vw', rotate: -3, opacity: 0.42 },
    { name: 'guitar', top: '30vh', right: '-7vw', width: '13vw', rotate: 12, opacity: 0.44 },
    { name: 'cassette', bottom: '14vh', left: '-3vw', width: '13vw', rotate: 6, opacity: 0.32 },
    { name: 'keyboard', bottom: '5vh', right: '-1vw', width: '15vw', rotate: -12, opacity: 0.34 },
    { name: 'bolt', top: '52vh', left: '8vw', width: '4vw', rotate: 12, opacity: 0.4 },
  ],
  search: [
    { name: 'microphone', top: '2vh', left: '2vw', width: '11vw', rotate: -10, opacity: 0.36 },
    { name: 'soundwaves', top: '6vh', right: '-4vw', width: '14vw', rotate: 10, opacity: 0.42 },
    { name: 'sparkles', top: '34vh', left: '-3vw', width: '9vw', rotate: -6, opacity: 0.4 },
    { name: 'waveform', bottom: '8vh', right: '6vw', width: '20vw', rotate: 4, opacity: 0.34 },
    { name: 'notes', bottom: '3vh', left: '12vw', width: '6vw', rotate: 16, opacity: 0.48 },
    { name: 'arrows', top: '62vh', right: '1vw', width: '8vw', rotate: -8, opacity: 0.34 },
  ],
  library: [
    { name: 'cassette', top: '-6vh', left: '24vw', width: '17vw', rotate: -8, opacity: 0.32 },
    { name: 'vinyl', top: '10vh', right: '-6vw', width: '15vw', rotate: 18, opacity: 0.36 },
    { name: 'keyboard', top: '48vh', left: '-6vw', width: '14vw', rotate: 10, opacity: 0.34 },
    { name: 'equalizer', bottom: '6vh', right: '12vw', width: '9vw', rotate: -4, opacity: 0.44 },
    { name: 'heart', bottom: '-4vh', left: '38vw', width: '8vw', rotate: -12, opacity: 0.4 },
  ],
  liked: [
    { name: 'headphones', top: '-5vh', right: '-4vw', width: '21vw', rotate: 12, opacity: 0.34 },
    { name: 'notes', top: '14vh', left: '-3vw', width: '14vw', rotate: -10, opacity: 0.46 },
    { name: 'vinyl', top: '44vh', right: '-6vw', width: '18vw', rotate: 12, opacity: 0.32 },
    { name: 'heart', bottom: '22vh', left: '-4vw', width: '13vw', rotate: -8, opacity: 0.44 },
    { name: 'crown', top: '3vh', right: '10vw', width: '9vw', rotate: 8, opacity: 0.44 },
    { name: 'sparkles', bottom: '8vh', right: '2vw', width: '10vw', rotate: 12, opacity: 0.4 },
  ],
  detail: [
    { name: 'vinyl', top: '-8vh', right: '18vw', width: '18vw', rotate: 10, opacity: 0.32 },
    { name: 'guitar', top: '12vh', left: '-7vw', width: '15vw', rotate: -14, opacity: 0.38 },
    { name: 'waveform', bottom: '6vh', left: '22vw', width: '22vw', rotate: 2, opacity: 0.3 },
    { name: 'sparkles', bottom: '18vh', right: '0vw', width: '7vw', rotate: 12, opacity: 0.44 },
    { name: 'bolt', top: '54vh', left: '4vw', width: '4vw', rotate: -10, opacity: 0.36 },
  ],
  profile: [
    { name: 'crown', top: '-5vh', left: '6vw', width: '10vw', rotate: -12, opacity: 0.36 },
    { name: 'headphones', top: '2vh', right: '6vw', width: '13vw', rotate: 12, opacity: 0.34 },
    { name: 'heart', top: '46vh', left: '-5vw', width: '11vw', rotate: -8, opacity: 0.38 },
    { name: 'notes', bottom: '10vh', right: '8vw', width: '7vw', rotate: 14, opacity: 0.42 },
    { name: 'soundwaves', bottom: '-6vh', left: '40vw', width: '14vw', rotate: 6, opacity: 0.3 },
  ],
  nowplaying: [
    { name: 'soundwaves', top: '-4vh', left: '4vw', width: '18vw', rotate: -6, opacity: 0.32 },
    { name: 'microphone', top: '8vh', right: '-5vw', width: '15vw', rotate: 10, opacity: 0.38 },
    { name: 'sparkles', bottom: '10vh', left: '-3vw', width: '8vw', rotate: 8, opacity: 0.42 },
    { name: 'equalizer', bottom: '-3vh', right: '10vw', width: '12vw', rotate: -6, opacity: 0.32 },
  ],
  queue: [
    { name: 'cassette', top: '-4vh', right: '8vw', width: '15vw', rotate: 8, opacity: 0.3 },
    { name: 'notes', top: '16vh', left: '-4vw', width: '9vw', rotate: -12, opacity: 0.42 },
    { name: 'vinyl', bottom: '2vh', right: '-5vw', width: '14vw', rotate: -14, opacity: 0.32 },
    { name: 'arrows', bottom: '20vh', left: '4vw', width: '7vw', rotate: 10, opacity: 0.36 },
  ],
  mobile: [
    { name: 'headphones', top: '-4vh', right: '-6vw', width: '34vw', rotate: 14, opacity: 0.26 },
    { name: 'notes', top: '18vh', left: '-4vw', width: '20vw', rotate: -10, opacity: 0.34 },
    { name: 'waveform', top: '46vh', right: '-8vw', width: '34vw', rotate: 4, opacity: 0.24 },
    { name: 'heart', bottom: '22vh', left: '-6vw', width: '22vw', rotate: -8, opacity: 0.28 },
    { name: 'sparkles', bottom: '6vh', right: '4vw', width: '16vw', rotate: 10, opacity: 0.34 },
  ],
}

function styleFor(p) {
  const style = { opacity: p.opacity }
  if (p.top !== undefined) style.top = p.top
  if (p.bottom !== undefined) style.bottom = p.bottom
  if (p.left !== undefined) style.left = p.left
  if (p.right !== undefined) style.right = p.right
  style.width = p.width
  style.height = 'auto'
  if (p.rotate) style.transform = `rotate(${p.rotate}deg)`
  return style
}

/**
 * Render the doodle layer for a screen.
 *
 * `variant` selects the composition; `kind` picks the desktop or mobile set so
 * each viewport only paints the doodles designed for it.
 */
export default function Doodles({ variant = 'home', kind = 'desktop' }) {
  const list = COMPOSITIONS[variant] || COMPOSITIONS.home

  return (
    <div
      className={`sgd-doodles sgd-doodles--${kind}`}
      aria-hidden="true"
    >
      {list.map((p, i) => {
        const Def = DOODLES[p.name]
        if (!Def) return null
        return (
          <div key={`${p.name}-${i}`} className="sgd-doodle" style={styleFor(p)}>
            <Def />
          </div>
        )
      })}
    </div>
  )
}
