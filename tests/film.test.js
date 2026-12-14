import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { filmTime, wheelPixels } from '../src/film.js'

test('A clip can be scrubbed in both directions and stops at its endpoints', () => {
  assert.equal(filmTime(0, 500, 24), 2.5)
  assert.equal(filmTime(2.5, -100, 24), 2)
  assert.equal(filmTime(0, -30, 24), 0)
  assert.equal(filmTime(4.9, 1600, 5), 5)
  assert.equal(filmTime(0, 1200, 5), 2.5)
  assert.equal(filmTime(0, 180, NaN), 0)
})

test('Wheel events in pixels, lines and pages resolve to pixels', () => {
  assert.equal(wheelPixels({ deltaY: 130, deltaMode: 0 }, 900), 130)
  assert.equal(wheelPixels({ deltaY: -2, deltaMode: 1 }, 900), -32)
  assert.equal(wheelPixels({ deltaY: 1, deltaMode: 2 }, 900), 900)
})

test('Satellite texture is present at the atlas scale of 10 metres per pixel', () => {
  const bytes = readFileSync('public/atlas/earth.webp')
  assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8 ')
  assert.equal(bytes.readUInt32LE(4) + 8, bytes.length)
  assert.equal((bytes.readUInt16LE(26) & 0x3fff) * 10, 54000)
  assert.equal((bytes.readUInt16LE(28) & 0x3fff) * 10, 36000)
})
