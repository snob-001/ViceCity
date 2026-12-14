import { britam as buildBritam } from './britam.js'
import { city, traffic, carColors, pave } from './streets.js'
export { traffic, carColors }
// Static city geometry uses a single indexed mesh. The deterministic seed makes
// all landmarks, roofs, lamps and streets repeatable in the fallback renders.
const tau = Math.PI * 2
const rgb = (n) => [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
const mul = (c, f) => [c[0] * f, c[1] * f, c[2] * f]
const ink = rgb(0x111a2b),
  stone = rgb(0x9093a5),
  gold = rgb(0xffb556)
const amber = [1.35, 0.61, 0.18],
  ice = [0.67, 0.87, 1.15],
  red = [1.5, 0.048, 0.01]
const ceiling = rgb(0xffe3aa)
const ring = (x, y, z, r, n = 32, a = 0) =>
  Array.from({ length: n }, (_, i) => {
    const angle = a + (i * tau) / n
    return [x + r * Math.sin(angle), y, z + r * Math.cos(angle)]
  })
export function buildWorld({ parked = false, onFeature, landmarksOnly = false } = {}) {
  let seed = 48827
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const between = (a, b) => a + (b - a) * rand()
  const pick = (arr) => arr[Math.floor(rand() * arr.length)]
  const mesh = [],
    indices = [],
    glows = []
  function glow(x, y, z, c, size) {
    glows.push(x, y, z, ...c, size)
  }
  function quad(a, b, c, d, col, type = 0, u = 1, v = 1, dark = 1, u0 = 0, v0 = 0) {
    const id = mesh.length / 9
    const base = dark === 1 ? col : mul(col, dark)
    mesh.push(
      ...a,
      ...base,
      u0,
      v0 + v,
      type,
      ...b,
      ...base,
      u0 + u,
      v0 + v,
      type,
      ...c,
      ...col,
      u0 + u,
      v0,
      type,
      ...d,
      ...col,
      u0,
      v0,
      type,
    )
    indices.push(id, id + 1, id + 2, id, id + 2, id + 3)
  }
  function cap(points, col) {
    const id = mesh.length / 9
    for (const p of points) mesh.push(...p, ...col, 0, 0, 0)
    for (let i = 2; i < points.length; i++) indices.push(id, id + i - 1, id + i)
  }
  function walls(base, top, col, type = 0, u = 1, v = 1, dark = 1, closed = true) {
    const n = base.length
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n
      const dx = base[j][0] - base[i][0],
        dz = base[j][2] - base[i][2]
      const l = Math.hypot(dx, dz)
      const f = 0.7 + 0.3 * ((dx * 0.48 + dz * 0.88) / l)
      const tint = mul(col, f)
      quad(
        base[i],
        base[j],
        top[j],
        top[i],
        tint,
        type,
        u < 0 ? Math.max(1, Math.round(l / -u)) / 32 : u,
        v,
        dark,
        (i % 8) * 0.125,
      )
    }
    if (closed) cap(top, col)
  }
  function square(x, y, z, w, d, angle = 0) {
    const c = Math.cos(angle),
      s = Math.sin(angle)
    return [
      [-w, d],
      [w, d],
      [w, -d],
      [-w, -d],
    ].map(([i, j]) => [x + 0.5 * (i * c + j * s), y, z + 0.5 * (j * c - i * s)])
  }
  function box(x, y, z, w, h, d, c, angle = 0, type = 0, u = 1, v = 1, dark = 0.68) {
    const base = square(x, y, z, w, d, angle)
    walls(
      base,
      base.map(([a, b, c]) => [a, b + h, c]),
      c,
      type,
      u,
      v,
      dark,
    )
  }
  function drum(x, y, z, r, rt, h, col, n = 40, type = 0, u = 1, v = 1, dark = 0.74, a = 0) {
    walls(ring(x, y, z, r, n, a), ring(x, y + h, z, rt, n, a), col, type, u, v, dark)
  }
  function bar(a, b, width, col) {
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      l = Math.hypot(dx, dz) || 1
    const shift = (p, f) => [p[0] + (dz / l) * f * width, p[1], p[2] - (dx / l) * f * width]
    quad(shift(a, -0.5), shift(a, 0.5), shift(b, 0.5), shift(b, -0.5), col)
    quad(
      [a[0], a[1] - width * 0.5, a[2]],
      [b[0], b[1] - width * 0.5, b[2]],
      [b[0], b[1] + width * 0.5, b[2]],
      [a[0], a[1] + width * 0.5, a[2]],
      col,
    )
  }
  function beacon(x, y, z, h = 6) {
    box(x, y, z, 0.48, h, 0.48, ink)
    glow(x, y + h, z, red, 13)
  }
  // Kenyatta International Convention Centre: ribs, drum, cantilevered roof,
  // lettering, service core, plaza and the adjacent conical amphitheatre.
  function kicc(x, z) {
    const terracotta = rgb(0xc09272)
    drum(x, 0, z, 40, 40, 5, stone, 48, 3, 0.04, 0.04)
    drum(x, 5, z, 21.6, 21.6, 92, [1.26, 1.02, 0.86], 64, 1, 2 / 32, 25 / 32, 0.4)
    for (let i = 0; i < 48; i++) {
      const a = (tau * i) / 48,
        dx = Math.sin(a),
        dz = Math.cos(a)
      box(x + dx * 22.1, 4, z + dz * 22.1, 1.12, 95, 2.3, terracotta, a)
      if (i % 2 === 0) glow(x + dx * 23.4, 8, z + dz * 23.4, amber, 11)
    }
    for (let y = 9; y < 97; y += 3.68) drum(x, y, z, 22.24, 22.24, 0.52, rgb(0xa47758), 48)
    drum(x, 96, z, 23, 28, 6, terracotta, 64)
    drum(x, 101, z, 28.15, 28.15, 1.3, gold, 64)
    drum(x, 102, z, 28, 28, 4.6, ink, 64, 1, 2 / 32, 1 / 32)
    drum(x, 106.6, z, 29.5, 29.5, 1.1, ceiling, 64)
    drum(x, 107.7, z, 29.25, 26.5, 4, terracotta, 64)
    drum(x, 111.7, z, 26.9, 26.9, 1.1, ink, 64)
    drum(x, 112.8, z, 26.8, 26.8, 1.4, stone, 64)
    drum(x, 114.2, z, 25, 25, 0.2, rgb(0x363a42), 64)
    for (let i = 0; i < 4; i++) {
      const a = 0.32 + (tau * i) / 4,
        dx = Math.sin(a),
        dz = Math.cos(a)
      const sign = (s, h) => [x + 28.65 * dx + s * 9.6 * dz, h, z + 28.65 * dz - s * 9.6 * dx]
      quad(sign(-1, 102), sign(1, 102), sign(1, 106.7), sign(-1, 106.7), stone, 7)
      glow(x + dx * 26, 115, z + dz * 26, red, 9)
    }
    const paint = rgb(0xead595)
    for (const offset of [-4, 4]) box(x + offset, 114.45, z, 1.6, 0.11, 12, paint)
    box(x, 114.45, z, 8, 0.12, 1.5, paint)
    const rings = ring(x, 114.5, z, 15, 60),
      inside = ring(x, 114.5, z, 14.2, 60)
    walls(inside, rings, paint, 0, 1, 1, 1, false)
    box(x - 18, 2, z - 12, 13, 110, 15, rgb(0xb88d73), -0.48)
    beacon(x - 17, 114, z - 12, 11)
    for (let i = 0; i < 48; i++) {
      let a = (i * tau) / 48
      glow(x + Math.sin(a) * 29.8, 107, z + Math.cos(a) * 29.8, [0.6, 0.36, 0.12], 8)
    }
    const ax = x - 50,
      az = z + 27
    drum(ax, 0, az, 29, 29, 9, stone, 48, 1, 0.04, 0.06)
    drum(ax, 9, az, 33, 6, 25, terracotta, 64)
    for (let j = 0; j < 36; j++) {
      const a = (tau * j) / 36
      bar(
        [ax + 33.4 * Math.sin(a), 9, az + 33.4 * Math.cos(a)],
        [ax + 6.4 * Math.sin(a), 34, az + 6.4 * Math.cos(a)],
        0.76,
        rgb(0xe3be98),
      )
    }
    drum(ax, 34, az, 6.4, 6.4, 2, ceiling)
    box(x + 11, 0, z - 38, 84, 13, 27, stone, 0, 3, -2.9, 0.1)
  }
  // Alternating triangular glass facets and bright seams from the close-up.
  function prism(x, z) {
    box(x, 0, z, 66, 9, 61, stone, 0, 1, -2.8, 0.08)
    const levels = [9, 25, 41, 57, 73, 89, 105, 121, 133]
    const layers = levels.map((y, i) =>
      ring(x, y, z, i % 2 ? 25 : 21.6, 4, (i % 2 ? 0.25 : 0) * Math.PI + 0.34),
    )
    for (let j = 1; j < layers.length; j++) {
      const b = layers[j - 1],
        t = layers[j]
      for (let i = 0; i < 4; i++) {
        const k = (i + 1) % 4,
          m = j % 2 ? i : k
        const face = (a, b, c, up, bright) => {
          const color = bright ? [0.68, 0.97, 1.29] : [0.19, 0.38, 0.67],
            o = i * 0.125
          const offset = mesh.length / 9,
            h = j === 8 ? 0.09375 : 0.15625
          mesh.push(
            ...a,
            ...color,
            o,
            up ? h : 0,
            2,
            ...b,
            ...color,
            o + 0.5,
            up ? h : 0,
            2,
            ...c,
            ...color,
            o + 0.25,
            up ? 0 : h,
            2,
          )
          indices.push(offset, offset + 1, offset + 2)
          bar(a, c, 0.53, rgb(0x9bbdd5))
          bar(b, c, 0.53, rgb(0x9bbdd5))
        }
        face(b[i], b[k], t[m], true, (i + j) % 2)
        face(t[i], t[k], b[j % 2 ? k : i], false, (i + j + 1) % 2)
      }
    }
    cap(layers[8], ink)
    for (const i of [0, 1, 2, 3]) {
      const a = layers[8][i],
        b = layers[8][(i + 1) % 4]
      bar(a, b, 2.2, [1.55, 1.6, 1.8])
      glow(...a, ice, 19)
      beacon(a[0], 133, a[2], 3)
    }
  }
  function britam(x, z) {
    buildBritam(x, z, { quad, box, glow, drum, cap, rgb, mul })
  }
  function times(x, z) {
    const wall = rgb(0xa5a299)
    box(x, 0, z, 72, 13, 58, wall, 0, 3, -2.5, 0.12)
    box(x, 12, z, 46, 115, 36, [1, 1.06, 1.07], 0, 1, -2.1, 1)
    for (let i = -3; i <= 3; i++) {
      box(x + i * 6.8, 12, z, 1.55, 116, 38, wall)
    }
    for (const side of [-1, 1]) {
      box(x + side * 23, 12, z, 6, 119, 39, wall, 0, 3, -2.5, 1.0)
      box(x + side * 24, 12, z, 6, 120, 5, wall)
      for (let i = -2; i <= 2; i++) box(x + side * 26, 12, z + i * 8, 1.2, 117, 1.6, wall)
    }
    for (let j = 15; j < 129; j += 7.1) box(x, j, z, 48, 0.74, 36.8, wall)
    box(x, 127, z, 53, 6, 40, stone)
    box(x, 133, z, 46, 4, 34, ink)
    box(x, 137, z, 39, 1.3, 31, ceiling)
    box(x, 138, z, 21, 5, 17, stone)
    beacon(x, 143, z, 10)

    for (const side of [-1, 1]) {
      box(x, 12, z + side * 18.2, 12, 116, 3, ink, 0, 2, -2, 1)
      box(x, 128, z + side * 20, 44, 1, 2, ceiling)
      for (const d of [-1, 1]) box(x + 6 * d, 12, z + side * 20, 1, 119, 2, wall)
    }
  }
  function tree(x, z, s) {
    const n = 7,
      y = s * 0.68
    const m = ring(x, y, z, s * 0.78, n, rand())
    m.forEach((p) => (p[1] *= 1 + 0.17 * Math.sin(p[0] * 2.4)))
    const tint = pick([rgb(0x182a31), rgb(0x2b3833), rgb(0x15262a), rgb(0x27383a)])
    const id = mesh.length / 9
    mesh.push(x, s * 1.3, z, ...tint, 0, 0, 0, x, 0, z, ...ink, 0, 0, 0)
    for (let i = 0; i < n; i++) {
      mesh.push(...m[i], ...mul(tint, between(0.22, 0.88)), 0, 0, 0)
      const a = id + i + 2,
        b = id + ((i + 1) % n) + 2
      indices.push(id, a, b, id + 1, b, a)
    }
  }

  function mapMesh(coords, y, tint, triangles) {
    const offset = mesh.length / 9
    const points = []
    for (let i = 0; i < coords.length; i += 2) {
      const p = [coords[i], y, coords[i + 1]]
      mesh.push(...p, ...tint, 0, 0, 0)
      points.push(p)
    }
    for (const i of triangles) indices.push(offset + i)
    return points
  }
  function district() {
    for (const [water, outline, tri, trees] of city.parks) {
      mapMesh(outline, water ? 0.104 : 0.075, water ? [0.14, 0.26, 0.35] : [0.1, 0.22, 0.185], tri)
      for (let i = 0; i < trees.length; i += 2) tree(trees[i], trees[i + 1], between(3.6, 10.5))
    }
    for (const feature of city.buildings) {
      const [height, outline, tri, , name] = feature
      const start = indices.length / 3
      const surface = pick([1, 1, 2, 3, 4, 3])
      const roof = pick([rgb(0x535763), rgb(0x353d4e), rgb(0x757479), rgb(0x5d5052)])
      const top = mapMesh(outline, height, roof, tri)
      const base = top.map(([x, , z]) => [x, 0, z])
      const tint =
        name === 'Cooperative Bank House'
          ? [0.78, 1.16, 1.05]
          : pick([
              [0.94, 0.92, 0.99],
              [0.96, 1.04, 1.24],
              [1.13, 0.94, 0.82],
              [0.91, 0.91, 1.06],
            ])
      walls(
        base,
        top,
        tint,
        surface,
        -between(2, 3.4),
        Math.max(1, Math.round(height / 3.6)) / 32,
        0.45,
        false,
      )
      if (height > 29) {
        let x = 0,
          z = 0
        for (const pt of top) {
          x += pt[0] / top.length
          z += pt[2] / top.length
        }
        box(x, height, z, 6.5, 3.2, 7, mul(roof, 0.74))
        box(x, height + 3.2, z, 7, 0.24, 7.5, roof)
        for (const sign of [-1, 1]) {
          box(x + sign * 5, height, z - 2, 2.3, 1.4, 3.6, mul(roof, 1.13))
          drum(x + sign * 5, height + 1.41, z - 2, 0.85, 0.8, 0.14, ink, 8)
          box(x + sign * 5, height, z + 2, 1.7, 1.23, 2.7, mul(roof, 0.57))
        }
        for (let j = 0; j < top.length; j++) {
          const a = top[j],
            b = top[(j + 1) % top.length]
          bar(a, b, 0.42, mul(roof, 1.26))
        }
        if (height > 54) {
          beacon(x, height + 3, z, between(3, 9))
          for (let j = 0; j < top.length; j++) {
            const a = top[j],
              b = top[(j + 1) % top.length]
            bar(a, b, 0.54, mul(ceiling, 0.61))
            if (j % 2 === 0) box(a[0], 0, a[2], 0.7, height, 0.7, stone)
          }
        }
      }
      onFeature?.(start, indices.length / 3, feature)
    }
  }
  function highlight(id, draw) {
    const start = indices.length / 3
    draw()
    onFeature?.(start, indices.length / 3, id)
  }
  if (!landmarksOnly) box(0, -3, 0, 8700, 3, 8700, rgb(0x202631))
  drum(0, -520, 0, 4200, 4200, 3750, [1, 1, 1], 40, 8)
  if (!landmarksOnly) pave({ glow, quad, box, bar, stone, ink })
  highlight(1, () => kicc(0, 0))
  highlight(2, () => prism(-1582.1, 487.6))
  highlight(3, () => britam(-1102, 1252.5))
  highlight(5, () => times(87.1, 201.7))
  if (!landmarksOnly) district()
  if (parked) {
    traffic()(0, (i, x, y, z, a) => {
      box(x, y, z, 1.84, 1, 3.95, carColors[i % carColors.length], a)
      box(x, y + 1, z, 1.64, 0.62, 2.46, ink, a)
    })
  }
  return {
    vertices: new Float32Array(mesh),
    indices: new Uint32Array(indices),
    glows: new Float32Array(glows),
  }
}
