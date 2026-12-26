import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

/** Fails the test on any console error, page error, or failed or 404 request inside the site (other than a page meant to be 404). */
export function watch(page: Page, allow404: string[] = []) {
  const problems: string[] = []
  page.on('console', (m) => { if (m.type() === 'error' && !(allow404.length && /status of 404/.test(m.text()))) problems.push(`console: ${m.text()}`) })
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
  page.on('requestfailed', (r) => { if (!/net::ERR_ABORTED/.test(r.failure()?.errorText ?? '')) problems.push(`failed: ${r.url()} ${r.failure()?.errorText}`) })
  page.on('response', (r) => { if (r.status() >= 400 && !allow404.some((a) => r.url().endsWith(a))) problems.push(`${r.status()}: ${r.url()}`) })
  return { check: () => expect(problems, problems.join('\n')).toEqual([]) }
}

export async function accessible(page: Page) {
  // Colours fade for 150ms after a theme change; check the settled colours, not the fade.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForTimeout(200)
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
}

/** Nothing sticks out sideways at phone width. */
export async function fitsWidth(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
  expect(overflow).toBeLessThanOrEqual(1)
}
