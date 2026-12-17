import * as T from 'three'

const { sin, cos, min, max, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
function ramp(a, b, t) {
  const f = min(1, max(0, (t - a) / (b - a)))
  return f * f * (3 - 2 * f)
}
const plate = 0x30363c,
  seam = 0x11131a,
  steel = 0x8f948f,
  orange = 0xe27023,
  stripe = 0xe8d398,
  gore = 0x630f1a,
  muscle = 0x9c3732,
  bone = 0xd9c59d,
  scar = 0x724543

export function rigWarden({ root, skin, pelvis, spine, head, jaw, glow, limbs, phase, legLen }) {
  // Scaling the mesh after binding keeps the gameplay anchor at foot level.
  const size = 2.57
  skin.scale.setScalar(size)
  skin.material = skin.material.clone()
  glow.position.set(0, 0.015, 0.133)
  glow.material = glow.material.clone()
  const dispose = root.userData.dispose
  root.userData.dispose = () => {
    dispose()
    skin.material.dispose()
    glow.material.dispose()
  }
  const zones = (root.userData.hitZones = [])
  function zone(bone, y, z, radius) {
    const node = new T.Object3D()
    node.position.set(0, y, z)
    bone.add(node)
    zones.push({ node, radius })
  }
  zone(pelvis, -0.03, 0, 0.53)
  zone(spine, 0.155, -0.01, 0.57)
  zone(spine, 0.38, -0.065, 0.67)
  for (const { s, thigh, shin, upper, lower, palm } of limbs) {
    zone(thigh, -0.21, 0, 0.395)
    zone(shin, -0.025, 0, 0.35)
    zone(shin, -0.257, 0, 0.32)
    zone(upper, 0, 0, 0.49)
    zone(upper, -0.245, 0, 0.39)
    zone(lower, -0.091, 0, s < 0 ? 0.46 : 0.38)
    zone(lower, -0.279, 0, 0.32)
    zone(palm, -0.14, 0.04, 0.32)
  }

  function pose(time, movement = 0, attack = 0, hit = 0, death = 0, enraged = false) {
    const p = time * 4.32 + phase
    const fall = ramp(0.04, 0.86, death),
      down = ramp(0.16, 0.94, death)
    const wind = ramp(0.01, 0.45, attack) * (1 - ramp(0.53, 0.65, attack))
    const slam = ramp(0.53, 0.65, attack) * (1 - ramp(0.73, 1, attack))
    const heave = sin(time * 2.5 + phase) * (1 - slam)
    const walk = movement * (1 - ramp(0.015, 0.25, attack)) * (1 - fall)
    const sway = sin(p) * walk,
      stride = cos(p) * walk
    const jolt = hit * (1 - fall) * (1 - slam)
    const lean = 0.37 + 0.06 * walk + 0.028 * heave - 0.46 * wind + 0.71 * slam - 0.046 * jolt
    const height = 0.878 - 0.042 * stride * stride + 0.01 * heave + 0.025 * wind - 0.22 * slam
    pelvis.position.set(0.047 * sway, mix(height, 0.208, fall), -0.14 * fall)
    spine.rotation.set(mix(lean, -1.56, down), -0.17 * stride + 0.055 * wind, 0.052 * sway - 0.036 * (1 - slam))
    head.rotation.set(
      mix(0.14 - 0.74 * lean - 0.085 * jolt + 0.075 * heave, 0.24, down),
      0.17 * stride + 0.067 * heave,
      -0.09 + 0.046 * heave,
    )
    jaw.rotation.x = 0.18 + 0.075 * heave + 0.31 * wind + 0.12 * slam + 0.075 * jolt
    glow.visible = death < 0.46
    glow.scale.set(1.21 + wind * 0.12, 1.58 + wind * 0.52 + (enraged ? 0.64 : 0), 1)
    glow.material.color.setRGB(1, enraged ? 0.5 : 1, enraged ? 0.24 : 0.72)
    const heat = ((enraged ? 0.074 : 0) + wind * 0.089 + 0.093 * jolt) * (1 - fall)
    skin.material.emissive.setRGB(heat * (0.88 + 0.12 * sin(8 * time)), heat * 0.085, heat * 0.025)
    for (const { s, thigh, shin, foot, upper, lower, palm } of limbs) {
      const step = (p + (s > 0 ? 0 : PI)) % (2 * PI)
      const dz = (step < PI ? 1 - (2 * step) / PI : cos(step)) * walk * 0.27 + s * 0.106 * (1 - walk)
      const lift = max(0, -sin(step)) * walk
      const dy = height - 0.091 - lift * 0.148
      const bend = Math.acos(min(1, Math.hypot(dy, dz) / (legLen * 2)))
      const angle = -Math.atan2(dz, dy) - bend
      thigh.rotation.set(mix(angle, -1.54, fall) - 0.37 * sin(PI * fall), s * 0.105, s * (0.055 + fall * 0.12))
      shin.rotation.x = mix(bend * 2, 0.18, fall) + 0.88 * sin(PI * fall)
      foot.rotation.set(mix(-angle - bend * 2 + 0.32 * lift, 0, fall), s * 0.145, 0)

      // Lift both arms, pause at the apex, then fold at hips and knees.
      const arm = -0.61 + s * 0.17 + 0.045 * heave + 0.38 * stride * s + 0.04 * jolt
      upper.rotation.set(
        mix(mix(mix(arm, -2.55, wind), -1.24, slam), 0.06, down),
        s * 0.11,
        s * mix(0.24 + 0.043 * heave - 0.31 * slam - 0.21 * wind, 0.97, down),
        'ZXY',
      )
      lower.rotation.set(
        -0.47 + 0.109 * s + 0.08 * wind + 0.19 * slam,
        0,
        -s * (0.05 + 0.1 * slam + 0.18 * wind),
      )
      palm.rotation.set(0.16 + 0.04 * heave - 0.42 * slam, s * (-0.71 + 0.24 * wind), s * 0.12)
    }
  }
  pose(0)
  return { root, pose }
}

export function wardenArmor({ chest, hip, head, jaw, loft, oval, rod, patch, rnd }) {
  // An oversized back, displaced neck and exposed trapezius behind a broken
  // riot collar. Each spur has a bruised socket and a bone-coloured tip.
  oval(chest, scar, -0.058, 0.508, -0.107, 0.354, 0.233, 0.251, 15)
  oval(chest, muscle, -0.181, 0.548, -0.058, 0.209, 0.19, 0.166, 12)
  oval(chest, scar, 0, 0.57, 0.078, 0.192, 0.128, 0.129, 11)
  for (let i = 0; i < 7; i++) {
    const x = -0.32 + i * 0.069,
      y = 0.623 + 0.086 * sin(i * 0.55)
    const a = [x, y, -0.113],
      b = [x * 1.25, y + 0.064, -0.18],
      c = [x * 1.49, y + 0.106 + rnd() * 0.106, -0.235]
    oval(chest, gore, x, y, -0.112, 0.073, 0.078, 0.064)
    rod(chest, scar, a, b, 0.062, 0.038)
    rod(chest, bone, b, c, 0.038, 0.002)
  }
  for (const s of [-1, 1]) {
    rod(chest, muscle, [s * 0.219, 0.439, 0.097], [s * 0.059, 0.626, 0.188], 0.081, 0.062, 8)
    rod(chest, gore, [s * 0.171, 0.473, 0.155], [s * 0.072, 0.622, 0.197], 0.037, 0.021, 6)
    rod(chest, scar, [s * 0.175, 0.404, 0.172], [s * 0.082, 0.622, 0.219], 0.048, 0.024, 6)
    // Utility belt, secured pouches and torn hanging panel.
    const x = s * 0.158
    oval(hip, plate, x, 0.037, 0.137, 0.079, 0.073, 0.054, 7)
    rod(hip, seam, [x - 0.058, 0.043, 0.172], [x + 0.058, 0.043, 0.172], 0.024)
    oval(hip, steel, x, 0.043, 0.197, 0.011, 0.01, 0.007)
    patch(hip, 0x424345, [
      [s * 0.253, 0.048, 0.087],
      [s * 0.117, 0.061, 0.136],
      [s * 0.163, -0.171, 0.111],
      [s * 0.244, -0.121, 0.078],
    ])
    for (let k = 0; k < 5; k++)
      rod(
        hip,
        plate,
        [s * (0.151 + k * 0.019), -0.105, 0.119],
        [s * (0.147 + k * 0.023), -0.135 - rnd() * 0.111, 0.126],
        0.013,
        0.001,
      )
  }
  loft(
    hip,
    seam,
    [
      [0.012, 0.27, 0.164],
      [0.086, 0.254, 0.158],
    ],
    16,
  )
  rod(hip, steel, [0, 0.012, 0.164], [0, 0.087, 0.167], 0.055, 0.06, 6)
  rod(hip, plate, [0, 0.025, 0.191], [0, 0.078, 0.191], 0.044, 0.045, 6)
  // Torso harness and chipped, overlapping abdominal plates.
  for (let i = 0; i < 4; i++) {
    const y = 0.066 + i * 0.068
    const w = 0.27 + i * 0.013,
      d = 0.219 + i * 0.013
    loft(
      chest,
      plate,
      [
        [y, w - 0.027, d - 0.016, 0, 0, 0.54],
        [y + 0.017, w, d],
        [y + 0.096, w + 0.012, d + 0.003],
      ],
      16,
    )
    loft(
      chest,
      seam,
      [
        [y + 0.005, w - 0.007, d],
        [y + 0.019, w, d + 0.003],
      ],
      16,
    )
    for (const s of [-1, 1]) {
      const x = s * (0.136 + i * 0.018)
      rod(chest, seam, [x, y, 0.19 + i * 0.01], [x + s * 0.017, y + 0.082, 0.193 + i * 0.009], 0.034, 0.037, 6)
      oval(chest, steel, x, y + 0.032, 0.224 + i * 0.01, 0.009, 0.012, 0.008)
    }
  }
  for (const s of [-1, 1]) {
    rod(chest, seam, [s * 0.164, 0.298, 0.229], [s * 0.275, 0.492, 0.124], 0.069, 0.044, 7)
    rod(chest, orange, [s * 0.184, 0.338, 0.274], [s * 0.24, 0.47, 0.18], 0.045, 0.032, 7)
    rod(chest, stripe, [s * 0.189, 0.349, 0.31], [s * 0.232, 0.452, 0.219], 0.016, 0.015, 6)
  }
  // Cracked central shield with an exposed rib cage underneath.
  oval(chest, gore, -0.066, 0.391, 0.231, 0.133, 0.114, 0.073, 11)
  for (let i = 0; i < 5; i++) {
    const y = 0.293 + 0.036 * i
    rod(chest, muscle, [-0.148, y + 0.018, 0.263], [-0.011, y, 0.289], 0.025, 0.019, 6)
    rod(chest, bone, [-0.148, y + 0.02, 0.284], [-0.046 + rnd() * 0.05, y, 0.31], 0.016, 0.002)
  }
  patch(chest, plate, [
    [0.027, 0.285, 0.286],
    [0.193, 0.309, 0.244],
    [0.184, 0.458, 0.244],
    [0.077, 0.482, 0.25],
    [0.01, 0.386, 0.293],
  ])
  for (let i = 0; i < 3; i++) {
    const x = 0.062 + 0.034 * i
    patch(chest, orange, [
      [x, 0.329, 0.302],
      [x + 0.021, 0.329, 0.297],
      [x + 0.057, 0.407, 0.287],
      [x + 0.037, 0.407, 0.29],
    ])
  }
  // Angular brow, torn lips, dangling restraint and jawbone.
  for (const s of [-1, 1]) {
    rod(head, scar, [s * 0.012, 0.035, 0.119], [s * 0.082, 0.061, 0.073], 0.016, 0.028, 7)
    rod(head, bone, [s * 0.017, 0.041, 0.129], [s * 0.081, 0.066, 0.087], 0.009, 0.018, 6)
    rod(head, muscle, [s * 0.092, -0.019, 0.069], [s * 0.055, -0.08, 0.079], 0.027, 0.017, 6)
    rod(head, gore, [s * 0.049, 0.002, 0.105], [s * 0.047, -0.046, 0.102], 0.011, 0.008)
    rod(head, muscle, [s * 0.068, -0.027, 0.081], [s * 0.047, -0.091, 0.117], 0.02, 0.009)
    rod(head, bone, [s * 0.034, -0.051, 0.12], [s * 0.032, -0.081, 0.118], 0.008, 0.0015, 6)
    rod(jaw, muscle, [s * 0.054, -0.012, 0.09], [s * 0.039, -0.089, 0.118], 0.013, 0.022)
    rod(jaw, gore, [s * 0.044, 0.009, 0.108], [s * 0.039, -0.082, 0.119], 0.006, 0.008)
    rod(jaw, bone, [s * 0.06, -0.083, 0.089], [s * 0.045, -0.031, 0.14], 0.014, 0.002)
    rod(jaw, scar, [s * 0.076, -0.009, 0.071], [s * 0.048, -0.097, 0.091], 0.019, 0.018)
    rod(jaw, steel, [s * 0.051, -0.093, 0.084], [s * 0.035, -0.102, 0.094], 0.016)
  }
  oval(jaw, 0xa33f49, 0, -0.063, 0.105, 0.032, 0.015, 0.028, 9)
  oval(jaw, scar, 0, -0.093, 0.101, 0.049, 0.027, 0.036, 9)
  for (let i = -2; i <= 2; i++) {
    const x = 0.013 * i
    rod(jaw, bone, [x, -0.089, 0.131], [x, -0.068 + sin(i * 8) * 0.007, 0.126], 0.007, 0.002, 5)
  }
  rod(jaw, plate, [-0.044, -0.102, 0.088], [0.044, -0.102, 0.088], 0.019, 0.019, 7)
  for (let i = 0; i < 6; i++) {
    const x = -0.076 + 0.03 * i
    rod(head, gore, [x, 0.063, 0.12 - x * x * 5.5], [x * 0.87, 0.138, 0.077 - x * x * 6], 0.006, 0.002)
  }
}

export function wardenLimbs({ s, thigh, shin, foot, upper, lower, hand, loft, oval, rod, patch, rnd }) {
  oval(thigh, plate, 0, -0.376, 0.11, 0.116, 0.131, 0.062, 9)
  oval(thigh, steel, 0, -0.369, 0.14, 0.081, 0.099, 0.041, 8)
  oval(shin, plate, 0, -0.162, 0.084, 0.096, 0.173, 0.063, 8)
  loft(
    shin,
    seam,
    [
      [-0.265, 0.129, 0.135, 0, -0.005],
      [-0.217, 0.13, 0.136, 0, -0.005],
    ],
    12,
  )
  loft(
    shin,
    orange,
    [
      [-0.256, 0.131, 0.139, 0, -0.005],
      [-0.237, 0.133, 0.14, 0, -0.005],
    ],
    12,
  )
  oval(foot, plate, 0, -0.016, 0.137, 0.109, 0.062, 0.084, 8)
  if (s < 0) {
    // The swollen arm broke the restraints. Vascular tissue spills through
    // the ripped sleeve and wraps around a crest of uneven bone fragments.
    oval(upper, muscle, -0.017, -0.029, 0.007, 0.144, 0.15, 0.142, 13)
    oval(upper, scar, -0.025, -0.16, 0.015, 0.106, 0.135, 0.102, 10)
    oval(lower, muscle, -0.021, -0.084, 0.013, 0.112, 0.162, 0.116, 12)
    for (const [j, h] of [
      [upper, 0.108],
      [lower, -0.008],
    ]) {
      for (let i = 0; i < 5; i++) {
        const t = i * 0.3 + 0.28,
          x = -sin(t) * 0.118,
          y = h + cos(t) * 0.13 - 0.132
        const a = [x, y, 0.024],
          b = [x * 1.39, y + 0.053, 0.02],
          c = [x * 1.8, y + 0.09 + rnd() * 0.102, -0.013]
        oval(j, gore, x, y, 0.024, 0.046, 0.059, 0.052)
        rod(j, scar, a, b, 0.047, 0.03)
        rod(j, bone, b, c, 0.03, 0.002)
      }
      for (let i = 0; i < 12; i++) {
        const x = -0.113 + rnd() * 0.176,
          y = h - rnd() * 0.173,
          z = 0.099 + 0.017 * rnd() - 4.5 * x * x - 1.3 * (y + 0.054) ** 2,
          r = 0.011 + rnd() * 0.024
        oval(j, i % 3 === 0 ? gore : scar, x, y, z, r, r * 1.23, r)
        if (i % 3 === 0) oval(j, orange, x, y, z + r * 0.94, r * 0.56, r * 0.61, r * 0.5)
      }
      for (let i = 0; i < 6; i++) {
        const x = -0.108 + i * 0.032
        rod(
          j,
          i % 2 ? scar : gore,
          [x, h - 0.034, 0.106 - 4 * x * x],
          [x * 0.58, h - 0.206, 0.063],
          0.008,
          0.003,
        )
      }
    }
  } else {
    // Black, amber and cream hazard stripes on the intact pauldron.
    loft(
      upper,
      plate,
      [
        [-0.165, 0.13, 0.14],
        [-0.114, 0.162, 0.171],
        [0.008, 0.179, 0.18],
        [0.082, 0.151, 0.136],
        [0.122, 0.092, 0.089],
      ],
      12,
    )
    loft(
      upper,
      orange,
      [
        [-0.115, 0.169, 0.18],
        [0.006, 0.182, 0.193],
        [0.023, 0.177, 0.189],
      ],
      12,
    )
    loft(
      upper,
      stripe,
      [
        [0.026, 0.18, 0.178],
        [0.046, 0.174, 0.168],
      ],
      12,
    )
    for (let i = 0; i < 4; i++) {
      const x = -0.138 + i * 0.065
      const z = (x) => 0.199 - 3 * x * x
      patch(upper, seam, [
        [x, -0.11, z(x)],
        [x + 0.03, -0.11, z(x + 0.03)],
        [x + 0.089, 0.02, z(x + 0.089)],
        [x + 0.06, 0.02, z(x + 0.06)],
      ])
    }
    for (let i = 0; i < 3; i++) {
      const y = -0.195 + i * 0.065
      loft(
        lower,
        plate,
        [
          [y, 0.099, 0.102],
          [y + 0.052, 0.112, 0.109],
          [y + 0.08, 0.101, 0.099],
        ],
        10,
      )
      oval(lower, steel, 0.038, y + 0.041, 0.098, 0.011, 0.011, 0.011)
    }
  }
  // Oversized locking cuffs and exposed hooked knuckles.
  loft(
    lower,
    seam,
    [
      [-0.267, 0.092, 0.089],
      [-0.211, 0.094, 0.093],
    ],
    11,
  )
  for (const y of [-0.267, -0.216])
    loft(
      lower,
      steel,
      [
        [y, 0.095, 0.096],
        [y + 0.01, 0.095, 0.097],
      ],
      11,
    )
  oval(lower, steel, s * 0.031, -0.235, 0.092, 0.018, 0.019, 0.012)
  oval(hand, scar, 0, -0.054, 0, 0.059, 0.077, 0.045, 9)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.026
    const tip = [x * 1.33, -0.173 + Math.abs(x) * 0.56, 0.013]
    oval(hand, muscle, x, -0.087, -0.02, 0.016, 0.031, 0.025)
    rod(hand, scar, [x, -0.089, 0], tip, 0.015, 0.012)
    rod(hand, bone, tip, [tip[0], tip[1] - 0.039, 0.041], 0.013, 0.002)
  }
}
