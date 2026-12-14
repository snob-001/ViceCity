import { orbitStep } from './city/viewpoints'
import { focusBuilding } from './city/picking'
import React, { useEffect, useLayoutEffect, useRef } from 'react'
import { gsap } from 'gsap'
import { createRoadOverlay } from './city/roadOverlay'
import { landmarks, makeCamera, pose, projectPoint, setView, views } from './city/cameras'

const tau = Math.PI * 2
const closestAngle = (a, b) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a))
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n))
import { reduced } from './motion'
const frame = (stop, a) => './views/' + stop + (a ? '-' + a : '') + '.webp'

// A single controller owns the camera. GSAP interpolates between stops, while
// pointer input changes its orbit. React only updates the surrounding interface.
export default function Tour({ api, index, active, paused, onMove, onOpen, onInspect, onMode, needle }) {
  const container = useRef(),
    canvas = useRef(),
    still = useRef(),
    labels = useRef([]),
    overlay = useRef(),
    flightLayer = useRef()
  const props = useRef({})
  props.current = { onMove, onOpen, onInspect, onMode, active, paused }
  useLayoutEffect(() => {
    const host = container.current,
      surface = canvas.current,
      backup = still.current
    const camera = makeCamera(),
      p = pose(views[index])
    let current = index,
      focus = null,
      w = innerWidth,
      h = innerHeight,
      ratio = 1,
      live = null,
      destroyed = false,
      raf = 0
    let flying = null,
      orbit = null,
      zoom = 1,
      baseZoom = 1,
      initDist = 0,
      ready = false,
      dirty = true
    let elapsed = 0,
      last = 0,
      degree = 0,
      source = '',
      loading = '',
      drag = null,
      goal = { ...p },
      previews = {}
    let drawRoad,
      clip = null,
      roadFrame = 0
    const points = new Map()
    const refresh = () => {
      dirty = true
    }
    function resize() {
      w = host.clientWidth || innerWidth
      h = host.clientHeight || innerHeight
      ratio = Math.min(1.65, devicePixelRatio, Math.sqrt(2800000 / (w * h)))
      live?.resize(w, h, ratio)
      refresh()
    }
    const watch = new ResizeObserver(resize)
    watch.observe(host)
    resize()

    function stopFlight() {
      if (!clip) return
      const old = clip
      clip = null
      old.pause()
      old.remove()
      refresh()
    }
    function useFlight(from, to) {
      if (
        !(
          (from === 0 && to > 0 && to <= 5) ||
          (from < 5 && to < 5 && [1, 4].includes(Math.abs(from - to)))
        )
      )
        return
      const video = document.createElement('video')
      if (!video.canPlayType('video/mp4')) return
      clip = video
      video.muted = true
      video.playsInline = true
      video.onended = video.onerror = () => {
        if (clip === video) stopFlight()
      }
      video.onplaying = () => {
        if (clip !== video) return
        video.className = 'playing'
        refresh()
      }
      video.src = './flights/' + from + '-' + to + '.mp4'
      flightLayer.current.appendChild(video)
      video.play().catch(() => {
        if (clip === video) stopFlight()
      })
      setTimeout(() => {
        if (clip === video) stopFlight()
      }, 2600)
    }
    function fallbackView() {
      const step = orbitStep(current)
      const angle =
        (((Math.round(((p.yaw - views[current].yaw) / tau) * (360 / step)) * step) % 360) + 360) % 360
      const name = frame(current, angle)
      if (name === source) loading = source
      if (name !== source && name !== loading) {
        loading = name
        const pic = new Image()
        pic.onload = () => {
          if (destroyed || name !== loading || live) return
          const next = pic.cloneNode()
          next.alt = ''
          if (backup.children.length > 2) backup.firstChild.remove()
          backup.appendChild(next)
          gsap.fromTo(
            next,
            { opacity: 0, scale: degree === angle ? 1.06 : 1 },
            {
              opacity: 1,
              scale: 1,
              duration: reduced() ? 0 : degree === angle ? 0.49 : step === 5 ? 0.085 : 0.115,
              onComplete: () => {
                while (next.previousSibling) next.previousSibling.remove()
              },
            },
          )
          degree = angle
          source = name
          refresh()
        }
        pic.src = name
        if (angle !== 0) {
          for (const i of [-step, step]) {
            const f = frame(current, (angle + i + 360) % 360)
            if (!previews[f]) {
              const peek = new Image()
              peek.src = f
              previews[f] = true
            }
          }
        }
      }
      const z = Math.max(1, zoom)
      overlay.current.style.transform = backup.style.transform = 'scale(' + z + ')'
      const a = pose(views[current])
      a.yaw += (degree * tau) / 360
      setView(camera, a, 1.6)
    }

    function updateMarkers() {
      const placed = []
      const mobile = w < 660
      for (let i = 0; i < landmarks.length; i++) {
        const el = labels.current[i],
          spot = landmarks[i]
        const projection = projectPoint(camera, spot.point)
        const native = live ? 1 : Math.max(1, zoom)
        const x = w * 0.5 + (projection.x - 0.5) * (live ? w : Math.max(w, h * 1.6)) * native
        const y = h * 0.5 + (projection.y - 0.5) * (live ? h : Math.max(h, w / 1.6)) * native
        const half = spot.name === 'KICC' ? 40 : mobile ? 58 : 76
        const top = mobile ? 143 : 80
        const line = spot.id === 1 ? 42 : spot.id === 3 ? 31 : 36
        const visible =
          projection.visible &&
          !clip &&
          !flying &&
          (focus || current !== spot.id) &&
          !(current === 6 && spot.id === 1) &&
          x > half + 6 &&
          x < w - half - 9 &&
          y > top + line + 36 &&
          y < h - 168 &&
          !(x > w - half - 70 && y > h * 0.48 - 72 && y < h * 0.48 + 149) &&
          (current === 0 || y > h * 0.18) &&
          !placed.some(([a, b, bw]) => Math.abs(a - x) < half + bw && Math.abs(b - y) < 74)
        el.hidden = !visible
        if (!visible) continue
        placed.push([x, y, half])
        el.style.left = x + 'px'
        el.style.top = y + 'px'
        el.style.setProperty('--stem', line + 'px')
      }
      if (needle.current) needle.current.style.transform = 'rotate(' + (-p.yaw * 360) / tau + 'deg)'
    }
    function draw(now) {
      raf = requestAnimationFrame(draw)
      const nativeAngle = degree === 0 && !clip
      const playing = (live || (drawRoad && nativeAngle)) && !props.current.paused && props.current.active
      if (!live && !dirty && now - roadFrame < 35) return
      if (!props.current.active || document.hidden) {
        last = now
        return
      }
      if (!dirty && !playing) {
        last = now
        return
      }
      if (playing && last) elapsed += Math.min(0.08, (now - last) * 0.001)
      last = now
      if (live) {
        setView(camera, p, w / h)
        live.draw(camera, elapsed)
        if (!ready) {
          ready = true
          surface.classList.add('ready')
          props.current.onMode('live')
        }
      } else {
        if (dirty) fallbackView()
        overlay.current.style.opacity = degree === 0 && drawRoad ? '1' : '0'
        if (drawRoad && degree === 0) {
          drawRoad(current, elapsed, camera)
          roadFrame = now
        }
      }
      if (dirty) updateMarkers()
      dirty = false
    }
    function fail() {
      if (destroyed) return
      if (focus) {
        focus = null
        props.current.onInspect(null)
        move(current)
      }
      live?.dispose()
      live = null
      surface.classList.remove('ready')
      drawRoad = createRoadOverlay(overlay.current, refresh)
      props.current.onMode('stills')
      refresh()
    }
    const lost = (e) => {
      e.preventDefault()
      fail()
    }
    surface.addEventListener('webglcontextlost', lost)
    async function start() {
      try {
        const context = surface.getContext('webgl2', {
          antialias: true,
          alpha: false,
          powerPreference: 'high-performance',
        })
        if (!context) {
          fail()
          return
        }
        const { makeRenderer } = await import('./city/engine')
        const engine = await makeRenderer(surface, context)
        if (destroyed) {
          engine.dispose()
          return
        }
        live = engine
        resize()
      } catch (error) {
        console.warn('Switching to pre-rendered views.', error)
        fail()
      }
    }

    function move(id, building = null) {
      focus = building
      props.current.onInspect(focus)
      orbit?.kill()
      flying?.kill()
      const allowClip = !live && !reduced() && !clip && degree === 0 && zoom === 1
      stopFlight()
      if (allowClip) useFlight(current, id)
      current = id
      const target = pose(focus || views[current])
      target.yaw = closestAngle(p.yaw, target.yaw)
      zoom = 1
      goal = { ...target }
      if (!live || reduced()) {
        Object.assign(p, target)
        flying = null
        refresh()
        return
      }
      const from = { ...p },
        flight = { step: 0 }
      const length = Math.hypot(target.x - p.x, target.z - p.z)
      const lift = Math.min(265, length * 0.46)
      const duration = length > 30 ? 1.52 : 0.94
      flying = gsap.to(flight, {
        step: 1,
        duration,
        ease: 'power2.inOut',
        onUpdate: () => {
          const t = flight.step
          for (const key of Object.keys(target)) p[key] = from[key] + (target[key] - from[key]) * t
          p.y += lift * Math.sin(t * Math.PI)
          p.pitch += Math.min(0.19, length * 0.001) * Math.sin(t * Math.PI)
          refresh()
        },
        onComplete: () => {
          flying = null
          refresh()
        },
      })
      refresh()
    }
    function adjust(dx, dy, z = zoom) {
      if (flying) return
      stopFlight()
      goal.yaw -= (dx * tau) / Math.max(670, w * 1.17)
      goal.pitch = clamp(goal.pitch + dy * 0.0035, 0.055, 1.17)
      zoom = clamp(z, live ? 0.7 : 1, live ? 2.05 : 2.45)
      goal.fov = (focus || views[current]).fov / zoom
      orbit?.kill()
      orbit = gsap.to(p, {
        yaw: goal.yaw,
        pitch: goal.pitch,
        fov: goal.fov,
        duration: reduced() ? 0 : 0.28,
        ease: 'power3.out',
        onUpdate: refresh,
      })
    }
    api.current = {
      move,
      zoom: (dir) => adjust(0, 0, zoom * Math.pow(1.22, dir)),
      rotate: (dir) => adjust((dir * Math.max(670, w * 1.17) * orbitStep(current)) / 360, 0),
      refresh,
    }
    function down(e) {
      if (e.button !== 0 || e.target.closest('button')) return
      host.setPointerCapture(e.pointerId)
      points.set(e.pointerId, [e.clientX, e.clientY])
      if (points.size === 2) {
        const [a, b] = points.values()
        initDist = Math.max(5, Math.hypot(a[0] - b[0], a[1] - b[1]))
        baseZoom = zoom
        if (drag) drag.kind = 'pinch'
      } else drag = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, kind: '' }
    }
    function pointer(e) {
      if (!points.has(e.pointerId) || !drag) return
      const x = e.clientX,
        y = e.clientY
      points.set(e.pointerId, [x, y])
      if (points.size === 2) {
        const [a, b] = points.values()
        adjust(0, 0, (baseZoom * Math.hypot(a[0] - b[0], a[1] - b[1])) / initDist)
        return
      }
      if (!drag.kind && Math.hypot(x - drag.x, y - drag.y) > 6) {
        drag.kind =
          e.pointerType === 'touch' && Math.abs(y - drag.y) > Math.abs(x - drag.x) * 1.3
            ? 'scroll'
            : 'orbit'
      }
      if (drag.kind === 'orbit') adjust(x - drag.px, e.pointerType === 'touch' ? 0 : y - drag.py)
      drag.px = x
      drag.py = y
    }
    function up(e) {
      points.delete(e.pointerId)
      if (!drag) return
      if (e.type === 'pointerup' && drag.kind === 'scroll' && Math.abs(e.clientY - drag.y) > 39) {
        props.current.onMove(drag.y > e.clientY ? 1 : -1)
      } else if (e.type === 'pointerup' && !drag.kind && !flying && live) {
        const point = live.pick(camera, e.clientX / w, e.clientY / h)
        if (typeof point === 'number') props.current.onOpen(point)
        else if (point) move(current, focusBuilding(point, p.yaw))
      } else if (e.type === 'pointerup' && !drag.kind && !flying && current === 0) {
        // A projected vertical segment makes the four landmark silhouettes tappable.
        for (const spot of landmarks) {
          const a = projectPoint(camera, spot.point),
            b = projectPoint(camera, [spot.point[0], 6, spot.point[2]])
          const sx = (live ? w : Math.max(w, h * 1.6)) * (live ? 1 : zoom),
            sy = (live ? h : Math.max(h, w / 1.6)) * (live ? 1 : zoom)
          const y = h * 0.5 + (a.y - 0.5) * sy,
            span = (b.y - a.y) * sy
          const t = (e.clientY - y) / span
          if (
            a.visible &&
            t >= 0 &&
            t <= 1 &&
            Math.abs(e.clientX - (w * 0.5 + (a.x - 0.5 + (b.x - a.x) * t) * sx)) <
              Math.max(22, span * 0.168)
          ) {
            props.current.onOpen(spot.id)
            break
          }
        }
      }
      drag = null
    }
    const events = { pointerdown: down, pointermove: pointer, pointerup: up, pointercancel: up }
    for (const [key, handler] of Object.entries(events)) host.addEventListener(key, handler)
    draw(0)
    start()
    return () => {
      destroyed = true
      api.current = null
      stopFlight()
      cancelAnimationFrame(raf)
      orbit?.kill()
      flying?.kill()
      watch.disconnect()
      surface.removeEventListener('webglcontextlost', lost)
      for (const [key, handler] of Object.entries(events)) host.removeEventListener(key, handler)
      live?.dispose()
    }
  }, [])
  useEffect(() => {
    api.current?.move(index)
  }, [index])
  useEffect(() => {
    if (active) api.current?.refresh()
  }, [active])
  return (
    <section
      ref={container}
      className={'city' + (active ? '' : ' hidden')}
      aria-label="Interactive Nairobi skyline"
      aria-hidden={!active}
    >
      <div className="fallback" ref={still} style={{ backgroundImage: 'url(' + frame(index, 0) + ')' }} />
      <canvas ref={canvas} aria-label="3D skyline with simulated traffic" />
      <canvas ref={overlay} className="road" aria-hidden="true" />
      <div ref={flightLayer} className="flights" aria-hidden="true" />
      <div className="shade" />
      {landmarks.map(({ id, name }, i) => (
        <button
          key={id}
          ref={(n) => (labels.current[i] = n)}
          className="marker"
          onClick={() => onOpen(id)}
          aria-label={'Explore ' + name}
        >
          <span>{name}</span>
          <i />
          <b />
        </button>
      ))}
    </section>
  )
}
