// ---------------------------------------------------------------------------
// O an üzerinde çalıştığın yerleşimin otomatik kaydı (localStorage).
// Modeller ve fotoğraflar burada değil, assetStore.js içinde; burada sadece
// onlara verilen kimlikler durur. İsimli düzenler için bkz. configs.js.
// ---------------------------------------------------------------------------
import {
  DEFAULT_ITEMS,
  DEFAULT_PLAN,
  DEFAULT_SETTINGS,
  LEGACY_STORAGE_KEYS,
  STORAGE_KEY,
} from '../data/defaults'
import { CONFIG_FORMAT, CONFIG_VERSION, fingerprint, normalizePlan, normalizeSettings, saveConfig } from './configs'
import { derive } from './plan'

const clone = (o) => JSON.parse(JSON.stringify(o))

export const REAL_ROOM = 'Odanın şu anki hali'

// source: ekrandaki yerleşim nereden geldi ve o andaki parmak izi. Parmak izi
// tutmuyorsa kaydedilmemiş değişiklik var demektir.
export const sourceOf = (kind, id, name, layout) => ({ kind, id, name, print: fingerprint(layout), seq: Date.now() })
export const isDirty = (layout) => !!layout.source && fingerprint(layout) !== layout.source.print

export function defaultLayout() {
  const layout = {
    version: 1,
    plan: clone(DEFAULT_PLAN),
    items: clone(DEFAULT_ITEMS),
    settings: clone(DEFAULT_SETTINGS),
    custom: [],
  }
  return { ...layout, source: sourceOf('default', null, REAL_ROOM, layout) }
}

// Kaydedilmiş yerleşim ile koddaki varsayılanları birleştir: konum / dönüş /
// boyut senden, modelin kendi ayarları kodun güncel halinden gelsin.
function mergeItems(baseItems, savedItems) {
  if (!Array.isArray(savedItems) || !savedItems.length) return baseItems
  const byId = new Map(baseItems.map((i) => [i.id, i]))
  return savedItems.map((s) => {
    const b = byId.get(s.id)
    // Kimlik aynı ama tip farklıysa bu başka bir düzenin eşyası: dokunma.
    if (!b || b.type !== s.type) return s
    return {
      ...b,
      pos: s.pos || b.pos,
      rot: s.rot ?? b.rot,
      scale: s.scale ?? b.scale,
      hidden: s.hidden,
      name: s.name ?? b.name,
      params: s.params ?? b.params,
      light: b.light ? { ...b.light, ...(s.light || {}) } : s.light,
    }
  })
}

// Oda planı değişmeden önceki kayıtlar kaybolmasın: isimli yedek olarak, olduğu
// gibi saklanır. Yeni ölçülere uyarlama yüklenirken yapılır (normalizeConfig).
function keepLegacySaves() {
  LEGACY_STORAGE_KEYS.forEach((key) => {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) return
      const { plan, items, settings, custom } = JSON.parse(raw)
      if (plan && Array.isArray(items)) {
        saveConfig(
          {
            format: CONFIG_FORMAT,
            version: CONFIG_VERSION,
            name: key === 'odamiz_layout_v4' ? 'Önceki yerleşim (yedek)' : 'Eski düzen (yedek)',
            savedAt: new Date(0).toISOString(),
            plan,
            items,
            settings,
            custom: custom || [],
            camera: null,
          },
          null,
          'legacy-' + key
        )
      }
      localStorage.removeItem(key)
    } catch (e) {
      console.warn('[odamız] eski kayıt taşınamadı:', e)
    }
  })
}

export function hasAutosave() {
  try {
    return !!localStorage.getItem(STORAGE_KEY)
  } catch (e) {
    return false
  }
}

export function loadLayout() {
  const base = defaultLayout()
  keepLegacySaves()
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return base
    const saved = JSON.parse(raw)
    // Odanın el değmemiş haliyse kodun güncel ölçüleri geçerli olsun
    if (saved.source?.kind === 'default' && !isDirty(saved)) {
      return { ...base, settings: normalizeSettings(saved.settings), custom: saved.custom || [] }
    }
    return {
      version: 1,
      name: saved.name,
      plan: normalizePlan(saved.plan),
      items: mergeItems(base.items, saved.items),
      settings: normalizeSettings(saved.settings),
      custom: saved.custom || [],
      source: saved.source || sourceOf('none', null, saved.name || '', { plan: {}, items: [] }),
    }
  } catch (e) {
    console.warn('[odamız] kayıt okunamadı:', e)
    return base
  }
}

let saveTimer = null
export function saveLayout(data) {
  clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch (e) {
      console.warn('[odamız] kayıt yazılamadı:', e)
    }
  }, 350)
}

export function clearLayout() {
  clearTimeout(saveTimer)
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch (e) {
    /* yoksay */
  }
}

// Ölçü değişince eşyalar en yakın duvarlarına yapışık kalsın; tavan lambaları
// ise bulundukları odanın aynı oranında dursun.
export function reflowItems(items, prevPlan, nextPlan) {
  const a = derive(prevPlan)
  const b = derive(nextPlan)
  const keep = (v, lo, hi, lo2, hi2) => (v - lo <= hi - v ? lo2 + (v - lo) : hi2 - (hi - v))
  const frac = (v, lo, hi, lo2, hi2) => lo2 + ((v - lo) / (hi - lo || 1)) * (hi2 - lo2)
  const bathCeilA = prevPlan.bath.ceil
  const bathCeilB = nextPlan.bath.ceil
  // banyoda girinti ve küvet nişi ana dikdörtgenin dışına taşıyor
  const bounds = (d, zone) => (zone === 'bath' ? d.zones.bath.rect : d[zone])

  return items.map((it) => {
    if (!['room', 'corridor', 'bath'].includes(it.zone)) return it
    const ra = bounds(a, it.zone)
    const rb = bounds(b, it.zone)
    let [x, y, z] = it.pos
    const onCeiling = Math.abs(y - prevPlan.ceilH) < 0.01 || Math.abs(y - bathCeilA) < 0.01
    const place = onCeiling ? frac : keep
    x = place(x, ra.x0, ra.x1, rb.x0, rb.x1)
    z = place(z, ra.z0, ra.z1, rb.z0, rb.z1)
    if (Math.abs(y - prevPlan.ceilH) < 0.01) y = nextPlan.ceilH
    else if (Math.abs(y - bathCeilA) < 0.01) y = bathCeilB
    if (it.type === 'curtains' || it.type === 'linenCurtains') z = it.pos[2] + b.window.z - a.window.z
    const pos = [x, y, z].map((v) => Math.round(v * 1000) / 1000)
    return pos.every((v, i) => Math.abs(v - it.pos[i]) < 1e-6) ? it : { ...it, pos }
  })
}

export const newId = (type) => type + '-' + Math.random().toString(36).slice(2, 8)
