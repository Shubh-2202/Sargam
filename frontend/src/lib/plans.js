// Central pricing config — edit these values to change prices.
// All amounts are in INR. TAX_RATE is applied on top of the base price
// (e.g. 0.18 for 18% GST). Keep 0 to display "Taxes included".

export const TAX_RATE = 0

export const PLANS = [
  {
    key: 'mini',
    name: 'SARGAM Mini',
    tagline: 'Essential premium listening for one person.',
    monthlyPrice: 29,
    yearlyPrice: 290,
    yearlyNote: '₹24/mo equivalent · Save ₹58/yr',
    cta: 'Get Mini',
    variant: 'secondary',
    popular: false,
    features: [
      'Ad-free listening',
      'Unlimited song playback',
      'High-quality audio',
      'One account',
      'One supported device at a time',
      'Basic playlist management',
    ],
  },
  {
    key: 'individual',
    name: 'SARGAM Individual',
    tagline: 'The complete SARGAM experience.',
    monthlyPrice: 99,
    yearlyPrice: 990,
    yearlyNote: '₹83/mo equivalent · Save ₹198/yr',
    cta: 'Get Individual',
    variant: 'primary',
    popular: true,
    features: [
      'Everything in Mini',
      'Offline downloads',
      'Highest supported audio quality',
      'Unlimited skips',
      'Personalized recommendations',
      'Queue management',
      'Seamless listening experience',
      'One premium account',
    ],
  },
  {
    key: 'family',
    name: 'SARGAM Family',
    tagline: 'Premium music for the whole family.',
    monthlyPrice: 179,
    yearlyPrice: 1790,
    yearlyNote: '₹149/mo equivalent · Save ₹358/yr',
    cta: 'Get Family',
    variant: 'secondary',
    popular: false,
    features: [
      'Up to 4 individual accounts',
      'Separate music libraries',
      'Personalized recommendations for each member',
      'Independent playlists',
      'Ad-free listening',
      'Offline downloads',
      'Premium audio quality',
      'Individual listening preferences',
    ],
  },
]

export function formatINR(amount) {
  return `₹${Number(amount).toLocaleString('en-IN')}`
}

export function priceFor(plan, billing) {
  return billing === 'yearly' ? plan.yearlyPrice : plan.monthlyPrice
}

export function periodLabel(billing) {
  return billing === 'yearly' ? '/year' : '/month'
}

export function subnoteFor(plan, billing) {
  if (billing === 'yearly') return plan.yearlyNote
  return plan.key === 'family'
    ? 'Billed monthly · Up to 4 accounts'
    : 'Billed monthly · Cancel anytime'
}

// Comparison matrix. Each cell is either a check, a dash, or text.
export const COMPARISON_ROWS = [
  { feature: 'Ad-free music', mini: { type: 'check' }, individual: { type: 'check' }, family: { type: 'check' } },
  { feature: 'Offline downloads', mini: { type: 'none' }, individual: { type: 'check' }, family: { type: 'check' } },
  {
    feature: 'Audio quality',
    mini: { type: 'text', value: 'High quality' },
    individual: { type: 'text', value: 'Highest supported' },
    family: { type: 'text', value: 'Highest supported' },
  },
  {
    feature: 'Number of accounts',
    mini: { type: 'text', value: '1 account' },
    individual: { type: 'text', value: '1 account' },
    family: { type: 'text', value: 'Up to 4 accounts' },
  },
  {
    feature: 'Supported devices',
    mini: { type: 'text', value: '1 device at a time' },
    individual: { type: 'text', value: 'All devices' },
    family: { type: 'text', value: 'All devices per member' },
  },
  { feature: 'Unlimited skips', mini: { type: 'none' }, individual: { type: 'check' }, family: { type: 'check' } },
  {
    feature: 'Personalized recommendations',
    mini: { type: 'text', value: 'Standard mix' },
    individual: { type: 'check' },
    family: { type: 'text', value: 'Tailored per member' },
  },
  {
    feature: 'Playlist functionality',
    mini: { type: 'text', value: 'Basic management' },
    individual: { type: 'text', value: 'Full + queue control' },
    family: { type: 'text', value: 'Independent per member' },
  },
]

export const BENEFITS = [
  {
    icon: 'music_off',
    title: 'No advertisements',
    desc: 'Listen to full albums, live sessions, and curated mixes without a single commercial break.',
  },
  {
    icon: 'download_for_offline',
    title: 'Download and listen offline',
    desc: 'Save your favorite playlists and albums for flights, commutes, and low-signal zones.',
  },
  {
    icon: 'graphic_eq',
    title: 'Better audio quality',
    desc: 'Hear crisp vocals, deeper bass, and studio-grade clarity across headphones and speakers.',
  },
  {
    icon: 'skip_next',
    title: 'Unlimited skips',
    desc: 'Jump straight to the track that fits your mood right now with zero skip limits.',
  },
  {
    icon: 'auto_awesome',
    title: 'Personalized listening',
    desc: 'Discover new artists and daily mixes shaped around your taste and listening history.',
  },
  {
    icon: 'all_inclusive',
    title: 'Music without interruptions',
    desc: 'Seamless transitions, smart queue control, and continuous playback across your session.',
  },
]

export const FAQS = [
  {
    q: 'What is SARGAM Premium?',
    a: 'SARGAM Premium is our paid membership tier that removes all ads, unlocks high-resolution audio quality, enables offline downloads, and gives you full control over skips and playback queues.',
  },
  {
    q: 'Can I cancel my subscription anytime?',
    a: 'Yes. You can cancel your subscription anytime from your SARGAM account settings. Your Premium benefits remain active until the end of your current billing cycle.',
  },
  {
    q: 'Can I switch between plans?',
    a: 'Yes, you can upgrade or switch between Mini, Individual, and Family plans whenever your needs change. Plan adjustments take effect smoothly at your next renewal or immediately on upgrade.',
  },
  {
    q: 'How does Family membership work?',
    a: 'SARGAM Family includes up to 4 separate Premium accounts under one bill. Each member keeps their own private music library, playlists, offline downloads, and personalized recommendations.',
  },
  {
    q: 'What payment methods are supported?',
    a: 'Payments are powered by Razorpay, supporting UPI, major debit and credit cards, net banking, and popular digital wallets.',
  },
  {
    q: 'Can I listen offline?',
    a: 'Yes, SARGAM Individual and SARGAM Family plans let you download songs, albums, and playlists directly to your device for offline playback without mobile data or Wi-Fi.',
  },
  {
    q: 'What happens when my subscription expires?',
    a: 'Your account reverts to the standard free tier while keeping all your saved playlists, liked tracks, and listening history intact. You can resubscribe anytime to restore Premium features.',
  },
]
