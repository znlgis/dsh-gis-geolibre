/**
 * Manual smoke test: load the BUNDLED GeoLibre runtime in a real Chromium (Edge)
 * using the same iframe URL and postMessage protocol as client.js, then verify
 * the embed bridge and the M3 native-assistant bridge end to end.
 *
 * Not part of `npm test`: it needs a browser and Playwright (not a plugin
 * dependency). Point PLAYWRIGHT_MODULE at a Playwright install, or keep a
 * GeoLibre checkout with `node_modules/playwright` at GEOLIBRE_REPO.
 *
 *   $env:PLAYWRIGHT_MODULE='D:/self/code/GeoLibre-v3.15.0/node_modules/playwright'
 *   node scripts/real-runtime-smoke.mjs [--headed] [--screenshot out.png]
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { createHost } from '../tests/helpers/harness.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const args = process.argv.slice(2)
const headed = args.includes('--headed')
const shotAt = args.indexOf('--screenshot')
const shotPath = shotAt >= 0 ? path.resolve(args[shotAt + 1]) : null

function loadPlaywright() {
  const candidates = [process.env.PLAYWRIGHT_MODULE, process.env.GEOLIBRE_REPO && path.join(process.env.GEOLIBRE_REPO, 'node_modules', 'playwright')].filter(Boolean)
  for (const candidate of candidates) {
    try { return createRequire(path.join(ROOT, 'package.json'))(candidate) } catch { /* try next */ }
  }
  throw new Error('Playwright not found. Set PLAYWRIGHT_MODULE to a playwright package directory.')
}

const t = { after() {} }
const after = []
let geoOrigin = ''
const parent = http.createServer((req, res) => {
  const html = '<!doctype html><meta charset="utf-8"><title>GWB real runtime smoke</title>' +
    '<body style="margin:0"><iframe id="geo" allow="clipboard-write; fullscreen" style="border:0;width:1440px;height:900px" src="' + geoOrigin + '/?loading=true&embed=1&locale=zh&theme=light"></iframe>' +
    '<script>window.__all=[];window.__msgs=[];window.addEventListener("message",e=>{window.__all.push({origin:e.origin,data:e.data});if(e.data&&typeof e.data==="object"&&(e.data.source==="geolibre"||String(e.data.type||"").startsWith("geolibre:"))){window.__msgs.push({origin:e.origin,data:e.data});window.__last=e.data}})</script></body>'
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end(html)
})
await new Promise((resolve) => parent.listen(0, '127.0.0.1', resolve))
after.push(() => new Promise((resolve) => parent.close(resolve)))
const parentOrigin = 'http://127.0.0.1:' + parent.address().port

const host = await createHost(t, { dshOrigin: parentOrigin })
after.push(() => host.close())
const cfg = await host.api('GET', '/geolibre-m0/config')
if (!cfg.json.runtimePresent || cfg.json.runtimeSource !== 'bundled') throw new Error('bundled runtime is not present: ' + JSON.stringify(cfg.json))
geoOrigin = cfg.json.origin

const { chromium } = loadPlaywright()
const browser = await chromium.launch({ channel: 'msedge', headless: !headed })
after.push(() => browser.close())
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const consoleErrors = []
page.on('pageerror', (err) => consoleErrors.push('pageerror: ' + err.message))
const consoleAll = []
page.on('console', (msg) => { consoleAll.push(msg.type() + ': ' + msg.text().slice(0, 300)); if (msg.type() === 'error') consoleErrors.push('console: ' + msg.text().slice(0, 400)) })
page.on('response', (res) => { if (res.status() >= 400) consoleErrors.push('http ' + res.status() + ': ' + res.url().slice(0, 200)) })
// Tile requests are routinely aborted while the map moves; record only real failures (not ERR_ABORTED), and never fail the run on an external tile/CDN outage.
const networkFailures = []
page.on('requestfailed', (req) => { const why = req.failure()?.errorText || '?'; if (!why.includes('ERR_ABORTED')) networkFailures.push(req.url().slice(0, 200) + ' (' + why + ')') })
await page.goto(parentOrigin + '/', { waitUntil: 'domcontentloaded' })

async function waitFor(predicate, timeoutMs, label) {
  const start = Date.now()
  for (;;) {
    const ok = await page.evaluate(predicate)
    if (ok) return ok
    if (Date.now() - start > timeoutMs) {
      const inner = page.frames().find((f) => f.url().startsWith(geoOrigin))
      const diag = inner ? await inner.evaluate(() => ({ readyState: document.readyState, hasCanvas: !!document.querySelector('canvas'), pending: performance.getEntriesByType('resource').filter((r) => r.responseEnd === 0).map((r) => r.name).slice(-10), bodyText: (document.body.innerText || '').slice(0, 200) })).catch((err) => ({ error: String(err) })) : { error: 'iframe not found' }
      throw new Error('Timed out waiting for ' + label + '; iframe=' + JSON.stringify(diag) + '; messages=' + JSON.stringify(await page.evaluate(() => (window.__all || []).slice(-12).map((m) => ({ origin: m.origin, type: m.data && m.data.type, source: m.data && m.data.source, payload: m.data && m.data.payload && Object.keys(m.data.payload) })))) + '; consoleErrors=' + JSON.stringify(consoleErrors.slice(-8)) + '; consoleAll=' + JSON.stringify(consoleAll.slice(-15)))
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
}

// 1. The GeoLibre iframe boots, pings geolibre:ready, and answers the project-state handshake.
await waitFor(() => (window.__msgs || []).some((m) => m.data.type === 'geolibre:ready'), 60000, 'geolibre:ready')
const ready = await page.evaluate(() => window.__msgs.find((m) => m.data.type === 'geolibre:ready').data)
if (!ready.version) throw new Error('ready message has no version')
// The v2 embed API activates once the map app API is ready; it announces itself
// with a `ready` event carrying source:'geolibre' (sent at v1 and v2).
await page.evaluate(() => { const f = document.querySelector('#geo'); f.contentWindow.postMessage({ type: 'geolibre:request-state' }, '*') })
await waitFor(() => (window.__msgs || []).some((m) => m.data.type === 'geolibre:state'), 45000, 'geolibre:state')
await waitFor(() => (window.__all || []).some((m) => m.data && m.data.source === 'geolibre' && m.data.type === 'ready' && m.data.v === 2), 150000, 'v2 embed ready')

// 2. Load the Host's sample project through the same v2 embed call client.js makes.
await page.evaluate((url) => {
  window.__ack = null
  window.addEventListener('message', (e) => { if (e.data && e.data.type === 'ack' && e.data.payload) window.__ack = e.data })
  const f = document.querySelector('#geo')
  f.contentWindow.postMessage({ v: 2, type: 'loadProject', payload: { url }, requestId: 'smoke-load' }, '*')
}, cfg.json.projectUrl)
await waitFor(() => window.__ack && window.__ack.payload.requestId === 'smoke-load', 45000, 'loadProject ack')
const loadAck = await page.evaluate(() => window.__ack.payload)
if (!loadAck.ok) throw new Error('loadProject failed: ' + JSON.stringify(loadAck))
await waitFor(() => { const s = (window.__msgs || []).filter((m) => m.data.type === 'geolibre:state').pop(); return !!(s && s.data.project && (s.data.project.layers || []).some((l) => l.id === 'cities')) }, 30000, 'sample project state')

// 3. listLayers via the v2 embed API returns the project's layers.
await page.evaluate(() => {
  const f = document.querySelector('#geo')
  f.contentWindow.postMessage({ v: 2, type: 'listLayers', payload: {}, requestId: 'smoke-list' }, '*')
})
await waitFor(() => window.__ack && window.__ack.payload.requestId === 'smoke-list', 20000, 'listLayers ack')
const layersAck = await page.evaluate(() => window.__ack.payload)
if (!layersAck.ok || !Array.isArray(layersAck.result) || !layersAck.result.some((l) => l.id === 'cities')) throw new Error('listLayers failed: ' + JSON.stringify(layersAck))

// 4. M3 native-assistant bridge: opening/closing the assistant reports open state.
const beforeAssistant = await page.evaluate(() => window.__msgs.some((m) => m.data.type === 'geolibre:assistant-state'))
await page.evaluate(() => { document.querySelector('#geo').contentWindow.postMessage({ type: 'geolibre:assistant-request', prompt: 'DSH smoke test: describe the map' }, '*') })
await waitFor(() => (window.__msgs || []).some((m) => m.data.type === 'geolibre:assistant-state' && m.data.open === true), 20000, 'assistant-state open:true')
const openState = await page.evaluate(() => window.__msgs.filter((m) => m.data.type === 'geolibre:assistant-state').pop().data)
await page.evaluate(() => { document.querySelector('#geo').contentWindow.postMessage({ type: 'geolibre:assistant-close' }, '*') })
await waitFor(() => (window.__msgs || []).some((m) => m.data.type === 'geolibre:assistant-state' && m.data.open === false && m.data.running === false), 20000, 'assistant-state open:false')

// 5. Optionally load a story-free variant of the sample project to confirm the
//    plain map view renders the layer (the bundled sample opens its story map).
if (args.includes('--plain-map')) {
  const plain = JSON.parse(fs.readFileSync(path.join(ROOT, 'fixtures', 'sample.geolibre'), 'utf8'))
  delete plain.storymap
  const projectServer = http.createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' })
    res.end(JSON.stringify(plain))
  })
  await new Promise((resolve) => projectServer.listen(0, '127.0.0.1', resolve))
  const plainUrl = 'http://127.0.0.1:' + projectServer.address().port + '/plain.geolibre'
  try {
    await page.evaluate((url) => {
      window.__ack = null
      document.querySelector('#geo').contentWindow.postMessage({ v: 2, type: 'loadProject', payload: { url }, requestId: 'smoke-plain' }, '*')
    }, plainUrl)
    await waitFor(() => window.__ack && window.__ack.payload.requestId === 'smoke-plain' && window.__ack.payload.ok, 45000, 'plain loadProject ack')
    await page.waitForTimeout(6000)
    const plainLayers = await page.evaluate(() => {
      return new Promise((resolve) => {
        window.addEventListener('message', function onMsg(e) {
          if (e.data && e.data.type === 'ack' && e.data.payload && e.data.payload.requestId === 'smoke-plain-layers') { window.removeEventListener('message', onMsg); resolve(e.data.payload) }
        })
        document.querySelector('#geo').contentWindow.postMessage({ v: 2, type: 'listLayers', payload: {}, requestId: 'smoke-plain-layers' }, '*')
      })
    })
    if (!plainLayers.ok || !plainLayers.result.some((l) => l.id === 'cities')) throw new Error('plain project listLayers failed: ' + JSON.stringify(plainLayers))
  } finally { await new Promise((resolve) => projectServer.close(resolve)) }
}

const frame = page.frames().find((f) => f.url().startsWith(geoOrigin))
const title = frame ? await frame.title() : '(frame not found)'
const summary = { readyVersion: ready.version, bundled: cfg.json.runtimeSource, assistantBridgeBeforeAnyHostMessage: beforeAssistant, assistantOpenState: openState, layerIds: layersAck.result.map((l) => l.id), iframeTitle: title, consoleErrors, networkFailures }
if (shotPath) { fs.mkdirSync(path.dirname(shotPath), { recursive: true }); await page.screenshot({ path: shotPath }); summary.screenshot = shotPath }
console.log(JSON.stringify(summary, null, 2))
if (consoleErrors.length) throw new Error('browser reported page errors: ' + consoleErrors.join(' | '))
for (const fn of after.reverse()) { try { await fn() } catch { /* best effort */ } }
