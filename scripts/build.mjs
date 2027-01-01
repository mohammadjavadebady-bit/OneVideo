import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { unzipSync, zipSync } from 'fflate'
import sharp from 'sharp'

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'))
const manifest = await readJson('extension/manifest.json')
const pkg = await readJson('package.json')
const lock = await readJson('package-lock.json')
const sites = ['https://www.youtube.com/*']
const assets = ['fonts/Estedad.ttf', 'icons/mark.png', 'icons/search.png', 'horizon.webp']
const switches = ['focus', 'recommendations', 'shorts', 'comments', 'chat', 'autoplay', 'ads']
const sizes = [16, 32, 48, 128]

// Treat changes in scope or permissions as intentional release decisions.
assert.equal(manifest.manifest_version, 3)
assert.equal(manifest.name, 'OneVideo')
assert.equal(manifest.author, pkg.author)
assert.equal(manifest.version, pkg.version)
assert.equal(manifest.version, lock.packages[''].version)
assert.match(manifest.version, /^\d+\.\d+\.\d+$/)
assert.equal(manifest.default_locale, 'en')
assert.equal(manifest.description, '__MSG_description__')
assert.deepEqual(manifest.permissions, ['storage', 'declarativeNetRequest'])
for (const key of ['host_permissions', 'optional_permissions', 'optional_host_permissions']) {
  assert.deepEqual(manifest[key] ?? [], [])
}
assert.equal(manifest.action.default_popup, 'popup.html')
assert.deepEqual(manifest.content_scripts, [
  {
    matches: sites,
    run_at: 'document_start',
    css: ['content.css'],
    js: ['settings.js', 'ads.js', 'content.js']
  }
])
assert.deepEqual(manifest.web_accessible_resources, [{ resources: assets, matches: sites }])
assert.deepEqual(manifest.icons, Object.fromEntries(sizes.map((n) => [n, 'icons/' + n + '.png'])))

// An explicit list keeps local notes, browser profiles and build output out of the ZIP.
const paths = [
  'manifest.json',
  'content.css',
  'content.js',
  'ads.js',
  'worker.js',
  'rules.json',
  'settings.js',
  'popup.html',
  'popup.css',
  'popup.js',
  'fonts/OFL.txt',
  ...assets,
  ...Object.values(manifest.icons),
  ...switches.map((id) => 'icons/' + id + '.png'),
  '_locales/en/messages.json',
  '_locales/fa/messages.json'
]
const files = { LICENSE: await readFile('LICENSE') }
for (const path of paths.sort()) {
  files[path] = await readFile(join('extension', path))
  assert.ok(files[path].length, path)
}
for (const size of sizes) {
  const image = await sharp(files[manifest.icons[size]]).metadata()
  assert.deepEqual([image.format, image.width, image.height], ['png', size, size])
}
for (const language of ['en', 'fa']) {
  const { description } = JSON.parse(files['_locales/' + language + '/messages.json'])
  assert.ok(description.message.trim() && description.message.length <= 132)
}

// Fixed entry order and timestamps keep builds reproducible across checkouts.
const zip = zipSync(files, { level: 9, mtime: new Date(2025, 0, 1) })
const extracted = unzipSync(zip)
const unpack = await mkdtemp(join(tmpdir(), 'onevideo-test-'))
try {
  for (const [name, bytes] of Object.entries(files)) {
    assert.deepEqual(Buffer.from(extracted[name]), bytes)
    const target = join(unpack, name)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, extracted[name])
  }
  process.env.ONEVIDEO_PATH = unpack
  await import('../tests/browser.mjs')
} finally {
  await rm(unpack, { recursive: true, force: true, maxRetries: 3 })
}

const path = 'dist/OneVideo-' + manifest.version + '.zip'
await mkdir('dist', { recursive: true })
await writeFile(path, zip)
assert.deepEqual(await readFile(path), Buffer.from(zip))
console.log(path, zip.length, 'bytes,', Object.keys(files).length, 'verified files')
console.log('SHA-256', createHash('sha256').update(zip).digest('hex'))
