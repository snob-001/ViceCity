import { orbitStep } from '../src/city/viewpoints.js'
import { buildWorld, traffic } from '../src/city/world.js'
import * as shaders from '../src/city/shaders.js'
import { landmarks, views, pose, makeCamera, setView, projectPoint } from '../src/city/cameras.js'
import { writeFileSync } from 'node:fs'
const world = buildWorld({ parked: true })
for (const [key, arr] of Object.entries({ ...world, cars: traffic()(0) })) writeFileSync(key, arr)
let cams = []
const camera = makeCamera()
for (const [i, v] of views.entries()) {
  const p = pose(v)
  for (let a = 0; a < 360; a += orbitStep(i)) {
    setView(camera, { ...p, yaw: p.yaw + (a * Math.PI) / 180 }, 1.6)
    cams.push({
      i,
      a,
      view: camera.matrixWorldInverse.elements.slice(),
      proj: camera.projectionMatrix.elements.slice(),
      eye: camera.position.toArray(),
      markers: landmarks.map((l) => projectPoint(camera, l.point)),
    })
  }
}
writeFileSync('scene.json', JSON.stringify({ shaders, cams }))

const idle = buildWorld()
for (const [key, arr] of Object.entries(idle)) writeFileSync('idle-' + key, arr)

const flights = []
for (const [i, j] of [
  [0, 1],
  [1, 2],
  [2, 3],
  [3, 4],
  [4, 0],
  [0, 2],
  [0, 3],
  [0, 5],
]) {
  const start = pose(views[i]),
    end = pose(views[j]),
    frames = []
  end.yaw = start.yaw + Math.atan2(Math.sin(end.yaw - start.yaw), Math.cos(end.yaw - start.yaw))
  const length = Math.hypot(end.x - start.x, end.z - start.z)
  const lift = Math.min(265, length * 0.46)
  for (let n = 0; n < 36; n++) {
    const x = n / 35,
      t = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
    const a = {}
    for (const k of Object.keys(start)) a[k] = start[k] + (end[k] - start[k]) * t
    a.y += lift * Math.sin(t * Math.PI)
    a.pitch += Math.min(0.19, length * 0.001) * Math.sin(t * Math.PI)
    setView(camera, a, 1.6)
    frames.push({
      view: camera.matrixWorldInverse.elements.slice(),
      proj: camera.projectionMatrix.elements.slice(),
      eye: camera.position.toArray(),
    })
  }
  flights.push({ i, j, frames })
}
writeFileSync('flights.json', JSON.stringify(flights))
