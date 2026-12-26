// Her place, text size, theme and autoplay, on the test book. Skipped against the live site.
import { expect, test, type Page } from '@playwright/test'
import { accessible, fitsWidth, watch } from './helpers.ts'

test.skip(!!process.env.LIVE_URL, 'The live site has no test book.')

const sentence = (page: Page, id: string) => page.locator(`[data-sid="${id}"]`)

test('first visit offers the first chapter, and she returns to where she stopped', async ({ page }) => {
  const w = watch(page)
  await page.goto('./')
  const card = page.getByTestId('continue')
  await expect(card).toContainText('पहली कहानी')
  await expect(card).toContainText('पहला अध्याय')
  await card.click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('पहला अध्याय')

  await sentence(page, 's0006').click()
  await expect(page.getByRole('button', { name: 'रोकें' })).toBeVisible()
  await expect(sentence(page, 's0006')).toHaveAttribute('aria-current', 'true')
  await page.getByRole('button', { name: 'रोकें' }).click()
  await expect(page.getByRole('button', { name: 'सुनें' })).toBeVisible()

  // Leave, come back from Home tomorrow: the card resumes listening at the same sentence.
  await page.goto('./')
  await expect(card).toContainText('जहाँ छोड़ा था')
  await expect(card).toContainText('आगे सुनें')
  await card.click()
  await expect(sentence(page, 's0006')).toHaveAttribute('aria-current', 'true')
  // The book page shows the chapter as in progress.
  await page.goto('./book/test-book/')
  await expect(page.getByRole('listitem').getByRole('link', { name: /पहला अध्याय/ })).toContainText('चल रहा है')
  await expect(page.getByRole('listitem').getByRole('link', { name: /दूसरा अध्याय/ })).toContainText('नया')
  await fitsWidth(page)
  await accessible(page)
  w.check()
})

test('text size and theme apply at once, stay after a reload, and pass accessibility checks in both themes', async ({ page }) => {
  const w = watch(page)
  await page.goto('./settings/')
  await expect(page.getByTestId('text-preview')).toHaveCSS('font-size', '22px')
  await page.getByRole('radio', { name: 'सबसे बड़ा' }).click()
  await expect(page.getByTestId('text-preview')).toHaveCSS('font-size', '32px')
  await page.getByRole('radio', { name: 'गहरा' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await accessible(page)

  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('radio', { name: 'गहरा' })).toHaveAttribute('aria-checked', 'true')
  await page.goto('./book/test-book/01/')
  await expect(sentence(page, 's0001')).toHaveCSS('font-size', '32px')
  await fitsWidth(page)
  await accessible(page)

  await page.goto('./settings/')
  await page.getByRole('radio', { name: 'उजला' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.goto('./book/test-book/01/')
  await accessible(page)
  w.check()
})

test('the next chapter starts by itself only when switched on', async ({ page }) => {
  await page.goto('./book/test-book/01/')
  await sentence(page, 's0010').click()
  await expect(page.getByRole('button', { name: 'सुनें' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('पहला अध्याय')

  await page.goto('./settings/')
  const toggle = page.getByRole('switch', { name: 'अगला अध्याय अपने आप चले' })
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await page.goto('./book/test-book/01/')
  await sentence(page, 's0010').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('दूसरा अध्याय', { timeout: 15_000 })
  // Chapter one now counts as finished.
  await page.goto('./book/test-book/')
  await expect(page.getByRole('listitem').getByRole('link', { name: /पहला अध्याय/ })).toContainText('पूरा हुआ')
})

test('the menus can be Hindi, English or Telugu, while the story stays in Hindi', async ({ page }) => {
  const w = watch(page)
  await page.goto('./settings/')
  await page.getByRole('radio', { name: 'English' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Settings')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await page.goto('./')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Maa')
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Settings' })).toBeVisible()
  await page.goto('./book/test-book/01/')
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible()
  await expect(page.locator('article')).toHaveAttribute('lang', 'hi')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('पहला अध्याय')
  await accessible(page)

  await page.goto('./settings/')
  await page.getByRole('radio', { name: 'తెలుగు' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('సెట్టింగ్‌లు')
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('సెట్టింగ్‌లు')
  await page.evaluate(() => document.fonts.ready)
  expect(await page.evaluate(() => document.fonts.check('20px "Anek Telugu Variable"', 'సెట్టింగ్‌లు'))).toBe(true)
  await fitsWidth(page)
  await accessible(page)
  await page.goto('./book/test-book/01/')
  await expect(page.getByRole('button', { name: 'వినండి' })).toBeVisible()
  await expect(sentence(page, 's0001')).toBeVisible()

  await page.goto('./settings/')
  await page.getByRole('radio', { name: 'हिन्दी' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('सेटिंग्स')
  w.check()
})
