import {
  Campaign,
  sectors,
  ships,
  modules,
  tiers,
  rarity,
  accents,
  fusions,
  fmt,
} from './game/campaign.ts'
import { pilots, sortie, type Trace } from './game/flight.ts'
import { bestiary, specialists, weapons } from './game/catalog.ts'
import { foe } from './game/models.ts'
import { icon } from './icons.ts'
export const credit = (n: number) => `<span class="credit">${icon('coin')} ${n}</span>`
export function mapView(cleared: number, current: boolean) {
  return `<div class="eyebrow">Campaña · 15 sectores</div><h2 id="modal-title">Elige tu destino</h2>
  <p>Entra en los sectores 1, 6 o 10 o vuelve a uno que hayas alcanzado.</p>
  <div class="star-map">${sectors
    .map((sector, i) => {
      const done = cleared & (1 << i),
        open = i === 0 || i === 5 || i === 9 || done || cleared & (1 << (i - 1))
      return `<button data-from="${i}" style="--star:#${sector.color.toString(16).padStart(6, '0')}" ${open ? '' : 'disabled'}>
    <span>${fmt(i + 1)} ${icon(done ? 'trophy' : open ? 'play' : 'lock')}</span>${sector.title}</button>`
    })
    .join('')}</div>
  <p class="map-tip">${current ? 'Empezar otra partida sustituye el guardado actual. Tus naves y récord se conservan.' : 'Cada salto incluye la nave y los módulos adecuados al sector.'}</p>`
}
export function mixer(music: number, effects: number) {
  return `<h2 id="modal-title">Sonido</h2><p>Ajusta la mezcla de la cabina.</p>
  <div class="sliders">${[music, effects]
    .map(
      (v, i) => `<label>${i ? 'Efectos' : 'Música'}<output>${Math.round(v * 100)} %</output>
    <input type="range" min="0" max="100" value="${Math.round(v * 100)}" id="volume${i}"></label>`,
    )
    .join('')}</div>
    <div class="stack"><button id="mix-toggle" class="button">Silenciar</button><button id="mix-done" class="button gold">Listo</button></div>`
}
export function fleetList(mask: number) {
  return `<div class="fleet-grid">${ships.map((v, i) => `<button data-craft="${i}">${icon(mask & (1 << i) ? 'hangar' : 'lock')}${v.name}</button>`).join('')}</div>`
}
function moduleInfo(id: number, g: Campaign) {
  const available = fusions.find(
    (f) => f.ids.includes(id) && f.ids.every((n) => n === id || g.upgrades.has(n)),
  )
  return `<span class="tier">${rarity[tiers[id]]}</span>${icon(modules[id].icon)}
   <b>${modules[id].name}</b>
   <span class="hint">${modules[id].desc}</span>
   ${available ? `<span class="combo-tag">✦ ${available.name}</span>` : ''}`
}
export function storeView(g: Campaign) {
  const extras = g.stock >= 0,
    canRefresh = g.upgrades.size + g.choices.length + Number(extras) < modules.length
  return `<div class="store-head"><div id="upgrade-bay"></div><div>
    <div class="eyebrow">Sector ${fmt(g.sector + 1)} superado · ${ships[g.craft].name} Nv. ${g.sector + 2}</div>
    <h2 id="modal-title">Elige una mejora</h2><p>Elige una de las tres para despegar. Puedes comprar antes.</p></div>
    <div class="funds">${credit(g.credits)}<span>${icon('heart')} ${g.hp} / ${g.lives}</span></div></div>
  <div id="choices">${g.choices
    .map(
      (id, i) => `<button class="option" style="--tint:${accents[tiers[id]]}" data-pick="${i}">
    ${moduleInfo(id, g)}<span class="free">${i + 1} · Gratis</span></button>`,
    )
    .join('')}</div>
  <div class="store-title">Tienda orbital</div>
  <div class="result-line">${g.paid ? 'Contrato cumplido · +180 créditos' : 'Contrato · ' + g.contractLabel} &nbsp; · &nbsp; ${g.extras} extras instalados</div>
  <div class="store-actions">
  <button id="repair" ${g.hp >= g.lives || g.credits < 65 ? 'disabled' : ''}>${icon('heart')} Reparar +1 ${credit(65)}</button>
  <button id="reroll" ${!canRefresh || g.credits < g.rerollPrice ? 'disabled' : ''}>${icon('skip')} Renovar ${credit(g.rerollPrice)}</button>
  </div>
  ${
    extras
      ? `<div class="special" style="--tint:${accents[tiers[g.stock]]}">
  <div>${icon(modules[g.stock].icon)}</div><div><b>${modules[g.stock].name} · ${rarity[tiers[g.stock]]}</b><span class="hint">${modules[g.stock].desc}</span></div>
  <button id="extra" ${g.credits < g.stockPrice ? 'disabled' : ''}>Comprar ${credit(g.stockPrice)}</button></div>`
      : '<div class="sold">Módulo extra instalado</div>'
  }`
}
export function loadoutInfo(g: Campaign) {
  const names = [...g.upgrades].map(
    (i) => `<span style="color:${accents[tiers[i]]}">${modules[i].name}</span>`,
  )
  return `<div class="inventory">${names.join('')}</div>`
}

// Render the actual voxel models as lightweight pixel silhouettes for the field guide.
function portrait(kind: number) {
  const m = foe(kind),
    paths = new Map<string, string[]>()
  for (let j = 0; j < m.rows.length; j++)
    for (let i = 0; i < m.rows[j].length; i++) {
      const c = m.rows[j][i]
      if (c === '.') {
        continue
      }
      if (!paths.has(c)) paths.set(c, [])
      paths.get(c)!.push(`M${i} ${j}h1v1h-1Z`)
    }
  return `<svg aria-hidden="true" viewBox="0 0 ${m.rows[0].length} ${m.rows.length}" shape-rendering="crispEdges">${[...paths].map(([key, path]) => `<path fill="#${m.palette[key][0].toString(16).padStart(6, '0')}" d="${path.join('')}"/>`).join('')}</svg>`
}
export function briefing(day: number, trace: Trace | null, showEcho: boolean) {
  const r = sortie(day),
    pilot = pilots[r.pilot],
    s = sectors[r.sector]
  const date = new Date(Math.floor(day / 10000), (Math.floor(day / 100) % 100) - 1, day % 100)
  const dateLabel = date.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' })
  return `<div class="daily-heading">
    <div class="eyebrow">${dateLabel} · ${s.title}</div>
    <h2 id="modal-title">Reto diario</h2>
  </div>
  <div class="objective"><div><small>Objetivo · 90 s</small><strong>${s.boss}</strong>
    <span>3 oleadas + jefe</span></div>${portrait(5 + r.sector)}</div>
  <div class="kit"><span>${icon('hangar')}${ships[r.craft].name}</span><span>${icon(weapons[r.weapon].icon)}${weapons[r.weapon].name}</span><span>${icon('bolt')}5 módulos</span></div>
  <div class="assignment"><i class="pilot" style="background-position:${r.pilot * 50}% center"></i>
  <div><b>Rescata a ${pilot.name}</b>${pilot.ability}</div></div>
  ${
    trace
      ? `<button id="echo" aria-pressed="${showEcho}"><span>Récord de hoy · ${fmt(trace.score, 6)}</span><b>Estela ${showEcho ? 'sí' : 'no'}</b></button>`
      : '<p>Gana 1.000 puntos por cada segundo que sobre. En tu siguiente intento verás la ruta de tu récord.</p>'
  }
  <div class="stack"><button id="sortie" class="button gold">Despegar</button></div>
  <div class="safe">Tu campaña se guarda por separado.</div>`
}
const tabs = ['Enemigos', 'Módulos', 'Fusiones', 'Peligros']
const fusionTips = [
  'Cada impacto puede alcanzar a otros cuatro objetivos.',
  'Los orbes generan pozos que atraen y queman a la flota.',
  'Cada dron añade un misil guiado a tus salvas.',
  'La nova devuelve las balas enemigas durante dos segundos.',
]
const threats = [
  ['Asteroides', 'Destruye las rocas o esquívalas antes del impacto.'],
  ['Tormenta eléctrica', 'Cuando una línea tiemble, abandona esa columna.'],
  ['Trinchera', 'Vuela entre los dos muros naranjas hasta que se retiren.'],
  ['Pozo de gravedad', 'Evita el centro rojo y acelera para escapar de la atracción.'],
  ['Nave capital', 'Elimina las tres torretas. Puedes volar sobre el casco.'],
  ['Meteoritos', 'Sal de los círculos rojos antes de que caigan las rocas.'],
  ['Nox', 'El cazador escapa en los dos primeros duelos. Derrótalo en el tercero para pilotar su nave.'],
  [
    'Núcleos',
    'Al perder la mitad de la vida, el jefe activa dos escudos. Apunta a los núcleos dorados.',
  ],
]
export function guide(tab: number, g?: Campaign) {
  const body =
    tab === 0
      ? bestiary.map(
          ([name, desc], i) =>
            `<article>${portrait(specialists[i])}<div><b>${name}</b>${desc}</div></article>`,
        )
      : tab === 1
        ? modules.map(
            (m, i) =>
              `<article style="--ink2:${accents[tiers[i]]}">${icon(m.icon)}<div><b>${m.name}${g?.upgrades.has(i) ? ' ✓' : ''}</b><small>${rarity[tiers[i]]}</small>${m.desc}</div></article>`,
          )
        : tab === 2
          ? fusions.map(
              (f, i) =>
                `<article style="--ink2:#ffd248">${icon(f.icon)}<div><b>${f.name}</b><small>${f.rule}</small>${fusionTips[i]}</div></article>`,
            )
          : threats.map(
              ([name, desc], i) =>
                `<article>${i === 6 ? portrait(39) : i === 7 ? portrait(40) : icon(['orb', 'bolt', 'pulse', 'nova', 'hangar', 'missile'][i])}<div><b>${name}</b>${desc}</div></article>`,
            )
  return `<h2 id="modal-title">Guía de vuelo</h2>
  <nav class="tabs">${tabs.map((name, i) => `<button data-tab="${i}" aria-pressed="${i === tab}">${name}</button>`).join('')}</nav>
  <div class="entries">${body.join('')}</div>
  <p class="guide-foot">${['Los élites dorados resisten más y dejan mejor botín.', 'El precio de cada módulo extra aumenta con los que ya has instalado.', 'Las fusiones se activan al combinar estas piezas durante el vuelo.', 'Los avisos rojos indican por dónde llegará el peligro.'][tab]}</p>`
}
