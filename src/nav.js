// The sidewalks, fences and street props share one collision map with the pursuers.
export class Streets {
  constructor() {
    this.rects = []
    this.field = new Int16Array(96 * 96)
    this.open = new Uint8Array(this.field.length)
    this.queue = new Int16Array(this.field.length)
    this.origin = -1
    this.add(0, 37, 23, 2, 30)
    this.add(0, -45, 23, 2, 30)
    this.add(43, 0, 2, 19, 30)
    this.add(-43, 0, 2, 19, 30)
    for (const x of [-31, 31]) for (const z of [-30, 30]) this.add(x, z, 40, 42, 45)
  }
  add(x, z, w, d, h = 1.55) {
    this.rects.push([x - w * 0.5, z - d * 0.5, x + w * 0.5, z + d * 0.5, h])
  }
  can(x, z, r = 0.39) {
    if (Math.abs(x) > 42 || z > 36 || z < -44) return false
    for (const a of this.rects) if (x > a[0] - r && x < a[2] + r && z > a[1] - r && z < a[3] + r) return false
    return true
  }
  slide(pos, dx, dz, r = 0.36) {
    if (this.can(pos.x + dx, pos.z, r)) pos.x += dx
    if (this.can(pos.x, pos.z + dz, r)) pos.z += dz
  }
  // Slab intersections. Parameter t measures distance along a normalized ray.
  hit(x, y, z, dx, dy, dz, limit) {
    let rx = 1 / (dx || 1e-7),
      rz = 1 / (dz || 1e-7),
      ry = 1 / (dy || 1e-7)
    let t = dy < 0 ? Math.min(limit, -y / dy) : limit
    for (const [l, f, r, b, h] of this.rects) {
      const a = (l - x) * rx,
        c = (r - x) * rx,
        p = (f - z) * rz,
        q = (b - z) * rz,
        bottom = -y * ry,
        top = (h - y) * ry
      const near = Math.max(Math.min(a, c), Math.min(p, q), Math.min(bottom, top), 0)
      if (near < t && near <= Math.min(Math.max(a, c), Math.max(p, q), Math.max(bottom, top))) t = near
    }
    return t
  }
  line(x, z, x1, z1, r = 0.24) {
    const rx = 1 / (x1 - x || 1e-7),
      rz = 1 / (z1 - z || 1e-7)
    for (const a of this.rects) {
      const l = (a[0] - r - x) * rx,
        b = (a[2] + r - x) * rx,
        f = (a[1] - r - z) * rz,
        e = (a[3] + r - z) * rz
      if (Math.max(Math.min(l, b), Math.min(f, e), 0) < Math.min(Math.max(l, b), Math.max(f, e), 1))
        return false
    }
    return true
  }
  index(x, z) {
    return (Math.round(z) + 48) * 96 + Math.round(x) + 48
  }
  build(clearance = 0.43) {
    for (let i = 0; i < this.open.length; i++)
      this.open[i] = +this.can((i % 96) - 48, Math.floor(i / 96) - 48, clearance)
  }
  rebuild(pos) {
    let n = this.index(pos.x, pos.z)
    if (!this.open[n]) {
      let best = 1e5
      for (let dx = -2; dx <= 2; dx++)
        for (let dz = -2; dz <= 2; dz++) {
          let i = this.index(pos.x + dx, pos.z + dz),
            d = ((i % 96) - 48 - pos.x) ** 2 + (Math.floor(i / 96) - 48 - pos.z) ** 2
          if (this.open[i] && d < best) {
            best = d
            n = i
          }
        }
    }
    if (this.origin === n) return
    this.origin = n
    this.field.fill(30000)
    this.field[n] = 0
    let head = 0,
      tail = 1
    this.queue[0] = n
    const steps = [1, -1, 96, -96]
    while (head < tail) {
      const i = this.queue[head++]
      for (const s of steps) {
        const next = i + s
        if (this.open[next] && this.field[next] === 30000) {
          this.field[next] = this.field[i] + 1
          this.queue[tail++] = next
        }
      }
    }
  }
  // Choose a visible waypoint on the shared distance field, cutting safe corners.
  steer(p, target, out, radius = 0.31) {
    if (this.line(p.x, p.z, target.x, target.z, radius)) return out.set(target.x - p.x, 0, target.z - p.z)
    const cell = this.index(p.x, p.z)
    let best = Infinity,
      sx = 0,
      sz = 0
    for (let dx = -2; dx <= 2; dx++)
      for (let dz = -2; dz <= 2; dz++) {
        let n = cell + dx + 96 * dz
        const x = (n % 96) - 48,
          z = Math.floor(n / 96) - 48
        const score = this.field[n] + 0.32 * Math.hypot(x - p.x, z - p.z)
        if (score >= best || this.field[n] >= 30000 || !this.line(p.x, p.z, x, z, radius)) continue
        best = score
        sx = x - p.x
        sz = z - p.z
      }
    return out.set(sx, 0, sz)
  }
}
