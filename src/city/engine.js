import { makePicker } from './picking.js'
import {
  WebGLRenderer,
  Scene,
  Mesh,
  Points,
  RawShaderMaterial,
  BufferGeometry,
  BufferAttribute,
  InterleavedBuffer,
  InterleavedBufferAttribute,
  TextureLoader,
  DoubleSide,
  RepeatWrapping,
  AdditiveBlending,
  GLSL3,
  DynamicDrawUsage,
  InstancedMesh,
  BoxGeometry,
  MeshBasicMaterial,
  Color,
  Object3D,
} from 'three'
import { buildWorld, carColors, traffic } from './world'
import { vertex, fragment, glowVertex, glowFragment } from './shaders'

function buffer(array, layout, dynamic = false) {
  const geometry = new BufferGeometry()
  const stride = Object.values(layout).reduce((a, b) => a + b)
  const data = new InterleavedBuffer(array, stride)
  if (dynamic) data.setUsage(DynamicDrawUsage)
  let offset = 0
  for (const [name, size] of Object.entries(layout)) {
    geometry.setAttribute(name, new InterleavedBufferAttribute(data, size, offset))
    offset += size
  }
  return geometry
}

export async function makeRenderer(canvas, context) {
  const renderer = new WebGLRenderer({ canvas, context, antialias: true, alpha: false })
  const scene = new Scene(),
    loader = new TextureLoader()
  const [facade, sky, letters] = await Promise.all(
    ['facade.webp', 'sky.jpg', 'letters.png'].map((s) => loader.loadAsync('./' + s)),
  )
  for (const tex of [facade, sky, letters]) {
    tex.flipY = false
    tex.wrapS = RepeatWrapping
  }
  facade.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  const picker = makePicker()
  const { vertices, indices, glows } = buildWorld({ onFeature: picker.register })
  const city = buffer(vertices, { position: 3, tint: 3, surface: 3 })
  city.setIndex(new BufferAttribute(indices, 1))
  const material = new RawShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    side: DoubleSide,
    glslVersion: GLSL3,
    uniforms: { facade: { value: facade }, sky: { value: sky }, letters: { value: letters } },
  })
  const buildings = new Mesh(city, material)
  buildings.frustumCulled = false
  scene.add(buildings)
  const lights = new RawShaderMaterial({
    vertexShader: glowVertex,
    fragmentShader: glowFragment,
    glslVersion: GLSL3,
    uniforms: { pixels: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  })
  const update = traffic(),
    carData = update(0)
  const count = carData.length / 28
  const shape = { position: 3, tint: 3, radius: 1 }
  const moving = buffer(carData, shape, true),
    lamps = buffer(glows, shape)
  const bodies = new InstancedMesh(new BoxGeometry(1.84, 1, 3.95), new MeshBasicMaterial(), count)
  const roofs = new InstancedMesh(
    new BoxGeometry(1.64, 0.62, 2.46),
    new MeshBasicMaterial({ color: 0x1a2433 }),
    count,
  )
  const vehicle = new Object3D()
  for (let i = 0; i < count; i++) {
    bodies.setColorAt(i, new Color(...carColors[i % carColors.length]).convertSRGBToLinear())
  }
  for (const obj of [bodies, roofs, new Points(lamps, lights), new Points(moving, lights)]) {
    obj.frustumCulled = false
    scene.add(obj)
  }
  function placeCar(i, x, y, z, yaw) {
    vehicle.position.set(x, y + 0.5, z)
    vehicle.rotation.y = yaw
    vehicle.updateMatrix()
    bodies.setMatrixAt(i, vehicle.matrix)
    vehicle.position.y += 0.81
    vehicle.updateMatrix()
    roofs.setMatrixAt(i, vehicle.matrix)
  }
  let lastTime = -1
  return {
    pick(camera, x, y) {
      return picker.pick(buildings, camera, x, y)
    },
    resize(w, h, ratio) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, h, false)
      lights.uniforms.pixels.value = canvas.height
    },
    draw(camera, time) {
      if (time !== lastTime) {
        update(time, placeCar)
        for (const part of [bodies, roofs]) part.instanceMatrix.needsUpdate = true
        moving.attributes.position.data.needsUpdate = true
        lastTime = time
      }
      renderer.render(scene, camera)
    },
    dispose() {
      scene.children.forEach((o) => {
        o.geometry.dispose()
        o.material.dispose()
        o.dispose?.()
      })
      ;[facade, sky, letters].forEach((t) => t.dispose())
      renderer.dispose()
    },
  }
}
