import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { views, stops, landmarks, makeCamera, pose, setView, projectPoint } from '../src/city/cameras.js'
import { orbitStep } from '../src/city/viewpoints.js'
import { listings, roomPhoto } from '../src/listings.js'
import { buildWorld, traffic } from '../src/city/world.js'

function check(path) {
  assert.ok(existsSync(path) && statSync(path).size > 240, path)
}
test('Landmarks are in frame at their own stops and all orbits stay above ground', () => {
  const camera = makeCamera()
  setView(camera, pose(stops[0]), 1.6)
  for (const { name, point, id } of landmarks) {
    setView(camera, pose(views[id]), 1.6)
    const { x, y, visible } = projectPoint(camera, point)
    assert.ok(visible && x > 0.04 && x < 0.96 && y > 0.15 && y < 0.63, name)
  }
  for (const stop of views) {
    for (const ratio of [0.47, 1, 1.6, 2.1]) {
      for (let i = 0; i < 24; i++) {
        const p = pose(stop)
        p.yaw += (i * Math.PI) / 12
        setView(camera, p, ratio)
        assert.ok(camera.position.y >= 38)
        assert.ok(camera.matrixWorld.elements.every(Number.isFinite))
      }
    }
  }
})
test('Fallback media covers all 216 angles and seven depth maps', () => {
  views.forEach((_, id) => {
    check('public/views/' + id + '.webp')
    check('public/depth/' + id + '.png')
    assert.equal(orbitStep(id), id === 3 ? 5 : 15)
    for (let a = orbitStep(id); a < 360; a += orbitStep(id))
      check('public/views/' + id + '-' + a + '.webp')
  })
  for (let i = 0; i < stops.length; i++) {
    check('public/views/thumb-' + i + '.webp')
    for (const j of [(i + 1) % 5, (i + 4) % 5]) check('public/flights/' + i + '-' + j + '.mp4')
  }
  for (let i = 0; i < 4; i++) {
    const data = readFileSync('public/photos/' + i + '.jpg')
    assert.equal(data.readUInt16BE(0), 0xffd8)
  }
})
test('Rental photos, identifiers, prices and linked stops are valid', () => {
  assert.equal(new Set(listings.map((u) => u.id)).size, listings.length)
  for (const u of listings) {
    assert.ok(views[u.view] && u.area > 0 && u.floor > 0 && u.price > 0 && u.images.length)
    for (const image of u.images) check('public/' + roomPhoto(image))
  }
})
test('Mesh has valid attributes and triangle indices', () => {
  const { vertices, indices, glows } = buildWorld()
  assert.equal(vertices.length % 9, 0)
  assert.equal(indices.length % 3, 0)
  assert.equal(glows.length % 7, 0)
  assert.ok(vertices.every(Number.isFinite) && glows.every(Number.isFinite))
  assert.ok(indices.every((i) => i < vertices.length / 9))
})
test('Vehicles move, and road and light buffers remain aligned', () => {
  const drive = traffic()
  const start = drive(0).slice()
  let bodies = 0
  const next = drive(1, (id, x, y, z, a) => {
    assert.ok([x, y, z, a].every(Number.isFinite))
    assert.equal(id, bodies++)
  })
  assert.ok(bodies > 100)
  assert.equal(bodies * 28, next.length)
  assert.notEqual(start[2], next[2])
  assert.ok(next.every(Number.isFinite))
})

import { DoubleSide, Mesh, MeshBasicMaterial, BufferGeometry, BufferAttribute } from 'three'
import { city, roads } from '../src/city/streets.js'
import { makePicker, focusBuilding } from '../src/city/picking.js'
import { sequence, places, cameraAt, mapStops, flyTo, satellite, source, skyline } from '../src/places.js'

test('Camera targets agree with the mapped streets and landmark footprints in Nairobi', () => {
  assert.equal(city.buildings.length, 4458)
  assert.equal(city.roads.length, 1696)
  assert.equal(city.buildings.filter((b) => b[3]).length, 482)
  for (const n of ['Harambee Avenue', 'Uhuru Highway', 'Parliament Road', 'Nairobi Expressway'])
    assert.ok(roads.some((r) => r.name === n))
  for (const l of landmarks) {
    const [, x, z] = city.sites.find(
      ([name]) => name === (l.id === 1 ? 'Kenyatta International Convention Centre' : l.name),
    )
    const [, lat, lng] = places[mapStops[l.id]]
    assert.ok(Math.hypot(l.point[0] - x, l.point[2] - z) < 13)
    assert.ok(Math.abs(city.origin[0] - z / 110574 - lat) < 0.00012)
    assert.ok(Math.abs(city.origin[1] + x / 111290 - lng) < 0.00012)
  }
  const [x, , z] = views[4].target
  const links = roads.filter((r) => r.name === 'Nairobi Expressway' && r.elevated)
  const adjacent = links
    .flatMap((r) => r.line)
    .filter((s) => {
      const t = (x - s.x) * s.dx + (z - s.z) * s.dz
      return t >= 0 && t <= s.len && Math.abs((x - s.x) * s.dz - (z - s.z) * s.dx) < 5
    })
  assert.equal(adjacent.length, 2)
})
test('A real Three.js ray selects each landmark and a mapped building', () => {
  const picker = makePicker()
  let count = 0
  const { vertices, indices } = buildWorld({
    onFeature: (...args) => {
      count++
      picker.register(...args)
    },
  })
  assert.equal(count, city.buildings.length + 4)
  const geometry = new BufferGeometry(),
    xyz = []
  for (let i = 0; i < vertices.length; i += 9) xyz.push(vertices[i], vertices[i + 1], vertices[i + 2])
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3))
  geometry.setIndex(new BufferAttribute(indices, 1))
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide })),
    camera = makeCamera()
  for (const { id, name } of landmarks) {
    setView(camera, pose(views[id]), 1.6)
    assert.equal(picker.pick(mesh, camera, 0.5, 0.5), id, name)
  }
  const bank = city.buildings.find((b) => b[4] === 'Cooperative Bank House')
  const f = focusBuilding(bank, -1.2)
  setView(camera, pose(f), 1.6)
  assert.equal(picker.pick(mesh, camera, 0.5, 0.5), bank)
  assert.ok(Math.abs(f.lat - places.bank[1]) < 0.0001 && Math.abs(f.lng - places.bank[2]) < 0.0001)
  for (const row of city.buildings) {
    setView(camera, pose(focusBuilding(row, 0)), 1.6)
    assert.ok(camera.matrixWorld.elements.every(Number.isFinite))
  }
})
test('Skyline photographs, targets, credits and map links resolve for all stops', () => {
  for (const item of skyline) {
    check('public/' + source(item))
    check('public/' + source(item, true))
    assert.ok(views[item.model] && places[item.place])
    if (!item.original)
      assert.ok(item.author && item.href.startsWith('https://commons.wikimedia.org/wiki/File:'))
  }
  for (const id of mapStops.concat(sequence)) {
    const url = new URL(satellite(id))
    assert.equal(url.searchParams.get('center'), places[id].slice(1, 3).join(','))
    assert.equal(url.searchParams.get('basemap'), 'satellite')
  }
})
test('Google Maps camera adapter interrupts the last flight and uses relative altitude', () => {
  const calls = [],
    mock = { stopCameraAnimation: () => calls.push('stop'), flyCameraTo: (opts) => calls.push(opts) }
  for (const id of sequence) {
    flyTo(mock, id)
    assert.equal(calls.at(-2), 'stop')
    assert.equal(calls.at(-1).durationMillis, 1850)
    const p = calls.at(-1).endCamera
    assert.equal(p.altitudeMode, 'RELATIVE_TO_GROUND')
    assert.ok(
      p.center.lat < -1.16 && p.center.lat > -1.45 && p.center.lng > 36.66 && p.center.lng < 37.11,
    )
    assert.ok(p.range > 300 && p.tilt < 80)
  }
  flyTo(mock, 'city', true)
  assert.deepEqual(calls.at(-1), { endCamera: cameraAt('city'), durationMillis: 1 })
})
