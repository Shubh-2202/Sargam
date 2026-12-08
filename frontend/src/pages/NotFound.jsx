import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center gap-gutter-md px-gutter-lg">
      <span className="font-headline text-[96px] leading-none text-primary">404</span>
      <h1 className="font-headline text-headline-lg text-on-surface">This page skipped the beat</h1>
      <p className="font-body text-body-md text-on-surface-muted max-w-sm">
        We couldn't find what you were looking for. Let's get you back to the music.
      </p>
      <Link to="/" className="rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-semibold hover:bg-secondary transition-colors">
        Back to Home
      </Link>
    </div>
  )
}
