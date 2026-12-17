import puppeteer from 'puppeteer'
import { buildSync } from 'esbuild'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(path, 'utf8')
const main =
  read('src/main.js').replace(/requestAnimationFrame\(animate\)/g, '') +
  ';import {missions} from "./street.js";window.qa={get mode(){return mode},get w(){return world},input,draw,missions};'
const js = buildSync({
  stdin: { contents: main, resolveDir: process.cwd() + '/src' },
  bundle: true,
  format: 'iife',
  write: false,
}).outputFiles[0].text
const html = read('RAINLOCK.html').replace(/<script>[\s\S]*?<\/script>/, '')
export const launch = () =>
  puppeteer.launch({
    executablePath: process.env.TEST_BROWSER || undefined,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-background-timer-throttling'],
  })
export async function simulation(browser, errors, width = 864, height = 486) {
  const page = await browser.newPage()
  page.setDefaultTimeout(30000)
  await page.setViewport({ width, height })
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  await page.setContent(html)
  await page.evaluate(() => {
    let seed = 85801
    Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  })
  await page.addScriptTag({ content: js })
  return page
}
