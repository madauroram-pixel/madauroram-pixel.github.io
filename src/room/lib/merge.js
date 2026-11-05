// ---------------------------------------------------------------------------
// Çizim çağrısı azaltma. Bir eşyanın parçaları (orgun her tuşu, duvarın her
// yüzü...) ayrı ayrı çizilmesin diye aynı materyali paylaşanlar tek bir
// geometride birleştirilir. Görüntü değişmez, ekran kartının işi azalır.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Doku ölçeğini malzeme kopyalamak yerine UV'ye işle: böylece aynı boyadaki
// duvarlar tek materyal kullanır ve birleştirilebilir.
export function scaleUV(geo, u, v) {
  const a = geo.attributes.uv
  for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v)
  a.needsUpdate = true
  return geo
}

// BoxGeometry'de her yüzün 4 köşesi var; sıra +x -x +y -y +z -z
export function scaleBoxFaceUV(geo, face, u, v) {
  const a = geo.attributes.uv
  for (let i = face * 4; i < face * 4 + 4; i++) a.setXY(i, a.getX(i) * u, a.getY(i) * v)
  a.needsUpdate = true
}

function pieces(mesh) {
  const { geometry, material } = mesh
  if (!Array.isArray(material)) return [{ geometry: geometry.clone(), material }]
  return geometry.groups.map((g) => {
    const part = geometry.clone()
    part.clearGroups()
    if (part.index) part.setIndex(Array.from(part.index.array.slice(g.start, g.start + g.count)))
    return { geometry: part.toNonIndexed(), material: material[g.materialIndex] }
  })
}

export function mergeGroup(root) {
  root.updateWorldMatrix(false, true)
  const toRoot = root.matrixWorld.clone().invert()
  const buckets = new Map()
  const merged = []
  const relative = new THREE.Matrix4()

  root.traverse((o) => {
    if (!o.isMesh || o === root) return
    if (o.isSkinnedMesh || o.isInstancedMesh || o.userData.noRay) return
    relative.multiplyMatrices(toRoot, o.matrixWorld)
    if (relative.determinant() <= 0) return // aynalanmış parçalar olduğu gibi kalır
    pieces(o).forEach(({ geometry, material }) => {
      geometry.applyMatrix4(relative)
      const attrs = Object.keys(geometry.attributes).sort().join()
      const key = [material.uuid, o.castShadow, o.receiveShadow, !!geometry.index, attrs].join('|')
      if (!buckets.has(key)) {
        buckets.set(key, { material, cast: o.castShadow, receive: o.receiveShadow, list: [] })
      }
      buckets.get(key).list.push(geometry)
    })
    merged.push(o)
  })

  merged.forEach((o) => {
    o.parent.remove(o)
    o.geometry.dispose()
  })

  buckets.forEach(({ material, cast, receive, list }) => {
    const geometry = list.length > 1 ? mergeGeometries(list, false) : list[0]
    if (list.length > 1) list.forEach((g) => g.dispose())
    const mesh = new THREE.Mesh(geometry, material)
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    root.add(mesh)
  })

  // içi boşalan ara grupları temizle
  const empty = []
  root.traverse((o) => {
    if (o !== root && o.isGroup && !o.children.length) empty.push(o)
  })
  empty.forEach((o) => o.parent?.remove(o))
  return root
}

export { mergeGeometries }
