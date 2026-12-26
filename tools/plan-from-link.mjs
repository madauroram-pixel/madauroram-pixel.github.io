// Sayfadaki "Bağlantı" düğmesinin verdiği adresi hazır düzene yazar.
//
//   node tools/plan-from-link.mjs plan-1 "https://.../#room&d=..."
//
// Dosya varsa adı (Plan - 1) korunur, yoksa üçüncü sözcük ad olur. Bağlantı
// sayfanın kendi koduyla çözülür: boyutlar, renkler ve eşyalar aynı doğrulamadan geçer.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const [id, link, title] = process.argv.slice(2)
if (!/^[a-z0-9-]+$/.test(id || '') || !link) {
  console.error('Kullanım: node tools/plan-from-link.mjs plan-1 "<bağlantı>" ["Görünen ad"]')
  process.exit(1)
}
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const file = join(root, 'src/room/configs', id + '.json')
const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null

const vite = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'custom', logLevel: 'error' })
try {
  const { configFromLink, linkCode } = await vite.ssrLoadModule('/src/room/lib/configs.js')
  const code = linkCode(link)
  if (!code) throw new Error('Bu bağlantının içinde düzen yok (#room&d=... olmalı).')
  const { migrated, ...cfg } = await configFromLink(code)
  const next = { ...cfg, name: title || old?.name || cfg.name, savedAt: null }
  writeFileSync(file, JSON.stringify(next, null, 2) + '\n')

  const key = (i) => JSON.stringify([i.type, i.pos, i.rot, i.scale, i.params, i.hidden])
  const was = new Map((old?.items || []).map((i) => [i.id, i]))
  const now = new Map(next.items.map((i) => [i.id, i]))
  const say = (label, list) => list.length && console.log(label + ': ' + list.map((i) => i.name).join(', '))
  console.log((old ? 'Güncellendi: ' : 'Oluşturuldu: ') + next.name + ' (' + next.items.length + ' eşya)')
  if (old) {
    say('  eklenen', next.items.filter((i) => !was.has(i.id)))
    say('  çıkan', old.items.filter((i) => !now.has(i.id)))
    say('  değişen', next.items.filter((i) => was.has(i.id) && key(was.get(i.id)) !== key(i)))
    if (JSON.stringify(old.plan) !== JSON.stringify(next.plan)) console.log('  ölçüler ya da renkler de değişti')
  }
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
} finally {
  await vite.close()
}
