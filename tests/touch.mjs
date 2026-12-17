import assert from 'node:assert/strict'
import puppeteer from 'puppeteer'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import path from 'node:path'
const browser = await puppeteer.launch({
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-timer-throttling'],
})
const errors = []
try {
  const p = await browser.newPage()
  p.on('pageerror', (e) => errors.push(e.message))
  const c = await p.createCDPSession()
  await p.setViewport({ isMobile: true, hasTouch: true, width: 844, height: 390, deviceScaleFactor: 1 })
  await p.goto(pathToFileURL(path.resolve('RAINLOCK.html')).href)
  await p.tap('[data-go=guide]')
  await p.tap('[data-go=back]')
  await p.tap('#start')
  await p.waitForSelector('#stick', { visible: true })
  const text = (id) => p.$eval(id, (n) => n.textContent)
  const screen = async (name) => p.screenshot({ path: 'tests/' + name + '.jpg', type: 'jpeg', quality: 90 })
  const touch = (type, touchPoints = []) => c.send('Input.dispatchTouchEvent', { type, touchPoints })
  const left = { id: 1, x: 91, y: 301 },
    aim = { id: 2, x: 516, y: 175 },
    trigger = { id: 3, x: 764, y: 288 }
  await touch('touchStart', [left, aim])
  await touch('touchMove', [
    { ...left, y: 229 },
    { ...aim, x: 553 },
  ])
  await sleep(720)
  await touch('touchStart', [{ ...left, y: 229 }, { ...aim, x: 553 }, trigger])
  await sleep(650)
  await touch('touchEnd')
  console.log(
    'After simultaneous movement, rotation and shooting',
    await text('#marker'),
    await text('#rounds'),
    await text('#bearing'),
  )
  assert(parseInt((await text('#marker')).replace(/\D/g, '')) < 45)
  assert(parseInt(await text('#rounds')) < 15)
  assert(!(await text('#bearing')).includes('000'))
  await screen('touch')
  await p.tap('#aim')
  assert(await p.$eval('#aim', (n) => n.classList.contains('on')))
  await p.tap('#reload')
  await sleep(100)
  assert.equal(await text('#loading'), 'RELOADING')
  await p.waitForFunction(() => document.querySelector('#rounds').textContent === '15')
  await p.tap('#pauseBtn')
  await p.tap('#buttons [data-go=settings]')
  await p.select('#graphics', '2')
  await p.tap('[data-go=back]')
  await p.tap('[data-go=resume]')
  await p.setViewport({ isMobile: true, hasTouch: true, width: 390, height: 844, deviceScaleFactor: 1 })
  await sleep(500)
  await screen('tall-game')
  await p.tap('#pauseBtn')
  await p.tap('[data-go=quit]')
  await p.tap('[data-go=home]')
  await p.waitForSelector('#menu', { visible: true })
  await p.tap('#duel')
  await p.waitForSelector('#boss', { visible: true })
  await p.waitForFunction(() => document.getElementById('clock').textContent === '00:01')
  assert.match(await text('#gun'), /MINIGUN/)
  await screen('boss-tall')
  await p.setViewport({ isMobile: true, hasTouch: true, width: 844, height: 390, deviceScaleFactor: 1 })
  await touch('touchStart', [trigger])
  await p.waitForFunction(() => Number(document.getElementById('rounds').textContent) < 145)
  await screen('boss-touch')
  await touch('touchEnd')
  await p.tap('#swapGun')
  await p.waitForFunction(() => document.getElementById('gun').textContent.includes('RAILGUN'))
  await p.tap('#pauseBtn')
  assert.match(await text('#panelBody'), /Warden/)
  assert.deepEqual(errors, [])
  console.log('PASS reload, aiming, pause, settings, orientation, resume and exit')
} finally {
  await browser.close()
}
