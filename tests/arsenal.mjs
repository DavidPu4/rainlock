import { launch, simulation } from './simulation.mjs'
import assert from 'node:assert/strict'

const browser = await launch(),
  errors = []
try {
  const page = await simulation(browser, errors, 1280, 720)
  const snap = async (name) => {
    if (!process.env.RAINLOCK_SCREENSHOTS) return
    await page.evaluate(() => qa.draw())
    await page.screenshot({ path: 'tests/' + name + '.jpg', quality: 91, type: 'jpeg' })
  }
  await page.click('#duel')
  const ready = () => page.waitForFunction(() => qa.mode === 'play')
  await ready()
  await page.evaluate(() => {
    window.step = (n = 1) => {
      const w = qa.w
      for (let j = 0; j < n && !w.ended; j++) w.update(1 / 60)
      return {
        hp: w.boss.enemy?.hp,
        ammo: w.ammo.slice(),
        weapon: w.gun,
        spin: w.spin,
        health: w.life,
        mode: qa.mode,
        angry: w.boss.enemy?.enraged,
      }
    }
  })
  const step = (n) => page.evaluate((n) => step(n), n)
  const initial = await step(40)
  assert.equal(initial.hp, 4800)
  assert.equal(initial.weapon, 3)
  await snap('duel')
  await page.mouse.down()
  assert.equal((await step(12)).ammo[3], 150)
  const burst = await step(60)
  assert.ok(burst.ammo[3] < 138 && burst.hp < initial.hp)
  await snap('duel-firing')
  await page.mouse.up()
  await page.keyboard.press('r')
  await step(30)
  assert.equal(await page.$eval('#loading', (el) => el.textContent), 'RELOADING')
  await page.keyboard.press('3')
  assert.equal((await step(26)).weapon, 2)
  await snap('duel-rifle')
  await page.mouse.down()
  const rifle = await step(32)
  assert.ok(rifle.ammo[2] >= 24 && rifle.ammo[2] <= 25)
  await page.mouse.up()
  await page.keyboard.press('5')
  assert.equal((await step(30)).weapon, 4)
  await snap('duel-arc')
  await page.mouse.down()
  const beam = await step(2)
  await page.mouse.up()
  assert.equal(beam.ammo[4], 4)
  assert.ok(beam.hp <= rifle.hp - 280)
  await snap('duel-beam')
  await page.keyboard.press('p')
  assert.equal(await page.evaluate(() => qa.mode), 'paused')
  await page.click('[data-go=resume]')
  await ready()
  await page.mouse.wheel({ deltaY: 100 })
  await page.waitForFunction(() => step().weapon === 0)
  await page.mouse.wheel({ deltaY: -100 })
  await page.waitForFunction(() => step().weapon === 4)
  await page.keyboard.press('4')
  await page.evaluate(() => {
    for (let i = 0; i < 320 && !qa.w.boss.enemy.attack; i++) step()
    step(23)
  })
  assert.equal(await page.$eval('#bossState', (e) => e.textContent), 'DODGE!')
  await snap('slam')
  assert.ok((await step(36)).health < 100)
  assert.equal((await step(1500)).mode, 'lose')
  await page.click('[data-go=new]')
  await ready()
  assert.deepEqual(await step(40), initial)
  // Dodge out of the marked strike before impact.
  await page.evaluate(() => {
    for (let i = 0; i < 360 && !qa.w.boss.enemy.attack; i++) step()
  })
  await page.keyboard.down('s')
  assert.equal((await step(58)).health, 100)
  await page.keyboard.up('s')
  await page.evaluate(() => {
    step(1500)
  })
  await page.click('[data-go=new]')
  await ready()
  const win = await page.evaluate(() => {
    const { w, input } = qa,
      z = w.boss.enemy
    input.fire = true
    input.aim = true
    let angry = false
    for (let t = 0; t < 2200 && !w.ended; t++) {
      const h = z.root.userData.head.getWorldPosition(w.player.clone())
      const dx = h.x - w.player.x,
        dz = h.z - w.player.z
      input.dx = w.yaw - Math.atan2(-dx, -dz)
      input.dy = w.pitch - Math.atan2(h.y - w.camera.position.y, Math.hypot(dx, dz))
      step()
      angry ||= z.enraged
    }
    return { angry, ...step(0) }
  })
  assert.ok(win.angry)
  assert.equal(win.mode, 'win')
  assert.equal(win.hp, 0)
  assert.equal(await page.$eval('#panelTitle', (el) => el.textContent), 'WARDEN DOWN')
  await page.click('[data-go=home]')
  await page.click('#start')
  await ready()
  assert.equal((await step(1)).weapon, 0)
  assert.ok(await page.$eval('#boss', (n) => n.hidden))
  const linedUp = await page.evaluate(() => {
    const { w, input } = qa
    for (const m of w.pool) m.active = m.root.visible = false
    const trio = [18, 14, 9].map((z) => w.spawn(0, z, 'walker'))
    // A test wall after the second target must stop the piercing shot.
    w.map.add(0, 11, 4, 0.4, 5)
    step(1)
    input.dx = w.yaw
    input.dy = w.pitch + 0.043
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit5' }))
    step(26)
    input.fire = true
    step(1)
    return trio.map((m) => m.hp)
  })
  assert.deepEqual(linedUp, [0, 0, 100])
  assert.deepEqual(errors, [])
  console.log(
    'PASS boss duel, automatic fire, reload cancel, railgun penetration, cover, slam, defeat, retry, enrage, victory and campaign reset',
  )
} finally {
  await browser.close()
}
