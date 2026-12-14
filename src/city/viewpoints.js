// X is east, Z is south. Coordinates are metres from the observation deck.
export const stops = [
  {
    name: 'Nairobi',
    area: 'Kenya',
    target: [-166, 64, 95],
    radius: 675,
    yaw: -1.11,
    pitch: 0.323,
    fov: 46,
  },
  {
    name: 'KICC',
    area: 'City Square',
    target: [0, 65, 0],
    radius: 254,
    yaw: -0.82,
    pitch: 0.37,
    fov: 47,
  },
  {
    name: 'Prism Tower',
    area: 'Upper Hill',
    target: [-1582.1, 74, 487.6],
    radius: 284,
    yaw: 1.83,
    pitch: 0.23,
    fov: 47,
  },
  {
    name: 'Britam Tower',
    area: 'Upper Hill',
    target: [-1102, 109, 1252.5],
    radius: 345,
    yaw: -0.36,
    pitch: 0.17,
    fov: 44,
  },
  {
    name: 'Nairobi Expressway',
    area: 'Uhuru Highway',
    target: [-507, 16, 40],
    radius: 208,
    yaw: 0.46,
    pitch: 0.19,
    fov: 53,
  },
]
export const landmarks = [
  { name: 'KICC', id: 1, point: [0, 116, 0] },
  { name: 'Prism Tower', id: 2, point: [-1582.1, 133, 487.6] },
  { name: 'Britam Tower', id: 3, point: [-1102, 200, 1252.5] },
  { name: 'Times Tower', id: 5, point: [87.1, 141, 201.7] },
]
export const towerView = {
  name: 'Times Tower',
  area: 'Harambee Avenue',
  target: [87.1, 74, 201.7],
  radius: 258,
  yaw: 2.67,
  pitch: 0.274,
  fov: 47,
}
export const roofView = {
  name: 'KICC rooftop',
  area: 'City Square',
  target: [0, 101, 0],
  radius: 118,
  yaw: 1.92,
  pitch: 0.18,
  fov: 52,
  roof: 1,
}
export const views = [...stops, towerView, roofView]

export const orbitStep = (id) => (id === 3 ? 5 : 15)
