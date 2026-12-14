import { cameraPath } from './perspective.js'
// Skyframe local projection. Coordinates are metres east and south of KICC.
export const latLon = (x, z) => [-1.2886893 - z / 110574, 36.8231185 + x / 111290]
export const detailURL = (x, z) =>
  'https://www.google.com/maps/search/?api=1&query=' +
  latLon(x, z)
    .map((n) => n.toFixed(6))
    .join('%2C')
export const clamp = (v, a, b) => Math.max(a, Math.min(v, b))
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const metres = (n) => (n < 1000 ? Math.round(n / 10) * 10 + ' m' : (n / 1000).toFixed(1) + ' km')
export const tileKey = (x, z) => Math.floor(x / 2000) + '_' + Math.floor(z / 2000)
export const normal = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
export const dataPath = './atlas/'
export async function loadRecords(file, signal) {
  const response = await fetch(dataPath + file + '.bin', { signal })
  if (!response.ok) throw Error('Map data unavailable')
  const bytes = new Uint8Array(await response.arrayBuffer())
  if (bytes[0] === 31 && bytes[1] === 139)
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).json()
  return JSON.parse(new TextDecoder().decode(bytes))
}
// Curated tour, in metres. The fourth number sets camera width on a laptop.
// Each segment is continuously traversable, including the districts in between.
const route = [
  ['KICC', -4, -18, 930, -0.39, 'City Square · Nairobi CBD', 1],
  ['City centre', -396, -305, 1250, 0.14, 'Kenyatta Avenue · Teleposta Towers', 0],
  ['Uhuru Park', -710, 325, 1650, 0.55, 'Uhuru Highway · Nairobi Expressway', 4],
  ['Upper Hill', -1102, 1253, 1000, 0.26, 'Britam Tower · Hospital Road', 3],
  ['Prism Tower', -1582, 488, 870, -0.64, 'Upper Hill · Third Ngong Avenue', 2],
  ['Kilimani', -3922, 482, 1370, -0.2, 'Yaya Centre · Argwings Kodhek Road'],
  ['Lavington', -5897, -956, 1700, 0.48, 'Lavington Mall · James Gichuru Road'],
  ['Kileleshwa', -3919, -1322, 1520, 0.22, 'Kileleshwa · Riverside'],
  ['Westlands', -2260, -2873, 1440, -0.46, 'Sarit Centre · Waiyaki Way'],
  ['GTC', -1636, -2092, 980, -0.84, 'Westlands · Chiromo'],
  ['Parklands', -1390, -2834, 1510, -0.27, 'Parklands · Museum Hill'],
  ['Gigiri', -2019, -6610, 2000, 0.42, 'Village Market · Limuru Road'],
  ['Runda', -1573, -7793, 2600, 0.07, 'Northern Nairobi'],
  ['Karura Forest', 902, -5440, 4700, -0.22, 'Karura · Forest trails'],
  ['Garden Estate', 4472, -7381, 2050, -0.38, 'Northern Nairobi'],
  ['Kahawa West', 9314, -11322, 2790, 0.13, 'Northern Nairobi'],
  ['Kasarani', 7550, -7350, 2250, 0.63, 'Thika Road · Roysambu'],
  ['Ruaraka', 5843, -5053, 1960, 0.18, 'Thika Road · Outer Ring Road'],
  ['Pangani', 1575, -2631, 1350, -0.27, 'Murang’a Road · Thika Road'],
  ['Ngara', 612, -1677, 1300, -0.51, 'North of the CBD'],
  ['Eastleigh', 2876, -1587, 1400, 0.14, 'First Avenue · Eastleigh'],
  ['Buruburu', 6045, -277, 1570, 0.54, 'Eastlands'],
  ['Umoja', 7600, -700, 1780, 0.3, 'Eastlands'],
  ['Kayole', 10711, -2426, 1800, 0.05, 'Eastlands'],
  ['Mwiki', 12258, -6185, 2460, -0.41, 'Kasarani · Mwiki Road'],
  ['Ruai', 18745, -2178, 3750, -0.24, 'Eastern Nairobi · Kangundo Road'],
  ['Kamulu', 26775, -683, 4900, 0.1, 'Eastern edge · Kangundo Road'],
  ['Donholm', 7207, 1680, 2250, 0.28, 'Eastlands · Outer Ring Road'],
  ['Embakasi', 9640, 2967, 2350, -0.43, 'Embakasi Village'],
  ['JKIA', 11480, 3400, 3260, 0.16, 'Jomo Kenyatta International Airport'],
  ['Imara Daima', 6281, 3813, 1820, 0.46, 'Mombasa Road'],
  ['South B', 1620, 2818, 1540, 0.04, 'Southern Nairobi'],
  ['South C', 524, 3334, 1850, -0.37, 'Southern Nairobi'],
  ['Wilson Airport', -968, 3692, 2850, -0.17, 'Lang’ata Road'],
  ['Nairobi National Park', 1950, 8730, 14600, 0.01, 'Southern Nairobi · Protected landscape'],
  ['Lang’ata', -4613, 4888, 2120, 0.45, 'Lang’ata Road'],
  ['Karen', -12930, 3786, 2300, -0.2, 'Karen Shopping Centre · Ngong Road'],
  ['Ngong Road', -6789, 985, 1790, -0.49, 'The Junction Mall'],
  ['Kibera', -3797, 2504, 2120, 0.12, 'Southwest Nairobi'],
  ['Nairobi West', -2, 2213, 1690, 0.58, 'Southern Nairobi'],
  ['Industrial Area', 2345, 1752, 2250, 0.25, 'Enterprise Road'],
  ['Times Tower', 87, 202, 930, -0.46, 'Harambee Avenue · Nairobi CBD', 5],
]
export const tour = route.map(([name, x, z, span, yaw, subtitle, model], i) => ({
  name,
  x,
  z,
  span,
  yaw,
  subtitle,
  model,
  i,
  kind: 'District',
}))
export const district = (name) => tour.find((d) => d.name === name)
export function nearestTo(pt, arr = tour) {
  let best = arr[0],
    min = Infinity
  for (const row of arr) {
    const d = distance(row, pt)
    if (d < min) {
      best = row
      min = d
    }
  }
  return best
}
export function flight(progress) {
  const n = clamp(progress, 0, tour.length - 1),
    i = Math.floor(n),
    a = tour[i],
    b = tour[i + 1] || a,
    u = n - i
  const t = u * u * (3 - 2 * u)
  return cameraPath(a, b, t, distance(a, b))
}
// Orthographic projection with independent azimuth, elevation and metric zoom.
export function project(camera, width, height) {
  const { x, z, pitch, yaw, span } = camera,
    k = Math.min(width * 1.52, height * 1.72) / span
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    v = Math.sin(pitch),
    up = Math.cos(pitch) * k
  const cx = width / 2,
    cy = height * 0.54
  const screen = (a, b, h = 0) => [
    cx + k * ((a - x) * c - (b - z) * s),
    cy + v * k * ((a - x) * s + (b - z) * c) - up * h,
  ]
  const ground = (a, b) => {
    const dx = (a - cx) / k,
      dz = (b - cy) / (v * k)
    return { x: x + c * dx + s * dz, z: z + c * dz - s * dx }
  }
  const dx = (width * 0.5) / k,
    dz = (height * 0.54) / k / v
  return {
    screen,
    ground,
    c,
    s,
    k,
    v,
    up,
    cx,
    cy,
    width,
    height,
    x,
    z,
    rx: Math.abs(dx * c) + Math.abs(dz * s),
    rz: Math.abs(dx * s) + Math.abs(dz * c),
  }
}
export function lookupRows(values) {
  return values.map(([name, kind, x, z, h, id]) => ({ name, kind, x, z, h, id, key: normal(name) }))
}
export function searchPlaces(q, records, here) {
  const key = normal(q)
  if (!key) return tour
  return [...tour, ...records]
    .filter((r) => (r.key || normal(r.name)).includes(key))
    .sort((a, b) => score(b) - score(a) || distance(here, a) - distance(here, b))
    .slice(0, 12)
  function score(o) {
    const k = o.key || normal(o.name)
    return (
      (k === key ? 50 : k.startsWith(key) ? 20 : 0) + (o.kind === 'District' ? 10 : 0) - k.length / 100
    )
  }
}
