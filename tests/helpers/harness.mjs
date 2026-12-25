/**
 * Shared, dependency-free harness for the GeoLibre workbench tests.
 *
 * createHost() loads the real Host plugin with a minimal fake DSH context and
 * exposes its registered handlers over a real loopback HTTP server. A test can
 * then connect a scripted "workbench tab" over SSE (down) + POST ack (up),
 * which is the same wire path the browser client uses.
 */
import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const FIXTURE_SAMPLE = fs.readFileSync(new URL('../../fixtures/sample.geolibre', import.meta.url), 'utf8')
export const FIXTURE_DENSITY = fs.readFileSync(new URL('../../fixtures/population-density.geolibre', import.meta.url), 'utf8')

// Smallest useful PNG-shaped payload: only the signature + IHDR dimensions are
// needed by Host code, which stores/forwards bytes and reads width/height.
export function fakePng(width = 640, height = 480) {
  const buf = Buffer.alloc(33)
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0)
  buf.writeUInt32BE(13, 8)
  buf.write('IHDR', 12, 'ascii')
  buf.writeUInt32BE(width, 16)
  buf.writeUInt32BE(height, 20)
  return buf
}

export function pngDataUrl(width = 640, height = 480) {
  return 'data:image/png;base64,' + fakePng(width, height).toString('base64')
}

export function clone(value) { return JSON.parse(JSON.stringify(value)) }

export async function createHost(t, config = {}) {
  const { apply } = await import('../../index.js')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gwb-test-'))
  const workspace = fs.mkdtempSync(path.join(tmp, 'workspace-'))
  const dataDir = path.join(tmp, 'data')
  const routes = new Map()
  const tools = new Map()
  const disposers = []
  const savedImages = []
  const agents = new Map()
  let attachmentSeq = 0
  const ctx = {
    webServer: {
      register(route) { routes.set(route.path, route); return () => routes.delete(route.path) },
    },
    tools: {
      register(tool) { tools.set(tool.name, tool); return () => tools.delete(tool.name) },
    },
    attachments: {
      async saveImages(images) {
        return images.map((img) => {
          const data = Buffer.isBuffer(img.data) ? img.data : Buffer.from(img.data)
          const rec = { attachmentId: 'att-test-' + (++attachmentSeq), mediaType: img.mediaType || 'image/png', bytes: data.length, width: 640, height: 480, name: img.name || 'image.png', data }
          savedImages.push(rec)
          return rec
        })
      },
    },
    agents: { get(id) { return agents.get(id) } },
    effect(fn) { const d = fn(); disposers.push(typeof d === 'function' ? d : () => {}); return d },
  }
  const finalConfig = { dataDir, workspaceRoots: [workspace], ...config }
  await apply(ctx, finalConfig)
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url || '/', 'http://127.0.0.1').pathname
    const route = routes.get(pathname)
    if (!route) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found'); return }
    Promise.resolve(route.handler(req, res)).catch((err) => {
      if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain' })
      res.end('handler error: ' + String(err?.message || err))
    })
  })
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
  const baseUrl = 'http://127.0.0.1:' + server.address().port
  const openWorkbenches = new Set()
  const host = {
    tmp, workspace, dataDir, baseUrl, routes, tools, savedImages, agents, savedRoutes: [...routes.keys()], savedTools: [...tools.keys()],
    async api(method, routePath, body) {
      const opts = { method, headers: {} }
      if (body !== undefined) { opts.headers['content-type'] = 'application/json'; opts.body = JSON.stringify(body) }
      const res = await fetch(baseUrl + routePath, opts)
      const text = await res.text()
      let json = null; try { json = JSON.parse(text) } catch { /* non-JSON */ }
      return { status: res.status, headers: res.headers, text, json }
    },
    async connect(options = {}) {
      const sessionId = options.sessionId || 'session-test'
      const clientId = options.clientId || ('client-' + Math.random().toString(36).slice(2, 10))
      const project = clone(options.project || JSON.parse(FIXTURE_SAMPLE))
      const handlers = options.handlers || {}
      const requests = []
      const events = []
      const ignored = new Set()
      let seq = 0
      let closed = false
      const query = new URLSearchParams({ sessionId, clientId }).toString()
      const sseReq = http.get(baseUrl + '/geolibre-m1/events?' + query, (res) => {
        res.setEncoding('utf8')
        let buffer = ''
        res.on('data', (chunk) => {
          buffer += chunk
          let idx
          while ((idx = buffer.indexOf('\n\n')) >= 0) {
            const frame = buffer.slice(0, idx); buffer = buffer.slice(idx + 2)
            let event = 'message'; const dataLines = []
            for (const line of frame.split('\n')) {
              if (line.startsWith('event:')) event = line.slice(6).trim()
              else if (line.startsWith('data:')) dataLines.push(line.slice(5).trim())
            }
            if (!dataLines.length) continue
            let data; try { data = JSON.parse(dataLines.join('\n')) } catch { data = dataLines.join('\n') }
            events.push({ event, data })
            if (event === 'request') {
              const req = data
              requests.push(req)
              if (ignored.has(req.method)) continue
              Promise.resolve().then(async () => {
                let reply
                try {
                  const custom = handlers[req.method]
                  if (custom) reply = { ok: true, result: await custom(req.params, { project, workbench, req }) }
                  else reply = { ok: true, result: await defaultReply(req.method, req.params) }
                } catch (err) { reply = { ok: false, error: String(err?.message || err) } }
                if (closed) return
                await fetch(baseUrl + '/geolibre-m1/ack', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ clientId, requestId: req.requestId, ...reply }) }).catch(() => {})
              })
            } else if (event === 'hello') {
              workbench.clientId = data.clientId
            }
          }
        })
      })
      sseReq.on('error', () => {})
      async function defaultReply(method, params) {
        switch (method) {
          case 'getProjectState': return { project: clone(project), seq: ++seq }
          case 'getSummary': return { projectName: project.name || 'Test project', layerCount: Array.isArray(project.layers) ? project.layers.length : 0, stateSeq: seq, selection: options.selection || null }
          case 'listLayers': return (project.layers || []).map((l) => ({ id: l.id, name: l.name, type: l.type || 'geojson', visible: l.visible !== false }))
          case 'getViewport': return clone(project.mapView || { center: [0, 20], zoom: 2, bearing: 0, pitch: 0 })
          case 'getRenderer': return 'maplibre'
          case 'ping': return { ready: true, version: 'test' }
          case 'exportImage': return pngDataUrl()
          case 'exportImageSized': return { dataUrl: pngDataUrl(params?.width || 640, params?.height || 480), nativeWidth: 640, nativeHeight: 480, ...(params?.includeLegend ? { legend: { drawn: true, entries: 1, rows: 1, layers: 1 } } : {}) }
          case 'loadProject': {
            const res = await fetch(params.url)
            if (!res.ok) throw new Error('loadProject grant fetch failed: HTTP ' + res.status)
            const loaded = await res.json()
            for (const k of Object.keys(project)) delete project[k]
            Object.assign(project, loaded)
            seq += 1
            return { ok: true }
          }
          case 'setView': { project.mapView = { ...(project.mapView || {}), ...params }; return { ok: true } }
          case 'highlightFeature': return { ok: true }
          case 'getLayerFeatures': { const l = (project.layers || []).find((x) => x.id === params?.layerId); return Array.isArray(l?.geojson?.features) ? clone(l.geojson.features) : null }
          case 'addData': { project.layers = project.layers || []; project.layers.push({ id: 'imported-layer', name: 'Imported', type: 'geojson', visible: true, style: {}, geojson: { type: 'FeatureCollection', features: [] } }); seq += 1; return ['imported-layer'] }
          case 'delegateToAssistant': return { ok: true }
          case 'cancelAssistant': return { ok: true }
          case 'closeAssistant': return { ok: true }
          default: throw new Error('Unexpected workbench method: ' + method)
        }
      }
      const workbench = {
        sessionId, clientId, project, events, requests, ignored,
        ignore(method) { ignored.add(method) },
        async waitFor(predicate, timeoutMs = 4000, label = 'condition') {
          const start = Date.now()
          while (!predicate()) {
            if (Date.now() - start > timeoutMs) throw new Error('Timed out waiting for ' + label + '; requests=' + JSON.stringify(requests.map((r) => r.method)) + ' events=' + JSON.stringify(events.map((e) => e.event)))
            await new Promise((resolve) => setTimeout(resolve, 10))
          }
        },
        async waitForRequest(method, count = 1) { await workbench.waitFor(() => requests.filter((r) => r.method === method).length >= count, 4000, method + ' x' + count) },
        close() { if (!closed) { closed = true; sseReq.destroy() } },
      }
      await workbench.waitFor(() => events.some((e) => e.event === 'hello'), 4000, 'hello')
      // The Host settles its initial revision right after the channel opens. A
      // state read performs the same lock-protected sync, so callers never race it.
      return workbench
    },
    async close() {
      for (const wb of openWorkbenches) wb.close()
      openWorkbenches.clear()
      for (const d of disposers.reverse()) { try { d() } catch { /* ignore */ } }
      try { server.closeAllConnections() } catch { /* ignore */ }
      await new Promise((resolve) => server.close(resolve))
      fs.rmSync(tmp, { recursive: true, force: true })
    },
  }
  const rawConnect = host.connect
  host.connect = async (options) => { const wb = await rawConnect(options); openWorkbenches.add(wb); return wb }
  if (t && typeof t.after === 'function') t.after(() => host.close())
  return host
}

export function toolExec(sessionId, extra = {}) { return { agent: { id: sessionId }, ...extra } }
