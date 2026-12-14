import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { flight, tour, distance } from '../src/atlas/geo.js'
import { perspective } from '../src/atlas/perspective.js'
import { makeChunk, chunks } from '../src/atlas/mesh.js'
import { prepare } from '../src/atlas/draw.js'

test('All stops and the flight between them stay in perspective and support picking', () => {
  for (let n = 0; n <= 41; n += 0.0625) {
    const state = flight(n)
    assert.ok(state.span < 2100)
    assert.ok(state.pitch < 0.74)
    for (const [w, h] of [
      [390, 844],
      [1440, 900],
    ]) {
      const p = perspective(state, w, h)
      const cam = new PerspectiveCamera(p.fov, w / h, 1.5, 7800)
      cam.position.set(...p.eye)
      cam.lookAt(p.x, p.elevation, p.z)
      cam.updateMatrixWorld()
      const x = p.x + 49,
        z = p.z - 28
      assert.ok(distance(p.ground(...p.screen(x, z)), { x, z }) < 0.0001)
      const [a, b] = p.screen(x, z, 62)
      const point = new Vector3(x, 62, z).project(cam)
      assert.ok(Math.abs(a - ((1 + point.x) * w) / 2) < 1e-5)
      assert.ok(Math.abs(b - ((1 - point.y) * h) / 2) < 1e-5)
    }
  }
})

test('KICC, Britam, Prism and Times Tower occupy a prominent part of the flight frame', () => {
  for (const [i, h] of [
    [0, 115],
    [3, 200],
    [4, 133],
    [41, 140],
  ]) {
    const p = perspective(flight(i), 1440, 900)
    const base = p.screen(p.x, p.z)[1],
      roof = p.screen(p.x, p.z, h)[1]
    assert.ok(base - roof > 360 && roof > 70 && base < 860)
  }
})

test('All 42 district renders are available, distinct and complete', () => {
  const signatures = new Set()
  for (const { i } of tour) {
    const file = readFileSync('public/districts/' + i + '.webp')
    assert.equal(file.toString('ascii', 8, 12), 'WEBP')
    assert.equal(file.readUInt32LE(4) + 8, file.length)
    signatures.add(file.subarray(60, 90).toString('hex'))
  }
  assert.equal(signatures.size, 42)
})

test('Streamed Westlands blocks produce finite indexed façades, roads and selectable buildings', () => {
  const tile = prepare(JSON.parse(gunzipSync(readFileSync('public/atlas/-2_-2.bin'))))
  let faces = 0,
    buildings = 0,
    roads = 0
  for (const cell of chunks(tile)) {
    const m = makeChunk(cell.rows, cell.roads, cell.areas)
    const n = m.vertices.length / 9
    assert.ok(Number.isInteger(n) && m.vertices.every(Number.isFinite))
    assert.ok(m.indices.every((i) => i < n))
    faces += m.indices.length / 3
    for (const [first, last, ref] of m.features) {
      assert.ok(first <= last && last <= m.indices.length / 3)
      if (Array.isArray(ref)) buildings++
      else roads++
    }
  }
  assert.ok(faces > 10000 && buildings > 1000 && roads > 10)
})
