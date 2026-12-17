import * as T from 'three'
import { Streets } from './nav.js'
import { $ } from './input.js'

const bodyRadius = 0.72,
  dir = new T.Vector3(),
  origin = new T.Vector3()
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// The two circles converge at impact. The centre stays fixed once the wind-up
// begins, so the player can evade even while the Warden is lunging.
function groundRing(scene, inner, color) {
  const m = new T.Mesh(
    new T.RingGeometry(inner, 1, 80),
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  )
  m.rotation.x = -Math.PI / 2
  m.visible = false
  scene.add(m)
  return m
}
export class Encounter {
  constructor(run) {
    this.run = run
    this.nav = new Streets()
    this.nav.rects = run.map.rects
    this.nav.build(0.81)
    this.target = new T.Vector3()
    this.warning = groundRing(run.scene, 0.96, 0xff3614)
    this.area = groundRing(run.scene, 0, 0xff1807)
    this.pulse = groundRing(run.scene, 0.84, 0xffb44e)
    this.push = new T.Vector3()
    this.reset()
  }
  reset() {
    this.enemy = null
    this.killedAt = null
    this.trail = 1
    this.push.set(0, 0, 0)
    this.warning.visible = this.pulse.visible = this.area.visible = false
    $('boss').hidden = true
  }
  start(x, z) {
    const w = this.run
    this.enemy = w.spawn(x, z, 'warden')
    const hp = [3200, 4800, 6800][w.level]
    Object.assign(this.enemy, { maxHP: hp, hp, awake: true, enraged: false, groan: 5, hit: 0 })
    this.animTime = this.enemy.offset
    w.play('warden')
    w.strike = 0.85
    $('boss').hidden = false
    $('boss').classList.remove('furious', 'attacking')
    if (!w.duel) w.message('The Warden is closing in', 2.5)
  }
  defeated() {
    this.killedAt = this.run.t
    this.warning.visible = this.pulse.visible = this.area.visible = false
    this.push.set(0, 0, 0)
    this.run.play('slam', 0, 0.72)
    this.run.message('Warden down  +1,000', 2)
    this.run.shake = 0.021
  }
  windUp(z, v, p, d) {
    const leap = z.enraged && d > 4
    this.radius = z.enraged ? 3.25 : 2.8
    this.target
      .copy(p)
      .sub(v)
      .setY(0)
      .normalize()
      .multiplyScalar(leap ? d : 1.82)
      .add(v)
    this.target.y = Math.abs(this.target.x) > 7 && Math.abs(this.target.z) > 6.8 ? 0.18 : 0.05
    this.lunge = leap ? d - 1.82 : 0
    this.travel = 0
    z.root.rotation.y = Math.atan2(p.x - v.x, p.z - v.z)
    z.attack = 0.001
    z.damaged = false
    this.run.play('warning')
    this.warning.position.copy(this.target)
    this.area.position.copy(this.target)
    this.area.scale.setScalar(this.radius)
    this.pulse.position.copy(this.target)
    this.warning.scale.setScalar(this.radius)
    this.warning.visible = this.pulse.visible = this.area.visible = true
  }
  strike(z, v, p) {
    const w = this.run
    this.warning.visible = this.area.visible = false
    z.damaged = true
    w.play('slam')
    w.shake = Math.max(w.shake, 0.052 * Math.max(0, 1 - distance(v, p) / 13))
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3
      w.fx.burst(origin.copy(this.target).addScaledVector(dir.set(Math.cos(a), 0, Math.sin(a)), 1.45), false)
    }
    if (distance(this.target, p) < this.radius && w.map.line(v.x, v.z, p.x, p.z, 0)) {
      this.push.copy(p).sub(v).setY(0).normalize().multiplyScalar(12)
      w.hurtPlayer(z.enraged ? 46 : 36, v)
    }
  }
  step(dt) {
    const w = this.run,
      z = this.enemy,
      p = w.player,
      v = z.root.position
    const d = distance(v, p)
    if (!z.enraged && z.hp <= z.maxHP * 0.5) {
      z.enraged = true
      z.groan = 4.5
      w.play('warden')
      w.strike = 0.7
      w.message('Enraged · Watch for lunges', 1.55)
    }
    z.cool = Math.max(0, z.cool - dt)
    z.hit = Math.max(0, z.hit - 5 * dt)
    z.groan -= dt
    if (z.groan <= 0 && d < 16 && !z.attack) {
      w.play('roar', 0, 0.6)
      z.groan = 5 + Math.random() * 3
    }
    if (
      !z.attack &&
      !z.cool &&
      d < (z.enraged ? 7.6 : 3.85) &&
      w.map.line(v.x, v.z, p.x, p.z, d > 4 ? bodyRadius : 0)
    ) {
      this.windUp(z, v, p, d)
    }
    let walking = false
    if (z.attack) {
      z.attack += (dt * 0.65) / 0.9
      const t = Math.min(1, z.attack / 0.65)
      if (this.lunge && t > 0.46 && !z.damaged) {
        const step = this.lunge * ((t - 0.46) / 0.54) ** 2 - this.travel
        this.nav.slide(v, Math.sin(z.root.rotation.y) * step, Math.cos(z.root.rotation.y) * step, bodyRadius)
        this.travel += step
      }
      if (t >= 1 && !z.damaged) this.strike(z, v, p)
      if (!z.damaged) {
        this.warning.material.opacity = 0.72 + Math.sin(18 * t) * 0.21
        this.area.material.opacity = 0.09 + 0.16 * t * t
        this.pulse.scale.setScalar(this.radius * t)
        this.pulse.material.opacity = 0.54
      } else {
        const wave = (z.attack - 0.65) / 0.35
        this.pulse.scale.setScalar(this.radius * (1 + wave * 0.55))
        this.pulse.material.opacity = Math.max(0, 1 - wave) * 0.84
      }
      if (z.attack >= 1) {
        this.pulse.visible = false
        z.attack = 0
        z.cool = z.enraged ? 1.08 : 1.65
      }
    } else {
      this.nav.rebuild(p)
      this.nav.steer(v, p, dir, bodyRadius).normalize()
      const turn = Math.atan2(dir.x, dir.z) - z.root.rotation.y
      z.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 6)
      walking = d > 2.2 && dir.lengthSq() > 0
      if (walking) {
        const step = dt * (z.enraged ? 3.85 : 2.12) * [0.85, 1, 1.11][w.level]
        this.nav.slide(v, dir.x * step, dir.z * step, bodyRadius)
      }
    }
    if (d < 1.85) {
      dir
        .subVectors(p, v)
        .setY(0)
        .normalize()
        .multiplyScalar(1.85 - d)
      w.map.slide(p, dir.x, dir.z)
    }
    if (this.push.lengthSq() > 0.01) {
      w.map.slide(p, this.push.x * dt, this.push.z * dt)
      this.push.multiplyScalar(Math.exp(-6 * dt))
    }
    v.y = Math.abs(v.x) > 7 && Math.abs(v.z) > 6.8 ? 0.12 : 0
    z.walk += (Number(walking) - z.walk) * Math.min(1, dt * 8)
    this.animTime += dt * (1 + (z.enraged ? 0.6 : 0) * z.walk)
    z.pose(this.animTime, z.walk, z.attack, z.hit * 0.23, 0, z.enraged)
  }
  hud(dt) {
    const z = this.enemy,
      w = this.run
    if (!z) return
    if (z.dead && w.t - this.killedAt > 1.15) {
      $('boss').hidden = true
      return
    }
    const p = w.player,
      v = z.root.position,
      fraction = Math.max(0, z.hp / z.maxHP)
    this.trail = Math.max(fraction, this.trail - dt * 0.24)
    const dirAngle = Math.atan2(v.x - p.x, p.z - v.z) + w.yaw
    const attack = !!z.attack && !z.damaged && !z.dead
    const inDanger = attack && distance(this.target, p) < this.radius
    $('boss').classList.toggle('furious', z.enraged)
    $('boss').classList.toggle('attacking', inDanger)
    $('bossHP').style.transform = 'scaleX(' + fraction + ')'
    $('bossTrail').style.transform = 'scaleX(' + this.trail + ')'
    $('bossCount').textContent = Math.max(0, z.hp) + ' / ' + z.maxHP
    $('bossState').textContent = z.dead
      ? 'DOWN'
      : inDanger
        ? 'DODGE!'
        : attack
          ? 'SLAM'
          : z.enraged
            ? 'ENRAGED'
            : ''
    $('bossDirection').style.transform = 'rotate(' + dirAngle + 'rad)'
    $('bossRange').textContent = Math.round(distance(v, p)) + ' m'
  }
}
