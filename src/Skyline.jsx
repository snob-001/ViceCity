import React, { useLayoutEffect, useRef } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { gsap } from 'gsap'
import { skyline, source, places } from './places'
import { reduced } from './motion'
import { MapLink } from './GoogleCity'
import { clampProgress, limit, nearest, projectSlide, reveal } from './scroll'

const last = skyline.length - 1
export default function Skyline({ index, api, onIndex, onMap, onPause, progress, blocked, playing }) {
  const host = useRef(),
    stage = useRef(),
    rows = useRef([]),
    spacer = useRef()
  const props = useRef()
  props.current = { onIndex, onPause, playing, blocked }
  useLayoutEffect(() => {
    const el = host.current,
      viewport = stage.current
    const layers = rows.current.map((row) => ({
      row,
      img: row.querySelector('img'),
      pin: row.querySelector('.photo-pin'),
    }))
    const lowMotion = reduced()
    let w = 0,
      h = 0,
      distance = 0,
      current = index,
      goal = index,
      active = index,
      flight = null,
      destination = null,
      drag = null,
      pinch
    let raf = 0,
      lastTime = 0,
      lastWritten = -1,
      dirty = true
    const lens = { zoom: 1, x: 0, y: 0 }
    const pointers = new Map()
    function write(value) {
      goal = clampProgress(value, skyline.length)
      lastWritten = Math.round(goal * distance)
      el.scrollTop = lastWritten
      dirty = true
    }
    function dimensions() {
      w = viewport.clientWidth
      h = viewport.clientHeight
      distance = Math.max(1, h)
      spacer.current.style.height = last * distance + 'px'
      write(goal)
      draw()
    }
    function draw() {
      const selected = nearest(current, skyline.length)
      const action = lens.zoom > 1 ? 'none' : 'pan-y'
      if (el.style.touchAction !== action) el.style.touchAction = action
      if (selected !== active) {
        active = selected
        props.current.onIndex(active)
      }
      const relative = current / last
      if (progress.current) {
        progress.current.style.setProperty('--progress', relative)
        progress.current.value = String(current)
      }
      layers.forEach(({ row, img, pin }, i) => {
        const d = current - i
        const { edge, shift, visible } = reveal(d, h, lowMotion)
        if (!visible) {
          if (!row.hidden) row.hidden = true
          return
        }
        if (row.hidden) row.hidden = false
        const item = skyline[i]
        const photo =
          item.src && img.naturalWidth ? { ...item, aspect: img.naturalWidth / img.naturalHeight } : item
        if (item.src) img.style.aspectRatio = String(photo.aspect)
        const pose = projectSlide(photo, d, w, h, lens.zoom, lens.x, lens.y, lowMotion)
        // The inner layer is oversized just enough to cover its visible area
        // while the outer edge tracks the native scrollbar.
        const x = pose.x,
          y = limit(pose.y + shift, h - pose.height, edge)
        row.style.clipPath = edge > 0 ? 'inset(' + edge + 'px 0 0)' : 'none'
        img.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + pose.width / w + ')'
        const px = pose.pinX,
          py = y + item.y * pose.height
        const hidden =
          active !== i ||
          Math.abs(d) > 0.42 ||
          px < 86 ||
          px > w - 86 ||
          py < (w < 780 ? 196 : 155) ||
          py > h - 158 ||
          (px < w * 0.5 && py > h * 0.61) ||
          (px > w - 115 && Math.abs(py - h * 0.5) < 120)
        pin.hidden = hidden
        if (!hidden) {
          pin.style.opacity = limit((0.44 - Math.abs(d)) * 5, 0, 1)
          pin.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0)'
        }
        if (row.getAttribute('aria-hidden') !== String(active !== i)) {
          row.setAttribute('aria-hidden', String(active !== i))
          row.toggleAttribute('inert', active !== i)
        }
      })
      dirty = false
    }
    function frame(t) {
      const elapsed = lastTime ? Math.min(700, Math.max(0, t - lastTime)) : 16
      lastTime = t
      if (props.current.playing && !props.current.blocked && !document.hidden) {
        write(goal + elapsed / 5700)
        if (goal >= last) props.current.onPause()
      }
      if (dirty || Math.abs(goal - current) > 0.00003) {
        const delta = goal - current
        current =
          lowMotion || Math.abs(delta) < 0.00038 ? goal : current + delta * (1 - Math.exp(-elapsed / 94))
        draw()
      }
      raf = requestAnimationFrame(frame)
    }
    function reset(immediate = false) {
      gsap.killTweensOf(lens)
      const initial = { zoom: 1, x: 0, y: 0 }
      if (immediate || lowMotion) {
        Object.assign(lens, initial)
        dirty = true
      } else
        gsap.to(lens, {
          ...initial,
          ease: 'power2.out',
          duration: 0.42,
          onUpdate: () => {
            dirty = true
          },
        })
    }
    function interrupt() {
      flight?.kill()
      flight = null
      destination = null
      if (props.current.playing) props.current.onPause()
    }
    function scroll() {
      if (lastWritten >= 0 && Math.abs(el.scrollTop - lastWritten) < 1.1) return
      interrupt()
      reset(true)
      goal = clampProgress(el.scrollTop / distance, skyline.length)
      dirty = true
      lastWritten = -1
    }
    function wheel(event) {
      if (props.current.blocked || event.ctrlKey || event.metaKey) return
      interrupt()
      // A native scroll drives the main viewport. Forward input when hovering
      // a floating control, which is a sibling of the scrolling element.
      if (!el.contains(event.target) && event.deltaY) {
        event.preventDefault()
        reset(true)
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? h : 1
        write(goal + (event.deltaY * unit) / distance)
      }
    }
    function go(i, immediate = false) {
      interrupt()
      reset(true)
      const to = clampProgress(i, skyline.length)
      if (lowMotion || immediate || Math.abs(to - current) > 1.55) {
        write(to)
        current = to
        draw()
        return
      }
      destination = to
      const cursor = { at: current }
      flight = gsap.to(cursor, {
        at: to,
        ease: 'power2.inOut',
        duration: Math.min(1.35, 0.47 + 0.13 * Math.abs(to - current)),
        onUpdate: () => write(cursor.at),
        onComplete: () => {
          flight = null
          destination = null
        },
      })
    }
    function zoom(step) {
      interrupt()
      const z = limit(lens.zoom + step * 0.4, 1, 3.4)
      gsap.killTweensOf(lens)
      gsap.to(lens, {
        zoom: z,
        x: z === 1 ? 0 : lens.x,
        y: z === 1 ? 0 : lens.y,
        duration: lowMotion ? 0 : 0.32,
        onUpdate: () => {
          dirty = true
        },
      })
    }
    const separation = () => {
      const [a, b] = pointers.values()
      return Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY))
    }
    function down(e) {
      if (e.button !== 0 || e.target.closest('a,button')) return
      interrupt()
      gsap.killTweensOf(lens)
      el.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, e)
      if (pointers.size === 1) drag = { x: e.clientX, y: e.clientY, dx: lens.x, dy: lens.y, start: goal }
      else if (pointers.size === 2) {
        pinch = lens.zoom / separation()
        drag = null
      }
    }
    function move(e) {
      if (!pointers.has(e.pointerId)) return
      pointers.set(e.pointerId, e)
      if (pointers.size === 2) {
        lens.zoom = limit(pinch * separation(), 1, 3.4)
      } else if (drag) {
        const dx = e.clientX - drag.x,
          dy = e.clientY - drag.y
        if (lens.zoom === 1 && e.pointerType !== 'touch' && Math.abs(dy) > Math.abs(dx)) {
          write(drag.start - dy / h)
        } else {
          lens.x = limit(drag.dx + dx, -w * lens.zoom, w * lens.zoom)
          if (lens.zoom > 1) lens.y = limit(drag.dy + dy, -h * lens.zoom, h * lens.zoom)
        }
      }
      dirty = true
    }
    function up(e) {
      pointers.delete(e.pointerId)
      drag = null
    }
    const handlers = { scroll, pointerdown: down, pointermove: move, pointerup: up, pointercancel: up }
    for (const [name, fn] of Object.entries(handlers)) el.addEventListener(name, fn, { passive: true })
    window.addEventListener('wheel', wheel, { passive: false })
    const loaded = () => {
      dirty = true
    }
    for (const { img } of layers) img.addEventListener('load', loaded)
    const observer = new ResizeObserver(dimensions)
    observer.observe(viewport)
    dimensions()
    raf = requestAnimationFrame(frame)
    api.current = {
      go,
      zoom,
      move: () => go(active),
      step: (by) => {
        // Accumulate quick keyboard/arrow presses even during the previous flight.
        const from = destination ?? nearest(goal, skyline.length)
        go((from + by + skyline.length) % skyline.length)
      },
      play() {
        interrupt()
        reset(true)
        if (goal > last - 0.01) go(0, true)
      },
      seek: (value) => {
        interrupt()
        reset(true)
        write(value)
        current = goal
        draw()
      },
    }
    return () => {
      cancelAnimationFrame(raf)
      for (const { img } of layers) img.removeEventListener('load', loaded)
      observer.disconnect()
      flight?.kill()
      gsap.killTweensOf(lens)
      for (const [name, fn] of Object.entries(handlers)) el.removeEventListener(name, fn)
      window.removeEventListener('wheel', wheel)
      api.current = null
    }
  }, [])
  return (
    <section ref={host} className="skyline" aria-label="Scroll through Nairobi" tabIndex={-1}>
      <div ref={stage} className="sky-stage">
        {skyline.map((item, i) => (
          <div
            key={item.name}
            ref={(row) => {
              rows.current[i] = row
            }}
            className="sky-layer"
          >
            <img
              draggable={false}
              alt={item.alt}
              src={source(item)}
              style={{ aspectRatio: item.aspect }}
              fetchPriority={i === index ? 'high' : 'low'}
            />
            <div className={'photo-pin' + (item.time ? ' tower-pin' : '')}>
              <MapLink id={item.place} onMap={onMap} className="marker">
                <span>
                  {places[item.place][0]}
                  <ArrowUpRight size={15} aria-hidden="true" />
                </span>
                <i />
                <b />
              </MapLink>
            </div>
          </div>
        ))}
        <div className="shade" />
      </div>
      <div ref={spacer} aria-hidden="true" className="sky-distance" />
    </section>
  )
}
