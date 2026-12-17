// RAINLOCK • Synthesized score and Foley. No decoded media or network requests.
// Transients are built into mono buffers on demand; even a volley only has
// one active Web Audio source per shot. Stereo returns share one ambience bus.
const FX_RATE = 32000
const TAU = Math.PI * 2
const { sin, cos, min, max, abs, exp } = Math
const rand = () => Math.random() * 2 - 1
const clamp = (x, a, b) => min(b, max(a, x))

// Three differently coloured noise bands, asphalt spray, occasional resonant
// drops on the metal fire escapes. Offsets drift independently between ears.
function rainfall(ctx) {
  const RATE = 24000,
    size = RATE * 6
  const bed = ctx.createBuffer(2, size, RATE)
  for (let channel = 0; channel < 2; channel++) {
    const data = bed.getChannelData(channel)
    let low = 0,
      mid = 0,
      air = 0
    for (let n = 0; n < size; n++) {
      const v = rand()
      low += 0.015 * (v - low)
      mid += 0.147 * (v - mid)
      air += 0.62 * (v - air)
      const phase = (n / size) * TAU
      data[n] =
        (low * 0.97 + mid * 0.135 + air * 0.053 + v * 0.003) *
        (0.77 + 0.14 * sin(2 * phase + channel) + 0.09 * cos(5 * phase + channel))
    }
    for (let j = 0; j < 1720; j++) {
      const start = Math.floor(Math.random() * size)
      const ping = Math.random() < 0.036
      const duration = (RATE * (ping ? 0.079 : 0.009 + 0.023 * Math.random())) | 0
      const freq = (TAU * (ping ? 490 + Math.random() * 1750 : 1730 + Math.random() * 2900)) / RATE
      const volume = (0.026 + Math.random() ** 3 * 0.154) * (ping ? 1.22 : 0.87)
      for (let i = 0; i < duration; i++) {
        const t = i / duration,
          body = sin(i * freq * (1 + 0.18 * t))
        data[(start + i) % size] +=
          volume * (ping ? 0.59 * body + 0.32 * rand() : 0.77 * rand() + 0.24 * body) * (1 - t) ** 4
      }
    }
  }
  return bed
}

// One second at full speed. Integer partials of the rotor and a repeating
// cam impulse keep the loop seamless as the player spins up and coasts down.
function rotor(ctx) {
  const rate = 16000
  const buffer = ctx.createBuffer(1, rate, rate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < rate; i++) {
    const p = (TAU * i) / rate
    const cam = 18 * p
    const wobble = 0.69 * sin(3 * p) + 0.25 * sin(cam)
    const gear = sin(342 * p + wobble) + 0.35 * sin(684 * p + 2 * wobble)
    const bearing = sin(108 * p + 0.31 * sin(cam)) + 0.47 * sin(213 * p)
    data[i] =
      0.26 * bearing +
      0.14 * gear +
      0.04 * sin(1044 * p + 3 * wobble) +
      (0.11 * sin(2286 * p) + 0.39 * rand()) * ((1 - cos(cam)) / 2) ** 8
  }
  return buffer
}

const duration = {
  pistol: 0.95,
  shotgun: 1.39,
  rifle: 0.52,
  minigun: 0.31,
  railgun: 1.25,
  warden: 2.73,
  warning: 0.9,
  slam: 1.68,
  reload: 1.21,
  pump: 0.49,
  swing: 0.35,
  impact: 0.41,
  hurt: 0.61,
  growl: 1.78,
  roar: 2.02,
  thunder: 4.8,
  pickup: 0.63,
  radio: 0.98,
  power: 1.89,
  beacon: 1.37,
  win: 4.55,
  lose: 3.69,
  click: 0.14,
  siren: 4.16,
  step: 0.29,
  empty: 0.22,
}

function makeFX(ctx, name) {
  // Low-band effects need fewer samples, especially sustained tones and
  // vocal resonances. Keep extra bandwidth for metal and firearm transients.
  const RATE = ['growl', 'roar', 'warden', 'warning', 'thunder', 'siren', 'lose', 'win'].includes(name)
    ? 16000
    : FX_RATE
  const buffer = ctx.createBuffer(1, Math.ceil(duration[name] * RATE), RATE)
  const samples = buffer.getChannelData(0)
  // Mix a layer with a sharp or bowed attack and a polynomial release.
  function voice(start, seconds, volume, attack, release, fn) {
    const first = Math.floor(start * RATE)
    const count = min(samples.length - first, Math.round(seconds * RATE))
    const fade = max(1, attack * RATE)
    for (let i = 0; i < count; i++) {
      const t = i / count
      samples[first + i] += fn(t, i / RATE) * volume * min(i / fade, 1) * (1 - t) ** release
    }
  }
  function note(start, seconds, from, to, vol, attack = 0.001, release = 2.7, wobble = 0) {
    voice(start, seconds, vol, attack, release, (t, secs) =>
      sin(TAU * secs * (from + 0.5 * t * (to - from)) + (wobble ? wobble * sin(secs * 25) : 0)),
    )
  }
  // Difference between two low-pass poles. The high end can be made damp
  // enough to read as thunder, or raised for metal and tearing cloth.
  function hiss(start, seconds, lo, hi, volume, attack = 0.0006, release = 3) {
    let lower = 0,
      higher = 0
    const a = 1 - exp((-TAU * lo) / RATE),
      b = 1 - exp((-TAU * hi) / RATE)
    const norm = volume / Math.sqrt(max(0.005, b - a))
    voice(start, seconds, norm, attack, release, () => {
      const r = rand()
      lower += a * (r - lower)
      higher += b * (r - higher)
      return higher - lower
    })
  }
  function clank(time, pitch, volume) {
    hiss(time, 0.043, 790, 9800, 0.49 * volume)
    note(time, 0.026, pitch * 1.28, pitch * 0.69, 0.26 * volume)
    note(time + 0.002, 0.077, pitch * 2.43, pitch * 2.37, 0.093 * volume)
    note(time + 0.003, 0.118, pitch * 0.37, pitch * 0.22, 0.26 * volume)
  }
  function cry(start, len, pitch, level, undertone = 0) {
    // Jittered vocal-fold excitation and two damped vocal-tract resonances.
    let phase = 0,
      jitter = 0,
      x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0
    const r = 0.982,
      r2 = 0.971
    voice(start, len, level, 0.11 * len, 1.35, (t, secs) => {
      jitter = jitter * 0.986 + rand() * 0.014
      const open = sin(Math.PI * t)
      phase +=
        (TAU *
          pitch *
          (0.98 +
            0.22 * open +
            0.29 * sin(19 * t) * open -
            0.31 * t +
            0.102 * sin(secs * 49) +
            jitter * 1.57)) /
        RATE
      const fold = sin(phase) + 0.61 * sin(phase * 1.02 + 0.92) + 0.37 * sin(phase * 0.5 + 1.5)
      const src =
        (fold > 0.3 ? 0.91 : -0.41) + rand() * (0.16 + 0.38 * max(0, fold)) + undertone * sin(phase * 0.493)
      const a = 2 * r * cos((TAU * (410 + 224 * open + 137 * sin(phase * 0.045))) / RATE)
      const b = 2 * r2 * cos((TAU * (1140 + 420 * open - 270 * t)) / RATE)
      const x = (src + 0.09 * rand()) * (1 - r) * 0.089 + a * x1 - r * r * x2
      const y = (src + 0.17 * rand()) * (1 - r2) * 0.26 + b * y1 - r2 * r2 * y2
      x2 = x1
      x1 = x
      y2 = y1
      y1 = y
      return (
        (0.68 + 0.21 * sin(phase * 0.21) + 0.15 * sin(phase * 0.07)) *
        Math.tanh(3 * x + 1.9 * y + 0.71 * fold + 0.23 * undertone * src)
      )
    })
  }
  switch (name) {
    case 'pistol':
    case 'shotgun': {
      const heavy = name === 'shotgun',
        tail = heavy ? 1.29 : 0.9
      hiss(0, 0.026, 1500, 14000, 0.8)
      hiss(0.002, heavy ? 0.24 : 0.103, 170, 6300, 1.11)
      hiss(0.003, heavy ? 0.54 : 0.289, 52, 890, 1.2)
      note(0.001, 0.056, 210, 57, 0.65)
      note(0.021, heavy ? 0.302 : 0.208, heavy ? 98 : 123, 41, 0.59)
      if (heavy) for (let i = 0; i < 6; i++) hiss(0.005 + i * 0.006, 0.094, 700, 8400, 0.43)
      hiss(0.045, tail, 110, 1450, 0.42, 0.051, 4)
      hiss(0.132, 0.39, 270, 5800, 0.142, 0.004)
      hiss(0.344, 0.46, 450, 3100, 0.071)
      clank(0.03, 1140, 0.39)
      break
    }
    case 'rifle':
      // Supersonic snap, gas vent, then a lighter return stroke.
      hiss(0, 0.017, 2500, 14300, 0.99, 0.0002)
      note(0, 0.033, 368, 73, 0.5)
      hiss(0.001, 0.081, 610, 8100, 1.09)
      hiss(0.003, 0.178, 96, 1570, 1.17)
      note(0.011, 0.139, 142, 53, 0.46)
      clank(0.029, 1490, 0.51)
      clank(0.067, 883, 0.36)
      hiss(0.043, 0.46, 120, 1860, 0.34, 0.032, 3.2)
      hiss(0.139, 0.241, 510, 4810, 0.12)
      break
    case 'minigun':
      // Keep the low thump short enough to hear the next barrel fire.
      hiss(0, 0.015, 1250, 12800, 0.79, 0.0002)
      note(0, 0.041, 174, 64, 0.57, 0.0006, 1.72)
      hiss(0.001, 0.052, 305, 4510, 1.12)
      hiss(0.003, 0.134, 55, 880, 1.19)
      note(0.011, 0.076, 84, 48, 0.39)
      clank(0.023, 954, 0.36)
      hiss(0.024, 0.28, 110, 1490, 0.24, 0.019, 3.1)
      break
    case 'railgun':
      // An arc flashes over the rails, followed by the pressure wave and
      // a capacitor whine resolving just before the next shot is available.
      hiss(0, 0.048, 2700, 13100, 0.86, 0.0002)
      note(0, 0.072, 3180, 210, 0.34, 0.0003, 1.45)
      note(0, 0.149, 1390, 71, 0.32, 0.001, 1.81)
      hiss(0.003, 0.28, 155, 3680, 1.28)
      note(0.005, 0.114, 245, 45, 0.83)
      note(0.022, 0.51, 86, 33, 0.71, 0.008, 3.2)
      hiss(0.01, 0.92, 44, 840, 0.85, 0.027, 3.7)
      for (let i = 0; i < 7; i++) {
        const t = 0.032 + i * i * 0.008
        hiss(t, 0.038, 2140, 11300, 0.27 / (1 + 0.23 * i))
        note(t, 0.057, 1910 + rand() * 550, 330, 0.075)
      }
      note(0.051, 0.71, 994, 914, 0.116, 0.031, 2.35, 0.47)
      note(0.065, 0.64, 1481, 1360, 0.077, 0.031, 2.64, 0.34)
      note(0.32, 0.91, 196, 934, 0.14, 0.57, 0.69)
      note(0.46, 0.78, 445, 1401, 0.076, 0.49, 0.73)
      clank(1.146, 1220, 0.37)
      break
    case 'reload':
      clank(0, 1260, 0.77)
      hiss(0.042, 0.23, 450, 6400, 0.22, 0.03)
      clank(0.16, 873, 0.42)
      hiss(0.37, 0.41, 260, 2130, 0.19, 0.113)
      clank(0.674, 605, 0.84)
      clank(0.711, 1190, 0.64)
      hiss(0.91, 0.135, 1150, 9100, 0.25, 0.015)
      clank(0.95, 847, 0.96)
      clank(1.05, 1540, 0.69)
      break
    case 'pump':
      hiss(0, 0.175, 830, 10000, 0.35, 0.024)
      clank(0.064, 720, 0.85)
      hiss(0.18, 0.168, 670, 7100, 0.32, 0.029)
      clank(0.26, 570, 1.05)
      clank(0.284, 1360, 0.53)
      break
    case 'empty':
      clank(0, 1670, 0.73)
      clank(0.07, 871, 0.39)
      break
    case 'swing':
      hiss(0, 0.305, 180, 1050, 0.62, 0.146, 0.99)
      hiss(0.04, 0.29, 810, 4120, 0.205, 0.122, 1.1)
      note(0.035, 0.25, 443, 81, 0.083, 0.11, 1.17)
      break
    case 'impact':
      note(0, 0.157, 205, 49, 0.51)
      hiss(0.005, 0.187, 96, 871, 0.64)
      for (let i = 0; i < 9; i++) hiss(i * 0.009, 0.082, 600, 7400, 0.19 * (1 - i * 0.081))
      hiss(0.051, 0.31, 620, 1950, 0.136)
      break
    case 'hurt':
      note(0.001, 0.27, 140, 39, 0.57)
      hiss(0.005, 0.32, 50, 1980, 0.39)
      hiss(0.023, 0.397, 190, 2100, 0.23, 0.05)
      cry(0.023, 0.48, 152, 0.52)
      break
    case 'growl':
      cry(0, 1.61, 105, 0.56, 0.71)
      hiss(0.07, 1.65, 156, 928, 0.105, 0.15, 1.8)
      cry(0.29, 1.13, 136, 0.28, 0.64)
      cry(0.78, 0.72, 91, 0.26, 0.44)
      break
    case 'roar':
      cry(0.003, 1.85, 130, 0.74, 0.54)
      cry(0.028, 1.7, 83, 0.44, 0.77)
      cry(0.096, 1.55, 227, 0.22, 0.34)
      hiss(0, 1.84, 600, 2420, 0.13, 0.11, 1.91)
      hiss(0.01, 1.88, 77, 270, 0.19, 0.07, 1.65)
      break
    case 'warden':
      // A low double voice under a ragged higher bellow, then a second
      // exhalation. Leave enough midrange to cut through automatic fire.
      cry(0, 2.31, 53, 0.88, 1.1)
      cry(0.065, 2.46, 76, 0.63, 0.92)
      cry(0.192, 1.47, 158, 0.39, 0.73)
      cry(0.98, 1.64, 65, 0.68, 1.12)
      hiss(0, 2.61, 48, 310, 0.52, 0.175, 1.45)
      hiss(0.104, 1.62, 540, 1760, 0.24, 0.143, 1.67)
      note(0.032, 1.44, 68, 30, 0.33, 0.181, 1.53, 0.83)
      break
    case 'warning':
      // Rising intake with three accelerating pulses as the arms lift.
      cry(0, 0.86, 87, 0.61, 0.81)
      hiss(0.021, 0.83, 126, 1820, 0.73, 0.57, 0.65)
      note(0.012, 0.85, 72, 183, 0.43, 0.47, 0.67, 0.63)
      for (const [i, t] of [0, 0.32, 0.565].entries()) {
        clank(t, 560 + i * 111, 0.74)
        note(t, 0.234, 396 + i * 98, 377 + i * 98, 0.31, 0.01, 1.7)
      }
      break
    case 'slam':
      // Concrete fracture, reflected thud, then smaller pieces scattering.
      hiss(0, 0.037, 700, 10800, 0.87)
      hiss(0, 0.326, 88, 2260, 1.28)
      note(0.002, 0.16, 177, 43, 0.86, 0.001, 2.21)
      note(0.018, 0.83, 71, 31, 0.61, 0.014, 2.76)
      hiss(0.009, 1.58, 31, 283, 1.04, 0.042, 2.43)
      hiss(0.09, 0.47, 161, 2570, 0.48)
      cry(0.022, 0.69, 59, 0.57, 0.81)
      for (let i = 0; i < 28; i++) {
        const t = 0.043 + Math.random() ** 2 * 1.29
        const freq = 490 + Math.random() * 1860
        const level = 0.26 / (1 + t * 3.5)
        hiss(t, 0.115, 690, 8210, level)
        note(t, 0.06, freq, freq * 0.71, level * 0.67)
      }
      break
    case 'thunder':
      hiss(0.003, 0.23, 270, 3600, 0.41)
      hiss(0.022, 0.58, 70, 710, 0.81)
      hiss(0.126, 4.55, 23, 169, 0.52, 0.159, 1.51)
      for (let i = 0; i < 9; i++) {
        const delay = 0.09 + i * 0.295 + 0.051 * rand()
        hiss(delay, 1.28, 42, 540, 0.47 / (1 + i * 0.38), 0.083)
        note(delay, 1.35, 65 + rand() * 19, 28, 0.096, 0.17, 1.9, 0.5)
      }
      break
    case 'pickup':
      clank(0, 1039, 0.32)
      note(0, 0.24, 657, 663, 0.17, 0.011)
      note(0.101, 0.44, 990, 988, 0.14, 0.011)
      note(0.104, 0.35, 1480, 1481, 0.032, 0.013)
      break
    case 'radio':
      clank(0.007, 944, 0.33)
      hiss(0.008, 0.117, 940, 5900, 0.41)
      hiss(0.065, 0.797, 1690, 3150, 0.094, 0.009, 0.58)
      note(0.08, 0.139, 887, 883, 0.13, 0.009, 1)
      note(0.22, 0.129, 659, 662, 0.098, 0.009, 1)
      hiss(0.341, 0.329, 910, 2330, 0.165, 0.033, 0.71)
      hiss(0.711, 0.207, 1720, 7120, 0.32)
      clank(0.732, 821, 0.29)
      break
    case 'power':
      clank(0.001, 389, 1.09)
      clank(0.103, 642, 0.63)
      hiss(0.09, 1.73, 42, 305, 0.56, 0.28, 1.52)
      note(0.107, 1.74, 36, 83, 0.32, 0.217, 1.48, 0.91)
      note(0.143, 1.47, 89, 187, 0.151, 0.27, 1.26, 0.66)
      note(0.38, 1.31, 211, 591, 0.061, 0.437, 1.19, 0.7)
      for (let i = 0; i < 8; i++) hiss(0.107 + i * 0.037, 0.098, 1710, 12400, 0.151)
      break
    case 'beacon':
      for (let i = 0; i < 3; i++) {
        note(i * 0.347, 0.32, 781, 780, 0.153, 0.018, 1.31)
        note(i * 0.347, 0.3, 1567, 1561, 0.029, 0.012, 1.3)
      }
      break
    case 'siren':
      voice(0.01, 4.12, 0.127, 0.52, 0.86, (t, secs) => {
        const a = TAU * secs * 643 - 294 * cos(TAU * secs * 0.66)
        return sin(a) + 0.221 * sin(a * 2.013)
      })
      hiss(0.021, 3.97, 300, 2600, 0.051, 0.497, 0.92)
      break
    case 'step':
      hiss(0.001, 0.183, 42, 360, 0.36, 0.007)
      note(0.004, 0.14, 123, 66, 0.149, 0.003)
      hiss(0.02, 0.25, 1000, 4500, 0.119, 0.012)
      for (let i = 0; i < 17; i++) {
        const delay = 0.028 + Math.random() * 0.094,
          f = 750 + Math.random() * 2200
        note(delay, 0.012 + Math.random() * 0.064, f, f * 1.46, 0.028)
        hiss(delay, 0.041, 1450, 5710, 0.042)
      }
      break
    case 'win':
      ;[73.416, 110, 146.83, 220, 293.66, 349.23, 440, 659.25].forEach((hz, i) => {
        const s = 0.04 + i * 0.143
        note(s, 4.29 - s, hz, hz, 0.19 / (1 + i * 0.39), 0.123, 1.46, 0.091)
        note(s, 3.75 - s, hz * 1.004, hz * 1.01, 0.087 / (1 + i * 0.36), 0.229, 1.7)
      })
      hiss(0, 2.1, 58, 493, 0.235, 0.24)
      break
    case 'lose':
      hiss(0.002, 1.5, 30, 462, 0.65)
      note(0, 3.62, 96, 29, 0.386, 0.036, 1.7, 0.6)
      note(0.066, 3.32, 145, 43, 0.192, 0.069, 1.45, 0.48)
      note(0.14, 3.32, 303, 166, 0.111, 0.15, 1.51, 0.81)
      note(0.11, 3.42, 311, 165, 0.072, 0.128, 1.52, 0.82)
      break
    case 'click':
      note(0, 0.07, 980, 681, 0.106)
      hiss(0.001, 0.042, 1060, 6600, 0.13)
      break
  }
  for (let i = 0; i < samples.length; i++) samples[i] = Math.tanh(samples[i])
  return buffer
}

export class Sound {
  constructor() {
    this.volume = 0.72
    this.ctx = null
    this.cache = new Map()
    this.last = new Map()
    this.active = new Set()
    this.onVisibility = () => this.updateLevel()
  }
  init() {
    if (!this.ctx) {
      const Context = globalThis.AudioContext || globalThis.webkitAudioContext
      if (!Context) return
      try {
        const c = (this.ctx = new Context({ latencyHint: 'interactive' }))
        this.master = c.createGain()
        this.master.gain.value = 0
        this.master.connect(c.destination)
        const limiter = c.createDynamicsCompressor()
        limiter.threshold.value = -16
        limiter.knee.value = 6
        limiter.ratio.value = 9
        limiter.attack.value = 0.002
        limiter.release.value = 0.157
        limiter.connect(this.master)
        this.bus = c.createGain()
        this.bus.gain.value = 0.67
        this.bus.connect(limiter)
        // Damped street reflections, mixed in parallel with the dry path.
        this.send = c.createGain()
        this.send.gain.value = 0.17
        for (const [ms, pan] of [
          [0.086, -0.53],
          [0.151, 0.56],
        ]) {
          const delay = c.createDelay(0.5),
            low = c.createBiquadFilter(),
            fb = c.createGain()
          delay.delayTime.value = ms
          low.type = 'lowpass'
          low.frequency.value = 2350
          fb.gain.value = 0.245
          this.send.connect(delay)
          delay.connect(low)
          low.connect(fb)
          fb.connect(delay)
          if (c.createStereoPanner) {
            const p = c.createStereoPanner()
            p.pan.value = pan
            low.connect(p)
            p.connect(this.bus)
          } else low.connect(this.bus)
        }
        const source = c.createBufferSource(),
          gain = c.createGain()
        source.buffer = rainfall(c)
        source.loop = true
        gain.gain.value = 0.45
        source.connect(gain)
        gain.connect(this.bus)
        source.start()
        // Build the longest layered vocal once at initialization to avoid
        // interrupting the first frame of the boss encounter.
        if (this.volume) this.cache.set('warden', makeFX(c, 'warden'))
        // Slowly beating D, its fifth and a dissonant upper neighbour.
        const start = c.currentTime
        for (const [hz, level, rate] of [
          [36.71, 0.065, 0.091],
          [73.42, 0.055, 0.057],
          [73.81, 0.028, 0.047],
          [110, 0.024, 0.032],
          [147.16, 0.016, 0.064],
          [155.56, 0.009, 0.041],
          [293.8, 0.005, 0.066],
        ]) {
          const tone = c.createOscillator(),
            lfo = c.createOscillator()
          const envelope = c.createGain(),
            depth = c.createGain()
          tone.frequency.value = hz
          lfo.frequency.value = rate
          envelope.gain.value = level * 0.58
          depth.gain.value = level * 0.49
          lfo.connect(depth)
          depth.connect(envelope.gain)
          tone.connect(envelope)
          envelope.connect(this.bus)
          lfo.start(start)
          tone.start(start)
        }
        this.updateLevel()
        globalThis.document?.addEventListener('visibilitychange', this.onVisibility)
      } catch {
        // Audio-disabled browsers can still play the mission.
        this.ctx?.close?.().catch(() => {})
        this.ctx = null
        return
      }
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }
  updateLevel() {
    if (!this.ctx) return
    const goal = globalThis.document?.hidden ? 0 : this.volume * 0.56
    const param = this.master.gain
    param.cancelScheduledValues(this.ctx.currentTime)
    param.setTargetAtTime(goal, this.ctx.currentTime, goal ? 0.036 : 0.007)
  }
  setVolume(v) {
    this.volume = clamp(Number(v) || 0, 0, 1)
    this.updateLevel()
  }
  motor(spin) {
    const c = this.ctx
    const speed = clamp(Number(spin) || 0, 0, 1)
    if (!c || (!this.rotor && (!speed || !this.volume))) return
    if (!this.rotor) {
      const source = c.createBufferSource(),
        gain = c.createGain()
      source.buffer = rotor(c)
      source.loop = true
      source.playbackRate.value = 0.22
      gain.gain.value = 0
      source.connect(gain)
      gain.connect(this.bus)
      source.start()
      this.rotor = { source, level: gain.gain, speed: 0 }
    }
    if (this.rotor.speed === speed) return
    const now = c.currentTime
    this.rotor.speed = speed
    this.rotor.source.playbackRate.setTargetAtTime(0.22 + 0.78 * speed, now, 0.025)
    this.rotor.level.setTargetAtTime(0.25 * speed, now, speed ? 0.018 : 0.006)
  }
  play(name, pan = 0, gain = 1) {
    const c = this.ctx
    if (
      !c ||
      !this.volume ||
      !Object.prototype.hasOwnProperty.call(duration, name) ||
      gain <= 0 ||
      globalThis.document?.hidden
    )
      return
    const now = c.currentTime
    const minGap =
      { growl: 0.25, roar: 0.24, step: 0.072, impact: 0.032, hurt: 0.12, thunder: 0.72, siren: 1.3 }[name] ||
      0.016
    if (now - (this.last.get(name) ?? -10) < minGap) return
    this.last.set(name, now)
    if (!this.cache.has(name)) this.cache.set(name, makeFX(c, name))
    if (this.active.size >= 26) {
      const oldest = this.active.values().next().value
      oldest.stop()
      this.active.delete(oldest)
    }
    const source = c.createBufferSource(),
      volume = c.createGain()
    const tuned = [
      'power', 'pickup', 'radio', 'beacon', 'lose', 'win', 'siren', 'click', 'warning', 'railgun',
    ].includes(name)
    source.buffer = this.cache.get(name)
    source.playbackRate.value = tuned
      ? 1
      : 1 + rand() * (['growl', 'roar', 'step', 'swing', 'impact'].includes(name) ? 0.16 : 0.047)
    volume.gain.value = clamp(gain, 0, 1.55)
    source.connect(volume)
    const output = c.createStereoPanner?.() || volume
    if (output !== volume) {
      volume.connect(output)
      output.pan.value = clamp(pan, -1, 1)
    }
    output.connect(this.bus)
    if (!['click', 'step', 'empty', 'pickup'].includes(name)) output.connect(this.send)
    this.active.add(source)
    source.onended = () => {
      this.active.delete(source)
      source.disconnect()
      volume.disconnect()
      if (output !== volume) output.disconnect()
    }
    source.start()
  }
  dispose() {
    globalThis.document?.removeEventListener('visibilitychange', this.onVisibility)
    this.ctx?.close().catch(() => {})
    this.ctx = null
    this.rotor = null
    this.last.clear()
    this.cache.clear()
    this.active.clear()
  }
}
