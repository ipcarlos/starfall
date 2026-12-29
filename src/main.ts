import './style.css'
import './v3.css'
import './home.css'
import './flight.css'
import { dayKey, LIMIT, Recorder, pilots, readTrace, traceAt, type Trace } from './game/flight.ts'
import { Flyby } from './orbit/dawn.ts'
import { nav } from './orbit/nav.ts'
import { briefing, guide, mapView, storeView, fleetList, loadoutInfo, mixer } from './panels.ts'
import { ships, hazards, K } from './game/catalog.ts'
import { Campaign, WAVES, bounds, clamp, fmt, sectors, weapons } from './game/campaign.ts'
import { Scene } from './game/scene.ts'
import { paints } from './game/models.ts'
import { GameAudio } from './game/audio.ts'
import { icon } from './icons.ts'

const el = (id: string) => document.getElementById(id)!
const click = (id: string, fn: () => void) => {
  el(id).onclick = fn
}
const paintText = (id: string, s: string) => {
  const a = el(id)
  if (a.textContent !== s) a.textContent = s
}
const listen = (event: string, f: () => void) => window.addEventListener(event, f)
const flight = el('flight') as HTMLCanvasElement
const overlay = el('overlay'),
  dialog = el('dialog'),
  screen = document.body
let game = new Campaign()
const audio = new GameAudio()
game.cue = audio.play
const save = (key: string, value: number) => {
  try {
    localStorage.setItem('starfall.' + key, String(value))
  } catch {}
}
const load = (key: string, max = 1e9) => {
  try {
    const n = Number(localStorage.getItem('starfall.' + key))
    if (Number.isInteger(n) && n >= 0 && n <= max) return n
  } catch {}
  return 0
}
const savedRun = () => {
  try {
    return Campaign.restore(localStorage.getItem('starfall.run') ?? '')
  } catch {
    return null
  }
}
let saved = savedRun(),
  lastSave = 0,
  unlocked = load('fleet', 127) | 1,
  cleared = load('cleared', 32767),
  craft = load('craft', 6),
  inspected = craft
let paintAtStart = load('hull', 2),
  saveOK = true
if (!(unlocked & (1 << craft))) craft = 0
function persist() {
  if (view !== 'game' || game.daily) return
  syncBest()
  lastSave = game.elapsed
  if (game.unlocked !== unlocked) {
    unlocked |= game.unlocked
    save('fleet', unlocked)
  }
  if (!game.round && ['clear', 'upgrade', 'won'].includes(game.phase)) {
    cleared |= 1 << game.sector
    save('cleared', cleared)
  }
  try {
    localStorage.setItem('starfall.run', game.serialize())
    save('hull', paintAtStart)
    saveOK = true
  } catch {
    saveOK = false
  }
}
function menuState() {
  saved = savedRun()
  el('play').innerHTML = nav('play') + (saved ? 'Continuar' : 'Jugar') + nav('arrow')
  el('chapter').innerHTML = nav('map') + (saved ? 'Nueva partida' : 'Sectores')
  if (saved)
    el('play').title = saved.round
      ? 'Hiperespacio · ' + saved.round
      : 'Sector ' + fmt(saved.sector + 1) + ' · ' + sectors[saved.sector].title
  else el('play').removeAttribute('title')
}
let scene: Scene
let record = load('best'),
  paint = load('paint', 2),
  weapon = load('weapon', 2),
  preview = 0
inspected = craft
let view = 'menu',
  modal = '',
  isRunning = false,
  frame = 0,
  last = 0,
  carry = 0
let fpsClock = 0,
  frames = 0
let pointer: number | null = null,
  pointerY: number | null = null,
  finger: number | null = null
let hudMemo = '',
  lastLives = '',
  lastBanner = '',
  activeWeapon = -1
let trace: Trace | null = null,
  recorder = new Recorder()
let showEcho = !load('hideEcho', 1)
const echo = { x: 0, y: 0, score: 0 }
const held = new Set<string>()
const menuIds = ['play', 'daily', 'chapter', 'hangar', 'help']
const keys = ['KeyA', 'KeyD', 'KeyS', 'KeyW', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']
const fpsStep = 1 / 120
const novaSide = el('nova').parentElement!
const swatch = (i: number) => '#' + weapons[i].color.toString(16).padStart(6, '0')
audio.enabled = !load('muted', 1)
try {
  if (localStorage.getItem('starfall.music') !== null) audio.musicVolume = load('music', 100) / 100
  if (localStorage.getItem('starfall.effects') !== null) audio.fxVolume = load('effects', 100) / 100
} catch {}
menuState()
document
  .querySelectorAll<HTMLElement>('[data-icon]')
  .forEach((i) => (i.innerHTML = icon(i.dataset.icon!)))
el('record').textContent = fmt(record, 6)
document.querySelectorAll<HTMLElement>('[data-nav]').forEach((i) => (i.innerHTML = nav(i.dataset.nav!)))
for (const [id, pic] of [
  ['hangar', 'hangar'],
  ['help', 'pad'],
  ['mix', 'mix'],
  ['best', 'trophy'],
  ['pause', 'pause'],
]) {
  const i = el(id).querySelector('i')
  if (i) i.innerHTML = nav(pic)
}
const orbitView = new Flyby(el('flyby') as HTMLCanvasElement)
let watching = false
function cinema() {
  if (view !== 'menu') return
  watching = !watching
  screen.classList.toggle('watching', watching)
  el('cinema').innerHTML =
    nav(watching ? 'close' : 'camera') +
    '<span>' +
    (watching ? 'Volver al menú' : 'Vista de vuelo') +
    '</span><kbd>C</kbd>'
  el('cinema').setAttribute('aria-label', watching ? 'Volver al menú' : 'Vista de vuelo')
  el('cinema').title = watching ? 'Volver al menú (C)' : 'Vista de vuelo (C)'
  el('view-hint').textContent = matchMedia('(pointer:coarse)').matches
    ? 'Toca para hacer un tonel'
    : 'Tonel e impulso · Espacio'
  el('view-hint').hidden = !watching
  if (!watching) el('cinema').blur()
  orbitView.focus(watching)
}
click('cinema', cinema)
el('flyby').onpointerdown = () => {
  if (watching) {
    orbitView.accelerate()
    audio.unlock()
    audio.play('warp')
  }
}
orbitView.start(paint)
for (let i = 0; i < 42; i++) {
  const star = document.createElement('i')
  if (i % 5 === 0) star.className = 'big'
  star.style.cssText =
    'left:' +
    ((i * 71.37 + 3) % 91) +
    '%;top:' +
    ((i * 31.23 + 7) % 76) +
    '%;color:' +
    ['#fff2c2', '#80e4ff', '#e1b5ff'][i % 3] +
    ';animation-delay:-' +
    i * 0.33 +
    's'
  el('stars').append(star)
}
function updateOption(id: string, label: string, image: string, hotkey: string) {
  const button = el(id)
  button.innerHTML = nav(image)
  button.setAttribute('aria-label', label)
  button.title = label + ' (' + hotkey + ')'
}
function soundState() {
  updateOption(
    'sound',
    audio.enabled ? 'Silenciar' : 'Activar sonido',
    audio.enabled ? 'sound' : 'muted',
    'M',
  )
  el('sound').setAttribute('aria-pressed', String(audio.enabled))
}
soundState()
function soundToggle() {
  audio.enabled = !audio.enabled
  save('muted', +!audio.enabled)
  audio.unlock()
  audio.mix()
  audio.play('tick')
  soundState()
}
const fullState = () =>
  updateOption(
    'full',
    document.fullscreenElement ? 'Salir de pantalla completa' : 'Pantalla completa',
    document.fullscreenElement ? 'contract' : 'expand',
    'F',
  )
async function full() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
  } catch {
    fullState()
  }
}
document.addEventListener('fullscreenchange', fullState)
if (!document.fullscreenEnabled) el('full').hidden = true
click('sound', soundToggle)
click('full', full)
click('play', continueRun)
click('daily', dailyPanel)
click('dash', () => jump())
click('chapter', chapters)
click('mix', () => mixPanel(false))
click('hangar', hangar)
click('help', manual)
click('pause', pause)
click('nova', () => {
  if (!modal) game.nova()
})
const arm = (i: number, detail = false) =>
  '<button class="option" style="--tint:' +
  swatch(i) +
  '" data-weapon="' +
  i +
  '" title="' +
  weapons[i].name +
  ' (' +
  (i + 1) +
  ')" aria-label="' +
  weapons[i].name +
  '">' +
  icon(weapons[i].icon) +
  (detail ? weapons[i].name : '<kbd>' + (i + 1) + '</kbd>') +
  '</button>'
el('arsenal').innerHTML = weapons.map((_, i) => arm(i)).join('')
const armButtons = Array.from(el('arsenal').children)
armButtons.forEach((b, i) =>
  b.addEventListener('click', () => {
    if (!modal) game.select(i)
  }),
)
function assets() {
  if (!scene) scene = new Scene(flight)
  scene.paint = view === 'game' ? paintAtStart : paint
  game.portrait = innerWidth / innerHeight < 1.1
  if (scene.width !== innerWidth || scene.height !== innerHeight) resize()
}
function resize() {
  if (!scene || view === 'panel' || view === 'menu') return
  game.portrait = innerWidth / innerHeight < 1.1
  scene.resize()
  if (view === 'game' && modal && modal !== 'upgrade') scene.render(game)
}
listen('resize', resize)
listen('orientationchange', resize)
function resetInput() {
  pointer = pointerY = finger = null
  held.clear()
}
function page(next: string) {
  view = next
  screen.dataset.view = next
  if (next === 'menu') {
    if (scene && scene.width) {
      scene.p.resize(1, 1, 1)
      scene.width = 0
    }
    orbitView.start(paint)
  } else orbitView.stop()
  resetInput()
  audio.playing = view === 'game'
  audio.mix()
}
function syncBest() {
  if (!game.daily && game.score > record) {
    record = game.score
    save('best', record)
    el('record').textContent = fmt(record, 6)
  }
}
function stopFrame() {
  cancelAnimationFrame(frame)
  frame = last = carry = frames = fpsClock = 0
}
function animate() {
  stopFrame()
  frame = requestAnimationFrame(loop)
}
function dismiss() {
  screen.classList.remove('evolving')
  modal = ''
  overlay.hidden = true
  dialog.replaceChildren()
  el('controls').inert = false
  el('hud').inert = false
  audio.paused = false
  audio.mix()
  resetInput()
}
function menu() {
  persist()
  isRunning = false
  stopFrame()
  dismiss()
  page('menu')
  menuState()
}
function continueRun() {
  if (!saved) {
    launch(false)
    return
  }
  game = saved
  paintAtStart = load('hull', 2)
  game.unlocked |= unlocked
  game.cue = audio.play
  enter()
}
function enter() {
  dismiss()
  audio.select(game.sector, game.wave === WAVES, game.round, game.daily, game.daily && !game.elapsed)
  page('game')
  assets()
  scene.echo = null
  hudMemo = lastLives = lastBanner = ''
  activeWeapon = -1
  isRunning = true
  refresh()
  persist()
  if (game.phase === 'upgrade' || game.phase === 'won' || game.phase === 'lost') {
    finish()
    return
  }
  animate()
}
function launch(retry: boolean, from = 0) {
  if (view === 'game') syncBest()
  if (retry) game.retry()
  else {
    game = new Campaign()
    game.unlocked = unlocked
    game.cue = audio.play
    paintAtStart = paint
    game.start(weapon, from, craft, Math.floor(Math.random() * 4294967296))
  }
  enter()
}
function getTrace(day: number) {
  try {
    return readTrace(day, localStorage.getItem('starfall.daily'))
  } catch {
    return null
  }
}
function dailyPanel() {
  const day = dayKey()
  trace = getTrace(day)
  page('panel')
  open('daily', briefing(day, trace, showEcho), menu)
  click('sortie', () => startDaily(day))
  if (trace)
    click('echo', () => {
      showEcho = !showEcho
      save('hideEcho', +!showEcho)
      el('echo').setAttribute('aria-pressed', String(showEcho))
      el('echo').querySelector('b')!.textContent = showEcho ? 'Estela sí' : 'Estela no'
    })
}
function startDaily(day: number) {
  recorder = new Recorder()
  trace = getTrace(day)
  game = new Campaign()
  game.cue = audio.play
  game.startDaily(day)
  paintAtStart = paint
  enter()
}
function dailyEnd() {
  const day = game.runSeed,
    win = game.phase === 'won',
    f = game.flight
  const best = getTrace(day)
  const personal = !best || game.score > best.score || (game.score === best.score && win && !best.win)
  let stored = true
  if (personal) {
    trace = { day, score: game.score, win, time: f.finishTime || game.elapsed, frames: recorder.frames }
    try {
      localStorage.setItem('starfall.daily', JSON.stringify(trace))
    } catch {
      stored = false
    }
  }
  const elapsed = (f.finishTime || game.elapsed).toFixed(1).replace('.', ',')
  open(
    'daily-end',
    `<div class="eyebrow">Reto diario · ${sectors[game.sector].title}</div>
    <h2 id="modal-title">${win ? '¡Misión cumplida!' : f.timedOut ? '¡Tiempo agotado!' : 'Nave destruida'}</h2>
    <div class="summary"><span>Puntos<b>${fmt(game.score, 6)}</b></span><span>Tiempo<b>${elapsed} s</b></span><span>Récord<b>${fmt(Math.max(game.score, best?.score ?? 0), 6)}</b></span></div>
    <div class="mission">${f.captured} balas capturadas · Racha de ${f.peakChain}${f.distress === 'rescued' ? ' · Rescate de ' + pilots[f.pilot].name : ''}</div>
    <p>${win ? 'Bonificación por tiempo · +' + f.timeBonus + ' puntos. ' : f.timedOut ? 'Destruye los núcleos del jefe para acelerar el combate. ' : 'Atraviesa los disparos con Salto para devolverlos. '}
    ${!stored ? 'El navegador no ha podido guardar tu ruta.' : personal ? '¡Nueva mejor ruta del día!' : 'Te faltan ' + ((best?.score ?? 0) - game.score + 1) + ' puntos para batir tu récord.'}</p>` +
      stack([
        ['repeat', 'Repetir reto'],
        ['brief', 'Ver misión'],
        ['home', 'Menú principal'],
      ]),
  )
  click('repeat', () => startDaily(day))
  click('brief', dailyPanel)
  click('home', menu)
}
function chapters() {
  page('panel')
  open('map', mapView(cleared, !!saved), menu, true)
  dialog
    .querySelectorAll<HTMLButtonElement>('[data-from]')
    .forEach((button) => (button.onclick = () => launch(false, Number(button.dataset.from))))
}
function mixPanel(inGame: boolean) {
  if (!inGame) page('panel')
  const done = () => {
    if (inGame) {
      dismiss()
      pause()
    } else menu()
  }
  open('mixer', mixer(audio.musicVolume, audio.fxVolume), done)
  audio.paused = false
  audio.playing = true
  audio.mix()
  const toggleMix = () => {
    el('mix-toggle').textContent = audio.enabled ? 'Silenciar' : 'Activar sonido'
  }
  toggleMix()
  click('mix-toggle', () => {
    soundToggle()
    toggleMix()
  })
  dialog.querySelectorAll<HTMLInputElement>('input').forEach(
    (input, i) =>
      (input.oninput = () => {
        const v = input.valueAsNumber
        if (i === 0) audio.musicVolume = v / 100
        else audio.fxVolume = v / 100
        save(i ? 'effects' : 'music', v)
        input.previousElementSibling!.textContent = v + ' %'
        audio.mix()
        if (i) audio.play('ui')
      }),
  )
  click('mix-done', done)
}
function open(name: string, html: string, close?: () => void, wide = false) {
  stopFrame()
  modal = name
  dialog.dataset.panel = name
  audio.paused = true
  audio.mix()
  resetInput()
  dialog.classList.toggle('wide', wide)
  dialog.innerHTML =
    (close
      ? '<button class="tool close" aria-label="Cerrar" id="close">' + icon('close') + '</button>'
      : '') + html
  overlay.hidden = false
  overlay.scrollTop = 0
  el('controls').inert = true
  el('hud').inert = true
  if (close) click('close', close)
  dialog.focus({ preventScroll: true })
}
dialog.tabIndex = -1
const stack = (items: string[][]) =>
  '<div class="stack">' +
  items
    .map(
      ([id, text], i) =>
        '<button class="button ' + (i === 0 ? 'gold' : '') + '" id="' + id + '">' + text + '</button>',
    )
    .join('') +
  '</div>'
function pause() {
  if (!isRunning || modal || view !== 'game') return
  persist()
  open(
    'pause',
    '<div class="eyebrow">Sector ' +
      fmt(game.sector + 1) +
      ' · ' +
      sectors[game.sector].title +
      '</div><h2 id="modal-title">En pausa</h2>' +
      '<p>Vuela con WASD o flechas. Salta con Mayús o X para devolver balas. Armas con 1, 2 y 3. Nova con Espacio.</p>' +
      `<div class="mission">${game.daily ? 'Reto diario · ' + Math.ceil(LIMIT - game.elapsed) + ' s' : game.paid ? 'Contrato cumplido · +180 créditos' : game.contractTask + ' · ' + game.contractLabel}</div>` +
      (game.fusionNames.length
        ? '<div class="active-combos">' + game.fusionNames.join(' · ') + '</div>'
        : '') +
      loadoutInfo(game) +
      '<span class="save-state">' +
      (game.daily
        ? 'Tu campaña se guarda por separado'
        : saveOK
          ? 'Partida guardada en este navegador'
          : 'El navegador no permite guardar la partida') +
      '</span>' +
      stack([
        ['resume', 'Continuar'],
        ['guide-pause', 'Guía de vuelo'],
        ['mix-pause', 'Sonido'],
        ['restart', game.daily ? 'Reiniciar reto' : 'Reiniciar partida'],
        ['home', 'Menú principal'],
      ]),
    resume,
  )
  click('resume', resume)
  click('guide-pause', () => fieldGuide(0, true))
  click('mix-pause', () => mixPanel(true))
  click('restart', () => (game.daily ? startDaily(game.runSeed) : launch(false, game.startSector)))
  click('home', menu)
}
function resume() {
  if (modal !== 'pause' || document.hidden) return
  dismiss()
  animate()
}
function fieldGuide(tab: number, inGame: boolean) {
  const close = () => {
    if (inGame) {
      dismiss()
      pause()
    } else manual()
  }
  open('guide', guide(tab, inGame ? game : undefined), close, true)
  dialog
    .querySelectorAll<HTMLButtonElement>('[data-tab]')
    .forEach((b, i) => (b.onclick = () => fieldGuide(i, inGame)))
}
function manual() {
  page('panel')
  const rows = [
    [
      'hangar',
      'Pilota la nave',
      'Muévete en todas direcciones con WASD, las flechas o el ratón. En móvil, arrastra el dedo. El disparo es automático. Pasar rozando una bala recarga un 3 % de nova.',
    ],
    [
      'skip',
      'Salto de fase',
      'Usa Mayús, X, clic derecho o Salto mientras te mueves. Atraviesa disparos para capturarlos y devolverlos. Se recarga en cuatro segundos.',
    ],
    [
      'shield',
      'Rescata a tu escolta',
      'Vuela hasta la señal SOS verde antes de que desaparezca. Iris acelera el salto, Axel dispara misiles y Mika te repara. Te acompañan hasta vencer al jefe.',
    ],
    [
      'pulse',
      'Cambia de arma',
      'Pulsa 1, 2 o 3 o toca un arma. Recoge cápsulas para ganar turbo, escudo o vida.',
    ],
    [
      'nova',
      'Desata la nova',
      'Llena la barra con impactos y bajas. Pulsa Espacio o toca Nova para dañar a la flota y borrar sus disparos.',
    ],
    [
      'skull',
      'Derrota a los jefes',
      'Sobrevive a tres oleadas seguidas y derrota al jefe de cada sector. Hay quince sectores y un modo infinito. Esc o P para pausar.',
    ],
  ]
  open(
    'help',
    '<h2 id="modal-title">Cómo jugar</h2><div class="manual">' +
      rows
        .map(
          ([pic, title, text]) =>
            '<div>' + icon(pic) + '<span class="hint"><b>' + title + '</b>' + text + '</span></div>',
        )
        .join('') +
      '</div>' +
      stack([
        ['ready', saved ? 'Continuar' : 'Jugar'],
        ['guide', 'Guía de vuelo'],
      ]),
    menu,
  )
  click('guide', () => fieldGuide(0, false))
  click('ready', continueRun)
}
function hangar() {
  page('hangar')
  assets()
  preview = 0
  open(
    'hangar',
    '<h2 id="modal-title">Hangar</h2><div class="hangar-layout"><div><div id="bay"></div>' +
      '<div id="evolution"><button id="prev" class="tool" aria-label="Evolución anterior">' +
      icon('left') +
      '</button><b id="model"></b><button id="next" class="tool" aria-label="Siguiente evolución">' +
      icon('left') +
      '</button></div>' +
      '<div id="paint" aria-label="Pintura de la nave">' +
      paints
        .map(
          (p, i) =>
            '<button data-paint="' +
            i +
            '" title="' +
            p.name +
            '" aria-label="Pintura ' +
            p.name +
            '" style="--c:#' +
            p.main.toString(16).padStart(6, '0') +
            '"></button>',
        )
        .join('') +
      '</div>' +
      '<div id="vessel-name" class="legend"></div><p id="ability"></p></div><div class="hangar-options">' +
      '<div class="legend">Flota</div>' +
      fleetList(unlocked) +
      '<p id="goal"></p>' +
      '<div class="legend">Arma inicial</div><div id="loadout">' +
      weapons.map((_, i) => arm(i, true)).join('') +
      '</div>' +
      '<p id="description"></p></div></div>' +
      stack([['equip', 'Guardar y volver']]),
    menu,
    true,
  )
  const update = () => {
    const active = !!(unlocked & (1 << inspected))
    el('model').textContent = 'Evolución ' + (preview + 1)
    el('vessel-name').textContent = ships[inspected].name
    el('ability').textContent = ships[inspected].trait
    el('goal').textContent = active ? 'Nave disponible' : ships[inspected].goal
    dialog
      .querySelectorAll('button[data-craft]')
      .forEach((b, i) => b.setAttribute('aria-pressed', String(inspected === i)))
    el('equip').textContent = active ? 'Equipar y volver' : 'Volver'
    el('description').textContent = weapons[weapon].desc
    el('paint')
      .querySelectorAll('button')
      .forEach((b, i) => b.setAttribute('aria-pressed', String(paint === i)))
    el('loadout')
      .querySelectorAll('button')
      .forEach((b, i) => b.setAttribute('aria-pressed', String(weapon === i)))
  }
  click('prev', () => {
    preview = (preview + sectors.length - 1) % sectors.length
    update()
  })
  click('next', () => {
    preview = (preview + 1) % sectors.length
    update()
  })
  el('paint')
    .querySelectorAll('button')
    .forEach(
      (b, i) =>
        (b.onclick = () => {
          paint = i
          save('paint', paint)
          update()
        }),
    )
  el('loadout')
    .querySelectorAll('button')
    .forEach(
      (b, i) =>
        (b.onclick = () => {
          weapon = i
          save('weapon', weapon)
          audio.play('change', i)
          update()
        }),
    )
  dialog.querySelectorAll<HTMLButtonElement>('button[data-craft]').forEach(
    (b, i) =>
      (b.onclick = () => {
        inspected = i
        update()
      }),
  )
  click('equip', () => {
    if (unlocked & (1 << inspected)) {
      craft = inspected
      save('craft', craft)
    }
    menu()
  })
  update()
  animate()
}
function showStore() {
  open('upgrade', storeView(game), undefined, true)
  screen.classList.add('evolving')
  scene.p.begin()
  scene.p.end()
  animate()
  el('choices')
    .querySelectorAll('button')
    .forEach(
      (b, i) =>
        (b.onclick = () => {
          game.choose(i)
          enter()
        }),
    )
  for (const action of ['repair', 'reroll', 'extra'] as const) {
    if (el(action))
      click(action, () => {
        if (game.buy(action)) {
          persist()
          showStore()
        }
      })
  }
}
function finish() {
  isRunning = false
  if (game.daily) {
    dailyEnd()
    return
  }
  persist()
  if (game.phase === 'upgrade') {
    showStore()
    return
  }
  const won = game.phase === 'won'
  open(
    'end',
    (won ? '<div class="prize">' + icon('trophy') + '</div>' : '') +
      '<div class="eyebrow">' +
      (won
        ? 'Campaña completada'
        : game.round
          ? 'Hiperespacio · ' + game.round
          : 'Sector ' + fmt(game.sector + 1) + ' · ' + sectors[game.sector].title) +
      '</div>' +
      '<h2 id="modal-title">' +
      (won ? '¡Victoria!' : 'Nave destruida') +
      '</h2>' +
      '<div class="summary"><span>Puntos<b>' +
      fmt(game.score, 6) +
      '</b></span><span>Bajas<b>' +
      game.kills +
      '</b></span><span>Récord<b>' +
      fmt(record, 6) +
      '</b></span></div>' +
      (!won
        ? '<p>Reintenta el sector con las mejoras y los puntos que tenías al entrar.</p>'
        : '<p>Has derrotado a Omega. Entra en el hiperespacio con tus mejoras y pelea contra varios jefes hasta que caigas.</p>') +
      stack([
        ...(won ? [['hyper', 'Hiperespacio']] : []),
        [won ? 'again' : 'retry', won ? 'Nueva partida' : 'Reintentar sector'],
        ['home', 'Menú principal'],
      ]),
  )
  if (won)
    click('hyper', () => {
      game.hyperspace()
      enter()
    })
  click(won ? 'again' : 'retry', () => launch(!won))
  click('home', menu)
}

const coarse = matchMedia('(pointer:coarse)')
function flightHud(g: Campaign) {
  const f = g.flight,
    p = pilots[f.pilot],
    t = g.sectorTime
  const dash = el('dash') as HTMLButtonElement
  const charging = f.cooldown > 1e-8
  if (dash.disabled !== (!g.live || charging)) dash.disabled = !g.live || charging
  paintText(
    'dash-info',
    charging ? (Math.ceil(f.cooldown * 10) / 10).toFixed(1).replace('.', ',') + ' s' : 'Listo',
  )
  el('jump-charge').style.transform = 'scaleX(' + (1 - f.cooldown / g.jumpDelay) + ')'
  const sos = el('sos'),
    active = f.distress === 'active' && g.live
  if (sos.hidden === active) sos.hidden = !active
  if (active) {
    paintText('sos', 'SOS · ' + Math.ceil(f.beaconLeft) + ' s')
    const x = scene.offset + f.beaconX * scene.k,
      y = (f.beaconY * scene.height) / 720 - 58 * scene.k * g.scale
    sos.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-100%)'
  }
  let id = f.pilot,
    title: string = p.name,
    msg = ''
  if (f.distress === 'rescued' && t - f.lastCall < 3.2) {
    title += ' · +2500'
    msg = p.line
  } else if (active && t - f.lastCall < 4.2) {
    title += ' · SOS'
    msg = '¡Vuela hasta el círculo verde para rescatarme!'
  } else if (f.lastCapture > 0 && t - f.lastCapture < 1.6) {
    title = 'Contraataque'
    msg = '¡Fuego devuelto! +150 por bala.'
  } else if (g.opening && !g.wave && t > 1 && t < 4.5) {
    id = 0
    title = 'Iris'
    msg = coarse.matches
      ? 'Arrastra para volar. Disparas automáticamente.'
      : 'Vuela con WASD o ratón. El disparo es automático.'
  } else if ((g.opening || g.daily) && t >= 4.65 && t < 8.5 && !f.jumps) {
    id = 1
    title = 'Axel'
    msg = coarse.matches
      ? 'Toca Salto para atravesar y devolver disparos.'
      : 'Con Mayús o X atraviesas y devuelves disparos.'
  } else if (g.opening && !f.novas && g.canNova && t < 32) {
    id = 2
    title = 'Mika'
    msg = coarse.matches ? '¡Toca Nova para barrer la pantalla!' : '¡Pulsa Espacio para lanzar la nova!'
  }
  const radio = el('radio'),
    visible = g.live && !!msg
  if (radio.hidden === visible) radio.hidden = !visible
  if (visible) {
    radio.classList.toggle('low', g.y < 225)
    const pic = radio.firstElementChild as HTMLElement
    if (pic.dataset.id !== String(id)) {
      pic.style.backgroundPosition = id * 50 + '% center'
      pic.dataset.id = String(id)
    }
    paintText('call', title)
    paintText('message', msg)
  }
}
function refresh() {
  const g = game,
    s = sectors[g.sector]
  const location = g.sector + '-' + g.wave + '-' + g.round
  if (!g.daily && (g.unlocked !== unlocked || g.elapsed - lastSave > 4)) persist()
  if (hudMemo !== location) {
    hudMemo = location
    audio.select(g.sector, g.wave === WAVES, g.round, g.daily)
    el('sector').textContent = g.daily
      ? 'Reto diario'
      : g.round
        ? '∞ · Ronda ' + g.round
        : fmt(g.sector + 1) + ' · ' + s.title
    el('wave').textContent =
      g.wave === WAVES ? (g.round ? 'Jefes' : s.boss) : 'Oleada ' + (g.wave + 1) + ' / ' + WAVES
    el('wave').style.color = g.wave === WAVES ? '#ff88a5' : ''
    el('boss-meter').hidden = g.wave !== WAVES
    el('route-meter').hidden = g.wave === WAVES
    el('ship-level').textContent = ships[g.craft].name + ' Nv. ' + (g.stage + 1)
  }
  if (g.wave === WAVES) el('boss-hp').style.transform = 'scaleX(' + g.guardianHealth + ')'
  else el('route-fill').style.transform = 'scaleX(' + g.waveProgress + ')'
  const hp = g.hp + '-' + g.lives
  if (lastLives !== hp) {
    lastLives = hp
    el('lives').innerHTML = Array.from(
      { length: g.lives },
      (_, i) => '<i class="' + (i >= g.hp ? 'empty' : '') + '">' + icon('heart') + '</i>',
    ).join('')
    el('lives').setAttribute('aria-label', g.hp + ' vidas')
  }
  paintText('score', fmt(g.score, 6))
  flightHud(g)
  if (g.daily) {
    const sec = Math.max(0, Math.ceil(LIMIT - g.elapsed))
    paintText('sector', 'Reto · ' + Math.floor(sec / 60) + ':' + fmt(sec % 60))
    el('sector').classList.toggle('urgent', sec <= 10)
    const diff = g.score - (scene.echo?.score ?? trace?.score ?? 0)
    paintText(
      'wallet',
      scene.echo ? 'Δ ' + (diff >= 0 ? '+' : '') + diff : 'Hoy · ' + fmt(trace?.score ?? 0, 6),
    )
    paintText('contract', g.flight.captured + ' capturadas')
  } else {
    el('sector').classList.remove('urgent')
    paintText('wallet', '◆ ' + g.credits)
    paintText('contract', g.paid ? '✓ Contrato' : g.contractLabel)
  }
  if (g.wave === WAVES) {
    paintText(
      'wave',
      g.round
        ? 'Jefes · ' + g.enemies.filter((e) => e.kind >= 5 && e.kind < 20).length
        : g.cores
          ? 'Núcleos · ' + g.cores
          : s.boss,
    )
    el('boss-hp').classList.toggle('protected', g.cores > 0)
  }
  const rival = g.enemies.find((e) => e.kind === K.Hunter)
  paintText(
    'rival',
    rival ? 'Nox · ' + g.hunterVisits + '/3 · ' + Math.ceil((100 * rival.hp) / rival.max) + ' %' : '',
  )
  if (activeWeapon !== g.weapon || g.clock < 0.1) {
    const active = g.fusionNames
    paintText('fusion', active.join(' · '))
    el('fusion').dataset.short = active.length ? 'Fusiones ×' + active.length : ''
  }
  paintText('combo', g.multiplier > 1 ? '×' + g.multiplier : '')
  if (activeWeapon !== g.weapon) {
    activeWeapon = g.weapon
    armButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === g.weapon)))
    el('weapon-name').textContent = weapons[g.weapon].name
    el('weapon-name').style.color = swatch(g.weapon)
  }
  el('energy').style.transform = 'scaleX(' + g.charge / 100 + ')'
  const charged = g.charge >= 100
  const available = g.canNova
  const nova = el('nova') as HTMLButtonElement
  if (nova.disabled === available) nova.disabled = !available
  novaSide.classList.toggle('charged', available)
  paintText('nova-info', charged ? '¡Lista!' : Math.floor(g.charge) + ' %')
  paintText(
    'powerups',
    (g.shield ? 'Escudo  ' : '') + (g.turbo > 0 ? 'Turbo ' + Math.ceil(g.turbo) + ' s' : ''),
  )
  const clear = g.phase === 'clear'
  const remaining = clear ? g.timer : g.intro
  const label = clear
    ? g.round
      ? '¡Ronda superada!'
      : '¡Sector superado!'
    : g.wave === WAVES
      ? g.round
        ? 'Ataque conjunto'
        : s.boss
      : 'Oleada ' + fmt(g.wave + 1)
  if (label !== lastBanner) {
    lastBanner = label
    el('banner').innerHTML =
      (clear
        ? ''
        : g.wave === WAVES
          ? '<small>Alerta · Jefe</small>'
          : '<small>' + hazards[g.hazard] + '</small>') + label
  }
  el('banner').style.opacity = String(Math.min(1, remaining * 3.3) * (g.y > 366 && g.y < 540 ? 0.25 : 1))
  paintText('toast', g.toastTime > 0 && !clear && g.intro === 0 ? g.toast : '')
  el('damage').style.opacity = String(g.flash * 2)
}
function loop(ms: number) {
  const delta = last ? Math.min(0.083, (ms - last) / 1000) : 0
  last = ms
  if (view === 'hangar' || modal === 'upgrade') {
    const upgrade = modal === 'upgrade'
    const rect = el(upgrade ? 'upgrade-bay' : 'bay').getBoundingClientRect()
    if (rect.width > 0)
      scene.preview(
        upgrade ? game.sector + 1 : preview,
        upgrade ? paintAtStart : paint,
        rect,
        ms * 0.001,
        upgrade ? game.craft : inspected,
      )
    else {
      scene.p.begin()
      scene.p.end()
    }
    frame = requestAnimationFrame(loop)
    return
  }
  if (!isRunning || modal) return
  carry += delta
  const axis =
    Number(held.has('ArrowRight') || held.has('KeyD')) -
    Number(held.has('ArrowLeft') || held.has('KeyA'))
  const vertical =
    Number(held.has('ArrowDown') || held.has('KeyS')) - Number(held.has('ArrowUp') || held.has('KeyW'))
  while (carry >= fpsStep) {
    const sample = game.daily && game.live
    game.tick(fpsStep, axis, pointer, vertical, pointerY)
    if (sample) recorder.sample(game.x, game.y, game.score)
    carry -= fpsStep
  }
  scene.echo = game.daily && trace && showEcho && traceAt(trace, game.elapsed, echo) ? echo : null
  scene.render(game)
  refresh()
  if (game.phase === 'upgrade' || game.phase === 'lost' || game.phase === 'won') {
    finish()
    return
  }
  // Hysteresis keeps resolution stable on slower GPUs. The HUD stays native.
  fpsClock += delta
  frames++
  if (fpsClock >= 2) {
    const fps = frames / fpsClock
    const scale = clamp(scene.auto + (fps < 47 ? -0.14 : fps > 57 ? 0.07 : 0), 0.58, 1)
    if (Math.abs(scale - scene.auto) > 0.02) {
      scene.auto = scale
      scene.resize()
    }
    fpsClock = frames = 0
  }
  frame = requestAnimationFrame(loop)
}

document.addEventListener(
  'pointerdown',
  (e) => {
    if ((e.target as Element).closest('#sound') && audio.enabled) return
    audio.unlock()
    if ((e.target as Element).closest('button') && view !== 'game') audio.play('tick')
  },
  { capture: true },
)
function jump() {
  if (!isRunning || modal || view !== 'game') return
  let dx =
    Number(held.has('ArrowRight') || held.has('KeyD')) -
    Number(held.has('ArrowLeft') || held.has('KeyA'))
  let dy =
    Number(held.has('ArrowDown') || held.has('KeyS')) - Number(held.has('ArrowUp') || held.has('KeyW'))
  if (
    !dx &&
    !dy &&
    pointer !== null &&
    pointerY !== null &&
    Math.hypot(pointer - game.x, pointerY - game.y) > 7
  ) {
    dx = pointer - game.x
    dy = pointerY - game.y
  }
  if (game.dash(dx, dy)) pointer = pointerY = null
}
function steer(e: PointerEvent) {
  if (!isRunning || modal) return
  if (e.pointerType !== 'mouse' && e.pointerId !== finger) return
  pointer = clamp((e.clientX - scene.offset) / scene.k, bounds.left, bounds.right)
  const offset = e.pointerType === 'touch' ? Math.min(56, scene.height * 0.074) : 0
  pointerY = clamp(((e.clientY - offset) * 720) / scene.height, bounds.top, bounds.bottom)
}
flight.onpointerdown = (e) => {
  if (e.button === 2) {
    e.preventDefault()
    steer(e)
    jump()
    return
  }
  if (finger !== null) return
  flight.setPointerCapture(e.pointerId)
  finger = e.pointerId
  steer(e)
}
flight.onpointermove = (e) => {
  if (!held.size) steer(e)
}
flight.onlostpointercapture = (e) => {
  if (finger === e.pointerId) finger = null
}
flight.oncontextmenu = (e) => e.preventDefault()
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return
  const code = e.code
  if (view === 'menu' && !modal) {
    if (code === 'KeyC' || (watching && code === 'Escape')) {
      e.preventDefault()
      if (!e.repeat) cinema()
      return
    }
    if (watching && !['KeyF', 'KeyM'].includes(code)) {
      e.preventDefault()
      if (!e.repeat && (code === 'Space' || code === 'Enter')) {
        orbitView.accelerate()
        audio.unlock()
        audio.play('warp')
      }
      return
    }
  }
  if (!e.repeat) audio.unlock()
  if (code === 'KeyM' && !e.repeat) {
    soundToggle()
    if (modal === 'mixer') el('mix-toggle').textContent = audio.enabled ? 'Silenciar' : 'Activar sonido'
    return
  }
  if (code === 'KeyF' && !e.repeat) {
    void full()
    return
  }
  if (modal) {
    if (e.repeat && modal !== 'mixer') return
    if (code === 'Escape' || (code === 'KeyP' && modal === 'pause')) {
      if (modal === 'pause') resume()
      else if (el('close')) el('close').click()
      return
    }
    if (modal === 'hangar' && (code === 'ArrowLeft' || code === 'ArrowRight')) {
      el(code === 'ArrowLeft' ? 'prev' : 'next').click()
      return
    }
    if (modal === 'mixer' && code !== 'Tab') return
    const items = Array.from(dialog.querySelectorAll<HTMLElement>('button:not(.close):enabled,input'))
    if (modal === 'upgrade' && /^Digit[123]$/.test(code)) {
      el('choices').querySelectorAll('button')[Number(code.at(-1)) - 1]?.click()
      return
    }
    if (code.startsWith('Arrow') || code === 'Tab') {
      e.preventDefault()
      const dir = code === 'ArrowUp' || code === 'ArrowLeft' || e.shiftKey ? -1 : 1
      const pos = items.indexOf(document.activeElement as HTMLElement)
      items[pos < 0 ? 0 : (pos + dir + items.length) % items.length]?.focus()
    } else if (code === 'Enter' && document.activeElement === dialog) {
      e.preventDefault()
      if (modal === 'pause') resume()
      else if (modal === 'hangar') menu()
      else if (modal === 'daily') el('sortie').click()
      else if (['help', 'end', 'daily-end'].includes(modal)) items[0]?.click()
    }
    return
  }
  if (view === 'menu') {
    if (e.repeat) return
    if (['ArrowUp', 'ArrowDown'].includes(code)) {
      e.preventDefault()
      const i = menuIds.indexOf(document.activeElement?.id ?? '')
      el(
        menuIds[i < 0 ? 0 : (i + (code === 'ArrowUp' ? -1 : 1) + menuIds.length) % menuIds.length],
      ).focus()
      audio.play('tick')
    }
    if (
      (code === 'Enter' || code === 'Space') &&
      !(document.activeElement instanceof HTMLButtonElement)
    ) {
      e.preventDefault()
      continueRun()
    }
    return
  }
  if (!isRunning) return
  if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyX') {
    e.preventDefault()
    if (!e.repeat) jump()
    return
  }
  if (keys.includes(code)) {
    e.preventDefault()
    held.add(code)
    pointer = pointerY = null
  } else if (code === 'Space') {
    e.preventDefault()
    if (!e.repeat) game.nova()
  } else if (!e.repeat) {
    if (code === 'Escape' || code === 'KeyP') pause()
    if (/^Digit[123]$/.test(code)) game.select(Number(code.at(-1)) - 1)
    if (code === 'KeyQ' || code === 'KeyE') game.select((game.weapon + (code === 'KeyQ' ? 2 : 1)) % 3)
  }
})
window.addEventListener('keyup', (e) => held.delete(e.code))
listen('blur', () => {
  resetInput()
  pause()
})
document.addEventListener('visibilitychange', () => {
  audio.hidden = document.hidden
  audio.mix()
  if (document.hidden) {
    syncBest()
    pause()
  }
})
listen('pagehide', persist)
flight.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  pause()
})
flight.addEventListener('webglcontextrestored', resize)
