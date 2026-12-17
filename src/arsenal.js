import * as T from 'three'

// Times are in seconds. Spread is the radius of the shot cone at one metre.
export const guns = [
  {
    id: 'pistol',
    model: 'M9',
    name: 'Pistol',
    mag: 15,
    reserve: 75,
    supply: 30,
    damage: 40,
    delay: 0.214,
    reload: 1.39,
    kick: 0.039,
    shake: 0.013,
    reticle: 7,
    zoom: 15,
  },
  {
    id: 'shotgun',
    model: 'M12',
    name: 'Shotgun',
    mag: 6,
    reserve: 20,
    supply: 8,
    damage: 23,
    delay: 0.85,
    reload: 2.17,
    kick: 0.082,
    shake: 0.033,
    reticle: 18,
    zoom: 15,
    pellets: 9,
    hip: 0.091,
    ads: 0.051,
  },
  {
    id: 'rifle',
    model: 'VX-4',
    name: 'Assault rifle',
    mag: 30,
    reserve: 120,
    supply: 60,
    damage: 37,
    delay: 0.1,
    reload: 1.72,
    kick: 0.024,
    shake: 0.009,
    reticle: 7,
    zoom: 20,
    hip: 0.015,
    ads: 0.002,
  },
  {
    id: 'minigun',
    model: 'M134',
    name: 'Minigun',
    mag: 150,
    reserve: 150,
    supply: 100,
    damage: 24,
    delay: 1 / 18,
    reload: 3.1,
    kick: 0.019,
    shake: 0.012,
    reticle: 14,
    zoom: 8,
    hip: 0.051,
    ads: 0.024,
  },
  {
    id: 'railgun',
    model: 'ARC-9',
    name: 'Railgun',
    mag: 5,
    reserve: 10,
    supply: 4,
    damage: 280,
    delay: 1.25,
    reload: 2.4,
    kick: 0.067,
    shake: 0.025,
    reticle: 5,
    zoom: 27,
    pierce: true,
  },
]
export const MINIGUN = guns.findIndex((g) => g.id === 'minigun')
const V = T.Vector3
const center = new V(),
  delta = new V(),
  forward = new V(),
  right = new V(),
  up = new V(),
  dir = new V(),
  impact = new V()
const sphereHit = (origin, point, radius) => {
  delta.subVectors(point, origin)
  const t = delta.dot(dir),
    d = radius * radius - delta.lengthSq() + t * t
  return t < 0 || d < 0 ? Infinity : Math.max(0, t - Math.sqrt(d))
}

// Resolve a single hit per creature even when a beam passes through multiple limbs.
function trace(run, gun, origin, first) {
  const max = gun.pellets ? 29 : 85
  const wall = run.map.hit(origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, max)
  let nearest = wall,
    victim = null,
    headshot = false
  const assist = run.input.touch ? 0.08 : 0
  for (const m of run.pool) {
    if (!m.active || m.dead) continue
    const p = m.root.position,
      heavy = m.kind === 'brute'
    const { head, hitZones } = m.root.userData
    const eye = head.getWorldPosition(center)
    let hit = sphereHit(origin, eye, (hitZones ? 0.43 : heavy ? 0.235 : 0.205) + assist),
      isHead = true
    if (hitZones) {
      for (const zone of hitZones) {
        const d = sphereHit(origin, zone.node.getWorldPosition(center), zone.radius + assist)
        if (d < hit) {
          hit = d
          isHead = false
        }
      }
    } else {
      const hx = eye.x,
        hz = eye.z
      for (let i = 0; i < 3; i++) {
        const a = 0.15 + i * 0.29
        center.set(p.x + (hx - p.x) * a, p.y + 0.34 + i * 0.425, p.z + (hz - p.z) * a)
        const d = sphereHit(origin, center, (heavy ? 0.37 : 0.315) + assist)
        if (d < hit) {
          hit = d
          isHead = false
        }
      }
    }
    if (hit >= nearest) continue
    if (gun.pierce) {
      run.damage(m, gun.damage * (isHead ? 3 : 1), isHead, impact.copy(origin).addScaledVector(dir, hit))
    } else {
      nearest = hit
      victim = m
      headshot = isHead
    }
  }
  impact.copy(origin).addScaledVector(dir, nearest)
  if (victim) run.damage(victim, gun.damage * (headshot ? 3 : 1), headshot, impact)
  else if (first && nearest < max) run.fx.burst(impact, false)
  if (
    gun.pierce ||
    (gun.id === 'minigun' && run.ammo[run.gun] % 2 === 0) ||
    (gun.id === 'rifle' && run.ammo[run.gun] % 3 === 0)
  )
    run.traces.fire(run.weaponModel, impact, gun.pierce)
}

export function shoot(run) {
  const k = run.gun,
    g = guns[k],
    cam = run.camera
  if (!run.ammo[k]) {
    if (run.reserve[k]) run.reload()
    else {
      run.play('empty')
      run.cooldown = 0.48
    }
    return
  }
  run.play(g.id)
  run.ammo[k]--
  run.cooldown = g.delay
  run.flash = 1
  run.shake = g.shake
  run.recoil = 1
  run.pump = g.pellets ? 0.25 : 0
  run.flare.color.set(g.pierce ? 0x47ecff : 0xffa148)
  cam.getWorldDirection(forward)
  right.set(1, 0, 0).applyQuaternion(cam.quaternion)
  up.set(0, 1, 0).applyQuaternion(cam.quaternion)
  for (const m of run.pool)
    if (m.active && !m.dead && m.root.position.distanceToSquared(cam.position) < 29 * 29) m.awake = true
  for (let j = 0; j < (g.pellets || 1); j++) {
    dir.copy(forward)
    if (g.hip && (!g.pellets || j > 0)) {
      const a = Math.random() * Math.PI * 2,
        r = Math.sqrt(Math.random()) * (g.hip + (g.ads - g.hip) * run.aim)
      dir
        .addScaledVector(right, Math.cos(a) * r)
        .addScaledVector(up, Math.sin(a) * r)
        .normalize()
    }
    trace(run, g, cam.position, j === 0)
  }
}

// Fixed pool of world-space light trails. Piercing beams linger as the view moves.
export function trails(scene) {
  const shape = new T.CylinderGeometry(1, 1, 1, 6, 1, true)
  shape.rotateX(Math.PI / 2)
  const list = Array.from({ length: 5 }, () => {
    const group = new T.Group()
    for (let j = 0; j < 2; j++) {
      const mesh = new T.Mesh(
        shape,
        new T.MeshBasicMaterial({
          transparent: true,
          depthWrite: false,
          blending: T.AdditiveBlending,
          fog: false,
        }),
      )
      group.add(mesh)
    }
    group.visible = false
    scene.add(group)
    return group
  })
  let cursor = 0
  const from = new V()
  return {
    clear() {
      for (const g of list) g.visible = false
    },
    fire(weapon, to, beam) {
      const g = list[cursor++ % list.length]
      weapon.muzzlePosition(from)
      const len = from.distanceTo(to)
      if (len < 0.6) return
      const span = beam ? len : Math.min(len * 0.6, 6)
      g.visible = true
      g.position.lerpVectors(from, to, beam ? 0.5 : Math.min(0.76, 0.29 + (span * 0.5) / len))
      g.lookAt(to)
      g.userData.time = 1
      g.userData.ttl = beam ? 0.29 : 0.067
      for (let j = 0; j < 2; j++) {
        const m = g.children[j],
          r = (beam ? 0.019 : 0.007) * (j ? 4 : 1)
        m.scale.set(r, r, span)
        m.material.color.set(beam ? (j ? 0x00cdff : 0xafffff) : j ? 0xf78527 : 0xffdb8f)
      }
    },
    update(dt) {
      for (const g of list)
        if (g.visible) {
          const t = (g.userData.time -= dt / g.userData.ttl)
          if (t <= 0) g.visible = false
          else {
            g.children[0].material.opacity = t
            g.children[1].material.opacity = 0.19 * t * t
          }
        }
    },
  }
}
