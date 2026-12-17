import * as T from 'three'
import { guns, MINIGUN, shoot, trails } from './arsenal.js'
import { Encounter } from './encounter.js'
import { weather } from './weather.js'
import { makeInfected } from './infected.js'
import { makeWeapon } from './weapon.js'
import { district, missions } from './street.js'
import { $ } from './input.js'

const V = T.Vector3,
  PI = Math.PI,
  rand = Math.random
const clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
  dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const point = new V(),
  dir = new V(),
  delta = new V()
export const clock = (s) =>
  [Math.floor(s / 60), Math.floor(s % 60)].map((n) => String(n).padStart(2, '0')).join(':')
function txt(id, t) {
  let el = $(id)
  if (el.textContent !== String(t)) el.textContent = t
}
function particles(scene) {
  const colors = new Float32Array(180 * 3),
    positions = new Float32Array(180 * 3),
    geo = new T.BufferGeometry()
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  geo.setAttribute('position', new T.BufferAttribute(positions, 3))
  let puff = new T.Points(geo, new T.PointsMaterial({ vertexColors: true, size: 0.048 }))
  puff.frustumCulled = false
  scene.add(puff)
  const pieces = Array.from({ length: 180 }, () => ({ life: 0, dx: 0, dy: 0, dz: 0 }))
  let cur = 0
  positions.fill(-100)
  const blood = new T.Color('#a31209').convertSRGBToLinear(),
    spark = new T.Color('#ffbc6a').convertSRGBToLinear()
  return {
    burst(pos, red) {
      for (let i = 0; i < 12; i++) {
        const o = pieces[cur]
        o.life = 0.15 + rand() * 0.27
        o.dx = rand() * 5 - 2.5
        o.dy = rand() * 4
        o.dz = rand() * 5 - 2.5
        pos.toArray(positions, cur * 3)
        ;(red ? blood : spark).toArray(colors, cur * 3)
        cur = (cur + 1) % pieces.length
      }
      geo.attributes.color.needsUpdate = true
    },
    update(dt) {
      for (let i = 0; i < pieces.length; i++) {
        let p = pieces[i],
          j = i * 3
        if (p.life <= 0) {
          positions[j + 1] = -100
          continue
        }
        p.life -= dt
        p.dy -= dt * 14
        positions[j] += dt * p.dx
        positions[j + 1] += dt * p.dy
        positions[j + 2] += dt * p.dz
      }
      geo.attributes.position.needsUpdate = true
    },
  }
}
export class Run {
  constructor(input, sound, settings, end) {
    this.input = input
    this.sound = sound
    this.settings = settings
    this.end = end
    const scene = (this.scene = new T.Scene())
    const cam = (this.camera = new T.PerspectiveCamera(68, innerWidth / innerHeight, 0.028, 185))
    scene.add(cam)
    scene.fog = new T.FogExp2(0x293f4b, 0.027)
    this.ambient = new T.HemisphereLight(0x92bbd1, 0x586069, 0.85)
    scene.add(this.ambient)
    this.moon = new T.DirectionalLight(0xbedfff, 0.65)
    this.moon.position.set(-19, 31, -32)
    scene.add(this.moon)
    this.torch = new T.SpotLight(0xeaf4ff, 2.6, 34, 0.43, 0.72, 1.6)
    this.torch.position.set(0.13, -0.08, -0.29)
    this.torch.target.position.set(0, 0, -14)
    cam.add(this.torch, this.torch.target)
    this.flare = new T.PointLight(0xffa148, 0, 8, 1.7)
    this.flare.position.set(0.18, -0.11, -0.72)
    cam.add(this.flare)
    this.police = new T.PointLight(0x2090ff, 2.7, 10, 1)
    this.police.position.set(5.3, 2.2, 8)
    scene.add(this.police)
    this.city = district(scene)
    this.weaponModel = makeWeapon(cam)
    this.fx = particles(scene)
    this.rain = weather(scene)
    this.map = this.city.map
    this.traces = trails(scene)
    this.boss = new Encounter(this)
    this.pool = []
    this.stepClock = 0
    this.walkClock = 0
    this.ended = true
    this.player = new V()
  }
  reset(duel = false) {
    this.duel = duel
    this.boss.reset()
    this.traces.clear()
    this.sound.motor(0)
    this.flare.color.set(0xffa148)
    for (const z of this.pool) {
      z.root.visible = false
      z.active = false
    }
    this.input.clear()
    this.ended = false
    this.thunderIn = 0
    this.pump = 0
    this.walkClock = 0
    this.player.set(0, 0, 25)
    Object.assign(this, {
      yaw: 0,
      pitch: duel ? 0.034 : -0.032,
      t: 0,
      stage: 0,
      life: 100,
      stamina: 1,
      exhausted: false,
      hpKits: 2,
      gun: duel ? MINIGUN : 0,
      spin: 0,
      beltTime: 4,
      bossArrival: 0,
      reloading: 0,
      cooldown: 0,
      jump: 0,
      jumpVelocity: 0,
      melee: 0,
      kills: 0,
      headshots: 0,
      hold: 0,
      aim: 0,
      recoil: 0,
      flash: 0,
      shake: 0,
      hurt: 0,
      stepClock: 0,
      ammo: guns.map((g) => g.mag),
      reserve: guns.map((g) => g.reserve),
      caps: guns.map((g) => g.mag),
      torchOn: true,
      move: 0,
      sprint: 0,
      noticeLeft: 0,
      hitTextLeft: 0,
      strike: 0,
      nextThunder: 6,
      hitFlash: 0,
      swayX: 0,
      swayY: 0,
      spawnIn: 5.2,
      grace: 0,
      ready: false,
    })
    this.level = +this.settings.difficulty
    this.map.rebuild(this.player)
    for (const p of this.city.pickups) p.g.visible = p.sp.visible = true
    if (duel) this.boss.start(0, 11)
    else
      for (const [x, z, k] of [
        [0.35, 12, 'walker'],
        [-4, 3, 'walker'],
        [7.6, -2, 'walker'],
        [-1, -14, 'walker'],
        [-8, -27, 'runner'],
        [18, -2, 'walker'],
        [-24, 0, 'walker'],
      ])
        this.spawn(x, z, k)
    this.camera.position.set(0, 1.64, 25)
    this.camera.rotation.set(this.pitch, 0, 0, 'YXZ')
    this.weaponModel.update({ alive: false })
    this.stageInfo()
    if (duel) this.message(this.input.touch ? 'Hold the trigger to spin up' : 'Hold LMB to spin up', 2.3)
    else {
      this.message('Find the pharmacy', 2.2)
      this.sound.play('radio')
    }
    this.showBelt()
    this.boss.hud(0)
    this.hud()
  }
  play(name, pan = 0, gain = 1) {
    this.sound.play(name, pan, gain)
  }
  message(t, d = 2) {
    txt('message', t)
    this.noticeLeft = d
  }
  event(t, d = 1) {
    txt('event', t)
    this.hitTextLeft = d
  }
  showBelt() {
    this.beltTime = 3.4
    Array.from($('belt').children).forEach((el, n) => el.classList.toggle('selected', n === this.gun))
  }
  resupply() {
    guns.forEach((g, i) => {
      this.reserve[i] += g.supply
    })
  }
  stageInfo() {
    if (this.duel) {
      txt('step', 'BOSS FIGHT')
      txt('objective', 'Kill the Warden')
      txt('subtask', 'Evade the red circle')
      $('progress').hidden = true
      return
    }
    const a = missions[this.stage]
    txt('objective', a.title)
    txt('subtask', a.where)
    txt('step', this.stage === 4 ? 'EXIT OPEN' : 'OBJECTIVE 0' + (this.stage + 1) + ' / 04')
    $('progress').hidden = this.stage !== 3
    this.ready = false
  }
  spawn(x, z, kind) {
    let mob = this.pool.find((m) => m.kind === kind && !m.active)
    if (!mob) {
      const match = this.pool.filter((m) => m.kind === kind)
      if (match.length >= (kind === 'walker' ? 10 : kind === 'runner' ? 6 : 3)) return false
      mob = makeInfected(kind, this.pool.length + 1)
      const shadow = new T.Sprite(
        new T.SpriteMaterial({
          map: this.city.spritemap,
          color: 0x030506,
          opacity: 0.85,
          depthWrite: false,
          transparent: true,
        }),
      )
      shadow.scale.set(kind === 'warden' ? 3.9 : 1.85, kind === 'warden' ? 0.65 : 0.32, 1)
      shadow.position.y = 0.075
      mob.root.add(shadow)
      this.scene.add(mob.root)
      this.pool.push(mob)
    }
    const fast = kind === 'runner',
      heavy = kind === 'brute'
    Object.assign(mob, {
      kind,
      active: true,
      dead: 0,
      attack: 0,
      damaged: false,
      hit: 0,
      cool: 0,
      groan: rand() * 6,
      hp: heavy ? 225 : fast ? 78 : 100,
      speed: (heavy ? 1.29 : fast ? 3.22 : 1.53) * (0.95 + 0.14 * rand()) * [0.83, 1, 1.1][this.level],
      aggression: 0,
      offset: rand() * 40,
      walk: 0,
      awake: this.stage > 0 || dist({ x, z }, this.player) < 16,
    })
    mob.root.position.set(x, 0, z)
    mob.root.visible = true
    mob.root.rotation.y = Math.atan2(this.player.x - x, this.player.z - z)
    mob.pose(0, 0, 0, 0, 0)
    return mob
  }
  spawnWave() {
    const live = this.pool.filter((z) => z.active && !z.dead).length,
      max = [7, 10, 13][this.level]
    if (live >= max) return
    const type = rand()
    const kind =
      type < 0.14 && this.stage >= 2
        ? 'brute'
        : type < 0.35 + this.stage * 0.06 && this.t > 9
          ? 'runner'
          : 'walker'
    for (let j = 0; j < 55; j++) {
      const a = rand() * PI * 2,
        r = 13 + rand() * 12,
        x = this.player.x + r * Math.sin(a),
        z = this.player.z + r * Math.cos(a)
      if (!this.map.can(x, z, 0.65) || this.map.field[this.map.index(x, z)] > 34) continue
      if (j < 28 && this.map.line(x, z, this.player.x, this.player.z) && Math.cos(a - this.yaw) < -0.38)
        continue
      if (this.pool.some((m) => m.active && dist(m.root.position, { x, z }) < 1.3)) continue
      if (this.spawn(x, z, kind)) {
        if (kind === 'brute') this.play('roar')
        return
      }
    }
  }
  hurtPlayer(amount, source) {
    if (this.grace > 0) return
    this.life = Math.max(0, this.life - Math.round(amount * [0.68, 1, 1.35][this.level]))
    this.incoming = Math.atan2(source.x - this.player.x, this.player.z - source.z)
    this.grace = 0.55
    this.hurt = 1
    this.shake = 0.04
    this.play('hurt')
    if (this.life <= 0) this.finish(false)
  }
  finish(win) {
    if (this.ended) return
    this.ended = true
    this.play(win ? 'win' : 'lose')
    this.end(win)
  }
  damage(z, amount, head, p) {
    z.hp = Math.max(0, z.hp - amount)
    z.hit = 1
    z.awake = true
    this.fx.burst(p, true)
    this.play('impact', 0, 0.75)
    this.hitFlash = 0.15
    if (z.hp <= 0) {
      z.dead = 0.001
      this.kills++
      if (head) this.headshots++
      $('hit').style.color = '#ff4c32'
      if (z === this.boss.enemy) {
        this.boss.defeated()
        return
      }
      this.event(head ? 'HEADSHOT  +150' : 'INFECTED DOWN  +100', 0.74)
    } else $('hit').style.color = head ? '#ffc25d' : '#fff'
  }
  reload() {
    if (this.melee || this.reloading || this.ammo[this.gun] >= this.caps[this.gun] || !this.reserve[this.gun])
      return
    this.play('reload')
    this.reloadTime = guns[this.gun].reload
    this.reloading = this.reloadTime
  }
  actions(dt) {
    const i = this.input
    if (i.take('KeyF')) {
      this.torchOn = !this.torchOn
      this.play('click')
    }
    if (i.take('KeyG')) {
      if (this.life === 100) this.event('HEALTH FULL')
      else if (this.hpKits) {
        this.hpKits--
        const healed = Math.min(55, 100 - this.life)
        this.life += healed
        this.play('pickup')
        this.event('BANDAGED  +' + healed + ' HP')
      } else this.event('NO MEDKITS')
    }
    let choice = this.gun
    if (i.take('KeyQ')) choice = (choice + 1) % guns.length
    if (i.take('Previous')) choice = (choice + guns.length - 1) % guns.length
    for (let j = 0; j < guns.length; j++) if (i.take('Digit' + (j + 1))) choice = j
    if (choice !== this.gun && !this.melee) {
      this.gun = choice
      this.reloading = this.spin = this.flash = this.recoil = 0
      this.cooldown = 0.29
      this.play('pump')
      this.pump = 0
      this.showBelt()
    }
    const carry = this.cooldown > 0 ? Math.max(0, dt - this.cooldown) : 0
    this.cooldown = Math.max(0, this.cooldown - dt)
    if (this.pump > 0 && (this.pump -= dt) <= 0) this.play('pump')
    if (i.take('KeyV') && !this.melee) {
      this.reloading = 0
      this.melee = 0.64
      this.play('swing')
    }
    if (this.melee > 0) {
      const prev = this.melee
      this.melee = Math.max(0, this.melee - dt)
      if (prev > 0.39 && this.melee <= 0.39) {
        this.camera.getWorldDirection(dir)
        for (const z of this.pool)
          if (z.active && !z.dead) {
            const p = z.root.position,
              d = dist(p, this.player)
            if (d > 2.32 || !this.map.line(p.x, p.z, this.player.x, this.player.z, 0)) continue
            delta.subVectors(p, this.player).normalize()
            if (delta.dot(dir) < 0.35 && d > 1) continue
            this.damage(z, 60, false, point.copy(p).setY(1.2))
            if (z === this.boss.enemy) continue
            z.attack = 0
            z.cool = 0.44
            for (let n = 0; n < 5; n++) this.map.slide(p, 0.12 * delta.x, 0.12 * delta.z, 0.31)
          }
      }
    }
    if (i.take('KeyR')) this.reload()
    if (this.reloading > 0) {
      this.reloading = Math.max(0, this.reloading - dt)
      if (!this.reloading) {
        let n = Math.min(this.reserve[this.gun], this.caps[this.gun] - this.ammo[this.gun])
        this.reserve[this.gun] -= n
        this.ammo[this.gun] += n
        this.play('pump')
      }
    }
    const shot = i.take('Shoot')
    const canShoot = !this.reloading && !this.melee
    const rotary = this.gun === MINIGUN
    const drive = canShoot && (i.aim || i.fire || shot) && this.ammo[this.gun] > 0
    this.spin = rotary ? clamp(this.spin + dt * (drive ? 2.35 : -1.8), 0, 1) : 0
    this.sound.motor(this.spin)
    if (
      this.duel &&
      this.t < 2.3 &&
      this.boss.enemy.hp === this.boss.enemy.maxHP &&
      (!rotary || this.spin > 0.4)
    )
      this.noticeLeft = 0
    if (
      (shot || i.fire) &&
      canShoot &&
      !this.cooldown &&
      (!rotary || this.spin >= 0.82 || !this.ammo[this.gun])
    ) {
      shoot(this)
      // Keep automatic fire on tempo across refresh rates, including slow frames.
      if (i.fire && this.gun >= 2 && this.cooldown > 0) {
        this.cooldown -= carry
        if (this.cooldown <= 0 && this.ammo[this.gun] > 0) {
          const late = -this.cooldown
          shoot(this)
          this.cooldown -= late
        }
        this.cooldown = Math.max(0, this.cooldown)
      }
    }
  }
  motion(dt) {
    const i = this.input,
      p = this.player,
      down = i.down
    const x = +down('KeyD') - down('KeyA') + i.mx,
      z = +down('KeyW') - down('KeyS') - i.my
    i.updateLook(dt)
    this.yaw -= i.dx + (+down('ArrowRight') - down('ArrowLeft')) * dt * 2.35
    this.pitch = clamp(this.pitch - i.dy + (+down('ArrowUp') - down('ArrowDown')) * dt * 1.7, -1.34, 1.34)
    // Turn immediately. Only the weapon model settles back after the turn.
    const decay = Math.exp(-14 * dt)
    this.swayX = clamp(this.swayX * decay + i.dx * 4, -1, 1)
    this.swayY = clamp(this.swayY * decay - i.dy * 4, -1, 1)
    i.dx = i.dy = 0
    const active = Math.hypot(x, z),
      run =
        (down('ShiftLeft') || down('ShiftRight') || (i.touch && active > 0.93)) &&
        active &&
        !i.aim &&
        !i.fire &&
        !this.exhausted
    this.stamina = clamp(this.stamina + dt * (run ? -0.165 : 0.115), 0, 1)
    if (!this.stamina) this.exhausted = true
    if (this.stamina > 0.25) this.exhausted = false
    this.aim += (+(i.aim && !this.melee && !this.reloading) - this.aim) * Math.min(1, dt * 13)
    this.sprint += (+!!run - this.sprint) * Math.min(1, dt * 10)
    this.move += (Math.min(active, 1) - this.move) * Math.min(1, dt * 11)
    const pace = ((run ? 6.55 : i.aim ? 2.25 : 3.96) * (1 - 0.28 * this.spin)) / Math.max(1, active)
    let c = Math.cos(this.yaw),
      s = Math.sin(this.yaw)
    const dx = (x * c - z * s) * dt * pace,
      dz = (-x * s - z * c) * dt * pace
    this.map.slide(p, dx, dz)
    if (i.take('Space') && this.jump === 0) {
      this.jumpVelocity = 3.7
    }
    this.jumpVelocity -= dt * 12
    this.jump = Math.max(0, this.jump + this.jumpVelocity * dt)
    if (!this.jump) this.jumpVelocity = 0
    const stride = dt * (run ? 12.8 : 9.2) * this.move
    this.walkClock += stride
    this.stepClock += stride
    if (this.stepClock >= PI && !this.jump) {
      this.stepClock %= PI
      this.play('step', 0, run ? 0.89 : 0.55)
    }
    const bob = Math.sin(this.walkClock * 2) * this.move * 0.018
    const cam = this.camera
    const height = Math.abs(p.x) > 7 && Math.abs(p.z) > 6.8 ? 0.125 : 0
    p.y += (height - p.y) * Math.min(1, dt * 14)
    cam.position.set(p.x, p.y + 1.64 + bob + this.jump, p.z)
    cam.rotation.set(
      this.pitch + this.recoil * guns[this.gun].kick + (rand() - 0.5) * this.shake,
      this.yaw + (rand() - 0.5) * this.shake,
      bob * 0.25,
      'YXZ',
    )
    cam.fov = 68 - this.aim * guns[this.gun].zoom + this.sprint * 4
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }

  enemies(dt) {
    const p = this.player
    this.map.rebuild(p)
    for (const z of this.pool) {
      if (!z.active) continue
      if (z.dead) {
        z.dead += dt
        z.pose(this.t + z.offset, 0, 0, 0, Math.min(1, z.dead * 1.38))
        if (z.dead > 3.25) z.root.position.y -= dt * 1.2
        if (z.dead > 4.25) {
          z.active = z.root.visible = false
        }
        continue
      }
      if (z === this.boss.enemy) {
        this.boss.step(dt)
        if (this.ended) return
        continue
      }
      const v = z.root.position,
        d = dist(v, p),
        heavy = z.kind === 'brute'
      if (!z.awake && (d < 11.5 || (d < 24 && this.map.line(v.x, v.z, p.x, p.z)))) z.awake = true
      z.hit = Math.max(0, z.hit - dt * 4.2)
      z.cool = Math.max(0, z.cool - dt)
      let walking = false
      if (z.awake) {
        z.groan -= dt
        if (z.groan <= 0 && d < 16) {
          this.play(
            heavy ? 'roar' : 'growl',
            clamp(
              ((v.x - p.x) * Math.cos(this.yaw) - (v.z - p.z) * Math.sin(this.yaw)) / (d + 0.1),
              -0.88,
              0.88,
            ),
            Math.max(0.1, 1 - d / 18),
          )
          z.groan = 3 + rand() * 6
        }
        const reach = heavy ? 1.82 : 1.51
        if (!z.cool && !z.attack && d < reach && this.map.line(v.x, v.z, p.x, p.z, 0)) {
          z.attack = 0.001
          z.damaged = false
        }
        if (z.attack) {
          z.attack += dt / (heavy ? 1.02 : 0.78)
          if (z.attack > 0.62 && !z.damaged) {
            z.damaged = true
            if (d < reach + 0.46 && this.map.line(v.x, v.z, p.x, p.z, 0))
              this.hurtPlayer(heavy ? 31 : z.kind === 'runner' ? 13 : 17, v)
            if (this.ended) return
          }
          if (z.attack >= 1) {
            z.attack = 0
            z.cool = 0.64
          }
        }
        this.map.steer(v, p, dir)
        dir.normalize()
        if (d < 2) dir.subVectors(p, v).setY(0).normalize()
        const turn = Math.atan2(dir.x, dir.z) - z.root.rotation.y
        z.root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8)
        walking = d > 1.03 && !z.attack && z.hit < 0.55
        if (walking) this.map.slide(v, dir.x * dt * z.speed, dir.z * dt * z.speed, 0.31)
        for (const o of this.pool)
          if (o.active && !o.dead && o !== z) {
            const a = o.root.position,
              l = dist(v, a),
              want = o === this.boss.enemy ? 1.38 : heavy ? 0.88 : 0.69
            if (l > 0 && l < want)
              this.map.slide(
                v,
                ((v.x - a.x) / l) * (want - l) * dt * 5,
                ((v.z - a.z) / l) * (want - l) * dt * 5,
                0.31,
              )
          }
        if (d < 0.9 && d > 0.0001) {
          const nx = (p.x - v.x) / d,
            nz = (p.z - v.z) / d
          this.map.slide(p, nx * (0.9 - d) * 0.5, nz * (0.9 - d) * 0.5)
          this.map.slide(v, -nx * (0.9 - d) * 0.5, -nz * (0.9 - d) * 0.5, 0.31)
        }
      }
      v.y = Math.abs(v.x) > 7 && Math.abs(v.z) > 6.8 ? 0.12 : 0
      z.walk += (Number(walking) - z.walk) * Math.min(1, 9 * dt)
      z.pose(this.t + z.offset, z.walk, z.attack, z.hit, 0)
    }
    if (this.duel) return
    this.spawnIn -= dt
    if (this.spawnIn < 0) {
      this.spawnWave()
      this.spawnIn =
        [6.3, 4.75, 3.85, 2.25, 3.45][this.stage] * [1.28, 1, 0.75][this.level] * (0.84 + rand() * 0.32)
    }
  }
  mission(dt) {
    const p = this.player,
      i = this.input,
      task = missions[this.stage],
      d = dist(p, task)
    for (const a of this.city.pickups) {
      if (!a.g.visible || dist(a, p) > 1.62) continue
      if (a.type) {
        if (this.hpKits >= 4) continue
        this.hpKits++
        this.event('MEDKIT  +1')
      } else {
        this.resupply()
        this.event('AMMO  +' + guns[this.gun].supply + '  /  ALL WEAPONS')
      }
      this.play('pickup')
      a.sp.visible = a.g.visible = false
    }
    if (this.duel) return
    this.ready = d < 2.75 && this.stage !== 3
    const use = i.take('KeyE')
    if (this.ready && use) {
      if (this.stage === 4) {
        this.finish(true)
        return
      }
      this.play(['pickup', 'power', 'radio'][this.stage])
      this.message(['Sample secured', 'Power restored', 'Signal sent · Hold the zone'][this.stage], 2.3)
      this.stage++
      this.spawnIn = 0.4
      this.stageInfo()
      if (this.stage === 3) {
        this.resupply()
        this.bossArrival = this.t + 5
        this.hpKits = Math.min(4, this.hpKits + 1)
        this.event('RESUPPLIED', 1.65)
        this.play('beacon')
        for (const z of this.pool) if (z.active && !z.dead) z.awake = true
      }
    } else if (this.stage === 3) {
      if (!this.boss.enemy && this.t >= this.bossArrival) this.boss.start(-8, 2)
      if (d <= 9) this.hold = Math.min(35, this.hold + dt)
      txt('objective', this.boss.enemy && !this.boss.enemy.dead ? 'Defeat the Warden' : task.title)
      txt(
        'subtask',
        this.hold >= 35
          ? 'Zone secure  /  Convoy waiting'
          : (d <= 9 ? 'Hold the zone  /  ' : 'Return to the zone  /  ') + Math.ceil(35 - this.hold) + 's',
      )
      $('progress').firstElementChild.style.transform = 'scaleX(' + this.hold / 35 + ')'
      if (this.hold >= 35 && this.boss.enemy?.dead) {
        this.stage++
        this.stageInfo()
        this.message('Convoy ready · Board now', 2.5)
        this.play('siren')
        this.play('beacon')
      }
    }
  }
  hud() {
    const i = this.input,
      cam = this.camera,
      task = missions[this.stage],
      d = dist(this.player, task)
    txt('hp', this.life)
    txt('clock', clock(this.t))
    txt('killCount', this.kills)
    const bar = $('health').firstElementChild
    bar.style.transform = 'scaleX(' + this.life / 100 + ')'
    bar.style.background = this.life < 35 ? '#ff5135' : '#e6f0ea'
    $('endurance').firstElementChild.style.transform = 'scaleX(' + this.stamina + ')'
    txt('items', '[G] MEDKIT ×' + this.hpKits + '    [F] LIGHT ' + (this.torchOn ? 'ON' : 'OFF'))
    $('heal').lastElementChild.textContent = this.hpKits
    $('light').classList.toggle('on', this.torchOn)
    const k = this.gun
    const gun = guns[k]
    txt('gun', k + 1 + '  /  ' + gun.model + '  ·  ' + gun.name.toUpperCase())
    $('belt').classList.toggle('shown', this.beltTime > 0)
    const cycling = gun.pierce && this.cooldown > 0
    const spool = k === MINIGUN && this.spin > 0 && this.spin < 0.82 && (i.aim || i.fire)
    const percent = this.reloading
      ? 1 - this.reloading / this.reloadTime
      : cycling
        ? 1 - this.cooldown / gun.delay
        : this.spin
    $('cycle').hidden = !(this.reloading || cycling || this.spin)
    $('cycle').firstElementChild.style.transform = 'scaleX(' + percent + ')'
    $('cycle').firstElementChild.style.background = gun.pierce ? '#5ef2ff' : '#ffcc61'
    txt('rounds', String(this.ammo[k]).padStart(2, '0'))
    txt('remaining', this.reserve[k])
    const load = this.reloading
      ? 'RELOADING'
      : this.ammo[k]
        ? cycling
          ? 'CHARGING'
          : spool
            ? 'SPINNING UP'
            : k === MINIGUN && this.spin === 0
              ? 'HOLD TO FIRE'
              : ''
        : this.reserve[k]
          ? i.touch
            ? 'RELOAD'
            : '[R] RELOAD'
          : i.touch
            ? 'SWAP WEAPON'
            : '[Q] SWAP WEAPON'
    txt('loading', load)
    $('rounds').style.color = this.ammo[k] < 3 ? '#ff775b' : '#f2f4ec'
    const degrees = ((Math.round((-this.yaw * 180) / PI) % 360) + 360) % 360
    txt(
      'bearing',
      ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW', 'N'][Math.round(degrees / 45)] +
        '  ' +
        String(degrees).padStart(3, '0') +
        '°',
    )
    let marker = $('marker')
    marker.hidden = this.duel || this.ready || (this.stage === 3 && d <= 9)
    if (!marker.hidden) {
      const angle = Math.atan2(task.x - this.player.x, this.player.z - task.z) + this.yaw
      point.set(task.x, this.stage === 3 ? 1.5 : 2.6, task.z).project(cam)
      let x = point.x,
        y = point.y
      const off = Math.cos(angle) < 0 || Math.abs(x) > 0.85 || Math.abs(y) > 0.68
      if (Math.cos(angle) < 0) {
        x = Math.sin(angle) > 0 ? 0.86 : -0.86
        y = 0.06
      }
      x = clamp(x, -0.86, 0.86)
      y = clamp(y, -0.57, 0.56)
      if (Math.abs(x) < 0.15 && Math.abs(y) < 0.19) y = 0.2
      marker.style.left = 50 + 50 * x + '%'
      marker.style.top = 50 - 50 * y + '%'
      marker.lastElementChild.textContent =
        (off && x < 0 ? '◂ ' : '') + Math.ceil(d) + ' m' + (off && x >= 0 ? ' ▸' : '')
    }
    $('action').hidden = $('interact').hidden = !this.ready
    if (this.ready) txt('interact', (i.touch ? 'TAP USE  ·  ' : '[ E ]  ') + task.verb)
    $('crosshair').style.setProperty(
      '--spread',
      gun.reticle + this.recoil * (k === MINIGUN ? 5 : k === 2 ? 9 : 24) + this.move * 2 + 'px',
    )
    $('crosshair').style.opacity =
      this.reloading || this.melee ? '0' : String(1 - this.aim * (k === MINIGUN ? 0.14 : 0.95))
    $('hit').style.opacity = this.hitFlash / 0.15
    $('danger').style.opacity = clamp(this.hurt * 2, 0, 1)
    $('danger').style.transform = 'translate(-50%,-50%) rotate(' + ((this.incoming || 0) + this.yaw) + 'rad)'
    $('hurt').style.opacity = Math.max(
      this.hurt * 0.86,
      this.life < 30 ? 0.22 + 0.07 * Math.sin(this.t * 6) : 0,
    )
    $('message').style.opacity = clamp(this.noticeLeft * 3, 0, 1)
    $('event').style.opacity = clamp(this.hitTextLeft * 4, 0, 1)
    txt(
      'hint',
      this.beltTime > 0.28 && innerWidth > 880
        ? ''
        : this.t < 7 && !this.input.touch
          ? 'WASD  Move    MOUSE  Look    LMB  Fire    RMB  Aim    TAB  Map'
          : this.t < 12
            ? 'WASD  Move    SHIFT  Sprint    R  Reload    1-5  Weapons    V  Bash    E  Use'
            : this.life <= 40 && this.hpKits
              ? 'Press G to heal'
              : '',
    )
  }
  update(dt) {
    if (this.ended) return
    this.t += dt
    this.traces.update(dt)
    for (const k of ['beltTime', 'noticeLeft', 'hitTextLeft', 'hitFlash', 'grace'])
      this[k] = Math.max(0, this[k] - dt)
    this.recoil *= Math.exp(-13 * dt)
    this.flash = Math.max(0, this.flash - 16 * dt)
    this.shake *= Math.exp(-17 * dt)
    this.hurt = Math.max(0, this.hurt - dt * 1.8)
    this.motion(dt)
    if (!this.duel || this.boss.killedAt === null) this.actions(dt)
    else {
      this.spin = Math.max(0, this.spin - dt * 1.8)
      this.sound.motor(this.spin)
      if (this.t - this.boss.killedAt > 1.9) {
        this.finish(true)
        return
      }
    }
    this.mission(dt)
    if (this.ended) return
    this.enemies(dt)
    if (this.ended) return
    this.fx.update(dt)
    this.torch.intensity = this.torchOn ? 2.45 : 0
    this.flare.intensity = this.flash * 8
    this.police.color.set(Math.sin(this.t * 6) > 0 ? 0x1070ff : 0xff2411)
    this.police.intensity = 0.75 + 3.25 * Math.pow(Math.abs(Math.sin(this.t * 9)), 5)
    this.strike *= Math.exp(-dt * 6)
    if (this.t > this.nextThunder) {
      this.strike = 1
      this.nextThunder = this.t + 11 + rand() * 13
      this.thunderIn = 0.75 + rand()
    }
    if (this.thunderIn > 0 && (this.thunderIn -= dt) <= 0) this.play('thunder', rand() - 0.5)
    const power = this.stage >= 2 ? 0.08 : 0
    this.ambient.intensity = 0.68 + this.strike * 0.86 + power
    this.moon.intensity = 0.53 + this.strike * 1.9
    this.boss.hud(dt)
    this.city.update(this.t, this.duel ? -1 : this.stage, this.strike, this.camera)
    this.weaponModel.update({
      time: this.t,
      dt,
      move: this.move,
      sprint: this.sprint,
      aim: this.aim,
      recoil: this.recoil,
      reload: this.reloading ? 1 - this.reloading / this.reloadTime : 0,
      melee: this.melee ? 1 - this.melee / 0.64 : 0,
      flash: this.flash,
      flashlight: this.torchOn,
      alive: true,
      aspect: this.camera.aspect,
      weapon: guns[this.gun].id,
      spin: this.spin,
      charge: 1 - clamp(this.cooldown / guns[this.gun].delay, 0, 1),
      swayX: this.swayX,
      swayY: this.swayY,
    })
    this.hud()
  }
}
