import { quietPage } from './quiet.mjs'
/**
 * Deterministic end-to-end replay. Only mouse movements, keystrokes and clicks
 * enter the built game. No level skips, timing multipliers or test API in it.
 */
import { chromium } from 'playwright-core'
import { position, ready, choose } from './pilot.mjs'
import { Campaign, fmt } from '../src/game/campaign.ts'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { mkdirSync } from 'node:fs'

const dir = '.studio/replay'
mkdirSync(dir, { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--mute-audio', '--enable-unsafe-swiftshader'],
})
try {
  const w = 1120,
    h = 680
  const page = await quietPage(browser, { viewport: { width: w, height: h } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 200))
  })
  page.on('request', (req) => {
    if (req.url().startsWith('http')) errors.push('External dependency ' + req.url())
  })
  await page.addInitScript(() => {
    const callbacks = new Map()
    let id = 0,
      now = 100
    window.requestAnimationFrame = (cb) => {
      callbacks.set(++id, cb)
      return id
    }
    window.cancelAnimationFrame = (key) => callbacks.delete(key)
    window.tick = (dt = 75) => {
      const list = [...callbacks.values()]
      callbacks.clear()
      now += dt
      window.calls = 0
      list.forEach((f) => f(now))
      window.peak = Math.max(window.peak, window.calls)
    }
    window.peak = 0
    window.takes = 0
    window.music = 0
    const play = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.takes++
      if (this.loop) window.music = Math.max(window.music, this.buffer.duration)
      return play.apply(this, args)
    }
    for (const n of ['drawElementsInstanced', 'drawArraysInstanced']) {
      const orig = WebGL2RenderingContext.prototype[n]
      WebGL2RenderingContext.prototype[n] = function (...args) {
        window.calls++
        return orig.apply(this, args)
      }
    }
  })
  await page.goto(pathToFileURL(resolve('dist/index.html')).href)
  await page.evaluate(() => document.fonts.ready)
  const snap = (id) => page.screenshot({ path: dir + '/' + id + '.png' })
  await page.evaluate(() => {
    const original = Math.random
    Math.random = () => {
      Math.random = original
      return 1 / 4294967296
    }
  })
  await page.keyboard.press('Enter')
  await page.evaluate(() => window.tick())
  const g = new Campaign()
  g.start()
  const shots = new Set()
  let carry = 0,
    frames = 0
  for (let n = 0; n < 400; n++) {
    const inputs = []
    let snapname = ''
    for (let i = 0; i < 60 && g.phase !== 'lost' && g.phase !== 'won' && g.phase !== 'upgrade'; i++) {
      const [tx, ty] = position(g)
      const x = Math.round((tx * w) / 1000),
        y = Math.round((ty * h) / 720)
      const nova = ready(g) && g.nova()
      inputs.push([x, y, nova])
      frames++
      carry += 0.075
      while (carry >= 1 / 120) {
        g.tick(1 / 120, 0, x / (w / 1000), 0, (y * 720) / h)
        carry -= 1 / 120
      }
      const sample =
        g.phase === 'boss' && g.clock > 3.9
          ? 'boss' + g.sector
          : g.phase === 'wave' && g.wave === 1 && g.clock > 2.42
            ? 'wave' + g.sector
            : g.phase === 'boss' && g.beams.some((b) => b.time < 0.33)
              ? 'beam'
              : ''
      if (sample && !shots.has(sample)) {
        snapname = sample
        shots.add(sample)
        break
      }
    }
    const result = await page.evaluate((inputs) => {
      for (const [x, y, nova] of inputs) {
        document
          .querySelector('canvas')
          .dispatchEvent(
            new PointerEvent('pointermove', { pointerType: 'mouse', clientX: x, clientY: y }),
          )
        if (nova) document.querySelector('#nova').click()
        window.tick()
      }
      return [
        document.querySelector('#score').textContent,
        document.querySelector('#modal-title')?.textContent,
      ]
    }, inputs)
    if (snapname) await snap(snapname)
    assert.equal(result[0], fmt(g.score, 6), 'Score at frame ' + frames + ' in ' + g.phase)
    if (g.phase === 'upgrade') {
      console.log('Sector', g.sector + 1, 'clear', g.score, g.hp, g.choices)
      assert.equal(result[1], 'Elige una mejora')
      await page.evaluate(() => window.tick())
      if (g.sector === 0 || g.sector === 12) await snap('upgrade' + g.sector)
      const idx = choose(g)
      g.choose(idx)
      carry = 0
      await page.evaluate((idx) => {
        document.querySelectorAll('#choices button')[idx].click()
        window.tick()
      }, idx)
    }
    if (g.phase === 'won' || g.phase === 'lost') {
      console.log(g.phase, frames, result, 'spawned', g.spawned, 'kills', g.kills, 'elapsed', g.elapsed)
      await snap(g.phase)
      assert.equal(g.phase, 'won')
      assert.equal(result[1], '¡Victoria!')
      break
    }
  }
  assert.equal(g.phase, 'won')
  const stats = await page.evaluate(() => [window.peak, window.takes, window.music])
  console.log('Peak instanced draw calls per frame / sounds played / loop duration', stats)
  assert.ok(stats[0] >= 5 && stats[0] <= 36)
  assert.ok(stats[1] > 5 && stats[2] > 47)
  const best = g.score
  await page.evaluate(() => {
    document.querySelector('#hyper').click()
    window.tick()
  })
  assert.match(await page.locator('#sector').textContent(), /Ronda 1/)
  await page.keyboard.press('p')
  await page.evaluate(() => document.querySelector('#home').click())
  await page.reload()
  await page.keyboard.press('Enter')
  await page.evaluate(() => window.tick())
  assert.match(await page.locator('#sector').textContent(), /Ronda 1/)
  assert.equal(await page.locator('#score').textContent(), String(best))
  await page.keyboard.press('p')
  await page.evaluate(() => {
    document.querySelector('#home').click()
    document.querySelector('#chapter').click()
    document.querySelector('[data-from="0"]').click()
    window.tick()
  })
  for (let i = 0; i < 18; i++) {
    const lost = await page.evaluate(() => {
      for (let j = 0; j < 90; j++) window.tick()
      return !!document.querySelector('#retry')
    })
    if (lost) break
  }
  assert.equal(await page.locator('#modal-title').textContent(), 'Nave destruida')
  await page.evaluate(() => {
    document.querySelector('#retry').click()
    window.tick()
  })
  assert.equal(await page.locator('#score').textContent(), '000000')
  await page.keyboard.press('p')
  assert.equal(await page.locator('#modal-title').textContent(), 'En pausa')
  await page.keyboard.press('p')
  await page.keyboard.press('3')
  await page.evaluate(() => window.tick())
  assert.equal(await page.locator('#weapon-name').textContent(), 'Plasma')
  await page.reload()
  assert.equal(await page.locator('#record').textContent(), fmt(best, 6))
  assert.deepEqual(errors, [])
  console.log('Offline playback, loss, retry, pause, weapon change and high score OK')
} finally {
  await browser.close()
}
