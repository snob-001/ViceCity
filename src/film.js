// Approx. 200 px of wheel travel per second for longer footage.
// Keep short clips gentle enough to scrub frame by frame.
export function filmTime(start, pixels, duration) {
  if (!Number.isFinite(duration) || duration <= 0) return 0
  return Math.max(0, Math.min(duration, start + pixels * Math.min(duration / 2400, 1 / 200)))
}

export function wheelPixels(e, height) {
  return e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1)
}
