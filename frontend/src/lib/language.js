const DEVANAGARI = /[\u0900-\u097F]/

// Clear Hindi/Bollywood/Indian-language artists and labels. Everything else is
// treated as English unless the title contains Devanagari or common Hindi words.
const HINDI_ARTISTS = [
  'arijit singh',
  'atif aslam',
  'jubin nautiyal',
  'shreya ghoshal',
  'lata mangeshkar',
  'kishore kumar',
  'sonu nigam',
  'pritam',
  'mithoon',
  'amitabh bhattacharya',
  'sachin-jigar',
  't-series',
  'saregama',
  'zee music',
  'yrf',
  'tips',
  'sony music india',
  'anuv jain',
  'the local train',
  'rahat fateh ali khan',
  'neha kakkar',
  'armaan malik',
  'badshah',
  'diljit dosanjh',
  'guru randhawa',
  'ap dhillon',
  'karan aujla',
  'shubh',
]

const HINDI_WORDS =
  /\b(tum|tera|teri|tere|mere|mera|meri|dil|pyar|pyaar|ishq|raat|raatein|raaton|hum|tu|hai|hain|kya|kaise|jaan|sanam|yaar|baat|aankhein|aankhon|chand|sapna|sapne|humnava|humnawa|kesariya|sahiba|arz|kiya|mohabbat|dhadkan|zindagi|khuda|rabba|maula|sajna|saath|judai|judaai|bewafa|barish|baarishein|mishri|kasoor|choo|alag|aasmaan|aaoge|kabhi|mujhko|itna|batae|koi|rab|banaya|khali|titliyan|baatein)\b/i

export function languageOf(track) {
  const title = String(track?.title || '')
  const artist = String(track?.artist || '').toLowerCase()
  if (DEVANAGARI.test(title) || DEVANAGARI.test(artist)) return 'hi'
  if (HINDI_ARTISTS.some((name) => artist.includes(name))) return 'hi'
  if (HINDI_WORDS.test(title)) return 'hi'
  return 'en'
}

export function sameLanguage(a, b) {
  return languageOf(a) === languageOf(b)
}
