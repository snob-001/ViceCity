// Demo records only. The view IDs refer to nearby camera stops, not addresses.
// Replace data and interiors with verified listing details before taking enquiries.
const photos = [
  '1484154218962-a197022b5858',
  '1497366754035-f200968a6e72',
  '1497366811353-6870744d04b2',
  '1497366858526-0766cadbe8fa',
  '1505693416388-ac5ce068fe85',
  '1524758631624-e2822e304c36',
  '1560185007-c5ca9d2c014d',
  '1560448204-e02f11c3d0e2',
  '1600210492486-724fe5c67fb0',
  '1600210492493-0946911123ea',
  '1600607687920-4e2a09cf159d',
  '1600607687939-ce8a6c25118c',
]
const sample = [
  {
    id: 'A12',
    name: 'One-bedroom apartment',
    type: 'Apartment',
    view: 2,
    price: 85000,
    area: 68,
    floor: 12,
    images: [8, 0, 4],
    features: ['Furnished', 'Balcony', 'One parking space'],
    description:
      'A bright corner living room opens onto a balcony. The separate bedroom has space for a desk and a double bed.',
  },
  {
    id: 'B18',
    name: 'Corner office suite',
    type: 'Office',
    view: 3,
    price: 160000,
    area: 118,
    floor: 18,
    images: [2, 3],
    features: ['Meeting room', 'Fibre ready', 'Two parking spaces'],
    description:
      'A private meeting room and an open workspace for up to twelve desks, with windows on two sides.',
  },
  {
    id: 'C08',
    name: 'Two-bedroom apartment',
    type: 'Apartment',
    view: 1,
    price: 125000,
    area: 105,
    floor: 8,
    images: [11, 10],
    features: ['Two bathrooms', 'Lift access', 'One parking space'],
    description:
      'An open kitchen and living space with a separate dining area. The main bedroom has an en suite bathroom.',
  },
  {
    id: 'D10',
    name: 'Serviced office',
    type: 'Office',
    view: 5,
    price: 95000,
    area: 64,
    floor: 10,
    images: [1, 5],
    features: ['Shared reception', 'Meeting room', 'Internet included'],
    description:
      'A private team office for six with shared reception, a lounge and access to a bookable meeting room.',
  },
  {
    id: 'E14',
    name: 'Three-bedroom apartment',
    type: 'Apartment',
    view: 3,
    price: 185000,
    area: 146,
    floor: 14,
    images: [7, 6],
    features: ['Two balconies', 'Utility room', 'Two parking spaces'],
    description:
      'A spacious living room with wraparound windows, three bedrooms and a separate utility room.',
  },
  {
    id: 'F06',
    name: 'Furnished studio',
    type: 'Apartment',
    view: 2,
    price: 55000,
    area: 42,
    floor: 6,
    images: [9],
    features: ['Furnished', 'Kitchenette', 'Lift access'],
    description: 'A compact, open-plan studio with a window seat, built-in storage and a kitchenette.',
  },
]
export const roomPhoto = (id) => './rooms/' + photos[id] + '.jpg'
export const formatRent = (n) => 'KSh ' + n.toLocaleString('en-KE')

// Approximate example locations within each neighbourhood, in local metres.
// These coordinates do not identify properties available for rent.
const neighbourhoods = [
  ['Upper Hill', -1490, 565],
  ['Upper Hill', -1060, 1060],
  ['City Square', -98, -152],
  ['Harambee Avenue', 233, 140],
  ['Upper Hill', -1304, 1377],
  ['Upper Hill', -1720, 615],
  ['Westlands', -2360, -2750],
  ['Kilimani', -4050, 517],
  ['Kileleshwa', -3860, -1380],
  ['Lavington', -5730, -912],
  ['Karen', -12950, 3970],
  ['South B', 1527, 2746],
  ['Eastleigh', 2730, -1550],
  ['Kasarani', 7660, -7520],
  ['Embakasi', 9580, 3060],
  ['Parklands', -1300, -2877],
  ['Lang’ata', -4610, 4750],
  ['Runda', -1573, -7703],
  ['Ruai', 18740, -2050],
  ['Donholm', 7181, 1642],
  ['Ngara', 720, -1740],
  ['Gigiri', -1950, -6525],
  ['Imara Daima', 6320, 3826],
  ['Buruburu', 6050, -310],
]
const variants = [
  [1, 132000],
  [2, 110000],
  [0, 79000],
  [2, 99000],
  [4, 176000],
  [5, 31500],
  [3, 64000],
  [0, 36000],
  [2, 49500],
  [1, 118000],
  [2, 72000],
  [4, 210000],
  [0, 28500],
  [0, 38000],
  [5, 34500],
  [3, 135000],
  [0, 51000],
  [2, 48000],
]
export const listings = [
  ...sample,
  ...variants.map(([index, price], i) => ({
    ...sample[index],
    price,
    id: 'N' + (i + 1),
    view: 0,
    floor: 1 + ((i * 3) % 6),
  })),
].map((unit, i) => {
  const [neighbourhood, x, z] = neighbourhoods[i]
  return { ...unit, neighbourhood, x, z }
})
export function filterRentals({
  point = null,
  term = '',
  cap = '',
  filter = 'All',
  saved = [],
  spot = null,
} = {}) {
  const list = listings.filter(
    (u) =>
      (!spot || spot === u.view) &&
      (!cap || u.price <= +cap) &&
      (filter === 'All' || (filter === 'Saved' ? saved.includes(u.id) : u.type + 's' === filter)) &&
      (u.neighbourhood + ' ' + u.name).toLowerCase().includes(term.trim().toLowerCase()),
  )
  const distanceTo = (u) => Math.hypot(point.x - u.x, point.z - u.z)
  return point ? list.sort((a, b) => distanceTo(a) - distanceTo(b)) : list
}
