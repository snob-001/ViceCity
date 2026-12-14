import { clamp, tour, loadRecords } from './geo.js'

// Keep city blocks in a bounded cache and group footprints by 160 m cells.
// Each way crossing tile boundaries is painted only once per frame.
export function prepare([buildings, roads, areas]) {
  const groups = new Map()
  for (const b of buildings) {
    const a = Math.floor(b[0] / 160),
      d = Math.floor(b[1] / 160),
      id = a * 1000 + d
    if (!groups.has(id)) groups.set(id, { x: a * 160 + 80, z: d * 160 + 80, rows: [] })
    const pts = b[6]
    let r = 0,
      area = 0
    for (let i = 0; i < pts.length; i += 2) {
      const j = (i + 2) % pts.length
      r = Math.max(r, Math.abs(pts[i]), Math.abs(pts[i + 1]))
      area += pts[i] * pts[j + 1] - pts[j] * pts[i + 1]
    }
    b.push(r * 0.25, Math.sign(area), Math.abs(area) / 32)
    groups.get(id).rows.push(b)
  }
  for (const r of roads) {
    let left = Infinity,
      right = -Infinity,
      top = Infinity,
      bottom = -Infinity
    for (let i = 0; i < r[8].length; i += 2) {
      const x = r[0] + r[8][i] * 0.25,
        z = r[1] + r[8][i + 1] * 0.25
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, z)
      bottom = Math.max(bottom, z)
    }
    r.push(left, top, right, bottom)
  }
  return { blocks: [...groups.values()], roads, areas }
}
export function storeTiles(meta, redraw, signal, onFail) {
  const fetched = new Map(),
    pending = new Set(),
    failed = new Set()
  let needed = []
  function pump() {
    if (signal.aborted) return
    for (const k of needed) {
      if (pending.size >= 5) return
      if (fetched.has(k) || pending.has(k) || failed.has(k)) continue
      pending.add(k)
      loadRecords(k, signal)
        .then((raw) => {
          if (signal.aborted) return
          fetched.set(k, prepare(raw))
          while (fetched.size > 34) fetched.delete(fetched.keys().next().value)
          redraw()
        })
        .catch(() => {
          if (!signal.aborted) {
            failed.add(k)
            onFail()
          }
        })
        .finally(() => {
          pending.delete(k)
          pump()
        })
    }
  }
  return {
    get(p) {
      if (p.k < 0.18) {
        needed = []
        return []
      }
      const { x, z, rx, rz } = p,
        ids = []
      const x0 = Math.floor((x - rx - 150) / 2000),
        x1 = Math.floor((x + rx + 150) / 2000)
      const z0 = Math.floor((z - rz - 170) / 2000),
        z1 = Math.floor((z + rz + 350) / 2000)
      for (let i = x0; i <= x1; i++)
        for (let j = z0; j <= z1; j++) {
          const key = i + '_' + j
          if (meta.tiles[key]) ids.push([key, (x - i * 2000 - 1000) ** 2 + (z - j * 2000 - 1000) ** 2])
        }
      needed = ids
        .sort((a, b) => a[1] - b[1])
        .slice(0, 26)
        .map((a) => a[0])
      pump()
      return needed.flatMap((key) => {
        const tile = fetched.get(key)
        if (!tile) return []
        fetched.delete(key)
        fetched.set(key, tile)
        return [tile]
      })
    },
    retry() {
      failed.clear()
      pump()
    },
    loading() {
      return needed.some((k) => !fetched.has(k) && !failed.has(k))
    },
  }
}
function path(ctx, pts, y = 0) {
  ctx.beginPath()
  ctx.moveTo(pts[0], pts[1] + y)
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1] + y)
  ctx.closePath()
}
function points(p, x, z, c) {
  const pts = []
  if (p.perspective) {
    for (let i = 0; i < c.length; i += 2) pts.push(...p.screen(x + c[i] * 0.25, z + c[i + 1] * 0.25))
    return pts
  }
  const a = p.cx + p.k * ((x - p.x) * p.c - (z - p.z) * p.s)
  const b = p.cy + p.v * p.k * ((x - p.x) * p.s + (z - p.z) * p.c)
  for (let i = 0; i < c.length; i += 2) {
    pts.push(
      a + p.k * 0.25 * (c[i] * p.c - c[i + 1] * p.s),
      b + p.v * p.k * 0.25 * (c[i] * p.s + c[i + 1] * p.c),
    )
  }
  return pts
}
function line(ctx, x, y, u, v, color, width = 1) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(u, v)
  ctx.stroke()
}
function areaPath(ctx, p, coords) {
  ctx.beginPath()
  for (let i = 0; i < coords.length; i++) {
    const [x, y] = p.screen(...coords[i])
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.closePath()
}
// Warmer roofs and concrete in daylight. Materials are illustrative.
const daylight = [
  ['#495967', '#84939c', '#c1c2bc'],
  ['#605857', '#a68672', '#c5a594'],
  ['#344f63', '#647f8b', '#a3b2b5'],
  ['#544e4c', '#938777', '#c6b9a5'],
  ['#495565', '#91999b', '#d0cfc6'],
  ['#34424c', '#61727b', '#8c9ea8'],
]
const palette = [
  ['#354a62', '#597083', '#91a2ac'],
  ['#36475e', '#556678', '#a7afb0'],
  ['#2d4256', '#4b6578', '#8798a6'],
  ['#3f4758', '#716863', '#b3aaa0'],
  ['#334963', '#6b7b8b', '#a2b2be'],
  ['#2e394b', '#53616e', '#758998'],
]
function crane(ctx, x, y, k) {
  const h = clamp(k * 25, 18, 59),
    w = h * 0.94
  line(ctx, x, y, x, y - h, '#ffa155', 2)
  line(ctx, x - w * 0.36, y - h * 0.79, x + w, y - h * 0.79, '#ffb05f', 1.7)
  line(ctx, x - w * 0.36, y - h * 0.79, x, y - h, '#ffd090', 0.75)
  line(ctx, x, y - h, x + w * 0.84, y - h * 0.79, '#ffd090', 0.75)
  line(ctx, x + w * 0.86, y - h * 0.79, x + w * 0.86, y - h * 0.4, '#ffc77e', 0.8)
  ctx.fillStyle = '#ffe3a5'
  ctx.fillRect(x - 1.5, y - h - 1.5, 3, 3)
}
function tower(ctx, p, x, y, h, r) {
  const v = p.v
  function disc(height, radius, fill) {
    ctx.beginPath()
    ctx.ellipse(x, y - height, radius, radius * v, 0, 0, Math.PI * 2)
    ctx.fillStyle = fill
    ctx.fill()
  }
  const step = Math.max(2, h / 29)
  for (let i = 0; i < h * 0.89; i += step) {
    disc(i, r, '#523e39')
    disc(i + step * 0.53, r, '#bc9168')
  }
  disc(h * 0.9, r * 1.2, '#684937')
  disc(h * 0.96, r * 1.23, '#e0b287')
  disc(h * 0.97, r, '#5b514c')
  disc(h, r * 0.84, '#b9aa94')
  ctx.strokeStyle = '#fff3bf'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.font = 'bold ' + Math.max(7, r * 0.65) + 'px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillStyle = '#fff8d4'
  ctx.fillText('H', x, y - h + r * 0.18)
}
export function facade(ctx, p, b, pts, h, selected, highlight, simple, aerial, projectedRoof) {
  const [x, z, , type, name, id, , r, orientation] = b
  const [px, py] = p.screen(x, z)
  if (name === 'Kenyatta International Convention Centre' && h > 3) {
    tower(ctx, p, px, py, h, Math.max(3, p.k * 16))
    return
  }
  const accent = type && highlight
  const colors = selected
    ? ['#87613b', '#ebaa4e', '#ffe19b']
    : accent
      ? ['#734637', '#bc6433', '#ff9c55']
      : (aerial ? daylight : palette)[id % palette.length]
  const detailed = !simple && h > 6 && r * p.k > 5
  const n = pts.length
  const taper = name === 'Britam Tower' ? 0.7 : 1
  if (h > 1.2) {
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n,
        a = pts[i],
        d = pts[i + 1],
        u = pts[j],
        v = pts[j + 1]
      const dx = u - a,
        dy = v - d
      if (orientation * dx >= 0) continue
      const x1 = projectedRoof?.[i] ?? px + (a - px) * taper,
        x2 = projectedRoof?.[j] ?? px + (u - px) * taper
      const y1 = projectedRoof?.[i + 1] ?? py + (d - py) * taper - h,
        y2 = projectedRoof?.[j + 1] ?? py + (v - py) * taper - h
      ctx.fillStyle = colors[dy * orientation > 0 ? 1 : 0]
      ctx.beginPath()
      ctx.moveTo(a, d)
      ctx.lineTo(u, v)
      ctx.lineTo(x2, y2)
      ctx.lineTo(x1, y1)
      ctx.closePath()
      ctx.fill()
      if (detailed && Math.abs(dx) > 3) {
        const floors = clamp(Math.floor(h / Math.max(2.5, 3.3 * p.up)), 1, 55)
        const maxW = clamp(Math.floor(Math.abs(dx) / Math.max(3.3, p.k * 3.8)), 1, 34)
        for (let f = 1; f <= floors; f++) {
          const t = f / (floors + 0.5)
          const a1 = a + (x1 - a) * t,
            d1 = d + (y1 - d) * t,
            u1 = u + (x2 - u) * t,
            v1 = v + (y2 - v) * t
          line(ctx, a1, d1, u1, v1, type ? '#ffca8a90' : '#101e328c', Math.min(1.9, (h / floors) * 0.4))
          if (type) continue
          for (let k = 0; k < maxW; k++) {
            const seed =
              (Math.imul(id + i, 379) + Math.imul(f, 859) + Math.imul(k, 521) + k * f * 31) >>> 0
            if (seed % 103 > 23) continue
            const l = (k + 0.16) / maxW,
              m = (k + 0.78) / maxW
            line(
              ctx,
              a1 + (u1 - a1) * l,
              d1 + (v1 - d1) * l,
              a1 + (u1 - a1) * m,
              d1 + (v1 - d1) * m,
              seed % 3 ? '#ffd59a' : '#ffefd2',
              Math.min(2.3, (h / floors) * 0.46),
            )
          }
        }
      }
    }
  }
  const roof = taper === 1 ? pts : pts.map((u, i) => u * taper + (i % 2 ? py : px) * (1 - taper))
  if (projectedRoof) path(ctx, projectedRoof)
  else path(ctx, roof, -h)
  ctx.fillStyle = colors[2]
  ctx.fill()
  if (detailed || accent || selected) {
    ctx.lineWidth = selected ? 2 : 1
    ctx.strokeStyle = accent || selected ? '#ffda91' : '#fff4df62'
    ctx.stroke()
    if (!projectedRoof && !type && r * p.k > 11) {
      const inset = roof.map((u, i) => u * 0.65 + (i % 2 ? py : px) * 0.35)
      path(ctx, inset, -h - 1)
      ctx.fillStyle = '#33405a56'
      ctx.fill()
      ctx.lineWidth = 0.7
      ctx.strokeStyle = '#e8eef35c'
      ctx.stroke()
    }
    if (name === 'Britam Tower') {
      const y = py - h,
        tip = y - 67 * p.up
      line(ctx, px, y, px, tip, '#a7cefa', 2)
      for (const s of [-1, 1]) {
        line(ctx, px, y, px + 4 * s, (y + tip) / 2, '#98c6f7')
        line(ctx, px + 4 * s, (y + tip) / 2, px, tip + 10, '#98c6f7')
      }
      ctx.fillStyle = '#ff7663'
      ctx.fillRect(px - 2, tip - 2, 4, 4)
    }
    if (accent && ((r * p.k > 14 && b[9] > 110) || selected)) crane(ctx, px, py - h, p.k)
  }
}
function roads(ctx, p, ways, labels, vehicles, selection) {
  const groups = Array.from({ length: 12 }, () => [new Path2D(), new Path2D()])
  for (const [x, z, r, lanes, flag, name, id, j, c] of ways) {
    if (r === 1 && p.k < 0.29) continue
    const pts = points(p, x, z, c)
    const road = groups[r + 3][flag & 1 ? 1 : 0]
    road.moveTo(pts[0], pts[1])
    let len = 0,
      longest = 0,
      place
    const spans = []
    for (let i = 2; i < pts.length; i += 2) {
      const a = pts[i - 2],
        b = pts[i - 1],
        dx = pts[i] - a,
        dy = pts[i + 1] - b,
        l = Math.hypot(dx, dy)
      road.lineTo(pts[i], pts[i + 1])
      const xx = a + dx * 0.5,
        yy = b + dy * 0.5
      if (l > longest && xx > 55 && yy > 115 && xx < p.width - 50 && yy < p.height - 60) {
        longest = l
        place = [xx, yy, Math.atan2(dy, dx)]
      }
      len += l
      spans.push(len)
    }
    if (name && r > 0 && place && (len > 110 || (r > 3 && len > 72)))
      labels.push([name, ...place, r, len])
    if (r >= 3 && len > 15 && vehicles.length < 420 && !(flag & 2))
      vehicles.push({ pts, spans, len, id: id + j, r })
    if (selection?.id === id || flag & 2) {
      const a = groups[11][0]
      a.moveTo(pts[0], pts[1])
      for (let i = 2; i < pts.length; i += 2) a.lineTo(pts[i], pts[i + 1])
    }
  }
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (let layer = 0; layer < 2; layer++)
    for (let stage = 0; stage < 3; stage++)
      for (let i = 0; i < groups.length; i++) {
        const road = groups[i][layer],
          r = i - 3
        const w = Math.max(0.8, p.k * [26, 4, 3, 3, 3.8, 5, 7.8, 9, 10, 12, 13, 9][i])
        if (stage === 0) {
          ctx.lineWidth = w + Math.max(0.8, p.k * 1.8)
          ctx.strokeStyle = r >= 5 ? '#cea165' : r > 2 ? '#758698' : '#415769'
        } else if (stage === 1) {
          ctx.lineWidth = w
          ctx.strokeStyle =
            r === -2
              ? '#39779a'
              : r === -3
                ? '#677486'
                : r === -1
                  ? '#9b8782'
                  : r >= 5
                    ? '#69564b'
                    : r > 2
                      ? '#384758'
                      : '#344455'
        } else {
          if (r !== -1 && r < 3) continue
          ctx.setLineDash([Math.max(3, p.k * 4), Math.max(4, p.k * 6)])
          ctx.lineWidth = r === 8 ? 2 : 0.8
          ctx.strokeStyle = r === 8 ? '#ffd576' : r === -1 ? '#273442' : r > 4 ? '#f6ca88' : '#b6b6ac8c'
        }
        ctx.stroke(road)
        if (stage === 2) ctx.setLineDash([])
      }
}
export function drawTraffic(ctx, frame, t) {
  const { p, vehicles } = frame
  ctx.clearRect(0, 0, p.width, p.height)
  for (const { pts, spans, len, id, r } of vehicles) {
    const count = Math.min(26, Math.max(1, Math.floor(len / Math.max(18, p.k * 32))))
    let i = 0
    for (let j = 0; j < count; j++) {
      const pos = ((((id * 0.032 + (t * p.k * (r + 5) * count) / len) % 1) + j) / count) * len
      while (i < spans.length - 1 && spans[i] < pos) i++
      const start = spans[i - 1] || 0
      const q = (pos - start) / Math.max(0.01, spans[i] - start)
      const a = 2 * i,
        dx = pts[a + 2] - pts[a],
        dy = pts[a + 3] - pts[a + 1]
      const x = pts[a] + dx * q,
        y = pts[a + 1] + dy * q
      if (x < 0 || x > p.width || y < 0 || y > p.height) continue
      const s = clamp(p.k * 4, 2, 11) / Math.max(0.01, spans[i] - start)
      const hot = (id + j) % 3 === 0
      line(ctx, x, y, x + dx * s, y + dy * s, hot ? '#ff805e' : '#ffe6b7', clamp(p.k * 1.65, 1.25, 4))
    }
  }
}
function drawText(ctx, p, frame, meta, ui) {
  const boxes = [],
    used = new Set()
  frame.textBoxes = boxes
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  function text(name, x, y, size, color, angle = 0) {
    if (x < (p.width < 780 ? p.width * 0.72 : 390) && y > p.height - (p.width < 780 ? 220 : 283)) return
    if (
      used.has(name) ||
      y < (p.width < 780 ? 220 : 152) ||
      y > p.height - 90 ||
      x < 40 ||
      x > p.width - 40
    )
      return
    ctx.font = (size > 12 ? '800 ' : '650 ') + size + 'px "Manrope Variable", sans-serif'
    const width = ctx.measureText(name).width * 0.5
    const w = width * Math.abs(Math.cos(angle)) + 12,
      h = width * Math.abs(Math.sin(angle)) + 13
    if (
      x < w - 5 ||
      x > p.width - w + 5 ||
      boxes.some(([a, b, u, v]) => Math.abs(a - x) < u + w && Math.abs(b - y) < v + h)
    )
      return
    boxes.push([x, y, w, h])
    used.add(name)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#102030e0'
    ctx.lineWidth = 3.5
    ctx.strokeText(name, 0, 0)
    ctx.fillStyle = color
    ctx.fillText(name, 0, 0)
    ctx.restore()
  }
  if (p.k < 0.53) {
    for (const i of [
      0, 36, 8, 29, 16, 34, 25, 20, 26, 5, 11, 19, 27, 32, 15, 24, 23, 10, 3, 31, 6, 21, 13, 39, 40, 9,
      35, 30,
    ]) {
      const a = tour[i],
        pt = p.screen(a.x, a.z)
      text(i === 0 ? 'NAIROBI' : a.name, ...pt, i === 0 ? 17 : 13, i === 0 ? '#ffd67e' : '#f1f4f8')
    }
    if (p.k > 0.06) for (const [n, x, z] of meta.labels) text(n, ...p.screen(x, z), 11, '#c1d2da')
  }
  if (p.k > 0.28) {
    for (const [n, x, z, h] of frame.names.slice(0, 40)) {
      const [a, b] = p.screen(x, z, h)
      text(n, a, b - 9, 11.5, '#fff3d6')
    }
  }
  for (const [n, x, y, angle, r] of frame.labels.sort((a, b) => b[4] - a[4] || b[5] - a[5])) {
    const theta = Math.abs(angle) > Math.PI / 2 ? angle + Math.PI : angle
    if (n.length < 35) text(n, x, y, r > 4 ? 12 : 10.6, r > 4 ? '#ffda94' : '#ebf2f8', theta)
    if (boxes.length > 32) break
  }
}
export function drawMap(ctx, top, p, meta, cache, overview, ui, moving) {
  const { width: w, height: h, k, c, s, v, x, z, screen } = p
  const frame = { p, vehicles: [], buildings: [], labels: [], names: [], ways: [] }
  ctx.fillStyle = '#142437'
  ctx.fillRect(0, 0, w, h)
  top.clearRect(0, 0, w, h)
  const tiles = cache.get(p)
  const detail = clamp((k - 0.18) / 0.17, 0, 1)
  if (overview) {
    ctx.save()
    ctx.transform(k * c, k * v * s, -k * s, k * v * c, ...screen(-20000, -16000))
    if (
      ui.photoBase &&
      ui.surroundings &&
      (x - p.rx < -20000 || x + p.rx > 34000 || z - p.rz < -16000 || z + p.rz > 20000)
    ) {
      // Fade the regional image out beyond the limits of the local raster.
      ctx.drawImage(ui.surroundings, -35000, -25000, 105000, 98000)
      const edges = [
        [-35000, -25000, -26000, -25000],
        [70000, -25000, 61000, -25000],
        [-35000, -25000, -35000, -16000],
        [-35000, 73000, -35000, 64000],
      ]
      for (const edge of edges) {
        const fade = ctx.createLinearGradient(...edge)
        fade.addColorStop(0, '#142437')
        fade.addColorStop(1, 'rgba(20,36,55,0)')
        ctx.fillStyle = fade
        ctx.fillRect(-35000, -25000, 105000, 98000)
      }
      ctx.globalAlpha = clamp((k - 0.017) / 0.025, 0, 1)
    }
    if (ctx.globalAlpha > 0) ctx.drawImage(overview, 0, 0, 54000, 36000)
    ctx.restore()
  }
  if (k < 0.21) {
    areaPath(ctx, p, meta.boundary)
    if (ui.photoBase && k < 0.065) {
      ctx.rect(-4, -4, w + 8, h + 8)
      ctx.fillStyle = 'rgba(10,25,42,' + 0.57 * clamp((0.065 - k) / 0.033, 0, 1) + ')'
      ctx.fill('evenodd')
      areaPath(ctx, p, meta.boundary)
    }
    ctx.strokeStyle = '#ffdb8dc9'
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  const areas = new Map(),
    roadsById = new Map(),
    visible = []
  for (const tile of tiles) {
    if (!ui.photoBase) for (const a of tile.areas) areas.set(a[3], a)
    for (const a of tile.roads) {
      if (a[9] > x + p.rx + 20 || a[10] > z + p.rz + 20 || a[11] < x - p.rx - 20 || a[12] < z - p.rz - 20)
        continue
      if (moving && p.k < 0.32 && a[2] === 1) continue
      roadsById.set(a[6] * 100000 + a[7], a)
    }
    for (const cell of tile.blocks) {
      if (Math.abs(cell.x - x) > p.rx + 250 || Math.abs(cell.z - z) > p.rz + 365) continue
      for (const b of cell.rows) {
        const d = b[0] - x,
          e = b[1] - z,
          px = p.cx + k * (d * c - e * s),
          py = p.cy + k * v * (d * s + e * c)
        const r = (b[7] + 5) * k * 1.5
        if (px < -r || px > w + r || py < -r || py > h + r + Math.abs(b[2]) * p.up) continue
        if (k * k * b[9] < (moving ? 5 : 1.4) && !b[3] && b[5] !== ui.selected?.id) continue
        visible.push([py, b])
      }
    }
  }
  if (tiles.length) {
    ctx.fillStyle =
      'rgba(16,31,47,' + (ui.photoBase ? 0.08 + detail * 0.4 : Math.min(0.82, detail * 0.76)) + ')'
    ctx.fillRect(0, 0, w, h)
    for (const [a, b, kind, id, cs] of areas.values()) {
      path(ctx, points(p, a, b, cs))
      ctx.fillStyle = kind === 'green' ? '#17433e' : kind === 'water' ? '#215578' : '#233346'
      ctx.fill()
      if (kind === 'green') {
        ctx.lineWidth = 1
        ctx.strokeStyle = '#23554b'
        ctx.stroke()
      }
    }
    frame.ways = [...roadsById.values()]
    ctx.save()
    if (ui.photoBase) ctx.globalAlpha = 0.56 + detail * 0.3
    roads(ctx, p, frame.ways, frame.labels, frame.vehicles, ui.selected)
    ctx.restore()
  }
  // Draw in view-depth order, then keep the foreground intact while cars move below it.
  const budget = moving ? 1000 : 4800
  if (visible.length > budget) {
    const size = ([, b]) =>
      (b[5] === ui.selected?.id ? 1e9 : 0) +
      (b[3] ? 200 : 0) +
      b[9] +
      Math.abs(b[2]) * 11 +
      Math.max(0, 165 - Math.hypot(b[0] - x, b[1] - z) * k) * 4
    visible.sort((a, b) => size(b) - size(a))
    visible.length = budget
  }
  visible.sort((a, b) => a[0] - b[0])
  for (const [, b] of visible) {
    const pts = points(p, b[0], b[1], b[6]),
      h = Math.abs(b[2]) * p.up
    if (h > 1.5) {
      ctx.save()
      ctx.translate(h * 0.45, h * 0.18)
      path(ctx, pts)
      ctx.fillStyle = '#060f1b99'
      ctx.fill()
      ctx.restore()
    }
    frame.buildings.push([b, pts, h])
  }
  top.lineJoin = 'round'
  const simple = moving
  for (const [b, pts, h] of frame.buildings) {
    facade(top, p, b, pts, h, b[5] === ui.selected?.id, ui.sites, simple && h < 32, ui.photoBase)
    if (b[4] && (h > 15 || b[9] * k * k > 1200) && b[4].length < 31)
      frame.names.push([b[4], b[0], b[1], Math.abs(b[2])])
  }
  frame.names.sort((a, b) => b[3] - a[3])
  if (ui.sites && k < 0.45) {
    const used = new Set()
    for (const a of ui.siteList) {
      const [u, f] = screen(a.x, a.z)
      if (u < 0 || u > w || f < 0 || f > h) continue
      const key = Math.floor(u / 7) + '/' + Math.floor(f / 7)
      if (used.has(key)) continue
      used.add(key)
      top.fillStyle = '#ff9645b8'
      top.beginPath()
      top.arc(u, f, 2.5, 0, Math.PI * 2)
      top.fill()
    }
  }
  drawText(top, p, frame, meta, ui)
  return frame
}
function inside(pts, x, y) {
  let hit = false
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const a = pts[i],
      b = pts[i + 1],
      c = pts[j],
      d = pts[j + 1]
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit
  }
  return hit
}
export function pick(frame, x, y) {
  const { buildings, p, ways } = frame
  for (let i = buildings.length - 1; i >= 0; i--) {
    const [b, pts, h] = buildings[i]
    const [cx, cy] = p.screen(b[0], b[1]),
      r = p.k * b[7] * 1.6 + 3
    if (Math.abs(cx - x) > r || y > cy + r || y < cy - h - r) continue
    let hit = inside(pts, x, y + h) || inside(pts, x, y)
    for (let j = 0; j < pts.length && !hit; j += 2) {
      const k = (j + 2) % pts.length
      if (pts[j] > x === pts[k] > x) continue
      const edge = pts[j + 1] + ((pts[k + 1] - pts[j + 1]) * (x - pts[j])) / (pts[k] - pts[j])
      hit = y >= edge - h && y <= edge
    }
    if (hit)
      return {
        x: b[0],
        z: b[1],
        h: b[2],
        id: b[5],
        kind: b[3] ? 'Construction' : 'Building',
        name: b[4] || (b[3] ? 'Construction site' : 'Mapped building'),
      }
  }
  let best = 11,
    row = null
  for (const [a, b, r, , flag, name, id, , cs] of ways) {
    if (!name) continue
    const pts = points(p, a, b, cs)
    for (let j = 2; j < pts.length; j += 2) {
      const dx = pts[j] - pts[j - 2],
        dy = pts[j + 1] - pts[j - 1]
      const t = clamp(((x - pts[j - 2]) * dx + (y - pts[j - 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1)
      const d = Math.hypot(x - pts[j - 2] - dx * t, y - pts[j - 1] - dy * t)
      if (d < best) {
        best = d
        row = {
          ...p.ground(x, y),
          kind: flag & 2 ? 'Road works' : r === -2 ? 'River' : r === -1 ? 'Rail' : 'Road',
          name,
          id,
        }
      }
    }
  }
  return row
}
