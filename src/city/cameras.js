import { PerspectiveCamera, Vector3 } from 'three'

import { landmarks } from './viewpoints.js'
export { landmarks, stops, views, roofView, towerView } from './viewpoints.js'
export const pose = (s) => ({
  x: s.target[0],
  y: s.target[1],
  z: s.target[2],
  yaw: s.yaw,
  pitch: s.pitch,
  radius: s.radius,
  fov: s.fov,
  roof: s.roof || 0,
})
// Lift the camera when the orbit would run through a taller neighbour.
export function safePitch(p) {
  let pitch = p.pitch
  for (const {
    point: [x, y, z],
  } of landmarks) {
    const dx = x - p.x,
      dz = z - p.z
    if (Math.hypot(dx, dz) < 93) continue
    const along = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw)
    const cross = Math.abs(dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw))
    if (along < 47 || along > p.radius + 60 || cross > 96) continue
    const avoid = Math.atan2(y + 46 - p.y, Math.max(43, along - 32))
    const t = Math.min(1, (96 - cross) / 52, (p.radius + 60 - along) / 40)
    pitch = Math.max(pitch, p.pitch + (avoid - p.pitch) * t * t * (3 - 2 * t))
  }
  if (p.y < 40) {
    const k = Math.max(0, Math.min(1, (1 - Math.cos(p.yaw - 0.51)) * 1.1))
    pitch = Math.max(pitch, 0.17 + k * 0.62)
  }
  return Math.max(
    pitch,
    Math.asin(Math.min(0.85, Math.max(0, (106 - p.y) / p.radius))) * (p.y < 40 ? 0 : 1),
  )
}
export function setView(camera, p, aspect) {
  const pitch = safePitch(p) * (1 - p.roof) + p.roof * p.pitch
  const r = p.radius * Math.cos(pitch)
  camera.aspect = aspect
  camera.fov = p.fov + (aspect < 1 ? Math.min(12, (1 - aspect) * 26) : 0)
  camera.near = 0.6
  camera.far = 6500
  // For the roof stop, move to the rim of the helipad and look outward.
  const offset = r * (1 - p.roof) - 23 * p.roof
  const height = (p.y + p.radius * Math.sin(pitch)) * (1 - p.roof) + 122 * p.roof
  camera.position.set(p.x + offset * Math.sin(p.yaw), height, p.z + offset * Math.cos(p.yaw))
  camera.lookAt(
    camera.position.x - r * Math.sin(p.yaw),
    height - p.radius * Math.sin(pitch),
    camera.position.z - r * Math.cos(p.yaw),
  )
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  return camera
}
export const makeCamera = () => new PerspectiveCamera()
export function projectPoint(camera, [x, y, z]) {
  const p = new Vector3(x, y, z).project(camera)
  return { x: (p.x + 1) / 2, y: (1 - p.y) / 2, visible: p.z < 1 && p.z > 0 }
}
