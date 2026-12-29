import * as T from 'three'
export const CYCLE = 480
const tau = 2 * Math.PI

// Coordinates use screen heights, from the bottom left. All angular velocities
// complete whole turns in the common period, even when a flight pass wraps.
export function orbitAt(seconds: number, aspect: number, cinema = 0, px = 0, py = 0) {
  const turn = seconds / CYCLE,
    a = turn * tau,
    drift = a * 10
  const portrait = aspect <= 1
  const radius = portrait ? 1.03 : Math.max(1.48, 1.12 * aspect)
  const cx = aspect * (0.85 + 0.052 * Math.sin(6 * a)) - 0.023 * px
  const horizon = (portrait ? 0.6 - 0.095 * cinema : 0.493) + 0.024 * Math.sin(20 * a) - 0.021 * py
  const cy = horizon - radius
  const sx = aspect * (0.904 + 0.039 * Math.sin(8 * a + 0.37)) - 0.008 * px
  const height = Math.sqrt(Math.max(0, radius * radius - (sx - cx) ** 2)) + cy
  const sy = height + 0.017 + 0.029 * Math.sin(drift + 0.4)
  // The moon resets off-screen. It slows under the camera during the transit.
  const phase = ((seconds + 29.6) % 48) - 40
  const q = phase * (0.58 + 0.42 * T.MathUtils.smoothstep(Math.abs(phase), 0, 9))
  const moonX = sx + aspect * 0.0306 * q
  const moonY = sy - 0.29 * Math.sin(0.09 * q) - 0.001 * py
  const sunSize = portrait ? 0.02 : 0.028
  const moonSize = sunSize * 1.14
  const eclipse =
    1 -
    T.MathUtils.smoothstep(
      Math.hypot(sx - moonX, sy - moonY),
      moonSize - sunSize,
      sunSize + moonSize + 0.008,
    )
  return {
    radius,
    cx,
    cy,
    sx,
    sy,
    moonX,
    moonY,
    sunSize,
    moonSize,
    eclipse,
    land: 0.039 + turn * 2,
    cloud: 0.473 + turn * 3,
    cirrus: 0.29 + turn * 4,
    wind: turn * 6,
    roll: 0.13 + 0.12 * Math.sin(6 * a),
    rise: sy - height,
    rays: 0.5 + 0.26 * Math.cos(120 * a) + 0.24 * Math.sin(75 * a),
  }
}
export type Orbit = ReturnType<typeof orbitAt>
