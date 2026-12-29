import { quietPage } from './quiet.mjs'
import { chromium } from 'playwright-core'
import { Campaign, fmt } from '../src/game/campaign.ts'
import { readTrace } from '../src/game/flight.ts'
import { position, ready } from './pilot.mjs'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const dir = '.studio/aurora'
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
  page.setDefaultTimeout(5000)
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250))
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.addInitScript(() => {
    const list = new Map()
    let last = 0,
      id = 0
    window.requestAnimationFrame = (cb) => {
      list.set(++id, cb)
      return id
    }
    window.cancelAnimationFrame = (ref) => list.delete(ref)
    window.tick = (count = 1) => {
      if (!last) last = performance.now()
      while (count--) {
        const batch = Array.from(list.values())
        list.clear()
        last += 75
        for (const cb of batch) cb(last)
      }
    }
    const start = AudioBufferSourceNode.prototype.start
    window.loops = []
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.loop) window.loops.push(this.buffer.duration)
      return start.apply(this, args)
    }
  })
  const click = (key) => page.evaluate((id) => document.getElementById(id).click(), key)
  const snap = (id) => page.screenshot({ path: dir + '/' + id + '.png' })
  const tick = (n = 1) => page.evaluate((n) => window.tick(n), n)
  const local = (key) => page.evaluate((k) => localStorage.getItem('starfall.' + k), key)
  const text = (sel) => page.locator(sel).textContent()
  const key = (name) => page.keyboard.press(name)
  await page.goto(pathToFileURL(resolve('Starfall.html')).href)
  await page.evaluate(() => document.fonts.ready)
  await tick(8)
  await snap('home')
  await key('c')
  assert.equal(await page.locator('#menu').isVisible(), false)
  await key('Space')
  await tick(3)
  await snap('cinema')
  await key('Escape')
  await key('Enter')
  await tick(26)
  await snap('opening')
  await page.keyboard.down('ArrowLeft')
  await key('x')
  await tick(2)
  await snap('dash')
  assert.equal(await page.locator('#dash').isDisabled(), true)
  await page.keyboard.up('ArrowLeft')
  await tick(98)
  await snap('rescue')
  assert.equal(await page.locator('#sos').isVisible(), true)
  await key('p')
  const aided = JSON.parse(await local('run')).state.flight
  assert.equal(aided.jumps, 1)
  await key('p')
  await tick()
  const x = (aided.beaconX * w) / 1000,
    y = ((aided.beaconY + 10) * h) / 720
  await page.mouse.move(x, y)
  await tick(11)
  await snap('escort')
  await key('p')
  await click('home')
  const prev = await local('run'),
    best = await local('best'),
    hull = await local('hull')
  assert.equal(JSON.parse(prev).state.flight.distress, 'rescued')
  await click('daily')
  await snap('brief')
  await page.setViewportSize({ width: 390, height: 844 })
  await snap('brief-mobile')
  await page.setViewportSize({ width: w, height: h })
  const day = await page.evaluate(() => {
    const d = new Date()
    return d.getFullYear() * 10000 + 100 * (d.getMonth() + 1) + d.getDate()
  })
  await key('Enter')
  await tick()
  assert.match(await text('#sector'), /1:30/)
  const g = new Campaign()
  g.startDaily(day)
  let carry = 0,
    frames = 0
  while (!['lost', 'won'].includes(g.phase) && frames < 1300) {
    const inputs = []
    for (let i = 0; i < 60 && !['lost', 'won'].includes(g.phase); i++) {
      const [tx, ty] = position(g),
        x = Math.round((tx * w) / 1000),
        y = Math.round((ty * h) / 720)
      const nova = ready(g) && g.nova()
      inputs.push([x, y, nova])
      frames++
      carry += 0.075
      while (carry >= 1 / 120) {
        g.tick(1 / 120, 0, x / (w / 1000), 0, (y * 720) / h)
        carry -= 1 / 120
      }
    }
    const score = await page.evaluate((inputs) => {
      for (const [x, y, nova] of inputs) {
        document
          .querySelector('#flight')
          .dispatchEvent(
            new PointerEvent('pointermove', { pointerType: 'mouse', clientX: x, clientY: y }),
          )
        if (nova) document.querySelector('#nova').click()
        window.tick()
      }
      return document.querySelector('#score').textContent
    }, inputs)
    assert.equal(score, fmt(g.score, 6))
    if (frames === 300 || frames === 780) await snap('daily' + frames)
  }
  assert.ok(['won', 'lost'].includes(g.phase))
  await snap('result')
  const trace = readTrace(day, await local('daily'))
  assert.equal(trace?.score, g.score)
  assert.ok(trace.frames.length > 60)
  await click('repeat')
  await tick(30)
  assert.match(await text('#wallet'), /Δ/)
  await snap('echo')
  await key('p')
  await click('home')
  assert.equal(await local('run'), prev)
  assert.equal(await local('best'), best)
  assert.equal(await local('hull'), hull)
  await click('daily')
  await click('echo')
  await click('sortie')
  await tick(28)
  assert.doesNotMatch(await text('#wallet'), /Δ/)
  await page.setViewportSize({ width: 390, height: 844 })
  await tick()
  await snap('daily-mobile')
  await key('p')
  await click('home')
  await click('play')
  await tick()
  await snap('restored')
  assert.equal(await text('#score'), fmt(JSON.parse(prev).state.score, 6))
  const loops = await page.evaluate(() => window.loops)
  assert.ok(
    loops.some((v) => Math.abs(v - 54) < 0.3),
    'Daily score should play',
  )
  assert.deepEqual(errors, [])
  console.log(
    'Aurora · cinematic, dash, rescue, daily, echo, saved campaign',
    day,
    g.phase,
    g.score,
    g.elapsed.toFixed(2),
    loops,
  )
} finally {
  await browser.close()
}
