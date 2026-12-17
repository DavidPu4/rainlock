import * as T from 'three'

// World-space slanted rain. The cylinder of visible drops follows the view;
// the modulus wraps at the boundary, keeping nearby droplets in place.
export function weather(scene) {
  const count = 5200,
    rainGeo = new T.BufferGeometry()
  const seeds = new Float32Array(count * 6),
    tip = new Float32Array(count * 2)
  for (let i = 0; i < count; i++) {
    const salt = [Math.random() * 36, Math.random() * 16, Math.random() * 36]
    seeds.set(salt, i * 6)
    seeds.set(salt, i * 6 + 3)
    tip[2 * i + 1] = 1
  }
  rainGeo.setAttribute('position', new T.BufferAttribute(seeds, 3))
  rainGeo.setAttribute('tip', new T.BufferAttribute(tip, 1))
  const uni = { time: { value: 0 }, origin: { value: new T.Vector3() }, strike: { value: 0 } }
  const rain = new T.LineSegments(
    rainGeo,
    new T.ShaderMaterial({
      uniforms: uni,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `
      uniform float time;uniform vec3 origin;attribute float tip;varying float opacity;
      void main(){
        float v=fract(position.x*51.63);
        vec3 p=position+vec3(-3.6,-17.0-v*3.0,1.1)*time;
        vec3 dims=vec3(36.,16.,36.);
        p=mod(p-origin+dims*.5,dims)-dims*.5+origin;
        float dst=length(p-origin);
        opacity=(.08+.18*v)*(1.0-smoothstep(8.,18.,dst))*smoothstep(.9,2.2,dst)*(1.-tip*.78);
        if(p.y<0.)opacity=0.;
        p+=vec3(.12,.6,-.044)*(.55+v)*tip;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader: `varying float opacity;uniform float strike;
      void main(){gl_FragColor=vec4(.60,.80,.94,opacity*(1.+strike));}`,
    }),
  )
  rain.frustumCulled = false
  scene.add(rain)
  const splashes = 430
  const drops = new T.InstancedMesh(
    new T.RingGeometry(0.84, 1, 9).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({
      color: 0x819fae,
      opacity: 0.22,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    splashes,
  )
  drops.frustumCulled = false
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(drops)
  const data = Array.from({ length: splashes }, () => [Math.random() * 20, Math.random() * 20, Math.random()])
  const m = new T.Matrix4()
  function update(t, camera, strike, quality) {
    uni.time.value = t
    uni.origin.value.copy(camera.position)
    uni.strike.value = strike
    rainGeo.setDrawRange(0, [3700, 7500, 10400][quality])
    drops.count = [105, 270, 430][quality]
    for (let i = 0; i < drops.count; i++) {
      const [x, z, r] = data[i],
        u = t * 2.6 + r,
        age = u % 1,
        iteration = Math.floor(u)
      const a = ((x + iteration * 4.291 - camera.position.x + 210) % 20) - 10 + camera.position.x
      const b = ((z + iteration * 9.876 - camera.position.z + 210) % 20) - 10 + camera.position.z
      const size = 0.009 + 0.13 * age
      m.makeScale(size, 1, size)
      m.setPosition(a, (Math.abs(a) > 7 && Math.abs(b) > 6.8 ? 0.13 : 0) + 0.011, b)
      drops.setMatrixAt(i, m)
    }
    drops.instanceMatrix.needsUpdate = true
  }
  return {
    update,
    show(v) {
      rain.visible = drops.visible = v
    },
  }
}
