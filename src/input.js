export const $ = (id) => document.getElementById(id)
export function controls(playing, pause, settings) {
  let keys = new Set(),
    pressed = new Set(),
    pointer = null,
    stick = null,
    ox,
    oy,
    grab = new Map(),
    everLocked = false,
    mouseX = null,
    mouseY = null,
    edgeTurn = 0
  const world = $('world')
  function resetMouse() {
    mouseX = mouseY = null
    edgeTurn = 0
  }
  const input = {
    mx: 0,
    my: 0,
    dx: 0,
    dy: 0,
    fire: false,
    aim: false,
    touch: matchMedia('(pointer: coarse)').matches,
    down: (k) => keys.has(k),
    take: (k) => pressed.delete(k),
    updateLook(dt) {
      if (edgeTurn && !document.pointerLockElement) look(edgeTurn * dt, 0, 2.8)
    },
    clear() {
      resetMouse()
      input.mx = input.my = input.dx = input.dy = 0
      input.fire = input.aim = false
      keys.clear()
      pressed.clear()
      grab.clear()
      pointer = stick = null
      $('stick').firstElementChild.style.transform = ''
      $('aim').classList.remove('on')
    },
    lock() {
      if (input.touch || document.pointerLockElement) return
      try {
        const p = world.requestPointerLock?.()
        // Embedded browsers may block pointer lock. Free look still works below.
        p?.catch(() => {})
      } catch {}
    },
  }
  function touchMode(on) {
    resetMouse()
    input.touch = on
    document.body.classList.toggle('mobile', on)
  }
  touchMode(input.touch)
  document.addEventListener('pointerlockchange', () => {
    resetMouse()
    if (document.pointerLockElement === world) everLocked = true
    else if (everLocked) {
      everLocked = false
      if (playing()) pause()
    }
  })
  document.addEventListener('contextmenu', (e) => {
    if (playing()) e.preventDefault()
  })
  window.addEventListener('blur', () => {
    if (playing()) pause()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing()) pause()
  })
  addEventListener('keydown', (e) => {
    if (!playing()) return
    if (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'Tab') {
      e.preventDefault()
      if (!e.repeat) pause()
      return
    }
    if (['Tab', 'Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault()
    if (!e.repeat) pressed.add(e.code)
    keys.add(e.code)
  })
  addEventListener('keyup', (e) => keys.delete(e.code))
  addEventListener(
    'wheel',
    (e) => {
      if (playing() && Math.abs(e.deltaY) > 3) pressed.add(e.deltaY < 0 ? 'Previous' : 'KeyQ')
    },
    { passive: true },
  )
  function look(dx, dy, f) {
    const scale = settings.sensitivity * f * (input.aim ? 0.6 : 1)
    input.dx += dx * scale
    input.dy += dy * scale
  }
  // Mouse events provide relative motion under pointer lock, and independent
  // down/up events for each button when shooting through the sights.
  addEventListener('mousemove', (e) => {
    if (!playing() || e.sourceCapabilities?.firesTouchEvents) return
    const locked = document.pointerLockElement === world
    if (input.touch && !locked) return
    const x = e.clientX,
      y = e.clientY
    let dx = e.movementX || 0,
      dy = e.movementY || 0
    // Webviews can send positions with zero movement deltas. Only use one
    // source of motion per event so a physical mouse movement counts once.
    if (mouseX !== null && (!locked || (!dx && !dy))) {
      dx = x - mouseX
      dy = y - mouseY
    }
    mouseX = x
    mouseY = y
    look(dx, dy, 0.00225)
    // Without capture, allow continuous turns even at the edge of the window.
    const edge = Math.min(28, innerWidth * 0.035)
    edgeTurn = 0
    if (!locked && e.target === world && x >= 0 && x < innerWidth) {
      if (x < edge) edgeTurn = x / edge - 1
      else if (x > innerWidth - edge) edgeTurn = 1 - (innerWidth - x) / edge
    }
  })
  document.documentElement.addEventListener('mouseleave', () => {
    if (!document.pointerLockElement && !input.touch) {
      resetMouse()
      input.fire = input.aim = false
    }
  })
  addEventListener('mousedown', (e) => {
    if (!playing() || e.target !== world || e.sourceCapabilities?.firesTouchEvents) return
    if (e.button !== 0 && e.button !== 2) return
    e.preventDefault()
    if (input.touch) touchMode(false)
    input.lock()
    if (e.button === 0) {
      input.fire = true
      pressed.add('Shoot')
    } else input.aim = true
  })
  addEventListener('mouseup', (e) => {
    if (input.touch || e.sourceCapabilities?.firesTouchEvents) return
    if (e.button === 0) input.fire = false
    if (e.button === 2) input.aim = false
  })
  function joystick(x, y) {
    let a = x - ox,
      b = y - oy,
      f = Math.max(40, Math.hypot(a, b))
    input.mx = a / f
    input.my = b / f
    $('stick').firstElementChild.style.transform = 'translate(' + input.mx * 31 + 'px,' + input.my * 31 + 'px)'
  }
  const codes = { swapGun: 'KeyQ', reload: 'KeyR', heal: 'KeyG', light: 'KeyF', action: 'KeyE', bash: 'KeyV' }
  addEventListener(
    'pointerdown',
    (e) => {
      if (!playing()) {
        // On a touchscreen laptop the primary pointer can be coarse even
        // when the player starts or resumes with a mouse.
        if (e.target.closest('#start, #duel, [data-go="new"], [data-go="resume"]'))
          touchMode(e.pointerType !== 'mouse')
        return
      }
      const btn = e.target.closest('.touch')
      if (e.target !== world && !btn) return
      if (e.pointerType === 'mouse' && !btn) return
      e.preventDefault()
      const id = e.pointerId
      if (e.pointerType !== 'mouse') touchMode(true)
      if (btn) {
        if (btn.id === 'aim') {
          input.aim = !input.aim
          btn.classList.toggle('on', input.aim)
        } else if (btn.id === 'fire') {
          input.fire = true
          pressed.add('Shoot')
          grab.set(id, { x: e.clientX, y: e.clientY, fire: true })
        } else pressed.add(codes[btn.id])
      } else if (e.clientX < innerWidth * 0.4 && stick == null) {
        stick = id
        ox = e.clientX
        oy = e.clientY
        joystick(ox, oy)
      } else if (pointer == null) {
        pointer = id
        grab.set(id, { x: e.clientX, y: e.clientY })
      }
      e.target.setPointerCapture?.(id)
    },
    { passive: false },
  )
  addEventListener('pointermove', (e) => {
    if (!playing() || e.pointerType === 'mouse') return
    const id = e.pointerId,
      p = grab.get(id)
    if (stick === id) joystick(e.clientX, e.clientY)
    if (p) {
      look(e.clientX - p.x, e.clientY - p.y, 3.15 / Math.max(460, Math.min(800, innerWidth)))
      p.x = e.clientX
      p.y = e.clientY
    }
  })
  function release(e) {
    const id = e.pointerId
    if (grab.get(id)?.fire) input.fire = false
    if (pointer === id) pointer = null
    if (stick === id) {
      stick = null
      joystick(ox, oy)
    }
    grab.delete(id)
  }
  addEventListener('pointerup', release)
  addEventListener('pointercancel', release)
  return input
}
