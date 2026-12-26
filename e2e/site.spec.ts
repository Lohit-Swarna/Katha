// Checks any build of the site, including the live one (LIVE_URL): pages, styles, fonts, refresh and 404.
import { expect, test } from '@playwright/test'
import { accessible, fitsWidth, watch } from './helpers.ts'

test('home loads with its styles and fonts, and no errors', async ({ page }) => {
  const w = watch(page)
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('माँ')
  // The stylesheet applied: the page has the paper colour, not the browser's white.
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)')
  await page.evaluate(() => document.fonts.ready)
  expect(await page.evaluate(() => document.fonts.check('20px "Anek Devanagari Variable"', 'माँ'))).toBe(true)
  await fitsWidth(page)
  await accessible(page)
  w.check()
})

test('an inner page works when opened directly and refreshed', async ({ page, baseURL }) => {
  const w = watch(page)
  await page.goto('./about/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('इस ऐप के बारे में')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('इस ऐप के बारे में')
  await page.getByRole('link', { name: 'कथा' }).click()
  await expect(page).toHaveURL(baseURL ?? '')
  await fitsWidth(page)
  w.check()
})

test('an unknown address shows a page in Hindi that leads home', async ({ page }) => {
  const w = watch(page, ['/no-such-page/'])
  const res = await page.goto('./no-such-page/')
  expect(res?.status()).toBe(404)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('यह पन्ना नहीं मिला')
  await page.locator('#main').getByRole('link', { name: 'घर' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('माँ')
  w.check()
})

test('the page allows only its own files', async ({ page }) => {
  await page.goto('./')
  const csp = await page.locator('meta[http-equiv=Content-Security-Policy]').getAttribute('content')
  expect(csp).toContain("default-src 'none'")
  expect(csp).toContain("script-src 'self'")
})
