import * as T from 'three'

// The faces of four city blocks are drawn in street coordinates: +X reads
// left to right along a storefront, +Z points from the wall into the road.
const WINGS = [
  // Exteriors along the avenue first, then the adjoining side street.
  [[-1, -1], 'MERCY PHARMACY', 'RECORD EXCHANGE', 'PARKING', 'TATTOO', 'EL SOL GROCERY', 'LOCKSMITH'],
  [[1, -1], 'GOLD • PAWN', 'BOWER HOTEL', 'HARDWARE', 'EAST SIDE DELI', 'VIDEO RENTAL', 'CAR SERVICE'],
  [[-1, 1], 'LAUNDRY', 'ROSE LIQUORS', 'THE METRO', 'PIZZA', 'BARBER SHOP', 'SHOE REPAIR'],
  [[1, 1], 'EMPIRE DINER', 'FULTON MARKET', 'BOOKS', 'FLOWERS', 'NIGHT OWL', 'GARAGE'],
]

function dice(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

function paint(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  // These canvases get a CPU grain pass. Avoid an expensive round trip
  // through GPU memory, especially on software WebGL fallback devices.
  return c.getContext('2d', { willReadFrequently: true })
}
function map(ctx, wrap = false) {
  const t = new T.CanvasTexture(ctx.canvas)
  t.encoding = T.sRGBEncoding
  t.anisotropy = 4
  if (wrap) t.wrapS = t.wrapT = T.RepeatWrapping
  return t
}
function rect(c, x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function gradient(c, x, y, w, h, a, b) {
  const g = c.createLinearGradient(x, y, x, y + h)
  g.addColorStop(0, a)
  g.addColorStop(1, b)
  rect(c, x, y, w, h, g)
}
function bloom(c, x, y, r, color, opacity = 1) {
  c.save()
  c.globalAlpha = opacity
  const g = c.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, color + '00')
  c.fillStyle = g
  c.fillRect(x - r, y - r, r * 2, r * 2)
  c.restore()
}
function line(c, x, y, ex, ey, w, color) {
  c.beginPath()
  c.moveTo(x, y)
  c.lineTo(ex, ey)
  c.strokeStyle = color
  c.lineWidth = w
  c.stroke()
}
function text(c, s, x, y, width, h, color, glow, serif = false) {
  c.save()
  c.translate(x, y)
  c.fillStyle = color
  c.font =
    (serif ? 'bold ' : '') + h + 'px ' + (serif ? 'Georgia,serif' : 'Impact,Anton,"Arial Black",sans-serif')
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.scale(width / Math.max(1, c.measureText(s).width), 1)
  if (glow) {
    c.shadowColor = glow
    c.shadowBlur = 12
    c.globalAlpha = 0.67
    c.fillText(s, 0, 0)
    c.shadowBlur = 5
    c.globalAlpha = 1
  }
  c.fillText(s, 0, 0)
  c.restore()
}
function weather(c, w, h, rnd, streaks = 120) {
  for (let i = 0; i < streaks; i++) {
    const x = rnd() * w,
      y = rnd() * h,
      n = rnd() * 4
    rect(c, x, y, n, n * 9, rnd() < 0.6 ? '#000a1115' : '#a6c4cb0b')
    rect(c, x, y - 2, n * 3, n * 0.4, '#0a101554')
  }
}
function patina(c, amount) {
  const w = c.canvas.width,
    h = c.canvas.height
  const image = c.getImageData(0, 0, w, h),
    p = image.data
  // Uniform independent grain, applied once at world build.
  let r = 12054
  for (let i = 0; i < p.length; i += 4) {
    r = (Math.imul(1664525, r) + 1013904223) >>> 0
    const n = ((r >>> 24) - 128) * amount
    p[i] += n
    p[i + 1] += n
    p[i + 2] += n
  }
  c.putImageData(image, 0, 0)
}
function brickwork(rnd) {
  const c = paint(512, 512)
  rect(c, 0, 0, 512, 512, '#89898a')
  for (let course = 0; course < 48; course++) {
    const y = (course * 512) / 48,
      o = (course % 2) * 14
    for (let i = -1; i < 18; i++) {
      const x = i * 28.444 + o
      const v = 127 + Math.floor(rnd() * 72)
      rect(c, x + 0.45, y + 0.4, 27.7, 9.9, 'rgb(' + v + ',' + (v - 8) + ',' + (v - 11) + ')')
      rect(c, x + 0.45, y + 0.4, 27.7, 1, '#0102045a')
      rect(c, x + 0.6, y + 9, 27, 1, '#fff3dd39')
    }
  }
  for (let j = 0; j < 350; j++) {
    const x = rnd() * 512,
      y = rnd() * 512
    rect(c, x, y, 1 + rnd() * 8, 2 + rnd() * 120, '#0a12150d')
    bloom(c, x, y, 5 + rnd() * 73, '#0b0d19', 0.08 * rnd())
  }
  patina(c, 0.12)
  return map(c, true)
}

function glass(c, i, rnd) {
  const active = i > 22,
    warm = i > 25
  const glow = warm ? '#ffbd77' : '#70bcce'
  rect(c, 0, 0, 128, 256, '#141b20')
  rect(c, 3, 4, 122, 248, '#414449')
  rect(c, 6, 8, 116, 242, '#0e1418')
  for (let row = 0; row < 2; row++) {
    const y = 15 + 115 * row
    const lit = active && !(row && i % 3 === 0)
    gradient(
      c,
      12,
      y,
      104,
      108,
      lit ? (warm ? '#f7d39e' : '#b6e9eb') : '#12232e',
      lit ? (warm ? '#aa6332' : '#517382') : '#233847',
    )
    if (lit) {
      bloom(c, rnd() * 74 + 24, y + 34, 44, glow, 0.43)
      for (let k = 0; k < 13; k++)
        rect(c, 14 + rnd() * 87, y + 77 + rnd() * 20, 3 + rnd() * 11, 12 + rnd() * 24, '#0a0c0f42')
    } else {
      for (let k = 0; k < 15; k++) {
        const x = 13 + rnd() * 91
        rect(c, x, y + 35 + rnd() * 60, 2 + rnd() * 7, rnd() * 65, '#070c104c')
        if (rnd() < 0.16) rect(c, x, y + 65, 3, 5, '#aa895c66')
      }
    }
    if (i % 3 === 0 || (i % 4 === 1 && row === 0)) {
      for (let j = 0; j < 96; j += 8) {
        rect(c, 11, y + j, 106, 5, lit ? '#6c5b4a96' : '#36475688')
        rect(c, 11, y + j + 5, 106, 1, '#0a0c0ed0')
      }
    }
    for (const p of [0, 1]) {
      const x = p ? 108 : 11
      rect(c, x, y, 8, 108, '#0e111371')
      if (i % 3 === 1) for (let k = 0; k < 12; k++) rect(c, x + (p ? -k : k) * 2, y, 2, 105, '#14212d70')
    }
    rect(c, 9, y, 110, 6, '#0a0f1559')
    rect(c, 62, y, 4, 108, '#15191d')
    if (i % 2) rect(c, 11, y + 53, 106, 4, '#15191d')
  }
  if (i < 5) {
    c.fillStyle = '#050b10'
    c.beginPath()
    for (let j = 0; j < 32; j++) {
      const a = (j * Math.PI) / 16,
        s = j % 2 ? 17 + rnd() * 12 : 35 + rnd() * 19
      c.lineTo(55 + s * Math.cos(a), 90 + 1.5 * s * Math.sin(a))
    }
    c.fill()
  }
  rect(c, 11, 122, 106, 9, '#14191c')
  rect(c, 11, 123, 106, 2, '#505453')
  weather(c, 128, 256, rnd, 54)
}

// Each sign also has a mood for its shop interior and the pool of light on
// the adjoining facade. Alternate lit shops with dark, shuttered businesses.
const accents = [
  '#3dffbb',
  '#f3bc74',
  '#a37951',
  '#bb8f9f',
  '#e6bd6e',
  '#7889a0',
  '#ff9c37',
  '#ff5443',
  '#778b8a',
  '#ffc25c',
  '#c86f5b',
  '#8897a0',
  '#62dfff',
  '#df5231',
  '#71878a',
  '#ff694a',
  '#b5c7cb',
  '#7b878e',
  '#ff2c28',
  '#ffa366',
  '#968b79',
  '#8c9a73',
  '#cf73c4',
  '#818e95',
]
const on = new Set([0, 6, 7, 9, 12, 15, 18, 19, 22])
function marquee(c, i, name, rnd) {
  const a = accents[i],
    lit = on.has(i)
  rect(c, 0, 0, 512, 84, '#0e1419')
  gradient(c, 4, 4, 504, 76, lit ? a + '47' : '#37424b', '#0d1419')
  rect(c, 8, 8, 496, 2, a)
  rect(c, 8, 74, 496, 2, a)
  rect(c, 9, 12, 494, 1, a + '66')
  rect(c, 9, 70, 494, 1, a + '66')
  const word = i === 0 ? 'PHARMACY' : name
  if (i === 0 || i === 18) {
    for (const side of [40, 472]) {
      if (i === 0) {
        c.shadowBlur = 10
        c.shadowColor = a
        rect(c, side - 6, 23, 12, 38, '#95ffce')
        rect(c, side - 19, 36, 38, 12, '#95ffce')
        c.shadowBlur = 0
      } else {
        for (let k = 0; k < 3; k++) rect(c, side - 17 - k * 3, 34 + k * 7, 34 + k * 6, 3, '#ffb09c')
      }
    }
  }
  text(
    c,
    word,
    256,
    44,
    i === 0 || i === 18 ? 360 : 450,
    i === 18 ? 54 : 51,
    lit ? (i === 18 ? '#fff1d7' : '#e5ffef') : a,
    lit ? a : null,
    i === 18 || i === 7 || i === 9,
  )
  weather(c, 512, 84, rnd, 44)
  for (let j = 0; j < 40; j++) rect(c, rnd() * 512, rnd() * 84, rnd() * 4, 1, '#000f1e73')
}
function poster(c, x, y, w, h, headline) {
  c.save()
  c.translate(x, y)
  c.rotate(-0.04)
  rect(c, 0, 0, w, h, '#abaaa0')
  rect(c, 0, 0, w, 10, '#85261d')
  text(c, headline, w / 2, 5, w * 0.91, 7, '#e9ddc7')
  c.fillStyle = '#262727'
  c.beginPath()
  c.moveTo(w * 0.5, 13)
  c.lineTo(w * 0.2, 31)
  c.lineTo(w * 0.8, 31)
  c.fill()
  text(c, '!', w * 0.5, 24, 2.4, 10, '#d5cbbb')
  for (let j = 34; j < h - 3; j += 3) rect(c, 3, j, w - 6, 1, '#494744')
  c.restore()
}

function shop(c, i, rnd) {
  const a = accents[i],
    lit = on.has(i)
  const shutter = !lit && i % 3 !== 1
  rect(c, 0, 0, 512, 256, '#0d141a')
  if (shutter) {
    gradient(c, 8, 5, 496, 240, '#465261', '#1b2930')
    for (let y = 9; y < 250; y += 7) {
      rect(c, 9, y, 494, 2, '#0a121c')
      rect(c, 9, y + 2, 494, 1, '#63747c88')
    }
    // Faded hand-painted warnings on galvanized rolling gates.
    const mark = ['KEEP OUT', 'NO HELP', 'EVACUATE', 'TURN BACK', 'CLOSED', 'STAY AWAY'][Math.floor(rnd() * 6)]
    if (i % 2 === 0) {
      c.save()
      c.translate(260, 130)
      c.rotate(-0.082)
      text(c, mark, 0, 0, 300, 39, i % 4 ? '#a9a59194' : '#ac4536aa')
      for (let k = 0; k < 45; k++) rect(c, rnd() * 290 - 145, rnd() * 17, 1, rnd() * 27, '#aa422e66')
      c.restore()
    }
    for (let j = 0; j < 3; j++) poster(c, 23 + j * 32, 64 + rnd() * 52, 25, 56, 'CAUTION')
  } else {
    const top = i === 18 ? '#3a1210' : i === 0 ? '#123729' : '#16262d'
    gradient(c, 0, 0, 512, 256, top, '#060d11')
    if (lit) {
      for (let k = 0; k < 6; k++) {
        const x = 35 + k * 85
        bloom(c, x, 69, 99, a, 0.26)
        if (i === 18) {
          rect(c, x, 0, 2, 51, '#090b10')
          rect(c, x - 15, 51, 30, 7, '#290f0c')
          rect(c, x - 16, 58, 32, 5, '#ffdda2')
          bloom(c, x, 62, 35, '#ffd094', 0.58)
          rect(c, x - 37, 136, 78, 9, '#140e11')
          for (let j = 0; j < 2; j++) {
            const xx = x - 34 + j * 42
            rect(c, xx, 155, 24, 12, '#5c211c')
            rect(c, xx + 9, 167, 5, 34, '#19181a')
          }
        } else {
          rect(c, x - 23, 29, 59, 4, '#dcf8f1')
          if (i === 12) {
            for (let j = 0; j < 2; j++) {
              const yy = 68 + j * 56
              rect(c, x - 26, yy, 56, 52, '#6f919c')
              c.beginPath()
              c.arc(x + 2, yy + 28, 18, 0, Math.PI * 2)
              c.fillStyle = '#0b1929'
              c.fill()
              c.strokeStyle = '#357089'
              c.lineWidth = 4
              c.stroke()
            }
          } else
            for (let y = 85; y < 186; y += 31) {
              for (let j = 0; j < 10; j++) {
                const h = 7 + rnd() * 15
                rect(
                  c,
                  x - 38 + j * 8,
                  y - h,
                  7,
                  h,
                  ['#618e80', '#463d33', '#bac0ae', '#ab6341', '#5c7879'][Math.floor(rnd() * 5)] + 'a0',
                )
              }
              rect(c, x - 42, y, 85, 5, '#061115')
            }
        }
      }
    }
    // Cool reflections, silhouettes and vertical rain traces.
    for (let k = 0; k < 65; k++) {
      const x = rnd() * 512,
        h = rnd() * 160
      rect(c, x, 183 - h, 6 + rnd() * 12, h, '#07141b32')
      if (k % 3 === 0) rect(c, x, 189 - h, 6, 4, '#e7bf7545')
    }
    gradient(c, 0, 118, 512, 92, '#0c131400', '#10131bdd')
    for (let x = 0; x <= 512; x += 84) {
      rect(c, x, 0, 9, 256, '#080e12')
      rect(c, x + 2, 0, 2, 256, '#374149')
    }
    for (const y of [39, 197]) rect(c, 0, y, 512, 8, '#091113')
    if (i % 3 || i === 18) {
      c.save()
      c.translate(292, 93)
      c.rotate(0.06)
      rect(c, -25, -8, 50, 17, '#10171c')
      text(c, i === 18 ? 'OPEN' : 'CLOSED', 0, 0, 39, 10, lit ? '#ff9f88' : '#d4d6c3', lit ? '#ff3429' : null)
      c.restore()
    }
    for (let k = 0; k < 3; k++) poster(c, 10 + k * 33, 90 + 27 * rnd(), 26, 49, k % 2 ? 'MISSING' : 'LOCKDOWN')
    if (i === 0 || i % 5 === 1 || i === 18) {
      c.save()
      c.translate(0, 154)
      c.rotate(-0.075)
      rect(c, 0, 0, 512, 10, '#d8ab49ec')
      for (let x = 30; x < 515; x += 122) text(c, 'POLICE LINE    DO NOT CROSS', x, 5, 105, 6, '#23190d')
      c.restore()
    }
    if (i % 2 === 1 || !lit) {
      for (let x = -200; x < 550; x += 23) {
        line(c, x, 0, x + 166, 234, 1.3, '#0d151be0')
        line(c, x + 166, 0, x, 234, 1.3, '#0d151be0')
      }
    }
  }
  for (let j = 0; j < 220; j++) {
    const x = rnd() * 512
    rect(c, x, 0, 0.3 + rnd() * 0.8, 10 + rnd() * 201, '#e0f8ff14')
    rect(c, x, 190 + rnd() * 60, 1 + rnd() * 4, 6 + rnd() * 20, '#03080ba0')
  }
  weather(c, 512, 256, rnd, 370)
  gradient(c, 0, 0, 512, 41, '#020508af', '#03070b00')
}

function blade(c, word, a) {
  rect(c, 0, 0, 128, 512, '#0d1216')
  rect(c, 4, 4, 120, 504, a + '36')
  for (const x of [8, 116]) {
    rect(c, x, 10, 3, 492, a)
    rect(c, x + 1, 10, 1, 492, '#fff3be')
  }
  for (const y of [10, 499]) rect(c, 8, y, 111, 3, a)
  const gap = 443 / word.length
  for (let j = 0; j < word.length; j++)
    text(c, word[j], 64, 36 + (j + 0.5) * gap, 65, Math.min(92, gap * 0.98), '#ffe4cb', a)
}

function warning(c, i, rnd) {
  const dark = '#212427',
    paper = '#dfd3ad'
  const stripe = i % 2 ? '#9f2920' : '#cf831b'
  rect(c, 0, 0, 256, 336, paper)
  for (let k = 0; k < 8; k++) {
    const x = k * 32 - 6
    for (const y of [6, 309]) line(c, x, y + 22, x + 16, y, 11, dark)
  }
  rect(c, 0, 34, 256, 25, dark)
  text(c, 'NYC   /   EMERGENCY MANAGEMENT', 128, 47, 220, 14, paper)
  rect(c, 0, 64, 256, 62, stripe)
  text(c, ['LOCKDOWN', 'RESTRICTED', 'EVACUATE', 'CURFEW'][i], 128, 96, 225, 47, paper)
  c.fillStyle = dark
  c.beginPath()
  c.moveTo(128, 139)
  c.lineTo(80, 215)
  c.lineTo(176, 215)
  c.fill()
  text(c, '!', 128, 188, 10, 46, paper)
  text(c, ['DO NOT ENTER', 'INFECTED AREA', 'LEAVE THE AREA', 'STAY INDOORS'][i], 128, 242, 213, 27, dark)
  rect(c, 19, 265, 218, 3, dark)
  text(c, 'BY ORDER OF THE CITY OF NEW YORK', 128, 284, 218, 12, dark)
  weather(c, 256, 336, rnd, 330)
  for (let j = 0; j < 58; j++) rect(c, rnd() * 256, rnd() * 336, rnd() * 8, 1.3, '#28232666')
}

function materials(rnd) {
  const upper = paint(2048, 1024),
    retail = paint(2048, 2048)
  for (let i = 0; i < 32; i++) {
    upper.save()
    upper.translate((i % 8) * 128, Math.floor(i / 8) * 256)
    upper.beginPath()
    upper.rect(0, 0, 128, 256)
    upper.clip()
    glass(upper, i, rnd)
    upper.restore()
  }
  WINGS.forEach((wing, q) =>
    wing.slice(1).forEach((name, n) => {
      const i = q * 6 + n
      upper.save()
      upper.translate(1024 + (i % 2) * 512, Math.floor(i / 2) * 85)
      marquee(upper, i, name, rnd)
      upper.restore()
      retail.save()
      retail.translate((i % 4) * 512, Math.floor(i / 4) * 256)
      retail.beginPath()
      retail.rect(0, 0, 512, 256)
      retail.clip()
      shop(retail, i, rnd)
      retail.restore()
    }),
  )
  ;['DINER', 'HOTEL', 'PAWN', 'WASH', 'DELI', 'BAR', 'PARK', 'PIZZA'].forEach((name, i) => {
    retail.save()
    retail.translate(i * 128, 1536)
    blade(retail, name, accents[[18, 7, 6, 12, 9, 22, 2, 15][i]])
    retail.restore()
  })
  const cardNoise = dice(614)
  for (let i = 0; i < 4; i++) {
    retail.save()
    retail.translate(1024 + i * 256, 1536)
    retail.beginPath()
    retail.rect(0, 0, 256, 336)
    retail.clip()
    warning(retail, i, cardNoise)
    retail.restore()
  }
  for (let i = 0; i < 4; i++) {
    const y = 1873 + 43 * i
    rect(retail, 1024, y, 1024, 43, ['#78553d', '#593c29', '#725942', '#8d7153'][i])
    for (let k = 0; k < 244; k++) {
      const x = 1024 + cardNoise() * 1024
      rect(
        retail,
        x,
        y + cardNoise() * 39,
        4 + cardNoise() * 212,
        0.5 + cardNoise() * 1.5,
        k % 3 ? '#100b071f' : '#d7c4a622',
      )
    }
    rect(retail, 1024, y, 1024, 2, '#d8bd8b88')
    rect(retail, 1024, y + 41, 1024, 2, '#100e0ab4')
  }
  const city = paint(256, 512)
  rect(city, 0, 0, 256, 512, '#121d26')
  for (let y = 4; y < 512; y += 16)
    for (let x = 4; x < 256; x += 16) {
      rect(city, x, y, 8, 10, rnd() > 0.968 ? (rnd() > 0.3 ? '#c6a979' : '#7b9ea5') : '#080e14')
    }
  const halo = paint(128, 128)
  const g = halo.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [v, a] of [
    [0, 0.84],
    [0.12, 0.59],
    [0.35, 0.22],
    [0.7, 0.05],
    [1, 0],
  ])
    g.addColorStop(v, 'rgba(255,255,255,' + a + ')')
  rect(halo, 0, 0, 128, 128, g)
  patina(upper, 0.04)
  patina(retail, 0.055)
  const basic = (opts) => new T.MeshBasicMaterial({ vertexColors: true, ...opts })
  const diffuse = (opts) => new T.MeshLambertMaterial({ vertexColors: true, ...opts })
  return {
    wall: diffuse({ map: brickwork(rnd) }),
    steel: diffuse({}),
    neon: basic({}),
    upper: basic({ map: map(upper) }),
    retail: basic({ map: map(retail) }),
    city: basic({ map: map(city, true) }),
    halo: basic({ map: map(halo), transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
  }
}

const UNIT_UV = [0, 0, 1, 1]
const ink = new Map()
function rgb(hex) {
  if (hex.isColor) return hex
  if (!ink.has(hex)) ink.set(hex, new T.Color(hex).convertSRGBToLinear())
  return ink.get(hex)
}
const crop = (x, y, w, h, tall = 2048) => [
  (x + 1) / 2048,
  1 - (y + h - 1) / tall,
  (x + w - 1) / 2048,
  1 - (y + 1) / tall,
]
const scale = (c, a) => rgb(c).clone().multiplyScalar(a)

// Non-index-sharing faces give hard edges without per-object scene nodes.
// Split meshes by block / material so the camera can drop whole blocks.
function builder(scene, mat) {
  const batches = {}
  let ox = 0,
    oz = 0,
    nx = 0,
    nz = 1
  const frame = (x, z, a, b) => {
    ox = x
    oz = z
    nx = a
    nz = b
  }
  function quad(key, a, b, c, d, color, uv = UNIT_UV) {
    const m = batches[key] ?? (batches[key] = { p: [], c: [], uv: [], idx: [] })
    const j = m.p.length / 3
    const { r, g, b: blue } = rgb(color)
    for (const v of [a, b, c, d]) {
      m.p.push(ox + v[0] * nz + v[2] * nx, v[1], oz - v[0] * nx + v[2] * nz)
      m.c.push(r, g, blue)
    }
    if (mat[key].map) m.uv.push(uv[0], uv[1], uv[2], uv[1], uv[2], uv[3], uv[0], uv[3])
    m.idx.push(j, j + 1, j + 2, j, j + 2, j + 3)
  }
  function face(key, x, y, z, w, h, col, uv = UNIT_UV) {
    const l = x - w * 0.5,
      r = x + w * 0.5,
      b = y - h * 0.5,
      t = y + h * 0.5
    quad(key, [l, b, z], [r, b, z], [r, t, z], [l, t, z], col, uv)
  }
  function side(key, x, y, z, w, h, dir, col, uv = UNIT_UV) {
    const l = z + dir * w * 0.5,
      r = z - dir * w * 0.5,
      b = y - h * 0.5,
      t = y + h * 0.5
    quad(key, [x, b, l], [x, b, r], [x, t, r], [x, t, l], col, uv)
  }
  function box(x, y, z, w, h, d, col, key = 'steel') {
    const l = x - w * 0.5,
      r = x + w * 0.5,
      b = y - h * 0.5,
      t = y + h * 0.5,
      f = z + d * 0.5,
      k = z - d * 0.5
    const a = [l, b, f],
      p = [r, b, f],
      q = [r, t, f],
      s = [l, t, f],
      v = [l, b, k],
      u = [r, b, k],
      i = [r, t, k],
      j = [l, t, k]
    quad(key, a, p, q, s, col)
    quad(key, u, v, j, i, col)
    quad(key, v, a, s, j, col)
    quad(key, p, u, i, q, col)
    quad(key, s, q, i, j, col)
    quad(key, v, u, p, a, col)
  }
  // Thin rectangular rails need no end caps where they meet beams.
  function rod(a, b, r, col, key = 'steel') {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      dz = b[2] - a[2]
    const n = Math.hypot(dx, dy),
      l = Math.hypot(dx, dy, dz)
    const u = n > 1e-5 ? -dy / n : 1,
      v = n > 1e-5 ? dx / n : 0
    const q = (-dz * v) / l,
      s = (dz * u) / l,
      t = (dx * v - dy * u) / l
    const pt = (p, i, j) => [p[0] + r * (i * u + j * q), p[1] + r * (i * v + j * s), p[2] + r * j * t]
    const a1 = pt(a, 1, 1),
      a2 = pt(a, -1, 1),
      a3 = pt(a, -1, -1),
      a4 = pt(a, 1, -1)
    const b1 = pt(b, 1, 1),
      b2 = pt(b, -1, 1),
      b3 = pt(b, -1, -1),
      b4 = pt(b, 1, -1)
    quad(key, a1, a2, b2, b1, col)
    quad(key, a2, a3, b3, b2, col)
    quad(key, a3, a4, b4, b3, col)
    quad(key, a4, a1, b1, b4, col)
  }
  function finish() {
    for (const [key, v] of Object.entries(batches)) {
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(v.p, 3))
      g.setAttribute('color', new T.Float32BufferAttribute(v.c, 3))
      if (v.uv.length) g.setAttribute('uv', new T.Float32BufferAttribute(v.uv, 2))
      g.setIndex(v.idx)
      if (mat[key].isMeshLambertMaterial) g.computeVertexNormals()
      g.computeBoundingSphere()
      const mesh = new T.Mesh(g, mat[key])
      mesh.name = 'Tenement / ' + key
      scene.add(mesh)
    }
  }
  return { frame, face, side, box, rod, quad, finish }
}

function rooftop(b, x, y, z, rnd) {
  const { box, rod, quad } = b
  const iron = 0x22272b
  const radius = 1.36 + rnd() * 0.5,
    base = y + 2.2,
    top = base + 3.65
  for (const j of [-1, 1]) {
    for (const i of [-1, 1]) box(x + i, y + 1.1, z + j, 0.14, 2.2, 0.14, iron)
    rod([x - 1, y, z + j], [x + 1, base, z + j], 0.04, iron)
    rod([x + 1, y, z + j], [x - 1, base, z + j], 0.04, iron)
  }
  box(x, base, z, 3.25, 0.2, 3.25, iron)
  for (let i = 0; i < 18; i++) {
    const pt = (j, h, r = radius) => [
      x + r * Math.sin((j * Math.PI) / 9),
      h,
      z + r * Math.cos((j * Math.PI) / 9),
    ]
    quad('steel', pt(i, base), pt(i + 1, base), pt(i + 1, top), pt(i, top), scale(0x604534, 0.7 + rnd() * 0.5))
    for (const h of [base + 0.24, base + 1.15, base + 2.15, top - 0.35]) {
      quad(
        'steel',
        pt(i, h, radius + 0.03),
        pt(i + 1, h, radius + 0.03),
        pt(i + 1, h + 0.085, radius + 0.03),
        pt(i, h + 0.085, radius + 0.03),
        iron,
      )
    }
    const tip = [x, top + 1.25, z]
    quad('steel', pt(i, top, radius + 0.16), pt(i + 1, top, radius + 0.16), tip, tip, 0x323d45)
  }
  for (const s of [-0.25, 0.25])
    rod([x + s, y, z + radius + 0.15], [x + s, top + 0.4, z + radius + 0.15], 0.032, iron)
  for (let h = y + 0.25; h < top; h += 0.4)
    rod([x - 0.25, h, z + radius + 0.15], [x + 0.25, h, z + radius + 0.15], 0.027, iron)
}

function stairs(b, x, bottom, pitch, floors, rnd) {
  const { box, rod } = b
  const metal = rnd() > 0.5 ? 0x313337 : 0x282d2e
  const width = 3.64
  for (let i = 0; i < floors; i++) {
    const y = bottom + i * pitch,
      l = x - width / 2,
      r = x + width / 2
    box(x, y, 0.81, width, 0.12, 1.56, metal)
    box(x, y + 0.98, 1.55, width, 0.068, 0.07, metal)
    box(x, y + 0.25, 1.55, width, 0.05, 0.05, metal)
    for (let n = 0; n <= 16; n++)
      rod([l + (n * width) / 16, y, 1.55], [l + (n * width) / 16, y + 1, 1.55], 0.021, metal)
    for (const sx of [l, r]) {
      rod([sx, y + 0.97, 0], [sx, y + 0.97, 1.55], 0.036, metal)
      for (let j = 0.2; j < 1.55; j += 0.28) rod([sx, y, j], [sx, y + 0.97, j], 0.021, metal)
      rod([sx, y - 0.77, 0], [sx, y, 1.5], 0.052, metal)
    }
    if (i + 1 >= floors) continue
    const dir = i % 2 ? 1 : -1,
      start = x - 1.3 * dir
    for (const depth of [0.41, 1.13]) {
      rod([start, y, depth], [start + 2.6 * dir, y + pitch, depth], 0.069, metal)
      rod([start, y + 0.78, depth], [start + 2.6 * dir, y + pitch + 0.78, depth], 0.038, metal)
    }
    for (let k = 1; k < 12; k++) {
      const tx = start + (dir * 2.6 * k) / 12,
        ty = y + (pitch * k) / 12
      box(tx, ty, 0.77, 0.26, 0.05, 0.76, metal)
      if (k % 2 === 0) rod([tx, ty, 1.13], [tx, ty + 0.8, 1.13], 0.02, metal)
    }
  }
  for (const d of [-0.3, 0.3]) rod([x + 1 + d, 2.74, 1.63], [x + 1 + d, bottom + 1, 1.63], 0.032, metal)
  for (let y = 2.86; y < bottom + 0.91; y += 0.32) rod([x + 0.7, y, 1.63], [x + 1.3, y, 1.63], 0.03, metal)
}

// Projecting blades read on approach up the avenue in either direction.
function projecting(b, x, slot) {
  const { box, side } = b
  const i = [18, 7, 6, 12, 9, 22, 2, 15][slot],
    a = accents[i]
  const h = slot === 0 ? 5.04 : 4.81
  const y = 4.09 + h * 0.5
  for (const off of [-0.36, 0.36]) box(x, y + h * off, 1.12, 0.14, 0.16, 2.24, 0x202633)
  box(x, y, 1.76, 0.38, h, 1.48, 0x303339)
  for (const s of [-1, 1]) {
    side('retail', x + s * 0.2, y, 1.76, 1.46, h - 0.04, s, 0xffffff, crop(slot * 128, 1536, 128, 512))
    side('halo', x + s * 0.23, y, 1.76, 6, h * 1.72, s, scale(a, 0.12))
    for (const off of [-0.43, 0.43]) side('halo', x + s * 0.24, y + h * off, 1.76, 3.2, 3.4, s, scale(a, 0.13))
  }
  box(x, y, 2.52, 0.14, h - 0.24, 0.035, a, 'neon')
  b.face('halo', x, y, 2.55, 2.2, h * 1.5, scale(a, 0.38))
  b.face('halo', x, y, 0.32, 8, h * 2.2, scale(a, 0.25))
}

function pharmacy(b, x) {
  const { box, side } = b
  const a = '#24ff99',
    y = 5.52,
    z = 1.83
  for (const d of [-0.31, 0.31]) box(x, y + d, 1.15, 0.19, 0.1, 2.3, 0x143233)
  const parts = [
    [2.3, 0.78],
    [0.78, 2.3],
  ]
  for (const [w, h] of parts) box(x, y, z, 0.28, h + 0.13, w + 0.13, 0x132f30)
  for (const s of [-1, 1]) {
    for (const [w, h] of parts) {
      side('neon', x + s * 0.15, y, z, w, h, s, a)
      side('neon', x + s * 0.16, y, z, w - 0.12, h - 0.12, s, 0x06442f)
      side('neon', x + s * 0.17, y, z, w - 0.28, h - 0.28, s, 0xa2ffbc)
    }
    side('halo', x + s * 0.2, y, z, 8, 8, s, scale(a, 0.75))
  }
  box(x, y, 3.06, 0.12, 0.77, 0.03, a, 'neon')
  b.face('halo', x, y, 3.09, 3, 3, scale(a, 0.45))
}

function storefront(b, id, w, rnd) {
  const { box, face, quad, rod } = b
  const hw = w / 2,
    span = w - 0.64
  const a = accents[id],
    lit = on.has(id)
  face('retail', 0, 1.65, 0.075, span, 3.02, 0xffffff, crop((id % 4) * 512, Math.floor(id / 4) * 256, 512, 256))
  box(0, 3.66, 0.17, span + 0.14, 0.94, 0.33, 0x26282a)
  face(
    'upper',
    0,
    3.66,
    0.34,
    span,
    0.9,
    0xffffff,
    crop(1024 + (id % 2) * 512, Math.floor(id / 2) * 85, 512, 84, 1024),
  )
  box(0, 0.21, 0.08, span, 0.37, 0.18, 0x515456)
  for (const x of [-hw + 0.2, hw - 0.2]) {
    box(x, 2.14, 0.121, 0.37, 4.25, 0.24, 0x585552)
    box(x, 0.67, 0.162, 0.41, 1.08, 0.31, 0x4b4f51)
    box(x, 3.11, 0.2, 0.47, 0.22, 0.39, 0x69645f)
  }
  // Painted service conduit, utility boxes and paper orders on shop glass.
  const sx = hw - 0.22
  rod([sx, 0.16, 0.306], [sx, 3.17, 0.306], 0.048, 0x332e29)
  for (const y of [0.35, 1.42, 2.69]) box(sx, y, 0.304, 0.166, 0.054, 0.124, 0x565855)
  box(sx, 1.96, 0.31, 0.21, 0.36, 0.173, 0x4a5253)
  box(sx, 2.014, 0.398, 0.1, 0.051, 0.022, 0x0c1a1b)
  if (id % 4 !== 3) {
    const px = span * (id % 2 ? -0.092 : 0.086)
    const off = id % 2 ? 0.036 : -0.043
    const pt = (x, y) => [px + x, 1.61 + y + x * off, 0.162]
    quad(
      'retail',
      pt(-0.245, -0.32),
      pt(0.245, -0.32),
      pt(0.245, 0.32),
      pt(-0.245, 0.32),
      0xa89f94,
      crop(1024 + (Math.floor(id / 3) % 4) * 256, 1536, 256, 336),
    )
  }
  // Extruded sliding doors, key escutcheons and the rain drip edge.
  for (const x of [-span / 6, span / 6]) box(x, 1.63, 0.11, 0.098, 2.98, 0.1, 0x25262a)
  for (const x of [-0.115, 0.115]) box(x, 1.41, 0.142, 0.04, 0.5, 0.17, 0x73797e)
  box(0, 3.13, 0.31, span + 0.02, 0.08, 0.63, 0x1b252d)
  if (lit) {
    box(0, 3.076, 0.48, span * 0.93, 0.036, 0.044, scale(a, 1.7), 'neon')
    face('halo', 0, 3.1, 0.51, span * 1.5, 0.93, scale(a, 0.58))
    face('halo', 0, 3.66, 0.37, span * 1.5, 3.65, scale(a, 0.055))
    face('halo', 0, 3.53, 0.17, span * 1.5, 8.7, scale(a, 0.29))
    for (const x of [-hw + 0.22, hw - 0.22]) face('halo', x, 3, 0.31, 1.5, 6, scale(a, 0.39))
  }
  if (id % 5 === 2 || [3, 9, 13, 15, 19, 21].includes(id)) {
    const tint = id % 3 ? 0x682928 : 0x204439
    const count = 21
    for (let k = 0; k < count; k++) {
      const x = -span / 2 + (span * k) / count,
        y = x + span / count
      const col = k % 3 === 0 ? 0xa69977 : tint
      quad('steel', [x, 2.7, 1.29], [y, 2.7, 1.29], [y, 3.12, 0.23], [x, 3.12, 0.23], col)
      const depth = 0.18 + rnd() * 0.085
      face('steel', (x + y) / 2, 2.71 - depth * 0.5, 1.29, y - x, depth, col)
    }
    box(0, 2.71, 1.26, span, 0.065, 0.08, 0x303942)
    for (const s of [-1, 1]) rod([(s * span) / 2, 2.31, 0.2], [(s * span) / 2, 2.72, 1.26], 0.035, 0x262b32)
  }
  if (id % 3 === 1 || [0, 6, 12, 18, 14].includes(id)) {
    for (let i = 0; i < 4; i++) {
      const x = (i % 2 ? 1 : -1) * (span * 0.335)
      const y = 0.79 + (i >> 1) * 0.82
      const tilt = (rnd() - 0.5) * 0.92,
        z = 0.17 + i * 0.031
      const dx = span * 0.15
      const q = (p, h) => [x + dx * p, y + h + p * tilt, z]
      quad(
        'retail',
        q(-1, -0.112),
        q(1, -0.112),
        q(1, 0.112),
        q(-1, 0.112),
        lit ? 0xb8a49a : 0x878990,
        crop(1024, 1873 + 43 * i, 1024, 43),
      )
      for (const k of [-1, 1]) {
        const p = q(k * 0.9, 0)
        box(p[0], p[1], z + 0.02, 0.032, 0.035, 0.028, 0x222527)
      }
    }
  }
}

function elevation(b, id, width, levels, brick, height, rnd) {
  const { box, quad, face, rod } = b
  const half = width / 2,
    pitch = (height - 4.4) / levels
  const crown = scale(brick, 0.86)
  const depth = 10
  face('wall', 0, height / 2 + 0.28, 0, width, height + 0.58, brick, [0, 0, width / 4.7, height / 4.7])
  for (const s of [-1, 1]) {
    // Adjacent wings already supply the outer side of a corner property.
    const sameAxis = id < 6 || id >= 18 ? 1 : -1
    if (id % 3 === 0 && s === sameAxis * (id % 6 === 0 ? -1 : 1)) continue
    b.side('wall', half * s, height / 2 + 0.1, -depth / 2, depth, height + 0.4, s, scale(brick, 0.68), [
      0,
      0,
      depth / 4.7,
      height / 4.7,
    ])
  }
  box(0, height, -depth / 2, width, 0.37, depth, crown)
  box(0, 4.27, 0.16, width, 0.26, 0.38, 0x776d66)
  box(0, 4.43, 0.24, width, 0.12, 0.55, 0x92877a)
  for (const [h, d] of [
    [-0.29, 0.17],
    [0, 0.47],
    [0.22, 0.29],
    [0.48, 0.41],
  ])
    box(0, height + h, d * 0.5, width, 0.17, d, crown)
  for (let x = -half + 0.28; x < half - 0.06; x += 0.57) box(x, height - 0.24, 0.2, 0.17, 0.37, 0.39, crown)
  for (const x of [-half + 0.135, half - 0.135])
    box(x, height * 0.5 + 0.48, 0.043, 0.19, height - 0.51, 0.1, crown)
  storefront(b, id, width, rnd)
  const cols = Math.max(3, Math.floor((width - 0.75) / 2.29))
  const spacing = (width - 0.55) / cols
  for (let n = 0; n < levels; n++) {
    const y = 4.6 + (n + 0.5) * pitch
    if (n % 3 === 2) box(0, y - pitch * 0.5, 0.05, width, 0.083, 0.121, 0x77655b)
    for (let k = 0; k < cols; k++) {
      const x = (k - (cols - 1) / 2) * spacing
      const tile = Math.floor(rnd() * 32)
      const w = 1.28 + (id % 4) * 0.085
      face(
        'upper',
        x,
        y,
        0.03,
        w,
        2.18,
        0xffffff,
        crop((tile % 8) * 128, Math.floor(tile / 8) * 256, 128, 256, 1024),
      )
      box(x, y - 1.12, 0.11, w + 0.25, 0.16, 0.3, 0x706b65)
      box(x, y + 1.105, 0.065, w + 0.12, 0.13, 0.155, 0x6f6662)
      if (tile > 22) {
        const warm = tile > 25
        face('halo', x, y, 0.105, 3.3, 4.1, scale(warm ? 0xffa15b : 0x69b7ca, 0.135))
      }
      if (rnd() < 0.14) {
        box(x, y - 0.77, 0.256, 0.84, 0.53, 0.51, 0x8c8c7c)
        for (let j = 0; j < 6; j++) face('steel', x, y - 0.91 + j * 0.058, 0.52, 0.63, 0.026, 0x262b2d)
        box(x, y - 0.77, 0.532, 0.061, 0.4, 0.04, 0x6a6b67)
      }
    }
  }
  if (id % 3 !== 2) {
    const left = id % 4 === 0 || id === 6
    const sign = id === 0 || id === 6 || id === 7 || id === 12 || id === 18
    const escapeX = sign
      ? (id === 0 ? 1 : -1) * Math.min(half - 2.04, spacing * 1.05)
      : (left ? -1 : 1) * (half - 2.28)
    stairs(b, escapeX, 4.6 + pitch * 0.5 - 1.17, pitch, levels, rnd)
  }
  // Masonry parapet stacks and radio masts against the fog.
  const antenna = half - 0.77
  box(-antenna, height + 0.56, -0.9, 0.78, 2.25, 0.81, 0x694032)
  box(-antenna, height + 1.68, -0.9, 1.04, 0.24, 1.1, 0x5c514c)
  if (id % 2 === 0) {
    box(antenna, height + 1.8, -0.9, 0.065, 3.98, 0.064, 0x252c33)
    for (let i = 0; i < 3; i++)
      rod(
        [antenna - 1 + i * 0.2, height + 2.8 + i * 0.41, -0.9],
        [antenna + 1 - i * 0.2, height + 2.8 + i * 0.41, -0.9],
        0.026,
        0x292c2f,
      )
    rod([antenna, height + 2.23, -0.9], [antenna - 2.2, height, -0.9], 0.014, 0x151d1f)
  }
  if ([0, 4, 7, 10, 13, 17, 18, 20, 22].includes(id)) rooftop(b, -0.45, height + 0.12, -3.3, rnd)
  if (id === 0) pharmacy(b, 2.0)
  if (id === 18) projecting(b, 0.42, 0)
  if (id === 7) projecting(b, 2.82, 1)
  if (id === 6) projecting(b, 2.83, 2)
  if (id === 12) projecting(b, 1.5, 3)
  if (id === 9) projecting(b, 3.14, 4)
  if (id === 22) projecting(b, 2.4, 5)
  if (id === 15) projecting(b, 2.34, 7)
}

function skyline(b, rnd) {
  const { face, rod, box, frame } = b
  const directions = [
    [0, 1, 44],
    [1, 0, 42],
    [-1, 0, 42],
    [0, -1, 36],
  ]
  for (const [nx, nz, len] of directions) {
    frame(-nx * len, -nz * len, nx, nz)
    for (let i = -5; i <= 5; i++) {
      const x = i * 10.5 + (rnd() - 0.5) * 3
      const w = 8.5 + rnd() * 7
      const h = i === 0 ? 17 : rnd() * 16 + 15
      const d = -9 - rnd() * 10
      const col = scale(0xb5cfdf, 0.75 + rnd() * 0.25)
      face('city', x, h / 2, d, w, h, col, [0, 0, w / 20, h / 46])
      box(x, h + 0.32, d - 0.19, w, 0.63, 0.35, 0x202934)
      box(x - w * 0.21, h + 0.72, d - 0.33, w * 0.22, 2.48, 0.68, 0x1d2830)
      if (i === 0 || i === 2 || i === -2) rooftop(b, x + 2.7, h + 0.12, d - 1.24, rnd)
      const rear = d - 7 - rnd() * 3,
        tall = 34 + rnd() * 27
      const tx = x + 2.5
      face('city', tx, tall / 2, rear, w, tall, 0x809bac, [0, 0, w / 17, tall / 46])
      box(tx, tall + 0.7, rear - 1, w * 0.69, 2.3, 2, 0x243036)
      box(tx, tall + 1.7, rear - 1, w * 0.45, 3.2, 2, 0x141b23)
      box(tx, tall + 3.8, rear - 1, 0.17, 6, 0.2, 0x141b23)
      box(tx, tall + 6.65, rear - 1, 0.22, 0.21, 0.22, 0xd53122, 'neon')
    }
    // Scaffolding wires across each approach. The two directions share a
    // curve but small height and phase changes keep bundles from reading flat.
    const width = nx ? 9 : 11
    for (const along of [12.25, 20, 30]) {
      const count = along === 12.25 ? 3 : 2
      const a = len - along,
        start = 8.3 + rnd() * 3.2,
        end = start + (rnd() - 0.5) * 4
      for (let j = 0; j < count; j++) {
        const sag = 1.1 + rnd() * 1.8,
          side = rnd() - 0.5
        const curve = (t) => [
          width * (2 * t - 1),
          start + t * (end - start) - sag * 4 * t * (1 - t) + j * 0.125,
          a + j * 0.32 + side * Math.sin(t * 3.14),
        ]
        for (let h = 0; h < 14; h++) rod(curve(h / 14), curve((h + 1) / 14), j ? 0.017 : 0.027, 0x161b20)
      }
    }
  }
}

export function buildBlocks(scene) {
  const rnd = dice(0x5c1ed),
    mat = materials(rnd)
  const masonry = [0xad6452, 0xb99879, 0xae7454, 0x805441, 0x926653, 0x976353, 0x938c79, 0x855846]
  for (let q = 0; q < 4; q++) {
    const [sx, sz] = WINGS[q][0]
    const b = builder(scene, mat)
    // The first buildings of each wing are two sides of a single property.
    for (const sideStreet of [false, true]) {
      const start = sideStreet ? 11 : 9
      const end = sideStreet ? 42 : sz < 0 ? 44 : 36
      const cuts = [start, sideStreet ? 21 : sz < 0 ? 21 : 19, end - (end - start) * 0.32, end + 2.5]
      for (let k = 0; k < 3; k++) {
        const id = q * 6 + (sideStreet ? 3 : 0) + k
        const width = cuts[k + 1] - cuts[k],
          middle = cuts[k] + width / 2
        if (sideStreet) b.frame(sx * middle, sz * 9, 0, -sz)
        else b.frame(sx * 11, sz * middle, -sx, 0)
        const key = k ? id : q * 6
        const layers = k ? 3 + Math.floor(rnd() * 4) : [4, 5, 5, 4][q]
        const h = 4.62 + layers * (k ? 3.18 + rnd() * 0.35 : 3.31)
        elevation(b, id, width, layers, masonry[key % 8], h, rnd)
      }
    }
    b.finish()
  }
  const distant = builder(scene, mat)
  skyline(distant, rnd)
  distant.finish()
}
