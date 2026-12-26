import { Link } from 'react-router'
import { useT } from '../strings.ts'
import { Page } from './Layout.tsx'

export function NotFound() {
  const t = useT()
  return (
    <Page>
      <div className="mx-auto max-w-2xl text-xl leading-relaxed">
        <h1 className="font-ui text-[2.4rem] leading-tight font-semibold">{t.notFound.title}</h1>
        <p className="mt-3">{t.notFound.body}</p>
        <Link to="/" className="button-main mt-6">{t.nav.home}</Link>
      </div>
    </Page>
  )
}
