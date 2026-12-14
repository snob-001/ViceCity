import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import {
  flight,
  project,
  tour,
  latLon,
  tileKey,
  lookupRows,
  searchPlaces,
  distance,
  district,
} from '../src/atlas/geo.js'
import { pick } from '../src/atlas/draw.js'
import { filterRentals, listings } from '../src/listings.js'
import { places, googleTour, skyline } from '../src/places.js'

const read = (name) => readFileSync('public/atlas/' + name)
const data = (name) => JSON.parse(gunzipSync(read(name + '.bin')))
const meta = JSON.parse(read('map.json'))
const names = lookupRows(data('lookup'))
const sites = data('sites')

test('Every district, road and building tile can be decoded, including the construction layer', () => {
  assert.deepEqual(JSON.parse(readFileSync('src/atlas/meta.json')), meta)
  assert.equal(Object.keys(meta.tiles).length, 584)
  const counts = [0, 0, 0],
    roads = new Set(),
    works = new Set()
  for (const [key, expected] of Object.entries(meta.tiles)) {
    const tile = data(key)
    assert.deepEqual(
      tile.map((v) => v.length),
      expected,
      key,
    )
    const [buildings, ways] = tile
    for (const [x, z, h, kind, , id, coords] of buildings) {
      assert.equal(tileKey(x, z), key)
      assert.ok(coords.length >= 6 && coords.length % 2 === 0 && Number.isFinite(h))
      counts[kind]++
      if (kind) works.add(id)
    }
    for (const [x, z, r, , , , id, , coords] of ways) {
      assert.ok(coords.length >= 4 && coords.length % 2 === 0 && Number.isFinite(x + z))
      if (r > 0) roads.add(id)
    }
  }
  assert.deepEqual(counts, [meta.stats.building, meta.stats.site, meta.stats.project])
  assert.equal(roads.size, meta.stats.road)
  assert.equal(works.size, sites.length)
  assert.ok(sites.every((row) => works.has(row[5])))
  assert.equal(meta.stats['inside:building'] + meta.stats['inside:site'], 534178)
  assert.equal(meta.stats['inside:road'], 48538)
  assert.equal(meta.stats['inside:project'], 33)
})
test('City flight covers all 42 areas, including the outer east, west, north and south', () => {
  assert.equal(tour.length, 42)
  assert.equal(new Set(tour.map((d) => d.name)).size, tour.length)
  for (const d of tour) {
    const c = flight(d.i)
    assert.ok(distance(c, d) < 0.0001)
    assert.ok(meta.tiles[tileKey(c.x, c.z)], d.name)
    const google = places[googleTour[d.i]]
    assert.deepEqual(google.slice(1, 3), latLon(d.x, d.z))
  }
  assert.ok(district('Karen').x < -12000 && district('Kamulu').x > 26000)
  assert.ok(district('Kahawa West').z < -10000 && district('Nairobi National Park').z > 8000)
  for (let t = 0; t < 41; t += 0.0625) {
    const p = flight(t)
    assert.ok(Object.values(p).every(Number.isFinite))
    const next = flight(t + 0.0001)
    assert.ok(distance(p, next) < 4)
  }
})
test('Projected streets remain clickable after orbiting, tilting or zooming on desktop and mobile', () => {
  for (const d of tour)
    for (const yaw of [-3, -1, 0, 0.5, 1.9, 3.5])
      for (const [w, h] of [
        [390, 844],
        [1440, 900],
      ]) {
        const p = project({ ...flight(d.i), yaw, pitch: 0.53 }, w, h)
        const a = { x: d.x + 27, z: d.z - 116 },
          pt = p.screen(a.x, a.z)
        assert.ok(distance(p.ground(...pt), a) < 1e-6)
        assert.ok(p.screen(a.x, a.z, 12)[1] < pt[1])
      }
})
test('Search includes neighbourhoods, roads, towers and airport sites', () => {
  assert.equal(names.length, 6126)
  for (const term of [
    'Westlands',
    'Kamulu',
    'Ruai',
    'Britam Tower',
    'Kenyatta Avenue',
    'Times Tower',
    'Kibera',
    'Embakasi',
    'JKIA',
    'Kilimani',
    'Karen',
    'Mombasa Road',
    'Thika Road',
    'GTC',
    'Prism Tower',
    'Yaya Centre',
  ]) {
    const results = searchPlaces(term, names, tour[0])
    assert.equal(results[0].name.toLowerCase(), term.toLowerCase())
  }
  assert.ok(skyline.filter((item) => item.hood).every((item) => district(item.hood)))
})
test('Tapping a roof, a wall or a street resolves to the corresponding real-world geometry', () => {
  const p = project({ x: 0, z: 0, span: 900, pitch: Math.PI / 2, yaw: 0 }, 700, 600)
  const poly = [50, 140, 100, 140, 100, 190, 50, 190]
  const pt = p.ground(75, 165)
  const map = {
    p,
    buildings: [[[pt.x, pt.z, 30, 1, '', 777, [], 31], poly, 34]],
    ways: [[0, 0, 4, 2, 0, 'Test Lane', 23, 0, [-100, 0, 100, 0]]],
  }
  assert.equal(pick(map, 80, 120).id, 777)
  assert.equal(pick(map, 80, 175).kind, 'Construction')
  assert.equal(pick(map, p.cx, p.cy).name, 'Test Lane')
  assert.equal(pick(map, 600, 430), null)
})
test('The price, neighbourhood, saved and proximity controls use the same listings as the map', () => {
  assert.equal(listings.length, 24)
  assert.equal(filterRentals({ term: 'ngara', cap: 35000 })[0].price, 34500)
  const here = district('Westlands')
  const nearby = filterRentals({ point: here, filter: 'Offices' })
  assert.equal(nearby[0].neighbourhood, 'Westlands')
  assert.ok(nearby.slice(1).every((u, i) => distance(u, here) >= distance(nearby[i], here)))
  assert.equal(filterRentals({ cap: 50000 }).length, 7)
  assert.equal(filterRentals({ filter: 'Saved', saved: ['A12'] })[0].id, 'A12')
  assert.ok(listings.every((d) => meta.tiles[tileKey(d.x, d.z)]))
})
