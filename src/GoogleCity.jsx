import React, { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, X, MapPinned } from 'lucide-react'
import { cameraAt, flyTo, places, sequence, satellite } from './places'
import { reduced } from './motion'

const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim()
let boot
// This code never loads Google scripts or initiates a billable map on page load.
function maps3d() {
  if (window.google?.maps?.importLibrary) return window.google.maps.importLibrary('maps3d')
  if (!boot) {
    boot = new Promise((resolve, reject) => {
      const tag = document.createElement('script')
      const query = new URLSearchParams({
        key,
        v: 'weekly',
        loading: 'async',
        callback: 'skyframeMapsReady',
      })
      tag.src = 'https://maps.googleapis.com/maps/api/js?' + query
      tag.async = true
      const timeout = setTimeout(fail, 15000)
      function fail() {
        clearTimeout(timeout)
        tag.remove()
        boot = null
        reject(new Error('Google Maps did not load.'))
      }
      window.skyframeMapsReady = () => {
        clearTimeout(timeout)
        delete window.skyframeMapsReady
        resolve()
      }
      tag.onerror = fail
      document.head.appendChild(tag)
    })
  }
  return boot.then(() => window.google.maps.importLibrary('maps3d'))
}

export function MapLink({ id, onMap, className, children }) {
  const label =
    (key ? 'Explore in Google Maps 3D' : 'Open satellite view in Google Maps') + ' · ' + places[id][0]
  const content = children || (
    <>
      <MapPinned size={17} />
      Google Maps{key ? ' 3D' : <ArrowUpRight size={15} />}
    </>
  )
  if (!key)
    return (
      <a
        aria-label={label}
        title={label}
        target="_blank"
        rel="noreferrer"
        className={className}
        href={satellite(id)}
      >
        {content}
      </a>
    )
  return (
    <button aria-label={label} title={label} className={className} onClick={() => onMap(id)}>
      {content}
    </button>
  )
}

export default function GoogleCity({ initial, onClose }) {
  const [id, go] = useState(initial),
    [status, setStatus] = useState('loading')
  const dialog = useRef(),
    surface = useRef(),
    map = useRef(),
    last = useRef(-2000)
  const step = (by) =>
    go((current) => sequence[(sequence.indexOf(current) + by + sequence.length) % sequence.length])
  useEffect(() => {
    const modal = dialog.current,
      container = surface.current
    modal.showModal()
    let alive = true,
      instance
    const prior = window.gm_authFailure
    function error() {
      if (alive) setStatus('failed')
    }
    window.gm_authFailure = error
    const timeout = setTimeout(error, 24000)
    function closeTimeout() {
      clearTimeout(timeout)
      if (alive) setStatus((prev) => (prev === 'failed' ? prev : 'ready'))
    }
    async function start() {
      if (!document.createElement('canvas').getContext('webgl2')) return error()
      const { Map3DElement } = await maps3d()
      if (!alive) return
      const { center, range, heading, tilt } = cameraAt(initial)
      // The element's initial center uses sea level. Subsequent camera options
      // use terrain-relative altitude so rising ground in Upper Hill is handled.
      instance = new Map3DElement({
        mode: 'HYBRID',
        center: { ...center, altitude: 1720 + center.altitude },
        range,
        heading,
        tilt,
      })
      instance.addEventListener('gmp-error', error)
      instance.addEventListener('gmp-steadychange', closeTimeout, { once: true })
      container.replaceChildren(instance)
      map.current = instance
    }
    start().catch(error)
    function wheel(e) {
      if (e.ctrlKey || Math.abs(e.deltaY) < 2) return
      e.preventDefault()
      e.stopPropagation()
      const now = performance.now()
      if (now - last.current < 1400) return
      last.current = now
      step(Math.sign(e.deltaY))
    }
    modal.addEventListener('wheel', wheel, { capture: true, passive: false })
    return () => {
      alive = false
      clearTimeout(timeout)
      window.gm_authFailure = prior
      modal.removeEventListener('wheel', wheel, true)
      instance?.removeEventListener('gmp-error', error)
      instance?.removeEventListener('gmp-steadychange', closeTimeout)
      instance?.stopCameraAnimation()
      container.replaceChildren()
      map.current = null
      modal.close()
    }
  }, [])
  useEffect(() => {
    if (!map.current || status !== 'ready') return
    try {
      flyTo(map.current, id, reduced())
    } catch {
      setStatus('failed')
    }
  }, [id, status])
  return (
    <dialog
      className="google-city"
      ref={dialog}
      aria-label="Explore Nairobi with Google Maps 3D"
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onKeyDown={(e) => {
        if (['PageDown', 'PageUp'].includes(e.key)) {
          e.preventDefault()
          step(e.key === 'PageDown' ? 1 : -1)
        }
      }}
    >
      <div className="map-bar">
        <button
          title="Previous location"
          aria-label="Previous location"
          className="glass round"
          onClick={() => step(-1)}
        >
          <ChevronLeft />
        </button>
        <select value={id} aria-label="Choose a location" onChange={(e) => go(e.target.value)}>
          {sequence.map((p) => (
            <option key={p} value={p}>
              {places[p][0]}
            </option>
          ))}
        </select>
        <button
          title="Next location"
          aria-label="Next location"
          className="glass round"
          onClick={() => step(1)}
        >
          <ChevronRight />
        </button>
        <p>Scroll to fly between landmarks. Drag to explore the map.</p>
        <button className="glass round" aria-label="Back to Skyframe" onClick={onClose}>
          <X />
        </button>
      </div>
      <div className="map-area" ref={surface} hidden={status === 'failed'} />
      {status === 'loading' && (
        <div className="map-wait" role="status">
          Loading Nairobi…
        </div>
      )}
      {status === 'failed' && (
        <div className="map-failed" role="alert">
          <h2>Google Maps 3D couldn’t load</h2>
          <p>
            Check the connection, WebGL 2 and Maps JavaScript API settings. The built-in tour is still
            available.
          </p>
          <a href={satellite(id)} target="_blank" rel="noreferrer">
            View {places[id][0]} on Google Maps <ArrowUpRight size={16} />
          </a>
          <button className="primary" onClick={onClose}>
            Back to Skyframe
          </button>
        </div>
      )}
    </dialog>
  )
}
