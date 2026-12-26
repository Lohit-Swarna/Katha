import { useState } from 'react'
import { forgetProgress } from '../progress-store.ts'
import { setSetting, textSizes, themes, useSettings, type Settings as S } from '../settings.ts'
import { languageNames, languages, useT } from '../strings.ts'
import { Page } from './Layout.tsx'

export function Settings() {
  const t = useT()
  const s = useSettings()
  const [unsaved, setUnsaved] = useState(false)
  const [forget, setForget] = useState<'idle' | 'ask' | 'done'>('idle')
  const change = <K extends keyof S>(name: K, value: S[K]) => setUnsaved(!setSetting(name, value))

  return (
    <Page>
      <div className="mx-auto max-w-2xl">
        <h1 className="font-ui text-[2.4rem] leading-tight font-semibold">{t.settings.title}</h1>
        {unsaved && <p role="alert" className="mt-4 rounded-[20px] bg-dawn p-4 text-lg text-on-dawn">{t.settings.notSaved}</p>}

        <fieldset className="mt-8">
          <legend className="font-ui text-2xl font-semibold">{t.settings.language}</legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label={t.settings.language}>
            {languages.map((l) => (
              <button key={l} type="button" role="radio" lang={l} aria-checked={s.lang === l} className="chip justify-center" onClick={() => change('lang', l)}>
                {languageNames[l]}
              </button>
            ))}
          </div>
          <p className="mt-3 text-lg text-quiet">{t.settings.languageNote}</p>
        </fieldset>

        <fieldset className="mt-10">
          <legend className="font-ui text-2xl font-semibold">{t.settings.textSize}</legend>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4" role="radiogroup" aria-label={t.settings.textSize}>
            {textSizes.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={s.text === n} className="chip justify-center" onClick={() => change('text', n)}>
                {t.settings.sizes[n]}
              </button>
            ))}
          </div>
          <p className="book-text mt-5 rounded-[24px] bg-soft p-5" data-testid="text-preview">{t.settings.preview}</p>
        </fieldset>

        <fieldset className="mt-10">
          <legend className="font-ui text-2xl font-semibold">{t.settings.theme}</legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label={t.settings.theme}>
            {themes.map((name) => (
              <button key={name} type="button" role="radio" aria-checked={s.theme === name} className="chip justify-center" onClick={() => change('theme', name)}>
                {t.settings.themes[name]}
              </button>
            ))}
          </div>
          <p className="mt-3 text-lg text-quiet">{t.settings.themeNote}</p>
        </fieldset>

        <section className="mt-10" aria-labelledby="autoplay">
          <div className="flex items-center justify-between gap-4 rounded-[24px] bg-soft p-5">
            <div>
              <h2 id="autoplay" className="font-ui text-2xl font-semibold">{t.settings.autoplay}</h2>
              <p className="mt-1 text-lg text-quiet">{t.settings.autoplayNote}</p>
            </div>
            <button type="button" role="switch" aria-checked={s.autoplay} aria-labelledby="autoplay" onClick={() => change('autoplay', !s.autoplay)}
              className="relative inline-flex h-14 w-24 shrink-0 items-center rounded-full border-2 border-field bg-sheet p-1 transition-colors duration-150 aria-checked:border-accent aria-checked:bg-accent">
              <span aria-hidden="true" className={`block size-11 rounded-full shadow-float transition-transform duration-150 ${s.autoplay ? 'translate-x-9 bg-on-accent' : 'bg-field'}`} />
              <span className="sr-only">{s.autoplay ? t.settings.on : t.settings.off}</span>
            </button>
          </div>
        </section>

        <section className="mt-10 border-t border-line pt-8" aria-labelledby="forget">
          <h2 id="forget" className="font-ui text-xl font-semibold">{t.settings.forget}</h2>
          <p className="mt-1 text-lg text-quiet">{t.settings.forgetNote}</p>
          {forget === 'idle' && <button type="button" className="button mt-4" onClick={() => setForget('ask')}>{t.settings.forget}</button>}
          {forget === 'ask' && (
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" className="button-main" onClick={() => void forgetProgress().then(() => setForget('done'))}>{t.settings.forgetConfirm}</button>
              <button type="button" className="button" onClick={() => setForget('idle')}>{t.settings.cancel}</button>
            </div>
          )}
          {forget === 'done' && <p role="status" className="mt-4 text-lg">{t.settings.forgotten}</p>}
        </section>
      </div>
    </Page>
  )
}
