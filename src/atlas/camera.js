import { perspective } from './perspective.js'
import { softwareFlight } from './software.js'
import { project, tour, flight, clamp, dataPath, nearestTo, distance } from './geo.js'
import { drawMap, drawTraffic, pick, storeTiles } from './draw.js'

export function createAtlas(root, meta, api, events, initial) {
  const abort = new AbortController()
  const el = root.querySelector('.terrain'),
    layers = ['terrain', 'cars', 'blocks'].map((s) => root.querySelector('.' + s).getContext('2d'))
  const radar = root.querySelector('.radar i')
  const arrow = root.querySelector('.bearing svg')
  const quiet = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const last = tour.length - 1
  let width,
    height,
    goal = 0,
    at = 0,
    guided = true,
    playing = false,
    dirty = true,
    frame = null,
    current = flight(0),
    target = { ...current },
    time = 0,
    lastClock = 0,
    drawn = 0,
    lastUI = -1,
    wasMoving = false,
    down = null,
    request
  const space = root.querySelector('.flight-scene')
  const poster = root.querySelector('.flight-poster')
  const prefetch = new Image()
  poster.addEventListener(
    'load',
    () => {
      dirty = true
    },
    { signal: abort.signal },
  )
  poster.addEventListener(
    'error',
    () => {
      dirty = true
    },
    { signal: abort.signal },
  )
  const mark = () => {
    dirty = true
  }
  let live = null,
    active3d = false
  function dropGraphics() {
    live?.dispose()
    live = null
    space.style.opacity = '0'
    dirty = true
  }
  let snapTimer
  function settle(direction) {
    clearTimeout(snapTimer)
    if (!guided || playing) return
    const from = goal
    snapTimer = setTimeout(() => {
      if (
        guided &&
        !playing &&
        goal === from &&
        Math.abs(goal - Math.round(goal)) < 0.18 &&
        (Math.round(goal) - goal) * direction > 0
      )
        jump(Math.round(goal))
    }, 245)
  }
  const gl = space.getContext('webgl2', {
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  if (gl) {
    import('./scene.js')
      .then((mod) => {
        if (abort.signal.aborted) return
        return mod.createCity(space, gl, mark)
      })
      .then((view) => {
        if (abort.signal.aborted) {
          view?.dispose()
          return
        }
        live = view
        dirty = true
      })
      .catch(dropGraphics)
    space.addEventListener('webglcontextlost', dropGraphics, { signal: abort.signal })
  }
  const pointers = new Map()
  const cache = storeTiles(meta, () => (dirty = true), abort.signal, events.error)
  let overview, large, earth, surroundings
  const context = new Image()
  context.decoding = 'async'
  context.fetchPriority = 'low'
  context.onload = () => {
    if (abort.signal.aborted) return
    surroundings = context
    dirty = true
  }
  context.src = dataPath + 'context.webp'
  function loadImagery() {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => {
      if (abort.signal.aborted) return
      earth = image
      events.imagery('ready')
      dirty = true
    }
    image.onerror = () => {
      if (!abort.signal.aborted) events.imagery('error')
    }
    image.src = dataPath + 'earth.webp'
  }
  loadImagery()
  for (const size of ['preview', 'overview']) {
    const img = new Image()
    img.onload = () => {
      if (!large) {
        overview = img
        large = size === 'overview'
        dirty = true
      }
    }
    img.src = dataPath + size + '.webp'
  }
  function resize() {
    width = el.clientWidth
    height = el.clientHeight
    const ratio = clamp(Math.min(devicePixelRatio, 2100 / width), 1, 1.6)
    for (const c of layers) {
      c.canvas.width = width * ratio
      c.canvas.height = height * ratio
      c.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    dirty = true
  }
  const observer = new ResizeObserver(resize)
  observer.observe(el)
  resize()
  const within = (obj) => ({
    ...obj,
    x: clamp(obj.x, -18100, 31850),
    z: clamp(obj.z, -14600, 17800),
    span: clamp(obj.span, 82, 96000),
    pitch: clamp(obj.pitch, 0.15, Math.PI / 2),
  })
  function resetPlay(value = false) {
    playing = value
    events.play(value)
  }
  function manual(clear = false) {
    if (guided) target = { ...current }
    if (playing) resetPlay()
    guided = false
    dirty = true
    if (clear) events.select(null)
  }
  function jump(n, instant = false, keep = false) {
    if (!keep && playing) resetPlay()
    events.select(null)
    goal = clamp(n, 0, last)
    if (!guided || instant || Math.abs(at - goal) > 2.1) at = goal
    guided = true
    dirty = true
    if (instant || quiet) {
      at = goal
      current = flight(at)
    }
  }
  function aim(item, instant = false) {
    // Named landmarks use their carefully framed camera even from index results.
    const stop = {
      'Kenyatta International Convention Centre': 0,
      'Britam Tower': 3,
      'Prism Tower': 4,
      'Times Tower': 41,
    }[item.name]
    if (
      Number.isInteger(stop) &&
      item.kind !== 'District' &&
      distance(item, tour[stop]) < 90 &&
      !item.id?.toString().startsWith('model')
    ) {
      jump(stop, true)
      return
    }
    if (item.i != null) {
      jump(item.i, instant)
      return
    }
    manual()
    events.select(item)
    target = within({
      ...current,
      x: item.x,
      z: item.z,
      span:
        item.span ||
        (item.kind === 'Building' || item.kind === 'Construction'
          ? clamp(Math.abs(item.h || 35) * 2.35, 125, 515)
          : item.kind === 'Road'
            ? 425
            : 535),
      pitch: item.pitch || (Math.abs(item.h || 0) > 70 ? 0.3 : 0.435),
      elevation: Math.max(10, Math.abs(item.h || 0) * 0.5),
      yaw: item.yaw ?? current.yaw,
    })
    if (instant || quiet) current = { ...target }
  }
  function wide() {
    manual(true)
    target = {
      x: 6850,
      z: 1550,
      yaw: 0,
      pitch: Math.PI / 2,
      elevation: 0,
      span: Math.max(54000 / width, 44500 / height) * Math.min(width * 1.52, height * 1.72) * 1.15,
    }
  }
  function groundModel(a) {
    return a.span < 2100 ? perspective(a, width, height) : project(a, width, height)
  }
  function slideCamera(a, dx, dy) {
    const p = groundModel(a),
      base = p.ground(p.cx, p.cy),
      pt = p.ground(p.cx + dx, p.cy + dy)
    return within({ ...a, x: a.x + pt.x - base.x, z: a.z + pt.z - base.z })
  }
  function zoom(factor, a = width / 2, b = height * 0.54) {
    manual()
    const before = groundModel(target).ground(a, b)
    target = within({ ...target, span: target.span * factor })
    if (target.span < 2100 && target.pitch > 1.3) target.pitch = 0.49
    if (target.span > 2100 && target.pitch < 0.6) target.pitch = 0.84
    if (target.span < 2100 || current.span < 2100) return
    const after = groundModel(target).ground(a, b)
    target = within({ ...target, x: target.x + before.x - after.x, z: target.z + before.z - after.z })
  }
  function rotate(angle) {
    manual()
    target.yaw += angle
  }
  function tilt() {
    manual()
    if (target.span >= 2100) {
      target.span = 520
      target.pitch = 0.34
      target.elevation = 24
    } else target.pitch = target.pitch > 0.95 ? 0.25 : target.pitch > 0.5 ? 1.14 : 0.63
  }
  function moveBy(dx, dy) {
    manual(true)
    target = slideCamera(target, dx, dy)
  }
  function toggle() {
    if (guided) manual(true)
    else jump(nearestTo(current).i)
  }
  function step(d) {
    const i = guided ? Math.round(goal) : nearestTo(current).i
    jump((i + d + tour.length) % tour.length)
  }
  function play() {
    if (playing) return resetPlay()
    if (!guided) jump(nearestTo(current).i)
    else if (goal >= last) jump(0, true)
    resetPlay(true)
  }
  function wheel(e) {
    if (events.ui().blocked || e.ctrlKey || e.metaKey || e.target.closest('.suggestions,.searchbox'))
      return
    e.preventDefault()
    const d = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? height : 1)
    if (guided) {
      jump(goal + d / Math.max(580, height * 1.05))
      settle(d)
    } else zoom(Math.exp(clamp(d * 0.00165, -0.6, 0.6)), e.clientX, e.clientY)
  }
  function key(e) {
    if (
      events.ui().blocked ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target.closest('input,select,textarea')
    )
      return
    const fn = {
      ArrowLeft: () => (guided ? step(-1) : moveBy(-110, 0)),
      ArrowRight: () => (guided ? step(1) : moveBy(110, 0)),
      ArrowUp: () => (guided ? step(-1) : moveBy(0, -100)),
      ArrowDown: () => (guided ? step(1) : moveBy(0, 100)),
      PageDown: () => step(1),
      PageUp: () => step(-1),
      Home: () => jump(0),
      End: () => jump(last),
      a: () => rotate(-0.35),
      d: () => rotate(0.35),
      t: tilt,
      '+': () => zoom(0.65),
      '=': () => zoom(0.65),
      '-': () => zoom(1.55),
      Escape: () => (events.ui().selected ? events.select(null) : wide()),
    }[e.key]
    if (fn) {
      e.preventDefault()
      fn()
      dirty = true
    }
  }
  function pair() {
    const [a, b] = pointers.values()
    return { r: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), theta: Math.atan2(b.y - a.y, b.x - a.x) }
  }
  function start(e) {
    if (e.button !== 0 && e.button !== 2) return
    el.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (playing) resetPlay()
    if (pointers.size === 1)
      down = {
        x: e.clientX,
        y: e.clientY,
        camera: { ...current },
        start: goal,
        orbit: e.button === 2 || e.shiftKey,
        swipe: guided && e.pointerType === 'touch',
        moved: false,
      }
    else if (pointers.size === 2) {
      manual()
      down = { ...pair(), camera: { ...current }, moved: true }
    }
  }
  function move(e) {
    if (!down || !pointers.has(e.pointerId)) return
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const a = down.camera
    if (pointers.size > 1 && down.r) {
      const b = pair()
      target = within({
        ...a,
        span: (a.span * down.r) / b.r,
        yaw: a.yaw + Math.atan2(Math.sin(b.theta - down.theta), Math.cos(b.theta - down.theta)),
      })
    } else if (down.x != null) {
      const dx = e.clientX - down.x,
        dy = e.clientY - down.y
      if (!down.moved && Math.hypot(dx, dy) < 5) return
      if (!down.moved) down.swipe = down.swipe && Math.abs(dy) > Math.abs(dx)
      down.moved = true
      if (down.swipe) {
        jump(down.start - dy / (height * 0.58))
        return
      }
      if (guided && !down.swipe && Math.abs(dx) > Math.abs(dy) * 1.2) down.orbit = true
      manual(!down.orbit)
      if (down.orbit) target = within({ ...a, yaw: a.yaw + dx / 145, pitch: a.pitch - dy / 365 })
      else {
        target = slideCamera(a, -dx, -dy)
      }
    }
    dirty = true
  }
  function end(e) {
    if (e.type === 'pointerup' && down && !down.moved && frame) {
      const pt = frame.p.ground(e.clientX, e.clientY)
      if (events.ui().sites && frame.p.k < 0.45 && events.ui().siteList.length) {
        const site = nearestTo(pt, events.ui().siteList)
        if (distance(site, pt) * frame.p.k < 13) {
          aim(site)
          down = null
          pointers.clear()
          return
        }
      }
      const item = frame.hit ? frame.hit(e.clientX, e.clientY) : pick(frame, e.clientX, e.clientY)
      if (item) aim(item)
      else if (frame.p.k < 0.25) {
        const nearest = nearestTo(pt)
        if (distance(nearest, pt) * frame.p.k < 28) jump(nearest.i)
        else aim({ ...pt, name: nearest.name + ' area', kind: 'Map point', span: 525 })
      } else {
        manual(true)
        events.select({ ...pt, name: 'Map point', kind: 'Location' })
      }
    }
    if (down?.swipe) settle(goal - down.start)
    pointers.delete(e.pointerId)
    down = null
  }
  const listen = (node, name, handler, passive = false) =>
    node.addEventListener(name, handler, { signal: abort.signal, passive })
  listen(el, 'contextmenu', (e) => e.preventDefault())
  listen(el, 'pointerdown', start)
  listen(el, 'pointermove', move)
  listen(el, 'pointerup', end)
  listen(el, 'pointercancel', end)
  listen(root.parentElement, 'wheel', wheel)
  listen(window, 'keydown', key)
  function uiUpdate(p) {
    const district = guided ? tour[Math.round(at)] : nearestTo(current)
    const full = !guided && p.k < 0.05
    events.change({
      guided,
      district,
      full,
      x: current.x,
      z: current.z,
      index: Math.round(at),
      loading: cache.loading(),
      span: current.span,
      scene: !!p.perspective,
    })
    const progress = root.querySelector('.route-range')
    if (progress) {
      progress.value = String(at)
      progress.style.setProperty('--value', (at / last) * 100 + '%')
    }
    arrow.style.transform = 'rotate(' + current.yaw + 'rad)'
    radar.style.left = (current.x + 20000) / 540 + '%'
    radar.style.top = (current.z + 16000) / 360 + '%'
    const used = []
    for (const pin of root.querySelectorAll('[data-x]')) {
      const [x, y] = p.screen(+pin.dataset.x, +pin.dataset.z, +(pin.dataset.h || 0))
      const focus = pin.classList.contains('focus-pin')
      if (
        p.perspective &&
        !focus &&
        (p.depth(+pin.dataset.x, +pin.dataset.z) < 20 ||
          Math.hypot(+pin.dataset.x - p.x, +pin.dataset.z - p.z) > Math.max(850, p.radius * 1.85))
      ) {
        pin.hidden = true
        continue
      }
      const compact = p.k < 0.085
      pin.classList.toggle('compact', compact && !focus)
      const obscuresLabel =
        compact &&
        frame.textBoxes.some(([a, b, w, h]) => Math.abs(x - a) < w - 2 && Math.abs(y + 12 - b) < h)
      const hide =
        !focus &&
        (obscuresLabel ||
          (x < (width < 781 ? width - 45 : 480) && y > height - (width < 781 ? 232 : 295)) ||
          x < 47 ||
          x > width - 54 ||
          y < (width < 781 ? 236 : 202) ||
          y > height - 130 ||
          used.some(
            ([a, b]) => Math.abs(x - a) < (compact ? 23 : 107) && Math.abs(y - b) < (compact ? 21 : 52),
          ))
      if (!hide) {
        pin.style.transform =
          'translate3d(' + x + 'px,' + (y + (compact && !focus ? 18 : 0)) + 'px,0) translate(-50%,-100%)'
        used.push([x, y])
      }
      pin.hidden = hide
    }
  }
  function loop(t) {
    request = requestAnimationFrame(loop)
    const dt = clamp(t - lastClock, 1, 110)
    lastClock = t
    const ui = events.ui()
    if (document.hidden || ui.blocked) return
    if (playing) {
      goal = clamp(goal + dt / 5600, 0, last)
      if (goal >= last) resetPlay()
    }
    const factor = quiet ? 1 : 1 - Math.exp(-dt / (down ? 40 : guided ? 102 : 134))
    if (guided) {
      at = Math.abs(goal - at) < 0.0003 || quiet ? goal : at + (goal - at) * factor
      target = flight(at)
    }
    let moving = guided && Math.abs(goal - at) > 0.0003
    for (const key of ['x', 'z', 'yaw', 'pitch', 'span', 'elevation']) {
      let delta = target[key] - current[key]
      if (key === 'yaw') delta = Math.atan2(Math.sin(delta), Math.cos(delta))
      const epsilon = key === 'pitch' || key === 'yaw' ? 0.0001 : target.span / 14000
      if (Math.abs(delta) > epsilon) moving = true
      current[key] += Math.abs(delta) < epsilon || quiet || guided ? delta : delta * factor
    }
    const repaint = !frame || dirty || moving || wasMoving
    const city = current.span < 2100
    if (!ui.paused && !quiet) time += dt * 0.001
    if (!repaint && (quiet || t - drawn < 47 || (!(city && live) && !frame.vehicles.length))) return
    dirty = false
    const p = repaint ? groundModel(current) : frame.p
    if (city && (repaint || live)) {
      const tiles = repaint ? cache.get(p) : []
      // Detailed tower views also appear on hardware without WebGL.
      const nearest = tour[Math.round(at)]
      const fixed = guided && !live && !ui.sites && ui.aerial
      const mix = fixed ? clamp(1 - Math.abs(at - nearest.i) * 7.5, 0, 1) : 0
      if (fixed) {
        const src = './districts/' + nearest.i + '.webp'
        if (poster.getAttribute('src') !== src) poster.src = src
      }
      const detailed = poster.complete && poster.naturalWidth > 0 && fixed
      poster.style.opacity = detailed ? String(mix) : '0'
      if (live) {
        try {
          frame = live.draw(p, tiles, ui, earth, time, repaint)
          space.style.opacity = '1'
        } catch {
          dropGraphics()
          return
        }
      } else if (detailed && mix === 1) {
        // No need to redraw thousands of hidden polygons as each tile arrives.
        // Build the selection buffer only when the user clicks on the image.
        frame = {
          p,
          textBoxes: [],
          vehicles: [],
          hit: (x, y) => {
            const visible = softwareFlight(layers[0], layers[2], p, tiles, earth || overview, ui, false)
            return pick(visible, x, y)
          },
        }
      } else {
        frame = softwareFlight(
          layers[0],
          layers[2],
          p,
          tiles,
          ui.aerial && earth ? earth : overview,
          ui,
          moving,
        )
      }
      if (mix === 1 && nearest.i !== last) {
        const nextURL = './districts/' + (nearest.i + 1) + '.webp'
        if (prefetch.getAttribute('src') !== nextURL) prefetch.src = nextURL
      }
    } else if (!city && repaint) {
      space.style.opacity = '0'
      poster.style.opacity = '0'
      const photoBase = !!(ui.aerial && earth)
      frame = drawMap(
        layers[0],
        layers[2],
        p,
        meta,
        cache,
        photoBase ? earth : overview,
        { ...ui, photoBase, surroundings },
        moving,
      )
    }
    if (repaint && (!moving || t - lastUI > 48 || city !== active3d)) {
      uiUpdate(p)
      lastUI = t
    }
    active3d = city
    if (!city || !live) drawTraffic(layers[1], frame, time)
    drawn = t
    wasMoving = moving
  }
  api.current = {
    step,
    play,
    jump,
    zoom,
    tilt,
    rotate,
    wide,
    dive() {
      manual(true)
      target = within({ ...current, span: 385, pitch: 0.31, elevation: 28 })
    },
    toggle,
    aim,
    manual,
    refresh() {
      dirty = true
    },
    north() {
      manual()
      target.yaw = 0
    },
    retry: cache.retry,
    retryImagery: loadImagery,
    position: () => ({ ...current }),
    overview: (x, z) =>
      aim({ x, z, kind: 'Map point', name: nearestTo({ x, z }).name + ' area', span: 475 }),
  }
  if (initial) aim(initial, true)
  request = requestAnimationFrame(loop)
  return () => {
    api.current = null
    clearTimeout(snapTimer)
    abort.abort()
    dropGraphics()
    cancelAnimationFrame(request)
    observer.disconnect()
  }
}
