import { clamp } from './geo.js'
import { facade } from './draw.js'

// Project the same tiles with a painter's algorithm on browsers without WebGL2.
// The ground is sampled along the inverse projection in horizontal bands.
export function softwareFlight(ctx, top, p, tiles, image, ui, moving) {
  const { width: w, height: h, screen, depth } = p
  const frame = { p, vehicles: [], buildings: [], ways: [], textBoxes: [] }
  const horizon = clamp(p.cy - (p.f * p.v) / p.u, 0, h)
  const fill = ctx.createLinearGradient(0, 0, 0, h)
  fill.addColorStop(0, '#3e557f')
  fill.addColorStop(Math.min(0.98, horizon / h + 0.021), '#eea78a')
  fill.addColorStop(Math.min(0.99, horizon / h + 0.14), '#55607a')
  fill.addColorStop(1, '#152239')
  ctx.fillStyle = fill
  ctx.fillRect(0, 0, w, h)
  top.clearRect(0, 0, w, h)
  if (image) {
    ctx.save()
    const band = moving ? 16 : 5
    for (let y = Math.ceil(horizon) + 1; y < h; y += band) {
      const a = p.ground(0, y),
        b = p.ground(w, y),
        d = depth(a.x, a.z)
      if (d > p.radius + 2600 || d < 15) continue
      const k = w / Math.hypot(b.x - a.x, b.z - a.z)
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, y, w, band)
      ctx.clip()
      ctx.translate(0, y)
      ctx.transform(k * p.c, k * p.s * p.v, -k * p.s, k * p.c * p.v, 0, 0)
      ctx.globalAlpha = 0.47 * clamp((p.radius + 2600 - d) / 1300, 0, 1)
      ctx.drawImage(image, -20000 - a.x, -16000 - a.z, 54000, 36000)
      ctx.restore()
    }
    ctx.restore()
  }
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, horizon, w, h - horizon)
  ctx.clip()
  const list = [],
    roads = new Map()
  for (const tile of tiles) {
    for (const block of tile.blocks) {
      const dep = depth(block.x, block.z)
      if (dep < -170 || dep > p.radius + 2450) continue
      if (
        Math.abs((block.x - p.x) * p.c - (block.z - p.z) * p.s) >
        (Math.max(0, dep) * w) / (p.f * 2) + 290
      )
        continue
      for (const b of block.rows) {
        const [x, z, y] = b,
          d = depth(x, z)
        if (d < Math.max(19, b[7] * 1.3) || d > p.radius + 2050 || depth(x, z, Math.abs(y)) < b[7] * 1.2)
          continue
        const k = p.f / d,
          r = (b[7] + 2) * k * 1.6
        if (r < (moving ? 3 : 1.6) && !b[3]) continue
        const [a, v] = screen(x, z),
          height = v - screen(x, z, Math.abs(y))[1]
        if (a < -r || a > w + r || v < -r || v - height > h + r || height > h * 4) continue
        list.push([d, b, height, k])
      }
    }
    for (const road of tile.roads) {
      const d = depth(road[0], road[1])
      if (d < -170 || d > p.radius + (moving ? 760 : 1300) || (road[2] < 2 && d > p.radius + 400))
        continue
      roads.set(road[6] * 100000 + road[7], road)
    }
  }
  ctx.lineCap = 'round'
  for (const road of roads.values()) {
    const [x, z, rank, lanes, flags, name, id, , cs] = road
    let visible = false
    for (let i = 2; i < cs.length; i += 2) {
      const x1 = x + cs[i - 2] / 4,
        z1 = z + cs[i - 1] / 4,
        x2 = x + cs[i] / 4,
        z2 = z + cs[i + 1] / 4
      const d = depth(x1, z1)
      if (d <= 15 || depth(x2, z2) < 15 || depth(x2, z2) > p.radius + 1750) continue
      const [a, b] = screen(x1, z1),
        [u, v] = screen(x2, z2)
      if (
        Math.min(a, u) > w + 20 ||
        Math.max(a, u) < -20 ||
        Math.min(b, v) > h + 20 ||
        Math.max(b, v) < 0
      )
        continue
      const k = p.f / d,
        len = Math.hypot(a - u, b - v)
      ctx.lineWidth = clamp(Math.max(4, lanes * 3.2, rank * 1.95) * k * 0.8, 0.5, 100)
      ctx.strokeStyle = flags & 2 ? '#b78b4c' : rank > 3 ? '#584740' : '#2f394c'
      ctx.beginPath()
      ctx.moveTo(a, b)
      ctx.lineTo(u, v)
      ctx.stroke()
      visible = true
      if (rank >= 3 && len > 20) {
        ctx.lineWidth = 0.9
        ctx.strokeStyle = '#e2c29a90'
        ctx.stroke()
        if (!(flags & 2) && frame.vehicles.length < 400)
          frame.vehicles.push({ pts: [a, b, u, v], spans: [len], len, id: id + i, r: rank })
      }
    }
    if (visible && name) frame.ways.push(road)
  }
  ctx.restore()
  list.sort((a, b) => a[0] - b[0])
  list.length = Math.min(list.length, moving ? 940 : 3600)
  for (let i = list.length - 1; i >= 0; i--) {
    const [d, b, height, k] = list[i],
      cs = b[6],
      pts = [],
      roof = []
    const taper = b[4] === 'Britam Tower' ? 0.7 : 1
    for (let j = 0; j < cs.length; j += 2) {
      pts.push(...screen(b[0] + cs[j] * 0.25, b[1] + cs[j + 1] * 0.25))
      roof.push(...screen(b[0] + cs[j] * 0.25 * taper, b[1] + cs[j + 1] * 0.25 * taper, Math.abs(b[2])))
    }
    top.globalAlpha = clamp(1 - (d - p.radius) / 2270, 0.24, 1)
    facade(
      top,
      { screen, k, v: p.v, up: k * p.u },
      b,
      pts,
      height,
      b[5] === ui.selected?.id,
      ui.sites,
      height < (moving ? 78 : 17),
      false,
      roof,
    )
    frame.buildings.push([b, pts, height])
  }
  top.globalAlpha = 1
  return frame
}
