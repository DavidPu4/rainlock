import assert from 'node:assert/strict'
import puppeteer from 'puppeteer'

const browser = await puppeteer.launch({
  executablePath: process.env.TEST_BROWSER || undefined,
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
})

async function check(locked) {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewport({ width: 960, height: 540 })
  if (!locked)
    await page.evaluateOnNewDocument(() => {
      HTMLCanvasElement.prototype.requestPointerLock = () =>
        Promise.reject(new DOMException('Blocked by host', 'NotAllowedError'))
      // Some embedded browsers deliver only client coordinates.
      for (const key of ['movementX', 'movementY'])
        Object.defineProperty(MouseEvent.prototype, key, { get: () => 0 })
    })
  await page.goto(process.env.TEST_URL || new URL('../RAINLOCK.html', import.meta.url).href)
  await page.evaluate(() => document.fonts.ready)
  const { x, y } = await page.$eval('#start', (el) => {
    const box = el.getBoundingClientRect()
    return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
  })
  const mouse = page.mouse
  await mouse.click(x, y)
  await page.waitForFunction(() => document.body.classList.contains('playing'))
  assert.equal(await page.evaluate(() => document.pointerLockElement?.id === 'world'), locked)

  // Read the rendered HUD after input has passed through the game loop.
  const hud = () =>
    page.evaluate(async () => {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      const el = (id) => document.getElementById(id)
      return {
        bearing: Number(el('bearing').textContent.match(/\d+/)[0]),
        top: parseFloat(el('marker').style.top),
        rounds: Number(el('rounds').textContent),
        crosshair: Number(el('crosshair').style.opacity),
      }
    })
  await mouse.move(x + 1, y)
  const start = await hud()
  await mouse.move(x + 161, y)
  const right = await hud()
  // A 160 px movement at default sensitivity is 20.6°. Counting both mouse
  // and pointer events would produce a 41° turn.
  assert.ok(Math.abs(right.bearing - 21) <= 1, `Expected 21° after turning right, saw ${right.bearing}°`)
  await mouse.move(x + 161, y - 72)
  const up = await hud()
  assert.ok(up.top > right.top + 6, 'Looking up should move the waypoint down the screen')
  assert.equal(up.bearing, right.bearing)
  assert.equal(up.rounds, start.rounds)

  await mouse.down({ button: 'right' })
  await mouse.move(x + 61, y - 72)
  const aimed = await hud()
  assert.ok(aimed.crosshair < 1, 'Right mouse should engage the sights')
  assert.ok(Math.abs(right.bearing - aimed.bearing - 8) <= 1, 'Turning should slow down while aiming')
  await mouse.down({ button: 'left' })
  await mouse.move(x + 1, y - 72)
  const firing = await hud()
  await mouse.up({ button: 'left' })
  await mouse.up({ button: 'right' })
  assert.ok(firing.rounds < aimed.rounds, 'Left mouse should fire while right mouse is held')
  assert.ok(Math.abs(aimed.bearing - firing.bearing - 5) <= 1, 'Turning should continue while firing')
  assert.deepEqual(errors, [])
  console.log(
    'PASS free look, pitch, aimed turn and fire',
    locked ? 'with pointer lock' : 'when lock is denied',
  )
  await page.close()
}

try {
  await check(false)
  await check(true)
} finally {
  await browser.close()
}
