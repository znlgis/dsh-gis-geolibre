import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { isBuiltin } from 'node:module'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const abs = (rel) => path.join(ROOT, ...rel.split('/'))
const readText = (rel) => fs.readFileSync(abs(rel), 'utf8')
const readJson = (rel) => JSON.parse(readText(rel))
const exists = (rel) => fs.existsSync(abs(rel))
const posix = (p) => p.split(path.sep).join('/')

function walkFiles(dirRel = '') {
  const out = []
  const base = dirRel ? abs(dirRel) : ROOT
  for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue
    const rel = dirRel ? dirRel + '/' + entry.name : entry.name
    if (entry.isDirectory()) out.push(...walkFiles(rel))
    else if (entry.isFile()) out.push(rel)
  }
  return out
}

function globToRegExp(pattern) {
  let re = ''
  for (const ch of pattern) {
    if (ch === '*') re += '[^/]*'
    else if ('\\^$.|?+()[]{}'.includes(ch)) re += '\\' + ch
    else re += ch
  }
  // Treat the custom '**' expansion from '[^/]*[^/]*' as a cross-directory match.
  return new RegExp('^' + re.replace(/\[\^\/\]\*\[\^\/\]\*/g, '.*') + '$')
}

// A single path is published when an npm 'files' entry names it, names an
// ancestor directory (e.g. 'fixtures'), or matches it as a glob.
function isPackagedBy(filesList, relFile) {
  return filesList.some((entry) => {
    if (entry === relFile) return true
    if (entry.endsWith('/**')) return relFile.startsWith(entry.slice(0, -2))
    if (entry.includes('*')) return globToRegExp(entry).test(relFile)
    return exists(entry) && fs.statSync(abs(entry)).isDirectory() && relFile.startsWith(entry + '/')
  })
}

// Minimal, dependency-free YAML subset reader for the tiny cordis patch and
// SKILL.md frontmatter shipped by this package (maps, sequences, scalars).
function parseSimpleYaml(text) {
  const stripComment = (line) => {
    let quote = null
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (quote) { if (ch === quote) quote = null; continue }
      if (ch === "'" || ch === '"') { quote = ch; continue }
      if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i)
    }
    return line
  }
  const lines = []
  for (const raw of text.split(/\r?\n/)) {
    const clean = stripComment(raw).replace(/\s+$/, '')
    if (!clean.trim()) continue
    lines.push({ indent: clean.match(/^ */)[0].length, text: clean.trim() })
  }
  const parseScalar = (raw) => {
    const v = raw.trim()
    if (v === '') return ''
    if (v === '[]') return []
    if (v === '{}') return {}
    if (v === 'true') return true
    if (v === 'false') return false
    if (v === 'null' || v === '~') return null
    if (/^-?\d+(?:\.\d+)?$/.test(v)) return Number(v)
    if ((v.startsWith("'") && v.endsWith("'")) || (v.startsWith('"') && v.endsWith('"'))) {
      const inner = v.slice(1, -1)
      return v[0] === "'" ? inner.replace(/''/g, "'") : inner.replace(/\\"/g, '"')
    }
    return v
  }
  let idx = 0
  const nextIndent = () => (idx < lines.length ? lines[idx].indent : -1)
  function parseBlock(indent) {
    if (idx >= lines.length || lines[idx].indent < indent) return null
    return lines[idx].text.startsWith('-') ? parseSeq(lines[idx].indent) : parseMap(lines[idx].indent)
  }
  function parseMap(indent) {
    const obj = {}
    while (idx < lines.length && lines[idx].indent === indent && !lines[idx].text.startsWith('-')) {
      const m = lines[idx].text.match(/^([A-Za-z0-9_.-]+):(?:\s+(.*))?$/)
      if (!m) throw new Error('Unsupported YAML line: ' + lines[idx].text)
      idx += 1
      obj[m[1]] = m[2] !== undefined && m[2] !== '' ? parseScalar(m[2]) : (nextIndent() > indent ? parseBlock(nextIndent()) : '')
    }
    return obj
  }
  function parseSeq(indent) {
    const arr = []
    while (idx < lines.length && lines[idx].indent === indent && lines[idx].text.startsWith('-')) {
      const content = lines[idx].text.slice(1).trim()
      idx += 1
      if (content === '') { arr.push(nextIndent() > indent ? parseBlock(nextIndent()) : null); continue }
      const m = content.match(/^([A-Za-z0-9_.-]+):(?:\s+(.*))?$/)
      if (!m) { arr.push(parseScalar(content)); continue }
      const item = {}
      item[m[1]] = m[2] !== undefined && m[2] !== '' ? parseScalar(m[2]) : (nextIndent() > indent + 2 ? parseBlock(nextIndent()) : '')
      if (nextIndent() === indent + 2) Object.assign(item, parseMap(indent + 2))
      arr.push(item)
    }
    return arr
  }
  return parseBlock(lines[0].indent)
}

test('package.json declares a self-contained ESM DSH bundle with resolvable exports', () => {
  const pkg = readJson('package.json')
  assert.equal(pkg.name, '@dsh-gis/dsh-gis-geolibre')
  assert.equal(pkg.type, 'module')
  assert.match(pkg.version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/)
  assert.equal(pkg.license, 'MIT')
  assert.equal(pkg.publishConfig?.access, 'public')
  assert.equal(typeof pkg.description, 'string')
  assert.ok(pkg.description.length > 20)
  assert.equal(typeof pkg.engines?.dsh, 'string')
  assert.match(pkg.engines.dsh, /^[\^~]?\d+\./)
  assert.deepEqual({ ...pkg.exports }, {
    '.': './index.js',
    './client': './client.js',
    './locale/*.json': './locale/*.json',
    './icon': './icon.svg',
  })
  for (const target of Object.values(pkg.exports)) {
    assert.ok(target.startsWith('./'))
    if (target.includes('*')) {
      for (const name of fs.readdirSync(abs('locale')).filter((f) => f.endsWith('.json'))) {
        assert.ok(exists(target.replace('*', name.replace(/\.json$/, ''))), target + ' should resolve ' + name)
      }
    } else {
      assert.ok(exists(target), target + ' should exist')
      assert.ok(fs.statSync(abs(target)).isFile(), target + ' should be a file')
    }
  }
  assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml')
  assert.ok(exists(pkg.dsh.bundle.patch))
  assert.equal(pkg.dsh?.client?.platform, 'web')
  assert.equal(pkg.dsh.client.immediately, true)
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-sidebar-right'))
  for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
    assert.ok(!pkg[field] || Object.keys(pkg[field]).length === 0, field + ' must stay empty (Node built-ins only)')
  }
})

test('scripts.test runs the node:test files present in tests/', () => {
  const pkg = readJson('package.json')
  assert.equal(pkg.scripts?.test, 'node --test tests/*.test.mjs')
  assert.equal(pkg.scripts.pretest, undefined)
  assert.equal(pkg.scripts.posttest, undefined)
  const files = fs.readdirSync(abs('tests')).filter((name) => name.endsWith('.test.mjs')).sort()
  for (const name of ['m2.test.mjs', 'm3.test.mjs', 'sql.test.mjs', 'package.test.mjs']) {
    assert.ok(files.includes(name), 'expected test file ' + name)
    assert.ok(fs.statSync(abs('tests/' + name)).size > 0, name + ' must not be empty')
  }
  for (const name of files) assert.match('tests/' + name, /^tests\/[^/]+\.test\.mjs$/)
})

test('package files whitelist covers every runtime asset and each pattern resolves', () => {
  const pkg = readJson('package.json')
  assert.ok(Array.isArray(pkg.files) && pkg.files.length > 0)
  for (const required of ['index.js', 'client.js', 'sql.js', 'm2.js', 'm3.js', 'skills/**', 'runtime/**', 'cordis.patch.yml', 'locale/*.json', 'icon.svg', 'fixtures', 'README.md', 'README.en.md', 'LICENSE']) {
    assert.ok(pkg.files.includes(required), 'files should list ' + required)
  }
  // The packaged GeoLibre runtime is a real build, not an empty placeholder.
  const runtimeIndex = 'runtime/geolibre/index.html'
  assert.ok(exists(runtimeIndex), 'bundled GeoLibre runtime must exist')
  assert.ok(isPackagedBy(pkg.files, runtimeIndex), 'bundled GeoLibre runtime must be published')
  assert.ok(fs.statSync(abs(runtimeIndex)).size > 500, 'bundled index.html should be a real GeoLibre build')
  const runtimeAssets = fs.readdirSync(abs('runtime/geolibre/assets')).filter((f) => f.endsWith('.js'))
  assert.ok(runtimeAssets.length > 2, 'bundled runtime should contain built JS assets')
  assert.ok(isPackagedBy(pkg.files, 'runtime/geolibre/assets/' + runtimeAssets[0]))
  const buildInfo = readJson('runtime/build-info.json')
  assert.equal(buildInfo.version, '3.15.0')
  assert.equal(buildInfo.source, 'https://github.com/opengeos/GeoLibre')
  assert.match(buildInfo.commit, /^[0-9a-f]{40}$/)
  assert.ok(buildInfo.patches.some((p) => p.endsWith('geolibre-0001-embed-origin-dsh-desktop.patch')))
  assert.ok(buildInfo.patches.some((p) => p.endsWith('geolibre-0002-assistant-embed-bridge.patch')))
  assert.ok(isPackagedBy(pkg.files, 'runtime/build-info.json'))
  const candidates = walkFiles().filter((f) => !/^(tests|docs|\.github|assets)\//.test(f))
  for (const entry of pkg.files) {
    assert.ok(candidates.some((f) => isPackagedBy([entry], f)), 'files entry matches no repository file: ' + entry)
  }
  for (const rel of [
    'index.js', 'client.js', 'sql.js', 'm2.js', 'm3.js', 'cordis.patch.yml', 'icon.svg',
    'locale/en.json', 'locale/zh.json', 'fixtures/sample.geolibre', 'fixtures/population-density.geolibre',
    'skills/geolibre-workbench/SKILL.md', 'README.md', 'README.en.md', 'LICENSE',
  ]) {
    assert.ok(exists(rel), rel + ' should exist')
    assert.ok(isPackagedBy(pkg.files, rel), rel + ' must be included by the npm files whitelist')
  }
  // Tests, docs and build-time assets are not part of the published runtime payload.
  assert.equal(isPackagedBy(pkg.files, 'tests/sql.test.mjs'), false)
  assert.equal(isPackagedBy(pkg.files, 'docs/geolibre-dsh-plugin-plan.md'), false)
  assert.equal(isPackagedBy(pkg.files, 'assets/icon-180.png'), false)
})

test('runtime modules import only Node built-ins and packaged local modules', () => {
  const pkg = readJson('package.json')
  const hostModules = ['index.js', 'm2.js', 'm3.js', 'sql.js']
  const localDeps = new Set()
  for (const file of hostModules) {
    const src = readText(file)
    const specs = [...src.matchAll(/^\s*import\b[^\n]*\bfrom\s+['"]([^'"]+)['"]/gm)].map((m) => m[1])
    // sql.js is standalone; the entry point and the M2/M3 modules must import locally.
    if (file === 'sql.js') assert.equal(specs.length, 0, 'sql.js should stay dependency-free')
    else assert.ok(specs.length > 0, file + ' should have static imports')
    for (const spec of specs) {
      if (spec.startsWith('node:')) { assert.ok(isBuiltin(spec), spec + ' is not a Node built-in'); continue }
      assert.ok(spec.startsWith('./') || spec.startsWith('../'), file + ' imports a bare third-party specifier: ' + spec)
      const rel = posix(path.normalize(path.join(path.dirname(file), spec)))
      assert.ok(exists(rel), file + ' imports missing file ' + spec)
      assert.ok(isPackagedBy(pkg.files, rel), file + ' imports ' + rel + ' which is not packaged')
      localDeps.add(rel)
    }
  }
  assert.deepEqual([...localDeps].sort(), ['m2.js', 'm3.js', 'sql.js'])
  // The browser client has no static imports and asks the host loader only for React.
  const client = readText('client.js')
  assert.equal(/^\s*import\s/m.test(client), false)
  assert.deepEqual([...client.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)].map((m) => m[1]), ['react'])
})

test('cordis.patch.yml is a minimal bundle patch with portable, typed config', () => {
  const pkg = readJson('package.json')
  const raw = readText('cordis.patch.yml')
  const doc = parseSimpleYaml(raw)
  assert.deepEqual(doc, [{
    insert: [{
      id: 'geolibre-workbench',
      name: pkg.name,
      config: { requestTimeoutMs: 30000, workspaceRoots: [] },
    }],
  }])
  const config = doc[0].insert[0].config
  assert.ok(Number.isInteger(config.requestTimeoutMs) && config.requestTimeoutMs > 0)
  assert.ok(Array.isArray(config.workspaceRoots))
  // GeoLibre is bundled: a fresh install must not ask the user for runtimeDir.
  assert.equal('runtimeDir' in config, false)
  assert.doesNotMatch(raw, /set runtimeDir|leave empty to configure/i)
  // The shared patch must not hard-code a machine-specific absolute path.
  assert.equal(/[A-Za-z]:[\\/]/.test(raw) || /['"]\/(?:Users|home|opt|usr)\//.test(raw), false)
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  // Client tab kind/id and the host runtime use the same workbench identifiers.
  const client = readText('client.js')
  assert.match(client, /const KIND = 'geolibre-workbench'/)
  for (const key of ['runtimeDir', 'requestTimeoutMs', 'workspaceRoots']) assert.ok(readText('index.js').includes(key), 'host should read config key ' + key)
})

function flattenKeys(value, prefix = '') {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.keys(value).flatMap((k) => flattenKeys(value[k], prefix ? prefix + '.' + k : k))
  }
  return [prefix]
}

test('locale JSON files are valid, key-aligned and translated', () => {
  const en = readJson('locale/en.json')
  const zh = readJson('locale/zh.json')
  const keys = flattenKeys(en)
  assert.deepEqual(keys, ['meta.title', 'meta.description'])
  assert.deepEqual(flattenKeys(zh), keys)
  for (const [name, doc] of [['en', en], ['zh', zh]]) {
    for (const key of keys) {
      const value = key.split('.').reduce((o, part) => o[part], doc)
      assert.equal(typeof value, 'string', name + ' ' + key)
      assert.ok(value.trim().length > 0, name + ' ' + key + ' should not be blank')
      assert.equal(value, value.trim())
    }
    assert.match(doc.meta.title, /GeoLibre/)
  }
  assert.notEqual(en.meta.title, zh.meta.title)
  assert.notEqual(en.meta.description, zh.meta.description)
  assert.match(zh.meta.title, /[\u4e00-\u9fff]/, 'zh locale should contain Chinese text')
  const localeFiles = fs.readdirSync(abs('locale')).filter((f) => f.endsWith('.json')).sort()
  assert.deepEqual(localeFiles, ['en.json', 'zh.json'])
  const pkg = readJson('package.json')
  for (const f of localeFiles) {
    assert.ok(exists(pkg.exports['./locale/*.json'].replace('*', f.replace(/\.json$/, ''))))
    assert.ok(isPackagedBy(pkg.files, 'locale/' + f))
  }
})

function assertFiniteCoordinate(value, label) {
  if (typeof value === 'number') { assert.ok(Number.isFinite(value), label + ' must be a finite number'); return }
  assert.ok(Array.isArray(value) && value.length > 0, label + ' must be a non-empty coordinate array')
  for (const item of value) assertFiniteCoordinate(item, label)
}

function validateGeoLibreProject(project, label) {
  assert.ok(project && typeof project === 'object' && !Array.isArray(project), label + ' should be an object')
  assert.equal(typeof project.version, 'string', label + ' version')
  assert.match(project.version, /^\d+\.\d+\.\d+$/)
  assert.ok(typeof project.name === 'string' && project.name.trim().length > 0, label + ' name')
  const mv = project.mapView
  assert.ok(mv && typeof mv === 'object', label + ' mapView')
  assert.ok(Array.isArray(mv.center) && mv.center.length === 2 && mv.center.every(Number.isFinite), label + ' mapView.center')
  assert.ok(Number.isFinite(mv.zoom) && mv.zoom >= 0 && mv.zoom <= 24, label + ' mapView.zoom')
  assert.equal(typeof project.basemapVisible, 'boolean')
  assert.ok(project.preferences && typeof project.preferences === 'object', label + ' preferences')
  assert.ok(Array.isArray(project.layers) && project.layers.length > 0, label + ' layers')
  const ids = new Set()
  for (const layer of project.layers) {
    assert.ok(typeof layer.id === 'string' && layer.id.length > 0, label + ' layer.id')
    assert.ok(!ids.has(layer.id), label + ' duplicate layer id ' + layer.id)
    ids.add(layer.id)
    assert.ok(typeof layer.name === 'string' && layer.name.trim().length > 0, label + ' layer.name')
    assert.equal(layer.type, 'geojson', label + ' layer ' + layer.id + ' type')
    assert.equal(typeof layer.visible, 'boolean')
    assert.ok(Number.isFinite(layer.opacity) && layer.opacity >= 0 && layer.opacity <= 1, label + ' layer opacity')
    const fc = layer.geojson
    assert.equal(fc?.type, 'FeatureCollection', label + ' layer ' + layer.id + ' geojson')
    assert.ok(Array.isArray(fc.features) && fc.features.length > 0, label + ' layer ' + layer.id + ' features')
    for (const feature of fc.features) {
      assert.equal(feature?.type, 'Feature')
      assert.ok(feature.properties && typeof feature.properties === 'object' && !Array.isArray(feature.properties), label + ' feature properties')
      assert.equal(typeof feature.geometry?.type, 'string')
      assertFiniteCoordinate(feature.geometry.coordinates, label + ' ' + layer.id + ' geometry')
    }
  }
  assert.ok(project.styles && typeof project.styles === 'object' && !Array.isArray(project.styles), label + ' styles')
  for (const key of Object.keys(project.styles)) assert.ok(ids.has(key), label + ' styles key ' + key + ' should reference a layer')
  if ('selectedLayerId' in project) assert.ok(ids.has(project.selectedLayerId), label + ' selectedLayerId')
  if (project.legend) {
    for (const id of project.legend.order || []) assert.ok(ids.has(id), label + ' legend order references ' + id)
    for (const id of Object.keys(project.legend.overrides || {})) assert.ok(ids.has(id), label + ' legend override references ' + id)
    assert.equal(typeof project.legend.panelVisible, 'boolean')
    assert.ok(typeof project.legend.title === 'string' && project.legend.title.length > 0)
  }
  return project
}

test('bundled sample.geolibre is a valid project and the host default project', () => {
  const pkg = readJson('package.json')
  const sample = validateGeoLibreProject(readJson('fixtures/sample.geolibre'), 'sample.geolibre')
  assert.deepEqual(sample.layers.map((l) => l.id), ['cities'])
  const cities = sample.layers[0]
  assert.ok(cities.geojson.features.every((f) => typeof f.properties.name === 'string' && Number.isFinite(f.properties.pop)))
  assert.equal(cities.geojson.features.length, 2)
  const host = readText('index.js')
  assert.match(host, /const DEFAULT_PROJECT = fileURLToPath\(new URL\('\.\/fixtures\/sample\.geolibre', import\.meta\.url\)\)/)
  assert.ok(isPackagedBy(pkg.files, 'fixtures/sample.geolibre'))
})

test('bundled population-density.geolibre is a valid choropleth with consistent density values', () => {
  const project = validateGeoLibreProject(readJson('fixtures/population-density.geolibre'), 'population-density.geolibre')
  assert.deepEqual(project.layers.map((l) => l.id), ['regions'])
  assert.equal(project.selectedLayerId, 'regions')
  const layer = project.layers[0]
  assert.equal(layer.geojson.features.length, 6)
  for (const [i, feature] of layer.geojson.features.entries()) {
    const { population, area_km2: area, density } = feature.properties
    assert.ok(Number.isFinite(population) && population > 0, 'population ' + i)
    assert.ok(Number.isFinite(area) && area > 0, 'area_km2 ' + i)
    assert.ok(Number.isFinite(density) && density > 0, 'density ' + i)
    assert.ok(Math.abs(density - population / area) <= 0.06, 'density should equal population / area rounded to one decimal (region ' + i + ')')
    const geom = feature.geometry
    assert.equal(geom.type, 'Polygon')
    for (const ring of geom.coordinates) {
      assert.ok(ring.length >= 4, 'polygon ring needs at least four positions')
      assert.deepEqual(ring[0], ring[ring.length - 1], 'polygon ring should be closed')
    }
  }
  assert.equal(layer.style?.vectorStyleMode, 'graduated')
  assert.equal(layer.style?.vectorStyleProperty, 'density')
  assert.ok(Array.isArray(layer.style?.vectorStyleStops) && layer.style.vectorStyleStops.length >= 2)
  assert.deepEqual(project.legend.order, ['regions'])
  assert.match(project.legend.title, /density/i)
  assert.ok(project.styles.regions && typeof project.styles.regions === 'object')
})

test('bundled workbench skill has valid frontmatter and is registered by the host', () => {
  const rel = 'skills/geolibre-workbench/SKILL.md'
  assert.ok(exists(rel))
  const src = readText(rel)
  const front = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/)
  assert.ok(front, 'SKILL.md needs a YAML frontmatter block')
  const meta = parseSimpleYaml(front[1])
  assert.equal(meta.name, 'geolibre-workbench')
  assert.equal(typeof meta.description, 'string')
  assert.ok(meta.description.length > 40)
  for (const tool of ['geolibre_status', 'geolibre_query', 'geolibre_render']) assert.ok(src.includes(tool), 'skill should mention ' + tool)
  const pkg = readJson('package.json')
  assert.ok(isPackagedBy(pkg.files, rel))
  assert.ok(readText('index.js').includes("new URL('./skills/geolibre-workbench/SKILL.md', import.meta.url)"), 'host should register the bundled skill path')
})

test('host resource URLs for the default project and bundled skill resolve to packaged files', () => {
  const pkg = readJson('package.json')
  const host = readText('index.js')
  const refs = [...host.matchAll(/new URL\(\s*'\.\/([^']+)'\s*,\s*import\.meta\.url\s*\)/g)].map((m) => m[1])
  assert.ok(refs.includes('fixtures/sample.geolibre'))
  assert.ok(refs.includes('skills/geolibre-workbench/SKILL.md'))
  for (const rel of refs) {
    assert.ok(exists(rel), 'missing host resource ' + rel)
    assert.ok(isPackagedBy(pkg.files, rel), 'host resource is not published: ' + rel)
  }
})

// --- client.js loader smoke (node:vm + minimal stubs, no browser / jsdom) -----

function createClientSandbox() {
  const runtime = { headChildren: [], styleCreates: [], intervals: new Map(), clearedIntervals: [], nextIntervalId: 1 }
  const document = {
    head: { appendChild(el) { runtime.headChildren.push(el); el.parent = document.head } },
    createElement(tag) {
      const el = {
        tag, attrs: {}, textContent: '', removed: false, parent: null,
        setAttribute(name, value) { this.attrs[name] = value },
        remove() {
          this.removed = true
          const at = runtime.headChildren.indexOf(this)
          if (at >= 0) runtime.headChildren.splice(at, 1)
          this.parent = null
        },
      }
      runtime.styleCreates.push(el)
      return el
    },
  }
  function setInterval(fn, ms) { const id = runtime.nextIntervalId++; runtime.intervals.set(id, { fn, ms }); return id }
  function clearInterval(id) { runtime.clearedIntervals.push(id); runtime.intervals.delete(id) }
  const loaded = []
  const sandbox = {
    window: { __ModuleLoader__: { load(entry) { loaded.push(entry) } } },
    document, setInterval, clearInterval, console,
  }
  vm.runInNewContext(readText('client.js'), sandbox, { filename: 'client.js' })
  assert.equal(loaded.length, 1, 'client.js must call window.__ModuleLoader__.load exactly once')
  const entry = loaded[0]
  const required = []
  const plugin = entry.factory((name) => {
    required.push(name)
    if (name === 'react') return { createElement: (...args) => ({ args }) }
    throw new Error('Unexpected host module requested by client.js: ' + name)
  })
  return { entry, plugin, required, runtime }
}

function createClientContext({ withServices = true } = {}) {
  const state = {
    slotInjects: [], slotRegisters: [], tabs: [], effectLabels: [], cleanups: [], tabDisposals: 0,
    localeUnsubscribes: 0, themeUnsubscribes: 0, listeners: new Map(),
    localeSnapshot: { active: 'zh-CN' }, colorScheme: 'light',
  }
  const ctx = {
    effect(fn, label) {
      state.effectLabels.push(label)
      const cleanup = fn()
      if (typeof cleanup === 'function') state.cleanups.push(cleanup)
      return cleanup
    },
    slots: {
      inject(name, callback) {
        state.slotInjects.push({ name, callback })
        return callback() // simulate the slot becoming available immediately
      },
      register(spec, component) { state.slotRegisters.push({ spec, component }); return () => {} },
    },
    sidebarRightTabs: {
      register(spec) { state.tabs.push(spec); return () => { state.tabDisposals += 1 } },
    },
  }
  if (withServices) {
    ctx.locale = {
      getLocale: () => state.localeSnapshot,
      subscribe(fn) { state.localeListener = fn; return () => { state.localeUnsubscribes += 1 } },
    }
    ctx.theme = { getTheme: () => ({ active: { colorScheme: state.colorScheme } }) }
    ctx.on = (event, fn) => { state.listeners.set(event, fn); return () => { state.themeUnsubscribes += 1 } }
  }
  function disposeAll() { for (const cleanup of state.cleanups.splice(0)) cleanup() }
  return { ctx, state, disposeAll }
}

test('client.js registers one module loader entry whose factory returns { inject, apply }', () => {
  const pkg = readJson('package.json')
  const { entry, plugin, required } = createClientSandbox()
  assert.equal(entry.id, pkg.name)
  assert.equal(entry.id, '@dsh-gis/dsh-gis-geolibre')
  assert.equal(typeof entry.factory, 'function')
  assert.deepEqual(Object.keys(entry).sort(), ['factory', 'id'])
  assert.deepEqual(required, ['react'])
  assert.deepEqual(Object.keys(plugin).sort(), ['apply', 'inject'])
  // Arrays created inside the vm realm have a different prototype; normalize before deep comparison.
  assert.deepEqual([...plugin.inject], ['slots', 'sidebarRightTabs', 'sidebarRight', 'locale', 'theme'])
  assert.equal(typeof plugin.apply, 'function')
})

test('client apply registers the sidebar tab, composer dock and tool view slots plus tab type', () => {
  const pkg = readJson('package.json')
  const { plugin, runtime } = createClientSandbox()
  const { ctx, state, disposeAll } = createClientContext({ withServices: true })
  try {
    plugin.apply(ctx)
    assert.deepEqual(state.slotInjects.map((x) => x.name), ['sidebar.right.pane.tab', 'conversation.composer.dock', 'tool.call.toolview'])
    for (const injected of state.slotInjects) assert.equal(typeof injected.callback, 'function')
    assert.equal(state.slotRegisters.length, 3)
    const plainSpecs = state.slotRegisters.map((reg) => JSON.parse(JSON.stringify(reg.spec)))
    assert.deepEqual(plainSpecs[0], { name: 'sidebar.right.pane.tab', key: pkg.name })
    assert.deepEqual(plainSpecs[1], { name: 'conversation.composer.dock', id: 'geolibre-m0-open', order: 90 })
    assert.deepEqual(plainSpecs[2], { name: 'tool.call.toolview', key: 'geolibre_render' })
    for (const reg of state.slotRegisters) assert.equal(typeof reg.component, 'function')
    assert.equal(state.tabs.length, 1)
    const tab = state.tabs[0]
    assert.equal(tab.id, pkg.name)
    assert.equal(tab.kind, 'geolibre-workbench')
    assert.equal(tab.multiple, true)
    assert.equal(tab.keepMounted, true)
    assert.equal(tab.priority, 'extension')
    assert.equal(typeof tab.title, 'function')
    assert.equal(tab.title(), 'GeoLibre 工作台')
    assert.ok(Array.isArray(tab.guide) && tab.guide.length === 1)
    const guide = tab.guide[0]
    assert.equal(guide.id, 'open')
    assert.equal(guide.order, 32)
    assert.equal(guide.title(), 'GeoLibre 地图')
    assert.equal(typeof guide.description(), 'string')
    assert.ok(guide.description().length > 0)
    assert.deepEqual(state.effectLabels, [
      'geolibre-workbench: locale follow',
      'geolibre-workbench: theme follow',
      'geolibre-workbench: focus-visible styles',
      'geolibre-workbench: tab type',
    ])
    // Focus-visible styles are injected into document.head while the plugin is active.
    assert.equal(runtime.styleCreates.length, 1)
    assert.equal(runtime.headChildren.length, 1)
    const style = runtime.styleCreates[0]
    assert.equal(style.tag, 'style')
    assert.equal(style.attrs['data-geolibre-focus'], 'm1')
    assert.match(style.textContent, /:focus-visible/)
    // Theme polling runs on a 500 ms interval.
    assert.equal(runtime.intervals.size, 1)
    assert.equal([...runtime.intervals.values()][0].ms, 500)
    assert.equal(typeof state.localeListener, 'function')
    assert.equal(state.listeners.has('theme/change'), true)
  } finally {
    disposeAll()
  }
  // All disposers ran: style removed, interval cleared, subscriptions and tab registration released.
  assert.equal(runtime.styleCreates[0].removed, true)
  assert.deepEqual(runtime.headChildren, [])
  assert.equal(runtime.intervals.size, 0)
  assert.equal(runtime.clearedIntervals.length, 1)
  assert.equal(state.localeUnsubscribes, 1)
  assert.equal(state.themeUnsubscribes, 1)
  assert.equal(state.tabDisposals, 1)
})

test('client locale and theme subscriptions follow host snapshots safely', () => {
  const { plugin, runtime } = createClientSandbox()
  const { ctx, state, disposeAll } = createClientContext({ withServices: true })
  try {
    plugin.apply(ctx)
    state.localeSnapshot = { active: 'en-US' }
    assert.doesNotThrow(() => state.localeListener())
    state.colorScheme = 'dark'
    assert.doesNotThrow(() => state.listeners.get('theme/change')())
    const poll = [...runtime.intervals.values()][0]
    assert.equal(typeof poll.fn, 'function')
    assert.doesNotThrow(() => poll.fn())
    assert.equal(state.localeUnsubscribes, 0)
    assert.equal(state.themeUnsubscribes, 0)
  } finally {
    disposeAll()
  }
  assert.equal(runtime.intervals.size, 0)
  assert.equal(state.localeUnsubscribes, 1)
  assert.equal(state.themeUnsubscribes, 1)
})

test('client apply still registers slots and the tab type when locale/theme services are unavailable', () => {
  const { plugin, runtime } = createClientSandbox()
  const { ctx, state, disposeAll } = createClientContext({ withServices: false })
  try {
    assert.doesNotThrow(() => plugin.apply(ctx))
    assert.deepEqual(state.slotInjects.map((x) => x.name), ['sidebar.right.pane.tab', 'conversation.composer.dock', 'tool.call.toolview'])
    assert.equal(state.slotRegisters.length, 3)
    assert.equal(state.tabs.length, 1)
    assert.equal(state.tabs[0].kind, 'geolibre-workbench')
    assert.deepEqual(state.effectLabels, ['geolibre-workbench: focus-visible styles', 'geolibre-workbench: tab type'])
    assert.equal(runtime.intervals.size, 0)
  } finally {
    disposeAll()
  }
  assert.equal(runtime.styleCreates.length, 1)
  assert.equal(runtime.styleCreates[0].removed, true)
  assert.deepEqual(runtime.headChildren, [])
  assert.equal(state.tabDisposals, 1)
})

test('client.js does not reset the connected phase when a duplicate GeoLibre ready arrives', () => {
  // GeoLibre broadcasts ready at both v2 and v1. The later one can land after the
  // project load + channel handshake; an unconditional phase reset used to show
  // "GeoLibre 加载中…" forever while status/tools were actually connected.
  const client = readText('client.js')
  // A Windows checkout may use CRLF line endings (core.autocrlf=true in CI), so
  // the block terminator must accept both LF and CRLF.
  const readyBlock = client.match(/if \(msg\.type === 'ready'\) \{([\s\S]*?)return\r?\n\s*\}/)
  assert.ok(readyBlock, 'client.js should still handle the v2 ready message')
  assert.match(readyBlock[1], /if \(!started\)\s*set\(\{ phase: 'iframe-loading'/, 'the loading phase must only be set before startProject has started')
  assert.match(readyBlock[1], /startProject\(\)/)
  // `started` is still reset on loadProject failure so a later ready can retry.
  assert.match(client, /started = true[\s\S]*?catch \(err\) \{[\s\S]*?started = false/)
  assert.match(client, /case 'connected': return t2\('已连接 DSH'/)
})
test('README is Chinese by default with a mirrored English translation and valid local links', () => {
  const zh = readText('README.md')
  const en = readText('README.en.md')
  // The default entry is Simplified Chinese and links to the English version (and back).
  assert.ok(zh.startsWith('**简体中文** | [English](README.en.md)'), 'README.md should start with the language switcher, Chinese first')
  assert.ok(en.startsWith('[简体中文](README.md) | **English**'), 'README.en.md should start with the language switcher, English current')
  assert.match(zh, /[\u4e00-\u9fff]{20,}/)
  for (const text of [zh, en]) {
    // Every documented tool must be mentioned in both languages.
    for (const tool of ['geolibre_probe', 'geolibre_status', 'geolibre_view', 'geolibre_render', 'geolibre_query', 'geolibre_change', 'geolibre_project', 'geolibre_ai']) {
      assert.ok(text.includes('`' + tool + '`'), 'README should mention ' + tool)
    }
    assert.ok(text.includes('runtimeDir'))
    assert.ok(text.includes('geolibre-0001-embed-origin-dsh-desktop.patch'))
    assert.ok(text.includes('geolibre-0002-assistant-embed-bridge.patch'))
    // No broken relative links or images: the target must exist in the repository.
    const targets = [...text.matchAll(/\]\((?:<)?([^)\s>]+)(?:>)?\)/g)].map((m) => m[1])
      .filter((t) => !/^(https?:|mailto:|#)/.test(t))
    assert.ok(targets.length > 10, 'README should carry working cross-links')
    for (const target of targets) {
      const rel = target.split('#')[0]
      assert.ok(exists(rel), 'README link target is missing: ' + rel)
    }
    // Code fences must be balanced for GitHub rendering.
    assert.equal((text.match(/^```/gm) || []).length % 2, 0, 'code fences must be balanced')
  }
})

