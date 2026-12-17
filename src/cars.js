import * as T from 'three'

// A local atlas keeps the street fleet down to a single paint material. All
// badging, dents, reflections and shattered windows are drawn from scratch.
const pi = Math.PI,
  tau = 2 * pi
const tiles = {
  sedan: [0, 0, 1024, 160],
  cab: [0, 160, 1024, 160],
  patrol: [0, 320, 1024, 160],
  windshield: [0, 480, 512, 256],
  rear: [512, 480, 512, 256],
  hood: [0, 736, 512, 288],
  damage: [512, 736, 512, 288],
  glass: [1024, 0, 512, 256],
  broken: [1536, 0, 512, 256],
  tire: [1024, 256, 256, 256],
  hub: [1280, 256, 256, 256],
  grille: [1536, 256, 512, 128],
  lights: [1536, 384, 512, 128],
  roof: [1024, 512, 512, 296],
  shield: [1536, 512, 512, 296],
  taxi: [1024, 808, 320, 96],
  plate: [1024, 904, 320, 112],
  precinct: [1344, 808, 320, 96],
  medallion: [1344, 904, 320, 112],
  plain: [2024, 976, 20, 20],
}
function fleetPaint() {
  let seed = 325
  const r = () => ((seed = Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const canvas = document.createElement('canvas')
  canvas.width = 2048
  canvas.height = 1024
  const c = canvas.getContext('2d')
  function rect(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function dot(x, y, radius, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, radius, 0, tau)
    c.fill()
  }
  function text(x, y, label, size, width, color, strong = 'bold') {
    c.font = strong + ' ' + size + 'px Arial,sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = color
    c.fillText(label, x, y, width)
  }
  function path(p, width, color, fill = false) {
    c.beginPath()
    c.moveTo(...p[0])
    for (let i = 1; i < p.length; i++) c.lineTo(...p[i])
    if (fill) {
      c.fillStyle = color
      c.fill()
    } else {
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke()
    }
  }
  function tile(key, draw) {
    const [x, y, w, h] = tiles[key]
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.rect(0, 0, w, h)
    c.clip()
    draw(w, h)
    c.restore()
  }
  function gradient(w, h, ...colors) {
    const g = c.createLinearGradient(0, 0, 0, h)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    rect(0, 0, w, h, g)
  }
  function age(w, h) {
    c.save()
    for (let i = 0; i < 2800; i++) {
      const x = r() * w,
        y = r() * h
      c.globalAlpha = 0.02 + r() * 0.18
      rect(x, y, 0.8 + r() * 2, r() < 0.052 ? r() * 51 : r() * 2.7, r() < 0.72 ? '#17181b' : '#ffffff')
    }
    for (let i = 0; i < 92; i++) {
      const x = r() * w,
        y = r() * h
      c.globalAlpha = 0.06 + r() * 0.27
      path(
        [
          [x, y],
          [x + 3, y - 2],
          [x + r() * 52, y - r() * 6],
        ],
        r() * 1.6,
        '#ffffff',
      )
    }
    c.restore()
  }
  function stains(x, y) {
    c.save()
    c.translate(x, y)
    for (let i = 0; i < 300; i++) {
      const s = r() ** 2,
        u = (r() - 0.5) * 185 * s,
        v = (r() - 0.5) * 133 * s
      dot(u, v, r() ** 5 * 11 + 0.4, 'rgba(76,0,4,.71)')
      if (i % 11 === 0) rect(u, v, r() * 2, 64 * r(), 'rgba(67,3,6,.86)')
    }
    c.restore()
  }
  function breakGlass(x, y, s) {
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    const inner = []
    for (let i = 0; i < 17; i++) {
      c.rotate(tau / 17)
      const d = r() * 107 + 35
      path(
        [
          [0, 0],
          [7, 24],
          [0, 32],
          [7, 66],
          [r() * 22, d],
        ],
        0.5 + r(),
        'rgba(195,221,224,.45)',
      )
      for (let j = 0; j < 5; j++) {
        const off = 16 + j * 10 + r() * 8
        path(
          [
            [4, off],
            [10, off * 0.82],
            [off * 0.43, off - 0.3],
          ],
          r() + 0.27,
          'rgba(183,228,237,.43)',
        )
      }
      const rad = 10 + r() * 26
      inner.push([rad * Math.sin((i * tau) / 17), rad * Math.cos((i * tau) / 17)])
    }
    path(inner, 1, '#080f12', true)
    path(inner, 1.8, '#a5c1c4')
    c.restore()
  }
  rect(0, 0, 2048, 1024, 'white')
  for (const k of ['sedan', 'cab', 'patrol'])
    tile(k, (w, h) => {
      gradient(w, h, '#c2c6c3', '#ffffff', '#d9dbdb', '#b2b1b0', '#6b6665')
      rect(0, 9, w, 2, '#ffffff')
      if (k === 'cab') {
        for (let i = 0; i < 101; i++) rect(10 * i, 15 + 10 * (i % 2), 10, 10, '#121312')
        dot(505, 66, 25, '#1b1c20')
        text(505, 68, 'T', 44, 39, 'white', '900')
        text(429, 67, 'NYC', 45, 91, '#1b1c20', '900')
        text(615, 66, 'TAXI', 47, 95, '#1b1c20', '900')
        text(898, 53, '5Y72', 23, 91, '#1b1c20')
      } else if (k === 'patrol') {
        rect(0, 13, w, 5, '#143266')
        rect(0, 23, w, 48, '#123970')
        rect(0, 78, w, 5, '#123970')
        text(540, 49, 'P O L I C E', 46, 242, '#ffffff', '900')
        text(536, 97, 'CITY OF NEW YORK', 18, 240, '#1b3352')
        text(124, 49, '9 1 1', 32, 74, 'white')
        text(902, 48, '0728', 31, 114, 'white')
        path(
          [
            [312, 31],
            [337, 22],
            [362, 31],
            [357, 71],
            [337, 86],
            [317, 71],
          ],
          0,
          '#ddac51',
          true,
        )
        dot(337, 49, 15, '#184774')
        text(337, 51, 'NY', 13, 24, 'white')
      }
      for (const x of [287, 538, 759]) {
        const s = x === 287 ? -14 : 6
        path(
          [
            [x, 0],
            [x + 7, 51],
            [x + s, 126],
            [x + s * 0.5, 144],
          ],
          3,
          '#212227',
        )
        if (x < 660) {
          rect(x + 18, 34, 47, 12, '#1e242c')
          rect(x + 19, 33, 45, 5, '#949ca4')
          rect(x + 20, 34, 44, 1, 'white')
        }
      }
      rect(0, 113, w, 12, '#20242b')
      rect(0, 114, w, 1.7, '#a2a7aa')
      for (let i = 0; i < 390; i++) {
        c.globalAlpha = r() * 0.31
        dot(r() * w, 156 - r() ** 5 * 65, 1 + r() * 7, '#372817')
      }
      c.globalAlpha = 1
      age(w, h)
    })
  for (const k of ['windshield', 'rear', 'glass', 'broken'])
    tile(k, (w, h) => {
      gradient(w, h, '#101b21', '#243541', '#314a56', '#172329', '#090f14')
      for (let i = 0; i < 28; i++) {
        const x = i * 21,
          b = 12 + 78 * r()
        path(
          [
            [x, 0],
            [x + 29, 0],
            [x + 24, b],
            [x + 3, b],
          ],
          1,
          'rgba(6,9,14,.19)',
          true,
        )
      }
      for (const x of [87, 316]) {
        rect(x, 154, 102, 95, '#121c21')
        rect(x + 8, 118, 86, 34, '#192328')
      }
      for (let i = 0; i < 7; i++) {
        const x = r() * 596
        path(
          [
            [x, 0],
            [x + 16, 0],
            [x - 96, 256],
            [x - 105, 256],
          ],
          1,
          'rgba(153,200,216,.037)',
          true,
        )
      }
      if (k === 'windshield' || k === 'rear') {
        if (k === 'rear') for (let y = 18; y < 252; y += 18) rect(0, y, w, 1.4, '#52443b')
        else
          for (const x of [15, 239]) {
            path(
              [
                [x + 40, 246],
                [x + 104, 199],
                [x + 129, 195],
              ],
              5,
              '#0d1317',
            )
            path(
              [
                [x + 16, 236],
                [x + 207, 171],
              ],
              7,
              '#101317',
            )
          }
        if (k === 'windshield') breakGlass(368, 111, 1.06)
        if (k === 'rear') breakGlass(98, 63, 0.52)
      } else if (k === 'broken') {
        breakGlass(212, 109, 2.12)
        breakGlass(399, 86, 0.5)
      }
      rect(0, 0, w, 7, '#0d1317')
      rect(0, 246, w, 10, '#0d1317')
      age(w, h)
    })
  for (const k of ['hood', 'roof', 'damage', 'shield'])
    tile(k, (w, h) => {
      gradient(w, h, '#a0a6ac', '#fdfefd', '#ecedef', '#c9cdd1')
      for (const x of [50, 462]) {
        path(
          [
            [x, 0],
            [x * 1.09 - 24, h],
          ],
          2.8,
          '#b7bcbc',
        )
        path(
          [
            [x + 3, 0],
            [x * 1.09 - 21, h],
          ],
          2.2,
          '#ffffff',
        )
      }
      if (k === 'damage') {
        stains(145, 30)
        stains(193, 83)
      }
      if (k === 'shield') {
        rect(163, 54, 192, 7, '#16396a')
        text(259, 126, 'POLICE', 62, 382, '#17356b', '900')
        text(259, 181, 'NEW YORK CITY', 26, 272, '#17356b', '900')
      }
      age(w, h)
    })
  tile('tire', () => {
    dot(128, 128, 131, '#0a0d12')
    for (let i = 128; i >= 85; i -= 3) {
      c.lineWidth = 3
      c.strokeStyle = i % 2 ? '#1e2226' : '#171a1e'
      c.beginPath()
      c.arc(128, 128, i, 0, tau)
      c.stroke()
    }
    c.translate(128, 128)
    for (let i = 0; i < 80; i++) {
      c.rotate(tau / 80)
      rect(-2, 114, 3.4, 15, '#0b0c10')
    }
    text(0, -97, 'ALL WEATHER', 11, 78, '#555658')
    text(0, 96, '235 / R17', 10, 80, '#4b4c4d')
  })
  tile('hub', () => {
    gradient(256, 256, '#51555d', '#dde1e2', '#868b90', '#343941')
    c.translate(128, 128)
    for (let i = 0; i < 10; i++) {
      c.rotate(tau / 10)
      dot(0, 83, 19, '#111519')
      rect(-9, 28, 18, 61, '#14191b')
      if (i % 2 === 0) dot(0, 39, 7, '#232a2c')
    }
    dot(0, 0, 24, '#3d4346')
    dot(0, 0, 21, '#a4adb2')
  })
  tile('grille', (w, h) => {
    rect(0, 0, w, h, '#10151a')
    for (let i = 9; i < h; i += 13) {
      rect(0, i, w, 4, '#4f5962')
      rect(0, i, w, 1.5, '#888f9a')
    }
    dot(256, 64, 33, '#8d9ca5')
    dot(256, 64, 28, '#1d3348')
    text(256, 66, 'R', 37, 40, '#d8dbdb')
  })
  tile('lights', (w, h) => {
    gradient(w, h, '#5a1517', '#c32d26', '#991316')
    for (let x = 0; x < w; x += 10) rect(x, 0, 4, h, '#872023')
    for (let y = 0; y < h; y += 10) rect(0, y, w, 2, '#421513')
  })
  tile('taxi', (w, h) => {
    rect(0, 0, w, h, '#fff5bf')
    text(w / 2, h / 2 + 1, 'T A X I', 76, w - 14, '#272222', '900')
  })
  tile('plate', (w, h) => {
    rect(0, 0, w, h, '#e7af57')
    rect(0, 0, w, 17, '#2b3340')
    text(160, 9, 'NEW YORK', 17, 137, '#d5d7ce')
    text(160, 67, 'RKL•5726', 75, 290, '#14171d', '900')
    age(w, h)
  })
  tile('precinct', (w, h) => {
    rect(0, 0, w, h, '#17376a')
    text(160, 49, 'POLICE', 80, 300, 'white', '900')
  })
  tile('medallion', (w, h) => {
    rect(0, 0, w, h, '#11171a')
    text(160, 57, 'NYC   5Y72', 61, 283, '#ede7b6')
  })
  const t = new T.CanvasTexture(canvas)
  t.encoding = T.sRGBEncoding
  t.anisotropy = 4
  return t
}

// Local +Z points down the hood; only the two aggregate meshes enter the scene.
export function addCars(scene, park, lamp, pool = () => {}) {
  const atlas = fleetPaint()
  const buffers = [0, 1].map(() => ({ position: [], uv: [], color: [], indices: [] }))
  const white = 0xffffff,
    rubber = 0x14181f,
    trim = 0x393f44,
    metal = 0x999c9e
  const colors = new Map()
  const shadePos = [],
    shadeUV = [],
    sirens = []
  function sedan(x, z, yaw, side, color, damage = false, power = false) {
    const C = Math.cos(yaw),
      S = Math.sin(yaw)
    const world = ([u, y, d]) => [x + u * C + d * S, y, z + d * C - u * S]
    function face(a, b, c, d, tint = white, key = 'plain', glow = false, crop = [0, 0, 1, 1]) {
      const out = buffers[glow ? 1 : 0],
        start = out.position.length / 3
      if (!colors.has(tint)) colors.set(tint, new T.Color(tint).convertSRGBToLinear())
      const { r, g, b: blue } = colors.get(tint)
      for (const vertex of [a, b, c, d]) {
        out.position.push(...world(vertex))
        out.color.push(r, g, blue)
      }
      const [tx, ty, tw, th] = tiles[key]
      const [u, v, s, t] = crop
      for (const [i, j] of [
        [u, v],
        [s, v],
        [s, t],
        [u, t],
      ]) {
        out.uv.push((tx + 2 + i * (tw - 4)) / 2048, 1 - (ty + 2 + j * (th - 4)) / 1024)
      }
      out.indices.push(start, start + 2, start + 1, start, start + 3, start + 2)
    }
    // Bilinear UVs follow the door edges and wheel arches, avoiding decals
    // on coplanar geometry. Supply per-corner UVs for tapered openings.
    function sideFace(a, b, c, d, tint, key, uvs) {
      face(a, b, c, d, tint, key)
      const out = buffers[0],
        [tx, ty, tw, th] = tiles[key]
      let k = out.uv.length - 8
      for (const [u, v] of uvs) {
        out.uv[k++] = (tx + 2 + u * (tw - 4)) / 2048
        out.uv[k++] = 1 - (ty + 2 + v * (th - 4)) / 1024
      }
    }
    function box(u, y, d, w, h, l, col, glow = false) {
      const p = u - w / 2,
        q = u + w / 2,
        b = y - h / 2,
        t = y + h / 2,
        k = d - l / 2,
        j = d + l / 2
      face([p, t, j], [q, t, j], [q, b, j], [p, b, j], col, 'plain', glow)
      face([q, t, k], [p, t, k], [p, b, k], [q, b, k], col, 'plain', glow)
      face([p, t, k], [p, t, j], [p, b, j], [p, b, k], col, 'plain', glow)
      face([q, t, j], [q, t, k], [q, b, k], [q, b, j], col, 'plain', glow)
      face([p, t, k], [q, t, k], [q, t, j], [p, t, j], col, 'plain', glow)
      face([p, b, j], [q, b, j], [q, b, k], [p, b, k], col, 'plain', glow)
    }
    function marker(u, y, d, col, size) {
      const [X, Y, Z] = world([u, y, d])
      return lamp(X, Y, Z, col, size)
    }
    function puddle(u, d, col, r) {
      const [X, , Z] = world([u, 0, d])
      pool(X, Z, col, r)
    }
    // Keep a soft contact core over the reflective road and beacon spill.
    function shadow(u, d, w, l) {
      for (const [i, j] of [
        [0, 0],
        [1, 1],
        [1, 0],
        [0, 0],
        [0, 1],
        [1, 1],
      ]) {
        shadePos.push(...world([u + (i - 0.5) * w, 0.015, d + (j - 0.5) * l]))
        shadeUV.push(i, j)
      }
    }
    shadow(0, 0, 2.91, 5.99)
    for (const s of [-1, 1]) for (const d of [-1.514, 1.514]) shadow(s * 0.916, d, 0.96, 1.49)
    // 1970s–90s stepped steel sedan profile with recessed wheel wells.
    const isCab = side === 'cab',
      isCop = side === 'patrol'
    const length = 4.96
    park(x, z, 1.94 * Math.abs(C) + 4.52 * Math.abs(S), length * Math.abs(C) + 1.7 * Math.abs(S), 1.52)
    const profile = [
      [-2.48, 0.285, 0.895, 0.81],
      [-2.29, 0.25, 0.94, 0.94],
      [-1.96, 0.235, 0.954, 0.962],
      [-1.92, 0.48, 0.96, 0.966],
      [-1.82, 0.646, 0.97, 0.97],
      [-1.67, 0.738, 0.974, 0.97],
      [-1.51, 0.77, 0.976, 0.97],
      [-1.32, 0.72, 0.98, 0.97],
      [-1.19, 0.614, 0.98, 0.97],
      [-1.1, 0.457, 0.98, 0.97],
      [-1.075, 0.234, 0.98, 0.97],
      [1.074, 0.235, 0.946, 0.97],
      [1.1, 0.465, 0.945, 0.97],
      [1.19, 0.614, 0.944, 0.97],
      [1.32, 0.722, 0.941, 0.97],
      [1.51, 0.77, 0.932, 0.97],
      [1.68, 0.738, 0.918, 0.97],
      [1.81, 0.646, 0.91, 0.97],
      [1.925, 0.48, 0.885, 0.96],
      [1.96, 0.235, 0.874, 0.959],
      [2.24, 0.26, 0.828, 0.945],
      [2.48, 0.288, 0.773, 0.848],
    ]
    const skirt = ([d, h, t, w], s) => [
      [s * (w - 0.025), t, d],
      [s * w, h, d],
    ]
    for (const s of [-1, 1]) {
      for (let i = 1; i < profile.length; i++) {
        const a = profile[i - 1],
          b = profile[i]
        const [tl, bl] = skirt(a, s),
          [tr, br] = skirt(b, s)
        const u = 0.5 - (s * a[0]) / length,
          k = 0.5 - (s * b[0]) / length
        sideFace(tl, tr, br, bl, color, side, [
          [u, 0],
          [k, 0],
          [k, (b[2] - b[1]) / 0.75],
          [u, (a[2] - a[1]) / 0.75],
        ])
        face(bl, br, [s * 0.728, b[1], b[0]], [s * 0.728, a[1], a[0]], rubber)
        if (a[1] > 0.26 || b[1] > 0.26)
          face(bl, br, [s * b[3], b[1] + 0.027, b[0]], [s * a[3], a[1] + 0.027, a[0]], trim)
      }
      for (const d of [-1.514, 1.514]) {
        const point = (angle, r, dist) => [s * dist, 0.36 + Math.sin(angle) * r, d + Math.cos(angle) * r]
        for (let i = 0; i < 18; i++) {
          const a = (tau * i) / 18,
            b = (tau * (i + 1)) / 18
          face(
            point(a, 0.361, 0.981),
            point(b, 0.361, 0.981),
            point(b, 0.361, 0.731),
            point(a, 0.361, 0.731),
            i % 2 ? 0x111317 : 0x16171c,
          )
          const disc = (r, dist, tile, col) => {
            const uv = (t) => [0.5 + 0.5 * Math.cos(t), 0.5 - 0.5 * Math.sin(t)]
            const center = [s * dist, 0.36, d]
            sideFace(center, point(b, r, dist), point(a, r, dist), center, col, tile, [
              [0.5, 0.5],
              uv(b),
              uv(a),
              [0.5, 0.5],
            ])
          }
          disc(0.361, 0.982, 'tire', white)
          disc(0.222, 0.984, 'hub', isCop ? 0x616369 : 0xbbc1c7)
          face(
            point(a, 0.222, 0.985),
            point(b, 0.222, 0.985),
            point(b, 0.209, 0.995),
            point(a, 0.209, 0.995),
            metal,
          )
        }
      }
    }
    box(0, 0.522, 0, 1.48, 0.495, 4.76, rubber)
    box(0, 0.706, 0, 1.862, 0.432, 2.2, trim)
    box(0, 0.715, -2.06, 1.766, 0.342, 0.74, color)
    // Hood, trunk lid and glasshouse.
    function panel(z0, y0, w0, z1, y1, w1, tint, tile) {
      face([-w0, y0, z0], [w0, y0, z0], [w1, y1, z1], [-w1, y1, z1], tint, tile)
    }
    panel(-2.48, 0.895, 0.786, -2.29, 0.948, 0.927, color, 'plain')
    panel(-2.29, 0.948, 0.927, -1.736, 0.986, 0.958, color, 'roof')
    panel(0.948, 0.952, 0.949, 2.27, 0.83, 0.931, color, isCop ? 'shield' : damage ? 'damage' : 'hood')
    panel(2.27, 0.83, 0.931, 2.48, 0.773, 0.823, color, 'plain')
    const roofY = isCab ? 1.55 : isCop ? 1.505 : 1.46
    panel(-1.738, 0.978, 0.913, -0.966, roofY - 0.05, 0.743, white, 'rear')
    panel(-0.966, roofY - 0.05, 0.746, -0.54, roofY, 0.757, color, 'plain')
    panel(-0.54, roofY, 0.757, 0.303, roofY - 0.037, 0.75, color, 'roof')
    panel(0.301, roofY - 0.037, 0.741, 0.955, 0.955, 0.922, white, damage ? 'windshield' : 'rear')
    for (const s of [-1, 1]) {
      const top = roofY - 0.081,
        base = 0.968
      const cabin = (a, b, c, d, paint, tile) =>
        face([s * 0.764, top, a], [s * 0.764, top, b], [s * 0.943, base, c], [s * 0.943, base, d], paint, tile)
      cabin(-0.923, -0.72, -1.223, -1.75, color)
      cabin(-0.721, -0.343, -0.334, -1.224, white, damage ? 'broken' : 'glass')
      cabin(-0.344, -0.24, -0.241, -0.334, rubber)
      cabin(-0.241, 0.22, 0.828, -0.241, white, 'glass')
      cabin(0.219, 0.311, 0.963, 0.827, color)
      face(
        [s * 0.746, roofY - 0.05, -0.966],
        [s * 0.757, roofY, -0.54],
        [s * 0.764, top, -0.72],
        [s * 0.764, top, -0.927],
        color,
      )
      face(
        [s * 0.757, roofY, -0.54],
        [s * 0.75, roofY - 0.037, 0.303],
        [s * 0.764, top, 0.31],
        [s * 0.764, top, -0.72],
        color,
      )
      face(
        [s * 0.746, roofY - 0.05, -0.966],
        [s * 0.764, top, -0.921],
        [s * 0.943, base, -1.75],
        [s * 0.913, 0.975, -1.738],
        color,
      )
      face(
        [s * 0.75, roofY - 0.037, 0.302],
        [s * 0.764, top, 0.31],
        [s * 0.943, base, 0.963],
        [s * 0.922, 0.955, 0.955],
        color,
      )
      box(s * 0.922, 0.973, -0.383, 0.075, 0.045, 2.723, trim)
      box(s * 0.971, 0.948, -0.383, 0.016, 0.021, 2.724, metal)
      box(s * 1.017, 1.032, 0.77, 0.284, 0.054, 0.108, trim)
      box(s * 1.115, 1.098, 0.778, 0.24, 0.144, 0.144, rubber)
      box(s * 1.113, 1.1, 0.698, 0.218, 0.113, 0.016, 0x627681)
    }
    // Front grille, rear fascia, inset lights and pressed bumpers.
    box(0, 0.52, 2.405, 1.736, 0.488, 0.177, color)
    box(0, 0.55, -2.397, 1.724, 0.66, 0.184, color)
    const sign = (u, y, z, w, h, key, col = white, lit = false) => {
      const d = w * 0.5 * Math.sign(z)
      face(
        [u - d, y + h * 0.5, z],
        [u + d, y + h * 0.5, z],
        [u + d, y - h * 0.5, z],
        [u - d, y - h * 0.5, z],
        col,
        key,
        lit,
      )
    }
    box(0, 0.654, 2.491, 0.831, 0.239, 0.057, metal)
    sign(0, 0.652, 2.522, 0.775, 0.201, 'grille')
    for (const s of [-1, 1]) {
      box(0, 0.401, s * 2.47, 1.839, 0.178, 0.108, rubber)
      box(0, 0.464, s * 2.526, 1.81, 0.049, 0.038, metal)
      sign(0, s === 1 ? 0.356 : 0.613, s * 2.548, 0.41, 0.146, 'plate')
      box(0.637 * s, 0.649, 2.493, 0.448, 0.211, 0.05, trim)
      const on = power && !isCop && s === 1
      box(0.577 * s, 0.656, 2.527, 0.267, 0.168, 0.037, on ? 0xffecb0 : 0x8f9ea0, on)
      box(0.775 * s, 0.66, 2.521, 0.119, 0.138, 0.036, 0xd1742f)
      if (on) {
        marker(0.579 * s, 0.661, 2.596, 0xffd697, 1.64)
        puddle(0.58 * s, 3.23, 0xd38b46, 2.32)
      }
      const brake = power && isCop
      sign(0.592 * s, 0.693, -2.503, 0.451, 0.204, 'lights', white, brake)
      if (brake) marker(0.612 * s, 0.705, -2.57, 0xe90f10, 0.79)
      box(0.365 * s, 0.69, -2.503, 0.047, 0.179, 0.046, 0xa6a195)
    }
    if (isCab) {
      sign(0, 0.805, -2.515, 0.617, 0.15, 'medallion')
      box(0, roofY + 0.058, -0.181, 0.889, 0.122, 0.337, rubber)
      box(0, roofY + 0.19, -0.181, 0.731, 0.199, 0.279, 0x77522c)
      for (const s of [-1, 1]) {
        const zz = -0.181 + s * 0.148
        face(
          [-0.35 * s, roofY + 0.273, zz],
          [0.35 * s, roofY + 0.273, zz],
          [0.35 * s, roofY + 0.104, zz],
          [-0.35 * s, roofY + 0.104, zz],
          0xffca62,
          'taxi',
          power,
        )
      }
    } else if (isCop) {
      sign(0, 0.818, -2.508, 0.592, 0.132, 'precinct')
      box(0, roofY + 0.038, -0.231, 1.49, 0.086, 0.291, rubber)
      box(0, roofY + 0.13, -0.231, 1.491, 0.115, 0.259, 0xb6c1cb)
      box(0, roofY + 0.211, -0.231, 1.511, 0.044, 0.294, trim)
      for (const s of [-1, 1]) {
        const hue = s < 0 ? 0xff203c : 0x177aff
        const start = buffers[1].color.length
        box(s * 0.481, roofY + 0.134, -0.231, 0.548, 0.126, 0.291, hue, power)
        if (power) {
          const glow = marker(s * 0.485, roofY + 0.213, -0.231, hue, 1.92)
          sirens.push({ glow, start, end: buffers[1].color.length, blue: s === 1 })
          puddle(s * 1.22, 0.041, hue, 2.04)
        }
        box(s * 0.512, 0.534, 2.606, 0.078, 0.66, 0.167, rubber)
      }
      box(0, 0.533, 2.64, 1.046, 0.062, 0.095, trim)
      box(0.71, 1.352, -1.878, 0.016, 0.865, 0.017, trim)
    }
  }
  sedan(-5.3, 14, 0.19, 'cab', 0xffb317, true, true)
  sedan(5.3, 8, pi + 0.24, 'patrol', 0xe3ebee, true, true)
  sedan(5.3, -11, pi - 0.125, 'sedan', 0x7d2723, true)
  sedan(-5.3, -26, 0.07, 'sedan', 0xaeb7bf, false, true)
  sedan(5.3, 28, pi + 0.086, 'sedan', 0x3c4e61, true)
  sedan(-20, -4.8, pi / 2 - 0.085, 'sedan', 0x708081)
  sedan(-24, 4.8, -pi / 2 + 0.055, 'patrol', 0x95a0ac, true)
  sedan(19, 4.8, -pi / 2 + 0.157, 'cab', 0xf9ac17, true)
  sedan(24, -4.8, pi / 2 + 0.041, 'sedan', 0x434f3c, true)
  let lightColors
  for (const [index, out] of buffers.entries()) {
    const g = new T.BufferGeometry()
    for (const field of ['position', 'uv', 'color'])
      g.setAttribute(field, new T.Float32BufferAttribute(out[field], field === 'uv' ? 2 : 3))
    g.setIndex(out.indices)
    const opts = { map: atlas, vertexColors: true, side: T.DoubleSide }
    if (!index) g.computeVertexNormals()
    else lightColors = g.getAttribute('color')
    const m = index
      ? new T.MeshBasicMaterial(opts)
      : new T.MeshPhongMaterial({ ...opts, shininess: 54, specular: 0x343d45 })
    const mesh = new T.Mesh(g, m)
    mesh.name = index ? 'Vehicle lights' : 'Quarantine fleet'
    scene.add(mesh)
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d'),
    a = ctx.createImageData(128, 128)
  for (let j = 0; j < 128; j++)
    for (let i = 0; i < 128; i++) {
      const r = ((i / 64 - 1) ** 4 + (j / 64 - 1) ** 4) ** 0.25
      a.data[4 * (128 * j + i) + 3] = Math.round(224 * Math.max(0, 1 - r * r * r) ** 1.7)
    }
  ctx.putImageData(a, 0, 0)
  const shadowGeom = new T.BufferGeometry()
  shadowGeom.setAttribute('position', new T.Float32BufferAttribute(shadePos, 3))
  shadowGeom.setAttribute('uv', new T.Float32BufferAttribute(shadeUV, 2))
  const shadowMesh = new T.Mesh(
    shadowGeom,
    new T.MeshBasicMaterial({
      map: new T.CanvasTexture(canvas),
      transparent: true,
      depthWrite: false,
    }),
  )
  shadowMesh.name = 'Vehicle contact shadows'
  shadowMesh.renderOrder = -1
  scene.add(shadowMesh)
  // Match the dynamic point light used in street.js. Only the light-bar
  // vertices change, and only at transitions. No new materials or objects.
  const lightSource = new Float32Array(lightColors.array)
  let lastBlue
  return function updateBeacon(t) {
    const blue = Math.sin(t * 6) > 0
    if (blue === lastBlue) return
    lastBlue = blue
    for (const s of sirens) {
      const active = blue === s.blue
      if (s.glow?.material) s.glow.material.opacity = active ? 1 : 0.08
      for (let i = s.start; i < s.end; i++) lightColors.array[i] = lightSource[i] * (active ? 1 : 0.14)
    }
    lightColors.needsUpdate = true
  }
}
