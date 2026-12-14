// Local coordinates in metres. The OpenStreetMap footprint is 40.6 x 40.5 m,
// rotated about six degrees relative to the north/south grid. Roof detailing
// is a visual reconstruction from the credited Upper Hill photographs.
export const britamProfile = {
  ground: 0,
  lobby: 6.4,
  office: 120.4,
  crown: 132.6,
  tip: 200.1,
  half: 20.3,
  angle: -0.105,
  floors: 31,
}
const tau = 2 * Math.PI
export function britam(x, z, { quad, box, glow, drum, cap, rgb, mul }) {
  const { angle, half, tip, crown, lobby, office, floors } = britamProfile
  const metal = rgb(0x546579),
    blue = rgb(0x253a53),
    trim = rgb(0x9ba6ae),
    rim = rgb(0x344659)
  const red = [1.7, 0.04, 0.04],
    white = [0.46, 0.68, 1.08]
  // Round steel members between arbitrary 3D points, including vertical runs.
  const sub = (a, b) => a.map((v, i) => v - b[i])
  const cross = (a, b) => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
  const unit = (a) => mul(a, 1 / Math.hypot(...a))
  function rod(a, b, r, c, n = 5) {
    const d = unit(sub(b, a)),
      u = unit(cross(d, Math.abs(d[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0])),
      v = cross(d, u)
    function pos(p, i) {
      const t = (tau * i) / n
      return p.map((q, j) => q + r * (Math.cos(t) * u[j] + Math.sin(t) * v[j]))
    }
    for (let i = 0; i < n; i++)
      quad(
        pos(a, i),
        pos(a, i + 1),
        pos(b, i + 1),
        pos(b, i),
        mul(c, 0.78 + 0.21 * Math.cos((i * tau) / n)),
      )
  }
  const loc = (a, u, h, d) => [
    x + u * Math.cos(a) + d * Math.sin(a),
    h,
    z + d * Math.cos(a) - u * Math.sin(a),
  ]
  const centre = (h) => [x, h, z]
  box(x, 0.05, z, 44.2, 1.2, 44.2, rim, angle)
  box(x, 1.25, z, 37.2, 5.5, 37.2, [0.85, 1, 1.1], angle, 2, 0.62, 0.04)
  box(x, 6.08, z, 41.65, 0.63, 41.65, trim, angle)
  const pitch = (office - lobby) / (floors - 1)
  // The square at the lobby becomes a diamond at the roof. Each floor has
  // four shrinking street faces, and four widening diagonal return faces.
  function corner(level, j, edge, extra = 0) {
    const h = lobby + level * pitch,
      t = level / 30
    const d = half - 2.75 * t,
      u = (half - 0.06) * (1 - t) + 0.64 * t
    return loc(angle + (j * tau) / 4, edge * u, h, d + extra)
  }
  for (let j = 0; j < 4; j++) {
    const a = angle + (j * tau) / 4
    const post = (u, h, d) => loc(a, u, h, d)
    for (let col = -2; col <= 2; col++)
      rod(post(col * 8, 1, 19.4), post(col * 8, 6.2, 19.4), 0.46, trim, 8)
    for (let level = 0; level < 30; level++) {
      for (let k = 0; k < 2; k++) {
        const point = (t, e) => (k ? corner(t, j + e, e ? -1 : 1) : corner(t, j, e ? 1 : -1))
        const l = point(level, 0),
          r = point(level, 1),
          L = point(level + 1, 0),
          R = point(level + 1, 1)
        const shade = [0.92, 0.76, 0.62, 0.84][j] * (k ? 1.02 : 0.9)
        // Coherent floor lines despite changing panel widths.
        const tint = mul(k ? [0.76, 0.91, 1.03] : [0.58, 0.84, 1.04], shade)
        quad(l, r, R, L, tint, 9, 1, 1, 1, 0, 0)
        const splice = (q, p) => q.map((v, i) => v + (p[i] - v) * 0.065)
        quad(l, r, splice(r, R), splice(l, L), mul(trim, shade * 0.84))
        if (level % 5 === 0 && level > 1) {
          const nose = (p) => [p[0] + (p[0] - x) * 0.014, p[1] - 0.04, p[2] + (p[2] - z) * 0.014]
          quad(l, r, nose(r), nose(l), rim)
        }
        if (level % 2 === 0 && level > 0) {
          for (let n = 1; n < 5; n++) {
            if ((!k && level > 26) || (k && level < 4)) continue
            const q = l.map((v, i) => v + ((r[i] - v) * n) / 5)
            glow(
              x + (q[0] - x) * 1.022,
              q[1] + 0.1,
              z + (q[2] - z) * 1.022,
              n === 2 ? [0.51, 0.6, 0.78] : [0.17, 0.33, 0.54],
              4.4,
            )
          }
        }
      }
    }
    for (const side of [-1, 1]) {
      // Deep inset joints form the full-height inverted V visible from Upper Hill.
      const edge = (level, inset) => corner(level, j, side, inset)
      const seam = (level, w) => {
        const p = edge(level, 0.24)
        p[0] -= side * Math.cos(a) * w
        p[2] += side * Math.sin(a) * w
        return p
      }
      quad(seam(0, 0), seam(0, 1.95), seam(30, 0.22), seam(30, 0), rgb(0x102435))
      rod(edge(0, 0.29), edge(30, 0.29), 0.17, metal)
      rod(seam(0, 1.96), seam(30, 0.22), 0.098, trim)
    }
    for (let f = 1; f <= 30; f++) {
      const l = corner(f, j, -1, 0.41),
        r = corner(f, j, 1, 0.41),
        u = corner(f, j + 1, -1, 0.41)
      if (f < 29) rod(l, r, 0.066, metal, 4)
      rod(r, u, 0.072, trim, 4)
      if (f % 2 === 0) {
        for (const q of [l, r]) glow(...q, [0.36, 0.55, 1.27], 5.7)
      }
    }
    const e0 = corner(30, j, 1),
      e1 = corner(30, j + 1, -1)
    const top = (n, h) => [
      x + ((e0[0] - x) * (1 - n) + (e1[0] - x) * n) * 0.97,
      h,
      z + ((e0[2] - z) * (1 - n) + (e1[2] - z) * n) * 0.97,
    ]
    const ridge = (t) => crown - (j % 2 ? t : 1 - t) * 5.3
    const q = top(0, ridge(0)),
      b = top(1, ridge(1))
    quad(e0, e1, b, q, rim, 0, 1, 1, 0.6)
    cap([centre(crown - 0.8), q, b], rgb(0x334055))
    rod(q, b, 0.24, trim)
    for (let n = 0; n <= 14; n++) {
      const t = n / 14,
        high = ridge(t)
      rod(top(t, office), top(t, high + 1.08), 0.096, trim, 4)
    }
    rod(top(0, ridge(0) + 0.9), top(1, ridge(1) + 0.9), 0.093, trim)
    glow(q[0], q[1] + 1.1, q[2], red, 7)
  }
  // Penthouse, open maintenance deck and the illuminated rooftop name.
  box(x, 120, z, 24.9, 4.5, 24.9, rim, angle + Math.PI / 4)
  box(x, 123, z, 17.8, 15.65, 17.8, blue, angle)
  drum(x, 133.4, z, 6.6, 6.6, 1.1, blue, 24)
  const letters = [
    ['11110', '11001', '11001', '11110', '11001', '11001', '11110'],
    ['0000', '0000', '1101', '1110', '1100', '1100', '1100'],
    ['11', '00', '11', '11', '11', '11', '11'],
    ['0000', '1100', '1111', '1100', '1100', '1100', '0111'],
    ['00000', '00000', '01110', '00011', '01111', '11011', '01111'],
    ['0000000', '0000000', '1111110', '1101101', '1101101', '1101101', '1101101'],
  ]
  for (let j = 0; j < 4; j++) {
    const a = angle + (j * tau) / 4,
      origin = (u, h) => loc(a, u, h, 9.13)
    const p = origin(0, 133.35)
    box(p[0], p[1], p[2], 20.4, 0.37, 0.5, rim, a)
    let u = -8.18
    letters.forEach((rows, i) => {
      rows.forEach((row, k) => {
        for (const match of row.matchAll(/1+/g)) {
          const len = match[0].length
          const [px, py, pz] = origin(u + (match.index + len / 2) * 0.529, 134 + (6 - k) * 0.65)
          box(
            px,
            py,
            pz,
            len * 0.529,
            0.68,
            0.42,
            i === 2 && k === 0 ? red : [1.16, 1.38, 1.62],
            a,
            0,
            1,
            1,
            1,
          )
        }
      })
      u += (rows[0].length + 1) * 0.529
    })
    for (const u of [-8, -4, 0, 4, 8]) glow(...loc(a, u, 135.7, 9.3), [0.11, 0.24, 0.56], 9)
  }
  // A single spire with an open, interlaced lattice, a collar and a beacon.
  drum(x, 133, z, 2.28, 0.83, tip - 133, [0.28, 0.52, 0.89], 16)
  for (const h of [137, 150, 181, 196.5])
    drum(x, h, z, h > 189 ? 1.5 : 2.48, h > 189 ? 1.5 : 2.48, 0.63, trim, 16)
  const lattice = (i, f, dir) => {
    const t = f / 22,
      a = tau * (i / 4 + dir * t * 0.47) + angle,
      r = 2.33 + 2.55 * Math.sin(t * Math.PI)
    return loc(a, 0, 150.2 + 30.8 * t, r)
  }
  for (let i = 0; i < 4; i++)
    for (const dir of [-1, 1]) {
      for (let f = 0; f < 22; f++) {
        rod(lattice(i, f, dir), lattice(i, f + 1, dir), 0.296, [0.63, 0.89, 1.32])
      }
    }
  for (let i = 0; i < 4; i++) {
    const a = angle + (i * tau) / 4
    rod(loc(a, 0, 137, 2.24), loc(a, 0, 196.6, 0.99), 0.19, [0.47, 0.73, 1.5])
    for (const h of [140, 146, 152, 160, 170, 180]) glow(...loc(a, 0, h, 2.15), [0.06, 0.17, 0.6], 9)
  }
  glow(x, tip + 0.08, z, red, 16)
}
