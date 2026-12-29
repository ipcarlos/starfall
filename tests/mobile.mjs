import { quietPage } from './quiet.mjs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
try {
  const page = await quietPage(browser, {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto(pathToFileURL(resolve('Starfall.html')).href)
  await page.evaluate(() => document.fonts.ready)
  const tap = (selector) => page.locator(selector).tap({ timeout: 4000 })
  await tap('#sound')
  await tap('#hangar')
  await tap('#next')
  assert.match(await page.locator('#model').textContent(), /2$/)
  await tap('[data-paint="1"]')
  await tap('#loadout [data-weapon="2"]')
  await tap('#equip')
  await page.reload()
  assert.equal(await page.locator('#sound').getAttribute('aria-pressed'), 'false')
  await tap('#sound')
  await tap('#play')
  assert.equal(await page.locator('#weapon-name').textContent(), 'Plasma')
  const touch = await page.context().newCDPSession(page)
  const send = (type, x, y = 570) =>
    touch.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] })
  const before = await page
    .locator('#orbit i')
    .first()
    .evaluate((n) => n.style.transform)
  await send('touchStart', 195, 746)
  await send('touchMove', 323)
  await page.waitForTimeout(650)
  await send('touchEnd')
  // Locate the brightest region along the player's altitude in a freshly rendered frame.
  const moved = await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => {
          const canvas = document.querySelector('canvas'),
            gl = canvas.getContext('webgl2')
          const pixels = new Uint8Array(canvas.width * 12 * 4)
          gl.readPixels(
            0,
            Math.round(canvas.height * (1 - (570 - 56) / 844)) - 6,
            canvas.width,
            12,
            gl.RGBA,
            gl.UNSIGNED_BYTE,
            pixels,
          )
          let sum = 0
          for (let i = 0; i < pixels.length; i += 4)
            if ((i / 4) % canvas.width > 0.74 * canvas.width && pixels[i + 3] > 180) sum++
          resolve(sum)
        }),
      ),
  )
  assert.ok(moved > 24, 'Ship should move diagonally to the point just above the finger')
  const after = await page
    .locator('#orbit i')
    .first()
    .evaluate((n) => n.style.transform)
  assert.ok(before && after && before !== after, 'The route must scroll during flight')
  await tap('#arsenal [data-weapon="1"]')
  await page.waitForFunction(() => document.querySelector('#weapon-name').textContent === 'Abanico')
  await tap('#pause')
  assert.equal(await page.locator('#modal-title').textContent(), 'En pausa')
  const stopped = await page
    .locator('#orbit i')
    .first()
    .evaluate((n) => n.style.transform)
  await page.waitForTimeout(140)
  assert.equal(
    await page
      .locator('#orbit i')
      .first()
      .evaluate((n) => n.style.transform),
    stopped,
  )
  await page.setViewportSize({ width: 844, height: 390 })
  await tap('#resume')
  await tap('#pause')
  await tap('#home')
  await tap('#chapter')
  await tap('[data-from="5"]')
  assert.match(await page.locator('#sector').textContent(), /06 · Neón/)
  assert.match(await page.locator('#ship-level').textContent(), /6$/)
  await tap('#pause')
  await tap('#home')
  for (const [width, height] of [
    [320, 568],
    [768, 1024],
    [1024, 768],
    [1600, 900],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    const fits = await page.evaluate(() =>
      [...document.querySelectorAll('#menu button,h1')].every((b) => {
        const r = b.getBoundingClientRect()
        return r.top > 0 && r.left > 0 && r.right <= innerWidth && r.bottom <= innerHeight
      }),
    )
    assert.ok(fits, 'Menu fits ' + width + '×' + height)
  }
  assert.deepEqual(errors, [])
  console.log('Mobile drag, pause, rotation, loadout, audio settings and responsive menu OK')
} finally {
  await browser.close()
}
