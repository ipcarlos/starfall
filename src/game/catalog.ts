export const sectors = [
  { title: 'Aurora', boss: 'Cíclope', color: 0xff5488, hue: 0, hp: 118 },
  { title: 'Glaciar', boss: 'Aguijón', color: 0x43e8ff, hue: -52, hp: 199 },
  { title: 'Esmeralda', boss: 'Medusa', color: 0x52ffc4, hue: -108, hp: 383 },
  { title: 'Caldera', boss: 'Bastión', color: 0xff9238, hue: 77, hp: 515 },
  { title: 'Eclipse', boss: 'Némesis', color: 0xd781ff, hue: 29, hp: 706 },
  { title: 'Neón', boss: 'Centinela', color: 0x3cdeff, hue: -18, hp: 838 },
  { title: 'Tempestad', boss: 'Mantícora', color: 0xc883ff, hue: 46, hp: 997 },
  { title: 'Corona', boss: 'Helios', color: 0xffc73f, hue: 13, hp: 1387 },
  { title: 'Abismo', boss: 'Kraken', color: 0x62ffa8, hue: 168, hp: 1628 },
  { title: 'Forja', boss: 'Vulcano', color: 0xff7846, hue: 0, hp: 2217 },
  { title: 'Bóveda', boss: 'Argos', color: 0xffcf48, hue: 0, hp: 2558 },
  { title: 'Quásar', boss: 'Marea', color: 0x58abff, hue: 106, hp: 2945 },
  { title: 'Umbral', boss: 'Espectro', color: 0xba68ff, hue: 23, hp: 3410 },
  { title: 'Baluarte', boss: 'Atlas', color: 0x46ffcd, hue: -10, hp: 3891 },
  { title: 'Singularidad', boss: 'Omega', color: 0xff4b72, hue: -22, hp: 4883 },
]
export const weapons = [
  {
    name: 'Pulso',
    desc: 'Dos cañones de fuego rápido. Concentra el daño en un objetivo.',
    color: 0x46edff,
    icon: 'pulse',
  },
  {
    name: 'Abanico',
    desc: 'Una ráfaga de proyectiles en arco para barrer la formación.',
    color: 0xffbd3b,
    icon: 'fan',
  },
  {
    name: 'Plasma',
    desc: 'Orbes de alta energía que atraviesan varias filas de enemigos.',
    color: 0xe08aff,
    icon: 'orb',
  },
]
export const modules = [
  { name: 'Satélites', desc: 'Dos drones a tus lados disparan contigo.', icon: 'drone' },
  { name: 'Misiles', desc: 'Lanza un par de misiles guiados cada dos segundos.', icon: 'missile' },
  { name: 'Blindaje', desc: 'Gana dos vidas extra y un escudo al empezar cada oleada.', icon: 'shield' },
  { name: 'Reactor', desc: 'Aumenta la cadencia de tus tres armas un 30 %.', icon: 'bolt' },
  {
    name: 'Magnetismo',
    desc: 'Atrae todas las cápsulas y duplica la carga de la nova.',
    icon: 'magnet',
  },
  { name: 'Sobrecarga', desc: 'Tu nova hace el doble de daño y activa el turbo.', icon: 'nova' },
  { name: 'Retaguardia', desc: 'Un cañón trasero cubre la zona que dejas atrás.', icon: 'pulse' },
  { name: 'Nanobots', desc: 'Repara una vida por cada 45 bajas en el sector.', icon: 'heart' },
  { name: 'Estasis', desc: 'Ralentiza un 20 % las balas enemigas.', icon: 'orb' },
  { name: 'Amplificador', desc: 'Tus tres armas principales hacen un 25 % más de daño.', icon: 'fan' },
  { name: 'Absorción', desc: 'Cada impacto que recibes carga un 40 % de la nova.', icon: 'nova' },

  {
    name: 'Bobina Tesla',
    desc: 'Encadena un rayo a un enemigo cercano. Con Pulso salta hasta cuatro veces.',
    icon: 'bolt',
  },
  {
    name: 'Agujero negro',
    desc: 'Abre pozos de gravedad que devoran enemigos. Plasma los crea al impactar.',
    icon: 'orb',
  },
  { name: 'Napalm', desc: 'Tus impactos dejan zonas de fuego que siguen quemando.', icon: 'nova' },
  { name: 'Rebote', desc: 'Las balas de tu nave rebotan una vez al tocar un borde.', icon: 'fan' },
  {
    name: 'Deflector',
    desc: 'Devuelve un proyectil por segundo. La nova refleja ráfagas enteras.',
    icon: 'shield',
  },
  { name: 'Asimilación', desc: 'Cada 32 bajas recuperas una vida.', icon: 'heart' },
  {
    name: 'Minas orbitales',
    desc: 'Deja cargas explosivas tras la nave mientras te mueves.',
    icon: 'orb',
  },
  {
    name: 'Nave fantasma',
    desc: 'Un doble sigue tu estela y replica tu arma al 45 % de daño.',
    icon: 'hangar',
  },
  {
    name: 'Distorsión temporal',
    desc: 'Con dos vidas o menos, enemigos y proyectiles se mueven a mitad de velocidad.',
    icon: 'orb',
  },
  {
    name: 'Lluvia de meteoritos',
    desc: 'Cada seis segundos caen tres meteoritos sobre la flota.',
    icon: 'nova',
  },
  {
    name: 'Perforación',
    desc: 'Pulso y Abanico atraviesan un objetivo. Plasma inflige un 35 % más de daño.',
    icon: 'pulse',
  },
  {
    name: 'Punto débil',
    desc: 'Uno de cada cinco disparos principales inflige el triple de daño.',
    icon: 'bolt',
  },
  { name: 'Condensador', desc: 'Genera un 4 % de carga de nova por segundo.', icon: 'nova' },
  {
    name: 'Casco de titanio',
    desc: 'Aumenta tu capacidad en dos vidas y restáuralas al instalarlo.',
    icon: 'heart',
  },
  { name: 'Alerones', desc: 'Aumenta la velocidad de vuelo y de respuesta un 20 %.', icon: 'hangar' },
  { name: 'Reciclaje', desc: 'Cada baja deja un crédito adicional.', icon: 'magnet' },
  { name: 'Barrera', desc: 'Regenera el escudo después de 14 segundos sin protección.', icon: 'shield' },
  {
    name: 'Cazador de élites',
    desc: 'Inflige un 50 % más de daño a élites y un 20 % más a jefes.',
    icon: 'missile',
  },
  {
    name: 'Anillo de iones',
    desc: 'Dos orbes rodean la nave y dañan a todo lo que tocan.',
    icon: 'orb',
  },
]
export const rarity = ['Común', 'Rara', 'Épica', 'Legendaria']
export const tiers = [
  1, 1, 1, 1, 1, 2, 0, 1, 2, 1, 0, 2, 3, 2, 0, 2, 2, 1, 3, 3, 3, 2, 1, 0, 0, 0, 0, 1, 2, 2,
]
export const accents = ['#c5d3ff', '#4beaff', '#dd8fff', '#ffd14f']
export const prices = [400, 540, 705, 880]
export const ships = [
  { name: 'Nova', trait: 'Equilibrada. Empieza con la nova al 25 %.', goal: 'Disponible de inicio.' },
  {
    name: 'Valkyria',
    trait: 'Vuela un 30 % más rápido y esquiva con una silueta más estrecha.',
    goal: 'Supera un sector.',
  },
  {
    name: 'Titán',
    trait: 'Dos vidas extra y un 20 % más de daño. Vuela un 12 % más despacio.',
    goal: 'Consigue 500 bajas en una partida.',
  },
  {
    name: 'Spectre',
    trait: 'Se camufla durante dos segundos cada nueve. Atraviesa el fuego enemigo.',
    goal: 'Derrota a ocho élites en una partida.',
  },
  {
    name: 'Hydra',
    trait: 'Dispara dos proyectiles adicionales en diagonal con cada ráfaga.',
    goal: 'Supera cuatro sectores en una partida.',
  },
  {
    name: 'Fénix',
    trait: 'Deja fuego a su paso y resucita una vez por sector con tres vidas.',
    goal: 'Derrota a Omega.',
  },
  {
    name: 'Nox',
    trait: 'La nave del cazador. Misiles dobles y camuflaje tras lanzar la nova.',
    goal: 'Destruye al cazarrecompensas en su tercer duelo.',
  },
]
export const fusions = [
  { name: 'Tormenta eléctrica', rule: 'Bobina Tesla + Pulso', icon: 'bolt', ids: [11], weapon: 0 },
  { name: 'Cañón de singularidad', rule: 'Agujero negro + Plasma', icon: 'orb', ids: [12], weapon: 2 },
  { name: 'Escuadrón de drones', rule: 'Satélites + Misiles', icon: 'drone', ids: [0, 1], weapon: -1 },
  { name: 'Supernova reflectante', rule: 'Deflector + Nova', icon: 'shield', ids: [15], weapon: -1 },
]
export const K = {
  Kamikaze: 20,
  Guard: 21,
  Sniper: 22,
  Split: 23,
  Medic: 24,
  Ghost: 25,
  Layer: 26,
  Mother: 27,
  Thief: 28,
  Worm: 29,
  Segment: 30,
  Scythe: 31,
  Orb: 32,
  Tank: 33,
  Twin: 34,
  Tracker: 35,
  Child: 36,
  Rock: 37,
  Turret: 38,
  Hunter: 39,
  Core: 40,
} as const
export const isBoss = (kind: number) => kind >= 5 && kind < 20
export const specialists = [
  K.Kamikaze,
  K.Guard,
  K.Sniper,
  K.Split,
  K.Medic,
  K.Ghost,
  K.Layer,
  K.Mother,
  K.Thief,
  K.Worm,
  K.Scythe,
  K.Orb,
  K.Tank,
  K.Twin,
  K.Tracker,
]
export const bestiary = [
  ['Kamikaze', 'Se lanza hacia ti y detona.'],
  ['Guardián', 'Protege a sus vecinos con una cúpula azul.'],
  ['Francotirador', 'Fija una línea roja antes del disparo.'],
  ['Divisor', 'Al romperse libera cuatro crías.'],
  ['Médico', 'Repara aliados con su rayo verde.'],
  ['Fantasma', 'Desaparece durante breves intervalos.'],
  ['Minador', 'Deja minas al bajar.'],
  ['Nodriza', 'Fabrica nuevas naves.'],
  ['Ladrón', 'Roba una cápsula. Destrúyelo para recuperarla.'],
  ['Gusano', 'Sus segmentos se destruyen por separado.'],
  ['Guadaña', 'Hace un barrido lateral en arco.'],
  ['Púlsar', 'Lanza un anillo de balas.'],
  ['Acorazado', 'Resiste más y dispara de frente.'],
  ['Gemelo', 'Dispara por dos cañones.'],
  ['Rastreador', 'Persigue tu posición mientras avanza.'],
]
export const hazards = [
  'Asteroides',
  'Tormenta eléctrica',
  'Trinchera',
  'Pozo de gravedad',
  'Nave capital',
  'Lluvia de meteoritos',
]
const colors = [0x58fbea, 0xff658c, 0xfeaf3c, 0xb580ff, 0x71bcff]
const extra = [
  0xff5634, 0x6ab7ff, 0xff373f, 0xe698ff, 0x4effad, 0x969fff, 0xf79152, 0xc376fa, 0xec6fab, 0x87f339,
  0x64ca54, 0x3feae0, 0xff8aed, 0xbee0ff, 0xffb338, 0xea4554, 0xffa4de, 0x97777f, 0xff9340, 0xdf7cff,
  0x45f0fd,
]
export const foeColor = (kind: number) =>
  kind < 5 ? colors[kind] : isBoss(kind) ? sectors[kind - 5].color : extra[kind - 20]
