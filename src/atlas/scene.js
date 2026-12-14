import {
  WebGLRenderer,
  PerspectiveCamera,
  Mesh,
  Scene,
  RawShaderMaterial,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  BufferGeometry,
  BufferAttribute,
  DoubleSide,
  GLSL3,
  TextureLoader,
  DataTexture,
  Texture,
  RepeatWrapping,
  Raycaster,
  Vector2,
} from 'three'
import { vertex } from '../city/shaders.js'
import { buildWorld } from '../city/world.js'
import { landmarks } from '../city/viewpoints.js'
import { makeChunk, chunks, buildingItem } from './mesh.js'
import { cityFragment } from './surface.js'

function geometry({ vertices, indices }) {
  const geometry = new BufferGeometry(),
    data = new InterleavedBuffer(vertices, 9)
  for (const [i, name] of ['position', 'tint', 'surface'].entries()) {
    geometry.setAttribute(name, new InterleavedBufferAttribute(data, 3, 3 * i))
  }
  geometry.setIndex(new BufferAttribute(indices, 1))
  return geometry
}

export async function createCity(canvas, gl, refresh) {
  const textures = await Promise.all(
    ['facade.webp', 'sky.jpg', 'letters.png'].map((url) => new TextureLoader().loadAsync('./' + url)),
  )
  const [facade, sky, letters] = textures
  for (const texture of textures) {
    texture.flipY = false
    texture.wrapS = RepeatWrapping
  }
  const renderer = new WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false })
  const camera = new PerspectiveCamera(),
    scene = new Scene(),
    ray = new Raycaster()
  const ground = new DataTexture(new Uint8Array([30, 39, 55, 255]), 1, 1)
  ground.needsUpdate = true
  textures.push(ground)
  const uniforms = {
    facade: { value: facade },
    sky: { value: sky },
    letters: { value: letters },
    groundPhoto: { value: ground },
    showSites: { value: false },
    showPhoto: { value: false },
    seconds: { value: 0 },
    focusDistance: { value: 250 },
  }
  const material = new RawShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: cityFragment,
    side: DoubleSide,
    glslVersion: GLSL3,
  })
  function mesh(data) {
    const obj = new Mesh(geometry(data), material)
    obj.userData.features = data.features
    scene.add(obj)
    return obj
  }
  const special = []
  const core = mesh(
    buildWorld({ landmarksOnly: true, onFeature: (a, b, id) => special.push([a, b, id]) }),
  )
  core.userData.features = special
  core.frustumCulled = false
  const plane = mesh({
    vertices: new Float32Array(
      [
        [-62000, -42000],
        [58000, -42000],
        [58000, 59000],
        [-62000, 59000],
      ].flatMap(([x, z]) => [x, -0.07, z, 0, 0, 0, 0, 0, 12]),
    ),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  })
  plane.frustumCulled = false
  const loaded = new Map()
  let failed = false,
    photo,
    active = []
  renderer.debug.onShaderError = () => {
    failed = true
  }
  function populate(p, tiles) {
    const want = []
    for (const tile of tiles)
      for (const cell of chunks(tile)) {
        const { x, z } = cell,
          dx = x - p.x,
          dz = z - p.z,
          dep = p.depth(x, z)
        if (dep < -370 || dep > p.radius + 2250) continue
        if (Math.abs(dx * p.c - dz * p.s) > (Math.max(0, dep) * p.width) / (p.f * 2) + 610) continue
        want.push([dx * dx + dz * dz, cell])
      }
    want.sort((a, b) => a[0] - b[0])
    const start = performance.now()
    for (const o of active) o.visible = false
    active = []
    for (const [, cell] of want.slice(0, 100)) {
      let obj = loaded.get(cell)
      if (!obj) {
        if (performance.now() - start > 8 && active.length) {
          refresh()
          continue
        }
        obj = mesh(makeChunk(cell.rows, cell.roads, cell.areas))
      }
      loaded.delete(cell)
      loaded.set(cell, obj)
      obj.visible = true
      active.push(obj)
    }
    while (loaded.size > 136) {
      const [key, obj] = loaded.entries().next().value
      loaded.delete(key)
      scene.remove(obj)
      obj.geometry.dispose()
    }
  }
  function pick(x, y, p) {
    ray.setFromCamera(new Vector2((2 * x) / p.width - 1, 1 - (2 * y) / p.height), camera)
    const hit = ray.intersectObjects([core, ...active], false)[0]
    if (!hit) return
    const info = hit.object.userData.features.find(
      ([a, b]) => hit.faceIndex >= a && hit.faceIndex < b,
    )?.[2]
    if (!info) return
    if (typeof info === 'number') {
      const d = landmarks.find((i) => i.id === info)
      return {
        name: d.name,
        kind: 'Building',
        x: d.point[0],
        z: d.point[2],
        h: d.point[1],
        id: 'model' + d.id,
      }
    }
    if (Array.isArray(info)) return buildingItem(info)
    return { ...info, x: hit.point.x, z: hit.point.z }
  }
  return {
    draw(p, tiles, ui, image, time, repaint) {
      if (repaint) {
        const ratio = Math.min(devicePixelRatio, 1.45, 1680 / p.width, 1450 / p.height)
        const width = Math.round(p.width * ratio),
          height = Math.round(p.height * ratio)
        if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false)
        camera.aspect = p.width / p.height
        camera.fov = p.fov
        camera.near = 1.5
        camera.far = 7800
        camera.position.set(...p.eye)
        camera.lookAt(p.x, p.elevation, p.z)
        camera.updateProjectionMatrix()
        camera.updateMatrixWorld()
        if (image && !photo) {
          let source = image
          if (image.width > renderer.capabilities.maxTextureSize) {
            source = document.createElement('canvas')
            source.width = 2700
            source.height = 1800
            source.getContext('2d').drawImage(image, 0, 0, source.width, source.height)
          }
          photo = new Texture(source)
          photo.flipY = false
          photo.needsUpdate = true
          textures.push(photo)
          uniforms.groundPhoto.value = photo
        }
        uniforms.showPhoto.value = !!(photo && ui.aerial)
        uniforms.showSites.value = ui.sites
        uniforms.focusDistance.value = p.radius
        populate(p, tiles)
      }
      uniforms.seconds.value = time
      renderer.render(scene, camera)
      if (failed || gl.isContextLost()) throw new Error('WebGL unavailable')
      return { p, vehicles: [], textBoxes: [], hit: (x, y) => pick(x, y, p) }
    },
    dispose() {
      for (const obj of scene.children) obj.geometry.dispose()
      for (const texture of textures) texture.dispose()
      material.dispose()
      renderer.dispose()
    },
  }
}
