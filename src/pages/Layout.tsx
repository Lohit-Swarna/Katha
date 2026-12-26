import { useEffect, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { HomeIcon, InfoIcon, SettingsIcon } from '../icons.tsx'
import { t as hindi, useT } from '../strings.ts'


export function Mark() {
  return (
    <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true" focusable="false">
      <rect width="40" height="40" rx="12" className="fill-accent" />
      <text x="20" y="28" textAnchor="middle" fontSize="22" className="fill-on-accent font-book">क</text>
    </svg>
  )
}

/**
 * Prologue's frame: a floating side panel beside one large sheet on wide screens,
 * a floating bar at the bottom on phones. On a chapter the player takes that bar's place.
 */
export function Page({ children, player = false }: { children: ReactNode; player?: boolean }) {
  const t = useT()
  // Page titles are drawn ahead of time in Hindi; the app's name in them follows her language.
  useEffect(() => {
    if (t.appName !== hindi.appName) document.title = document.title.replace(hindi.appName, t.appName)
  }, [t.appName])
  const items = [
    { to: '/', label: t.nav.home, Icon: HomeIcon },
    { to: '/settings/', label: t.nav.settings, Icon: SettingsIcon },
    { to: '/about/', label: t.nav.about, Icon: InfoIcon },
  ] as const
  return (
    <div className="mx-auto max-w-[84rem] lg:grid lg:grid-cols-[15rem_1fr] lg:gap-3 lg:p-3">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-40 focus:button-main">{t.nav.skip}</a>
      <header className="flex flex-col lg:sticky lg:top-3 lg:h-[calc(100dvh-1.5rem)] lg:rounded-[28px] lg:bg-sheet lg:p-3 lg:shadow-float">
        <div className="flex items-center justify-between gap-2 px-4 py-2 lg:block lg:px-2">
          <Link to="/" className="tap gap-3 font-book text-[1.9rem] leading-none"><Mark />{t.appName}</Link>
          {__STORAGE_PREFIX__.includes('staging')
            ? <p className="tag bg-dawn text-on-dawn lg:mt-2">{t.nav.staging}</p> : null}
        </div>
        <nav aria-label={t.nav.label}
          className={`max-lg:fixed max-lg:inset-x-3 max-lg:bottom-3 max-lg:z-20 max-lg:rounded-[26px] max-lg:border max-lg:border-line max-lg:bg-sheet max-lg:p-1.5 max-lg:shadow-float lg:mt-6 ${player ? 'max-lg:hidden' : ''}`}>
          <ul className="flex lg:flex-col lg:gap-1">
            {items.map(({ to, label, Icon }) => (
              <li key={to} className="min-w-0 flex-1">
                <NavLink to={to} end
                  className="flex min-h-14 items-center rounded-[20px] text-quiet transition-colors duration-150 hover:text-ink aria-[current]:bg-soft aria-[current]:font-medium aria-[current]:text-ink max-lg:flex-col max-lg:justify-center max-lg:text-base lg:gap-3 lg:px-4 lg:text-lg">
                  <Icon /><span className="max-w-full truncate">{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main id="main" tabIndex={-1}
        className={`min-h-dvh rounded-t-[28px] bg-sheet px-5 pt-7 outline-none sm:px-8 lg:min-h-[calc(100dvh-1.5rem)] lg:rounded-[28px] lg:px-12 lg:pt-12 ${player ? 'pb-64' : 'pb-36 lg:pb-16'}`}>
        {children}
      </main>
    </div>
  )
}
