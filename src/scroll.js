// Distance is kept in fractions of one viewport, so a resize preserves the view.
export const limit = (value, min, max) => Math.max(min, Math.min(max, value))
export const clampProgress = (value, count) => limit(value, 0, count - 1)
export const nearest = (value, count) => Math.round(clampProgress(value, count))
export const flightEase = (a, b, t) => {
  const x = limit((t - a) / (b - a), 0, 1)
  return x * x * (3 - 2 * x)
}
export function projectSlide(item, d, w, h, zoom = 1, dx = 0, dy = 0, lowMotion = false) {
  const road = item.place === 'road',
    portrait = item.aspect < 1
  const mast = item.time === 'Day' || item.time === 'Dusk'
  const scale = item.scale || (mast ? (w > 940 ? 1.59 : 1.18) : road ? 1.22 : portrait ? 1.015 : 1.075)
  const phase = lowMotion ? 0 : d
  const depth = scale * (1 + 0.16 * phase + 0.11 * phase * phase)
  const width = Math.max(w, h * item.aspect) * Math.max(1, depth) * zoom
  const height = width / item.aspect
  const cx = item.cropX ?? item.x,
    cy = item.cropY ?? item.y
  const x = limit(
    w * (mast && w > 940 ? 0.71 : road ? 0.54 : 0.48) - cx * width + dx - w * 0.105 * phase,
    w - width,
    0,
  )
  const y = limit(
    (mast ? 0 : h * (road ? 0.57 : 0.45) - cy * height) + dy - h * 0.072 * phase,
    h - height,
    0,
  )
  return { x, y, width, height, pinX: x + item.x * width, pinY: y + item.y * height }
}
// The new photograph scrolls over the old one. Its leading edge tracks the
// user's input. The outgoing view moves more slowly to create depth.
export function reveal(d, h, reduced = false) {
  if (reduced) return { edge: 0, shift: 0, visible: d >= -0.5 && d < 0.5 }
  const phase = limit(-d, 0, 1)
  const edge = h * flightEase(0.19, 0.81, phase)
  return { edge, shift: d < 0 ? edge * 0.46 : -h * d * 0.16, visible: d > -1 && d < 1 }
}
