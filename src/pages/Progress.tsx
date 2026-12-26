// A thin bar for how far she has got. Drawn as SVG, because the content security policy forbids inline styles.
export function ProgressBar({ fraction, className = '' }: { fraction: number; className?: string }) {
  const w = Math.round(Math.min(1, Math.max(0, fraction)) * 1000) / 10
  return (
    <svg viewBox="0 0 100 6" preserveAspectRatio="none" className={`block h-1.5 w-full ${className}`} aria-hidden="true" focusable="false">
      <rect width="100" height="6" rx="3" className="fill-line" />
      {w > 0 && <rect width={Math.max(w, 6)} height="6" rx="3" className="fill-accent" />}
    </svg>
  )
}
