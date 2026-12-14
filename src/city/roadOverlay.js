// This renderer is only used on devices without WebGL 2. It projects the same
// traffic through the same lens, comparing each vehicle to a baked depth map so
// that buildings, trees and bridges hide the cars behind them.
import { Matrix4, Vector3 } from 'three'
import { traffic, carColors } from './world'

function createLamp(r, g, b) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 48
  const ctx = tile.getContext('2d'),
    gradient = ctx.createRadialGradient(24, 24, 0, 24, 24, 24)
  for (const [t, a] of [
    [0, 1],
    [0.07, 0.94],
    [0.16, 0.48],
    [0.37, 0.16],
    [0.65, 0.046],
    [1, 0],
  ]) {
    gradient.addColorStop(t, 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')')
  }
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 48, 48)
  return tile
}
export function createRoadOverlay(canvas, refresh) {
  canvas.width = 1600
  canvas.height = 1000
  const ctx = canvas.getContext('2d'),
    lights = [createLamp(222, 239, 255), createLamp(255, 27, 5)]
  const update = traffic()
  const shades = carColors.map((c) => 'rgb(' + c.map((n) => Math.floor(n * 155)).join(',') + ')')
  const pos = new Vector3(),
    vp = new Matrix4()
  let current = -1,
    depth = null
  function load(id) {
    current = id
    depth = null
    ctx.clearRect(0, 0, 1600, 1000)
    const pic = new Image()
    pic.onload = () => {
      if (id !== current) return
      const map = document.createElement('canvas')
      map.width = 800
      map.height = 500
      const reader = map.getContext('2d')
      reader.drawImage(pic, 0, 0)
      depth = reader.getImageData(0, 0, 800, 500).data
      refresh()
    }
    pic.src = './depth/' + id + '.png'
  }
  return (id, time, camera) => {
    if (current !== id) load(id)
    if (!depth) return
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const cars = update(time)
    ctx.clearRect(0, 0, 1600, 1000)
    const m = camera.matrixWorldInverse.elements,
      focal = 500 * camera.projectionMatrix.elements[5]
    for (let i = 0; i < cars.length; i += 28) {
      const x = (cars[i] + cars[i + 21]) * 0.5,
        y = cars[i + 1],
        z = (cars[i + 2] + cars[i + 23]) * 0.5
      const distance = -(x * m[2] + y * m[6] + z * m[10] + m[14])
      if (distance < 1 || distance > 1100) continue
      pos.set(x, y, z).applyMatrix4(vp)
      const px = (pos.x + 1) * 800,
        py = (1 - pos.y) * 500
      if (px < 0 || px >= 1600 || py < 0 || py >= 1000) continue
      const ptr = ((py >> 1) * 800 + (px >> 1)) * 4
      if (distance > (depth[ptr] * 256 + depth[ptr + 1]) / 8 + 3) continue
      const unit = focal / distance
      ctx.fillStyle = shades[(i / 28) % shades.length]
      ctx.fillRect(px - unit, py - unit * 0.92, unit * 2, unit * 1.6)
      const size = unit * cars[i + 6] * 1.13
      ctx.globalCompositeOperation = 'lighter'
      for (let o = 0; o < 28; o += 7) {
        pos.set(cars[i + o], cars[i + o + 1], cars[i + o + 2]).applyMatrix4(vp)
        ctx.drawImage(
          lights[o < 14 ? 0 : 1],
          (1 + pos.x) * 800 - size * 0.5,
          (1 - pos.y) * 500 - size * 0.5,
          size,
          size,
        )
      }
      ctx.globalCompositeOperation = 'source-over'
    }
  }
}
