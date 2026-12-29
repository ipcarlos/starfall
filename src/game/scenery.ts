import { sectors, type Campaign } from './campaign.ts'

// Maps are ordered along the direction of travel. O = orbit, I = ice,
// F = forest, C = citadel, V = void, L = lava, B = bastion. The next tile enters from the top.
const paths = [
  'OCOIV',
  'IIOIC',
  'FFOFI',
  'VCVIO',
  'OVVCO',
  'CCOIC',
  'IFIVO',
  'VVOCV',
  'FVCVF',
  'LLVOL',
  'BBCOB',
  'IOVIF',
  'OVBLV',
  'BCBLB',
  'VLOVB',
]
export class FlightPath {
  private layers = Array.from({ length: 3 }, () => {
    const layer = document.createElement('i')
    document.getElementById('orbit')!.append(layer)
    return layer
  })
  private stamps = [-1, -1, -1]
  update(g: Campaign, reduced: boolean) {
    const dist = g.travel * (reduced ? 0.34 : 1)
    const center = Math.round(dist)
    const dx = reduced ? 0 : (500 - g.x) * 0.004
    for (let i = center - 1; i <= center + 1; i++) {
      const index = (i + 3) % 3,
        layer = this.layers[index]
      const stamp = g.sector * 100000 + i + 2
      if (this.stamps[index] !== stamp) {
        const route = paths[g.sector]
        const tile = route[(i + route.length) % route.length]
        layer.className = tile
        const hue = sectors[g.sector].hue
        const shift =
          tile === 'O'
            ? hue
            : tile === 'I' && g.sector === 1
              ? 0
              : tile === 'F' && g.sector === 2
                ? 0
                : hue * 0.56
        layer.style.filter = 'hue-rotate(' + shift + 'deg)'
        layer.style.setProperty('--flip', (i + g.sector) % 2 ? '-1' : '1')
        this.stamps[index] = stamp
      }
      // A 128% tall tile overlaps the next one by 28% for the feathered edges.
      layer.style.transform = 'translate3d(' + dx + '%,' + ((dist - i) * 100) / 1.28 + '%,0)'
    }
  }
}
