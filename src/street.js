import * as T from 'three'
import { addCars } from './cars.js'
import { buildBlocks } from './buildings.js'
import { Streets } from './nav.js'

export const missions = [
  {
    x: -9.55,
    z: -18,
    title: 'Recover the sample',
    where: 'Pharmacy  /  North block',
    verb: 'Take the medical case',
  },
  { x: 29, z: 4, title: 'Restore power', where: 'Emergency generator  /  East', verb: 'Start the generator' },
  { x: -29, z: -4, title: 'Call the convoy', where: 'Field radio  /  West', verb: 'Send the distress call' },
  { x: -27, z: 0, title: 'Hold the pickup zone', where: 'Stay within the yellow perimeter' },
  { x: -37, z: 0, title: 'Evacuate', where: 'Board the rescue ambulance', verb: 'Board the ambulance' },
]
const PI = Math.PI,
  V = T.Vector3
function texture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d', { willReadFrequently: true }), w, h)
  const t = new T.CanvasTexture(c)
  t.encoding = T.sRGBEncoding
  t.anisotropy = 4
  return t
}
function radial() {
  return texture(128, 128, (c) => {
    let g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    for (let [r, a] of [
      [0, 1],
      [0.09, 0.62],
      [0.24, 0.27],
      [0.5, 0.085],
      [1, 0],
    ])
      g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
}
// Bake nonmoving street furniture into two GPU batches, keeping local face normals.
function batch(scene) {
  const cube = new T.BoxGeometry(),
    round = new T.CylinderGeometry(0.5, 0.5, 1, 10),
    sphere = new T.SphereGeometry(0.5, 10, 7)
  const lists = [[], []],
    col = new T.Color(),
    vert = new V(),
    norm = new V(),
    rot = new T.Quaternion(),
    euler = new T.Euler()
  function shape(g, x, y, z, w, h, d, c, ry = 0, rz = 0, lit = 0, rx = 0) {
    const out = lists[lit],
      p = g.attributes.position,
      n = g.attributes.normal,
      idx = g.index.array
    rot.setFromEuler(euler.set(rx, ry, rz, 'YXZ'))
    col.set(c).convertSRGBToLinear()
    for (let i of idx) {
      vert.fromBufferAttribute(p, i)
      vert.set(vert.x * w, vert.y * h, vert.z * d).applyQuaternion(rot)
      norm.fromBufferAttribute(n, i).applyQuaternion(rot)
      out.push(x + vert.x, y + vert.y, z + vert.z, norm.x, norm.y, norm.z, col.r, col.g, col.b)
    }
  }
  const box = (...a) => shape(cube, ...a),
    cyl = (...a) => shape(round, ...a),
    orb = (...a) => shape(sphere, ...a)
  function finish() {
    lists.forEach((list, i) => {
      const g = new T.BufferGeometry(),
        attr = new T.InterleavedBuffer(new Float32Array(list), 9)
      for (let [key, offset] of [
        ['position', 0],
        ['normal', 3],
        ['color', 6],
      ])
        g.setAttribute(key, new T.InterleavedBufferAttribute(attr, 3, offset))
      const m = i
        ? new T.MeshBasicMaterial({ vertexColors: true })
        : new T.MeshLambertMaterial({ vertexColors: true })
      scene.add(new T.Mesh(g, m))
      list.length = 0
    })
  }
  return { box, cyl, orb, finish }
}
function roadTexture(pools, blocks, rand) {
  return texture(2048, 2048, (c, n) => {
    const scale = n / 96,
      im = c.createImageData(n, n)
    for (let i = 0; i < im.data.length; i += 4) {
      const v = 58 + rand() * 24 + (rand() < 0.06 ? rand() * 46 : 0)
      im.data[i] = v
      im.data[i + 1] = v + 4
      im.data[i + 2] = v + 7
      im.data[i + 3] = 255
    }
    c.putImageData(im, 0, 0)
    c.translate(n / 2, n / 2)
    c.scale(scale, scale)
    function rect(x, z, w, d, color) {
      c.fillStyle = color
      c.fillRect(x - w / 2, z - d / 2, w, d)
    }
    for (let i = 0; i < 7500; i++) {
      let x = rand() * 96 - 48,
        z = rand() * 96 - 48
      c.fillStyle = rand() < 0.46 ? '#090d101a' : '#b9dbf007'
      c.beginPath()
      c.ellipse(x, z, 0.03 + rand() * 1.7, 0.02 + rand() * 0.29, rand() * 0.4, 0, PI * 2)
      c.fill()
    }
    for (let axis = 0; axis < 2; axis++) {
      c.save()
      c.rotate((axis * PI) / 2)
      for (let s of [-1, 1]) {
        for (let k of [-1, 1]) {
          rect(k * 0.12, s * 29, 0.105, 35, '#e2a638bb')
          for (let h = 13; h < 45; h += 4.7) rect(k * 3.35, s * h, 0.1, 2.2, '#d7ddd188')
          rect(k * 6.6, s * 28, 0.12, 39, '#e3dfca89')
        }
        let off = axis ? 9 : 7
        for (let a = -6; a <= 6; a++) rect(a, s * off, 0.55, 2.4, '#c2c7bca8')
        rect(0, s * (off + 2), 13, 0.23, '#e7e3ceaa')
        for (let z = 8; z < 44; z += 0.35) {
          for (let x of [-5, -1.25, 2, 5.6]) rect(x + 0.15 * Math.sin(z / 6), s * z, 0.28, 0.42, '#10121418')
        }
        for (let j = 0; j < 3; j++) {
          let x = s * (1.2 + rand() * 4),
            y = s * (5 + rand() * 29)
          c.fillStyle = '#171f24'
          c.beginPath()
          c.arc(x, y, 0.48, 0, PI * 2)
          c.fill()
          c.lineWidth = 0.035
          c.strokeStyle = '#88969a'
          c.stroke()
          for (let b = -0.3; b < 0.4; b += 0.1) rect(x + b, y, 0.043, 0.52, '#354349')
        }
      }
      c.restore()
    }
    for (let i = 0; i < 12500; i++)
      rect(rand() * 92 - 46, rand() * 92 - 46, 0.02 + rand() * 0.14, 0.1 + rand() * 0.3, '#262b3055')
    // Scuffed road stains, dispersed leaves and localized grime.
    for (const [x, z] of [
      [-1.65, 19.9],
      [4, 5.5],
      [-6, -15],
      [-28, 1],
      [28, 2],
      [3, -19],
      [1, 31],
    ]) {
      c.fillStyle = '#430b0ac4'
      for (let i = 0; i < 115; i++) {
        const f = rand() ** 3
        c.beginPath()
        c.ellipse(
          x + rand() * 1.65 - 0.9 + f * 0.6,
          z + rand() * f * 2.5,
          0.016 + rand() * 0.12,
          0.015 + rand() * 0.11,
          rand(),
          0,
          PI * 2,
        )
        c.fill()
      }
    }
    for (const [l, f, r, b, h] of blocks) {
      if (h > 15) continue
      for (let extra = 0.65; extra >= 0; extra -= 0.13)
        rect((r + l) / 2, (b + f) / 2, r - l + extra, b - f + extra, '#02060c37')
    }
    c.globalCompositeOperation = 'screen'
    for (const [x, z, color, r] of pools) {
      const k = '#' + new T.Color(color).getHexString(),
        g = c.createRadialGradient(x, z, 0, x, z, r)
      g.addColorStop(0, k + 'e0')
      g.addColorStop(0.22, k + '91')
      g.addColorStop(0.68, k + '29')
      g.addColorStop(1, k + '00')
      c.fillStyle = g
      c.fillRect(x - r, z - r, r * 2, r * 2)
    }
    c.globalCompositeOperation = 'source-over'
    for (let i = 0; i < 380; i++) {
      let x = rand() * 90 - 45,
        z = rand() * 90 - 45
      c.lineWidth = rand() * 0.058
      c.strokeStyle = '#15171990'
      c.beginPath()
      c.moveTo(x, z)
      for (let a = 0; a < 12; a++) {
        x += 0.18
        z += rand() * 0.6 - 0.3
        c.lineTo(x, z)
      }
      c.stroke()
    }
  })
}
function wetRoad(scene, tex, rand) {
  const reflected = new T.PerspectiveCamera(),
    projection = new T.Matrix4()
  const rt = new T.WebGLRenderTarget(540, 300, { minFilter: T.LinearFilter, magFilter: T.LinearFilter })
  const noise = texture(256, 256, (c) => {
    const im = c.createImageData(256, 256)
    for (let i = 0; i < im.data.length; i += 4) {
      let r = rand() * 255
      im.data[i] = r
      im.data[i + 1] = rand() * 255
      im.data[i + 2] = r
      im.data[i + 3] = 255
    }
    c.putImageData(im, 0, 0)
  })
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.encoding = T.LinearEncoding
  const u = {
    projectionMirror: { value: projection },
    mirror: { value: rt.texture },
    grain: { value: noise },
    hasMirror: { value: 0 },
    clock: { value: 0 },
  }
  const m = new T.MeshPhongMaterial({ map: tex, color: 0x959fae, specular: 0x161a20, shininess: 11 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u)
    s.vertexShader =
      'varying vec4 vMirror; uniform mat4 projectionMirror;\n' +
      s.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vMirror=projectionMirror*modelMatrix*vec4(transformed,1.0);',
      )
    s.fragmentShader =
      'varying vec4 vMirror;uniform sampler2D mirror,grain;uniform float hasMirror,clock;\n' +
      s.fragmentShader.replace(
        '#include <output_fragment>',
        `
    vec2 projected=vMirror.xy/vMirror.w*.5+.5;
    vec2 grit=texture2D(grain,vUv*12.).rg-.5;
    vec2 rip=texture2D(grain,vUv*vec2(1.7,5.)+clock*.014).rg-.5;
    float pool=smoothstep(.27,.68,texture2D(grain,vUv*.215).r);
    vec2 off=(grit*.028+rip*.023)*(1.0-.65*pool);
    vec3 refl=texture2D(mirror,clamp(projected+off,.002,.998)).rgb;
    float fresnel=pow(1.0-max(0.,dot(normalize(vViewPosition),normal)),2.0);
    outgoingLight=outgoingLight*(.89+grit.x*.17)+refl*hasMirror*(.105+.4*fresnel)*(.49+pool*.69);
    #include <output_fragment>
   `,
      )
  }
  const mesh = new T.Mesh(new T.PlaneGeometry(96, 96).rotateX(-PI * 0.5), m)
  scene.add(mesh)
  let count = 0,
    prev = 0
  const dir = new V()
  return (renderer, camera, t, level) => {
    u.clock.value = t
    if (!level) {
      u.hasMirror.value = 0
      return
    }
    const rate = level === 1 ? 3 : 1
    if (count++ % rate && t - prev < 0.075 && u.hasMirror.value) return
    prev = t
    const w = level === 2 ? 720 : 416,
      h = Math.min(800, Math.round(w / camera.aspect))
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h)
    camera.getWorldDirection(dir)
    dir.y = -dir.y
    reflected.position.copy(camera.position)
    reflected.position.y *= -1
    reflected.lookAt(dir.add(reflected.position))
    reflected.projectionMatrix.copy(camera.projectionMatrix)
    reflected.updateMatrixWorld()
    projection.multiplyMatrices(reflected.projectionMatrix, reflected.matrixWorldInverse)
    mesh.visible = false
    camera.visible = false
    renderer.setRenderTarget(rt)
    renderer.render(scene, reflected)
    renderer.setRenderTarget(null)
    camera.visible = true
    mesh.visible = true
    u.hasMirror.value = 1
  }
}
export function district(scene) {
  let seed = 57298
  function rand() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const map = new Streets(),
    park = (...args) => map.add(...args),
    pools = [],
    spritemap = radial(),
    materials = new Map(),
    batcher = batch(scene)
  const { box, cyl, orb } = batcher
  const pool = (...a) => pools.push(a)
  function lamp(x, y, z, color, size) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.SpriteMaterial({
          map: spritemap,
          color,
          transparent: true,
          blending: T.AdditiveBlending,
          depthWrite: false,
          opacity: 0.8,
        }),
      )
    const spr = new T.Sprite(materials.get(color))
    spr.position.set(x, y, z)
    spr.scale.set(size, size, 1)
    scene.add(spr)
    return spr
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(138, 36, 14),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { storm: { value: 0 } },
      vertexShader: `varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 p;uniform float storm;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.34,56.21)))*43758.54);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){vec3 d=normalize(p);vec2 c=d.xz*2.8/(abs(d.y)+.14);float n=.5*noise(c)+.28*noise(c*2.2)+.14*noise(c*4.6)+.08*noise(c*10.);
    vec3 color=mix(vec3(.115,.206,.25),vec3(.015,.03,.065),smoothstep(.05,.96,d.y))*(.33+n*1.16);
    gl_FragColor=vec4(color*(1.+storm*4.),1.);
    #include <encodings_fragment>
    }`,
    }),
  )
  sky.renderOrder = -10
  scene.add(sky)
  buildBlocks(scene)
  const cars = addCars(scene, park, lamp, pool)
  const metal = 0x343e41,
    iron = 0x22292b,
    red = 0xcb2b19,
    white = 0xe2d8b9,
    amber = 0xffb947,
    orange = 0xd95826
  function sign(text, x, y, z, w, h, yaw, bg = '#222c2d', fg = '#ebebe6') {
    const tex = texture(512, 128, (c, w, h) => {
      c.fillStyle = bg
      c.fillRect(0, 0, w, h)
      c.strokeStyle = fg
      c.lineWidth = 4
      c.strokeRect(6, 6, w - 12, h - 12)
      c.fillStyle = fg
      c.font = 'bold 76px Arial'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(text, 256, 67, 474)
      c.fillStyle = '#0005'
      for (let i = 0; i < 900; i++) c.fillRect(rand() * 512, rand() * 128, rand() * 5, rand() * 3)
    })
    const obj = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshBasicMaterial({ map: tex, side: T.DoubleSide, color: 0xc0bdb7 }),
    )
    obj.rotation.y = yaw
    obj.position.set(x, y, z)
    scene.add(obj)
  }
  // Sidewalk steps and granite curb seams
  for (let s of [-1, 1])
    for (let t of [-1, 1]) {
      const len = t === 1 ? 27 : 35,
        center = t * (9 + len / 2)
      box(s * 9, 0.025, center, 4, 0.19, len, 0x656f71)
      box(s * 26.5, 0.025, t * 7.85, 31, 0.19, 2.3, 0x616a6d)
      box(s * 9, 0.025, t * 7.85, 4, 0.19, 2.3, 0x626d71)
      for (let j = 0; j < len + 2; j += 1.6) {
        box(s * 7.02, 0.08, t * (7.55 + j), 0.23, 0.16, 1.56, rand() < 0.15 ? 0xb5a05f : 0x878d8d)
        box(s * 9, 0.121, t * (7.52 + j), 4, 0.01, 0.023, 0x333c3c)
      }
      for (let j = 0; j < 35; j += 1.6) {
        box(s * (7.8 + j), 0.08, t * 6.8, 1.57, 0.16, 0.25, 0x838884)
        box(s * (7.8 + j), 0.121, t * 7.9, 0.022, 0.01, 2.2, 0x414446)
      }
    }
  function post(x, z, axis) {
    const sx = axis ? 0 : -Math.sign(x),
      sz = axis ? -Math.sign(z) : 0
    park(x, z, 0.38, 0.38, 5)
    cyl(x, 2.92, z, 0.135, 5.8, 0.135, metal)
    cyl(x, 0.64, z, 0.32, 1.16, 0.32, iron)
    for (let y of [0.26, 0.98, 1.15, 5.72]) cyl(x, y, z, 0.37, 0.085, 0.37, metal)
    box(x + sx, 5.73, z + sz, axis ? 0.12 : 2, 0.1, axis ? 2 : 0.12, metal)
    x += sx * 2
    z += sz * 2
    box(x, 5.7, z, axis ? 0.54 : 1.12, 0.2, axis ? 1.12 : 0.54, iron)
    const color = rand() > 0.36 ? 0xffc781 : 0xb1e0f2
    box(x, 5.58, z, axis ? 0.45 : 0.96, 0.06, axis ? 0.96 : 0.45, color, 0, 0, 1)
    lamp(x, 5.48, z, color, 4.3)
    pool(x, z, color, 5.65)
  }
  for (const z of [27, 11, -8, -24, -39]) {
    post(-7.38, z, false)
    post(7.38, z + (z === 11 ? 4 : 3), false)
  }
  for (const x of [-34, -14, 14, 34]) post(x, Math.sign(x) * 7.08, true)
  for (const s of [-1, 1]) {
    const x = -s * 7.72,
      z = s * 7.54
    cyl(x, 3.35, z, 0.17, 6.72, 0.17, metal)
    box(x + s * 3.5, 6.5, z, 7, 0.12, 0.12, metal)
    sign(s === 1 ? 'E BROADWAY' : 'ESSEX ST', x + s * 0.6, 3.85, z + 0.1, 2.1, 0.46, 0, '#074638')
    for (let n of [3.5, 6.5]) {
      const a = x + s * n
      box(a, 5.72, z, 0.47, 1.35, 0.45, 0xbaa22e)
      for (let j = 0; j < 3; j++) {
        const active = s === 1 ? j === 0 : j === 2
        orb(
          a,
          6.1 - j * 0.39,
          z + 0.24,
          0.265,
          0.265,
          0.09,
          active ? (j ? 0x50efbc : 0xff3728) : iron,
          0,
          0,
          +active,
        )
        if (active) lamp(a, 6.1 - j * 0.39, z + 0.34, j ? 0x50efbc : 0xff3728, 1.6)
      }
    }
  }
  pool(-7, -18, 0x04ff9c, 7)
  pool(6, 12, 0xff251d, 8)
  pool(-7, 15, 0x159ad4, 6)
  pool(5, 8, 0x0978ff, 6)
  pool(5, -15, 0xd57629, 5)

  function barrier(x, z, yaw = 0, len = 3) {
    const a = Math.cos(yaw),
      b = Math.sin(yaw)
    park(x, z, Math.abs(a) * len + Math.abs(b) * 0.67, Math.abs(b) * len + Math.abs(a) * 0.67, 1)
    box(x, 0.43, z, len, 0.86, 0.43, 0x807f76, yaw)
    box(x, 0.15, z, len, 0.3, 0.76, 0x727875, yaw)
    box(x, 0.71, z, len, 0.27, 0.45, 0xdbb43b, yaw)
    for (let n = -len / 2 + 0.21; n < len / 2 - 0.03; n += 0.48)
      box(x + n * a, 0.71, z - n * b, 0.24, 0.32, 0.47, 0x252b28, yaw, -0.38)
    for (let k of [-1, 1])
      box(x + k * a * len * 0.4, 0.88, z - k * b * len * 0.4, 0.18, 0.13, 0.15, orange, yaw)
  }
  barrier(-3.1, 6, 0.15, 3.3)
  barrier(3.1, -20, -0.28, 3.5)
  barrier(12, 2, 1.15, 2.9)
  barrier(-14, -1, 1.6, 3)
  for (const [x, z, yaw] of [
    [0, -44, 0],
    [0, 36, PI],
    [42, 0, -PI / 2],
    [-42, 0, PI / 2],
  ]) {
    const a = Math.cos(yaw),
      b = Math.sin(yaw)
    function local(dx, y, dz, w, h, d, c, l = 0) {
      box(x + dx * a + dz * b, y, z - dx * b + dz * a, w, h, d, c, yaw, 0, l)
    }
    local(0, 2, 0, 23, 4, 0.19, 0x263234)
    for (let j = -11; j <= 11; j += 0.5) local(j, 2.1, 0.15, 0.08, 4.1, 0.085, metal)
    for (let j = -10; j < 11; j += 3) {
      local(j, 2, 0.22, 0.18, 5, 0.18, iron)
      local(j, 4.6, 0.3, 0.25, 0.26, 0.25, 0xff3823, 1)
      lamp(x + j * a + 0.36 * b, 4.64, z - j * b + 0.36 * a, 0xf12c12, 1.4)
    }
    for (let j of [1.2, 3.7, 4.1]) local(0, j, 0.27, 22, 0.11, 0.12, metal)
    for (let j of [-9, -5.4, -1.8, 1.8, 5.4, 9]) barrier(x + j * a + b * 1.22, z - j * b + a * 1.22, yaw, 3.55)
    sign('QUARANTINE', x + 0.36 * b, 2.67, z + 0.36 * a, 6, 1.37, yaw, '#962920')
    pool(x + b * 2, z + a * 2, red, 4.6)
  }
  // Utilities, cones, garbage bags, grit and paper
  for (let [x, z] of [
    [-8.6, 6.1],
    [9, -29],
    [-8.3, 30],
    [16, -7.5],
    [-16, 7.5],
    [-9, -34],
    [9, 22],
  ]) {
    park(x, z, 1.48, 1.6, 1.42)
    box(x, 0.82, z, 1.5, 1.35, 1.62, 0x27443e)
    for (let s of [-1, 1]) box(x + s * 0.72, 0.81, z, 0.11, 1.34, 1.69, 0x2d5146)
    box(x, 1.53, z, 1.61, 0.12, 1.68, iron)
    for (let i = 0; i < 5; i++)
      orb(
        x + rand() - 0.5,
        0.38,
        z + rand() * 0.66 + 1.05,
        0.6,
        0.52 + rand() * 0.38,
        0.63,
        rand() < 0.5 ? 0x191e22 : 0x303033,
      )
  }
  for (let [x, z] of [
    [-2.1, 7],
    [5, 18],
    [-4, 21],
    [-4.3, 20],
    [-5, -11],
    [-4, -13],
    [18, 0],
    [14, 1],
    [-13, 1],
    [-21, 3],
    [8, -20],
    [3, -29],
    [-2, -31],
  ]) {
    box(x, 0.05, z, 0.44, 0.08, 0.44, iron, 0.45)
    for (let i = 0; i < 8; i++)
      cyl(x, 0.1 + i * 0.08, z, 0.32 - 0.031 * i, 0.09, 0.32 - 0.031 * i, i === 4 || i === 5 ? white : orange)
  }
  for (let i = 0; i < 1050; i++) {
    const side = rand() < 0.5,
      a = (rand() - 0.5) * 80,
      b = (rand() < 0.5 ? -1 : 1) * (2 + rand() * 8.7),
      x = side ? a : b,
      z = side ? b : a
    const size = rand() ** 3 * 0.19 + 0.03,
      y = Math.abs(x) > 7 && Math.abs(z) > 6.8 ? 0.134 : 0.014
    box(
      x,
      y,
      z,
      size,
      0.008,
      size * 0.7,
      [0x574e41, 0xb6af94, 0x3a3837, 0x80765e, 0x646865][i % 5],
      rand() * PI,
      0.12,
    )
  }
  // Medical sample case
  box(-9.55, 0.59, -18, 1.48, 0.9, 0.91, 0x434d48)
  box(-9.55, 1.13, -18, 1.5, 0.2, 0.94, 0x8c9d8d)
  box(-9.55, 1.43, -18, 0.94, 0.44, 0.62, white)
  box(-9.55, 1.46, -18, 0.95, 0.08, 0.63, red)
  box(-9.55, 1.67, -18, 0.26, 0.02, 0.42, red)
  box(-9.55, 1.67, -18, 0.56, 0.02, 0.15, red)
  park(-9.55, -18, 1.54, 0.97, 1.6)
  // Towable emergency generator
  park(29, 4, 3.35, 1.96, 1.97)
  box(29, 0.46, 4, 3.4, 0.29, 1.96, iron)
  box(29, 1.24, 4, 3.32, 1.34, 1.8, 0xd99516)
  box(29, 1.91, 4, 3.39, 0.1, 1.93, metal)
  for (let i = 0; i < 9; i++) box(28.3, 0.88 + i * 0.086, 4, 1.18, 0.044, 1.83, iron)
  box(29.84, 1.33, 3.08, 0.86, 0.79, 0.09, metal)
  box(29.84, 1.43, 3, 0.69, 0.28, 0.06, 0x0a1616)
  for (let i = 0; i < 4; i++) box(29.59 + i * 0.16, 1.13, 3, 0.11, 0.09, 0.064, i === 1 ? red : white)
  sign('POWER', 27.32, 1.33, 4, 1.48, 0.45, -PI / 2)
  cyl(28, 2.27, 4, 0.2, 0.72, 0.2, metal)
  pool(29, 3, 0xf1931f, 4)
  // Emergency radio on a military crate
  park(-29, -4, 1.6, 1, 1.45)
  box(-29, 0.5, -4, 1.6, 1, 1, 0x464832)
  box(-29, 1.01, -4, 1.7, 0.11, 1.08, metal)
  box(-29, 1.29, -4, 0.83, 0.43, 0.45, iron)
  box(-29, 1.32, -3.76, 0.41, 0.12, 0.028, 0x7becb4, 0, 0, 1)
  cyl(-29.34, 2.04, -4, 0.04, 1.5, 0.04, metal)
  lamp(-29.34, 2.8, -4, 0xff4f30, 0.47)
  // Ambulance faces west, rear doors accessible from the avenue
  park(-38.3, 0, 6.15, 2.58, 2.8)
  box(-37.42, 1.59, 0, 4.13, 2.26, 2.55, 0xddddce)
  box(-37.42, 1.41, 0, 4.15, 0.37, 2.57, red)
  box(-40.45, 1, 0, 2.02, 1.13, 2.33, white)
  box(-39.99, 1.68, 0, 1, 1.24, 2.27, 0x293539)
  for (let s of [-1, 1]) {
    box(-35.34, 1.64, s * 0.56, 0.06, 2.1, 1.05, 0xa1aa9e)
    box(-35.29, 1.99, s * 0.56, 0.04, 0.64, 0.88, 0x172a31)
    box(-35.29, 1.41, s * 0.56, 0.04, 0.23, 1.04, red)
    box(-35.25, 1.15, s * 0.19, 0.1, 0.12, 0.08, metal)
    box(-35.33, 2.63, s * 0.96, 0.11, 0.17, 0.39, 0xff6043, 0, 0, 1)
    lamp(-35.18, 2.65, s * 0.96, red, 2.4)
    box(-37.4, 2, s * 1.3, 0.34, 0.98, 0.05, red)
    box(-37.4, 2, s * 1.3, 0.98, 0.34, 0.05, red)
    for (let x of [-36.7, -40.15]) cyl(x, 0.43, s * 1.15, 0.9, 0.38, 0.9, 0x131617, 0, 0, 0, PI / 2)
  }
  box(-35.14, 0.38, 0, 0.4, 0.16, 2.61, metal)
  missions[4].x = -35.1
  sign('EMS', -35.23, 2.43, 0, 1.2, 0.32, PI / 2)
  pool(-34.4, 0, 0xff281a, 6)
  const exitRing = new T.Mesh(
    new T.RingGeometry(8.85, 9, 96),
    new T.MeshBasicMaterial({ color: 0xffcc65, transparent: true, opacity: 0.72, side: T.DoubleSide }),
  )
  exitRing.rotation.x = -PI * 0.5
  exitRing.position.set(-27, 0.17, 0)
  scene.add(exitRing)
  const targets = missions.map((p, i) => {
    const s = lamp(p.x + (i === 0 ? 0.35 : 0), [1.8, 2.15, 1.68, 0.4, 2][i], p.z, 0xffbb36, 1.5)
    return s
  })
  const pickups = []
  for (const [x, z, type] of [
    [-3, 19, 0],
    [4, 4, 1],
    [8, -17, 0],
    [-7.9, -22, 1],
    [-1, -33, 0],
    [18, 2, 0],
    [33, -4, 1],
    [-17, 4, 0],
    [-24, -4, 1],
    [-32, 5, 0],
    [7.9, 25, 1],
    [0, -8, 0],
  ]) {
    const g = new T.Group(),
      y = Math.abs(x) > 7 && Math.abs(z) > 7 ? 0.14 : 0
    g.position.set(x, y + 0.2, z)
    const add = (w, h, d, c, y, lit) => {
      const piece = new T.Mesh(
        new T.BoxGeometry(w, h, d),
        lit ? new T.MeshBasicMaterial({ color: c }) : new T.MeshLambertMaterial({ color: c }),
      )
      piece.position.y = y
      g.add(piece)
    }
    const color = type ? 0x64ffad : 0xffc967
    for (let sign of [-1, 1]) {
      add(0.064, 0.396, 0.526, 0x181f1d, 0)
      g.children.at(-1).position.x = sign * 0.322
      add(0.08, 0.11, 0.542, 0x949788, 0.05)
      g.children.at(-1).position.x = sign * 0.21
    }
    add(0.82, 0.035, 0.54, 0x0c1615, -0.175)
    add(0.78, 0.05, 0.51, 0x232f2b, 0.16)
    add(0.77, 0.37, 0.5, type ? 0xaaaa95 : 0x323d32, 0)
    add(0.79, 0.042, 0.51, color, 0.1, true)
    if (type) {
      add(0.31, 0.017, 0.096, 0xb82016, 0.19)
      add(0.1, 0.017, 0.32, 0xb82016, 0.19)
    } else
      for (let j = -1; j <= 1; j++) {
        add(0.07, 0.018, 0.29, color, 0.19, true)
        g.children.at(-1).position.x = j * 0.14
      }
    const sp = lamp(x, y + 0.44, z, color, 1.15)
    scene.add(g)
    pickups.push({ x, z, g, sp, type })
  }
  batcher.finish()
  map.build()
  const mirror = wetRoad(scene, roadTexture(pools, map.rects, rand), rand)
  const mists = []
  const smoke = texture(128, 128, (c) => {
    for (let i = 0; i < 90; i++) {
      const x = 64 + (rand() - 0.5) * 64,
        y = 64 + (rand() - 0.5) * 64,
        r = 12 + rand() * 18
      const g = c.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, '#ffffff1f')
      g.addColorStop(1, '#ffffff00')
      c.fillStyle = g
      c.fillRect(x - r, y - r, 2 * r, 2 * r)
    }
  })
  for (let [x, z] of [
    [-3, 9],
    [4, -15],
    [-6, -33],
    [23, -3],
    [-21, 3],
    [1, 31],
  ])
    for (let j = 0; j < 3; j++) {
      const s = new T.Sprite(
        new T.SpriteMaterial({
          map: smoke,
          transparent: true,
          depthWrite: false,
          color: 0x91bac2,
          opacity: 0.25,
        }),
      )
      scene.add(s)
      mists.push({ s, x, z, j })
    }
  const update = (t, stage, strike, cam) => {
    cars?.(t)
    sky.position.copy(cam.position)
    sky.material.uniforms.storm.value = strike
    exitRing.visible = stage === 3
    targets.forEach((s, i) => {
      s.visible = i === stage
      s.scale.setScalar(1.5 + Math.sin(t * 5) * 0.28)
    })
    for (const { s, x, z, j } of mists) {
      let k = (t * 0.23 + j / 3) % 1
      s.position.set(x - k * k * 2, k * 3, z + 0.4 * Math.sin(t * 0.74))
      s.material.opacity = 0.22 * Math.sin(k * PI)
      s.scale.setScalar(1.1 + 4 * k)
    }
  }
  return { map, mirror, update, pickups, spritemap }
}
