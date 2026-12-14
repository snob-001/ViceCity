import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { skyline, britamViews, source } from '../src/places.js'
import { nearest, reveal, projectSlide, clampProgress } from '../src/scroll.js'
import { views, makeCamera, pose, setView, projectPoint } from '../src/city/cameras.js'
import { britamProfile } from '../src/city/britam.js'

// SHA-256 of the individual JPEGs in the supplied KICC archive.
const originals = [
  'fbcce35862b2209de0b525294e1c1b1ed3688fd3ad24a048d9903b8054c41ff9',
  '9bb4781db2f51823a58ae0c8ba930cc1b275667852b2f0e7341a846095edf374',
  'f522017015d555425133455f8c35d9b850c18364c0ba661fa4e9a03be315e48e',
  'bcc6d4c219398a20670c385d528b714450fa32ca92362bd82895c45f4fbde32f',
]
test('Skyline includes all four archive originals and seventeen additional photographs', () => {
  const items = skyline.filter((item) => item.original)
  assert.equal(skyline.length, 21)
  assert.deepEqual(items.map((item) => item.file).sort(), [0, 1, 2, 3])
  const sums = skyline.map((item) => {
    const hash = createHash('sha256')
      .update(readFileSync('public/' + source(item)))
      .digest('hex')
    if (item.original) assert.equal(hash, originals[item.file])
    return hash
  })
  assert.equal(new Set(sums).size, 21)
})
test('Day, dusk and night link to distinct Britam photos and the same tower model', () => {
  assert.deepEqual(
    britamViews.map((t) => t.time),
    ['Day', 'Dusk', 'Night'],
  )
  for (const { i } of britamViews) {
    const item = skyline[i]
    assert.equal(item.place, 'britam')
    assert.equal(views[item.model].name, 'Britam Tower')
    assert.ok(readFileSync('ASSETS.md', 'utf8').includes(item.href))
  }
})
test('Scroll position is continuous, reversible and clamped at both ends', () => {
  const count = skyline.length
  assert.equal(clampProgress(-1, count), 0)
  assert.equal(clampProgress(count + 3, count), count - 1)
  assert.equal(clampProgress(3.37, count), 3.37)
  assert.equal(nearest(3.49, count), 3)
  assert.equal(nearest(3.51, count), 4)
  const h = 820
  const edges = Array.from({ length: 101 }, (_, i) => reveal(i / 100 - 1, h).edge)
  assert.equal(edges[0], h)
  assert.equal(edges[100], 0)
  assert.ok(Math.abs(edges[50] - h / 2) < 1e-6)
  for (let i = 1; i < edges.length; i++) {
    assert.ok(edges[i] <= edges[i - 1])
    assert.ok(edges[i - 1] - edges[i] < h * 0.025)
    assert.ok(Math.abs(edges[i] + edges[100 - i] - h) < 1e-6)
  }
})
test('Each image covers the screen on phone, tablet, laptop and ultrawide at every transition', () => {
  for (const item of skyline)
    for (const [width, height] of [
      [360, 780],
      [390, 844],
      [820, 1180],
      [1366, 768],
      [2560, 1080],
    ]) {
      for (const d of [-1, -0.78, -0.49, -0.3, 0, 0.25, 0.5, 0.95])
        for (const zoom of [1, 2.2]) {
          const p = projectSlide(item, d, width, height, zoom, zoom > 1 ? -430 : 0, zoom > 1 ? 315 : 0)
          assert.ok(
            p.x <= 1e-6 &&
              p.y <= 1e-6 &&
              p.x + p.width >= width - 1e-6 &&
              p.y + p.height >= height - 1e-6,
            item.name,
          )
          assert.ok(Math.abs(p.width / p.height - item.aspect) < 1e-6)
        }
    }
})
test('Reduced motion shows exactly one photograph without scrolling or zoom effects', () => {
  for (let progress = 0; progress <= 10; progress += 0.125) {
    const active = skyline.filter((item, i) => reveal(progress - i, 780, true).visible)
    assert.deepEqual(active, [skyline[nearest(progress, skyline.length)]])
    const crop = (d) => projectSlide(active[0], d, 390, 780, 1, 0, 0, true)
    assert.deepEqual(crop(-0.4), crop(0.3))
  }
})
test('The Britam spire remains centred and clear of the top edge through a full orbit', () => {
  const camera = makeCamera()
  for (const ratio of [0.47, 1, 1.6, 2.2])
    for (let i = 0; i < 72; i++) {
      const p = pose(views[3])
      p.yaw += (i * Math.PI) / 36
      setView(camera, p, ratio)
      const point = projectPoint(camera, [p.x, britamProfile.tip, p.z])
      assert.ok(point.visible && Math.abs(point.x - 0.5) < 0.001 && point.y > 0.15 && point.y < 0.29)
    }
})
