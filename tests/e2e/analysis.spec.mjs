import { test, expect } from '@playwright/test'

async function openWorkspace(page) {
  await page.goto('/decision-map')
  await expect(page.getByRole('button', { name: 'Run Site Analysis' })).toBeEnabled()
}

test('real Java API drives the map, exact comparison, sensitivity and report export', async ({ page }, info) => {
  const pageErrors = []
  page.on('pageerror', error => pageErrors.push(error.message))
  await openWorkspace(page)
  await page.getByRole('button', { name: 'Run Site Analysis' }).click()
  await expect(page.getByRole('heading', { name: 'Exact selection vs. greedy baseline' })).toBeVisible()
  await expect(page.getByText('Weight sensitivity · 8 scenarios')).toBeVisible()
  const downloadEvent = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download reproducible JSON report' }).click()
  const download = await downloadEvent
  expect(download.suggestedFilename()).toMatch(/^EVORA_gwalior-demo-v1_[a-f0-9]{12}\.json$/)
  const stream = await download.createReadStream()
  let text = ''
  for await (const chunk of stream) text += chunk.toString()
  const report = JSON.parse(text)
  expect(report.dataset.dataClass).toBe('DEMONSTRATION')
  expect(report.exact.siteIds).toHaveLength(5)
  expect(report.sensitivity.variations).toHaveLength(8)
  expect(report.exact.objective.minPairDistanceKm).toBeGreaterThanOrEqual(2)
  expect(pageErrors).toEqual([])
  await page.screenshot({ path: info.outputPath('evora-java-analytics-desktop.png'), fullPage: true })
})

test('analysis outage displays an error and never an invented success', async ({ page }) => {
  await openWorkspace(page)
  await page.route('**/api/v1/analysis', route => route.fulfill({ status: 503, contentType: 'application/problem+json', body: '{"detail":"Service intentionally unavailable in failure test"}' }))
  await page.getByRole('button', { name: 'Run Site Analysis' }).click()
  await expect(page.getByRole('alert')).toContainText('No substitute result has been generated')
  await expect(page.getByRole('button', { name: 'Download reproducible JSON report' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Run Site Analysis' })).toBeEnabled()
})

test('custom weights are normalized and invalid zero weights are rejected', async ({ page }) => {
  await openWorkspace(page)
  const selects = page.locator('select')
  await selects.nth(1).selectOption('custom')
  for (const factor of ['demand', 'accessibility', 'chargingGap', 'renewable']) await page.getByLabel(`${factor} weight`, { exact: true }).fill('0')
  await page.getByRole('button', { name: 'Run Site Analysis' }).click()
  await expect(page.getByRole('alert')).toContainText('At least one weight must be positive')
  await page.getByLabel('demand weight', { exact: true }).fill('10')
  await page.getByRole('button', { name: 'Run Site Analysis' }).click()
  await expect(page.getByText('demand: 100.0%', { exact: true })).toBeVisible()
})

test('static demo remains explicitly separate and mobile layout does not overflow', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openWorkspace(page)
  await page.getByLabel('Analysis mode').selectOption('demo')
  await expect(page.getByRole('heading', { name: 'Static demonstration' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Download reproducible JSON report' })).toHaveCount(0)
  const overflow = await page.evaluate(() => ({
    viewport: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    offenders: [...document.querySelectorAll('body *')].filter(el => el.getBoundingClientRect().right > window.innerWidth + 1)
      .slice(0, 12).map(el => ({ tag: el.tagName, class: typeof el.className === 'string' ? el.className : '', right: el.getBoundingClientRect().right })),
  }))
  expect(overflow.documentWidth, JSON.stringify(overflow)).toBeLessThanOrEqual(overflow.viewport)
  await page.screenshot({ path: info.outputPath('evora-mobile.png'), fullPage: true })
})
