// OSM extract is in decimal metres, east and south of the KICC observation point.
// Both the geometry builder and the animation follow these same polylines.
// Vite emits the extract as a downloadable, separately cached asset. The
// offline renderer and tests use Node's JSON module support instead of HTTP.
const extractURL = new URL('./nairobi.json', import.meta.url)
export const city = import.meta.env
  ? await fetch(extractURL).then((response) => {
      if (!response.ok) throw new Error('Could not load the Nairobi map data')
      return response.json()
    })
  : (await import(/* @vite-ignore */ extractURL.href, { with: { type: 'json' } })).default
export const carColors = [
  0xd2dbef, 0x294b70, 0xd8d4c2, 0xc69d57, 0x94242c, 0x464555, 0x9299ad, 0xb6b9b7,
].map((n) => [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255])
export const roads = []
for (const [name, rank, count, oneWay, elevated, coords] of city.roads) {
  let length = 0
  const line = []
  for (let k = 2; k < coords.length; k += 2) {
    const x = coords[k - 2],
      z = coords[k - 1],
      dx = coords[k] - x,
      dz = coords[k + 1] - z
    const len = Math.hypot(dx, dz)
    if (len < 0.1) continue
    line.push({ x, z, dx: dx / len, dz: dz / len, len, start: length })
    length += len
  }
  if (length > 1)
    roads.push({
      name,
      rank,
      oneWay,
      elevated,
      count,
      line,
      length,
      width: elevated ? 8.2 : Math.min(16, Math.max(count * 3.45 + 1, rank >= 2 ? 7 : 4.1)),
      y: elevated ? 10 : 0.26 + rank * 0.022,
    })
}
function at(seg, t, side, y) {
  return [seg.x + t * seg.dx + side * seg.dz, y, seg.z + t * seg.dz - side * seg.dx]
}
export function pave({ glow, quad, box, bar, stone, ink }) {
  for (const { rank, elevated, count, line, width, y } of roads) {
    for (const s of line) {
      const p = (t, d, h = 0) => at(s, t, d, h + y)
      const r = width / 2
      const strip = (lo, hi, h, col, style = 0) =>
        quad(
          p(-0.28, lo, h),
          p(-0.28, hi, h),
          p(s.len + 0.28, hi, h),
          p(s.len + 0.28, lo, h),
          col,
          style,
          1,
          s.len / 29,
          1,
          0,
          s.start / 29,
        )
      if (!elevated) strip(-r - 0.75, r + 0.75, -0.125, [0.23, 0.238, 0.276])
      strip(-r, r, 0, [0.088, 0.095, 0.138], rank > 0 ? (count > 2 ? 6 : 5) : 0)
      if (elevated)
        for (const sign of [-1, 1]) {
          const side = sign * r
          quad(p(0, side, -1.65), p(s.len, side, -1.65), p(s.len, side, 0.8), p(0, side, 0.8), stone)
          strip(side - 0.15, side + 0.15, 0.8, [0.82, 0.74, 0.62])
        }
      if (rank < 1) continue
      const gap = elevated ? 24 : rank > 2 ? 33 : 52
      for (let d = (gap - (s.start % gap)) % gap; d < s.len; d += gap) {
        if (elevated) {
          const [x, , z] = p(d, 0)
          box(x, 0, z, 2.1, y, 2.1, stone)
        }
        const [x, , z] = p(d, r - 0.35),
          tall = rank > 3 ? 8 : 5
        if (rank >= 3) {
          box(x, y, z, 0.16, tall, 0.16, ink)
          bar(p(d, r - 0.35, tall - 0.8), p(d, r - 2, tall), 0.18, stone)
        }
        glow(...p(d, r - 2, tall), elevated ? [1.52, 1, 0.48] : [1.34, 0.69, 0.28], rank > 2 ? 21 : 13)
      }
    }
  }
}
export function traffic(seed = 917) {
  const cars = []
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (const road of roads) {
    const { length, width, elevated, oneWay, rank, count } = road
    if (rank < 2 || length < 30) continue
    const lanes = oneWay ? Math.min(count, 3) : 2
    const n = Math.max(1, Math.floor(length / (elevated ? 25 : rank > 3 ? 43 : 65)))
    for (let l = 0; l < lanes; l++) {
      const sign = oneWay || l === 0 ? 1 : -1
      const offset = width * (0.5 - (l + 0.5) / lanes)
      const speed = (elevated ? 17 : rank > 3 ? 11 : 7) + l * 1.8 + rand()
      for (let m = 0; m < n; m++)
        cars.push({ road, sign, offset, speed, start: (length * (m + rand() * 0.65)) / n })
    }
  }
  const buf = new Float32Array(cars.length * 28)
  return (time, place) => {
    let i = 0
    for (const { road, sign, offset, speed, start } of cars) {
      let t = (start + time * speed) % road.length
      if (sign < 0) t = road.length - t
      let lo = 0,
        hi = road.line.length
      while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1
        if (road.line[mid].start <= t) lo = mid
        else hi = mid
      }
      const s = road.line[lo],
        p = t - s.start
      const x = s.x + s.dx * p + s.dz * offset,
        z = s.z + s.dz * p - s.dx * offset
      if (place) place(i / 28, x, road.y + 0.06, z, Math.atan2(s.dx, s.dz))
      for (let k = 0; k < 4; k++) {
        const r = k % 2 ? -0.65 : 0.65,
          front = k < 2,
          d = sign * (front ? 2.08 : -2.08)
        buf[i++] = x + d * s.dx + r * s.dz
        buf[i++] = road.y + 0.81
        buf[i++] = z + d * s.dz - r * s.dx
        buf[i++] = front ? 1.11 : 1.47
        buf[i++] = front ? 1.18 : 0.08
        buf[i++] = front ? 1.25 : 0.024
        buf[i++] = road.elevated ? 5.1 : 5.25
      }
    }
    return buf
  }
}
