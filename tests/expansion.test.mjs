import test from 'node:test'
import assert from 'node:assert/strict'
import {
  Campaign,
  sectors,
  ships,
  modules,
  tiers,
  fusions,
  K,
  specialists,
  isBoss,
} from '../src/game/campaign.ts'
import { foe, vessel } from '../src/game/models.ts'

const fresh = (craft = 0) => {
  const g = new Campaign()
  g.start(0, 0, craft)
  return g
}
function advance(g, seconds) {
  for (let i = 0; i < Math.round(seconds * 120); i++) g.tick(1 / 120, 0, null)
}
test('Catálogo y modelos completos', () => {
  assert.equal(sectors.length, 15)
  assert.equal(modules.length, 30)
  assert.equal(ships.length, 7)
  assert.equal(tiers.length, 30)
  assert.equal(fusions.length, 4)
  assert.equal(new Set(modules.map((m) => m.name)).size, 30)
  assert.equal(new Set(specialists).size, 15)
  assert.equal(new Set(sectors.map((_, i) => foe(i + 5).rows.join(''))).size, 15)
  for (let c = 0; c < 7; c++)
    for (let level = 0; level < 15; level++) {
      const m = vessel(level, 0, c)
      assert.ok(m.rows.every((row) => [...row].every((k) => k === '.' || m.palette[k])))
    }
})
test('Una tienda por sector, sin ofertas repetidas y sin compras a crédito', () => {
  const g = fresh()
  g.shop()
  assert.equal(g.buy('extra'), false)
  assert.equal(g.buy('reroll'), false)
  g.credits = 250000
  for (let i = 0; i < 14; i++) {
    g.hp = g.lives - 1
    const c = g.credits
    assert.equal(g.buy('repair'), true)
    assert.equal(g.credits, c - 65)
    assert.equal(g.buy('repair'), false)
    const extra = g.stock
    assert.ok(g.buy('extra'))
    assert.ok(g.upgrades.has(extra))
    assert.ok(!g.buy('extra'))
    const offer = g.choices.join('/')
    if (i < 13) {
      assert.ok(g.buy('reroll'))
      assert.notEqual(offer, g.choices.join('/'))
    }
    assert.equal(new Set(g.choices).size, 3)
    assert.ok(g.choices.every((n) => !g.upgrades.has(n)))
    g.choose(1)
    if (i < 13) g.shop()
  }
  assert.equal(g.upgrades.size, 28)
})
test('Guardar y restaurar conserva el combate y la tienda sin duplicar recursos', () => {
  const g = fresh()
  g.upgrades = new Set([0, 1, 7, 11, 15, 14, 18])
  advance(g, 8)
  const copy = Campaign.restore(g.serialize())
  assert.ok(copy)
  advance(copy, 2)
  advance(g, 2)
  assert.equal(copy.serialize(), g.serialize())
  g.shop()
  g.credits = 1000
  g.buy('extra')
  const shop = Campaign.restore(g.serialize())
  assert.equal(shop.serialize(), g.serialize())
  assert.ok(!shop.buy('extra'))
  assert.equal(Campaign.restore('bad'), null)
})
test('Cazador recurrente, retirada y nave permanente', () => {
  const g = fresh()
  for (let n = 1; n <= 3; n++) {
    g.hunterVisits = n
    const rival = g.enemy(K.Hunter, 0, 0, 25, 0, 2)
    g.damage(g.enemies.indexOf(rival), 28)
    assert.ok(!g.enemies.includes(rival))
    assert.equal(g.hunterCleared, n === 3)
  }
  assert.ok(g.unlocked & 64)
  g.start()
  assert.ok(g.unlocked & 64)
})
test('Las cuatro fusiones afectan a los proyectiles y al campo', () => {
  const g = fresh()
  g.upgrades = new Set([0, 1, 11, 12, 15])
  g.enemies = []
  for (let i = 0; i < 5; i++) {
    const e = g.enemy(0, i, 0, 10, 0)
    e.x = 300 + i * 65
    e.y = 160
  }
  g.afterHit(300, 160, g.enemies[0].id, 0)
  assert.equal(g.links.length, 4)
  g.select(2)
  g.bolt(300, 160, 0, 0, 2)
  g.projectiles(1 / 120)
  assert.ok(g.zones.some((a) => a.kind === 'gravity'))
  g.missileTime = 0
  advance(g, 1 / 120)
  assert.equal(g.shots.list.slice(0, g.shots.count).filter((s) => s.kind === 3).length, 4)
  const hostile = g.bolt(500, 200, 0, 280, 5)
  g.charge = 100
  assert.ok(g.nova())
  assert.equal(hostile.kind, 3)
  assert.ok(g.fusionNames.includes('Supernova reflectante'))
})
test('Enemigos especiales, curación, protección, división y botín', () => {
  const g = fresh()
  g.enemies = []
  const base = g.enemy(0, 0, 0, 10, 0, 2)
  base.hp = 1
  const guard = g.enemy(K.Guard, 0, 0, 10, 0, 2)
  const medic = g.enemy(K.Medic, 0, 0, 10, 0, 2)
  g.special(guard, 2)
  g.special(medic, 2)
  assert.ok(base.hp > 1 && base.guard > 0)
  const split = g.enemy(K.Split, 0, 0, 5, 0, 2)
  g.damage(g.enemies.indexOf(split), 6)
  assert.equal(g.enemies.filter((e) => e.kind === K.Child).length, 4)
  const thief = g.enemy(K.Thief, 0, 0, 1, 0, 2)
  g.drops = [{ x: thief.x, y: thief.y, kind: 2, tier: 3 }]
  g.moveFoe(thief, 0.02)
  assert.equal(g.drops.length, 0)
  assert.ok(thief.cargo)
  g.damage(g.enemies.indexOf(thief), 20)
  assert.equal(g.drops[0].tier, 3)
})
test('Cada riesgo genera objetivos destructibles o zonas con tiempo de reacción', () => {
  for (let i = 0; i < 6; i++) {
    const g = fresh()
    g.hazard = i
    g.environmentalEvent()
    if (i === 0) assert.equal(g.enemies.filter((e) => e.kind === K.Rock).length, 4)
    else assert.ok(g.zones.length > 0)
    if (i === 4) assert.equal(g.enemies.filter((e) => e.kind === K.Turret).length, 3)
    assert.equal(g.hp, g.lives)
  }
})
test('Hiperespacio conserva las mejoras y exige derrotar a todos los jefes', () => {
  const g = fresh()
  g.upgrades.add(9)
  g.phase = 'won'
  assert.ok(g.hyperspace())
  for (let i = 1; i <= 5; i++) {
    assert.equal(g.round, i)
    assert.ok(g.upgrades.has(9))
    g.wave = 3
    g.nextWave()
    const bosses = g.enemies.filter((e) => isBoss(e.kind))
    assert.equal(bosses.length, i % 3 === 0 ? 3 : 2)
    for (const [j, boss] of bosses.entries()) {
      assert.equal(g.phase, 'boss')
      g.damage(g.enemies.indexOf(boss), 1e8)
      if (j === 0) assert.ok(g.guardianHealth > 0 && g.guardianHealth < 1)
    }
    assert.equal(g.phase, 'clear')
    advance(g, 2)
  }
})

test('Normales unitarias incluso en las siluetas de trece columnas', async () => {
  const { geometry } = await import('../src/game/painter.ts')
  for (let i = 0; i < 41; i++) {
    const geo = geometry(foe(i))
    const a = geo.attributes.normal.array
    for (let j = 0; j < a.length; j += 3) assert.equal(a[j] ** 2 + a[j + 1] ** 2 + a[j + 2] ** 2, 1)
    geo.dispose()
  }
})
test('Los núcleos del jefe bloquean daño y se pueden romper', () => {
  const g = fresh()
  g.wave = 3
  g.nextWave()
  const boss = g.boss
  g.damage(g.enemies.indexOf(boss), boss.max * 2)
  assert.equal(boss.hp, boss.max * 0.5)
  assert.equal(g.cores, 2)
  const hp = boss.hp
  g.damage(g.enemies.indexOf(boss), 10)
  assert.ok(boss.hp > hp - 2)
  for (const core of g.enemies.filter((e) => e.kind === K.Core)) g.damage(g.enemies.indexOf(core), 100)
  assert.equal(g.cores, 0)
  g.damage(g.enemies.indexOf(boss), hp)
  assert.equal(g.phase, 'clear')
})
test('Un roce se acredita una vez, solo al salir. Una colisión no cuenta.', () => {
  const g = fresh()
  g.contract = 3
  g.shield = false
  for (let i = 0; i < 4; i++) {
    const b = g.bolt(g.x + 32, g.y, 0, 180, 5, 1, 7)
    for (let j = 0; j < 20; j++) g.projectiles(1 / 120)
    assert.ok(b.grazed)
    g.shots.clear()
  }
  assert.equal(g.nearMiss, 4)
  assert.equal(g.credits, 180)
  assert.equal(g.completed, 1)
  g.bolt(g.x, g.y - 33, 0, 220, 5, 1, 7)
  for (let j = 0; j < 26; j++) g.projectiles(1 / 120)
  assert.equal(g.nearMiss, 4)
  assert.equal(g.credits, 180)
})
test('Cada nave conserva su especialidad', () => {
  assert.ok(fresh(1).speed > fresh().speed)
  assert.equal(fresh(2).lives, 7)
  const stealth = fresh(3)
  stealth.sectorTime = 7
  stealth.shield = false
  stealth.hurt()
  assert.equal(stealth.hp, stealth.lives)
  const hydra = fresh(4)
  hydra.shoot()
  assert.equal(hydra.shots.count, 4)
  const phoenix = fresh(5)
  phoenix.hp = 1
  phoenix.shield = false
  phoenix.hurt()
  assert.equal(phoenix.hp, 3)
  assert.ok(!phoenix.revive)
  const nox = fresh(6)
  nox.charge = 100
  nox.nova()
  assert.ok(nox.invisible)
})

test('Se puede continuar en el jefe, en la tienda y después de Omega', () => {
  const g = fresh()
  for (let i = 0; i < 15; i++) {
    g.start(0, i)
    g.wave = 3
    g.nextWave()
    assert.equal(Campaign.restore(g.serialize())?.phase, 'boss')
    g.damage(0, 100000)
    while (g.cores)
      g.damage(
        g.enemies.findIndex((e) => e.kind === K.Core),
        10000,
      )
    g.damage(0, 100000)
    advance(g, 2)
    assert.equal(Campaign.restore(g.serialize())?.phase, i === 14 ? 'won' : 'upgrade')
  }
})
