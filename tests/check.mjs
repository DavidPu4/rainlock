import puppeteer from 'puppeteer'
import { pathToFileURL } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'
import path from 'node:path'
const browser = await puppeteer.launch({
  executablePath: process.env.TEST_BROWSER || undefined,
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-timer-throttling'],
})
try {
  const tab = await browser.newPage(),
    mobile = process.argv.includes('phone')
  const options = mobile
    ? { width: 854, height: 393, isMobile: true, hasTouch: true }
    : { width: 1366, height: 768 }
  await tab.setViewport(options)
  tab.setDefaultTimeout(45000)
  tab.on('pageerror', (e) => console.error('ERR', e.stack))
  tab.on('console', (m) => {
    if (m.type() !== 'debug') console.log('JS', m.text().slice(0, 1400))
  })
  tab.on('request', (r) => {
    if (r.url().startsWith('http') && r.url() !== process.env.TEST_URL) throw Error(r.url())
  })
  const shot = async (name) => {
    await tab.screenshot({ path: 'tests/' + (mobile ? 'm-' : '') + name + '.jpg', type: 'jpeg', quality: 92 })
  }
  await tab.goto(process.env.TEST_URL || pathToFileURL(path.resolve('RAINLOCK.html')).href)
  await tab.evaluate(() => document.fonts.ready)
  await delay(300)
  await shot('menu')
  if (mobile) {
    await tab.setViewport({ ...options, width: 390, height: 844 })
    await shot('tall')
    await tab.setViewport(options)
  }
  await tab.click('[data-go=settings]')
  await tab.select('#graphics', mobile ? '0' : '1')
  await shot('settings')
  await tab.click('[data-go=back]')
  const start = Date.now()
  if (process.argv.includes('full')) {
    await tab.click('#fullBtn')
    await delay(300)
    console.log('fullscreen', await tab.evaluate(() => !!document.fullscreenElement))
  }
  if (mobile) await tab.tap('#start')
  else await tab.click('#start')
  await tab.waitForFunction(
    () => !document.querySelector('#hud').hidden || !document.querySelector('#veil').hidden,
  )
  console.log(
    'Ready',
    Date.now() - start,
    await tab.evaluate(() => [
      document.body.className,
      document.pointerLockElement?.id,
      document.getElementById('panelTitle').innerText,
    ]),
  )
  await shot('scene')
  if (!(await tab.evaluate(() => document.body.classList.contains('playing')))) throw Error('Failed to start')
  await delay(1000)
  if (mobile) await tab.tap('#fire')
  else {
    await tab.mouse.down()
    await delay(1000)
    await tab.mouse.up()
  }
  await shot('fire')
  console.log('Status', await tab.evaluate(() => document.body.innerText.slice(0, 400)))
  if (mobile) await tab.tap('#swapGun')
  else await tab.keyboard.press('q')
  await delay(600)
  await shot('shotgun')
  if (mobile) await tab.tap('#pauseBtn')
  else await tab.keyboard.press('p')
  await delay(300)
  await shot('pause')
  console.log('pause', await tab.evaluate(() => document.body.innerText.slice(0, 120)))
} finally {
  await browser.close()
}
