import { ShapeUtils, Vector2 } from 'three'

// Shared vertex layout with the detailed downtown landmarks. Positions in metres.
const models = new Set([
  'Kenyatta International Convention Centre',
  'Prism Tower',
  'Britam Tower',
  'Times Tower',
])
const tints = [
  [1.16, 1.22, 1.24],
  [1.35, 1.18, 1.05],
  [1.06, 1.3, 1.42],
  [1.21, 1.32, 1.42],
  [1.14, 1.11, 1.23],
]
const roofs = [
  [0.4, 0.46, 0.54],
  [0.53, 0.53, 0.56],
  [0.52, 0.47, 0.46],
  [0.36, 0.4, 0.48],
  [0.61, 0.53, 0.5],
]
const mul = (color, k) => [color[0] * k, color[1] * k, color[2] * k]
const gray = [0.49, 0.51, 0.56],
  warm = [0.98, 0.76, 0.47],
  asphalt = [0.1, 0.125, 0.165]
export const buildingItem = (b) => ({
  x: b[0],
  z: b[1],
  h: b[2],
  id: b[5],
  kind: b[3] ? 'Construction' : 'Building',
  name: b[4] || (b[3] ? 'Construction site' : 'Mapped building'),
})
export function makeChunk(rows = [], streets = [], areas = []) {
  const v = [],
    tri = [],
    features = []
  function face(a, b, c, d, color, mode = 0, w = 1, h = 1, t = 0, u = 0) {
    const n = v.length / 9
    v.push(
      ...a,
      ...color,
      u,
      t + h,
      mode,
      ...b,
      ...color,
      u + w,
      t + h,
      mode,
      ...c,
      ...color,
      u + w,
      t,
      mode,
      ...d,
      ...color,
      u,
      t,
      mode,
    )
    tri.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  function slab(x, y, z, w, h, d, col) {
    const pts = [
      [x - w, y, z - d],
      [x + w, y, z - d],
      [x + w, y, z + d],
      [x - w, y, z + d],
    ]
    const top = pts.map(([a, , b]) => [a, y + h, b])
    face(...top, col)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      face(pts[i], pts[j], top[j], top[i], mul(col, i % 2 ? 0.77 : 0.54))
    }
  }
  function shape(x, z, cs, h, color, mode = 0) {
    const pts = [],
      ring = [],
      start = v.length / 9
    for (let i = 0; i < cs.length; i += 2) {
      const a = x + cs[i] * 0.25,
        b = z + cs[i + 1] * 0.25
      pts.push([a, h, b])
      ring.push(new Vector2(a, b))
      v.push(a, h, b, ...color, 0, 0, mode)
    }
    if (pts.length === 4) tri.push(start, start + 1, start + 2, start, start + 2, start + 3)
    else
      for (const t of ShapeUtils.triangulateShape(ring, []))
        tri.push(start + t[0], start + t[1], start + t[2])
    return pts
  }
  for (const [x, z, type, , coords] of areas) {
    if (type === 'urban' || coords.length > 4600) continue
    shape(
      x,
      z,
      coords,
      type === 'water' ? 0.072 : 0.035,
      type === 'water' ? [0.19, 0.41, 0.55] : [0.15, 0.32, 0.245],
      type === 'water' ? 16 : 15,
    )
  }
  for (const b of rows) {
    const [x, z, height, site, name, id, coords, r, sign, area] = b
    if (models.has(name) || (Math.hypot(x + 50, z - 27) < 22 && !name)) continue
    const first = tri.length / 3
    const h = Math.max(0.14, Math.abs(height)),
      seed = Math.abs(id)
    const roof = roofs[seed % roofs.length],
      color = tints[seed % tints.length]
    const surface = site ? 13 : h > 60 ? 2 : 1 + (seed % 4)
    const top = shape(x, z, coords, h, roof, site ? 14 : 0)
    const floors = Math.max(1, Math.round(h / 3.45))
    for (let j = 0; j < top.length; j++) {
      const a = top[j],
        b = top[(j + 1) % top.length]
      const dx = b[0] - a[0],
        dz = b[2] - a[2],
        len = Math.hypot(dx, dz)
      if (len < 0.05) continue
      const light = 0.87 + 0.27 * (((dx * 0.52 + dz * 0.85) * sign) / len)
      const base = [a[0], 0, a[2]],
        end = [b[0], 0, b[2]]
      face(
        base,
        end,
        b,
        a,
        mul(color, light),
        surface,
        Math.max(1, Math.round(len / 2.6)) / 32,
        floors / 32,
        0,
        ((seed + j) % 8) / 8,
      )
      if (h > 27 && len > 2) {
        face(
          [a[0], h - 0.85, a[2]],
          [b[0], h - 0.85, b[2]],
          [b[0], h + 0.5, b[2]],
          [a[0], h + 0.5, a[2]],
          mul(gray, light),
          0,
        )
      }
    }
    if (h > 19 && r > 6 && area > 105 && !site) {
      const n = Math.min(5, r * 0.24)
      slab(x, h, z, n, Math.min(4, h * 0.07), n * 0.78, mul(roof, 0.79))
      if (h > 60) {
        slab(x + n, h, z, n * 0.08, 6, n * 0.08, gray)
        slab(x + n, h + 6, z, 0.32, 0.64, 0.32, [1.4, 0.1, 0.035])
        slab(x - n, h, z + 1, 1.7, 1.5, 2.4, gray)
      }
    }
    if (site && area > 200 && (seed % 4 === 0 || h > 26)) {
      const ht = h + 13
      slab(x, 0, z, 0.58, ht, 0.58, warm)
      slab(x + 6, ht - 3, z, 15, 0.8, 0.6, warm)
      slab(x - 8, ht - 4, z, 1.8, 1.3, 1.1, gray)
      slab(x + 16, ht - 11, z, 0.09, 8, 0.09, gray)
    }
    features.push([first, tri.length / 3, b])
  }
  for (const [x, z, rank, lanes, flags, name, id, offset, cs] of streets) {
    const raised = flags & 1,
      y = raised ? 8.6 : 0.196 + rank * 0.025
    let along = (offset + Math.abs(id % 37)) * 2
    const first = tri.length / 3
    const half =
      rank === -3
        ? 19
        : rank === -2
          ? 3.4
          : rank === -1
            ? 1.9
            : Math.min(10.4, Math.max(2.2, lanes * 1.68, rank * 0.95))
    for (let i = 2; i < cs.length; i += 2) {
      const a = x + cs[i - 2] * 0.25,
        b = z + cs[i - 1] * 0.25,
        dx = (cs[i] - cs[i - 2]) * 0.25,
        dz = (cs[i + 1] - cs[i - 1]) * 0.25
      const len = Math.hypot(dx, dz)
      if (len < 0.1) continue
      function point(u, t, dy = 0) {
        return [a + (u * dx + t * dz) / len, y + dy, b + (u * dz - t * dx) / len]
      }
      function strip(width, dy, tint, kind = 0) {
        face(
          point(-0.38, -width, dy),
          point(-0.38, width, dy),
          point(len + 0.38, width, dy),
          point(len + 0.38, -width, dy),
          tint,
          kind,
          1,
          len / 29,
          along / 29,
        )
      }
      if (rank >= 2) strip(half + 0.86, -0.11, gray)
      strip(
        half,
        0,
        rank === -2 ? [0.12, 0.36, 0.45] : flags & 2 ? [0.59, 0.39, 0.17] : asphalt,
        rank < 1 || flags & 2 ? 0 : rank <= 2 ? 5 : lanes >= 3 ? 11 : 10,
      )
      if (raised) {
        for (const side of [-half, half])
          face(
            point(0, side, -1.7),
            point(len, side, -1.7),
            point(len, side, 0.55),
            point(0, side, 0.55),
            gray,
          )
        for (let f = 8; f < len; f += 27) {
          const [u, , v] = point(f, 0)
          slab(u, 0, v, 1.15, 8.5, 1.3, gray)
        }
      }
      along += len
    }
    if (name)
      features.push([
        first,
        tri.length / 3,
        { kind: flags & 2 ? 'Road works' : rank < 1 ? 'Route' : 'Road', id, name },
      ])
  }
  return { vertices: new Float32Array(v), indices: new Uint32Array(tri), features }
}

// A cell is kept small enough to triangulate on demand even in dense districts.
const groups = new WeakMap()
export function chunks(tile) {
  if (groups.has(tile)) return groups.get(tile)
  const cells = new Map()
  const cell = (x, z) => {
    const a = Math.floor(x / 500),
      b = Math.floor(z / 500),
      key = a + '_' + b
    if (!cells.has(key))
      cells.set(key, { x: 500 * a + 250, z: 500 * b + 250, rows: [], roads: [], areas: [] })
    return cells.get(key)
  }
  for (const block of tile.blocks) for (const b of block.rows) cell(b[0], b[1]).rows.push(b)
  for (const r of tile.roads) cell(r[0], r[1]).roads.push(r)
  for (const a of tile.areas) cell(a[0], a[1]).areas.push(a)
  const result = [...cells.values()]
  groups.set(tile, result)
  return result
}
