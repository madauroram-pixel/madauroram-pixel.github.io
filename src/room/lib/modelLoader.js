// ---------------------------------------------------------------------------
// 3B model içe aktarma. Yükleyiciler ihtiyaç anında indirilir, sayfayı
// şişirmezler. Çok dosyalı modeller (.gltf + .bin + dokular, .obj + .mtl + doku)
// birlikte seçilebilir ya da tek bir .zip olarak verilebilir.
// ---------------------------------------------------------------------------
import * as THREE from 'three'
import { deleteAsset, getAsset, putAsset } from './assetStore'

const BINARY = new Set(['glb', 'fbx', 'stl', 'ply', '3mf', '3ds', 'usdz', 'usdc', 'kmz', 'amf'])
export const MODEL_EXTS = [
  'glb',
  'gltf',
  'obj',
  'fbx',
  'stl',
  'ply',
  'dae',
  '3mf',
  '3ds',
  'wrl',
  'vrml',
  'usdz',
  'usda',
  'usdc',
  'usd',
  'amf',
  'kmz',
]
// three.js ile okunamayan ama sık karşılaşılan biçimler için açık mesaj
const UNSUPPORTED = {
  blend: 'Blender dosyası doğrudan okunamıyor. Blender’da File > Export > glTF (.glb) ile dışa aktar.',
  skp: 'SketchUp dosyası doğrudan okunamıyor. SketchUp’tan .dae ya da .glb olarak dışa aktar.',
  max: '3ds Max dosyası doğrudan okunamıyor. .fbx ya da .glb olarak dışa aktar.',
  c4d: 'Cinema 4D dosyası doğrudan okunamıyor. .fbx ya da .glb olarak dışa aktar.',
  ma: 'Maya dosyası doğrudan okunamıyor. .fbx ya da .glb olarak dışa aktar.',
  mb: 'Maya dosyası doğrudan okunamıyor. .fbx ya da .glb olarak dışa aktar.',
  rar: 'RAR açılamıyor. Dosyaları .zip yap ya da tek tek seç.',
  '7z': '7z açılamıyor. Dosyaları .zip yap ya da tek tek seç.',
}

export const MODEL_ACCEPT =
  MODEL_EXTS.map((e) => '.' + e).join(',') +
  ',.zip,.mtl,.bin,.png,.jpg,.jpeg,.webp,.tga,.bmp,.ktx2,.dds,.hdr'

const extOf = (name) => (name.split('.').pop() || '').toLowerCase()
const baseOf = (path) => path.replace(/\\/g, '/').split('/').pop()

// Sadece tek bir decoder yolu var; Vite `base: './'` ile sitenin yanında durur.
const decoderBase = () => import.meta.env.BASE_URL + 'room-decoders/'

async function unzipBlob(file) {
  const { unzip } = await import('three/examples/jsm/libs/fflate.module.js')
  const bytes = new Uint8Array(await file.arrayBuffer())
  return new Promise((resolve, reject) => {
    unzip(bytes, (err, out) => (err ? reject(err) : resolve(out)))
  })
}

// Seçilen dosyaları { yol: Blob } haline getir; zip'leri açar.
async function collectFiles(fileList) {
  const files = {}
  for (const f of fileList) {
    if (extOf(f.name) === 'zip') {
      const entries = await unzipBlob(f)
      Object.entries(entries).forEach(([path, data]) => {
        if (path.endsWith('/') || path.startsWith('__MACOSX')) return
        files[path] = new Blob([data])
      })
    } else {
      files[f.webkitRelativePath || f.name] = f
    }
  }
  return files
}

function setupShadows(root) {
  const strip = []
  root.traverse((o) => {
    if (o.isLight || o.isCamera) strip.push(o)
    if (o.isMesh) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
  strip.forEach((o) => o.parent?.remove(o)) // modelin kendi ışıkları sahneyi bozmasın
}

async function parseWith(ext, files, main, renderer) {
  const urls = new Map()
  Object.entries(files).forEach(([path, blob]) => {
    const url = URL.createObjectURL(blob)
    urls.set(path.replace(/\\/g, '/').toLowerCase(), url)
    urls.set(baseOf(path).toLowerCase(), url)
  })
  const manager = new THREE.LoadingManager()
  manager.setURLModifier((raw) => {
    if (raw.startsWith('data:')) return raw
    let clean = raw.split('?')[0].replace(/\\/g, '/')
    try {
      clean = decodeURIComponent(clean)
    } catch (e) {
      /* olduğu gibi kalsın */
    }
    const lower = clean.toLowerCase().replace(/^(\.\/)+/, '')
    return urls.get(lower) || urls.get(baseOf(lower)) || raw
  })

  const blob = files[main]
  const data = BINARY.has(ext) ? await blob.arrayBuffer() : null
  const text = data ? null : await blob.text()

  switch (ext) {
    case 'glb':
    case 'gltf': {
      const [{ GLTFLoader }, { DRACOLoader }, { KTX2Loader }, { MeshoptDecoder }] = await Promise.all([
        import('three/examples/jsm/loaders/GLTFLoader.js'),
        import('three/examples/jsm/loaders/DRACOLoader.js'),
        import('three/examples/jsm/loaders/KTX2Loader.js'),
        import('three/examples/jsm/libs/meshopt_decoder.module.js'),
      ])
      const draco = new DRACOLoader(manager).setDecoderPath(decoderBase())
      const ktx2 = new KTX2Loader(manager).setTranscoderPath(decoderBase())
      if (renderer) ktx2.detectSupport(renderer)
      const loader = new GLTFLoader(manager)
        .setDRACOLoader(draco)
        .setKTX2Loader(ktx2)
        .setMeshoptDecoder(MeshoptDecoder)
      const buf = ext === 'glb' ? await blob.arrayBuffer() : text
      const gltf = await loader.parseAsync(buf, '')
      return gltf.scene || gltf.scenes?.[0]
    }
    case 'obj': {
      const [{ OBJLoader }, { MTLLoader }] = await Promise.all([
        import('three/examples/jsm/loaders/OBJLoader.js'),
        import('three/examples/jsm/loaders/MTLLoader.js'),
      ])
      const loader = new OBJLoader(manager)
      const mtlPath = Object.keys(files).find((p) => extOf(p) === 'mtl')
      if (mtlPath) {
        const mats = new MTLLoader(manager).parse(await files[mtlPath].text(), '')
        mats.preload()
        loader.setMaterials(mats)
      }
      return loader.parse(text)
    }
    case 'fbx': {
      const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js')
      return new FBXLoader(manager).parse(data, '')
    }
    case 'stl': {
      const { STLLoader } = await import('three/examples/jsm/loaders/STLLoader.js')
      const geo = new STLLoader(manager).parse(data)
      geo.computeVertexNormals()
      const mat = new THREE.MeshStandardMaterial({
        color: 0xc9c6bf,
        roughness: 0.6,
        vertexColors: !!geo.hasColors,
      })
      return new THREE.Mesh(geo, mat)
    }
    case 'ply': {
      const { PLYLoader } = await import('three/examples/jsm/loaders/PLYLoader.js')
      const geo = new PLYLoader(manager).parse(data)
      const colors = !!geo.attributes.color
      if (!geo.index && geo.attributes.position.count % 3 !== 0) {
        return new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.01, vertexColors: colors }))
      }
      if (!geo.attributes.normal) geo.computeVertexNormals()
      return new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({ color: 0xc9c6bf, roughness: 0.6, vertexColors: colors })
      )
    }
    case 'dae': {
      const { ColladaLoader } = await import('three/examples/jsm/loaders/ColladaLoader.js')
      return new ColladaLoader(manager).parse(text, '').scene
    }
    case '3mf': {
      const { ThreeMFLoader } = await import('three/examples/jsm/loaders/3MFLoader.js')
      return new ThreeMFLoader(manager).parse(data)
    }
    case '3ds': {
      const { TDSLoader } = await import('three/examples/jsm/loaders/TDSLoader.js')
      return new TDSLoader(manager).parse(data, '')
    }
    case 'wrl':
    case 'vrml': {
      const { VRMLLoader } = await import('three/examples/jsm/loaders/VRMLLoader.js')
      return new VRMLLoader(manager).parse(text, '')
    }
    case 'amf': {
      const { AMFLoader } = await import('three/examples/jsm/loaders/AMFLoader.js')
      return new AMFLoader(manager).parse(data)
    }
    case 'kmz': {
      const { KMZLoader } = await import('three/examples/jsm/loaders/KMZLoader.js')
      return new KMZLoader(manager).parse(data).scene
    }
    case 'usdz':
    case 'usdc':
    case 'usda':
    case 'usd': {
      const { USDLoader } = await import('three/examples/jsm/loaders/USDLoader.js')
      const buf = await blob.arrayBuffer()
      return new Promise((resolve, reject) => {
        const group = new USDLoader(manager).parse(buf, '', resolve, reject)
        // bazı sürümler onLoad çağırmadan grubu doğrudan döndürüyor
        if (group) setTimeout(() => resolve(group), 0)
      })
    }
    default:
      throw new Error('Desteklenmeyen biçim: .' + ext)
  }
}

// Model önbelleği: aynı model birden çok kez eklenirse tek kez ayrıştırılır.
const cache = new Map()

export function loadModel(assetId, renderer) {
  if (!cache.has(assetId)) {
    const p = (async () => {
      const rec = await getAsset(assetId)
      if (!rec) throw new Error('Model dosyası bu tarayıcıda yok: ' + assetId)
      let root
      try {
        root = await parseWith(extOf(rec.main), rec.files, rec.main, renderer)
      } catch (e) {
        console.warn('[odamız] ayrıştırma hatası:', e)
        throw new Error(rec.name + ' okunamadı, dosya bozuk ya da eksik olabilir (' + (e?.message || e) + ')')
      }
      if (!root) throw new Error('Dosyada görüntülenecek model bulunamadı.')
      setupShadows(root)
      root.updateMatrixWorld(true)
      return root
    })()
    p.catch(() => cache.delete(assetId))
    cache.set(assetId, p)
  }
  return cache.get(assetId)
}

export function clearModelCache() {
  cache.clear()
}

// Modelin döndürülmüş halinin yalın boyutu
function measure(root, rx = 0, ry = 0, rz = 0) {
  const inner = new THREE.Group()
  inner.rotation.set(rx, ry, rz)
  inner.add(root)
  inner.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(inner)
  inner.remove(root)
  return box
}

const clone = async (root) => {
  let skinned = false
  root.traverse((o) => {
    if (o.isSkinnedMesh) skinned = true
  })
  if (!skinned) return root.clone(true)
  const { clone: skeletonClone } = await import('three/examples/jsm/utils/SkeletonUtils.js')
  return skeletonClone(root)
}

// Sahneye konacak kopya: tabanı y=0'da, ortası x/z merkezinde ve params.w/h/d
// metre ölçüsünde olacak şekilde sarılır.
export async function modelInstance(params, renderer) {
  const root = await loadModel(params.assetId, renderer)
  const rad = THREE.MathUtils.degToRad
  const rx = rad(params.rx || 0)
  const ry = rad(params.ry || 0)
  const rz = rad(params.rz || 0)
  const inner = new THREE.Group()
  inner.rotation.set(rx, ry, rz)
  inner.add(await clone(root))
  inner.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(inner)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  inner.position.set(-center.x, -box.min.y, -center.z)
  const fit = new THREE.Group()
  fit.add(inner)
  const safe = (t, s) => (s > 1e-6 && t > 0 ? t / s : 1)
  fit.scale.set(safe(params.w, size.x), safe(params.h, size.y), safe(params.d, size.z))
  return fit
}

// Dosyanın birimi belli değil: ölçüye bakıp metre tahmini yap.
function guessScale(maxDim) {
  if (maxDim > 300) return 0.001 // mm
  if (maxDim > 30) return 0.01 // cm
  if (maxDim > 6) return 0.1
  if (maxDim < 0.02) return 100
  return 1
}

export function roundSize(v) {
  return Math.max(0.01, Math.round(v * 1000) / 1000)
}

// Ölçüyü, üçgen sayısını çıkar; yüklemeden önce dosyanın sağlam olduğunu da
// doğrular çünkü model burada gerçekten ayrıştırılıyor.
async function describe(assetId, renderer) {
  const root = await loadModel(assetId, renderer)
  const box = measure(root)
  const size = box.getSize(new THREE.Vector3())
  if (![size.x, size.y, size.z].every(Number.isFinite) || Math.max(size.x, size.y, size.z) === 0) {
    throw new Error('Modelde geometri yok ya da boş.')
  }
  let tris = 0
  root.traverse((o) => {
    if (o.isMesh && o.geometry) {
      const g = o.geometry
      tris += (g.index ? g.index.count : g.attributes.position?.count || 0) / 3
    }
  })
  const k = guessScale(Math.max(size.x, size.y, size.z))
  return {
    native: { w: size.x, h: size.y, d: size.z },
    size: { w: roundSize(size.x * k), h: roundSize(size.y * k), d: roundSize(size.z * k) },
    tris: Math.round(tris),
  }
}

// Seçilen dosyalardan model(ler) oluştur. Her ana dosya ayrı model olur; doku,
// .bin, .mtl gibi yan dosyalar hepsine eklenir.
export async function importModelFiles(fileList, renderer) {
  const files = await collectFiles(fileList)
  const paths = Object.keys(files)
  const mains = paths.filter((p) => MODEL_EXTS.includes(extOf(p)))
  if (!mains.length) {
    const bad = paths.map((p) => UNSUPPORTED[extOf(p)]).find(Boolean)
    throw new Error(bad || 'Bu seçimde bir 3B model dosyası bulamadım.')
  }
  const extras = {}
  paths.filter((p) => !mains.includes(p)).forEach((p) => (extras[p] = files[p]))

  // tek model içeren zip'te asıl isim zip'in kendisidir ("scene.gltf" değil)
  const zipName =
    fileList.length === 1 && extOf(fileList[0].name) === 'zip' && mains.length === 1
      ? fileList[0].name.replace(/\.[^.]+$/, '')
      : null

  const results = []
  for (const main of mains) {
    const name = zipName || baseOf(main).replace(/\.[^.]+$/, '')
    const rec = await putAsset({
      kind: 'model',
      name,
      main,
      files: { [main]: files[main], ...extras },
    })
    try {
      const info = await describe(rec.id, renderer)
      results.push({ assetId: rec.id, name, bytes: rec.size, ...info })
    } catch (e) {
      await deleteAsset(rec.id) // açılmayan dosya depoda yer kaplamasın
      throw e
    }
  }
  return results
}
