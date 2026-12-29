import { quietPage } from './quiet.mjs'
import { chromium, webkit } from 'playwright-core'
import { Campaign } from '../src/game/campaign.ts'
import { position, ready } from './pilot.mjs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

// Build a save by actually flying the first sector. Simulate opening a
// previously saved shop in two engines and the fallback renderer.
const checkpoint = new Campaign()
checkpoint.start()
for (let i = 0; i < 120 * 140 && checkpoint.phase !== 'upgrade'; i++) {
  if (ready(checkpoint)) checkpoint.nova()
  const [x, y] = position(checkpoint)
  checkpoint.tick(1 / 120, 0, x, 0, y)
}
assert.equal(checkpoint.phase, 'upgrade')
assert.ok(checkpoint.unlocked & 2)
const dir = '.studio/ui'
mkdirSync(dir, { recursive: true })
for (const [name, engine, settings] of [
  ['webkit', webkit, {}],
  [
    'chromium',
    chromium,
    {
      executablePath: process.env.CHROMIUM || undefined,
      args: ['--mute-audio', '--enable-unsafe-swiftshader'],
    },
  ],
  [
    'canvas',
    chromium,
    { executablePath: process.env.CHROMIUM || undefined, args: ['--mute-audio', '--disable-webgl'] },
  ],
]) {
  const browser = await engine.launch(settings)
  try {
    const portrait = name === 'chromium'
    const page = await quietPage(browser, {
      viewport: portrait ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    })
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.setDefaultTimeout(5500)
    const click = (selector) => page.locator(selector).click()
    const snap = async (id) => {
      await page.waitForTimeout(150)
      await page.screenshot({ path: dir + '/' + name + '-' + id + '.png' })
    }
    await page.goto(pathToFileURL(resolve('Starfall.html')).href)
    await page.evaluate(() => document.fonts.ready)
    await click('#mix')
    await page.locator('#volume0').fill('37')
    await page.locator('#volume1').fill('82')
    await click('#mix-toggle')
    await click('#mix-done')
    await page.reload()
    await click('#mix')
    assert.equal(await page.locator('#volume0').inputValue(), '37')
    assert.equal(await page.locator('#volume1').inputValue(), '82')
    await click('#mix-toggle')
    await click('#mix-done')
    await click('#help')
    await click('#guide')
    assert.equal(await page.locator('article').count(), 15)
    await click('[data-tab="1"]')
    assert.equal(await page.locator('article').count(), 30)
    await click('[data-tab="2"]')
    assert.equal(await page.locator('article').count(), 4)
    await click('#close')
    await click('#close')
    await page.evaluate((raw) => localStorage.setItem('starfall.run', raw), checkpoint.serialize())
    await page.reload()
    await click('#play')
    await snap('store')
    const offer = await page.locator('#choices').textContent()
    await click('#reroll')
    assert.notEqual(await page.locator('#choices').textContent(), offer)
    const extra = page.locator('#extra')
    const buy = await extra.isEnabled()
    if (buy) await extra.click()
    const secondOffer = await page.locator('#choices').textContent()
    const balance = await page.locator('.funds').textContent()
    await page.reload()
    await click('#play')
    assert.equal(await page.locator('#choices').textContent(), secondOffer)
    assert.equal(await page.locator('.funds').textContent(), balance)
    if (buy) assert.equal(await page.locator('#extra').count(), 0)
    await page.keyboard.press('2')
    assert.match(await page.locator('#sector').textContent(), /02/)
    await click('#pause')
    await click('#guide-pause')
    await click('[data-tab="3"]')
    await click('#close')
    await click('#home')
    await click('#hangar')
    await click('[data-craft="1"]')
    await snap('fleet')
    await click('#equip')
    await click('#chapter')
    await click('[data-from="9"]')
    assert.match(await page.locator('#ship-level').textContent(), /Valkyria/i)
    await page.waitForTimeout(1000)
    await snap('forja')
    await click('#pause')
    const score = await page.locator('#score').textContent()
    const paused = await page.evaluate(() => JSON.parse(localStorage.getItem('starfall.run')))
    assert.equal(paused.state.score, Number(score))
    await page.reload()
    assert.match(await page.locator('#play').textContent(), /Continuar/)
    // Pause on the same click, after the game's resume handler. Waiting for three
    // separate locator reads lets the automatic guns score more kills.
    await page.locator('#play').evaluate((button) => {
      button.addEventListener('click', () => document.querySelector('#pause').click(), { once: true })
    })
    await click('#play')
    assert.equal(await page.locator('#modal-title').textContent(), 'En pausa')
    const restored = await page.evaluate(() => JSON.parse(localStorage.getItem('starfall.run')))
    assert.deepEqual(restored, paused)
    assert.match(await page.locator('#sector').textContent(), /10/)
    assert.match(await page.locator('#ship-level').textContent(), /Valkyria/i)
    assert.equal(await page.locator('#score').textContent(), score)
    assert.deepEqual(errors, [])
    console.log(name, 'guide, mixer, shop, unlock, sector jump and restore OK')
  } finally {
    await browser.close()
  }
}
