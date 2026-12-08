import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  PLANS,
  COMPARISON_ROWS,
  BENEFITS,
  FAQS,
  TAX_RATE,
  formatINR,
  priceFor,
  periodLabel,
  subnoteFor,
} from '../lib/plans'
import { useAuthStore } from '../store/authStore'

function Logo({ size = 'md' }) {
  const box = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9'
  const text = size === 'sm' ? 'text-title-md' : 'text-title-lg'
  return (
    <div className={`${box} bg-primary flex items-center justify-center shrink-0`} aria-hidden="true">
      <span className={`font-headline ${text} text-on-primary leading-none`}>S</span>
    </div>
  )
}

export default function Premium() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const [billing, setBilling] = useState('monthly')
  const [selectedPlan, setSelectedPlan] = useState('individual')
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState(0)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  const activePlan = useMemo(
    () => PLANS.find((p) => p.key === selectedPlan) || PLANS[1],
    [selectedPlan]
  )

  const breakdown = useMemo(() => {
    const base = priceFor(activePlan, billing)
    const tax = Math.round(base * TAX_RATE)
    return { base, tax, total: base + tax }
  }, [activePlan, billing])

  const openCheckout = (planKey) => {
    setSelectedPlan(planKey)
    setCheckoutOpen(true)
  }

  return (
    <div className="min-h-screen flex flex-col bg-background text-on-background">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-outline-subtle bg-background/95 backdrop-blur">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 h-16 md:h-20 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <Logo />
            <div className="hidden sm:flex flex-col">
              <span className="font-headline text-title-lg text-on-background tracking-tight leading-none">SARGAM</span>
              <span className="font-label text-label-sm text-muted leading-none mt-1">MUSIC THAT MOVES YOU.</span>
            </div>
          </Link>

          <nav className="flex items-center gap-3 md:gap-6">
            <a href="#plans" className="hidden md:block font-label text-label-md text-muted hover:text-on-background transition-colors">Plans</a>
            <a href="#compare" className="hidden md:block font-label text-label-md text-muted hover:text-on-background transition-colors">Compare</a>
            <a href="#faq" className="hidden md:block font-label text-label-md text-muted hover:text-on-background transition-colors">FAQ</a>
            <Link
              to="/"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-surface-card text-on-surface-card border border-outline font-label text-label-md hover:border-muted transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">arrow_back</span>
              <span>Back to Home</span>
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section
          className="relative overflow-hidden border-b border-outline-subtle"
        >
          <div
            className="pointer-events-none absolute inset-0 animate-[glowPulse_6s_ease-in-out_infinite]"
            style={{ background: 'radial-gradient(ellipse 65% 60% at 50% 0%, rgba(229,9,20,0.18) 0%, rgba(9,9,9,0) 75%)' }}
            aria-hidden="true"
          />
          <div className="relative max-w-[1200px] mx-auto px-4 md:px-6 pt-12 md:pt-20 pb-10 md:pb-16 text-center flex flex-col items-center gap-5 md:gap-6">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface-card border border-outline animate-[riseIn_500ms_cubic-bezier(0.2,0,0,1)_both]">
              <span className="w-2 h-2 rounded-full bg-primary animate-pulse" aria-hidden="true" />
              <span className="font-label text-label-sm text-on-surface-card tracking-wider">SARGAM PREMIUM</span>
            </div>

            <h1 className="font-headline text-display-lg-mobile md:text-display-lg text-on-background max-w-3xl text-balance animate-[riseIn_560ms_cubic-bezier(0.2,0,0,1)_both]">
              {user?.isPremium ? `You're Premium, ${user.name}` : 'Unlock Your Music Experience'}
            </h1>
            <p className="font-body text-body-lg text-muted max-w-xl animate-[riseIn_620ms_cubic-bezier(0.2,0,0,1)_both]">
              {user?.isPremium
                ? 'Your membership is active — lossless audio, offline downloads, and zero interruptions.'
                : 'More music. Better sound. No interruptions.'}
            </p>

            {user?.isPremium ? (
              <div className="animate-[riseIn_680ms_cubic-bezier(0.2,0,0,1)_both] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/15 text-primary font-label text-label-md">
                <span className="material-symbols-outlined text-title-md ms-fill">workspace_premium</span>
                Premium active{user.membership?.source === 'college' && user.membership?.collegeId ? ` · ${user.membership.collegeId}` : ''}
              </div>
            ) : null}

            {/* Billing toggle */}
            <div id="plans" className="mt-2 flex flex-col items-center gap-3 animate-[riseIn_680ms_cubic-bezier(0.2,0,0,1)_both]">
              <div className="inline-flex items-center p-1 rounded-full bg-surface-card border border-outline" role="group" aria-label="Billing period">
                {['monthly', 'yearly'].map((period) => (
                  <button
                    key={period}
                    type="button"
                    aria-pressed={billing === period}
                    onClick={() => setBilling(period)}
                    className={`px-5 md:px-6 py-2 md:py-2.5 rounded-full font-label text-label-md capitalize transition-all duration-300 ${
                      billing === period ? 'bg-primary text-on-primary shadow-lg shadow-primary/30' : 'text-muted hover:text-on-background'
                    }`}
                  >
                    {period}
                  </button>
                ))}
              </div>
              <p className="font-body text-body-sm text-muted">
                Save with yearly billing — get 2 months free on annual plans
              </p>
            </div>
          </div>
        </section>

        {/* Pricing cards */}
        <section className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 md:py-16">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 md:gap-6 items-stretch">
            {PLANS.map((plan, index) => {
              const selected = plan.key === selectedPlan
              return (
                <article
                  key={plan.key}
                  data-plan-card={plan.key}
                  onClick={() => setSelectedPlan(plan.key)}
                  className={`group h-full bg-surface-card rounded-lg p-6 md:p-8 flex flex-col justify-between gap-8 cursor-pointer transition-all duration-300 ease-out hover:-translate-y-1 animate-[riseIn_520ms_cubic-bezier(0.2,0,0,1)_backwards] ${
                    selected
                      ? 'border-2 border-accent'
                      : 'border border-outline hover:border-muted'
                  }`}
                  style={{
                    ...(selected ? { boxShadow: '0 0 40px rgba(229,9,20,0.14)' } : {}),
                    animationDelay: `${120 + index * 90}ms`,
                  }}
                >
                  <div className="flex flex-col gap-6">
                    <header className="flex flex-col gap-2">
                      {plan.popular && (
                        <span className="self-start px-3 py-1 rounded-full bg-primary text-on-primary font-label text-label-sm tracking-wider">
                          MOST POPULAR
                        </span>
                      )}
                      <h2 className="font-headline text-headline-md text-on-surface-card">{plan.name}</h2>
                      <p className="font-body text-body-md text-muted">{plan.tagline}</p>
                    </header>

                    <div className="flex flex-col gap-1">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-headline text-display-md-mobile md:text-display-md text-on-surface-card tabular-nums">
                          {formatINR(priceFor(plan, billing))}
                        </span>
                        <span className="font-body text-body-md text-muted">{periodLabel(billing)}</span>
                      </div>
                      <span className="font-body text-body-sm text-muted min-h-[20px]">{subnoteFor(plan, billing)}</span>
                    </div>

                    <ul className="flex flex-col gap-3 border-t border-outline-subtle pt-6">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-3">
                          <span className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5">check_circle</span>
                          <span className="font-body text-body-md text-on-surface-card">{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <footer>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        if (user?.isPremium) {
                          navigate('/')
                          return
                        }
                        openCheckout(plan.key)
                      }}
                      className={`w-full inline-flex items-center justify-center px-6 py-3.5 rounded font-label text-label-lg transition-all duration-300 active:scale-[0.99] ${
                        plan.variant === 'primary'
                          ? 'bg-primary text-on-primary hover:bg-primary-hover shadow-lg shadow-primary/20'
                          : 'bg-surface-elevated text-on-surface-elevated border border-outline hover:bg-surface hover:border-muted'
                      }`}
                    >
                      {user?.isPremium ? 'Start listening' : plan.cta}
                    </button>
                  </footer>
                </article>
              )
            })}
          </div>
        </section>

        {/* Comparison */}
        <section id="compare" className="bg-surface border-y border-outline-subtle py-10 md:py-16">
          <div className="max-w-[1200px] mx-auto px-4 md:px-6 flex flex-col gap-8 md:gap-10">
            <div className="flex flex-col gap-2 text-center items-center">
              <h2 className="font-headline text-display-md-mobile md:text-display-md text-on-surface">Compare Plans</h2>
              <p className="font-body text-body-md text-muted max-w-lg">
                See every feature side by side to choose the SARGAM membership that fits how you listen.
              </p>
            </div>

            {/* Desktop table */}
            <div className="hidden md:block w-full overflow-x-auto rounded-lg border border-outline bg-surface-card">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-outline bg-background/60">
                    <th className="py-5 px-6 w-[37%]"><span className="font-label text-label-md text-muted">What you get</span></th>
                    <th className="py-5 px-6 text-center w-[21%]"><span className="font-title text-title-lg text-on-surface">SARGAM Mini</span></th>
                    <th className="py-5 px-6 text-center w-[21%] bg-primary-subtle/30"><span className="font-title text-title-lg text-accent">SARGAM Individual</span></th>
                    <th className="py-5 px-6 text-center w-[21%]"><span className="font-title text-title-lg text-on-surface">SARGAM Family</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-subtle">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-surface-elevated/60 transition-colors">
                      <td className="py-4 px-6"><span className="font-body text-body-md text-on-surface-card">{row.feature}</span></td>
                      {['mini', 'individual', 'family'].map((key) => (
                        <td key={key} className={`py-4 px-6 text-center ${key === 'individual' ? 'bg-primary-subtle/20' : ''}`}>
                          <CompareCell cell={row[key]} highlight={key === 'individual'} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile comparison cards */}
            <div className="md:hidden flex flex-col gap-3">
              {COMPARISON_ROWS.map((row) => (
                <div key={row.feature} className="bg-surface-card border border-outline-subtle rounded-md p-4 flex flex-col gap-3">
                  <span className="font-label text-label-md text-on-surface-card">{row.feature}</span>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-outline-subtle text-center">
                    {['mini', 'individual', 'family'].map((key) => (
                      <div key={key} className="flex flex-col items-center gap-1">
                        <span className={`font-label text-label-sm ${key === 'individual' ? 'text-accent' : 'text-muted'}`}>
                          {key === 'mini' ? 'Mini' : key === 'individual' ? 'Individual' : 'Family'}
                        </span>
                        <CompareCell cell={row[key]} highlight={key === 'individual'} compact />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Benefits */}
        <section className="max-w-[1200px] mx-auto px-4 md:px-6 py-10 md:py-16 flex flex-col gap-8 md:gap-12">
          <div className="flex flex-col gap-2 md:gap-3 text-center items-center">
            <h2 className="font-headline text-display-md-mobile md:text-display-md text-on-background">Your Music. Your Rules.</h2>
            <p className="font-body text-body-lg text-muted max-w-xl">
              Every detail of SARGAM Premium is tuned for uninterrupted immersion.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6 items-stretch">
            {BENEFITS.map((b) => (
              <article key={b.title} className="h-full bg-surface-card border border-outline-subtle rounded-lg p-5 md:p-6 flex md:flex-col items-start md:items-stretch gap-3.5 md:gap-4">
                <div className="w-11 h-11 rounded-md bg-primary-subtle text-on-primary-subtle flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">{b.icon}</span>
                </div>
                <div className="flex flex-col gap-2">
                  <h3 className="font-title text-title-lg text-on-surface-card">{b.title}</h3>
                  <p className="font-body text-body-md text-muted">{b.desc}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="bg-surface border-t border-outline-subtle py-10 md:py-16">
          <div className="max-w-3xl mx-auto px-4 md:px-6 flex flex-col gap-8 md:gap-10">
            <div className="flex flex-col gap-2 text-center items-center">
              <h2 className="font-headline text-display-md-mobile md:text-display-md text-on-surface">Frequently Asked Questions</h2>
              <p className="font-body text-body-md text-muted">Everything you need to know about SARGAM Premium memberships.</p>
            </div>

            <div className="flex flex-col gap-3">
              {FAQS.map((item, i) => {
                const open = openFaq === i
                return (
                  <div key={item.q} className={`bg-surface-card border rounded-md overflow-hidden ${open ? 'border-outline' : 'border-outline-subtle'}`}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? -1 : i)}
                      aria-expanded={open}
                      className="w-full flex items-center justify-between gap-4 px-5 md:px-6 py-4 md:py-5 text-left hover:bg-surface-elevated transition-colors"
                    >
                      <span className="font-title text-title-lg text-on-surface-card">{item.q}</span>
                      <span className={`material-symbols-outlined text-[22px] text-muted transition-transform ${open ? 'rotate-180' : ''}`}>
                        expand_more
                      </span>
                    </button>
                    <div className={`grid transition-all duration-300 ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                      <div className="overflow-hidden">
                        <p className="px-5 md:px-6 pb-5 pt-2 border-t border-outline-subtle font-body text-body-md text-muted">
                          {item.a}
                        </p>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-outline-subtle bg-background py-8 md:py-10">
        <div className="max-w-[1200px] mx-auto px-4 md:px-6 flex flex-col md:flex-row items-center justify-between gap-3 text-center md:text-left">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <span className="font-body text-body-sm text-muted">SARGAM — MUSIC THAT MOVES YOU.</span>
          </div>
          <p className="font-body text-body-sm text-muted">All prices are placeholders and subject to applicable terms.</p>
        </div>
      </footer>

      {checkoutOpen && (
        <CheckoutModal
          plan={activePlan}
          billing={billing}
          breakdown={breakdown}
          onClose={() => setCheckoutOpen(false)}
          onContinue={() => {
            // Razorpay integration comes later. For now, send signed-in users
            // back into the app; guests are prompted to sign in.
            if (user) navigate('/')
            else navigate('/login', { state: { from: '/premium' } })
          }}
          isAuthed={Boolean(user)}
        />
      )}
    </div>
  )
}

function CompareCell({ cell, highlight, compact = false }) {
  if (cell.type === 'check') {
    return (
      <span
        className={`material-symbols-outlined ${compact ? 'text-[18px]' : 'text-[22px]'} ${highlight ? 'text-primary' : 'text-on-surface-card'}`}
        aria-label="Included"
      >
        check_circle
      </span>
    )
  }
  if (cell.type === 'none') {
    return (
      <span className={`material-symbols-outlined ${compact ? 'text-[18px]' : 'text-[20px]'} text-muted`} aria-label="Not included">
        remove
      </span>
    )
  }
  return <span className={`font-body ${compact ? 'text-body-sm' : 'text-body-sm'} ${highlight ? 'text-on-surface-card' : 'text-muted'}`}>{cell.value}</span>
}

function CheckoutModal({ plan, billing, breakdown, onClose, onContinue, isAuthed }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        className="relative w-full max-w-md rounded-xl bg-surface-card text-on-surface-card border border-outline max-h-[90vh] overflow-y-auto animate-[fadeIn_160ms_ease-out]"
      >
        <header className="flex items-start justify-between gap-4 p-5 md:p-6 border-b border-outline-subtle">
          <div className="flex flex-col gap-1">
            <h2 id="checkout-title" className="font-headline text-headline-sm text-on-surface-card">Checkout Summary</h2>
            <p className="font-body text-body-sm text-muted">Review your SARGAM Premium plan before continuing to Razorpay.</p>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-elevated text-on-surface-elevated border border-outline-subtle hover:bg-surface hover:border-muted transition-colors shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </header>

        <div className="p-5 md:p-6 flex flex-col gap-4">
          <div className="p-4 rounded-md bg-surface border border-outline-subtle flex items-center gap-3">
            <div className="w-9 h-9 bg-primary flex items-center justify-center shrink-0" aria-hidden="true">
              <span className="font-headline text-title-lg text-on-primary leading-none">S</span>
            </div>
            <div className="flex flex-col">
              <span className="font-title text-title-lg text-on-surface-card">{plan.name}</span>
              <span className="font-body text-body-sm text-muted">{plan.tagline}</span>
            </div>
          </div>

          <div className="flex flex-col gap-3 pt-1">
            <Row label="Billing period" value={billing === 'yearly' ? 'Yearly' : 'Monthly'} strong />
            <Row label="Plan subtotal" value={formatINR(breakdown.base)} mono />
            <Row label="Applicable taxes (GST)" value={breakdown.tax > 0 ? formatINR(breakdown.tax) : 'Included'} />
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-outline-subtle">
            <span className="font-title text-title-lg text-on-surface-card">Total payable amount</span>
            <span className="font-headline text-headline-md text-on-surface-card tabular-nums">{formatINR(breakdown.total)}</span>
          </div>
        </div>

        <footer className="flex flex-col gap-3 p-5 md:p-6 border-t border-outline-subtle bg-surface">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-3 rounded bg-surface-elevated text-on-surface-elevated border border-outline font-label text-label-md hover:bg-surface-card transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onContinue}
              className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-hover transition-colors"
            >
              {isAuthed ? 'Continue to Payment' : 'Sign in to continue'}
              <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
            </button>
          </div>
          <p className="font-body text-body-sm text-muted text-center">
            Secured checkout via Razorpay · UPI, Cards &amp; Net Banking
          </p>
        </footer>
      </div>
    </div>
  )
}

function Row({ label, value, mono = false, strong = false }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="font-body text-body-md text-muted">{label}</span>
      <span
        className={`${mono ? 'font-mono text-mono-md' : 'font-label text-label-md'} ${
          strong ? 'text-on-surface-card' : 'text-on-surface-card'
        } tabular-nums`}
      >
        {value}
      </span>
    </div>
  )
}
