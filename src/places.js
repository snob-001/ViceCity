import { tour, latLon } from './atlas/geo.js'
// Survey positions are WGS84. Camera heights are offsets above local ground.
export const places = {
  city: ['Central Nairobi', -1.2886893, 36.8231185, 1680, 118, 53, 40],
  kicc: ['KICC', -1.2886893, 36.8231185, 455, 64, 62, 49],
  bank: ['Co-op Bank House', -1.289347, 36.826485, 440, 101, 60, 36],
  times: ['Times Tower', -1.290513, 36.823901, 478, 159, 58, 55],
  road: ['Nairobi Expressway', -1.289051, 36.818563, 690, 332, 63, 11],
  cbd: ['City Square', -1.28683, 36.8219, 670, 328, 56, 24],
  prism: ['Prism Tower', -1.293099, 36.808902, 550, 254, 59, 60],
  britam: ['Britam Tower', -1.300017, 36.813216, 650, 211, 58, 79],
}

export const mapStops = ['city', 'kicc', 'prism', 'britam', 'road', 'times', 'kicc']
export function satellite(id) {
  const [, lat, lng] = places[id]
  return (
    'https://www.google.com/maps/@?api=1&map_action=map&center=' +
    lat +
    '%2C' +
    lng +
    '&zoom=' +
    (id === 'city' ? 16 : 18) +
    '&basemap=satellite'
  )
}
export function cameraAt(id) {
  const [, lat, lng, range, heading, tilt, altitude] = places[id]
  return { center: { lat, lng, altitude }, altitudeMode: 'RELATIVE_TO_GROUND', range, heading, tilt }
}
export function flyTo(map, id, immediate = false) {
  map.stopCameraAnimation()
  map.flyCameraTo({ endCamera: cameraAt(id), durationMillis: immediate ? 1 : 1850 })
}
export const license = 'https://creativecommons.org/licenses/by-sa/4.0/'
const common = 'https://commons.wikimedia.org/wiki/File:'
places.n837 = ['Chiromo', -1.27, 36.8088, 1380, 12, 54, 45]
places.n124 = ['Westlands', -1.25888, 36.80155, 1380, 12, 54, 45]
places.n125 = ['Morning rush', -1.265092, 36.801929, 1380, 12, 54, 45]
places.n526 = ['Karura Forest', -1.24, 36.836, 1380, 12, 54, 45]
places.n818 = ['Thika Road', -1.225675, 36.88492, 1380, 12, 54, 45]
places.n3 = ['Mombasa Road', -1.33225, 36.907889, 1380, 12, 54, 45]
places.n813 = ['JKIA', -1.319, 36.927, 1380, 12, 54, 45]
places.n43 = ['Nairobi South', -1.313, 36.838, 1380, 12, 54, 45]
places.n640 = ['Kibera', -1.320089, 36.787678, 1380, 12, 54, 45]
places.n834 = ['Airport link', -1.3304, 36.904, 1380, 12, 54, 45]
// Keep the same 42 stops and order in the optional Google viewer.
export const googleTour = tour.map((d) => {
  const id = 'district-' + d.i
  places[id] = [
    d.name,
    ...latLon(d.x, d.z),
    Math.min(8500, Math.max(430, d.span * 0.63)),
    (360 - (d.yaw * 180) / Math.PI) % 360,
    56,
    35,
  ]
  return id
})
export const sequence = [...googleTour, ...Object.keys(places).filter((key) => !googleTour.includes(key))]

const rooftop = [
  {
    name: 'Nairobi',
    area: 'KICC rooftop',
    place: 'bank',
    model: 0,
    x: 0.453,
    y: 0.448,
    aspect: 4 / 3,
    file: 0,
    author: 'Lebu Ayiga',
    href: common + 'Aerial_view_of_the_Nairobi_skyline_from_the_KICC_rooftop_at_golden_hour.jpg',
    alt: 'Golden light across Co-operative Bank House and the Treasury, looking east from KICC.',
  },
  {
    name: 'Times Tower',
    area: 'Harambee Avenue',
    place: 'times',
    model: 5,
    x: 0.75,
    y: 0.38,
    aspect: 2560 / 1707,
    file: 19,
    author: 'BugWarp',
    href: common + 'Kenyatta_International_Convention_Centre_-_BugWarp_(29).jpg',
    alt: 'Times Tower above the streets near Nairobi Central railway station.',
  },
  {
    name: 'Uhuru Highway',
    area: 'Nairobi Expressway',
    place: 'road',
    model: 4,
    x: 0.56,
    y: 0.71,
    aspect: 2560 / 1707,
    file: 32,
    author: 'BugWarp',
    href: common + 'Kenyatta_International_Convention_Centre_-_BugWarp_(42).jpg',
    alt: 'The elevated Nairobi Expressway runs past Uhuru Park and the towers of Upper Hill.',
  },
  {
    name: 'City Square',
    area: 'Central Nairobi',
    place: 'cbd',
    model: 1,
    x: 0.43,
    y: 0.54,
    aspect: 2560 / 1709,
    file: 51,
    author: 'Kaizenify',
    href: common + 'Wikimania_Photowalk_2025_by_Kaizenify_06.jpg',
    alt: 'City Hall and its clock tower beneath the office blocks of central Nairobi.',
  },
]
const original = (name, file, x, y, alt, model = 2) => ({
  name,
  area: 'KICC rooftop',
  place: 'prism',
  model,
  x,
  y,
  aspect: [1080 / 813, 1020 / 768, 1080 / 813, 768 / 1020][file],
  file,
  original: true,
  alt,
})
function tower(name, time, file, x, y, aspect, title, author, alt) {
  return {
    name,
    time,
    file,
    x,
    y,
    aspect,
    place: 'britam',
    model: 3,
    area: 'Upper Hill',
    author,
    href: common + title + '.jpg',
    alt,
  }
}
const excursions = [
  {
    file: 'n837',
    name: 'Chiromo',
    area: 'Nairobi Expressway',
    hood: 'GTC',
    place: 'n837',
    aspect: 1.6,
    author: 'Allan Kamaliki',
    href: 'https://commons.wikimedia.org/wiki/File:The_Nairobi_Expressway_in_Chiromo.jpg',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    code: 'CC BY-SA 4.0',
    alt: 'Twin towers of the GTC district above the expressway in Chiromo.',
    x: 0.5,
    y: 0.49,
    model: 0,
  },
  {
    file: 'n124',
    name: 'Westlands',
    area: 'Westlands streets',
    hood: 'Westlands',
    place: 'n124',
    aspect: 1.3329706202393907,
    author: 'Motoko C. K.',
    href: 'https://commons.wikimedia.org/wiki/File:A_road_in_Westlands,_Nairobi.jpg',
    license: 'https://creativecommons.org/licenses/by/4.0/',
    code: 'CC BY 4.0',
    alt: 'Shops, new developments and traffic in Westlands.',
    x: 0.5,
    y: 0.49,
    model: 0,
  },
  {
    file: 'n125',
    name: 'Morning rush',
    area: 'Westlands stage',
    hood: 'Westlands',
    place: 'n125',
    aspect: 1.3329706202393907,
    author: 'MarkDenver Karubiu',
    href: 'https://commons.wikimedia.org/wiki/File:Early_morning_traffic_at_Westlands_stage,_Nairobi.jpg',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    code: 'CC BY-SA 4.0',
    alt: 'Aerial view of matatus at Westlands stage in morning traffic.',
    x: 0.5,
    y: 0.49,
    model: 0,
  },
  {
    file: 'n526',
    name: 'Karura Forest',
    area: 'Northern Nairobi',
    hood: 'Karura Forest',
    place: 'n526',
    aspect: 1.5003061849357011,
    author: 'BugWarp',
    href: 'https://commons.wikimedia.org/wiki/File:Karura_Forest_-_BugWarp_(5).jpg',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    code: 'CC BY-SA 4.0',
    alt: 'Karura Forest canopy north of the city centre.',
    x: 0.5,
    y: 0.49,
    model: 0,
  },
  {
    file: 'n818',
    name: 'Thika Road',
    area: 'Roysambu',
    hood: 'Kasarani',
    place: 'n818',
    aspect: 1.3329706202393907,
    author: 'Antony Trivet',
    href: 'https://commons.wikimedia.org/wiki/File:IMAGES-2886.jpg',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    code: 'CC BY-SA 4.0',
    alt: 'Sunset over the Thika Road corridor near Roysambu.',
    x: 0.5,
    y: 0.49,
    model: 0,
  },
  {
    file: 'n3',
    name: 'Mombasa Road',
    area: 'Airport corridor',
    hood: 'Imara Daima',
    place: 'n3',
    aspect: 1.5238095238095237,
    author: 'Bahnfrend',
    href: 'https://commons.wikimedia.org/wiki/File:Nairobi_Expressway,_2025_(02).jpg',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    code: 'CC BY-SA 4.0',
    alt: 'From the air, the Nairobi Expressway and roads along the airport corridor.',
    x: 0.5,
    y: 0.49,
    model: 0,
  },
  {
    file: 'n813',
    name: 'JKIA',
    area: 'Terminal 1A',
    hood: 'JKIA',
    place: 'n813',
    aspect: 1.0,
    author: 'Salama jamaa',
    href: 'https://commons.wikimedia.org/wiki/File:Terminal_1A_JKIA_airside.jpg',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    code: 'CC BY-SA 4.0',
    alt: 'Airport apron viewed from Terminal 1A.',
    x: 0.5,
    y: 0.49,
    model: 0,
  },
  {
    file: 'n43',
    name: 'Nairobi South',
    area: 'Southern suburbs',
    hood: 'South B',
    place: 'n43',
    aspect: 2.049335863377609,
    author: 'Allan Kamaliki',
    href: 'https://commons.wikimedia.org/wiki/File:Nairobi_South.jpg',
    license: 'https://creativecommons.org/licenses/by-sa/4.0/',
    code: 'CC BY-SA 4.0',
    alt: 'Nairobi’s southern suburbs with the airport in the distance.',
    x: 0.5,
    y: 0.49,
    model: 0,
  },
  {
    file: 'n640',
    name: 'Kibera',
    area: 'Western Kibera',
    hood: 'Kibera',
    place: 'n640',
    aspect: 1.3733905579399142,
    author: 'Kreuzschnabel',
    href: 'https://commons.wikimedia.org/wiki/File:Kibera_aerial_view_western_part.jpg',
    license: 'https://creativecommons.org/licenses/by-sa/3.0/',
    code: 'CC BY-SA 3.0',
    alt: 'Aerial view of the densely packed rooftops in western Kibera.',
    x: 0.5,
    y: 0.49,
    model: 0,
  },
  {
    file: 'n834',
    name: 'Airport link',
    area: 'Nairobi Expressway',
    hood: 'JKIA',
    place: 'n834',
    aspect: 1.5003061849357011,
    author: 'Ninara',
    href: 'https://commons.wikimedia.org/wiki/File:Nairobi_Expressway_(52580581333).jpg',
    license: 'https://creativecommons.org/licenses/by/2.0/',
    code: 'CC BY 2.0',
    alt: 'The Nairobi Expressway JKIA toll plaza at night.',
    x: 0.5,
    y: 0.49,
    model: 0,
  },
]
const originalTour = [
  rooftop[0],
  rooftop[3],
  rooftop[1],
  rooftop[2],
  original('Upper Hill', 0, 0.346, 0.493, 'Original rooftop panorama above the KICC railing at dusk.'),
  original(
    'Prism Tower',
    3,
    0.547,
    0.42,
    'The illuminated folds of Prism Tower, framed beside the construction crane.',
  ),
  tower(
    'Britam Tower',
    'Day',
    'b7',
    0.462,
    0.394,
    2560 / 1857,
    'Britam_Tower_and_surrounding_buildings_in_sunlight_from_Radisson_Blu_hotel,_Nairobi,_KE',
    'Daniel Case',
    'The lattice spire and tapered screen of Britam Tower in daylight.',
  ),
  tower(
    'Blue hour',
    'Dusk',
    'b5',
    0.411,
    0.408,
    2560 / 1701,
    'Britam_Tower_and_surrounding_buildings_at_blue_hour_from_Radisson_Blu_hotel,_Nairobi,_KE',
    'Daniel Case',
    'Office lights and the Britam name above Upper Hill at blue hour.',
  ),
  {
    ...original(
      'City lights',
      1,
      0.312,
      0.473,
      'Office lights and the glow on the glass balustrade at KICC.',
    ),
    cropX: 0.7,
    cropY: 0.49,
    scale: 1.31,
  },
  tower(
    'Britam at night',
    'Night',
    'b9',
    0.49,
    0.47,
    2560 / 1707,
    'Britam_Tower_Nairobi_Kenya_Night',
    'Antony Trivet',
    'Britam Tower with its spire and triangular façade illuminated at night.',
  ),
  {
    ...original('After sunset', 2, 0.316, 0.496, 'The last light over Upper Hill from the KICC terrace.'),
    cropX: 0.33,
    scale: 1.08,
  },
]
// The original positions remain stable so older saved references still work.
const additions =
  typeof import.meta.env === 'undefined'
    ? {}
    : import.meta.glob('./media/**/*.{jpg,jpeg,png,webp,JPG,JPEG,PNG,WEBP}', {
        eager: true,
        query: '?url',
        import: 'default',
      })
export const extraPhotos = Object.entries(additions).map(([path, src], i) => ({
  name: 'Rooftop ' + String(i + 1).padStart(2, '0'),
  alt: 'Additional KICC photograph ' + (i + 1),
  src,
  area: 'KICC rooftop',
  file: 4 + i,
  original: true,
  place: 'kicc',
  model: 1,
  x: 0.5,
  y: 0.48,
  aspect: 1.5,
}))
export const skyline = [...originalTour, ...excursions, ...extraPhotos]
export const britamViews = skyline.map((item, i) => ({ time: item.time, i })).filter((item) => item.time)
export const source = (item, small = false) =>
  item.src
    ? item.src
    : item.original
      ? './photos/' + item.file + '.jpg'
      : './skyline/' + (small ? 'thumb-' : '') + item.file + '.webp'
