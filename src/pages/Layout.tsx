import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { t } from '../strings.ts'

export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <nav className="mx-auto flex max-w-2xl items-center justify-between px-5 pt-4" aria-label={t.appName}>
        <Link to="/" className="inline-flex min-h-14 items-center font-book text-3xl">{t.appName}</Link>
        <Link to="/about/" className="inline-flex min-h-14 items-center text-lg underline underline-offset-4">{t.nav.about}</Link>
      </nav>
      <main id="main">{children}</main>
    </div>
  )
}
