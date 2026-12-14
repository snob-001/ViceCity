import React, { useEffect, useRef, useState } from 'react'
import { reduced } from './motion'
import { filmTime, wheelPixels } from './film'

export default function ScrollFilm({ src, blocked }) {
  const el = useRef()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const video = el.current
    if (blocked || failed) {
      video.pause()
      return
    }
    let request = 0,
      target,
      previous = 0,
      finger
    const quiet = reduced()
    function stop() {
      cancelAnimationFrame(request)
      request = 0
      target = undefined
      previous = 0
    }
    function update(now) {
      request = 0
      if (!video.paused || video.error) return stop()
      const delta = target - video.currentTime
      // Only seek again once the decoder has processed the previous frame.
      if (!video.seeking) {
        if (quiet || Math.abs(delta) < 0.025) {
          video.currentTime = target
          return stop()
        }
        const dt = previous ? Math.min(now - previous, 150) : 18
        previous = now
        video.currentTime += delta * (1 - Math.exp(-dt / 78))
      }
      request = requestAnimationFrame(update)
    }
    function scrub(pixels) {
      if (!pixels || !Number.isFinite(video.duration)) return
      video.pause()
      target = filmTime(target ?? video.currentTime, pixels, video.duration)
      if (!request) request = requestAnimationFrame(update)
    }
    function wheel(event) {
      if (event.ctrlKey || event.metaKey) return
      event.preventDefault()
      scrub(wheelPixels(event, window.innerHeight))
    }
    function start(e) {
      stop()
      finger = e.touches.length === 1 ? e.touches[0].clientY : undefined
    }
    function move(e) {
      if (e.touches.length !== 1 || finger === undefined) return
      const y = e.touches[0].clientY
      if (e.cancelable) e.preventDefault()
      scrub((finger - y) * 2.5)
      finger = y
    }
    const controller = new AbortController()
    const opt = { signal: controller.signal }
    window.addEventListener('wheel', wheel, { ...opt, passive: false })
    video.addEventListener('play', stop, opt)
    video.addEventListener('pointerdown', stop, opt)
    video.addEventListener('touchstart', start, { ...opt, passive: true })
    video.addEventListener('touchmove', move, { ...opt, passive: false })
    return () => {
      controller.abort()
      stop()
    }
  }, [blocked, failed])
  return (
    <>
      <video
        ref={el}
        className="actual film-player"
        controls
        playsInline
        muted
        preload="auto"
        src={src}
        aria-label="Rooftop film"
        onError={() => setFailed(true)}
      />
      {failed && (
        <div className="film-error glass" role="alert">
          This clip could not play. Choose an H.264 MP4 or a WebM video.
        </div>
      )}
    </>
  )
}
