import test from 'node:test'
import assert from 'node:assert/strict'
import { CYCLE, orbitAt } from '../src/orbit/sky.ts'
import { participant, route, shotPath, engagement, impacts } from '../src/orbit/raid.ts'
const sizes = [
  [320, 568],
  [390, 844],
  [844, 390],
  [1152, 720],
  [1920, 1080],
  [3440, 1440],
]
const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' and ' + b)

test('La orientación de la Tierra, los vientos y la iluminación completan un bucle continuo', () => {
  for (const [w, h] of sizes) {
    const initial = orbitAt(0, w / h),
      next = orbitAt(CYCLE, w / h),
      after = orbitAt(24, w / h)
    for (const name of ['radius', 'cx', 'cy', 'sx', 'sy', 'moonX', 'moonY', 'rays', 'eclipse', 'roll'])
      close(initial[name], next[name])
    close(next.land - initial.land, 2)
    close(next.cloud - initial.cloud, 3)
    close(next.cirrus - initial.cirrus, 4)
    assert.ok(after.cloud - initial.cloud > after.land - initial.land)
    assert.ok(after.cirrus - initial.cirrus > after.cloud - initial.cloud)
    for (let i = 0; i < 24; i++) close(engagement(i).t, engagement(i + 24).t)
  }
})

test('El eclipse ocurre sobre el horizonte y el cambio de órbita lunar sucede fuera del encuadre', () => {
  for (const [w, h] of sizes)
    for (const py of [-0.5, 0, 0.5]) {
      const at = (t) => orbitAt(t, w / h, 0, 0.2, py)
      assert.equal(at(0).eclipse, 0)
      assert.equal(at(10.4).eclipse, 1)
      assert.ok(at(10.4).rise > at(10.4).sunSize)
      assert.equal(at(15).eclipse, 0)
      assert.ok(at(18.39).moonX - at(18.39).moonSize > w / h)
      assert.ok(at(18.41).moonX + at(18.41).moonSize < 0)
      for (let i = 0; i < 480; i++) {
        const { sx, sy, eclipse } = at(i)
        assert.ok(sx > 0 && sx < w / h && sy > 0 && sy < 1 && eclipse >= 0 && eclipse <= 1)
      }
    }
})

test('Cada disparo final llega al enemigo en el instante del impacto en ambas orientaciones', () => {
  for (const [w, h] of sizes)
    for (let pass = 0; pass < 3; pass++)
      for (const camera of [0, 1])
        for (let i = 0; i < 2; i++) {
          const hit = impacts[i],
            shot = shotPath(hit, pass, i, 2, w, h, camera)
          const enemy = route(hit, pass, true, i, w, h, camera)
          close(shot.x, enemy.x)
          close(shot.y, enemy.y)
          assert.ok(shot.source.alive)
          assert.ok(enemy.x > 0 && enemy.x < w && enemy.y > 0 && enemy.y < h)
          assert.equal(shotPath(hit + 0.001, pass, i, 2, w, h, camera), null)
          if (pass !== 2 || i === 1) {
            assert.ok(participant(hit - 0.001, pass, true, i, w, h, camera).alive)
            assert.ok(!participant(hit + 0.001, pass, true, i, w, h, camera).alive)
          }
        }
})

test('En la tercera pasada el líder pierde el escudo antes del segundo disparo', () => {
  const ship = (t) => participant(t, 2, true, 1, 1280, 720, 0)
  assert.equal(participant(2, 2, true, 0, 1280, 720, 0).alive, false)
  assert.ok(ship(impacts[0]).alive)
  assert.ok(ship(impacts[1] - 0.02).alive)
  assert.ok(!ship(impacts[1]).alive)
})
