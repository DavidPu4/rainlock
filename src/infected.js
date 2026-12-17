import * as T from 'three'
import { wardenArmor, wardenLimbs, rigWarden } from './warden.js'

// Each variant is sculpted once in its bind pose. The skin and eye flare are
// shared across a crowd, while each actor owns its own bones and motion.
const cache = new Map()
const tau = Math.PI * 2
const { sin, cos, max, min, abs } = Math
const mix = (a, b, t) => a + (b - a) * t
function smooth(a, b, v) {
  const t = min(1, max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
function noise(seed) {
  let state = seed | 0
  return () => ((state = (Math.imul(1664525, state) + 1013904223) | 0) >>> 0) / 4294967296
}

function makeMaps() {
  // Tileable, multi-scale grit with short vertical streaks for wet fabric.
  const rnd = noise(96531)
  const size = 128
  const rgba = new Uint8Array(size * size * 4)
  const clouds = Array.from({ length: 256 }, () => rnd())
  const sample = (x, y) => clouds[(x & 15) + ((y & 15) << 4)]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / 8,
        v = y / 8,
        a = u | 0,
        b = v | 0
      const shade = mix(
        mix(sample(a, b), sample(a + 1, b), u - a),
        mix(sample(a, b + 1), sample(a + 1, b + 1), u - a),
        v - b,
      )
      const stain = shade < 0.29 || rnd() < 0.014
      const i = 4 * (y * size + x)
      const val = min(255, 81 + 158 * shade + rnd() * 82 + (x & 1) * 8)
      rgba[i] = stain ? val * 0.69 : val
      rgba[i + 1] = stain ? val * 0.43 : val
      rgba[i + 2] = stain ? val * 0.36 : val
      rgba[i + 3] = 255
    }
  const cloth = new T.DataTexture(rgba, size, size)
  cloth.wrapS = cloth.wrapT = T.RepeatWrapping
  cloth.magFilter = T.LinearFilter
  cloth.minFilter = T.LinearMipMapLinearFilter
  cloth.generateMipmaps = true
  cloth.needsUpdate = true

  // Two narrow luminous irises in a single, head-aligned transparent quad.
  const eye = new Uint8Array(128 * 64 * 4)
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 128; x++) {
      const dx = abs(x - 63.5) - 23
      const dy = y - 31.5 - dx * 0.18
      const center = Math.exp((-dx * dx) / 19 - (dy * dy) / 14)
      const core = Math.exp((-dx * dx) / 58 - (dy * dy) / 19)
      const haze = Math.exp((-dx * dx) / 260 - (dy * dy) / 141)
      const i = 4 * (x + 128 * y)
      eye[i] = 255
      eye[i + 1] = min(255, 22 + core * 132 + center * 263)
      eye[i + 2] = min(255, center * 137)
      eye[i + 3] = min(255, 85 * haze + 402 * core)
    }
  const flare = new T.DataTexture(eye, 128, 64)
  flare.magFilter = flare.minFilter = T.LinearFilter
  flare.needsUpdate = true
  return {
    body: new T.MeshPhongMaterial({ vertexColors: true, map: cloth, specular: 0x030303, shininess: 24 }),
    eyes: new T.MeshBasicMaterial({
      map: flare,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    pane: new T.PlaneGeometry(0.244, 0.122),
  }
}
const maps = makeMaps()

function sculpt(kind, variant) {
  const warden = kind === 'warden',
    brute = kind === 'brute',
    fast = kind === 'runner'
  const rnd = noise(9259 * variant + (brute ? 17 : fast ? 53 : 1))
  const pos = [],
    col = [],
    uv = [],
    index = [],
    bind = [],
    weights = [],
    joints = []
  const pigments = new Map()
  const flesh = warden ? 0xb0a698 : [0xb19e82, 0x9f9e84, 0x867161, 0xaca88c][variant]
  const bruise = 0x635451,
    exposed = 0x982e28,
    gore = 0x550d14,
    ink = 0x140f16,
    bone = 0xe2cca0
  const shirt = warden
    ? 0x5c6868
    : brute
      ? 0x4f5044
      : fast
        ? [0xbab8a1, 0x797d71, 0x9c715e, 0xb4ae95][variant]
        : [0x637881, 0x917762, 0x435a68, 0x867e5d][variant]
  const pants = brute ? 0x353728 : [0x303641, 0x393b39, 0x444a52, 0x34343a][variant]
  const boots = 0x241e1d,
    seam = 0x262728,
    buckle = 0x9b957e
  const hiVis = 0xe2bc4b
  const frame = warden ? 1.52 : brute ? 1.23 : fast ? 0.91 : 0.95 + rnd() * 0.09
  const thick = warden ? 1.63 : brute ? 1.28 : fast ? 0.87 : 0.97 + rnd() * 0.08
  const legLen = 0.415
  function joint(name, parent, x, y, z) {
    const base = joints[parent]
    return (
      joints.push({
        name,
        parent,
        x,
        y,
        z,
        bx: x + (base?.bx || 0),
        by: y + (base?.by || 0),
        bz: z + (base?.bz || 0),
      }) - 1
    )
  }
  function point(j, x, y, z, color, light = 1) {
    if (warden) {
      const name = joints[j].name
      // Enlarge the infected side more than the restrained one. Stretch
      // between bind joints so armor and knuckles remain on the same skin.
      const right = name.endsWith('-1')
      let width = 1,
        height = 1
      if (name.startsWith('upper')) {
        width = right ? 1.4 : 1.16
        height = 1.25
      } else if (name.startsWith('lower')) {
        width = right ? 1.67 : 1.37
        height = 1.31
      } else if (name.startsWith('palm')) {
        width = right ? 2.72 : 2.32
        height = 1.54
      } else if (name === 'head' || name === 'jaw') {
        width = height = 1.15
      }
      x *= width
      z *= width
      y *= height
    }
    const offset = joints[j],
      px = x + offset.bx,
      py = y + offset.by,
      pz = z + offset.bz
    const id = pos.length / 3
    pos.push(px, py, pz)
    if (!pigments.has(color)) {
      const c = new T.Color(color)
      if (Number(T.REVISION) < 152) c.convertSRGBToLinear()
      pigments.set(color, c)
    }
    const c = pigments.get(color)
    const shade = light * (0.81 + rnd() * 0.32)
    let r = c.r,
      g = c.g,
      b = c.b
    // Paint bruising, asymmetrical bite wounds and red runoff right into
    // the garment weave, so the blood stays attached through every pose.
    const part = joints[j].name
    if (color === shirt && part === 'spine' && z > 0.035) {
      const wound = Math.hypot((x + 0.082) / 0.083, (y - 0.39) / 0.158)
      const runoff = Math.abs(x + 0.065 + sin(y * 31) * 0.0065)
      const stain = max(
        1 - smooth(0.54, 1.32, wound + rnd() * 0.4),
        y < 0.37 ? (1 - smooth(0.01, 0.068, runoff)) * smooth(0.04, 0.29, y) : 0,
      )
      r = mix(r, 0.12, stain)
      g = mix(g, 0.004, stain)
      b = mix(b, 0.006, stain)
    }
    if (color === flesh && (part.startsWith('lower') || part.startsWith('palm') || part.startsWith('upper'))) {
      const stain = min(1, max(0, (0.52 + sin(x * 42 + y * 16 + z * 10) * 0.51) * (0.32 + rnd() * 0.76)))
      r = mix(r, 0.174, stain)
      g = mix(g, 0.009, stain)
      b = mix(b, 0.013, stain)
    }
    col.push(r * shade, g * shade, b * shade)
    uv.push(px * 2.3 + pz * 1.55, py * 2.1 + pz * 0.38)
    bind.push(j, 0, 0, 0)
    weights.push(1, 0, 0, 0)
    return id
  }
  function connect(i, n) {
    for (let a = 0; a < n; a++) {
      const b = (a + 1) % n
      index.push(i + a, i + b, i + n + b, i + a, i + n + b, i + n + a)
    }
  }
  // Rings run from low to high. Vertical raggedness is used for ripped hems.
  function loft(j, color, rows, n = 10) {
    const start = pos.length / 3
    for (let k = 0; k < rows.length; k++) {
      const [y, w, d, x = 0, z = 0, shade = 1, tear = 0] = rows[k]
      for (let i = 0; i < n; i++) {
        const t = (i * tau) / n
        point(j, x + sin(t) * w, y + tear * (rnd() - 0.5), z + cos(t) * d, color, shade)
      }
      if (k) connect(start + (k - 1) * n, n)
    }
    const end = start + (rows.length - 1) * n
    for (let i = 1; i < n - 1; i++) index.push(start, start + i + 1, start + i, end, end + i, end + i + 1)
  }
  function oval(j, color, x, y, z, w, h, d, n = 7) {
    loft(
      j,
      color,
      [
        [y - h, w * 0.39, d * 0.39, x, z, 0.6],
        [y - h * 0.4, w * 0.9, d * 0.9, x, z, 0.9],
        [y + h * 0.34, w * 0.98, d * 0.98, x, z],
        [y + h, w * 0.42, d * 0.42, x, z, 1.06],
      ],
      n,
    )
  }
  // A tapered strand between arbitrary points, for tendons, clothing trim,
  // strapping and the individual joints of the hands.
  function rod(j, color, from, to, r, end = r, n = 5) {
    const axis = new T.Vector3().fromArray(to).sub(new T.Vector3().fromArray(from)).normalize()
    const right = new T.Vector3(abs(axis.y) > 0.92 ? 1 : 0, abs(axis.y) > 0.92 ? 0 : 1, 0)
      .cross(axis)
      .normalize()
    const front = new T.Vector3().crossVectors(right, axis)
    const start = pos.length / 3
    for (let k = 0; k < 2; k++) {
      const p = k ? to : from,
        radius = k ? end : r
      for (let m = 0; m < n; m++) {
        const a = sin((m * tau) / n) * radius,
          b = cos((m * tau) / n) * radius
        point(
          j,
          p[0] + a * right.x + b * front.x,
          p[1] + a * right.y + b * front.y,
          p[2] + a * right.z + b * front.z,
          color,
        )
      }
    }
    connect(start, n)
    for (let i = 1; i < n - 1; i++)
      index.push(start, start + i + 1, start + i, start + n, start + n + i, start + n + i + 1)
  }
  function patch(j, color, vertices) {
    const start = pos.length / 3
    vertices.forEach((p) => point(j, ...p, color))
    for (let i = 1; i < vertices.length - 1; i++) {
      const a = vertices[0],
        b = vertices[i],
        c = vertices[i + 1]
      const front = (b[0] - a[0]) * (c[1] - a[1]) > (b[1] - a[1]) * (c[0] - a[0])
      index.push(start, start + i + (front ? 0 : 1), start + i + (front ? 1 : 0))
    }
  }

  const hip = joint('pelvis', -1, 0, 0.9, 0)
  const chest = joint('spine', hip, 0, 0.047, 0.004)
  const head = joint('head', chest, 0, warden ? 0.641 : 0.673, warden ? 0.192 : 0.062)
  const jaw = joint('jaw', head, 0, warden ? -0.052 : -0.045, 0.006)
  loft(hip, pants, [
    [-0.12, 0.121, 0.09],
    [-0.07, 0.171 * frame, 0.137],
    [0.032, 0.179 * frame, 0.124],
    [0.096, 0.145 * frame, 0.114],
  ])
  loft(hip, boots, [
    [0.02, 0.184 * frame, 0.129],
    [0.07, 0.173 * frame, 0.131],
  ])
  oval(hip, buckle, 0, 0.047, 0.132, 0.034, 0.021, 0.008, 5)

  const torso = [
    [-0.042, 0.165, 0.115, 0.0, -0.003, 0.52, 0.049],
    [0.036, 0.182, 0.128, 0.0, -0.007, 0.72, 0.019],
    [0.055, 0.157, 0.125, 0.0, 0, 0.58],
    [0.113, 0.164, 0.126, 0.0, -0.006, 0.91, 0.018],
    [0.146, 0.163, 0.117, 0.0, -0.008, 0.63],
    [0.218, 0.17, 0.123],
    [0.319, 0.203, 0.139, 0, 0, 0.83],
    [0.382, 0.223, 0.148],
    [0.449, 0.231, 0.128, 0, -0.013],
    [0.49, 0.192, 0.119, 0, -0.011, 0.9],
    [0.535, 0.077, 0.074, 0, -0.007, 0.65],
  ]
  for (const row of torso) {
    row[1] *= frame
    row[2] *= thick
  }
  loft(chest, shirt, torso, 21)
  loft(chest, bruise, [
    [0.485, 0.092, 0.078, 0, 0.005],
    [0.548, 0.065, 0.065, 0, 0.015],
    [0.643, 0.067, 0.069, 0, 0.065],
  ])
  for (const s of [-1, 1]) {
    rod(chest, bruise, [s * 0.059, 0.493, 0.07], [s * 0.046, 0.645, 0.078], 0.024, 0.009)
    rod(chest, brute ? seam : shirt, [s * 0.16 * frame, 0.487, 0.036], [s * 0.036, 0.546, 0.018], 0.044, 0.045)
  }
  patch(chest, fast ? flesh : ink, [
    [0, 0.356, 0.148 * thick],
    [-0.082, 0.485, 0.108 * thick],
    [0, 0.496, 0.117 * thick],
    [0.086, 0.49, 0.111 * thick],
  ])
  for (const s of [-1, 1]) {
    patch(chest, fast ? bruise : shirt, [
      [s * 0.01, 0.345, 0.152 * thick],
      [s * 0.115, 0.436, 0.13 * thick],
      [s * 0.065, 0.533, 0.077 * thick],
      [s * 0.04, 0.446, 0.15 * thick],
    ])
  }
  if (warden) {
    wardenArmor({ chest, hip, head, jaw, loft, oval, rod, patch, rnd })
  } else if (brute) {
    for (const h of [0.089, 0.313]) {
      const width = h > 0.2 ? 0.265 : 0.224,
        d = h > 0.2 ? 0.18 : 0.166
      loft(
        chest,
        hiVis,
        [
          [h - 0.02, width - 0.007, d - 0.004],
          [h + 0.02, width + 0.004, d + 0.001],
        ],
        14,
      )
      loft(
        chest,
        0xe8dcb7,
        [
          [h - 0.008, width + 0.002, d],
          [h + 0.008, width + 0.004, d + 0.003],
        ],
        14,
      )
    }
    for (const s of [-1, 1]) {
      const x = s * 0.156
      rod(chest, ink, [x, 0.086, 0.115], [x, 0.361, 0.167], 0.027, 0.028, 6)
      rod(chest, ink, [x, 0.35, 0.162], [x, 0.49, 0.082], 0.03, 0.03)
      rod(chest, buckle, [x, 0.292, 0.157], [x, 0.336, 0.164], 0.033)
    }
    for (let i = 0; i < 4; i++) {
      const y = 0.15 + i * 0.07
      rod(chest, buckle, [-0.028, y, 0.165 + i * 0.008], [0.04, y, 0.164 + i * 0.008], 0.011)
    }
  } else if (!fast) {
    rod(chest, shirt, [0, 0.037, 0.126 * thick], [0, 0.388, 0.147 * thick], 0.012)
    for (let i = 0; i < 5; i++)
      oval(chest, buckle, 0.001, 0.104 + i * 0.05, (0.132 + i * 0.005) * thick, 0.007, 0.007, 0.004, 4)
    patch(chest, shirt, [
      [0.035, 0.278, 0.142 * thick],
      [0.128, 0.276, 0.113 * thick],
      [0.133, 0.36, 0.127 * thick],
      [0.036, 0.363, 0.154 * thick],
    ])
    rod(chest, seam, [0.038, 0.341, 0.151 * thick], [0.13, 0.34, 0.121 * thick], 0.004)
    if (variant === 2) {
      oval(chest, hiVis, 0.091, 0.32, 0.142, 0.024, 0.027, 0.009, 6)
      rod(chest, seam, [-0.14, 0.493, 0.068], [0.094, 0.032, 0.122], 0.027)
    } else if (variant === 0) {
      patch(chest, 0x381f2d, [
        [0.005, 0.435, 0.149],
        [-0.024, 0.382, 0.173],
        [0.03, 0.149, 0.162],
        [0.053, 0.112, 0.16],
        [0.071, 0.164, 0.16],
      ])
    }
  }
  if (fast) {
    oval(chest, gore, 0.096, 0.238, 0.078, 0.058, 0.096, 0.025, 7)
    for (let i = 0; i < 3; i++) {
      const y = 0.254 - i * 0.025
      rod(chest, exposed, [0.059, y, 0.103], [0.129, y + 0.021, 0.077], 0.016, 0.011)
      rod(chest, bone, [0.072, y, 0.116], [0.125, y + 0.019, 0.089], 0.008, 0.004)
    }
  }

  // Continuous facial surface. Sculpt recessed orbits, temples, brow, cheek
  // ridges and the injured nose in one pass for a readable profile in motion.
  const start = pos.length / 3,
    n = 32
  const faceRows = [
    [-105, 63, 59],
    [-79, 74, 86],
    [-60, 76, 101],
    [-49, 78, 107],
    [-35, 83, 109],
    [-26, 90, 111],
    [-16, 99, 109],
    [-7, 101, 105],
    [4, 101, 103],
    [14, 102, 103],
    [25, 104, 109],
    [34, 106, 112],
    [43, 107, 116],
    [55, 107, 120],
    [71, 108, 118],
    [94, 107, 111],
    [114, 98, 103],
    [134, 82, 84],
    [154, 59, 61],
    [162, 23, 27],
  ]
  for (let k = 0; k < faceRows.length; k++) {
    const [yy, ww, dd] = faceRows[k]
    for (let i = 0; i < n; i++) {
      const ang = (tau * i) / n
      const xx = ww * sin(ang),
        side = abs(xx)
      const spot = (x, y, a, b) => Math.exp(-(((x - side) / a) ** 2 + ((y - yy) / b) ** 2))
      const front = cos(ang) > 0
      const socket = spot(46, 13 + (side - 44) * 0.13, 32, 23)
      const brow = spot(43, 40 + (side - 44) * 0.18, 44, 11)
      const cheek = spot(68, -15, 28, 16)
      const bridge = spot(0, 2, 14, 44)
      const nose = spot(0, -21, 23, 13)
      const injury = spot(55, -42, 21, 34)
      let c = flesh,
        tint = 0.71 + rnd() * 0.25
      let z = dd * cos(ang)
      if (front) {
        z += 20 * brow - 9 * socket + 19 * cheek + 16 * bridge + 22 * nose - 11 * injury
        z += (rnd() - 0.5) * 3
        tint *= 1 - 0.94 * socket - 0.75 * injury + 0.12 * brow + 0.1 * cheek
        if (socket > 0.39) c = ink
        if (yy < -45) c = bruise
        if (yy < -35 && side < 59) c = gore
        if (injury > 0.41) c = xx > 0 ? gore : exposed
        if (spot(12, -27, 7, 10) > 0.36) c = ink
        if (xx < 0 && spot(54, 79, 29, 43) + rnd() * 0.27 > 0.69) c = rnd() < 0.5 ? gore : exposed
        if (xx > 0 && spot(77, 63, 18, 18) > 0.52) c = bruise
      } else z -= 8
      point(head, xx * 0.001, yy * 0.001, z * 0.001, c, tint)
    }
    if (k) connect(start + (k - 1) * n, n)
  }
  const top = start + (faceRows.length - 1) * n
  for (let i = 1; i < n - 1; i++) index.push(top, top + i, top + i + 1)
  for (const s of [-1, 1]) {
    oval(head, bruise, s * 0.102, 0.005, -0.015, 0.017, 0.036, 0.019)
    oval(head, ink, s * 0.047, 0.014, 0.091, 0.039, 0.023, 0.017)
    oval(head, ink, s * 0.011, -0.028, 0.126, 0.007, 0.008, 0.004, 5)
    rod(head, bruise, [s * 0.084, -0.026, 0.048], [s * 0.064, -0.091, 0.057], 0.018, 0.016)
    rod(head, gore, [s * 0.046, -0.006, 0.106], [s * 0.041, -0.05, 0.101], 0.006, 0.001)
  }
  oval(head, 0x050405, 0, -0.081, 0.095, 0.058, 0.044, 0.022)
  oval(head, gore, 0, -0.053, 0.104, 0.056, 0.015, 0.016)
  oval(jaw, ink, 0, -0.049, 0.083, 0.051, 0.04, 0.026)
  for (const s of [-1, 1]) rod(jaw, bruise, [s * 0.064, 0, 0.035], [s * 0.041, -0.085, 0.081], 0.019, 0.021)
  oval(jaw, gore, 0, -0.079, 0.082, 0.048, 0.021, 0.025)
  oval(jaw, bruise, 0.003, -0.09, 0.08, 0.047, 0.019, 0.026)
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.013,
      z = 0.119 - x * x * 4
    rod(head, bone, [x, -0.052, z], [x + rnd() * 0.004, -0.061 - rnd() * 0.011, z + 0.002], 0.007, 0.004, 4)
    if (i !== 1)
      rod(jaw, bone, [x, -0.075, z - 0.011], [x + 0.002, -0.06 - rnd() * 0.008, z - 0.012], 0.006, 0.003, 4)
  }
  if (brute) {
    loft(
      head,
      seam,
      [
        [0.075, 0.149, 0.174, 0, -0.004, 0.68, 0.006],
        [0.089, 0.148, 0.175, 0, -0.006],
        [0.095, 0.113, 0.133],
        [0.15, 0.104, 0.122],
        [0.18, 0.063, 0.079],
      ],
      12,
    )
    loft(
      head,
      hiVis,
      [
        [0.112, 0.115, 0.135],
        [0.131, 0.113, 0.133],
      ],
      12,
    )
    patch(head, 0x6c2724, [
      [-0.046, 0.09, 0.151],
      [0.046, 0.09, 0.151],
      [0.034, 0.165, 0.142],
      [0, 0.184, 0.138],
      [-0.034, 0.165, 0.142],
    ])
  } else if (!warden && variant !== 1) {
    const hair = [0x30282a, 0x51423b, 0x413e38, 0x272225][variant]
    loft(
      head,
      hair,
      [
        [0.009, 0.089, 0.075, 0, -0.07, 0.58, 0.04],
        [0.086, 0.108, 0.111, 0, -0.033, 1, 0.019],
        [0.143, 0.089, 0.104, 0, -0.023, 1, 0.018],
        [0.17, 0.05, 0.062, 0, -0.019, 0.9, 0.009],
      ],
      12,
    )
    for (let i = 0; i < 14; i++) {
      const x = rnd() * 0.149 - 0.075
      rod(head, hair, [x, 0.147, 0.046], [x + 0.014, 0.087 - rnd() * 0.036, 0.118 - x * x * 6], 0.014, 0.003, 4)
    }
  }

  for (const s of [-1, 1]) {
    const thigh = joint('thigh' + s, hip, s * 0.099 * frame, 0, 0)
    const shin = joint('shin' + s, thigh, 0, -legLen, 0)
    const foot = joint('foot' + s, shin, 0, -legLen, 0)
    const upper = joint('upper' + s, chest, s * 0.222 * frame, 0.439, -0.002)
    const lower = joint('lower' + s, upper, 0, -0.307 * (warden ? 1.25 : 1), 0)
    const hand = joint('palm' + s, lower, 0, -0.258 * (warden ? 1.31 : 1), 0)

    const w = warden ? 1.55 : brute ? 1.19 : fast ? 0.86 : 1
    if (warden) wardenLimbs({ s, thigh, shin, foot, upper, lower, hand, loft, oval, rod, patch, rnd })
    loft(
      thigh,
      pants,
      [
        [-0.454, 0.06 * w, 0.063 * w, 0, 0.015, 0.62],
        [-0.39, 0.079 * w, 0.079 * w, 0, 0.014],
        [-0.342, 0.073 * w, 0.084 * w, 0, 0.008, 0.7, 0.021],
        [-0.306, 0.082 * w, 0.091 * w, 0, 0, 1, 0.017],
        [-0.219, 0.088 * w, 0.093 * w],
        [-0.113, 0.096 * w, 0.115 * w],
        [0.011, 0.085 * w, 0.097 * w, 0, -0.008, 0.67],
      ],
      9,
    )
    loft(
      shin,
      pants,
      [
        [-0.356, 0.064 * w, 0.058 * w],
        [-0.306, 0.076 * w, 0.068 * w, 0, 0, 0.79, 0.029],
        [-0.258, 0.061 * w, 0.064 * w, 0, -0.021, 0.64],
        [-0.194, 0.076 * w, 0.079 * w, 0, -0.023, 1, 0.012],
        [-0.107, 0.084 * w, 0.081 * w, 0, -0.009],
        [-0.055, 0.072 * w, 0.074 * w, 0, 0.008, 0.68],
        [0.012, 0.076 * w, 0.077 * w, 0, 0.009, 1, 0.014],
      ],
      9,
    )
    if (brute || (s === 1 && variant !== 3)) {
      oval(thigh, seam, 0.071 * w * s, -0.218, 0.009, 0.049 * w, 0.081, 0.09)
      rod(thigh, shirt, [0.11 * w * s, -0.17, -0.064], [0.11 * w * s, -0.17, 0.072], 0.013)
    }
    if (brute) {
      loft(
        shin,
        hiVis,
        [
          [-0.264, 0.086, 0.086, 0, -0.02],
          [-0.215, 0.09, 0.092, 0, -0.021],
        ],
        9,
      )
      oval(thigh, boots, 0, -0.39, 0.077, 0.087, 0.099, 0.049)
    } else if (s < 0 || fast) {
      oval(thigh, gore, 0.017, -0.378, 0.093, 0.044, 0.055, 0.014)
      rod(thigh, flesh, [-0.021, -0.37, 0.101], [0.043, -0.387, 0.098], 0.008)
      rod(shin, gore, [0, -0.034, 0.081], [0.025, -0.155, 0.064], 0.011, 0.001)
    }
    loft(
      foot,
      boots,
      [
        [-0.088, 0.076 * w, 0.155, 0, 0.053, 0.4],
        [-0.061, 0.079 * w, 0.157, 0, 0.053, 0.74],
        [-0.021, 0.074 * w, 0.149, 0, 0.051],
        [0.006, 0.065 * w, 0.085, 0, 0.008],
        [0.102, 0.072 * w, 0.073],
      ],
      9,
    )
    for (let i = 0; i < 3; i++)
      rod(foot, seam, [-0.042, i * 0.021, 0.092 - i * 0.01], [0.042, i * 0.021, 0.09 - i * 0.01], 0.006)

    const sleeveEnd = warden
      ? s < 0
        ? -0.119
        : -0.24
      : brute
        ? -0.323
        : fast
          ? -0.078
          : s < 0
            ? -0.184
            : -0.263
    loft(
      upper,
      flesh,
      [
        [-0.35, 0.033 * w, 0.038 * w],
        [-0.305, 0.052 * w, 0.054 * w, 0, 0, 0.67],
        [-0.213, 0.054 * w, 0.061 * w, 0, 0.008],
        [-0.17, 0.064 * w, 0.069 * w, 0, 0.006],
        [-0.107, 0.064 * w, 0.057 * w],
        [-0.046, 0.076 * w, 0.071 * w],
        [0.015, 0.062 * w, 0.066 * w],
      ],
      8,
    )
    loft(
      upper,
      shirt,
      [
        [sleeveEnd, 0.077 * w, 0.082 * w, 0, 0, 0.72, 0.054],
        [sleeveEnd * 0.62, 0.08 * w, 0.085 * w, 0, 0, 0.98, 0.016],
        [-0.066, 0.087 * w, 0.089 * w, 0, 0, 0.89],
        [-0.004, 0.089 * w, 0.095 * w],
        [0.046, 0.067 * w, 0.072 * w],
        [0.063, 0.042 * w, 0.047 * w],
      ],
      9,
    )
    if (brute) {
      loft(
        upper,
        hiVis,
        [
          [-0.17, 0.105, 0.105],
          [-0.125, 0.104, 0.106],
        ],
        9,
      )
      loft(
        lower,
        shirt,
        [
          [-0.23, 0.066, 0.069],
          [-0.184, 0.075, 0.077],
          [-0.09, 0.091, 0.09],
          [0.024, 0.079, 0.079],
        ],
        9,
      )
      loft(
        lower,
        hiVis,
        [
          [-0.201, 0.074, 0.077],
          [-0.164, 0.081, 0.081],
        ],
        9,
      )
    } else {
      for (let i = 0; i < 4; i++) {
        const x = 0.057 - i * 0.028
        rod(
          upper,
          shirt,
          [x, sleeveEnd + 0.039, 0.058],
          [x - 0.003, sleeveEnd - rnd() * 0.077, 0.079],
          0.013,
          0.001,
          4,
        )
      }
      if (fast) rod(upper, gore, [s * 0.049, -0.096, 0.069], [s * 0.014, -0.274, 0.044], 0.022, 0.004)
    }
    loft(
      lower,
      flesh,
      [
        [-0.288, 0.031 * w, 0.029 * w],
        [-0.231, 0.039 * w, 0.034 * w, 0, 0, 0.79],
        [-0.18, 0.042 * w, 0.039 * w, 0, 0, 0.93],
        [-0.104, 0.052 * w, 0.057 * w, 0, 0.003],
        [-0.055, 0.062 * w, 0.058 * w, 0, -0.004],
        [0.018, 0.045 * w, 0.045 * w],
      ],
      8,
    )
    if (!brute) {
      rod(lower, gore, [-s * 0.029, -0.054, 0.033], [s * 0.01, -0.239, 0.029], 0.023, 0.006)
      rod(lower, exposed, [s * 0.01, -0.069, 0.049], [-s * 0.029, -0.18, 0.02], 0.011, 0.005)
      rod(lower, bone, [-s * 0.019, -0.085, 0.058], [0, -0.171, 0.042], 0.007, 0.004)
      if (s > 0 && !fast)
        loft(
          lower,
          seam,
          [
            [-0.254, 0.046, 0.041],
            [-0.226, 0.047, 0.045],
          ],
          8,
        )
    }
    oval(hand, bruise, 0, -0.042, 0, 0.048, 0.062, 0.031)
    rod(hand, flesh, [-s * 0.031, -0.016, 0.005], [-s * 0.074, -0.089, 0.033], 0.017, 0.009)
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.023
      const mid = [x * 1.4, -0.14 + abs(x) * 0.54, 0.016]
      const end = [x * 1.58, -0.172 + abs(x) * 0.74, 0.042 + rnd() * 0.017]
      rod(hand, i % 2 ? flesh : bruise, [x, -0.068, 0.008], mid, 0.014, 0.009)
      rod(hand, bruise, mid, end, 0.01, 0.008)
      rod(hand, bone, end, [end[0], end[1] + 0.004, end[2] + 0.011], 0.005, 0.002, 4)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(bind, 4))
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  geo.setIndex(index)
  geo.computeVertexNormals()
  geo.boundingSphere = new T.Sphere(new T.Vector3(0, 0.85, 0), warden ? 2.1 : 1.48)
  return { geo, joints, legLen }
}

/** Coordinates are metres from the feet, facing +Z. All pose inputs except
 * time (seconds) are normalized. Contact occurs at 65% of an attack. */
export function makeInfected(kind = 'walker', seed = 1) {
  const brute = kind === 'brute',
    fast = kind === 'runner'
  const variant = (seed >>> 0) % 4
  const key = kind + variant
  if (!cache.has(key)) cache.set(key, sculpt(kind, variant))
  const { geo, joints, legLen } = cache.get(key)
  const root = new T.Group(),
    skin = new T.SkinnedMesh(geo, maps.body)
  root.add(skin)
  const bones = [],
    named = {}
  for (const { x, y, z, name, parent } of joints) {
    const b = new T.Bone()
    b.name = name
    b.position.set(x, y, z)
    ;(bones[parent] || skin).add(b)
    named[name] = b
    bones.push(b)
  }
  skin.bind(new T.Skeleton(bones))
  const { pelvis, spine, head, jaw } = named
  const glow = new T.Mesh(maps.pane, maps.eyes)
  glow.position.set(0, 0.013, 0.112)
  head.add(glow)
  root.userData.head = head
  root.userData.dispose = () => skin.skeleton.dispose()
  const limbs = [-1, 1].map((s) => ({
    s,
    thigh: named['thigh' + s],
    shin: named['shin' + s],
    foot: named['foot' + s],
    upper: named['upper' + s],
    lower: named['lower' + s],
    palm: named['palm' + s],
  }))
  const phase = (seed * 2.39996) % tau,
    side = seed % 2 ? 1 : -1
  if (kind === 'warden') return rigWarden({ root, skin, pelvis, spine, head, jaw, glow, limbs, phase, legLen })
  const gait = (fast ? 11.6 : brute ? 6.3 : 7.12) + 0.28 * sin(phase)
  function pose(time, movement = 0, attack = 0, hit = 0, death = 0) {
    const p = time * gait + phase
    const lurch = sin(p) * movement
    const idle = sin(2.9 * time + phase)
    const collapse = smooth(0.035, 0.82, death)
    const fallen = smooth(0.25, 0.91, death)
    const alive = 1 - collapse
    const windup = smooth(0.01, 0.37, attack) * (1 - smooth(0.37, 0.61, attack))
    const bite = smooth(0.38, 0.64, attack) * (1 - smooth(0.68, 1, attack))
    const jolt = hit * alive
    const bounce = sin(smooth(0.73, 1, death) * Math.PI)
    const height =
      0.902 +
      idle * 0.006 -
      (0.03 + 0.026 * cos(2 * p)) * movement -
      (fast ? 0.054 : 0) * movement -
      0.028 * bite
    pelvis.position.set(
      0.031 * lurch * alive + fallen * side * 0.043,
      mix(height, 0.145, collapse) + bounce * 0.018,
      -0.12 * collapse,
    )
    const lean =
      (fast ? 0.27 : brute ? 0.145 : 0.184) + movement * (fast ? 0.15 : 0.066) + 0.032 * idle + 0.054 * lurch
    spine.rotation.set(
      mix(lean + 0.245 * bite - 0.18 * windup - 0.38 * jolt, -1.59, fallen) + 0.113 * bounce,
      mix(
        0.178 * cos(p) * movement + side * (0.37 * windup - 0.28 * bite + 0.35 * jolt),
        0.09 * side,
        collapse,
      ),
      mix(0.055 * lurch + 0.019 * idle + side * (0.044 + 0.139 * jolt), -0.15 * side, collapse),
    )
    head.rotation.set(
      mix(-lean * 0.87 + 0.033 * sin(2 * p) - 0.36 * jolt + 0.08 * bite, 0.05, collapse),
      mix(-0.13 * cos(p) * movement + 0.076 * idle, 0.891 * side, fallen),
      mix(side * (fast ? 0.085 : 0.123) + 0.068 * lurch + 0.04 * idle, 0.054 * side, collapse),
    )
    jaw.rotation.x = 0.093 + 0.076 * idle * alive + 0.24 * bite + 0.095 * jolt + 0.14 * collapse
    glow.visible = death < 0.435
    glow.scale.y = 1 - 0.23 * jolt
    for (const { s, thigh, shin, foot, upper, lower, palm } of limbs) {
      // Solve two-link legs to keep the support foot level through each step.
      const step = (p + (s > 0 ? 0 : Math.PI)) % tau
      // During stance the foot travels backward at the actor's ground
      // speed. Swing returns the free leg along an arc, heel leading.
      const stride = (step < Math.PI ? 1 - (2 * step) / Math.PI : cos(step)) * movement
      const lift = max(0, -sin(step)) * movement
      const dz = stride * (fast ? 0.436 : brute ? 0.319 : 0.336) + s * 0.047 * (1 - movement)
      const dy = height - 0.088 - lift * (fast ? 0.202 : 0.118)
      const bend = Math.acos(min(1, Math.sqrt(dy * dy + dz * dz) / (legLen * 2)))
      const angle = -Math.atan2(dz, dy) - bend
      thigh.rotation.set(
        mix(angle, -1.68, collapse) - 0.45 * sin(Math.PI * collapse),
        s * 0.07,
        s * (0.051 + (s === side ? 0.32 : 0.18) * collapse),
      )
      shin.rotation.x = mix(bend * 2, 0.188, collapse) + 0.94 * sin(Math.PI * collapse)
      foot.rotation.set(mix(-angle - bend * 2 + 0.35 * lift, 0.042, collapse), s * 0.09, 0)
      const lead = s === side
      const reach = fast ? 0.61 : lead ? 1.35 : 0.89
      const swing = (fast ? 0.96 : brute ? 0.27 : 0.32) * stride
      const throwArm = lead || brute
      const back = throwArm ? -1.07 : 0.26
      const active = throwArm ? -1.78 : -1.13
      const aim = mix(mix(-reach + swing + idle * 0.08, back, windup), active, bite)
      upper.rotation.set(
        mix(aim + 0.36 * jolt, 0.06 + side * s * 0.09, fallen),
        s * (0.012 + 0.07 * lurch + 0.13 * bite),
        s *
          mix(
            0.2 + 0.079 * idle + 0.24 * jolt + (throwArm ? 0.71 : 0.34) * windup,
            0.95 + 0.41 * s * side,
            fallen,
          ),
        'ZXY',
      )
      lower.rotation.set(
        mix(-0.39 - (fast ? 0.52 : 0) - 0.2 * swing - 0.69 * windup, -0.25, fallen) + 0.2 * bite,
        0,
        -s * (0.09 + 0.1 * idle + 0.31 * bite),
      )
      palm.rotation.set(
        0.45 + 0.21 * sin(p + 0.31 * s) * movement - 0.54 * bite,
        s * (-0.49 - reach * 0.64 - 0.86 * bite),
        0.1 * idle,
      )
    }
  }
  pose(0)
  return { root, pose }
}
