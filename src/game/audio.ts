import type { Cue } from './campaign.ts'
import blaster from '../assets/audio/blaster.mp3'
import impact from '../assets/audio/impact.mp3'
import power from '../assets/audio/power.mp3'
import warp from '../assets/audio/warp.mp3'
import orbit from '../assets/audio/orbit.mp3'

import siege from '../assets/audio/siege.mp3'
import solar from '../assets/audio/solar.mp3'
import cannon from '../assets/audio/cannon.mp3'
import plasma from '../assets/audio/plasma.mp3'
import crackle from '../assets/audio/crackle.mp3'
import supernova from '../assets/audio/supernova.mp3'
import destroy from '../assets/audio/destroy.mp3'
import warning from '../assets/audio/warning.mp3'
import unlock from '../assets/audio/unlock.mp3'
import ui from '../assets/audio/ui.mp3'
import shield from '../assets/audio/shield.mp3'
import drift from '../assets/audio/drift.mp3'
import uplink from '../assets/audio/uplink.mp3'
import returnfire from '../assets/audio/returnfire.mp3'
import chase from '../assets/audio/chase.mp3'
const files = {
  drift,
  uplink,
  returnfire,
  chase,
  blaster,
  impact,
  power,
  warp,
  orbit,
  siege,
  solar,
  cannon,
  plasma,
  crackle,
  supernova,
  destroy,
  warning,
  unlock,
  ui,
  shield,
}
type Clip = keyof typeof files
const songs = ['chase', 'orbit', 'solar', 'siege'] as const
const themes = new Set<Clip>(songs)
type Music = (typeof songs)[number]
type Mix = [Clip, number, number, number?, number?]
const cues: Record<Cue, Mix> = {
  drift: ['drift', 0.56, 1],
  uplink: ['uplink', 0.41, 1],
  returnfire: ['returnfire', 0.45, 1.08],
  shot: ['cannon', 0.3, 1.35],
  boom: ['impact', 0.225, 1.08],
  hit: ['impact', 0.055, 1.9, 0.015, 0.1],
  collect: ['power', 0.32, 1.43, 0, 0.62],
  warp: ['warp', 0.53, 1.26],
  nova: ['supernova', 0.72, 1],
  boss: ['warning', 0.43, 1],
  laser: ['warning', 0.4, 1.35, 0, 0.53],
  hurt: ['destroy', 0.53, 1.45, 0, 0.64],
  shield: ['shield', 0.53, 1],
  clear: ['unlock', 0.5, 1.1],
  tick: ['ui', 0.37, 1],
  change: ['shield', 0.36, 1.55, 0, 0.26],
  lost: ['destroy', 0.78, 0.71],
  won: ['unlock', 0.83, 0.88],
  tesla: ['crackle', 0.175, 1.36, 0, 0.39],
  unlock: ['unlock', 0.66, 1],
  ui: ['ui', 0.3, 1.2],
  warning: ['warning', 0.5, 1.04],
}
const weapons: Mix[] = [
  ['cannon', 0.285, 1.24],
  ['blaster', 0.185, 1.21],
  ['plasma', 0.215, 0.92],
]

// Two mix buses, a shared limiter and short per-voice envelopes.
// Only the active music bed and its outgoing crossfade consume mixer voices.
export class GameAudio {
  private ctx?: AudioContext
  private pending = new Set<Clip>()
  private samples = new Map<Clip, AudioBuffer>()
  private bus?: GainNode
  private fx?: GainNode
  private music?: GainNode
  private side?: GainNode
  private last: Partial<Record<Cue, number>> = {}
  private voices = 0
  private gun?: BiquadFilterNode
  private duckFx?: GainNode
  private burst = 0
  private theme: Music = 'orbit'
  private track?: { name: Music; node: AudioBufferSourceNode; gain: GainNode }
  enabled = true
  playing = false
  paused = false
  hidden = false
  musicVolume = 0.54
  fxVolume = 0.8
  unlock() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext({ latencyHint: 'interactive' }))
      const bus = (this.bus = c.createGain()),
        fx = (this.fx = c.createGain()),
        music = (this.music = c.createGain()),
        side = (this.side = c.createGain())
      const limiter = c.createDynamicsCompressor()
      limiter.threshold.value = -9
      limiter.knee.value = 6
      limiter.ratio.value = 8
      limiter.attack.value = 0.003
      limiter.release.value = 0.15
      const gun = (this.gun = c.createBiquadFilter())
      gun.type = 'lowpass'
      gun.frequency.value = 5900
      gun.Q.value = -2
      const action = (this.duckFx = c.createGain())
      gun.connect(action)
      action.connect(fx)
      fx.connect(bus)
      music.connect(side)
      side.connect(bus)
      bus.connect(limiter)
      limiter.connect(c.destination)
      this.mix()
      for (const k of Object.keys(files) as Clip[]) if (!themes.has(k)) this.decode(k)
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {})
  }
  // Decode short effects together. Only expand the score needed by the current mode.
  private decode(k: Clip) {
    const c = this.ctx
    if (!c || this.pending.has(k) || this.samples.has(k)) return
    this.pending.add(k)
    fetch(files[k])
      .then((r) => r.arrayBuffer())
      .then((buf) => c.decodeAudioData(buf))
      .then((buffer) => {
        if (themes.has(k) && k !== this.theme) return
        this.samples.set(k, buffer)
        if (k === this.theme) this.transition()
        if (k === 'warp' && this.playing) this.play('warp')
      })
      .catch(() => {})
      .finally(() => this.pending.delete(k))
  }
  select(sector: number, boss: boolean, round: number, daily = false, restart = false) {
    const song = boss ? 'siege' : daily ? 'chase' : (round || sector) % 2 ? 'solar' : 'orbit'
    if (song !== this.theme || restart) {
      this.theme = song
      this.transition(restart)
    }
  }
  private transition(restart = false) {
    const c = this.ctx,
      buf = this.samples.get(this.theme)
    if (!c || !this.music || !this.playing || (!restart && this.track?.name === this.theme)) return
    if (!buf) {
      if (this.enabled) this.decode(this.theme)
      return
    }
    const t = c.currentTime
    if (this.track) {
      this.track.gain.gain.cancelScheduledValues(t)
      this.track.gain.gain.setTargetAtTime(0, t, 0.115)
      this.track.node.stop(t + 0.68)
    }
    const node = c.createBufferSource(),
      gain = c.createGain()
    node.loop = true
    node.buffer = buf
    node.connect(gain)
    gain.connect(this.music)
    gain.gain.value = 0
    gain.gain.setTargetAtTime(1, t, 0.105)
    node.start(t)
    this.track = { node, gain, name: this.theme }
    // The outgoing source retains its own buffer until the crossfade has ended.
    for (const k of songs) if (k !== this.theme) this.samples.delete(k)
  }
  mix() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.bus?.gain.setTargetAtTime(this.enabled && !this.hidden ? 0.9 : 0, t, 0.024)
    this.fx?.gain.setTargetAtTime(this.fxVolume, t, 0.024)
    this.music?.gain.setTargetAtTime(
      this.playing ? this.musicVolume * (this.paused ? 0.18 : 0.78) : 0,
      t,
      0.11,
    )
    if (!this.playing && this.track) {
      this.track.node.stop(t + 0.54)
      this.track = undefined
    }
    this.transition()
  }
  play = (id: Cue, v = 0, x = 500) => {
    const ctx = this.ctx
    if (!ctx || !this.enabled || this.hidden || !this.fx) return
    const now = ctx.currentTime
    const priority =
      [
        'drift',
        'uplink',
        'returnfire',
        'nova',
        'lost',
        'boss',
        'laser',
        'hurt',
        'clear',
        'won',
        'unlock',
        'warning',
      ].includes(id) ||
      (id === 'boom' && v === 2)
    const mix: Mix =
      id === 'shot' ? weapons[v] : id === 'boom' && v === 2 ? ['destroy', 0.78, 0.94] : cues[id]
    const [key, vol, rate, start = 0, duration] = mix
    const buf = this.samples.get(key)
    const gap =
      id === 'boom'
        ? 0.105
        : id === 'hit'
          ? 0.115
          : id === 'tesla'
            ? 0.24
            : id === 'shot'
              ? 0.082
              : 0.044
    if (!buf || (!priority && (this.voices >= 16 || now - (this.last[id] ?? -10) < gap))) return
    this.last[id] = now
    const sample = ctx.createBufferSource(),
      gain = ctx.createGain(),
      pan = ctx.createStereoPanner()
    sample.buffer = buf
    let speed = rate
    if (id === 'boom' && v !== 2) speed = 0.94 + Math.random() * 0.44
    if (id === 'shot') {
      this.burst++
      speed *= [1, 0.977, 1.039, 0.952][this.burst % 4] * (0.975 + Math.random() * 0.05)
      if (this.gun) this.gun.frequency.setTargetAtTime(v === 2 ? 3720 : 5750, now, 0.018)
    }
    if (id === 'change') speed = 1.6 - v * 0.23
    sample.playbackRate.value = speed
    pan.pan.value = Math.max(-0.68, Math.min(0.68, (x - 500) / 760))
    sample.connect(gain)
    gain.connect(pan)
    pan.connect(id === 'shot' ? this.gun! : priority ? this.fx : this.duckFx!)
    const len = duration ?? buf.duration - start
    const end = now + len / speed
    gain.gain.setValueAtTime(vol, now)
    gain.gain.setValueAtTime(vol, Math.max(now, end - 0.036))
    gain.gain.linearRampToValueAtTime(0, end)
    if (priority && this.side) {
      const duck = this.side.gain
      duck.cancelScheduledValues(now)
      duck.setTargetAtTime(0.55, now, 0.028)
      const normal = this.duckFx!.gain
      normal.cancelScheduledValues(now)
      normal.setTargetAtTime(0.36, now, 0.018)
      normal.setTargetAtTime(1, now + Math.min(0.6, len * 0.52), 0.16)
      duck.setTargetAtTime(1, now + Math.min(0.68, len * 0.6), 0.2)
    }
    this.voices++
    sample.onended = () => {
      this.voices--
      sample.disconnect()
      gain.disconnect()
      pan.disconnect()
    }
    sample.start(now, start, len)
  }
}
