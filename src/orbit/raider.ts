import * as T from 'three'

type Point = [number, number, number]
// Manta silhouette with blade tips, iridescent armour and a hot central eye.
export function raider() {
  const pos: number[] = [],
    ink: number[] = [],
    finish: number[] = []
  function face(color: number, a: Point, b: Point, c: Point, glow = false) {
    pos.push(...a, ...b, ...c)
    for (let i = 0; i < 3; i++) {
      ink.push(color >> 16, (color >> 8) & 255, color & 255)
      finish.push(glow ? 2 : 0)
    }
  }
  for (const s of [-1, 1]) {
    const crown: Point = [0, 1.9, -0.6],
      nose: Point = [0, 0, -3.9],
      back: Point = [0, -0.1, 2.4]
    const shoulder: Point = [2.6 * s, 0.7, -0.25],
      joint: Point = [3.2 * s, 0.02, 2.2]
    const hook: Point = [s * 5.42, 0.19, -2.62],
      blade: Point = [s * 4.86, 0.45, 1.54]
    const tail: Point = [s * 2.57, 0.96, 3.55]
    face(0x912ae3, crown, nose, shoulder)
    face(0xe084ff, crown, joint, shoulder)
    face(0x561792, back, crown, joint)
    face(0x260d55, joint, back, nose)
    face(0xad27b4, nose, joint, shoulder)
    face(0x321056, shoulder, joint, blade)
    face(0x9c63ff, shoulder, blade, hook)
    face(0xe63296, shoulder, hook, [s * 4.22, 0.55, -1.3])
    face(0xff1266, hook, [s * 4.43, 0.46, 0.74], [s * 4.68, 0.7, -1.19], true)
    face(0x6929b9, joint, blade, tail)
    face(0xe048bc, tail, blade, [s * 4.6, 0.38, 2.48])
    face(0x261651, [0, 2.1, -0.38], [s * 2.47, 1.3, -0.24], [0, 1.1, -3.57])
    face(0xff1477, [0, 2.26, -0.64], [s * 1.86, 1.55, -0.84], [0, 1.36, -2.85], true)
    face(0xffdf7c, [0, 2.34, -0.88], [s * 0.67, 2.13, -1.14], [0, 1.76, -2.13], true)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('ink', new T.Uint8BufferAttribute(ink, 3, true))
  geo.setAttribute('finish', new T.Uint8BufferAttribute(finish, 1))
  geo.computeVertexNormals()
  return geo
}
