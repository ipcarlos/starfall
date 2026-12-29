import { foeColor, K } from './catalog.ts'

export const paints = [
  { name: 'Solar', main: 0xff3d35, dark: 0xae153b, glass: 0x00dfff },
  { name: 'Polar', main: 0x049af9, dark: 0x2744b0, glass: 0x74ffcb },
  { name: 'Púlsar', main: 0x9b58ff, dark: 0x602db9, glass: 0xffbf4b },
]
type Swatch = Record<string, [number, number]>
export interface Model {
  rows: string[]
  palette: Swatch
}

// A character encodes both the pigment and the height of a column of armor.
// Each row runs from the outer wing to the keel. The right half is mirrored.
function bilateral(lines: string[], palette: Swatch): Model {
  const w = Math.max(...lines.map((a) => a.length))
  const rows = lines.map((r) => {
    const left = r.padStart(w, '.')
    return left + left.slice(0, -1).split('').reverse().join('')
  })
  return { rows, palette }
}
export function fighter(level: number, paint: number): Model {
  const l = paints[paint]
  const palette: Swatch = {
    k: [0x080c2b, 1],
    n: [0x23265c, 1.7],
    b: [0x465591, 2],
    s: [0x809ed6, 2.4],
    p: [0xccddff, 3],
    w: [0xfffcf7, 3.8],
    a: [0xffb03f, 3.4],
    y: [0xffed91, 4],
    r: [l.main, 3.8],
    t: [l.dark, 2.8],
    d: [0x094497, 4.2],
    c: [l.glass, 5],
    h: [0xeeffff, 5.6],
    g: [0x4fe9ff, 3.5],
    v: [0xff5e22, 2.5],
  }
  const lines = [
    'k',
    'kw',
    'kw',
    'kpw',
    'ksw',
    'krr',
    'ksrw',
    'kppw',
    'ksbpw',
    'k..kwpnw',
    'kb..kapdd',
    'kw.knpwdbc',
    'kw.kspwdcc',
    'kr.kwwnbch',
    'ksr.kpwndch',
    'kpwkswpnddc',
    'kprwbrwpbndb',
    'kprwwtrwwpnww',
    'kprwwwbnppwpnw',
    'ktrwwpsnkaawnrp',
    'ktspbbnkbbbnkr',
    'knnn.kpwwsbkw',
    'k...kbrrwknp',
    '....knaayk.b',
    '....kngggk.k',
    '.....kkkkk..',
  ]
  if (level >= 1) {
    const pods = ['k', 'ka', 'kw', 'ks', 'kr', 'kw', 'kb', 'kn', 'kg', 'k.']
    pods.forEach((v, i) => {
      lines[i + 10] = v.padEnd(3, '.') + lines[i + 10].padStart(14, '.')
    })
  }
  if (level >= 2) {
    const tips = ['k', 'kr', 'kw', 'kpp', 'krr', 'kpww', 'kssp', 'knnb', 'kggk', 'kkk.']
    tips.forEach((v, i) => {
      lines[i + 14] = v.padEnd(4, '.') + lines[i + 14].padStart(17, '.')
    })
  }
  if (level >= 3) {
    for (let i = 5; i < 14; i++) {
      const plate = ['.k..', '.y..', '.w..', 'kpk.', 'krk.', 'kwk.', 'kspk', 'kbpk', '.kpp'][i - 5]
      const a = lines[i].padStart(21, '.')
      lines[i] = a.slice(0, 8) + plate + a.slice(12)
    }
  }
  if (level === 4) {
    const blades = ['k', 'ky', 'kw', 'kr', 'krs', 'kpw', 'kbp', 'kgn', 'kgk', 'kk.']
    blades.forEach((v, i) => {
      lines[i + 9] = v.padEnd(3, '.') + lines[i + 9].padStart(21, '.')
    })
    lines[18] = 'krrwwppwyywwwwbnppwpnw'
    lines[19] = 'krrwwppwnnwwpsnkaawnrp'
  }
  if (level >= 5) {
    // Second hull. The split fins and nacelles grow around the same cockpit.
    const delta = [
      'k',
      'kw',
      'kw',
      'kpw',
      'kpw',
      'ksw',
      'krr',
      'kkrr',
      'krpw',
      'knpw',
      'kppww',
      'krpww',
      'krsnbd',
      'kspndcc',
      'kwpndch',
      'kpwnbch',
      'kwwwndch',
      'krwwrpndc',
      'ksrrwwpnbn',
      'kwsprwwsnpp',
      'kwrrspwwbrpw',
      'kwwsprrbnkwrw',
      'krrwwsgbwnapknr',
      'kppwnnkswngybkp',
      'ksnbkknbppnnkb',
      'kbkn..kbrrwkn',
      'kn...knpayk.k',
      'k....kgggk..',
      '.....kkkkk..',
    ]
    const wing = (start: number, offset: number, rows: string[]) => {
      rows.forEach((v, i) => {
        const original = delta[start + i].padStart(24, '.')
        const end = 24 - offset
        delta[start + i] = original.slice(0, end - v.length) + v + original.slice(end)
      })
    }
    wing(8, 8, ['k', 'kr', 'kp', 'kw', 'ky', 'kw', 'kn', 'ks', 'kr', 'kb', 'kpp', 'kww', 'kbr'])
    if (level >= 6) wing(14, 12, ['k', 'kg', 'ks', 'kw', 'kr', 'kw', 'kp', 'kb', 'ks', 'kn', 'kg', 'kk'])
    if (level >= 7)
      wing(5, 4, ['k', 'ky', 'kp', 'kg', 'kw', 'kr', 'kw', 'kp', 'ks', 'ksp', 'kap', 'ksn'])
    if (level >= 8)
      wing(12, 14, ['k', 'ka', 'kr', 'kw', 'kb', 'kw', 'kp', 'kb', 'krs', 'kwws', 'kpnb', 'kggk', 'kkk'])
    if (level >= 9)
      wing(5, 10, [
        'k',
        'kg',
        'kh',
        'ka',
        'kw',
        'kw',
        'kr',
        'knp',
        'kpp',
        'knb',
        'kbp',
        'ksp',
        'knb',
        'kg',
      ])
    if (level >= 10) wing(3, 0, ['a', 'y', 'g', 'c', 'c', 'w', 'g'])
    if (level >= 11) wing(4, 6, ['k', 'ky', 'kw', 'kg', 'kr', 'kb'])
    if (level >= 12) wing(14, 3, ['a', 'y', 'p', 'g', 'n', 'w', 'y', 'g'])
    if (level >= 13) wing(9, 8, ['gh', 'cy', 'ww', 'pr', 'br', 'gc'])
    if (level >= 14) wing(10, 18, ['k', 'ky', 'kg', 'kw', 'kr', 'kp', 'kb', 'kg'])
    return bilateral(
      delta.map((r) => r.replace(/^\.+/, '')),
      palette,
    )
  }
  return bilateral(lines, palette)
}

function shade(rgb: number, k: number, add = 0) {
  const c = (n: number) => Math.min(255, Math.round((n & 255) * k + add))
  return c(rgb >> 16) * 65536 + c(rgb >> 8) * 256 + c(rgb)
}
export function foe(kind: number, elite = false): Model {
  const tint = elite ? 0xffcd38 : foeColor(kind)
  const pal: Swatch = {
    k: [0x100d31, 1],
    n: [0x312554, 1.6],
    b: [0x565184, 2.2],
    d: [shade(tint, 0.54), 2.4],
    m: [shade(tint, 0.8), 2.85],
    t: [tint, 3.4],
    h: [shade(tint, 0.63, 95), 3.7],
    w: [0xfff9cd, 4.3],
    s: [0xbfb8ed, 3.3],
    e: [0xff415d, 3.9],
    y: [0xffb232, 3.8],
    a: [0xff742a, 3.5],
    g: [0x5deaff, 4],
  }
  const drones = [
    [
      '.k...',
      'khtk..',
      'kttk.k',
      'kdtthht',
      'knttttt',
      'kmdmddm',
      'ktnkkkkn',
      'khdkwyk',
      'ktmknnk',
      'kdkdttm',
      'kk.kmmk',
      'k..n..',
    ],
    [
      'kk....',
      'khk....',
      'kmk.kkk',
      'ktkthhh',
      'kdtmttt',
      'khtmdddn',
      'ktdkkkkn',
      'kddkywk',
      'ktmnnnd',
      'ktkdtmt',
      'kk.mkk.',
      'k....',
    ],
    [
      'kkk',
      'kyykk.',
      'khttthh',
      'kkttmmtt',
      'ktmtdnddm',
      'kmtksssnb',
      'kdnkkkkkn',
      'ktdkgewkn',
      'kttdnnndm',
      'kmkyttmt',
      'kdkkddk',
      'kk.n.k.',
      'k......',
    ],
    [
      'k......',
      'ktk....',
      'khtk.kk',
      'ktmtkhtt',
      'kdtmhttt',
      'kmtdmdmd',
      'kkdkkkkn',
      'knmkwgk',
      'kntmkdb',
      'kttnntt',
      'kmkkdm',
      'k..k..',
      '..k...',
    ],
    [
      'k....',
      'kktkk..',
      'khtttmkk',
      'ktmdmtht',
      'kkndmtt',
      'ktttmdm',
      'kmdkkkn',
      'ktkwyek',
      'kmdknnk',
      'kbkmtm',
      'kgkddd',
      'k..kk.',
    ],
  ]
  if (kind < 5) return bilateral(drones[kind], pal)
  if (kind >= 20) return specialModel(kind, pal)
  if (kind === 19) return advancedGuardian(4, pal)
  if (kind >= 14) return fortress(kind - 14, pal)
  if (kind >= 10) return advancedGuardian(kind - 10, pal)
  // The guardian silhouettes are assembled from different cores and wing pairs.
  const cores = [
    [
      'kk',
      'ktth',
      'kthhhtt',
      'ktttmtmd',
      'kdmtndddd',
      'kbnnkbssb',
      'ksbkttthh',
      'kbnktdkkk',
      'kdnktkyaa',
      'kmnktkaww',
      'kmnktkaww',
      'kbnktkyaa',
      'kdnkttkkk',
      'kmdbktthh',
      'kmtmnkbbs',
      'kttdmnttm',
      'kdk.nmtt',
      'kn.kmt',
      'kk.kd',
      'k',
    ],
    [
      'k...',
      'ktk..',
      'khtk.',
      'kttnk',
      'kkdhhs',
      'kththht',
      'ktmmtmtk',
      'kddnmdmk',
      'khknnndk',
      'ktkwwkkn',
      'kdkgywkk',
      'knkgggkn',
      'kddnkknb',
      'kmtnmtd',
      'kkdhtk',
      'knmd',
      'ktn',
      'khy',
      'kty',
      'ka',
    ],
    [
      'kk',
      'kthhh',
      'kthhttt',
      'kthttmmm',
      'ktthttddm',
      'ktmttmttt',
      'kdmtntmmd',
      'knnnkttkd',
      'kktwkdkkn',
      'knywknegw',
      'knnnkwggg',
      'ktmtknddd',
      'kndtthhtt',
      'kn.kdddn',
      'k..nknn',
      '..kth',
      '..ktk',
      '..kmn',
      '..kk.',
      '..k..',
    ],
    [
      'kk.kkk',
      'ktkttty',
      'ktktthh',
      'knkttmt',
      'kdkddddd',
      'kttssssss',
      'khhhttmmt',
      'ktttttttd',
      'knmmmdddn',
      'kkkynnkkk',
      'kykyywwkk',
      'kadnnknyy',
      'ktktbssmm',
      'kdkdbkknn',
      'kkknktbgg',
      'kyknknnbb',
      'kyknkttdt',
      'kak.knmmm',
      'kk..kddd',
      '....kkk',
    ],
    [
      'k......k',
      'kt....kt',
      'kht..kth',
      'kttkkmtw',
      'kmttmttt',
      'kmmhhtht',
      'knmtthmd',
      'kdmtddmd',
      'kdtknntm',
      'kmdkwkkd',
      'kdnkwwyn',
      'kbknkeeek',
      'ktndkknmd',
      'kdmnndmt',
      'kktmksknk',
      'kttkknwy',
      'kmk.kykk',
      'kk..kdt',
      'k...km',
      '....k',
    ],
  ]
  const core = cores[kind - 5]
  const wings = [
    [
      '..k',
      '..kt',
      '..kmt',
      '...khtk',
      '...kttnk',
      '..kttdkk',
      '..kttdbn',
      '..kmtmtm',
      '..kddttm',
      '...ktmdd',
      '..khttnk',
      '..kytnbn',
      '..kyknns',
      '..kakknk',
      '..kk..kt',
      'k..kk',
      '..k',
      '..',
      '..',
      '.',
    ],
    [
      'k.....',
      'ktk...',
      'khtk..',
      'ktttk..',
      'kntmtk.',
      'kdmttmk',
      'kkndttht',
      'kddmtttt',
      'kttnndmd',
      'kdtmdnkn',
      'kttdmnnn',
      'khtknsnk',
      'ktkkngnb',
      'kmk.kk.n',
      'kd...kyk',
      'k....kyk',
      '.....kak',
      '.....kk.',
      '.....k..',
      '..',
    ],
    [
      '.....',
      '....kk',
      '..kkhtk',
      '..kmttnk',
      'khttmttm',
      'kttmnnnd',
      'kmdbsstt',
      'kntmttmd',
      'kkdnttmt',
      'kmnddmdn',
      'knk..kbb',
      'ktk..kkt',
      'kdk..ktk',
      'knk.kttk',
      'kdk.knk.',
      'ktk.ktk.',
      'khk.kgk.',
      'kk..kek.',
      'k...kk..',
      '.....k..',
    ],
    [
      '.kk..',
      'kbbk...',
      'kttmk..',
      'khttmkk',
      'kbbbtnn',
      'kyyktbss',
      'kttknbbk',
      'kmmdthht',
      'kssbtttt',
      'knnndmmm',
      'ktttnndd',
      'kddktnbb',
      'kyyknkbs',
      'kbbknknd',
      'kttknktm',
      'knnknkmm',
      'kyykkktk',
      'kkk..kgk',
      '.....kk.',
      '........',
    ],
    [
      'k.......',
      'ktk.....',
      'kmtk...k',
      'khtmk.kt',
      'kttdtttt',
      'kkddmttt',
      'kmnkkdmm',
      'kttmnbss',
      'kmdmttmd',
      'ktknndtt',
      'kkttdmnd',
      'ktmdnttk',
      'kddnkbnn',
      'ktmkyynk',
      'ktkkmmnk',
      'k..kttkb',
      '...ktkkm',
      '...kykkt',
      '...kk.kd',
      '......kk',
    ],
  ][kind - 5]
  return bilateral(
    core.map((r, i) => wings[i].padStart(8, '.') + r.padStart(9, '.')),
    pal,
  )
}
export function capsule(kind: number) {
  const palette: Swatch = {
    k: [0x100b37, 1],
    n: [0x213566, 2],
    t: [[0xffd636, 0x52eeff, 0xfd4379][kind], 3],
    w: [0xfff8e6, 4],
  }
  const shape = [
    ['.tt', 'tt.', 'tt.', 'tttt', '..tt', '..t.', '.t..'],
    ['..tt', 'tttt', 'twww', 'twww', 'ttww', '.ttw', '..tt'],
    ['.tt.', 'twtt', 'tttt', 'tttt', '.ttt', '..tt', '...t'],
  ][kind]
  return bilateral(
    [
      '.ktttt',
      'kttnnn',
      ...shape.map((r) => 'kt' + r.padStart(4, '.').replaceAll('.', 'n')),
      'kttnnn',
      '.ktttt',
    ],
    palette,
  )
}
export const satellite = bilateral(['k', 'kw', 'kww', 'kss', 'kyyb', 'kbb', 'kgg', 'kk'], {
  k: [0x131644, 1],
  w: [0xffffff, 3],
  y: [0xffcb43, 4],
  s: [0xaabbea, 3],
  b: [0x555fbd, 2],
  g: [0x55ffff, 3],
})

function advancedGuardian(id: number, pal: Swatch): Model {
  // Armour from the outer port wing to the centre line. Each letter is a voxel column.
  const bodies = [
    [
      // Centinela, triple plated orbital gate
      'kk.....kk',
      'khk...ktt',
      'ktk..kthh',
      'ktk.khttt',
      'kthkkkddt',
      'kttttmmknkssss',
      'kthhhttttktthht',
      'kmtmttttmkttndm',
      'kdmmbnbbbnndttt',
      'ksthkkkknknkkky',
      'kyybkywwwyknnyww',
      'knndkaaayykknkay',
      'ktmdkbbbnnkkbbk',
      'knnsktmmtttnnhh',
      'ktttmkkmdmddttt',
      'khtkknkttt',
      'kmkk..kbt',
      'ktk..ktm',
      'kyk..kd',
      'kk...k',
    ],
    [
      // Mantícora, swept claws and stinger
      'k..............',
      'khtk............',
      'ktmkk.........k.',
      'ktdhhk..kt...kt.',
      'kmtthkkktkkkht',
      'kthtttmtmdmtht',
      'kmmdkkdmttttmtt',
      'kttdmtnnnkttmttm',
      'kmnktthnkdmdnkkd',
      'kkddnnnknkkwwky',
      'knttk.kdkgywkkn',
      'ktthn.kmknnkkmt',
      'kttk..knktmthh',
      'ktk...ktynntt',
      'kk...ktk.khm',
      'ky..ktt',
      'kn.kmt',
      'kk.ky',
      'ka',
      'k',
    ],
    [
      // Helios, solar crown
      'y',
      'kyk...kh',
      'ht...kyt',
      'kttk..ytt',
      'kk..ktytknht',
      'kytk.kkthttthtt',
      'kthhttthmddmdmd',
      'kyakttdnndhhy',
      'khhtmkttkyaaw',
      'kyythtdmknkawww',
      'ktmdkkdtkyyww',
      'khhhtmmkndnya',
      'khtkkttnntthy',
      'kayk..kdmttdmm',
      'kk..kmthttht',
      'kytk..ktmth',
      'kttk..kdt',
      'ht....kt',
      'k..ky',
      'y',
    ],
    [
      // Kraken, long separated tentacles
      'kk',
      'ktthtt',
      'kththhtth',
      'kthttttttmm',
      'kttmttmmdmttt',
      'khtmtmkddkssnnd',
      'kttthtydkknknnnm',
      'ktmttkbkwweyyknt',
      'kmmnknkkkyeynktm',
      'kdkkdmnkkkndmtt',
      'ktk.knktbbmtndd',
      'ktk.ktk.kkdnktt',
      'ktk.ktk..ktk.ksn',
      'ktk.kdk..ktk.kdk',
      'khk.kgk..kdk.ktk',
      'kmtk.kk..kgk.kdk',
      'kk...kmk.kk.kmt',
      '...kyk....kgk',
      '...kk....kk',
      '......k',
    ],
    [
      // Omega, double horns and crimson central eye
      'kk.............k',
      'khk...........kt',
      'kthk..k......kth',
      'kmthk.ktk...ktth',
      'kdmtmkthhkkkttmt',
      'khtmtmtttthtttht',
      'kttddtttmdmmdmtm',
      'kmtmnbnnkkytttyt',
      'kmttkttnkgkknnnd',
      'ktttknmkndnkkkke',
      'kndkttkywwekttww',
      'kttkkdmkyynkkkey',
      'kmtkmmtkmndktttd',
      'kdk.kyknbdtthtmm',
      'k...kmnkkdnkyyy',
      'kmtk..ktttmt',
      'kyk..ktktth',
      'kk..ktknmt',
      'kk.ktkdt',
      'k..kkt',
      'kk',
    ],
  ]
  return bilateral(bodies[id], pal)
}

function specialModel(kind: number, p: Swatch) {
  const patterns = [
    'k... kt.. kht. kttk kmth kdkt kyhmd kntwm kdnk kyka kdt kt k',
    'kthht ktttmd ktbssst khnngdd khktgkt ktdngkn kdtssbt kbnknm ktdmdm khttt kmtt kdt kk',
    'k..k kt.ks ktmkk knmtth kbnktnd kktyynn kddwye ktknnn kmkmg k..kg ..kg ..kw ..kk',
    'kt... khtk.. kttmkk ktdtdnt ktkkghhk knnktnkm kdtktgtk kntmnkm ktttdd ktdktk kk.k..',
    'kww kwww knwwn kttmwwnd khtkhwwww ktmkhwwww kmdktnwwn kntnktwwk ktk.dmkk kk..kk',
    'kh khtth khttmt ktttmmn kmdmkkt ktdkwwg kmnknkn kdtndm ktkkmt tk.kk. k.....',
    'k.... kt..k kmtktt ktdmdtn knkwwky kdnmyny khtbkbn kmmkttm kk.dkk ...ka ...ky ...kk',
    'k... ktttk.. khtttthh ktbmtmmnt ktdkssskbn kntdkkkgwk kddknkbbsn ktyyttdktm kmktkkktt ktknkkkt k.kkyky ..kknkn',
    'kk... ktkk.. knmtkk kntdthh ktmkyww kdkknka kkmyty khtdmn ktk.kk k...k',
    'khh ktmth ktmmtt khtdhhtm ktknkbkt kmkwyknk kdkwgkd ktkkkm kt.kk k..k',
    'kh khtm ktmdm ktmkh kdtmt kmmk kt',
    'k....... kt...... khtk.... kmtthktk kkmdhttt kntmkbnn kmdkyew kttknn kk.dm',
    'kk ktth ktmmt ktdhttd ktdnknkd kmkgtkwg kndnknkd kttmttd kddmd ktt kk',
    'kk.. ktkk.. ktmttth ktktmsst ktknykknn knknyewwn ktknbbkd ktktmmmt ktknkbk kk.kgtk ...kkk',
    'kk... ktmk.. ktmtthh kmtbnmt ktnkwwt ktdnknm knhtmdt knmknt ktykk. kttk.. kk....',
    'kk.. khtk.. ktmtk. ktmdknh kdnkhtt kntkwyk kttnnd kkmtt ktkk k',
    'kt khtm kndkw kdtt kk',
    'nkbk kbssbb knbssnbn kbsdbbbmd kbddbbmdd knbbmnndd kdmndndb knddbdd knnnd kkk',
    'kbbb kbssbb knbnnnb knkttttk ktkgywwt ktkndddk knkbkkbn kbbkmnkb kknkttnk ..kkddk ....kk',
    'kt ktth kttmkkk ktmmnnnt kttnktww kntnngky ktmtknnb ktmmndt ktk.kt kt..kk',
  ]
  patterns.push('ktttk kthhht ktbnnmk ktnktth ktktyww ktnktth ktbnnmk kthhht ktttk')
  return bilateral(patterns[kind - K.Kamikaze].split(' '), p)
}
function fortress(i: number, p: Swatch) {
  const forms = [
    'k...k.....k khtkt....kt ktthhk..kty kmtthhkktth kmmtmdnntthh ktmmdnhhhhtt kttmnnntmtmm kthnkknyynknt kttnkywwykkne ktdnnkkyknttt kkktmndnkttyy ktdkkmtkkkknt ktkkktmtykt ktk..kttd kt...ktt kk...kty ....km ....k',
    'k.....kkkk khk..kbtts kthktkttmt kthtttktmtmtk kthkttnmdnstm kbnnkbbssbynkhh kytknnnntktttmt khtmktdknkbyyww kthknnnkknyywyy ktbnnktmdnyyykk kntkmkkkbnbssnb ktmk.ttnkdmtmd ktk..ktrkttt kt..kktknbm k...kkkktm ..kk..ktt ....kk',
    'k.....kk kht.khtth ktmkttmmt kttttmmnhh kkttnkkkktm kmdknktttktt kthtmnykktnmkt kkntmkywwbtknh kttmmkknndkttm kknbsmmtkkknt ktktnnkktykt kt..ktk.kyk k...kht.ktt ...ktk..kk ...kk',
    'k........... ktk........ ktmhkk...k. kmttttkkthk ktttdmnhktt kkntmmhhdktm ktknmtmnndntt kytkkywwnkngh knkykkkddkkmt ktdkndmttnnd kmtkkttkgggk kt...knkkkk k...ktmktt ....kk.km ......kk',
    'kktk....kkk kttnk..ktmt ktbmtkttmmtm khhnmtmtkkkkssm ktmdkssnknmtttt knttkmtbnnddmmn htmnkttkbbyywwk yyyknnkkbkaaayt kbbkmtbnkttmmdn ktmktmtktbbnntm kthbtndnkkkgbbk ktkkntnktntttk ktk.kthttnkkk kk..kmyykmt ....kttkn ....kkkt ....kk',
  ]
  return bilateral(forms[i].replaceAll('r', 'm').split(' '), p)
}
export const cruiser = bilateral(
  [
    'n',
    'nbn',
    'nbbnn',
    'nbnbdbd',
    'nnsbddbbb',
    'nnbbbbgnnbn',
    'nnbdnnbbbbbb',
    'nbdbbnnbknkbnn',
    'nnbnnnbnnbbnbkkn',
    'nnkbdbbngbnbndnnbb',
    'nnbbnbndbnndnbnbdkn',
    'nnnnnnnnnnbbbnnnndn',
    'nkbknbnnnbndnnnbdnn',
    'nnknknknbnbdkbbnb',
    'nnkgnknnnknbnnn',
    'nnknkknbnnnb',
    'nnknknkbn',
    'nkgnkn',
    'nnkk',
  ],
  {
    n: [0x161636, 1],
    b: [0x34375c, 2],
    s: [0x7771af, 3],
    k: [0x080c28, 1],
    g: [0xa4694f, 3],
    d: [0x202447, 2],
  },
)
const bayPaints = [0xff3d35, 0x24e6c1, 0xf19231, 0xc85bff, 0x4ab6ff, 0xff6821, 0xff4186]
const chassis = [
  '',
  'k kw kr kw kpww kcww kpcch knpwndc krwpndd kpwrrpnn krwpkwwrw krrpwkbpnkt kspwkkbggkk kpk..kggk k...kkk',
  'kka kppw kwwpw kkaak..kpww kwwskkwwwpw krrwnknccck kppwnknchhk kwwwnknccck krsbnnkndnk krrrwwwwrww kppskbbkaak kbbwkrwwbsk kggnkngggnk kk..kkkkk',
  'k......k kt....kc krp..kcc kbrknkncc kpnwbndch krppwbndc kbbppsnnd knrppwwww kgnbbbrpw knnbnngg k..krkk .kk..',
  'k.kk kw.kw kr.kw kp.kppw k...kwpkdcc kwk.kwwkchh krpkrpwndcc kwpnbprwwnn knbkggnbbww krwknnbpwpr kbs..krkkk kgg..kggk kk...kk',
  'ky kw kyw kwrw k......kpwh ka....kppwnc krk..kapwndc ktwkyywppwnk knrrrpwwrrpw kkykrrbnkwnw krtk..krkpk ky...kygk k....kak ....kk',
  'k........k krk......kt knp..kk..knw krrkkrpnnkrrr kppnkrppkdcch ktbpwkwrndcch kbbnnpwknbddb knrnkbpnkrwwn kkgnnbpbybpk ktknkrpnbkk k..kggk... ...kkk',
]
const fleetCache = new Map<string, Model>()
export function vessel(level: number, paint: number, craft: number) {
  const key = [level, paint, craft].join('-')
  const existing = fleetCache.get(key)
  if (existing) return existing
  const base = fighter(level, paint)
  if (!craft) {
    fleetCache.set(key, base)
    return base
  }
  const p = { ...base.palette }
  p.r = [paint === 0 ? bayPaints[craft] : paints[paint].main, 4]
  p.t = [shade(p.r[0], 0.59), 3]
  p.g = [bayPaints[craft], 3]
  const half = chassis[craft].split(' ')
  const width = Math.max(...half.map((r) => r.length))
  const count = Math.floor(level / 3)
  for (let i = 0; i < half.length; i++) {
    const plate = i >= half.length - 4 - count && i < half.length - 2 ? 'kr' : '..'
    half[i] = (count ? plate : '') + half[i].padStart(width, '.')
    if (i === half.length - 3 && level >= 8) half[i] = 'kwg' + half[i]
    if (i === half.length - 4 && level >= 11) half[i] = 'kww' + half[i]
  }
  const ship = bilateral(half, p)
  fleetCache.set(key, ship)
  return ship
}
export const pods = [0x4afaff, 0xffac20, 0xd78aff, 0xff5842].map((c) =>
  bilateral(['k', 'kw', 'kcc', 'kbw', 'kcc', 'kbk', 'kk'], {
    k: [0x151436, 1],
    w: [0xfffaff, 3.8],
    b: [0x5452a2, 2.4],
    c: [c, 3],
  }),
)
