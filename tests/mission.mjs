// From output/RAINLOCK after building: node tests/mission.mjs [difficulty 0..2]
// Test instrumentation is bundled only in memory. Run.update uses the same controls,
// AI, hit tests, clock, resources and interactions as the playable build.
import { launch, simulation } from './simulation.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
const level = Number(process.argv[2] || 1),
  errors = []
try {
  const page = await simulation(browser, errors)
  await page.click('[data-go=settings]')
  await page.select('#difficulty', String(level))
  await page.select('#graphics', '0')
  await page.click('[data-go=back]')
  await page.click('#start')
  const play = async () => page.waitForFunction(() => window.qa.mode === 'play')
  await play()
  await page.evaluate(() => {
    window.press = (code) => {
      for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code }))
    }
    window.statusReport = () => {
      const w = qa.w
      return {
        mode: qa.mode,
        stage: w.stage,
        life: w.life,
        kills: w.kills,
        heads: w.headshots,
        bossHP: w.boss.enemy?.hp,
        t: +w.t.toFixed(2),
        hold: +w.hold.toFixed(2),
        x: +w.player.x.toFixed(2),
        z: +w.player.z.toFixed(2),
        ammo: w.ammo[0] + w.reserve[0],
        enemies: w.pool.filter((m) => m.active && !m.dead).length,
      }
    }
    // Independent breadth-first routing on the public street collision rectangles.
    window.pathTo = (tx, tz, radius) => {
      const { map, player: p } = qa.w
      const key = (x, z) => x + 48 + (z + 48) * 96
      const root = { x: Math.round(p.x), z: Math.round(p.z) }
      const queue = [root],
        visited = new Set([key(root.x, root.z)])
      for (let n = 0; n < queue.length; n++) {
        const a = queue[n]
        if (Math.hypot(a.x - tx, a.z - tz) < radius) {
          const path = []
          for (let h = a; h.prev; h = h.prev) path.unshift(h)
          return path
        }
        for (const [dx, dz] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const x = a.x + dx,
            z = a.z + dz,
            k = key(x, z)
          if (visited.has(k) || !map.can(x, z, 0.43) || !map.line(a.x, a.z, x, z, 0.36)) continue
          visited.add(k)
          queue.push({ x, z, prev: a })
        }
      }
      throw Error('Route unavailable from ' + JSON.stringify(statusReport()))
    }
    window.drive = (detour = false) => {
      const { w, input: i } = qa,
        p = w.player,
        stage = w.stage
      const { x, z } = detour ? { x: -16, z: 0 } : qa.missions[stage]
      const path = pathTo(x, z, stage === 3 ? 1.5 : 2.42),
        dt = 1 / 30
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }))
      let elapsed = 0,
        pausedHold = null
      while (w.stage === stage && !w.ended && elapsed < 60) {
        if (w.ready) press('KeyE')
        if (w.life < 46 && w.hpKits) press('KeyG')
        while (path.length && Math.hypot(path[0].x - p.x, path[0].z - p.z) < 0.29) path.shift()
        let goal = path[0]
        for (let j = path.length - 1; j > 0; j--) {
          const g = path[j]
          if (w.map.line(p.x, p.z, g.x, g.z, 0.43)) {
            goal = g
            path.splice(0, j)
            break
          }
        }
        let yaw = w.yaw,
          pitch = -0.04
        if (goal) yaw = Math.atan2(p.x - goal.x, p.z - goal.z)
        const targets = []
        const boss = w.boss.enemy
        const fight = boss && !boss.dead
        if (fight && w.gun !== 3) press('Digit4')
        else if (boss?.dead && w.gun !== 2) press('Digit3')
        i.aim = !!fight
        for (const m of w.pool)
          if (m.active && !m.dead && m.awake) {
            const h = m.root.userData.head.getWorldPosition(w.camera.position.clone())
            const d = Math.hypot(h.x - p.x, h.z - p.z)
            if (d < (m === boss ? 32 : 17) && w.map.line(p.x, p.z, h.x, h.z, 0)) targets.push({ d, h })
          }
        const a = targets.sort((a, b) => a.d - b.d)[0]
        i.fire = false
        if (a) {
          yaw = Math.atan2(p.x - a.h.x, p.z - a.h.z)
          pitch = Math.atan2(a.h.y - w.camera.position.y, a.d)
          if (a.d < 1.75 && w.reloading) press('KeyV')
          i.fire = !w.reloading && !w.melee && (w.gun >= 2 || w.cooldown <= dt)
        } else if (w.ammo[w.gun] < w.caps[w.gun] * 0.5 && !w.reloading) press('KeyR')
        i.dx = w.yaw - yaw
        i.dy = w.pitch - pitch
        i.mx = i.my = 0
        if (goal) {
          const dx = goal.x - p.x,
            dz = goal.z - p.z,
            l = Math.hypot(dx, dz)
          i.mx = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / l
          i.my = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / l
        }
        w.update(dt)
        elapsed += dt
        if (detour && !goal) {
          if (pausedHold === null) pausedHold = w.hold
          if (w.hold !== pausedHold || !document.getElementById('subtask').textContent.startsWith('Return'))
            throw Error('Hold advanced outside the zone')
          if (elapsed > 4) break
        }
      }
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' }))
      qa.draw()
      return statusReport()
    }
  })
  const snap = async (name) => {
    if (process.env.RAINLOCK_SCREENSHOTS)
      await page.screenshot({ path: 'tests/mission-' + name + '.jpg', type: 'jpeg', quality: 89 })
  }
  await page.keyboard.press('p')
  assert.equal(await page.evaluate(() => qa.mode), 'paused')
  await page.click('[data-go=resume]')
  await play()
  let result
  for (const stage of [1, 2, 3, 4, 4]) {
    if (stage === 4 && result.stage === 3) {
      const outside = await page.evaluate(() => drive(true))
      assert.equal(outside.stage, 3)
      assert(outside.hold > 0 && outside.hold < 4)
      console.log('Timer paused outside the marked zone', outside)
    }
    result = await page.evaluate(() => drive())
    console.log(result)
    await snap(result.mode === 'win' ? 'end' : String(stage))
    assert.equal(result.stage, stage)
    assert(result.life > 0)
  }
  assert.equal(result.mode, 'win')
  assert.equal(result.bossHP, 0)
  assert(result.hold >= 35 && result.kills > 0)
  assert.equal(await page.$eval('#panelTitle', (n) => n.textContent), 'EXTRACTED')
  await page.click('[data-go=new]')
  await play()
  const idle = await page.evaluate(() => {
    const w = qa.w
    for (let j = 0; j < 2700 && !w.ended; j++) w.update(1 / 30)
    qa.draw()
    return statusReport()
  })
  console.log('Idle player:', idle)
  assert.equal(idle.mode, 'lose')
  assert.equal(idle.life, 0)
  assert.equal(idle.stage, 0)
  assert.equal(idle.kills, 0)
  assert.equal(await page.$eval('#panelTitle', (n) => n.textContent), 'OVERRUN')
  await snap('defeat')
  await page.click('[data-go=new]')
  await play()
  const fresh = await page.evaluate(() => statusReport())
  assert.equal(fresh.life, 100)
  assert.equal(fresh.ammo, 90)
  assert.equal(fresh.enemies, 7)
  assert.equal(fresh.stage, 0)
  assert.deepEqual(errors, [])
  console.log('PASS: pause, missions, combat, extraction, AI defeat, restart. Difficulty', level)
} finally {
  await browser.close()
}
