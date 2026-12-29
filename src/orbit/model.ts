import * as T from 'three'

// Aircraft coordinates: X across the wings, Y up, Z aft. Both nozzles, the
// luminous cores and the exhaust surfaces use these exact attachment points.
export const engines = [-1, 1].map((side) => new T.Vector3(side * 1.31, 0.04, 4.22))
export const span = 5.52
type Point = [number, number, number]
type Profile = [number, number, number, number]
const pi = Math.PI
const pearl = 0xf3f6fa,
  ice = 0xc6d4e5,
  blue = 0x6a80a8,
  dark = 0x273650,
  iron = 0x41506b,
  black = 0x101932
const red = 0xff4b20,
  crimson = 0xc5241e,
  amber = 0xffab29,
  glow = 0x47f3ff

export function interceptor() {
  const p: number[] = [],
    pigments: number[] = [],
    kinds: number[] = []
  function face(col: number, ps: Point[], type = 0) {
    for (let i = 2; i < ps.length; i++) {
      p.push(...ps[0], ...ps[i - 1], ...ps[i])
      for (let j = 0; j < 3; j++) {
        pigments.push(col >> 16, (col >> 8) & 255, col & 255)
        kinds.push(type)
      }
    }
  }
  function skin(a: Point[], b: Point[], cols: number[], type = 0) {
    for (let i = 0; i < a.length; i++) {
      const n = (i + 1) % a.length
      face(cols[i % cols.length], [a[i], a[n], b[n], b[i]], type)
    }
  }
  // Loft a run of chamfered sections along the spine.
  function loft(x: number, sections: Profile[], cols: number[], type = 0) {
    const rings = sections.map(([z, w, b, t]) => {
      const h = t - b
      return [
        [x - w * 0.61, t, z],
        [x + w * 0.61, t, z],
        [x + w, t - 0.27 * h, z],
        [x + w, b + 0.21 * h, z],
        [x + 0.68 * w, b, z],
        [x - 0.68 * w, b, z],
        [x - w, b + 0.21 * h, z],
        [x - w, t - 0.27 * h, z],
      ] as Point[]
    })
    for (let i = 1; i < rings.length; i++) skin(rings[i - 1], rings[i], cols, type)
    face(cols[2] ?? cols[0], rings[0], type)
    face(cols[2] ?? cols[0], rings.at(-1)!, type)
  }
  function plate(s: number, col: number, y: number, pts: number[][], thick = 0, type = 0) {
    const path = pts.map(([x, z]) => [s * x, y, z] as Point)
    face(col, path, type)
    if (thick) {
      const base = path.map(([x, v, z]) => [x, v - thick, z] as Point)
      skin(path, base, [ice, blue, iron, dark])
      face(iron, base)
    }
  }
  function ring(x: number, y: number, z: number, r: number, n = 32): Point[] {
    return Array.from({ length: n }, (_, i) => [
      x + Math.cos((i * 2 * pi) / n) * r,
      y + Math.sin((i * 2 * pi) / n) * r,
      z,
    ])
  }
  function cylinder(
    x: number,
    y: number,
    z: number,
    r: number,
    z2: number,
    r2: number,
    col: number,
    type = 0,
    n = 32,
  ) {
    const a = ring(x, y, z, r, n),
      b = ring(x, y, z2, r2, n)
    skin(a, b, [col], type)
    face(col, a, type)
    face(col, b, type)
  }
  const ivory = [pearl, ice, 0x899fbe, blue, dark, blue, 0xaabbd3, ice]
  const scarlet = [red, red, crimson, 0x911627, dark, crimson, crimson, red]
  const steel = [iron, blue, dark, black, black, dark, iron, blue]
  loft(
    0,
    [
      [-6.88, 0.022, -0.075, -0.025],
      [-5.48, 0.29, -0.245, 0.164],
      [-3.14, 0.68, -0.44, 0.52],
      [-0.55, 1.08, -0.64, 0.72],
      [1.75, 1.25, -0.61, 0.77],
      [3.57, 0.79, -0.29, 0.49],
    ],
    steel,
  )
  loft(
    0,
    [
      [-6.89, 0.016, -0.05, -0.015],
      [-5.69, 0.251, -0.158, 0.183],
      [-4.5, 0.48, -0.22, 0.405],
    ],
    ivory,
  )
  loft(
    0,
    [
      [-4.498, 0.482, -0.218, 0.405],
      [-4.18, 0.53, -0.242, 0.458],
    ],
    scarlet,
  )
  loft(
    0,
    [
      [-4.175, 0.531, -0.242, 0.459],
      [-3.43, 0.67, -0.32, 0.583],
      [-2.58, 0.81, -0.37, 0.68],
      [-0.31, 1.13, -0.41, 0.84],
      [1.5, 1.16, -0.33, 0.79],
      [3.52, 0.68, -0.15, 0.59],
    ],
    ivory,
  )
  loft(
    0,
    [
      [-3.84, 0.12, 0.484, 0.544],
      [-3.18, 0.52, 0.46, 0.74],
      [-1.95, 0.74, 0.57, 0.97],
      [-0.65, 0.78, 0.62, 1.02],
      [0.49, 0.67, 0.67, 0.92],
    ],
    steel,
  )
  // Faceted, curved laminated canopy with a carbon-fibre bow.
  function canopy(scale: number, desc: number[][], type: number, c: number) {
    const rows = desc.map(([z, w, h]) =>
      Array.from({ length: 15 }, (_, j) => {
        const a = (j * pi) / 14
        return [
          Math.cos(a) * w * scale,
          0.69 - 0.013 * z + 0.092 * Math.min(0, z + 1) + Math.sin(a) * h * scale,
          z,
        ] as Point
      }),
    )
    for (let i = 1; i < rows.length; i++)
      for (let j = 0; j < 14; j++)
        face(c, [rows[i - 1][j], rows[i][j], rows[i][j + 1], rows[i - 1][j + 1]], type)
  }
  canopy(
    1,
    [
      [-3.59, 0.04, 0.05],
      [-3.22, 0.35, 0.27],
      [-2.74, 0.51, 0.5],
      [-2.12, 0.657, 0.72],
      [-1.48, 0.697, 0.826],
      [-0.82, 0.686, 0.799],
      [-0.27, 0.63, 0.625],
      [0.22, 0.47, 0.29],
      [0.46, 0.21, 0.16],
    ],
    1,
    0x00b5f9,
  )
  canopy(
    1.035,
    [
      [-0.87, 0.69, 0.8],
      [-0.77, 0.69, 0.8],
    ],
    0,
    black,
  )
  loft(
    0,
    [
      [-0.32, 0.72, 0.67, 1.28],
      [0.1, 0.778, 0.64, 1.35],
      [0.8, 0.74, 0.64, 1.2],
      [2.46, 0.58, 0.64, 0.85],
      [3.75, 0.34, 0.34, 0.58],
    ],
    ivory,
  )
  loft(
    0,
    [
      [-0.19, 0.33, 1.2, 1.339],
      [0.15, 0.38, 1.25, 1.372],
      [0.84, 0.31, 1.11, 1.228],
      [2.32, 0.21, 0.82, 0.91],
    ],
    scarlet,
  )
  loft(
    0,
    [
      [1.18, 0.23, 0.88, 1.17],
      [2.4, 0.175, 0.74, 0.94],
      [3.63, 0.118, 0.41, 0.62],
    ],
    steel,
  )
  loft(
    0,
    [
      [-5.71, 0.148, -0.197, -0.086],
      [-3.4, 0.51, -0.49, -0.28],
      [-1.38, 0.597, -0.69, -0.38],
      [1.58, 0.44, -0.725, -0.43],
      [3.29, 0.21, -0.57, -0.19],
    ],
    ivory,
  )
  loft(
    0,
    [
      [-4.67, 0.074, -0.346, -0.18],
      [-3.22, 0.19, -0.553, -0.26],
      [-1.38, 0.19, -0.71, -0.41],
      [1.4, 0.12, -0.75, -0.53],
    ],
    [crimson],
  )
  for (const s of [-1, 1]) {
    // Swept delta wings, separate retractable flaps, edge markings and hardpoints.
    plate(
      s,
      iron,
      0.01,
      [
        [0.64, -2.36],
        [1.57, -1.62],
        [span, 2.52],
        [span, 3.21],
        [3.03, 2.77],
        [1.12, 3.52],
      ],
      0.236,
    )
    plate(
      s,
      pearl,
      0.064,
      [
        [0.94, -2.06],
        [1.6, -1.63],
        [5.41, 2.49],
        [3.73, 2.37],
        [1.17, 0.54],
      ],
      0.047,
    )
    plate(
      s,
      ice,
      0.07,
      [
        [1.53, 0.27],
        [3.7, 2.38],
        [5.37, 2.56],
        [5.46, 3.11],
        [3.12, 2.59],
        [1.94, 2.74],
      ],
      0.045,
    )
    plate(s, red, 0.084, [
      [1.95, -1.21],
      [2.56, -0.56],
      [4.02, 2.41],
      [3.39, 2.09],
    ])
    plate(s, red, 0.091, [
      [4.53, 1.54],
      [5.51, 2.51],
      [5.51, 3.18],
      [4.86, 3.03],
    ])
    plate(s, black, 0.098, [
      [4.74, 1.76],
      [4.86, 1.88],
      [5.12, 3.09],
      [5.01, 3.06],
    ])
    plate(s, crimson, 0.06, [
      [4.93, 2.59],
      [5.48, 2.65],
      [5.47, 3.12],
      [5.14, 3.05],
    ])
    plate(s, dark, 0.094, [
      [1.68, -1.44],
      [1.84, -1.26],
      [3.05, 1.51],
      [2.91, 1.39],
    ])
    plate(s, blue, 0.11, [
      [3.41, 0.38],
      [3.46, 0.43],
      [4.19, 2.46],
      [4.15, 2.46],
    ])
    plate(s, dark, 0.1, [
      [3.13, 2.19],
      [5.42, 2.53],
      [5.43, 2.578],
      [3.13, 2.242],
    ])
    for (let i = 0; i < 4; i++)
      plate(s, iron, 0.12, [
        [2.2 + i * 0.14, 0.55 + i * 0.24],
        [2.27 + i * 0.14, 0.64 + i * 0.24],
        [2.42 + i * 0.14, 1 + i * 0.24],
        [2.34 + i * 0.14, 0.88 + i * 0.24],
      ])
    for (const x of [3.7, 4.28])
      plate(s, dark, 0.11, [
        [x, 2.47],
        [x + 0.04, 2.48],
        [x + 0.1, 2.88],
        [x + 0.06, 2.86],
      ])
    // Heat panels and running lights stay visible through the roll.
    plate(s, ice, -0.235, [
      [2.04, -0.85],
      [5.41, 2.52],
      [3.22, 2.33],
      [2.12, 1.58],
    ])
    plate(s, blue, -0.24, [
      [2.06, 1.64],
      [3.23, 2.41],
      [5.37, 2.62],
      [5.4, 3.04],
      [2.11, 2.51],
    ])
    plate(s, red, -0.25, [
      [2.13, -0.72],
      [2.67, -0.16],
      [4.42, 2.44],
      [3.84, 2.4],
    ])
    plate(s, red, -0.25, [
      [4.64, 1.69],
      [5.51, 2.54],
      [5.51, 3.16],
      [4.92, 3.04],
    ])
    plate(s, dark, -0.26, [
      [2.4, 1.15],
      [2.52, 1.2],
      [3.07, 2.27],
      [2.94, 2.15],
    ])
    plate(
      s,
      glow,
      -0.265,
      [
        [4.71, 2.63],
        [5.12, 2.67],
        [5.12, 2.76],
        [4.71, 2.72],
      ],
      0,
      2,
    )
    for (let i = 0; i < 3; i++)
      plate(s, iron, -0.26, [
        [2.45 + i * 0.22, 1.65 + i * 0.14],
        [2.58 + i * 0.22, 1.73 + i * 0.14],
        [2.74 + i * 0.22, 2.32 + i * 0.06],
        [2.62 + i * 0.22, 2.29 + i * 0.06],
      ])
    // Short canards
    plate(
      s,
      pearl,
      0.225,
      [
        [0.48, -3.15],
        [1, -2.67],
        [2.62, -0.52],
        [1.02, -0.88],
      ],
      0.12,
    )
    plate(s, red, 0.244, [
      [1.78, -1.6],
      [2.62, -0.52],
      [2.14, -0.628],
    ])
    cylinder(s * 4.75, 0.056, 1.54, 0.041, 2.99, 0.074, iron, 0, 10)
    cylinder(s * 4.75, 0.056, 2.99, 0.074, 3.23, 0.058, amber, 2, 10)
    cylinder(s * 2.44, 0.16, -1.37, 0.064, 2.42, 0.156, black, 0, 10)
    cylinder(s * 2.44, 0.16, -0.47, 0.1, 2.19, 0.149, ice, 0, 10)
    cylinder(s * 2.44, 0.16, 2.2, 0.164, 2.53, 0.133, red, 0, 10)
    const x = s * 1.31
    loft(
      x,
      [
        [-2.28, 0.054, -0.138, 0.19],
        [-1.23, 0.57, -0.56, 0.54],
        [-0.21, 0.85, -0.68, 0.78],
        [2.59, 0.874, -0.665, 0.81],
        [3.54, 0.762, -0.605, 0.66],
      ],
      steel,
    )
    loft(
      x,
      [
        [-1.38, 0.48, -0.18, 0.525],
        [-0.48, 0.682, -0.31, 0.786],
        [1.45, 0.878, -0.29, 0.904],
        [2.69, 0.846, -0.32, 0.823],
        [3.34, 0.694, -0.39, 0.68],
      ],
      ivory,
    )
    loft(
      x,
      [
        [-1.31, 0.1, -0.48, -0.28],
        [-0.04, 0.55, -0.723, -0.41],
        [1.76, 0.62, -0.79, -0.415],
        [2.19, 0.47, -0.74, -0.45],
      ],
      ivory,
    )
    loft(
      x,
      [
        [0.28, 0.17, -0.76, -0.55],
        [1.93, 0.19, -0.82, -0.52],
        [2.19, 0.14, -0.751, -0.5],
      ],
      [red],
    )
    plate(s, black, -0.82, [
      [0.97, 1.06],
      [1.65, 1.06],
      [1.65, 1.65],
      [0.97, 1.65],
    ])
    for (let j = 0; j < 3; j++)
      plate(
        s,
        glow,
        -0.83,
        [
          [1.04, 1.15 + 0.16 * j],
          [1.58, 1.15 + 0.16 * j],
          [1.58, 1.219 + 0.16 * j],
          [1.04, 1.219 + 0.16 * j],
        ],
        0,
        2,
      )
    // Cheek intake, gold trim and cooling vanes.
    loft(
      x,
      [
        [-1.42, 0.49, -0.29, 0.48],
        [-1.34, 0.53, -0.36, 0.52],
      ],
      scarlet,
    )
    loft(
      x,
      [
        [-1.44, 0.396, -0.248, 0.361],
        [-1.413, 0.414, -0.26, 0.391],
      ],
      [black],
    )
    for (let j = 0; j < 5; j++) {
      const z = 1.96 + j * 0.181
      face(iron, [
        [x - 0.314, 0.892 - j * 0.016, z],
        [x + 0.314, 0.892 - j * 0.016, z],
        [x + 0.28, 0.878 - j * 0.016, z + 0.105],
        [x - 0.28, 0.878 - j * 0.016, z + 0.105],
      ])
    }
    const side = (col: number, z1: number, z2: number, h: number, l: number, offset = 0.003) => {
      const ax = (z: number) => s * (2.165 + Math.min(0, z - 1.42) * 0.1 + offset)
      face(col, [
        [ax(z1), h, z1],
        [ax(z2), h, z2],
        [ax(z2), l, z2],
        [ax(z1), l, z1],
      ])
    }
    side(black, -0.31, 2.69, 0.494, 0.015)
    side(amber, 0.362, 1.99, 0.392, 0.155, 0.026)
    side(black, 0.46, 1.92, 0.351, 0.195, 0.037)
    for (let j = 0; j < 5; j++) side(blue, 0.55 + j * 0.24, 0.606 + j * 0.24, 0.35, 0.19, 0.055)
    side(red, 2.031, 2.42, 0.46, 0.04, 0.055)
    loft(
      x,
      [
        [-0.44, 0.29, 0.71, 0.796],
        [1.45, 0.42, 0.76, 0.93],
        [1.83, 0.41, 0.8, 0.913],
      ],
      scarlet,
    )
    plate(s, black, 0.956, [
      [1.13, 1.41],
      [1.49, 1.41],
      [1.49, 1.71],
      [1.13, 1.71],
    ])
    plate(
      s,
      glow,
      0.962,
      [
        [1.17, 1.46],
        [1.45, 1.46],
        [1.45, 1.53],
        [1.17, 1.53],
      ],
      0,
      2,
    )
    // Vertical tail stabilisers with matching inlaid stripes.
    const fin = (z: number, h: number, o = 0): Point => [s * (1.71 + h * 0.285 + o), h, z]
    const fp = [
      [0.61, 0.55],
      [2.99, 2.43],
      [3.44, 2.43],
      [3.37, 0.51],
    ]
    const out = fp.map(([z, h]) => fin(z, h, 0.073)),
      inside = fp.map(([z, h]) => fin(z, h, -0.073))
    skin(out, inside, [ice, red, dark, blue])
    for (const side of [-0.074, 0.074]) {
      const f = (col: number, poly: number[][], extra: number) =>
        face(
          col,
          poly.map(([z, h]) => fin(z, h, side + extra * Math.sign(side))),
        )
      f(pearl, fp, 0)
      f(
        red,
        [
          [1.1, 0.94],
          [2.78, 2.264],
          [3.435, 2.264],
          [3.417, 1.99],
        ],
        0.008,
      )
      f(
        dark,
        [
          [2.85, 2.32],
          [2.99, 2.43],
          [3.44, 2.43],
          [3.439, 2.32],
        ],
        0.009,
      )
      f(
        iron,
        [
          [2.64, 0.57],
          [3.4, 1.93],
          [3.37, 0.58],
        ],
        0.01,
      )
      f(
        blue,
        [
          [1.56, 1.13],
          [2.54, 1.53],
          [1.86, 1.07],
        ],
        0.01,
      )
      f(
        red,
        [
          [2.52, 1.18],
          [2.7, 1.49],
          [2.8, 1.49],
          [2.62, 1.18],
        ],
        0.011,
      )
      f(
        red,
        [
          [2.72, 1.18],
          [2.9, 1.49],
          [3, 1.49],
          [2.82, 1.18],
        ],
        0.011,
      )
    }
    // Concentric ceramic, titanium and emitter rings. Spokes sit outside the flow.
    const y = 0.04
    cylinder(x, y, 2.68, 0.81, 3.19, 0.861, black)
    cylinder(x, y, 3.19, 0.862, 3.33, 0.87, iron)
    cylinder(x, y, 3.33, 0.858, 3.53, 0.84, 0xeb912e)
    cylinder(x, y, 3.53, 0.84, 3.61, 0.845, black)
    cylinder(x, y, 3.61, 0.823, 4.09, 0.682, iron)
    for (let i = 0; i < 16; i++) {
      const a = (pi * i) / 8,
        b = a + pi * 0.103
      const pt = (q: number, r: number, z: number): Point => [
        x + Math.cos(q) * r,
        y + Math.sin(q) * r,
        z,
      ]
      face(i % 2 ? 0x63718a : 0x495477, [
        pt(a, 0.871, 3.64),
        pt(b, 0.871, 3.64),
        pt(b, 0.706, 4.075),
        pt(a, 0.706, 4.075),
      ])
    }
    cylinder(x, y, 4.075, 0.716, 4.14, 0.709, black)
    cylinder(x, y, 4.14, 0.688, 4.173, 0.68, 0x00a2ff, 2)
    cylinder(x, y, 4.174, 0.615, 4.205, 0.61, 0x06255e)
    cylinder(x, y, 4.205, 0.525, 4.22, 0.515, 0x73faff, 2)
    cylinder(x, y, 4.22, 0.412, 4.225, 0.4, 0xffffff, 2)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('ink', new T.Uint8BufferAttribute(pigments, 3, true))
  geo.setAttribute('finish', new T.Uint8BufferAttribute(kinds, 1))
  geo.computeVertexNormals()
  return geo
}
