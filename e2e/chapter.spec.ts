// The Chapter screen, on the test book narrated by the stand-in voice. Skipped against the live site.
import { expect, test } from '@playwright/test'
import { accessible, fitsWidth, watch } from './helpers.ts'

test.skip(!!process.env.LIVE_URL, 'The live site has no test book.')

const chapter = './book/test-book/01/'
const sentence = (page: import('@playwright/test').Page, id: string) => page.locator(`[data-sid="${id}"]`)

test('the chapter reads well, with a player, at any width', async ({ page }) => {
  const w = watch(page)
  await page.goto(chapter)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('पहला अध्याय')
  await expect(sentence(page, 's0001')).toHaveCSS('font-size', '22px')
  await expect(page.getByRole('button', { name: 'सुनें' })).toBeVisible()
  const play = await page.getByRole('button', { name: 'सुनें' }).boundingBox()
  expect(play?.height).toBeGreaterThanOrEqual(72)
  for (const name of ['पीछे', 'आगे', 'और']) {
    const box = await page.getByRole('button', { name }).boundingBox()
    expect(box?.height).toBeGreaterThanOrEqual(56)
  }
  await fitsWidth(page)
  await accessible(page)
  w.check()
})

test('tapping a sentence plays from there and the highlight follows the voice', async ({ page }) => {
  const w = watch(page)
  await page.goto(chapter)
  await sentence(page, 's0005').click()
  await expect(page.getByRole('button', { name: 'रोकें' })).toBeVisible()
  await expect(sentence(page, 's0005')).toHaveAttribute('aria-current', 'true')
  await expect(sentence(page, 's0006')).toHaveAttribute('aria-current', 'true', { timeout: 10_000 })
  await page.getByRole('button', { name: 'रोकें' }).click()
  await expect(page.getByRole('button', { name: 'सुनें' })).toBeVisible()
  w.check()
})

test('the More sheet changes speed and sets a sleep timer', async ({ page }) => {
  await page.goto(chapter)
  await page.getByRole('button', { name: 'और' }).click()
  const sheet = page.getByRole('dialog')
  await expect(sheet).toBeVisible()
  await sheet.getByRole('button', { name: '1.15×' }).click()
  await expect(sheet.getByRole('button', { name: '1.15×' })).toHaveAttribute('aria-pressed', 'true')
  await sheet.getByRole('button', { name: '15 मिनट' }).click()
  await sheet.getByRole('button', { name: 'बंद करें' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByText('15 मिनट में रुकेगा')).toBeVisible()
})

test('the end of a chapter shows the approved companion and the next chapter, without playing it', async ({ page }) => {
  await page.goto(chapter)
  await expect(page.getByText('यह लेखक के शब्द नहीं हैं।')).toBeVisible()
  await page.getByRole('link', { name: 'अगला अध्याय' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('दूसरा अध्याय')
  await expect(page.getByRole('button', { name: 'रोकें' })).toHaveCount(0)
})

test('a chapter without recorded audio still opens for reading, and hides companions not yet approved', async ({ page }) => {
  await page.goto('./book/test-book/02/')
  await expect(page.getByText('यह दूसरा अध्याय है।')).toBeVisible()
  await expect(page.getByText('स्वीकृत नहीं')).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('यह दूसरा अध्याय है।')).toBeVisible()
})
