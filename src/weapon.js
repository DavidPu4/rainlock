import * as T from 'three'

// RAINLOCK first-person rig. The artist's measurements below are in cm,
// with the local origin on the bore above the firing hand and -Z forward.
const STEEL = 0,
  RUBBER = 1,
  CANVAS = 2,
  GLOW = 3,
  LED = 4,
  INK = 5,
  POWER = 6,
  METER = 7
const graphite = 0x414952,
  blued = 0x2a3038,
  edge = 0x7b858b,
  black = 0x101318
const glove = 0x323739,
  leather = 0x22262a,
  brass = 0xc49046,
  orange = 0xe46b2d
const v = (x, y, z) => new T.Vector3(x, y, z)
const pi = Math.PI
const clamp = (a) => Math.max(0, Math.min(1, a))
const ease = (t) => ((t = clamp(t)), t * t * (3 - 2 * t))
const phase = (t, a, b, c, d) => ease((t - a) / (b - a)) * (1 - ease((t - c) / (d - c)))
function group(parent) {
  const obj = new T.Group()
  parent.add(obj)
  return obj
}

function texture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const map = new T.CanvasTexture(c)
  map.anisotropy = 4
  return map
}

function finish() {
  let seed = 7279
  const rnd = () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296
  // RGB packs brushed wear, a repeating textile weave and wet highlight flecks.
  const detail = texture(512, 512, (ctx, n) => {
    const data = ctx.createImageData(n, n)
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const i = (n * y + x) * 4,
          grain = rnd()
        data.data[i] = 80 + grain * 87 + Math.sin(y * 2.79) * 12
        data.data[i + 1] = 60 + grain * 49 + ((x + y) % 6 < 3 ? 87 : 15) + Math.sin((x - y) * 1.57) * 24
        data.data[i + 2] = 0
        data.data[i + 3] = 255
      }
    ctx.putImageData(data, 0, 0)
    for (let i = 0; i < 190; i++) {
      const x = rnd() * n,
        y = rnd() * n
      ctx.strokeStyle = i % 3 ? 'rgba(250,125,30,.48)' : 'rgba(0,115,0,.47)'
      ctx.lineWidth = rnd() + 0.2
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + 3 + rnd() * 43, y + (rnd() - 0.5) * 15)
      ctx.stroke()
    }
    for (let i = 0; i < 500; i++) {
      const x = rnd() * n,
        y = rnd() * n,
        r = 0.25 + rnd() ** 4 * 2.3
      ctx.fillStyle = 'rgba(14,80,0,.74)'
      ctx.beginPath()
      ctx.ellipse(x, y, r * 1.13, r, 0, 0, pi * 2)
      ctx.fill()
      ctx.fillStyle = 'rgba(144,166,255,.88)'
      ctx.beginPath()
      ctx.arc(x - 0.35 * r, y + 0.32 * r, r * 0.48, 0, pi * 2)
      ctx.fill()
    }
  })
  detail.wrapT = detail.wrapS = T.RepeatWrapping
  const labels = texture(512, 512, (ctx) => {
    ctx.fillStyle = 'white'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ;[
      'R9   //   SERVICE',
      'M12   —   PUMP',
      'NY  •  7284',
      '▮ ▮▮ ▮ ▮▮▮ ▮ ▮',
      'VX–4   /   AUTO',
      'M134    //    SIX',
      'ARC—9    +',
      'DANGER   •   HIGH VOLTAGE',
    ].forEach((s, i) => {
      ctx.font = 'bold 52px monospace'
      ctx.fillText(s, 256, 32 + i * 64, 492)
    })
  })
  // A small camera-space fill keeps the steel readable indoors. The two-tone
  // rim is evaluated in world space so wet reflections move as the player turns.
  return new T.ShaderMaterial({
    uniforms: {
      detail: { value: detail },
      labels: { value: labels },
      burn: { value: 0 },
      torch: { value: 0 },
      power: { value: 0 },
      flashColor: { value: new T.Color() },
    },
    vertexShader: `
      attribute vec4 finish;
      varying vec4 paint;
      varying vec2 coord;
      varying vec3 normalV, eye;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        normalV=normalMatrix*normal;
        eye=-p.xyz;
        paint=finish;coord=uv;
        gl_Position=projectionMatrix*p;
        // A separate depth slice prevents clipping into nearby world surfaces.
        gl_Position.z=mix(-gl_Position.w,gl_Position.z,.022);
      }
    `,
    fragmentShader: `
      uniform sampler2D detail,labels;
      uniform float burn,torch,power;
      uniform vec3 flashColor;
      varying vec4 paint;
      varying vec2 coord;
      varying vec3 normalV, eye;
      void main(){
        vec3 N=normalize(normalV), E=normalize(eye);
        vec3 R=reflect(-E,N);
        vec3 env=(vec4(R,0.)*viewMatrix).xyz;
        float up=clamp(dot(N,vec3(-.43,.83,.22)),0.,1.);
        float rim=pow(max(0.,1.-max(dot(N,E),0.)),3.);
        float key=pow(max(.0,dot(R,normalize(vec3(-.4,.85,-.4)))),12.);
        float sheen=pow(max(.0,env.y),6.);
        vec3 metal=vec3(.45,.52,.62);
        vec3 col=paint.rgb;
        if(paint.a>6.5){
          col*=.11+.89*step(paint.a-7.,power);
        }else if(paint.a>5.5){
          col*=.15+.9*power;
        }else if(paint.a>4.5){
          if(texture2D(labels,coord).a<.42) discard;
          col*=.85;
        }else if(paint.a>2.5){
          col*=paint.a>3.5 ? .15+torch : 1.;
        }else{
          vec3 mat=texture2D(detail,coord).rgb;
          float hard=1.-step(.5,paint.a);
          float cloth=step(1.5,paint.a);
          float grain=mix(mat.r,mat.g,cloth);
          col*=vec3(.44,.49,.55)+vec3(.49,.55,.61)*up+vec3(.06)*torch;
          col*=.58+.81*grain;
          float wet=(.13+.45*hard)*key + (.05+.32*hard)*sheen + (.18+.36*hard)*rim;
          wet+=mat.b*(.19+up*.62) + max(0.,grain-.72)*hard*.85;
          col+=metal*wet;
          col+=vec3(.26,.11,.032)*pow(max(0.,-env.x),8.)*(.24+.76*hard);
          col+=flashColor*burn*(up+rim+.14);
        }
        gl_FragColor=vec4(col,1.);
      }
    `,
  })
}

// Bake every rigid moving piece into a single indexed mesh, regardless of
// the number of machined grooves, rings, fasteners or knuckle pads.
function assembler(material) {
  const unit = new T.BoxGeometry()
  const bevel = new T.BoxGeometry(1, 1, 1, 3, 3, 3)
  const ball = new T.SphereGeometry(1, 12, 8)
  const sheet = new T.PlaneGeometry()
  const tubes = new Map()
  const part = (parent, build) => {
    const points = [],
      normals = [],
      attrs = [],
      uv = [],
      faces = []
    function emit(geometry, x, y, z, w, h, d, color, mode, rot, radius = 0, label = -1) {
      const { position, normal, uv: tex } = geometry.attributes
      const start = points.length / 3
      const quat = rot?.isQuaternion ? rot : new T.Quaternion().setFromEuler(new T.Euler(...(rot || [0, 0, 0])))
      const tint = new T.Color(color),
        a = v(),
        b = v(),
        size = v(w, h, d)
      for (let i = 0; i < position.count; i++) {
        let trim = 0
        a.fromBufferAttribute(position, i).multiply(size)
        if (radius > 0) {
          const bx = w * 0.5 - radius,
            by = h * 0.5 - radius,
            bz = d * 0.5 - radius
          a.set(
            Math.sign(a.x) * (bx + (Math.abs(a.x) > w * 0.4 ? radius : 0)),
            Math.sign(a.y) * (by + (Math.abs(a.y) > h * 0.4 ? radius : 0)),
            Math.sign(a.z) * (bz + (Math.abs(a.z) > d * 0.4 ? radius : 0)),
          )
          b.set(
            Math.sign(a.x) * Math.max(0, Math.abs(a.x) - bx),
            Math.sign(a.y) * Math.max(0, Math.abs(a.y) - by),
            Math.sign(a.z) * Math.max(0, Math.abs(a.z) - bz),
          )
          a.sub(b)
          b.normalize()
          a.addScaledVector(b, radius)
          trim = mode === STEEL ? 0.032 * (Math.abs(b.x) + Math.abs(b.y) + Math.abs(b.z) - 1) : 0
        } else b.fromBufferAttribute(normal, i).divide(size).normalize()
        a.applyQuaternion(quat)
        b.applyQuaternion(quat)
        a.x += x
        a.y += y
        a.z += z
        points.push(a.x, a.y, a.z)
        normals.push(b.x, b.y, b.z)
        attrs.push(tint.r + trim, tint.g + trim, tint.b + trim, mode)
        if (label >= 0) uv.push(tex.getX(i), (7 - label + tex.getY(i)) * 0.125)
        else uv.push((a.z + 0.49 * a.x) * 0.116, (a.y + 0.68 * a.x - 0.11 * a.z) * 0.116)
      }
      for (const i of geometry.index.array) faces.push(start + i)
    }
    const box = (x, y, z, w, h, d, c, m = STEEL, r = 0, rot) =>
      emit(r ? bevel : unit, x, y, z, w, h, d, c, m, rot, Math.min(r, w * 0.45, h * 0.45, d * 0.45))
    const oval = (x, y, z, w, h, d, c, m = RUBBER, rot) => emit(ball, x, y, z, w, h, d, c, m, rot)
    const tube = (from, to, r, c, m = STEEL, n = 14, taper = 1) => {
      const key = n + ':' + taper
      if (!tubes.has(key)) tubes.set(key, new T.CylinderGeometry(taper, 1, 1, n))
      const a = v(...from),
        b = v(...to),
        mid = a.clone().lerp(b, 0.5),
        axis = b.sub(a)
      const len = axis.length(),
        q = new T.Quaternion().setFromUnitVectors(v(0, 1, 0), axis.normalize())
      emit(tubes.get(key), mid.x, mid.y, mid.z, r, len, r, c, m, q)
    }
    const label = (x, y, z, w, h, line, side = -1) =>
      emit(
        sheet,
        x,
        y,
        z,
        w,
        h,
        1,
        line === 4 || line >= 6 ? 0x131a20 : 0xb2b5ad,
        INK,
        [0, (side * pi) / 2, 0],
        0,
        line,
      )
    build({ box, oval, tube, label })
    const g = new T.BufferGeometry()
    for (const [key, array, n] of [
      ['position', points, 3],
      ['normal', normals, 3],
      ['finish', attrs, 4],
      ['uv', uv, 2],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(array, n))
    g.setIndex(faces)
    const mesh = new T.Mesh(g, material)
    mesh.frustumCulled = false
    mesh.renderOrder = 500
    parent.add(mesh)
    return mesh
  }
  return part
}

function sights({ box, tube }, rear, front, y) {
  box(0, y - 0.4, rear, 3, 0.4, 1.9, black, STEEL, 0.09)
  for (const side of [-1, 1]) {
    box(side * 0.97, y + 0.05, rear, 1, 0.86, 1.5, blued, STEEL, 0.11)
    box(side * 0.97, y + 0.08, rear + 0.76, 0.46, 0.29, 0.04, 0x070a0e)
    box(side * 0.97, y + 0.08, rear + 0.79, 0.29, 0.15, 0.03, 0x7de7c3, GLOW)
  }
  box(0, y - 0.3, front, 0.82, 0.47, 1.75, blued, STEEL, 0.1)
  box(0, y + 0.08, front, 0.49, 0.72, 1.2, black, STEEL, 0.09)
  tube([0, y + 0.11, front + 0.56], [0, y + 0.11, front + 0.65], 0.156, 0xffb251, GLOW, 10)
}

function grip({ box, tube }) {
  const slant = [-0.245, 0, 0]
  box(0, -7.31, 1.24, 3.5, 10.8, 4.72, 0x282c31, RUBBER, 0.62, slant)
  box(0, -7.5, 3.26, 2.82, 9.5, 1.36, black, RUBBER, 0.43, slant)
  for (let i = 0; i < 15; i++)
    box(0, -4.4 - i * 0.48, 3.19 + i * 0.119, 2.55, 0.18, 0.11, graphite, RUBBER, 0.03, slant)
  box(0, -5.53, -2.84, 1.74, 0.6, 5.64, blued, STEEL, 0.21)
  box(0, -4.26, -5.4, 1.71, 3.34, 0.58, blued, STEEL, 0.16, [-0.18, 0, 0])
  tube([0, -2.4, -2.46], [0, -4.89, -3], 0.38, black, RUBBER, 9)
}

function servicePistol(body, part) {
  const rig = group(body)
  part(rig, (helpers) => {
    const { box, tube } = helpers
    grip(helpers)
    box(0, -2.23, -5.17, 3.48, 1.6, 18, blued, RUBBER, 0.3)
    box(0, -2.6, 0.98, 3.54, 1.79, 6.35, leather, RUBBER, 0.35)
    box(0, -2.03, 3.83, 2.55, 0.69, 3.21, blued, RUBBER, 0.26, [-0.24, 0, 0])
    tube([0, 0.12, -15.45], [0, 0.12, -3.1], 0.81, graphite, STEEL, 20)
    tube([0, 0.12, -15.52], [0, 0.12, -15.41], 0.56, black, STEEL, 16)
    box(-1.71, -1.87, -1.4, 0.35, 0.59, 3.48, black, STEEL, 0.1, [0, 0, -0.18])
    for (let i = 0; i < 5; i++) box(-1.9, -1.91, -0.27 - i * 0.17, 0.16, 0.45, 0.08, graphite)
    // Accessory rail and compact light.
    box(0, -3.32, -10.56, 3.34, 0.68, 7.58, graphite, STEEL, 0.13)
    for (let i = 0; i < 5; i++) box(0, -3.39, -8 - i * 1.26, 3.66, 0.7, 0.78, blued, STEEL, 0.1)
    box(0, -4.55, -11.04, 3.32, 2.54, 6.58, black, RUBBER, 0.45)
    tube([0, -4.49, -15.1], [0, -4.49, -12.51], 1.4, graphite)
    box(-1.7, -4.39, -8.45, 0.16, 0.4, 0.68, 0x8efaac, LED)
  })
  const slide = part(rig, (helpers) => {
    const { box, tube, label } = helpers
    box(0, 0.15, -5.41, 3.92, 3.58, 19.62, 0x4a535c, STEEL, 0.41)
    box(0, -0.14, 4.28, 2.9, 2.94, 0.46, blued, STEEL, 0.23)
    box(0, -0.23, 4.53, 2.47, 2.45, 0.18, 0x222932, STEEL, 0.08)
    for (let i = 0; i < 8; i++) box(0, 0.64 - i * 0.25, 4.64, 2.13, 0.077, 0.09, 0x353c42)
    box(0, 0.83, 4.65, 0.62, 0.56, 0.11, black, STEEL, 0.04)
    tube([0, 0.83, 4.66], [0, 0.83, 4.78], 0.142, 0xb74524)
    // Ejection port, chamber hood, guide pins and worn edges.
    box(0.39, 1.94, -4.19, 2.29, 0.07, 4.43, black)
    box(0.49, 2.012, -4.2, 1.9, 0.11, 3.88, 0x81898d, STEEL, 0.035)
    box(-0.22, 1.97, -1.48, 0.68, 0.13, 0.98, blued, STEEL, 0.045)
    box(-0.22, 2.055, -1.45, 0.25, 0.08, 0.48, orange)
    for (const side of [-1, 1]) {
      box(side * 1.84, 1.63, -5.4, 0.09, 0.078, 18.99, edge)
      box(side * 1.94, -1.18, -5.45, 0.06, 0.066, 18.9, black)
      for (let i = 0; i < 11; i++) {
        const z = i < 7 ? 3.37 - i * 0.55 : -11.18 - (i - 7) * 0.71
        box(side * 1.96, 0.18, z, 0.057, 2.52, 0.34, 0x171d22, STEEL, 0, [0.22, 0, 0])
        box(side * 2, 0.18, z - 0.18, 0.048, 2.38, 0.05, 0x6c7477, STEEL, 0, [0.22, 0, 0])
      }
      tube([side * 1.92, -0.59, 3.8], [side * 1.99, -0.59, 3.8], 0.15, black, STEEL, 10)
    }
    for (let i = 0; i < 14; i++) box(0, 1.975, -7.62 - i * 0.4, 1.12, 0.058, 0.146, blued)
    label(-1.987, 0.51, -5.45, 6.89, 0.9, 0)
    label(-1.988, -0.39, -3.6, 3.3, 0.5, 2)
    box(0, 1.96, -12.81, 3.18, 0.08, 0.32, orange)
    box(0, 1.97, -12.28, 3.18, 0.08, 0.1, 0xd5a859)
    sights(helpers, 2.91, -13.96, 2.42)
  })
  const mag = part(rig, ({ box, tube }) => {
    box(0, -9.97, 1.95, 2.71, 8, 3.73, graphite, STEEL, 0.36, [-0.245, 0, 0])
    box(0, -13.18, 2.68, 3.7, 0.99, 5, black, RUBBER, 0.19, [-0.245, 0, 0])
    box(0, -13.41, 5.05, 2.8, 0.39, 0.25, orange)
    tube([0, -5.81, 2.36], [0, -6.47, -0.61], 0.51, brass, STEEL, 10)
  })
  return { rig, slide, mag }
}

function pumpShotgun(body, part) {
  const rig = group(body)
  part(rig, (helpers) => {
    const { box, tube, label } = helpers
    grip(helpers)
    box(0, -0.93, -9.61, 5.08, 5.77, 23.71, graphite, STEEL, 0.69)
    box(0, -1.06, 1.33, 4.81, 4.89, 3.44, blued, STEEL, 0.53)
    box(0.85, -3.94, 5.64, 4.26, 5.35, 9.64, 0x1e2227, RUBBER, 0.72, [0.32, 0.19, 0])
    box(3.03, -6.76, 15.19, 4.9, 6.3, 14.66, 0x272d30, RUBBER, 0.79, [0.29, 0.24, 0])
    box(3.2, -4.72, 15.19, 4.94, 2.5, 13.39, leather, RUBBER, 0.78, [0.27, 0.24, 0])
    for (let i = 0; i < 4; i++)
      box(
        1.58 + i * 0.26,
        -3.31 - i * 0.32,
        9.09 + i * 1.1,
        5,
        0.32,
        0.39,
        graphite,
        STEEL,
        0.11,
        [0.27, 0.24, 0],
      )
    box(0, 1.9, -8.3, 3.4, 0.77, 19.81, blued, STEEL, 0.18)
    for (let i = 0; i < 16; i++) {
      box(0, 2.52, 0.69 - i * 1.2, 4.16, 0.62, 0.77, 0x363e48, STEEL, 0.15)
      box(0, 2.82, 0.94 - i * 1.2, 3.87, 0.06, 0.06, edge)
    }
    for (const z of [-16.7, -8.1, -2.2]) {
      tube([-2.59, -1.8, z], [2.59, -1.8, z], 0.47, black)
      tube([-2.62, -1.8, z], [2.62, -1.8, z], 0.29, edge)
      box(-2.64, -1.8, z, 0.07, 0.09, 0.42, black)
    }
    label(-2.55, 0.5, -3.4, 8.21, 1, 1)
    label(-2.56, -0.32, -1.51, 3.85, 0.42, 2)
    // Magazine tube, heat shield and barrel.
    tube([0, 0.16, -68.71], [0, 0.16, -19], 1.39, blued, STEEL, 24)
    tube([0, -2.79, -65], [0, -2.79, -19], 1.24, graphite, STEEL, 20)
    tube([0, -2.79, -66], [0, -2.79, -64], 1.45, blued)
    tube([0, 0.16, -48], [0, 0.16, -20], 1.65, 0x343b43, STEEL, 20)
    for (let i = 0; i < 12; i++) {
      box(0, 1.83, -22.2 - i * 2.07, 0.64, 0.06, 1.33, black)
      box(-1.45, 0.92, -22.2 - i * 2.07, 0.065, 0.65, 1.33, black, STEEL, 0, [0, 0, -0.47])
    }
    for (const z of [-63, -52, -23]) {
      box(0, -1.19, z, 3.59, 6.33, 1.83, blued, STEEL, 0.79)
      tube([-1.88, -1.21, z], [1.88, -1.21, z], 0.38, edge)
    }
    box(0, 1.58, -65.11, 1.4, 3.28, 2.55, blued, STEEL, 0.22)
    sights(helpers, -0.23, -65.14, 3.29)
    // Three spare shells in a rubber side saddle.
    box(-2.92, -0.47, -13.49, 0.92, 4.17, 9.05, leather, RUBBER, 0.33)
    for (let i = 0; i < 3; i++) {
      const z = -10.68 - i * 2.91
      tube([-3.94, -3.67, z], [-3.94, 1.67, z], 1.02, 0xa33323, RUBBER)
      tube([-3.94, -1.57, z], [-3.94, 0.07, z], 1.12, black, RUBBER)
      tube([-3.94, 1.13, z], [-3.94, 2.24, z], 1.054, brass)
      tube([-3.94, 2.23, z], [-3.94, 2.42, z], 1.15, 0xd8a85b)
      tube([-3.94, 2.4, z], [-3.94, 2.46, z], 0.51, 0x6c4f34)
      tube([-3.94, 2.45, z], [-3.94, 2.52, z], 0.36, edge)
    }
    tube([-2.79, -1.25, -64], [-2.79, -1.25, -54], 1.57, blued)
    tube([-2.79, -1.25, -63], [-2.79, -1.25, -61], 1.69, graphite)
    tube([-2.79, -1.25, -54.23], [-2.79, -1.25, -54], 0.46, 0x6ddea3, LED)
    box(0, 1.58, -56, 0.54, 0.15, 2.86, orange)
  })
  const pump = part(rig, ({ box, tube }) => {
    box(0, -3.19, -37, 5.29, 4.05, 18.37, 0x333834, RUBBER, 1.12)
    for (let i = 0; i < 16; i++) {
      box(0, -3.21, -29.02 - i * 1.06, 5.55, 4.44, 0.46, 0x232927, RUBBER, 0.22)
    }
    for (const side of [-1, 1]) tube([1.64 * side, -2.25, -19], [1.64 * side, -2.25, -32], 0.21, edge)
    box(0, -3.1, -45.6, 5.74, 4.54, 0.76, 0xaa4f25, RUBBER, 0.32)
  })
  return { rig, pump }
}

// Two types of open optics. A lit chevron indexes the rifle, while the
// railgun has an eight-sided range hood. Leave a clear opening for the dot.
function optic({ box, tube }, arc) {
  const y = 8,
    z = arc ? -6 : -4
  const color = arc ? 0x6deffe : 0xff532c
  box(0, 4.24, z, 6.3, 2.02, 7, blued, STEEL, 0.38)
  box(0, 5.01, z, 5.6, 1.25, 6.1, black, RUBBER, 0.23)
  box(0, 4.29, z + 3.5, 3.9, 0.6, 0.22, black)
  for (let i = 0; i < 4; i++)
    box(-1.17 + i * 0.78, 4.3, z + 3.64, 0.53, 0.15, 0.04, i === 3 ? graphite : color, GLOW)
  if (arc) {
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4,
        x = Math.sin(a),
        t = Math.cos(a)
      box(3.33 * x, y + 3.33 * t, z, 2.95, 0.68, 6, graphite, STEEL, 0.14, [0, 0, -a])
      box(3.31 * x, y + 3.31 * t, z + 3, 2.65, 0.49, 0.42, black, RUBBER, 0.1, [0, 0, -a])
      box(3.3 * x, y + 3.3 * t, z + 3.22, 0.59, 0.11, 0.07, 0x3fcadb, POWER, 0, [0, 0, -a])
    }
    for (const s of [-1, 1]) {
      box(s * 0.57, y, z, 0.38, 0.06, 0.06, color, GLOW)
      box(0, y + s * 0.57, z, 0.06, 0.38, 0.06, color, GLOW)
    }
  } else {
    for (const s of [-1, 1]) {
      box(3.11 * s, 7.17, z, 0.54, 5.28, 3.58, blued, STEEL, 0.12)
      box(2.55 * s, 10.2, z, 0.54, 1.79, 3.58, blued, STEEL, 0.11, [0, 0, 0.785 * s])
      box(2.81 * s, 6.28, z, 0.27, 2.79, 3.71, black, RUBBER, 0.09, [0, 0, 0.13 * s])
      box(s * 0.21, y - 0.23, z, 0.43, 0.068, 0.06, color, GLOW, 0, [0, 0, -0.79 * s])
    }
    box(0, 10.77, z, 4.13, 0.54, 3.58, blued, STEEL, 0.11)
    tube([-3.82, 6.14, z], [-3.14, 6.14, z], 1.15, graphite)
    tube([-3.96, 6.14, z], [-3.74, 6.14, z], 0.88, black)
    box(-4, 6.14, z, 0.11, 0.14, 1.34, edge)
  }
  tube([0, y, z - 0.08], [0, y, z + 0.09], 0.117, color, GLOW, 12)
}

function assaultRifle(body, part) {
  const rig = group(body)
  const sand = 0xb38b62,
    umber = 0x826445
  part(rig, (h) => {
    const { box, tube, label } = h
    grip(h)
    // Upper and lower receiver, stock tube and ambidextrous controls.
    box(0, -1.84, -6.6, 5.43, 4.19, 20.1, umber, STEEL, 0.51)
    box(0, 1, -6.68, 5.66, 4.46, 21.03, sand, STEEL, 0.65)
    box(0, -4.09, -10.83, 5.22, 4.5, 9.68, umber, STEEL, 0.63, [-0.11, 0, 0])
    box(0, -5.95, -10.68, 5.68, 0.87, 10.04, blued, RUBBER, 0.17, [-0.11, 0, 0])
    tube([0, 0, 3], [0, -0.64, 9.3], 2.22, blued)
    for (let j = 0; j < 5; j++) {
      const z = 4.42 + j * 0.69,
        y = -0.14 - j * 0.069
      tube([0, y, z], [0, y - 0.038, z + 0.37], 2.41, j === 3 ? umber : graphite, STEEL, 22)
    }
    // The stock wraps around the end of the buffer tube.
    box(0, -1.92, 13.63, 5.47, 7.11, 11.63, 0x504737, RUBBER, 0.7, [0.18, 0, 0])
    box(0, 0.96, 13.59, 5.73, 2.45, 10.57, umber, RUBBER, 0.51, [0.18, 0, 0])
    box(0, 1.99, 13.4, 4.97, 0.71, 8.12, black, RUBBER, 0.26, [0.18, 0, 0])
    for (let j = 0; j < 7; j++)
      box(0, 2.92 - j * 0.18, 10.76 + j, 4.66, 0.22, 0.56, glove, RUBBER, 0.1, [0.18, 0, 0])
    for (let j = 0; j < 3; j++) {
      tube([-2.71, -1.23, 10.1 + j * 2.55], [-2.84, -1.23, 10.1 + j * 2.55], 0.55, black, STEEL, 10)
      tube([-2.83, -1.23, 10.1 + j * 2.55], [-2.88, -1.23, 10.1 + j * 2.55], 0.31, graphite, STEEL, 6)
    }
    box(0, 2.03, 3.72, 8.37, 0.93, 1.47, blued, STEEL, 0.24)
    for (const s of [-1, 1]) {
      box(3.52 * s, 2.02, 3.8, 1.71, 0.89, 2.1, black, RUBBER, 0.22)
      for (let j = 0; j < 4; j++) box(s * (2.97 + j * 0.33), 2.02, 4.88, 0.13, 0.52, 0.1, graphite)
      for (const z of [-14, -6, 1.2]) {
        tube([0, -1.34, z], [s * 2.87, -1.34, z], 0.47, blued)
        tube([s * 2.85, -1.34, z], [s * 2.91, -1.34, z], 0.23, black, STEEL, 6)
      }
      box(s * 2.81, -1.05, -1.31, 0.61, 0.74, 3.07, blued, STEEL, 0.18, [0.2, 0, 0])
      box(s * 3.12, -0.8, -2.37, 0.05, 0.21, 0.58, orange)
    }
    label(-2.86, 1.63, -5.11, 10, 1.43, 4)
    label(-2.86, 0.49, -2.38, 4.2, 0.53, 3)
    // Ventilated handguard and uninterrupted top rail.
    box(0, 0.19, -30.6, 5.82, 5.89, 27.9, sand, STEEL, 0.81)
    box(0, 3.01, -21, 3.22, 0.64, 45, blued, STEEL, 0.16)
    for (let i = 0; i < 31; i++) {
      const z = 0.91 - i * 1.47
      box(0, 3.47, z, 4.04, 0.54, 0.99, graphite, STEEL, 0.14)
      box(0, 3.76, z + 0.38, 3.64, 0.06, 0.11, edge)
    }
    for (let j = 0; j < 8; j++) {
      const z = -19.46 - j * 3.28
      box(-2.928, 1.19, z, 0.16, 1, 2.46, black, STEEL, 0.17)
      box(-2.928, -0.53, z, 0.16, 0.55, 2.46, blued, STEEL, 0.16)
    }
    tube([0, 0, -44], [0, 0, -61], 1.19, graphite)
    tube([0, 0, -51], [0, 0, -64], 2.16, blued, STEEL, 20)
    for (let j = 0; j < 8; j++)
      tube([0, 0, -51.5 - j * 1.5], [0, 0, -51.89 - j * 1.5], 2.22, j === 1 ? umber : graphite, STEEL, 20)
    tube([-4.23, 0.3, -37.73], [-4.23, 0.3, -46.46], 1.59, black)
    tube([-4.23, 0.3, -37.9], [-4.23, 0.3, -37.6], 0.54, 0x8bff96, LED)
    optic(h, false)
  })
  const mag = part(rig, ({ box }) => {
    box(0, -12.36, -11.47, 4.56, 15, 8.42, blued, RUBBER, 0.58, [0.11, 0, 0])
    for (let j = 0; j < 4; j++)
      box(-2.31, -12.8, -14.38 + j * 1.86, 0.19, 11, 0.77, black, RUBBER, 0.08, [0.11, 0, 0])
    box(0, -19.69, -12.28, 4.89, 1.61, 8.95, black, RUBBER, 0.33)
    box(0, -16.81, -11.93, 4.78, 1.1, 8.71, umber, CANVAS, 0.11)
  })
  return { rig, mag }
}

function arcRifle(body, part) {
  const rig = group(body),
    ice = 0xb8c7c5,
    teal = 0x42faff,
    copper = 0xc4754c
  part(rig, (h) => {
    const { box, tube, label } = h
    grip(h)
    box(0, -0.7, -8, 8.27, 7.65, 24.6, graphite, STEEL, 1)
    box(0, -0.33, -28.7, 6.11, 5.8, 21.1, blued, STEEL, 0.52)
    box(0, -1.4, 6.31, 6.2, 5.9, 8, graphite, STEEL, 0.64, [0.24, 0, 0])
    // Rear cooling vanes and a functional ten-segment charge meter.
    for (let j = 0; j < 4; j++) {
      box(0, 2.03 - 0.27 * j, 5.1 + 1.14 * j, 5.71, 0.51, 0.89, black, RUBBER, 0.21, [0.24, 0, 0])
      box(0, 2.26 - 0.27 * j, 5.1 + 1.14 * j, 4.62, 0.16, 0.32, edge, STEEL, 0.08, [0.24, 0, 0])
    }
    box(0, -1.17, 10.48, 5.36, 2.49, 0.37, black, RUBBER, 0.17, [0.24, 0, 0])
    for (let j = 0; j < 10; j++) {
      const height = 0.52 + j * 0.092
      box(
        -1.91 + j * 0.425,
        -1.91 + height / 2,
        10.625 + height * 0.12,
        0.26,
        height,
        0.11,
        teal,
        METER + 0.04 + j * 0.1,
        0,
        [0.24, 0, 0],
      )
    }
    for (let i = 0; i < 3; i++)
      box(0, -2.52 - 0.44 * i, 10.18 - i * 0.104, 4.29, 0.25, 0.23, blued, STEEL, 0.07, [0.24, 0, 0])
    // Ceramic housing, exposed windings and capacitor sockets.
    for (const s of [-1, 1]) {
      box(s * 3.61, 0.62, -7.4, 2.19, 6.33, 22.61, ice, STEEL, 0.57)
      box(s * 3.92, 1.19, -1.21, 2.08, 4.67, 9.92, blued, STEEL, 0.39)
      box(s * 3.89, 1.59, 3.74, 1.54, 2.19, 0.3, black, STEEL, 0.13)
      for (let i = 0; i < 3; i++) box(s * 3.89, 1 + i * 0.58, 3.91, 1.1, 0.24, 0.06, teal, POWER)
      box(s * 2.41, 3.31, -11.73, 0.59, 0.66, 13.81, teal, POWER, 0.18)
      for (let i = 0; i < 6; i++) {
        const z = -18.6 - i * 2.86
        box(s * 3.15, 0.37, z, 3.11, 7.01, 1.92, copper, STEEL, 0.47)
        box(s * 3.21, 0.52, z, 3.18, 7, 0.42, teal, POWER, 0.05)
      }
    }
    label(-4.75, 1.86, -12, 8.91, 1.18, 6)
    label(-4.75, 0.71, -11.84, 8.58, 0.6, 7)
    for (let j = 0; j < 5; j++)
      box(-5.01, 1.9, 2.51 - j * 1.76, 0.18, 2.16, 0.43, black, STEEL, 0.07, [0.38, 0, 0])
    box(0, 3.37, -6, 4.6, 0.58, 17, blued, STEEL, 0.17)
    optic(h, true)
  })
  const rails = part(rig, ({ box, tube }) => {
    for (const s of [-1, 1]) {
      box(3.18 * s, 0.2, -50.42, 3.38, 7.42, 35.71, graphite, STEEL, 0.61)
      box(3.32 * s, 3.24, -49.81, 3.5, 1.91, 32.59, ice, STEEL, 0.35)
      box(2.94 * s, 4.27, -50, 0.65, 0.19, 30.26, teal, POWER, 0.08)
      box(1.42 * s, 0.31, -50, 0.44, 4.47, 34.88, teal, POWER, 0.18)
      for (let i = 0; i < 4; i++) {
        const z = -34.42 - i * 10.85
        box(3.35 * s, 0.24, z, 4.38, 8.35, 2.21, blued, STEEL, 0.45)
        box(3.35 * s, 0.24, z, 4.45, 8.53, 0.65, i === 3 ? copper : teal, i === 3 ? STEEL : POWER, 0.13)
        tube([s * 5.56, 0.67, z], [s * 5.69, 0.67, z], 0.45, black, STEEL, 6)
      }
    }
  })
  const mag = part(rig, ({ box, tube }) => {
    box(-4.39, -1.45, -11.45, 1.61, 3.21, 12.69, blued, STEEL, 0.5)
    tube([-5.28, -1.45, -16.88], [-5.28, -1.45, -5.91], 1.19, teal, POWER, 16)
    for (let i = 0; i < 5; i++) {
      const z = -16.8 + i * 2.6
      tube([-5.28, -1.45, z], [-5.28, -1.45, z + 0.69], 1.43, i % 2 ? copper : graphite, STEEL, 16)
    }
  })
  return { rig, mag, rails }
}

function rotaryGun(body, part) {
  const rig = group(body),
    armor = 0x596454,
    yellow = 0xe9a330
  part(rig, (h) => {
    const { box, tube, label } = h
    const barrel = (z1, z2, r, c, n = 24) => tube([0, 0, z1], [0, 0, z2], r, c, STEEL, n)
    grip(h)
    // Fixed motor case, oil-black gear collars and stacked cooling fins.
    barrel(3, -2, 6.65, blued)
    barrel(-1, -24, 8.15, armor)
    for (const z of [0, -3, -16, -20, -22]) {
      barrel(z, z - 1.48, 8.61, blued)
      barrel(z - 0.12, z - 0.37, 8.75, graphite)
    }
    barrel(-20.61, -21.27, 8.72, yellow)
    barrel(-23, -27, 7.29, black)
    barrel(-25.65, -26.36, 7.44, edge)
    for (let i = 0; i < 12; i++) {
      const a = (i * pi) / 6,
        x = Math.cos(a),
        y = Math.sin(a)
      box(8.14 * x, 8.14 * y, -9.87, 0.62, 2.76, 10.58, armor, STEEL, 0.16, [0, 0, a])
      for (let j = 0; j < 4; j++)
        box(8.49 * x, 8.49 * y, -6.56 - j * 2.22, 0.09, 1.96, 1.27, black, STEEL, 0, [0, 0, a])
      tube([x * 5.7, y * 5.7, 3], [x * 5.7, y * 5.7, 3.54], 0.52, edge, STEEL, 6)
      tube([x * 5.7, y * 5.7, 3.54], [x * 5.7, y * 5.7, 3.59], 0.26, black, STEEL, 6)
    }
    barrel(2.8, 4, 4.63, graphite)
    barrel(4, 4.63, 3.85, black)
    barrel(4.62, 4.8, 2.74, armor)
    for (let i = 0; i < 7; i++) box(0, 1.92 - 0.64 * i, 4.83, 3.58, 0.37, 0.16, black)
    // Armoured feed ramp above the belt and power pack on the left.
    box(6.13, 4.12, -9.37, 6.92, 6.55, 14.5, graphite, STEEL, 0.78)
    box(7.48, 7.39, -9.37, 6.74, 1.48, 15.33, armor, STEEL, 0.49)
    box(7.48, 8.12, -9.37, 4.7, 0.13, 12.1, black, RUBBER, 0.12)
    for (let i = 0; i < 6; i++) box(7.48, 8.24, -5.14 - 1.67 * i, 4, 0.08, 0.83, yellow, STEEL, 0, [0, 0.23, 0])
    box(-7.32, 2.31, -9.74, 4.05, 6.92, 14.34, blued, STEEL, 0.78)
    box(-9.31, 2.37, -9.74, 0.54, 5.06, 13, black, STEEL, 0.25)
    label(-9.61, 3.56, -9.74, 10.84, 1.56, 5)
    label(-9.61, 1.91, -9.78, 10.5, 0.77, 7)
    tube([-8.43, -1.67, -2.36], [-8.43, -1.67, -14.79], 2.28, graphite)
    for (let i = 0; i < 4; i++)
      tube([-8.43, -1.67, -3.46 - 3.22 * i], [-8.43, -1.67, -4.2 - 3.22 * i], 2.36, black)
    // Spade handle, side grip and rotor monitoring panel.
    box(0, 7.91, -11.41, 7.82, 2.19, 16, graphite, STEEL, 0.36)
    box(0, 8.94, -9.82, 6.51, 1.36, 12.49, blued, STEEL, 0.29)
    box(0, 9.57, -7.17, 5.56, 0.42, 5.43, black, RUBBER, 0.21)
    for (let i = 0; i < 5; i++)
      box(-1.85 + 0.92 * i, 9.81, -7.2, 0.64, 0.04, 3.49, i > 2 ? 0xffab31 : 0x95ccad, METER + 0.2 * i)
    // Reinforced sleeve where the rounds leave the backpack.
    box(25, -18, -2, 3.94, 17, 10.89, black, RUBBER, 1.1, [0.18, 0, 0])
    for (let j = 0; j < 9; j++) {
      box(
        25,
        -10.8 - j * 1.58,
        -0.72 - j * 0.29,
        4.23,
        1.05,
        11.12,
        j === 1 ? armor : blued,
        RUBBER,
        0.33,
        [0.18, 0, 0],
      )
    }
    for (let i = 0; i < 6; i++) box(0, 9.59, -10.71 - 0.85 * i, 6.61, 0.35, 0.43, graphite, STEEL, 0.15)
    for (const z of [-16.8, -30.31]) {
      tube([-3, 1.75, Math.max(-23, z)], [-11.42, 1.91, z], 1.23, blued)
      tube([-11.4, 1.91, z + 0.73], [-11.4, 1.91, z - 0.73], 2.94, graphite)
      tube([-11.4, 1.91, z + 0.21], [-11.4, 1.91, z - 0.21], 3, yellow)
    }
    tube([-11.4, 1.91, -16.82], [-11.4, 1.91, -30.3], 2.18, black, RUBBER)
  })

  const rotor = part(rig, ({ box, tube }) => {
    // All six bores and clamps turn together. The painted indexing marks
    // break the rotational symmetry so the spin reads even at lower FPS.
    tube([0, 0, -23], [0, 0, -71.4], 1.72, black, STEEL, 12)
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3,
        x = Math.sin(a),
        y = Math.cos(a)
      const pipe = (z1, z2, r, c) => tube([4.13 * x, 4.13 * y, z1], [4.13 * x, 4.13 * y, z2], r, c, STEEL, 14)
      pipe(-25, -78, 1.52, i % 2 ? 0x69717b : 0x505b62)
      pipe(-25, -37, 1.92, blued)
      pipe(-35, -36.4, 1.96, graphite)
      pipe(-43, -66, 1.65, blued)
      for (let j = 0; j < 4; j++) pipe(-43.4 - j * 6.33, -43.88 - j * 6.33, 1.72, graphite)
      pipe(-72, -76, 1.76, graphite)
      pipe(-76.38, -78.18, 1.85, blued)
      pipe(-78.18, -78.31, 0.93, black)
      box(5.73 * x, 5.73 * y, -53, 0.21, 0.13, 18.62, edge, STEEL, 0, [0, 0, -a])
    }
    for (const z of [-38.2, -68.3]) {
      tube([0, 0, z], [0, 0, z - 4.29], 6.1, graphite, STEEL, 24)
      tube([0, 0, z - 0.53], [0, 0, z - 3.94], 6.38, black, STEEL, 24)
      for (let j = 0; j < 12; j++) {
        const a = (j * pi) / 6,
          x = Math.cos(a),
          y = Math.sin(a)
        box(6.37 * x, 6.37 * y, z - 2.22, 0.51, 2.53, 2.98, j < 3 ? yellow : blued, STEEL, 0.14, [0, 0, a])
        tube([6.42 * x, 6.42 * y, z - 2.21], [6.79 * x, 6.79 * y, z - 2.21], 0.46, edge, STEEL, 6)
      }
    }
  })
  const belt = part(rig, ({ tube, box }) => {
    // Individual linked rounds describe an arc down toward the right hip.
    for (let i = -1; i < 15; i++) {
      const a = i * 0.129,
        x = 10.47 + 15 * Math.sin(a),
        y = 5.43 - 15 * (1 - Math.cos(a)),
        z = -4.78 + i * 0.48
      const round = (s, t, r, c, k = 1) => tube([x, y, z - s], [x, y, z - t], r, c, STEEL, 10, k)
      round(0, 7.12, 0.83, brass, 0.94)
      round(-0.13, 0.18, 0.88, 0xf3c570)
      round(-0.2, -0.13, 0.32, 0x89612e)
      round(6.82, 7.65, 0.79, brass, 0.74)
      round(7.65, 9.65, 0.58, 0xbf6b32, 0.12)
      round(2.7, 4.16, 0.94, blued)
      box(x, y - 0.16, z - 3.57, 2.14, 0.51, 2.49, black, STEEL, 0.11, [0, 0, -a])
    }
  })
  return { rig, rotor, belt }
}

// Fingers are short overlapping segments rather than a single mitten. The
// receiving hand is separate so it can feed the breech and rack the pump.
function support(hand, part, isPump) {
  return part(hand, ({ oval, box, tube }) => {
    if (isPump) {
      oval(-2.74, -6.34, -36, 3.92, 2.84, 5.71, glove, CANVAS, [0, 0.12, 0.24])
      oval(-5.04, -4.51, -36.18, 2.16, 3.16, 5.53, 0x2a3135, CANVAS, [0.05, 0.26, 0.14])
      for (let i = 0; i < 4; i++) {
        const z = -40.6 + i * 2.28
        oval(0.8, -6.46, z, 3.5, 1.08, 1.2, leather, RUBBER, [0, 0, 0.24])
        oval(3.28, -4.61, z, 1.14, 2.31, 1.14, glove, CANVAS, [0, 0, -0.21])
        oval(3.16, -2.81, z, 1.04, 1.3, 1.04, leather, RUBBER, [0, 0, 0.37])
        oval(-6, -4.9, z, 1.5, 1.75, 1.34, leather, RUBBER)
        box(-6.95, -4.22, z, 1.07, 1.29, 1.25, 0x414a49, RUBBER, 0.34, [0, 0, -0.22])
      }
      oval(-4.36, -1.92, -34.25, 1.69, 1.87, 4.33, glove, CANVAS, [0.15, 0.16, -0.21])
      oval(-3.58, -1.22, -38.61, 1.32, 1.17, 2.75, leather, RUBBER, [-0.11, -0.24, 0])
      for (let i = 0; i < 3; i++) box(-5.32, -0.79, -36 - i * 0.5, 0.5, 0.73, 0.26, 0x515959, RUBBER, 0.095)
      return
    }
    oval(-4.73, -8.35, 2.59, 3.2, 4.51, 4.26, glove, CANVAS, [-0.34, -0.13, -0.15])
    box(-6.53, -7.69, 2.36, 2.9, 5.5, 5.4, leather, RUBBER, 1.28, [-0.26, -0.18, -0.17])
    for (let i = 0; i < 4; i++) {
      const y = -6.45 - i * 1.95,
        z = -2.94 + i * 0.48
      oval(-4.07, y, z + 0.83, 2.88, 1.16, 2.14, glove, CANVAS, [-0.16, 0.39, 0.02])
      oval(-0.92, y, z - 1.52, 3.55, 1.1, 1.16, leather, RUBBER, [0, 0.12, 0])
      oval(2.04, y, z - 1.17, 1.5, 1.04, 1.62, 0x282d2f, CANVAS, [0, -0.62, 0])
      oval(-6.55, y, z + 2.94, 1.39, 1.13, 1.62, 0x21282a, RUBBER)
    }
    // Thumb along the frame.
    oval(-5.1, -4.77, 1.16, 1.92, 2.21, 3.53, 0x393f43, CANVAS, [0.01, -0.12, 0])
    oval(-4.53, -3.58, -2.23, 1.41, 1.25, 3.51, glove, CANVAS, [0.21, -0.33, 0])
    oval(-3.24, -3.12, -5.07, 1.27, 1.11, 2.24, leather, RUBBER, [-0.08, -0.47, 0])
    for (let i = 0; i < 3; i++)
      box(-7.81, -9 + i * 1.05, 2.55, 0.41, 0.43, 3.61, 0x444b4c, RUBBER, 0.16, [-0.2, -0.09, 0])
    for (let i = 0; i < 8; i++)
      box(-7.35, -10.37 + i * 0.59, 4.77 - i * 0.16, 0.13, 0.31, 0.1, 0x757669, CANVAS)
    oval(-4.88, -11.3, 4.02, 3.01, 2.71, 3.23, 0x363d3f, CANVAS)
    tube([-4, -8.9, 3], [-5.71, -11.31, 6], 3.34, glove, CANVAS)
  })
}
function triggerHand(body, part) {
  part(body, ({ box, oval, tube }) => {
    oval(3.24, -7.72, 3.5, 3.07, 4.86, 4.81, glove, CANVAS, [-0.19, 0.16, 0.19])
    oval(2.04, -8.89, 6.7, 4.22, 3.96, 4.55, 0x282e32, CANVAS)
    oval(0.54, -5.75, 4.86, 3.7, 2.76, 3.94, 0x393f43, CANVAS, [-0.55, 0.28, 0])
    for (let i = 0; i < 3; i++) {
      const y = -6.56 - i * 2.14,
        z = -1.22 + i * 0.49
      oval(3.29, y, z + 1.85, 1.96, 1.2, 2.96, glove, CANVAS, [0.13, 0.18, 0.02])
      oval(0.52, y, z - 0.68, 3.45, 1.1, 1.18, leather, RUBBER, [0, -0.17, 0])
      oval(-2.11, y, z + 0.3, 1.14, 1.02, 1.79, glove, CANVAS)
      box(5.68, y + 0.13, 2.14, 1.1, 1.54, 2.52, leather, RUBBER, 0.49, [0, 0.24, 0])
    }
    // Index curled inside the guard.
    tube([4.25, -4.46, 1.84], [3.07, -4.08, -3.62], 1.05, glove, CANVAS)
    oval(1.77, -4.07, -3.62, 2.37, 0.97, 1.07, leather, RUBBER, [0, -0.17, 0])
    // Right thumb lays over its partner.
    oval(-1.51, -5.49, 4.72, 1.9, 1.9, 3.33, glove, CANVAS, [0.11, 0.41, 0.12])
    oval(-3.14, -4.23, 2.24, 1.42, 1.32, 3.42, glove, CANVAS, [0.26, 0.3, 0.12])
    oval(-3.17, -3.28, -0.71, 1.3, 1.17, 2.05, leather, RUBBER, [0.15, 0.03, 0.08])
    box(0.68, -5.01, 7.51, 4.12, 1.2, 3.2, leather, RUBBER, 0.47, [0.69, 0.2, -0.07])
    for (let i = 0; i < 5; i++)
      box(-0.88 + i * 0.76, -4.57, 7.98, 0.43, 0.58, 2.83, 0x404646, RUBBER, 0.16, [0.72, 0.2, -0.07])
    for (let i = 0; i < 10; i++) box(-1.78 + i * 0.5, -6.21, 9.9, 0.27, 0.14, 0.19, 0x79756a, CANVAS)
  })
}

function jacket(parent, part, left) {
  // +Y runs from the wrist up the forearm. Fix a roll with a second axis,
  // so the cuff patch stays dorsal as the wrist follows the gun.
  const arm = part(parent, ({ tube, box, oval }) => {
    const band = (y0, y1, r, c, taper = 1, m = CANVAS) => tube([0, y0, 0], [0, y1, 0], r, c, m, 18, taper)
    band(-2.21, 3.88, 3.85, glove, 1.09)
    band(0.49, 4.05, 4.16, black, 1.07, RUBBER)
    band(1.02, 3.25, 4.48, 0x3a4143, 1.03)
    band(3.36, 4.74, 4.68, leather, 1.1, RUBBER)
    band(4.31, 7.37, 5.02, 0x525343, 1.15)
    band(6.74, 35.5, 5.77, 0x5c5c49, 1.59)
    band(5.29, 6.16, 5.61, 0x242621, 1.02)
    band(7.28, 7.68, 5.94, 0x312e25)
    const flaps = [8.38, 10.87, 14.52, 16.6, 22.75, 27.1]
    for (let i = 0; i < flaps.length; i++) {
      const y = flaps[i],
        r = 5.86 + (y - 6.5) * 0.13
      oval(0.05, y, 0, r + 0.62, 1.48, r + 0.41, i % 2 ? 0x545342 : 0x676855, CANVAS, [
        i % 2 ? 0.13 : -0.24,
        0,
        Math.sin(i) * 0.31,
      ])
    }
    band(17.1, 18.89, 7.68, 0xbe642e)
    band(18.99, 19.73, 7.69, 0xb6ae88)
    band(20.11, 20.39, 7.74, 0x262b27)
    box(0, 2.21, 4.42, 4.52, 2.8, 0.72, leather, RUBBER, 0.31)
    box(0, 2.21, 4.8, 3.72, 2.21, 0.33, 0x373837, CANVAS, 0.12)
    for (let i = 0; i < 3; i++)
      box(-1.1 + i * 0.96, 2.21, 4.99, 0.44, 1.43, 0.08, left ? 0xd16a33 : 0x969681, RUBBER, 0, [0, 0, -0.27])
  })
  const y = v(),
    x = v(),
    z = v(),
    ref = v(0, 1, 0.6),
    basis = new T.Matrix4()
  return (wrist, elbow) => {
    arm.position.copy(wrist)
    y.subVectors(elbow, wrist).normalize()
    x.crossVectors(y, ref).normalize()
    z.crossVectors(x, y)
    arm.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z))
    arm.scale.y = Math.max(0.86, wrist.distanceTo(elbow) / 34)
  }
}

function gas(parent, smoke, ion = false) {
  const map = texture(128, 128, (ctx) => {
    ctx.translate(64, 64)
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 64)
    if (smoke) {
      gradient.addColorStop(0, 'rgba(185,209,222,.36)')
      gradient.addColorStop(0.64, 'rgba(132,168,192,.1)')
      gradient.addColorStop(1, 'rgba(105,131,147,0)')
    } else {
      gradient.addColorStop(0, 'white')
      gradient.addColorStop(0.17, ion ? '#a5fbff' : '#fff5ae')
      gradient.addColorStop(0.43, ion ? 'rgba(16,183,255,.71)' : 'rgba(255,134,16,.71)')
      gradient.addColorStop(1, ion ? 'rgba(8,117,249,0)' : 'rgba(249,82,9,0)')
    }
    ctx.fillStyle = gradient
    ctx.fillRect(-64, -64, 128, 128)
    if (!smoke)
      for (let i = 0; i < 9; i++) {
        ctx.rotate(pi * 0.222)
        ctx.beginPath()
        ctx.moveTo(-7, -3)
        ctx.lineTo(0, -34 - ((i * 17) % 29))
        ctx.lineTo(8, 3)
        ctx.fill()
      }
  })
  const mat = new T.SpriteMaterial({
    map,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    fog: false,
  })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <fog_vertex>',
      'gl_Position.z=mix(-gl_Position.w,gl_Position.z,.022);',
    )
  }
  const s = new T.Sprite(mat)
  s.renderOrder = 501
  parent.add(s)
  return s
}

// Stowed heights and hip offsets vary with the silhouette and optic height.
const framing = {
  pistol: {
    x: 12.48,
    y: 10.18,
    z: 31.5,
    sight: 3.07,
    angle: 0.083,
    toe: 0.117,
    muzzle: 16.1,
    flame: 28,
    kick: 0.235,
  },
  shotgun: {
    x: 13.1,
    y: 12.92,
    z: 35,
    sight: 3.94,
    angle: 0.06,
    toe: 0.098,
    muzzle: 70,
    flame: 52,
    kick: 0.143,
  },
  rifle: {
    x: 14.1,
    y: 14.94,
    z: 37,
    sight: 8.03,
    angle: 0.069,
    toe: 0.101,
    muzzle: 65,
    flame: 32,
    kick: 0.079,
  },
  minigun: {
    x: 21.2,
    y: 20.7,
    z: 39,
    sight: 16.5,
    angle: 0.052,
    toe: 0.169,
    muzzle: 79,
    flame: 29,
    kick: 0.033,
  },
  railgun: {
    x: 15.9,
    y: 15.86,
    z: 38,
    sight: 8.05,
    angle: 0.067,
    toe: 0.111,
    muzzle: 70,
    flame: 46,
    kick: 0.114,
  },
}
export function makeWeapon(camera) {
  const root = group(camera),
    body = group(root)
  root.name = 'Rainlock • viewmodel'
  root.scale.setScalar(0.01)
  const material = finish(),
    part = assembler(material)
  const pistol = servicePistol(body, part),
    shot = pumpShotgun(body, part),
    vx = assaultRifle(body, part),
    mini = rotaryGun(body, part),
    rail = arcRifle(body, part)
  triggerHand(body, part)
  const supportP = support(pistol.rig, part, false),
    supportS = support(body, part, true)
  const right = jacket(root, part, false),
    left = jacket(root, part, true)
  const fire = gas(body, false),
    plasma = gas(body, false, true),
    haze = gas(root, true)
  const cases = [false, true].map((long) =>
    part(root, ({ tube }) => {
      const r = long ? 0.99 : 0.51,
        l = long ? 5.8 : 2.12
      tube([0, 0, 0], [0, l, 0], r, long ? 0xc02919 : brass, STEEL, 12)
      tube([0, -0.1, 0], [0, l * 0.26, 0], r * 1.065, 0xd9ab62, STEEL, 12)
      tube([0, l, 0], [0, l + 0.013, 0], r * 0.84, black)
    }),
  )
  const shell = part(shot.rig, ({ tube }) => {
    tube([0, 0, 0], [0, 0, -5.51], 0.99, 0xc9271d)
    tube([0, 0, 0.1], [0, 0, -1.15], 1.05, brass)
  })
  const hand = v(),
    elbow = v(),
    origin = v(),
    muzzle = v(),
    spawn = v()
  let since = 5,
    swap = 0,
    previous = 'pistol',
    lit = false,
    phaseWalk = 0,
    wasAlive = true
  let spent = 10,
    previousRecoil = 0,
    beltPhase = 0
  function update({
    time = 0,
    dt = 0.016,
    move = 0,
    sprint = 0,
    aim = 0,
    recoil = 0,
    reload = 0,
    melee = 0,
    flash = 0,
    flashlight = false,
    alive = true,
    aspect = camera.aspect,
    weapon = 'pistol',
    spin = 0,
    charge = 1,
    swayX = 0,
    swayY = 0,
  } = {}) {
    root.visible = !!alive
    if (!alive) {
      wasAlive = false
      return
    }
    const long = weapon === 'shotgun',
      sidearm = weapon === 'pistol',
      rotary = weapon === 'minigun',
      arc = weapon === 'railgun',
      rifle = weapon === 'rifle',
      pose = framing[weapon]
    shot.rig.visible = long
    pistol.rig.visible = sidearm
    supportS.visible = !sidearm
    mini.rig.visible = rotary
    rail.rig.visible = arc
    vx.rig.visible = rifle
    if (weapon !== previous || !wasAlive) {
      previous = weapon
      swap = 0.26
      since = spent = 10
      lit = false
      wasAlive = true
    }
    since += dt
    spent += dt
    const firing = flash > 0.015 || recoil > 0.62
    const fired = firing && (!lit || recoil > previousRecoil + 0.38 || flash > 0.99)
    if (fired) since = 0
    previousRecoil = recoil
    lit = firing
    swap = Math.max(0, swap - dt)
    phaseWalk += dt * (8.8 + 4.3 * sprint)
    const holster = ease(swap / 0.26),
      load = phase(reload, 0, 0.23, 0.76, 1)
    const bash = phase(melee, 0.07, 0.33, 0.43, 0.9),
      draw = phase(melee, 0, 0.14, 0.14, 0.31)
    const hip = 1 - aim,
      run = sprint * hip * (1 - load),
      lean = (long ? 0.48 : 1) * load
    const roll = Math.sin(phaseWalk) * move * hip
    const step = Math.cos(2 * phaseWalk) * move * hip
    const narrow = clamp((aspect - 0.28) / 1.05)
    const mx = (pose.x * hip + (rotary ? 12.5 * aim : 0)) * (0.36 + 0.64 * narrow)
    const kick = clamp(recoil),
      breath = Math.sin(time * 2.14) * (0.18 + 0.82 * hip)
    const bob = roll * (0.75 + run * 0.91),
      lift = step * (0.53 + run * 0.75)
    const cock = long ? phase(since, 0.105, 0.264, 0.304, 0.46) : phase(since, -0.025, 0.04, 0.04, 0.135)
    const sling = phase(reload, 0.79, 0.87, 0.87, 0.98)
    const changing = phase(reload, 0.11, 0.36, 0.5, 0.74)
    const speed = clamp(1 - Math.abs(melee - 0.36) * 6)
    // The complete firearm pivots at the wrist. Sights stay just under the
    // reticle in ADS; the support hand travels with the magazine or pump.
    body.position.set(
      mx + bob + swayX * hip * 1.08 + 2.04 * draw - 11 * bash - 4.9 * run + 1.27 * load,
      -pose.sight * aim -
        pose.y * hip +
        breath * 0.28 +
        lift +
        swayY * hip * 0.75 +
        kick * 0.49 -
        run * 2.91 -
        holster * 13 +
        lean * 2.17 -
        2.31 * draw +
        4.27 * bash -
        sling * 0.61,
      -pose.z -
        hip * 1.55 +
        kick * (rotary ? 1.03 : long || arc ? 4.38 : 2.56) +
        draw * 2.2 -
        bash * (sidearm ? 14.4 : 8) -
        load * 1.84,
    )
    body.rotation.set(
      0.008 +
        hip * pose.angle +
        step * 0.009 +
        swayY * hip * 0.018 +
        breath * 0.006 +
        kick * pose.kick * (rifle || arc ? 1 - 0.58 * aim : 1) -
        holster * 0.42 +
        run * 0.08 +
        draw * 0.21 -
        bash * 0.16 +
        load * (sidearm ? 0.18 : 0.044) +
        sling * 0.09,
      (hip * pose.toe + (rotary ? 0.071 * aim : 0)) * (0.29 + narrow * 0.71) +
        roll * 0.015 -
        swayX * hip * 0.018 +
        0.73 * run +
        0.26 * load +
        0.32 * speed,
      -0.072 * hip -
        0.028 * roll +
        0.021 * swayX * hip -
        0.035 * kick +
        0.42 * run +
        0.33 * draw -
        0.81 * bash +
        (rotary ? 0.44 : long ? -0.75 : -0.74) * load -
        0.17 * holster,
      'YXZ',
    )
    // Recoil is already applied to the camera. Anchor each projected dot
    // on the firing ray when sighted, including during sustained fire.
    if ((rifle || arc) && aim > 0.7) {
      const lock = ease((aim - 0.7) / 0.3) * (1 - holster) * (1 - load) * (1 - bash)
      hand.set(0, 8, arc ? -6 : -4).applyQuaternion(body.quaternion)
      body.position.x -= (body.position.x + hand.x) * lock
      body.position.y -= (body.position.y + hand.y) * lock
    }
    body.updateMatrix()
    shot.pump.position.z = 11.38 * Math.max(cock, sling)
    pistol.slide.position.z = 3.45 * Math.max(cock, sling)
    const insert = phase(reload, 0.18, 0.23, 0.65, 0.77)
    pistol.mag.position.set(-2.75 * insert, -18 * changing, 4.51 * changing)
    const release = phase(reload, 0.09, 0.38, 0.59, 0.86)
    supportP.position.set(-2.65 * release, -13.3 * changing - 2.1 * release, 3.83 * release)
    const feed = Math.sin(clamp((reload - 0.21) / 0.55) * pi * 3) ** 2
    if (long)
      supportS.position.set(-3 * insert, -(2.71 + 4.5 * feed) * insert, shot.pump.position.z + 26.6 * release)
    if (rifle) {
      // Drop the box magazine and bring the hand under the magwell.
      vx.mag.position.set(-2 * insert, -20 * changing, 2.55 * changing)
      supportS.position.set(-3 * release, 1.28 - 9.7 * release - 15 * changing, 4.11 + 19 * release)
    }
    if (rotary) {
      mini.rotor.rotation.z = (mini.rotor.rotation.z - dt * spin * 18) % (2 * pi)
      beltPhase = (beltPhase + dt * spin * 19) % 1
      // Move each linked round along its circular feed path. At the end
      // of a step the next round occupies its predecessor's pose.
      const a = beltPhase * 0.129,
        s = Math.sin(a),
        c = 1 - Math.cos(a)
      mini.belt.rotation.z = a
      mini.belt.position.set(
        10.47 * c - 9.57 * s + 11 * changing,
        -9.57 * c - 10.47 * s - 14 * changing,
        -0.48 * beltPhase,
      )
      supportS.position.set(-11.4, 5.1 + 1.7 * release, 12.48 + 4 * release)
    }
    if (arc) {
      rail.rails.position.z = kick * 3.1
      rail.mag.position.set(-7.7 * changing, -10.6 * changing, 1.41 * changing)
      supportS.position.set(-0.87 - 4 * release - 6.5 * changing, 1.32 - 8.4 * changing, 6.32 + 18.45 * release)
    }
    shell.visible = long && insert > 0.45
    shell.position.set(-3.28 * feed, -5.31 - 5.03 * feed, -5.38 + 2 * feed)
    right(hand.set(2.55, -8.84, 8.02).applyMatrix4(body.matrix), elbow.set(30, -40, 2))
    if (!sidearm) hand.set(-4.43, -6.82, -32.6).add(supportS.position)
    else hand.set(-5.26, -10.38, 5.41).add(supportP.position)
    left(hand.applyMatrix4(body.matrix), elbow.set(rotary ? -34 : -22, rotary ? -32 : -37, sidearm ? -2 : -18))

    const flare = Math.max(flash, clamp(1 - since / 0.064)),
      burst = arc ? plasma : fire
    fire.visible = plasma.visible = false
    material.uniforms.power.value = rotary ? spin : charge * (0.98 + 0.02 * Math.cos(time * 8.61))
    material.uniforms.flashColor.value.setHex(arc ? 0x1fb4e5 : 0x944010)
    material.uniforms.burn.value = flare * (rotary ? 0.21 : rifle ? 0.43 : arc ? 0.55 : 1)
    material.uniforms.torch.value = flashlight ? 1 : 0
    burst.visible = flare > 0
    burst.position.set(0, rotary ? 4 : 0.14, -pose.muzzle)
    burst.scale.setScalar(pose.flame * (0.72 + 0.28 * flare))
    burst.material.opacity = clamp(flare * 1.47) * (rifle ? 1 - aim * 0.72 : rotary ? 0.7 : 1)
    if (fired) {
      burst.material.rotation = time * 42
      muzzle.copy(burst.position).applyMatrix4(body.matrix)
    }
    haze.visible = since < 0.56
    if (haze.visible) {
      haze.position.copy(muzzle)
      haze.position.y += since * 23
      haze.position.x -= since * 6
      haze.scale.setScalar((long ? 18 : 9) + since * 60)
      haze.material.opacity = phase(since, 0, 0.06, 0.09, 0.56) * 0.72
      haze.material.rotation = time * 2
    }
    if ((!arc && !long && fired) || (long && since >= 0.185 && since - dt < 0.185)) {
      spawn.set(rotary ? 7.42 : 2.03, 0.33, sidearm ? -3.91 : -8.91).applyMatrix4(body.matrix)
      spent = 0
    }
    cases[0].visible = !long && !arc && spent < 0.28
    cases[1].visible = long && spent < 0.28
    const ejected = cases[+long]
    if (ejected.visible) {
      ejected.scale.y = rifle || rotary ? 2.1 : 1
      origin.copy(spawn)
      origin.x += spent * 190
      origin.y += spent * (118 - 490 * spent)
      origin.z += spent * 47
      ejected.position.copy(origin)
      ejected.rotation.set(spent * 34, spent * 15, spent * 19 - 0.6)
    }
  }
  update()
  function muzzlePosition(out) {
    return out
      .set(0, previous === 'minigun' ? 4 : 0.14, -framing[previous].muzzle)
      .applyMatrix4(body.matrix)
      .multiplyScalar(0.01)
      .applyMatrix4(camera.matrixWorld)
  }
  return { update, muzzlePosition }
}
