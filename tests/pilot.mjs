import { K } from '../src/game/catalog.ts'
// Sweep the front, line up with a guardian and use the same inputs as a player.
export function position(g) {
  const f = g.flight
  if (f.distress === 'active' && f.beaconLeft < 4.2) return [f.beaconX, f.beaconY]
  if (g.boss && g.cores) {
    const target = g.enemies.find((e) => e.kind === K.Core)
    if (target) return [target.x, 557]
  }
  return [
    g.boss?.x ?? 500 + Math.sin(g.elapsed * 1.35) * (g.zones.some((z) => z.kind === 'gate') ? 240 : 374),
    g.boss ? 575 : 556 + 34 * Math.cos(g.elapsed * 1.18),
  ]
}
export function ready(g) {
  return g.canNova && (g.enemies.length > 16 || g.phase === 'boss')
}
export function choose(g) {
  const wanted = [2, 4, 0, 3, 7, 9, 5, 8, 1, 16, 24, 27, 11, 18, 15, 12, 20, 19, 21, 10, 6].find((id) =>
    g.choices.includes(id),
  )
  return Math.max(0, g.choices.indexOf(wanted))
}
