import * as T from 'three'
import { diagram } from './map.js'
import { Run, clock } from './run.js'
import { guns } from './arsenal.js'
import { Sound } from './audio.js'
import { $, controls } from './input.js'
let mode = 'menu',
  returnTo = 'menu',
  world,
  renderer,
  flash = 0,
  last = performance.now(),
  quality = 1,
  scale = 1,
  slow = 0,
  counter = 0,
  span = 0,
  stormT = 0
const sound = new Sound(),
  settings = { volume: 0.67, sensitivity: 1, graphics: 'auto', difficulty: 1 }
try {
  const old = JSON.parse(localStorage.getItem('rainlock.preferences') || '{}')
  for (const k in settings) if (typeof settings[k] === typeof old[k]) settings[k] = old[k]
} catch {}
const input = controls(() => mode === 'play', pause, settings)
$('belt').innerHTML = guns
  .map((gun, i) => '<div><b>' + (i + 1) + '</b>' + gun.id.toUpperCase() + '</div>')
  .join('')
const save = () => {
  try {
    localStorage.setItem('rainlock.preferences', JSON.stringify(settings))
  } catch {}
}
const cloud = $('storm'),
  ctx = cloud.getContext('2d')
const streaks = Array.from({ length: 940 }, () => [Math.random(), Math.random(), Math.random()])
function rain(dt, t) {
  const w = cloud.width,
    h = cloud.height,
    game = mode === 'play'
  ctx.clearRect(0, 0, w, h)
  if (!game && mode !== 'boot') {
    stormT += dt
    if (stormT > 10) {
      flash = 0.115
      stormT = Math.random() * 3
    }
    if (flash > 0.001) {
      ctx.fillStyle = 'rgba(190,228,255,' + flash + ')'
      ctx.fillRect(0, 0, w, h)
      flash *= Math.exp(-dt * 6.5)
    }
  }
  const max = game ? (quality === 0 ? 270 : 365) : 820
  for (let j = 0; j < 3; j++) {
    ctx.strokeStyle = 'rgba(193,221,241,' + ((game ? 0.105 : 0.085) + j * 0.043) + ')'
    ctx.lineWidth = 0.45 + j * 0.26
    ctx.beginPath()
    for (let k = j; k < max; k += 3) {
      const a = streaks[k],
        v = (0.72 + a[2] * 0.65) * (1 + j * 0.37)
      a[0] = (a[0] - dt * v * 0.156 + 1) % 1
      a[1] = (a[1] + dt * v * 1.22) % 1
      const x = a[0] * (w + 54) - 28,
        y = a[1] * (h + 70) - 35,
        n = v * (game ? 10 : 14)
      ctx.moveTo(x, y)
      ctx.lineTo(x - n * 0.23, y + n)
    }
    ctx.stroke()
  }
  if (game) {
    ctx.strokeStyle = 'rgba(174,200,215,.16)'
    ctx.lineWidth = 1
    for (let i = 0; i < 9; i++) {
      const l = (t * 0.27 + i * 0.367) % 1
      if (l > 0.68) continue
      const x = (Math.sin(i * 213.5) * 0.47 + 0.5) * w,
        y = (0.07 + l * 0.9) * h
      ctx.beginPath()
      ctx.ellipse(x, y, 2, 3.7, 0.15, 1, 4.4)
      ctx.stroke()
    }
  }
}
function resize() {
  const w = innerWidth,
    h = innerHeight
  cloud.width = Math.min(1720, w)
  cloud.height = Math.min(1050, h)
  if (!renderer || !world) return
  const cam = world.camera
  cam.aspect = w / h
  cam.updateProjectionMatrix()
  const base = Math.min(
    devicePixelRatio,
    quality === 2 ? 1.55 : 1.16,
    Math.sqrt([660000, 1250000, 2260000][quality] / (w * h)),
  )
  renderer.setPixelRatio(scale * base)
  renderer.setSize(w, h, false)
}
function chooseQuality() {
  quality = settings.graphics === 'auto' ? (input.touch ? 0 : 1) : +settings.graphics
  scale = 1
  slow = counter = span = 0
  resize()
}
function adjust(dt) {
  if (settings.graphics !== 'auto') return
  span += dt
  counter++
  if (span < 2.4) return
  const fps = counter / span
  span = counter = 0
  if (fps < 32 && quality > 0) {
    quality--
    scale = 0.91
    resize()
  } else if (fps < 31 && scale > 0.58) {
    scale = Math.max(0.56, scale * 0.83)
    resize()
  } else if (fps > 53 && scale < 1) {
    scale = Math.min(1, scale + 0.12)
    resize()
  } else if (fps > 55 && !input.touch && quality < 1 && ++slow >= 3) {
    quality = 1
    slow = 0
    resize()
  }
}
function transition(next) {
  mode = next
  const playing = mode === 'play'
  document.body.classList.toggle('playing', playing)
  $('pauseBtn').hidden = !playing
  $('menu').hidden = next !== 'menu'
  $('hud').hidden = !playing
  $('boot').hidden = next !== 'boot'
  $('veil').hidden = ['menu', 'play', 'boot'].includes(next)
  const title =
    next === 'menu' ||
    ((!world || world.ended) && !['win', 'lose'].includes(next)) ||
    (['settings', 'guide'].includes(next) && returnTo === 'menu')
  $('world').hidden = title
  $('cover').hidden = !title
  $('hurt').hidden = !playing
  if (!playing) {
    sound.motor(0)
    input.clear()
    if (document.pointerLockElement) document.exitPointerLock()
  }
  syncSound()
}
function syncSound() {
  sound.setVolume(settings.volume * (mode === 'play' ? 1 : 0.54))
  $('audioBtn').firstChild.firstChild.setAttribute('href', settings.volume ? '#sound' : '#mute')
  $('audioBtn').title = settings.volume ? 'Mute sound' : 'Enable sound'
  $('audioBtn').setAttribute('aria-label', $('audioBtn').title)
}
function panel(id, kicker, title, content, buttons) {
  transition(id)
  $('kicker').textContent = kicker
  $('panelTitle').textContent = title
  $('panelBody').innerHTML = content
  $('buttons').innerHTML = buttons
    .map(
      ([action, label], i) =>
        '<button class="' + (i ? 'secondary' : 'primary') + '" data-go="' + action + '">' + label + '</button>',
    )
    .join('')
  $('panel').scrollTop = 0
}
function guide() {
  panel(
    'guide',
    'FIELD MANUAL',
    'SURVIVE NYC',
    '<p>Follow the amber diamond. Get the sample, start the generator and call the convoy. Hold the zone for 35 seconds and kill the Warden before boarding. Boss Fight skips straight to a duel.</p>' +
      (input.touch
        ? '<p>Drag on the left to move. Push farther to sprint. Drag on the right to turn. Hold the crosshair button to shoot and drag to aim. Tap ADS for the sights. Tap the two arrows to switch guns. Tap USE at a waypoint. Pause for the street map.</p>'
        : [
            ['Street map / pause', 'Tab · P · Esc'],
            ['Move / sprint / jump', 'WASD · Shift · Space'],
            ['Look / shoot / aim', 'Mouse · LMB · RMB'],
            ['Interact / reload / bash', 'E · R · V'],
            ['Switch weapons', 'Q · 1–5 · Wheel'],
            ['Medkit / light', 'G · F'],
          ]
            .map(([a, b]) => '<div class="pair">' + a + '<kbd>' + b + '</kbd></div>')
            .join('')) +
      '<p>Cycle through the pistol, shotgun, assault rifle, minigun and railgun. Hold fire to spin up the minigun or aim to spin it before firing. Railgun shots pierce multiple infected.</p>' +
      '<p>Headshots deal triple damage. Leave the red circle before the Warden slams. At half health it can lunge. Gold cases refill all five weapons. Green cases hold medkits.</p>',
    [['back', 'Back']],
  )
}
function options() {
  const select = (key, label, entries) =>
    '<label>' +
    label +
    '<select id="' +
    key +
    '">' +
    entries
      .map(
        ([v, k]) =>
          '<option value="' +
          v +
          '" ' +
          (String(settings[key]) === v ? 'selected' : '') +
          '>' +
          k +
          '</option>',
      )
      .join('') +
    '</select></label>'
  const slider = (key, label, min, max) =>
    '<label>' +
    label +
    '<input type="range" id="' +
    key +
    '" min="' +
    min +
    '" max="' +
    max +
    '" step="0.01" value="' +
    settings[key] +
    '"></label>'
  panel(
    'settings',
    'SYSTEM',
    'SETTINGS',
    select('graphics', 'Graphics', [
      ['auto', 'Adaptive'],
      ['2', 'High'],
      ['1', 'Balanced'],
      ['0', 'Performance'],
    ]) +
      select('difficulty', 'Difficulty', [
        ['0', 'Story'],
        ['1', 'Survival'],
        ['2', 'Nightmare'],
      ]) +
      slider('sensitivity', 'Look sensitivity', 0.25, 2.3) +
      slider('volume', 'Sound volume', 0, 1) +
      '<p>Adaptive adjusts resolution and reflections to keep movement smooth. Difficulty applies on the next run.</p>',
    [['back', 'Done']],
  )
  for (const k in settings)
    $(k).oninput = () => {
      settings[k] = k === 'graphics' ? $(k).value : +$(k).value
      save()
      syncSound()
      if (k === 'graphics') chooseQuality()
    }
}
function pause() {
  if (mode !== 'play' && mode !== 'settings' && mode !== 'guide') return
  panel(
    'paused',
    'RUN SUSPENDED',
    'PAUSED',
    '<div class="pauseDetails"><div><strong>' +
      clock(world.t) +
      ' &nbsp; / &nbsp; ' +
      world.kills +
      (world.kills === 1 ? ' kill' : ' kills') +
      '</strong><p>' +
      $('objective').textContent +
      '</p><div class="legend"><span>▲ &nbsp; You</span>' +
      (world.duel ? '' : '<span>◇ &nbsp; Objective</span>') +
      (world.boss.enemy && !world.boss.enemy.dead ? '<span class="red">● &nbsp; Warden</span>' : '') +
      '</div></div><canvas id="diagram" width="760" height="696" aria-label="Block map with player and current objective"></canvas></div>',
    [
      ['resume', 'Resume'],
      ['settings', 'Settings'],
      ['guide', 'Field manual'],
      ['quit', 'End run'],
    ],
  )
  diagram($('diagram'), world)
}
function finish(won) {
  const duel = world.duel,
    down = world.boss.killedAt != null
  const time = duel && down ? world.boss.killedAt : world.t
  const n =
    world.kills * 100 +
    world.headshots * 50 +
    (down ? 900 : 0) +
    world.stage * 200 +
    (won ? 1500 + Math.ceil(world.life * 5) + Math.max(0, 220 - Math.floor(time)) * 10 : 0)
  const record = (duel ? 'rainlock.duel.' : 'rainlock.score.') + world.level
  let best = n
  try {
    best = Math.max(+localStorage.getItem(record) || 0, n)
    localStorage.setItem(record, String(best))
  } catch {}
  panel(
    won ? 'win' : 'lose',
    duel ? 'BOSS FIGHT' : won ? 'SAMPLE DELIVERED' : 'SIGNAL LOST',
    won ? (duel ? 'WARDEN DOWN' : 'EXTRACTED') : 'OVERRUN',
    '<p>' +
      (duel
        ? won
          ? 'The Warden is dead. The block is yours.'
          : 'The Warden still holds the street. Dodge the slam and aim for the head.'
        : won
          ? 'The convoy cleared the cordon. Your sample is on its way to the lab.'
          : 'The block has gone quiet. The evacuation window has closed.') +
      '</p>' +
      [
        [duel ? 'Fight time' : 'Time in the zone', duel ? time.toFixed(2) + ' s' : clock(time)],
        ['Infected killed', world.kills],
        ['Headshot kills', world.headshots],
        duel ? ['Boss HP remaining', world.boss.enemy.hp] : ['Objectives', world.stage + ' / 4'],
        ['Score / best', n + ' / ' + best],
      ]
        .map(([a, b]) => '<div class="pair">' + a + '<strong>' + b + '</strong></div>')
        .join(''),
    [
      ['new', duel ? 'Fight again' : 'Run again'],
      ['home', 'Main menu'],
    ],
  )
}
function fail(err) {
  console.error(err)
  panel(
    'error',
    'RENDERER',
    'UNAVAILABLE',
    '<p>RAINLOCK needs WebGL with hardware acceleration. Open the HTML file in a recent version of Chrome or Edge and enable graphics acceleration.</p>',
    [['home', 'Main menu']],
  )
}
function start(duel = false) {
  sound.init()
  transition('boot')
  // Pointer lock must be requested during the initiating click.
  $('world').hidden = false
  input.lock()
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      try {
        if (!renderer) {
          renderer = new T.WebGLRenderer({
            canvas: $('world'),
            antialias: !input.touch,
            alpha: false,
            powerPreference: 'high-performance',
            preserveDrawingBuffer: false,
          })
          renderer.outputEncoding = T.sRGBEncoding
          renderer.toneMapping = T.NoToneMapping
        }
        if (!world) world = new Run(input, sound, settings, finish)
        chooseQuality()
        world.reset(duel)
        world.update(0.001)
        draw()
        last = performance.now()
        transition('play')
      } catch (err) {
        fail(err)
      }
    }),
  )
}
function draw() {
  world.rain.show(false)
  world.city.mirror(renderer, world.camera, world.t, quality)
  world.rain.show(true)
  world.rain.update(world.t, world.camera, world.strike, quality)
  renderer.render(world.scene, world.camera)
}
function animate(ts) {
  const elapsed = Math.min(0.5, Math.max(0.001, (ts - last) * 0.001)),
    dt = Math.min(0.065, elapsed)
  last = ts
  requestAnimationFrame(animate)
  if (document.hidden) return
  if (mode === 'play') {
    try {
      world.update(dt)
      if (mode === 'play') {
        draw()
        adjust(elapsed)
      }
    } catch (e) {
      fail(e)
    }
  }
  rain(dt, ts * 0.001)
}
function go(action) {
  sound.init()
  sound.play('click')
  if (action === 'guide' || action === 'settings') {
    returnTo = mode === 'menu' ? 'menu' : 'paused'
    action === 'guide' ? guide() : options()
  }
  if (action === 'resume') {
    transition('play')
    input.lock()
    last = performance.now()
  }
  if (action === 'back') {
    if (returnTo === 'menu') transition('menu')
    else pause()
  }
  if (action === 'new') start(world.duel)
  if (action === 'home') {
    transition('menu')
  }
  if (action === 'quit')
    panel('quit', 'RUN SUSPENDED', 'END RUN?', '<p>Your current run will be lost.</p>', [
      ['resume', 'Resume'],
      ['home', 'End run'],
    ])
}
$('start').onclick = () => start()
$('duel').onclick = () => start(true)
document.addEventListener('click', (e) => {
  let a = e.target.closest('[data-go]')
  if (a) go(a.dataset.go)
})
$('pauseBtn').onclick = pause
let volume = 0.67
$('audioBtn').onclick = () => {
  sound.init()
  if (settings.volume) {
    volume = settings.volume
    settings.volume = 0
  } else settings.volume = volume
  save()
  syncSound()
  sound.play('radio')
}
$('fullBtn').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
  } catch {
    $('fullBtn').title = 'Fullscreen unavailable in this browser'
    $('fullBtn').hidden = true
  }
}
if (!document.fullscreenEnabled) $('fullBtn').hidden = true
document.addEventListener('fullscreenchange', () => {
  $('fullBtn').firstChild.firstChild.setAttribute('href', document.fullscreenElement ? '#collapse' : '#expand')
  resize()
})
window.addEventListener('keydown', (e) => {
  if (e.repeat) return
  if (e.code === 'Enter' && mode === 'menu' && document.activeElement === document.body) start()
  if (e.code === 'Escape' && (mode === 'guide' || mode === 'settings')) go('back')
})
addEventListener('resize', resize)
const grain = document.createElement('canvas')
grain.width = 780
grain.height = 270
const g = grain.getContext('2d')
g.fillStyle = 'white'
g.fillRect(0, 0, 780, 270)
for (let j = 0; j < 5000; j++) {
  g.clearRect(
    Math.random() * 780,
    Math.random() * 270,
    Math.random() ** 3 * 2 + 0.15,
    Math.random() ** 2 * 1.2 + 0.2,
  )
}
for (let i = 0; i < 18; i++) {
  let x = Math.random() * 780,
    y = Math.random() * 270
  for (let k = 0; k < 55; k++) g.clearRect((x += 0.17), (y += Math.random()), 0.4, 0.5)
}
document.querySelector('h1').style.maskImage = 'url(' + grain.toDataURL() + ')'
document.querySelector('h1').style.maskSize = '100% 100%'
resize()
transition('menu')
requestAnimationFrame(animate)
