import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { join } from 'node:path'
import { PerspectiveCamera } from 'three'
import { vertex } from '../../src/city/shaders.js'
import { cityFragment } from '../../src/atlas/surface.js'
import { prepare } from '../../src/atlas/draw.js'
import { makeChunk, chunks } from '../../src/atlas/mesh.js'
import { buildWorld } from '../../src/city/world.js'
import { flight } from '../../src/atlas/geo.js'
import { perspective } from '../../src/atlas/perspective.js'
import { createInterface } from 'node:readline'
const out = process.argv[2]
const put = (file, data) => writeFileSync(join(out, file), data)
const core = buildWorld({ landmarksOnly: true })
put('scene.json', JSON.stringify({ vertex, fragment: cityFragment }))
put('core.v', core.vertices)
put('core.i', core.indices)
const cache = new Map()
for await (const id of createInterface({ input: process.stdin })) {
  const p = perspective(flight(+id), 1600, 1000)
  const cam = new PerspectiveCamera(p.fov, 1.6, 1.5, 7800)
  cam.position.set(...p.eye)
  cam.lookAt(p.x, p.elevation, p.z)
  cam.updateMatrixWorld()
  let metadata = {
    eye: p.eye,
    view: cam.matrixWorldInverse.elements,
    projection: cam.projectionMatrix.elements,
    radius: p.radius,
  }
  const cells = []
  for (let i = Math.floor((p.x - p.rx - 150) / 2000); i <= Math.floor((p.x + p.rx + 150) / 2000); i++)
    for (let j = Math.floor((p.z - p.rz - 170) / 2000); j <= Math.floor((p.z + p.rz + 350) / 2000); j++) {
      const path = 'public/atlas/' + i + '_' + j + '.bin'
      if (!existsSync(path)) continue
      if (!cache.has(path)) {
        cache.set(path, chunks(prepare(JSON.parse(gunzipSync(readFileSync(path))))))
        while (cache.size > 16) cache.delete(cache.keys().next().value)
      }
      for (const cell of cache.get(path)) {
        const { x, z } = cell,
          dx = x - p.x,
          dz = z - p.z,
          dep = p.depth(x, z)
        if (
          dep < -370 ||
          dep > p.radius + 2250 ||
          Math.abs(dx * p.c - dz * p.s) > (Math.max(0, dep) * p.width) / (p.f * 2) + 610
        )
          continue
        cells.push([dx * dx + dz * dz, cell])
      }
    }
  cells.sort((a, b) => a[0] - b[0])
  let vo = 0,
    io = 0
  const models = cells.slice(0, 100).map(([, cell]) => makeChunk(cell.rows, cell.roads, cell.areas))
  const vertices = new Float32Array(models.reduce((n, c) => n + c.vertices.length, 0))
  const indices = new Uint32Array(models.reduce((n, c) => n + c.indices.length, 0))
  for (const obj of models) {
    vertices.set(obj.vertices, vo)
    for (const ix of obj.indices) indices[io++] = ix + vo / 9
    vo += obj.vertices.length
  }
  put('local.v', vertices)
  put('local.i', indices)
  console.log(JSON.stringify(metadata))
}
