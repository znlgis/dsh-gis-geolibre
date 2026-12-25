import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createHost, toolExec, clone, FIXTURE_SAMPLE } from './helpers/harness.mjs'
import { sha256Hex } from '../m2.js'

const exec = (sessionId = 's1', extra) => ({ agent: { id: sessionId }, ...extra })

test('workspace paths cannot escape through a symlink or junction', async (t) => {
  const host = await createHost(t)
  await host.connect({ sessionId: 's1' })
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'gwb-outside-'))
  t.after(() => fs.rmSync(outside, { recursive: true, force: true }))
  const link = path.join(host.workspace, 'linked-outside')
  try { fs.symlinkSync(outside, link, process.platform === 'win32' ? 'junction' : 'dir') } catch (err) { t.skip('symbolic links unavailable: ' + err.code); return }
  fs.writeFileSync(path.join(outside, 'secret.geolibre'), FIXTURE_SAMPLE)
  fs.writeFileSync(path.join(outside, 'payload.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [] }))
  const project = host.tools.get('geolibre_project')
  const change = host.tools.get('geolibre_change')
  const exported = await project.execute({ action: 'export', artifact: 'project', path: 'linked-outside/escape.geolibre' }, exec('s1'))
  assert.equal(exported.ok, false)
  assert.equal(exported.code, 'E_PERMISSION')
  assert.equal(fs.existsSync(path.join(outside, 'escape.geolibre')), false, 'must not write through an escaping link')
  const opened = await project.execute({ action: 'open', path: 'linked-outside/secret.geolibre' }, exec('s1'))
  assert.equal(opened.ok, false)
  assert.equal(opened.code, 'E_PERMISSION')
  const proposed = await change.execute({ action: 'propose', baseRevision: 1, ops: [{ op: 'layer.add', resourceRef: 'linked-outside/payload.geojson' }] }, exec('s1'))
  assert.equal(proposed.ok, false)
  assert.equal(proposed.code, 'E_PERMISSION')
  await project.execute({ action: 'export', artifact: 'data', path: 'inside.geojson' }, exec('s1'))
})

test('read-only policy also blocks open, reload, new and import', async (t) => {
  const host = await createHost(t, { permissions: { edit: { enabled: false } } })
  await host.connect({ sessionId: 's1' })
  fs.writeFileSync(path.join(host.workspace, 'copy.geolibre'), FIXTURE_SAMPLE)
  fs.writeFileSync(path.join(host.workspace, 'data.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [] }))
  const project = host.tools.get('geolibre_project')
  for (const args of [{ action: 'open', path: 'copy.geolibre' }, { action: 'reload' }, { action: 'new', path: 'fresh.geolibre' }, { action: 'import', path: 'data.geojson' }]) {
    const out = await project.execute(args, exec('s1'))
    assert.equal(out.ok, false, JSON.stringify(args))
    assert.equal(out.code, 'E_PERMISSION', JSON.stringify(args))
    assert.equal(out.details.missing, 'permissions.edit.enabled')
  }
  assert.equal(fs.existsSync(path.join(host.workspace, 'fresh.geolibre')), false)
})

test('render restores the previous view when readiness or export fails', async (t) => {
  const host = await createHost(t)
  const original = { center: [11, 22], zoom: 7, bearing: 0, pitch: 0 }
  const project = clone(JSON.parse(FIXTURE_SAMPLE))
  project.mapView = { ...original }
  const wb = await host.connect({ sessionId: 's1', project, handlers: { ping: () => { throw new Error('warming') } } })
  const render = host.tools.get('geolibre_render')
  const out = await render.execute({ target: 'bbox', bbox: [-10, -5, 30, 40] }, exec('s1'))
  assert.equal(out.ok, false)
  assert.equal(out.code, 'E_NOT_READY')
  const views = wb.requests.filter((r) => r.method === 'setView').map((r) => r.params)
  assert.equal(views.length, 2, 'bbox set, then previous view restored')
  assert.deepEqual(views[0], { bbox: [-10, -5, 30, 40] })
  assert.deepEqual(views[1], original)
  assert.equal(views[1].bbox, undefined, 'restoring a camera must not keep the temporary bbox')
  const invalid = await render.execute({ target: 'bbox', bbox: [-10, -5, 30, 40], width: 10 }, exec('s1'))
  assert.equal(invalid.ok, false)
  assert.equal(wb.requests.filter((r) => r.method === 'setView').length, 2, 'invalid options are rejected before moving the view')
})

test('opening a portable project with workspace placeholders uses an in-memory grant', async (t) => {
  const host = await createHost(t)
  const wb = await host.connect({ sessionId: 's1' })
  fs.mkdirSync(path.join(host.workspace, 'data'), { recursive: true })
  fs.writeFileSync(path.join(host.workspace, 'data', 'asset.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [] }))
  const portable = clone(JSON.parse(FIXTURE_SAMPLE))
  portable.resourceUrl = 'dshgl://workspace/data/asset.geojson'
  fs.writeFileSync(path.join(host.workspace, 'portable.geolibre'), JSON.stringify(portable))
  const out = await host.tools.get('geolibre_project').execute({ action: 'open', path: 'portable.geolibre' }, exec('s1'))
  assert.equal(out.ok, true, JSON.stringify(out))
  const load = wb.requests.find((r) => r.method === 'loadProject')
  assert.match(load.params.url, new RegExp('/r/[a-f0-9]+/portable[.]geolibre$'))
  assert.match(wb.project.resourceUrl, new RegExp('^http://127[.]0[.]0[.]1:[0-9]+/r/'))
  const hostSource = fs.readFileSync(new URL('../index.js', import.meta.url), 'utf8')
  assert.equal(hostSource.includes('gwb-load-'), false, 'portable projects must not be staged in a leftover temp file')
})

test('portable projects rewrite every adjacent placeholder, not just the first', async (t) => {
  const host = await createHost(t)
  const wb = await host.connect({ sessionId: 's1' })
  fs.mkdirSync(path.join(host.workspace, 'data'), { recursive: true })
  for (const name of ['a', 'b']) fs.writeFileSync(path.join(host.workspace, 'data', name + '.geojson'), JSON.stringify({ type: 'FeatureCollection', features: [] }))
  const portable = clone(JSON.parse(FIXTURE_SAMPLE))
  portable.resourceA = 'dshgl://workspace/data/a.geojson'
  portable.resourceB = 'dshgl://workspace/data/b.geojson'
  fs.writeFileSync(path.join(host.workspace, 'portable.geolibre'), JSON.stringify(portable))
  const out = await host.tools.get('geolibre_project').execute({ action: 'open', path: 'portable.geolibre' }, exec('s1'))
  assert.equal(out.ok, true, JSON.stringify(out))
  for (const key of ['resourceA', 'resourceB']) {
    assert.match(wb.project[key], new RegExp('^http://127[.]0[.]0[.]1:[0-9]+/r/'), key)
    const res = await fetch(wb.project[key])
    assert.equal(res.status, 200, key)
    assert.equal((await res.json()).type, 'FeatureCollection')
  }
})

test('memory grants are one-shot while project file grants stay reusable', async (t) => {
  const host = await createHost(t)
  const wb = await host.connect({ sessionId: 's1' })
  const cfg = await host.api('GET', '/geolibre-m0/config')
  assert.equal((await fetch(cfg.json.projectUrl)).status, 200)
  assert.equal((await fetch(cfg.json.projectUrl)).status, 200)
  const created = await host.tools.get('geolibre_change').execute({ action: 'propose', baseRevision: 1, ops: [{ op: 'layer.setVisibility', layerId: 'cities', visible: false }] }, exec('s1'))
  assert.equal(created.ok, true, JSON.stringify(created))
  const load = wb.requests.filter((r) => r.method === 'loadProject').at(-1)
  assert.match(load.params.url, new RegExp('/r/'))
  assert.equal((await fetch(load.params.url)).status, 404, 'a consumed memory grant must not be replayable')
})

test('concurrent snapshots from different tabs never lose index entries', async (t) => {
  const host = await createHost(t)
  await host.connect({ sessionId: 's-a' })
  await host.connect({ sessionId: 's-b' })
  const calls = []
  for (let i = 0; i < 6; i++) for (const sessionId of ['s-a', 's-b']) calls.push(host.api('POST', '/geolibre-m1/m2/action', { sessionId, action: 'snapshot', label: 'snap-' + i }))
  const results = await Promise.all(calls)
  assert.ok(results.every((r) => r.status === 200 && r.json.ok), results.map((r) => r.text).join(' | '))
  const listedA = await host.api('GET', '/geolibre-m1/snapshots?sessionId=s-a')
  const listedB = await host.api('GET', '/geolibre-m1/snapshots?sessionId=s-b')
  assert.equal(listedA.json.snapshots.length, 6)
  assert.equal(listedB.json.snapshots.length, 6)
  assert.equal(new Set([...listedA.json.snapshots, ...listedB.json.snapshots].map(s => s.id)).size, 12)
  assert.ok(listedA.json.snapshots.every(s => s.id && !listedB.json.snapshots.some(o => o.id === s.id)))
})

test('a damaged snapshot index is reported and backed up instead of silently emptied', async (t) => {
  const host = await createHost(t)
  await host.connect({ sessionId: 's1' })
  const dir = path.join(host.dataDir, 'snapshots', 'unbound-' + sha256Hex('session:s1').slice(0, 16))
  fs.mkdirSync(dir, { recursive: true })
  fs.writeFileSync(path.join(dir, 'index.json'), '{ this is not json')
  const res = await host.api('POST', '/geolibre-m1/m2/action', { sessionId: 's1', action: 'snapshot', label: 'cannot-index' })
  assert.equal(res.status, 500)
  assert.equal(res.json.code, 'E_INTERNAL')
  assert.match(res.json.message, /Snapshot index is damaged/)
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('index.json.corrupt-')))
  assert.equal(fs.readdirSync(dir).some((f) => f.startsWith('snap-')), false, 'must not create an orphan snapshot file')
})

test('save rechecks the disk hash after asynchronous planning and refuses to overwrite an external edit', async (t) => {
  const host = await createHost(t)
  const target = path.join(host.workspace, 'race.geolibre')
  const initial = JSON.stringify(clone(JSON.parse(FIXTURE_SAMPLE)))
  fs.writeFileSync(target, initial)
  let armed = false
  let armedCalls = 0
  const handlers = {
    getProjectState: () => {
      if (armed && ++armedCalls === 2) fs.writeFileSync(target, 'EXTERNAL-WRITER')
      return { project: clone(wb.project), seq: armedCalls + 1 }
    },
  }
  const wb = await host.connect({ sessionId: 's-save', handlers })
  const project = host.tools.get('geolibre_project')
  const opened = await project.execute({ action: 'open', path: 'race.geolibre' }, exec('s-save'))
  assert.equal(opened.ok, true, JSON.stringify(opened))
  const prepared = await host.api('POST', '/geolibre-m1/save', { sessionId: 's-save', mode: 'save', expectedDocRevision: 1, expectedSavedHash: opened.savedFileHash })
  assert.equal(prepared.status, 200, prepared.text)
  armed = true
  const approved = await host.api('POST', '/geolibre-m1/save', { sessionId: 's-save', ticketId: prepared.json.ticketId })
  assert.equal(approved.status, 409, approved.text)
  assert.equal(approved.json.code, 'E_CONFLICT')
  assert.equal(approved.json.details.reason, 'disk_changed')
  assert.equal(fs.readFileSync(target, 'utf8'), 'EXTERNAL-WRITER', 'the external edit must survive')
})

test('embedded runtime refuses symlinks that escape runtimeDir and serves normal assets', async (t) => {
  const runtimeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gwb-runtime-junction-'))
  const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'gwb-runtime-outside-'))
  t.after(() => { fs.rmSync(runtimeDir, { recursive: true, force: true }); fs.rmSync(outside, { recursive: true, force: true }) })
  fs.writeFileSync(path.join(runtimeDir, 'index.html'), '<!doctype html><title>ok</title>')
  fs.writeFileSync(path.join(outside, 'secret.txt'), 'TOP-SECRET')
  try { fs.symlinkSync(outside, path.join(runtimeDir, 'leak'), process.platform === 'win32' ? 'junction' : 'dir') } catch (err) { t.skip('symbolic links unavailable: ' + err.code); return }
  const host = await createHost(t, { runtimeDir })
  const cfg = await host.api('GET', '/geolibre-m0/config')
  assert.equal(cfg.json.runtimePresent, true)
  const root = await fetch(cfg.json.origin + '/')
  assert.equal(root.status, 200)
  assert.match(await root.text(), /<title>ok<\/title>/)
  const leaked = await fetch(cfg.json.origin + '/leak/secret.txt')
  assert.equal(leaked.status, 403)
  assert.equal((await leaked.text()).includes('TOP-SECRET'), false)
})

test('an invalid proposal preserves the active preview and opening the assistant rolls it back', async (t) => {
  const host = await createHost(t)
  const wb = await host.connect({ sessionId: 's-preview' })
  const change = host.tools.get('geolibre_change')
  const first = await change.execute({ action: 'propose', baseRevision: 1, ops: [{ op: 'layer.setVisibility', layerId: 'cities', visible: false }] }, exec('s-preview'))
  assert.equal(first.ok, true, JSON.stringify(first))
  const invalid = await change.execute({ action: 'propose', baseRevision: 1, ops: [{ op: 'layer.setColor', layerId: 'cities' }] }, exec('s-preview'))
  assert.equal(invalid.ok, false)
  let state = await host.api('GET', '/geolibre-m1/m2/state?sessionId=s-preview')
  assert.equal(state.json.activePreview.proposalId, first.proposalId)
  assert.equal(wb.project.layers[0].visible, false, 'old preview must stay live after a rejected proposal')
  const opened = await host.api('POST', '/geolibre-m1/m3/assistant-state', { sessionId: 's-preview', clientId: wb.clientId, state: { open: true, running: false, awaitingCodeApproval: false } })
  assert.equal(opened.status, 200, opened.text)
  assert.equal(opened.json.mode, 'native-assistant')
  assert.equal(opened.json.activePreview, null)
  assert.equal(wb.project.layers[0].visible, true, 'opening the native assistant restores the committed baseline')
  state = await host.api('GET', '/geolibre-m1/m2/state?sessionId=s-preview')
  assert.equal(state.json.dirty, false)
  assert.equal(state.json.docRevision, 1)
})

test('SQL LIKE is linear and NULL, HAVING, JOIN and parser depth follow the documented subset', async () => {
  const { runReadOnlySql } = await import('../sql.js')
  const table = { id: 't', rows: [{ name: 'a', score: 10 }, { name: 'b', score: null }, { name: 'c', score: 5 }] }
  const started = Date.now()
  const like = runReadOnlySql([{ id: 't', rows: [{ s: 'a'.repeat(5000) }] }], "SELECT COUNT(*) AS c FROM t WHERE s LIKE 'a%a%a%a%a%b'")
  assert.equal(like.rows[0].c, 0)
  assert.ok(Date.now() - started < 1000, 'LIKE must not backtrack exponentially')
  assert.deepEqual(runReadOnlySql([table], 'SELECT name FROM t WHERE NOT (score > 5) ORDER BY name').rows.map(r => r.name), ['c'])
  assert.equal(runReadOnlySql([table], 'SELECT name FROM t WHERE score BETWEEN 10 AND NULL').rows.length, 0)
  assert.equal(runReadOnlySql([table], 'SELECT name FROM t WHERE score NOT BETWEEN 1 AND 20').rows.length, 0)
  assert.deepEqual(runReadOnlySql([table], 'SELECT name FROM t HAVING 1 = 0').rows, [])
  assert.deepEqual(runReadOnlySql([table], 'SELECT name FROM t HAVING COUNT(*) > 99').rows, [])
  const ambiguous = 'SELECT name FROM a LEFT JOIN b ON a.id = b.id'
  assert.throws(() => runReadOnlySql([{ id: 'a', rows: [{ id: 1, name: 'left' }] }, { id: 'b', rows: [{ id: 1, name: 'right' }] }], ambiguous), (err) => err.code === 'E_VALIDATION' && /Ambiguous column name/.test(err.message))
  const qualified = runReadOnlySql([{ id: 'a', rows: [{ id: 1, name: 'left' }, { id: 2, name: 'lonely' }] }, { id: 'b', rows: [{ id: 1, name: 'right' }] }], 'SELECT a.name AS an, b.name AS bn FROM a LEFT JOIN b ON a.id = b.id ORDER BY a.id')
  assert.deepEqual(qualified.rows, [{ an: 'left', bn: 'right' }, { an: 'lonely', bn: null }])
  assert.throws(() => runReadOnlySql([table], 'SELECT ' + '('.repeat(600) + 'score' + ')'.repeat(600) + ' FROM t WHERE 1=0'), (err) => err.code === 'E_VALIDATION' && /nested too deeply/.test(err.message))
  assert.throws(() => runReadOnlySql([table], 'SELECT ' + '-'.repeat(3000) + 'score FROM t WHERE 1=0'), (err) => err.code === 'E_VALIDATION' && /nested too deeply/.test(err.message))
})

test('delegation prompt keeps mandatory rules and context packs stay bounded and redacted', async () => {
  const { buildDelegationPrompt, buildContextPack, formatContextText, diffProjects } = await import('../m3.js')
  const prompt = buildDelegationPrompt({ taskId: 't', goal: 'g'.repeat(4000), layerIds: Array.from({ length: 20 }, (_, i) => 'layer-' + 'x'.repeat(80) + i), layerSummaries: Array.from({ length: 20 }, (_, i) => ({ id: 'layer-' + i, name: 'n'.repeat(500), type: 'geojson', featureCount: 1, fields: Array.from({ length: 12 }, () => 'f'.repeat(500)) })), maxSeconds: 60, docRevision: 1, projectName: 'p'.repeat(500) })
  assert.ok(prompt.length <= 6000, 'prompt length ' + prompt.length)
  for (const rule of ['不要保存项目文件', '不要安装插件', '请等待用户在 GeoLibre 界面确认', '作为可审查、可拒绝、可撤销的提案交给用户。']) assert.ok(prompt.includes(rule), rule)
  const hugeField = 'f'.repeat(100000)
  const secret = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abcdefghijklmnopqrstuvwxyz'
  const layer = { id: 'l', name: 'L'.repeat(100000), type: 'geojson', geojson: { features: [{ properties: { [hugeField]: 'v', '密码': 'hunter2', note: 'password=hunter2 ' + secret, safe: 'line1\nline2' } }] } }
  const out = buildContextPack({ project: { layers: [layer] }, options: { attributeLimit: 3, includeScreenshot: true }, selection: { layerId: 'l', featureIds: ['z'.repeat(100000)] }, contextId: 'ctx-bounds' })
  assert.ok(out.text.length <= 14000)
  assert.ok(out.text.includes('注：以上图层名'), 'untrusted-data notice survives truncation')
  assert.ok(out.catalog.layers[0].fields.every(f => f.length <= 81))
  assert.ok(!JSON.stringify(out.pack).includes('hunter2'), 'Chinese password field and password=value must be redacted')
  assert.ok(!JSON.stringify(out.pack).includes(secret), 'JWT must be redacted')
  assert.ok(JSON.stringify(out.pack).length < 100000, 'pack stays bounded with huge names')
  assert.match(out.text, /地图截图：未附（截图不可用）/)
  const reordered = diffProjects({ layers: [{ id: 'a' }, { id: 'b' }] }, { layers: [{ id: 'b' }, { id: 'a' }] })
  assert.equal(reordered.changed, true)
  assert.ok(reordered.rows.some(r => r.op === 'delegation.layer.order'))
})

test('a draft changed while briefly observed as staged is reviewed instead of being restored away', async (t) => {
  const host = await createHost(t, { permissions: { allowNativeAiDelegation: true } })
  const wb = await host.connect({ sessionId: 's-draft' })
  const act = await host.api('POST', '/geolibre-m1/m2/action', { sessionId: 's-draft', action: 'setDelegationConsent', allowDelegation: true })
  assert.equal(act.status, 200, act.text)
  const delegated = await host.tools.get('geolibre_ai').execute({ action: 'delegate', goal: 'hide cities', baseRevision: 1 }, exec('s-draft'))
  assert.equal(delegated.ok, true, JSON.stringify(delegated))
  let res = await host.api('POST', '/geolibre-m1/m3/assistant-state', { sessionId: 's-draft', clientId: wb.clientId, state: { open: true, running: false, awaitingCodeApproval: false } })
  assert.equal(res.json.delegation.status, 'staged')
  wb.project.layers[0].visible = false // native assistant edits without Host observing running:true
  res = await host.api('POST', '/geolibre-m1/m3/assistant-state', { sessionId: 's-draft', clientId: wb.clientId, state: { open: false, running: false, awaitingCodeApproval: false } })
  let state
  for (let i = 0; i < 40; i++) {
    state = await host.api('GET', '/geolibre-m1/m2/state?sessionId=s-draft')
    if (state.json.assistant && state.json.assistant.open === false && (state.json.delegation && state.json.delegation.status === 'review' || (state.json.lastDelegation && state.json.lastDelegation.status))) break
    await new Promise(r => setTimeout(r, 100))
  }
  assert.equal(state.json.delegation && state.json.delegation.status, 'review', JSON.stringify(state.json))
  assert.ok(state.json.activePreview, 'draft must be offered for review')
  assert.equal(wb.project.layers[0].visible, false, 'draft edits are not restored before review')
})

test('Host activates with no config at all (default dataDir resolution)', async (t) => {
  const { apply } = await import('../index.js')
  const routes = new Map(), tools = new Map()
  const disposers = []
  const ctx = {
    webServer: { register(route) { routes.set(route.path, route); return () => routes.delete(route.path) } },
    tools: { register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name) } },
    attachments: { async saveImages(images) { return images } },
    agents: { get() { return undefined } },
    effect(fn) { const d = fn(); if (typeof d === 'function') disposers.push(d); return d },
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gwb-activate-'))
  const prevHome = process.env.DSH_HOME
  process.env.DSH_HOME = path.join(tmp, 'home')
  try {
    await apply(ctx, {})
    assert.equal(routes.size, 13)
    assert.equal(tools.size, 8)
    for (const name of ['geolibre_status', 'geolibre_change', 'geolibre_ai']) assert.ok(tools.has(name), name)
  } finally {
    for (const d of disposers.reverse()) { try { d() } catch { /* ignore */ } }
    if (prevHome === undefined) delete process.env.DSH_HOME; else process.env.DSH_HOME = prevHome
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})
