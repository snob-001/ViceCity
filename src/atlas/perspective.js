const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))

// Camera and inverse ground projection in metres. Positive Z points south.
export function perspective(camera, width, height) {
  const { x, z, yaw } = camera
  const cx = width / 2,
    cy = height / 2,
    aspect = width / height
  const fov = 47 + clamp((1 - aspect) * 26, 0, 12)
  const f = cy / Math.tan((fov * Math.PI) / 360)
  const s = Math.sin(yaw),
    c = Math.cos(yaw)
  const radius = camera.span,
    elevation = camera.elevation ?? 0
  const pitch = clamp(camera.pitch, 0.14, 1.566)
  const v = Math.sin(pitch),
    u = Math.cos(pitch)
  const eye = [x + radius * u * s, elevation + radius * v, z + radius * u * c]
  const depth = (a, b, h = 0) => radius - ((a - x) * s + (b - z) * c) * u - (h - elevation) * v
  function screen(a, b, h = 0) {
    const along = (a - x) * s + (b - z) * c,
      d = radius - along * u - (h - elevation) * v
    if (d <= 1) return [-1e5, -1e5]
    return [cx + (f * ((a - x) * c - (b - z) * s)) / d, cy + (f * (v * along - u * (h - elevation))) / d]
  }
  function ground(a, b) {
    const slope = (b - cy) / f
    const along = clamp(
      (slope * (radius + elevation * v) - elevation * u) / Math.max(0.001, v + slope * u),
      -3200,
      radius * u + 500,
    )
    const cross = ((a - cx) / f) * (radius + elevation * v - along * u)
    return { x: x + along * s + cross * c, z: z + along * c - cross * s }
  }
  const k = f / radius,
    reach = clamp(1800 + radius * 0.48, 1800, 2700)
  return {
    x,
    z,
    c,
    s,
    k,
    up: k * u,
    v,
    u,
    width,
    height,
    cx,
    cy,
    eye,
    f,
    fov,
    elevation,
    radius,
    depth,
    ground,
    screen,
    rx: reach,
    rz: reach,
    perspective: true,
  }
}

// Each stop is framed at street or tower scale. More distant views preserve
// airports and open landscapes at a useful scale without leaving the flight.
const views = {
  KICC: [255, 0.32, 63, -0.82],
  'City centre': [433, 0.35, 48, -0.94],
  'Uhuru Park': [520, 0.28, 22, -0.64],
  'Upper Hill': [354, 0.195, 108, -0.36],
  'Prism Tower': [288, 0.24, 75, 1.83],
  Westlands: [486, 0.31, 45, -0.56],
  GTC: [401, 0.28, 78, -0.46],
  'Times Tower': [275, 0.251, 73, 2.67],
  'Nairobi National Park': [1390, 0.52, 15, -0.1],
  JKIA: [970, 0.43, 18, 0.52],
  'Wilson Airport': [725, 0.38, 18, 0.1],
  'Karura Forest': [764, 0.43, 18, -0.58],
}
export function districtCamera(d) {
  const [radius, pitch, elevation, yaw] = views[d.name] || [
    clamp(240 + d.span * 0.076, 295, 602),
    0.355,
    22,
    d.yaw,
  ]
  return { radius, pitch, elevation, yaw }
}
export function cameraPath(a, b, t, metres) {
  const p = districtCamera(a),
    q = districtCamera(b)
  const rise = 4 * t * (1 - t)
  const between = (a, b) => a + (b - a) * t
  const turn = Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw))
  return {
    x: between(a.x, b.x),
    z: between(a.z, b.z),
    yaw: p.yaw + turn * t,
    span: between(p.radius, q.radius) + Math.min(560, metres * 0.25) * rise,
    pitch: between(p.pitch, q.pitch) + 0.135 * rise,
    elevation: between(p.elevation, q.elevation) + rise * 20,
  }
}
