import { Raycaster, Vector2 } from 'three'

// The model batches the entire district into one draw call. Ranges of triangle
// indices map back to the original building for occasional tap/click queries.
export function makePicker() {
  const features = [],
    ray = new Raycaster(),
    screen = new Vector2()
  function register(first, last, feature) {
    features.push({ first, last, feature })
  }
  function pick(mesh, camera, x, y) {
    ray.setFromCamera(screen.set(x * 2 - 1, 1 - y * 2), camera)
    const hit = ray.intersectObject(mesh, false)[0]
    if (!hit) return null
    return (
      features.find(({ first, last }) => hit.faceIndex >= first && hit.faceIndex < last)?.feature ?? null
    )
  }
  return { register, pick }
}

export function focusBuilding(feature, yaw) {
  const [height, outline, , , name] = feature
  let west = Infinity,
    east = -Infinity,
    north = Infinity,
    south = -Infinity
  for (let k = 0; k < outline.length; k += 2) {
    west = Math.min(west, outline[k])
    east = Math.max(east, outline[k])
    north = Math.min(north, outline[k + 1])
    south = Math.max(south, outline[k + 1])
  }
  const x = (west + east) / 2,
    z = (north + south) / 2
  const lat = -1.2886893 - z / 110574,
    lng = 36.8231185 + x / 111290
  const size = Math.max(east - west, south - north, height)
  return {
    name: name || 'Building',
    area: 'Nairobi · Selected building',
    lat,
    lng,
    target: [x, Math.max(5, height * 0.52), z],
    pitch: height > 58 ? 0.49 : 0.88,
    radius: Math.max(145, size * 2.45),
    yaw,
    fov: 43,
  }
}
