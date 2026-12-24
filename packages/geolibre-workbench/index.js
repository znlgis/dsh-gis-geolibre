/**
 * M0 probe Host plugin for the DSH x GeoLibre workbench.
 *
 * - Serves a pinned GeoLibre web build (and a sample .geolibre project) from a
 *   loopback HTTP server on its own origin.
 * - Registers two authenticated DSH routes: an SSE request channel for the
 *   workbench tab and an acknowledgement endpoint.
 * - Registers the geolibre_probe tool: routes a probe through the connected
 *   tab to GeoLibre's embed API, stores the returned PNG with ctx.attachments
 *   and returns layers, viewport and a durable image attachment reference.
 *
 * This is a technical spike, not production code. It only uses public DSH
 * services (webServer, tools, attachments) and Node built-ins.
 */
import http from 'node:http'
import { randomBytes, randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'


export const name = 'geolibre-workbench'
export const inject = ['webServer', 'tools', 'attachments']


const DEFAULT_PROJECT = fileURLToPath(new URL('./fixtures/sample.geolibre', import.meta.url))
const GRANT_TTL_MS = 15 * 60 * 1000
const MAX_BODY_BYTES = 64 * 1024 * 1024

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.map': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.geojson': 'application/geo+json',
  '.parquet': 'application/octet-stream',
  '.pmtiles': 'application/octet-stream',
  '.tif': 'image/tiff',
  '.tiff': 'image/tiff',
  '.webmanifest': 'application/manifest+json',
}

function sendJson(res, status, value) {
  if (res.headersSent) return
  const body = JSON.stringify(value)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  res.end(body)
}

async function readJsonBody(req, limit = MAX_BODY_BYTES) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw Object.assign(new Error('Request body too large'), { status: 413 })
    chunks.push(chunk)
  }
  if (size === 0) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function contentDispositionNamed(name) {
  const clean = String(name || 'image.png').replace(/[^\w.\-]+/g, '_')
  return clean.endsWith('.png') ? clean : clean + '.png'
}

export async function apply(ctx, config = {}) {
  const cfg = {
    runtimeDir: null,
    projectFile: DEFAULT_PROJECT,
    dshOrigin: null,
    requestTimeoutMs: 30000,
    ...config,
  }

  const port = ctx.webServer?.port
  const proto = ctx.webServer?.protocol ?? 'http:'
  const dshOrigin = String(cfg.dshOrigin || (port ? proto + '//127.0.0.1:' + port : 'http://127.0.0.1:50927')).replace(/\/+$/, '')
  const runtimeDir = cfg.runtimeDir ? path.resolve(String(cfg.runtimeDir)) : null
  const indexHtml = runtimeDir ? path.join(runtimeDir, 'index.html') : null
  const runtimeAvailable = () => (indexHtml ? stat(indexHtml).then(() => true, () => false) : Promise.resolve(false))
  const diagnostics = {
    dshOrigin,
    runtimeDir,
    projectFile: cfg.projectFile,
    startedAt: new Date().toISOString(),
  }

  // ── loopback GeoLibre origin ───────────────────────────────────────────────
  const grants = new Map()
  function mintGrant(filePath) {
    const id = randomBytes(18).toString('hex')
    grants.set(id, { path: filePath, expiresAt: Date.now() + GRANT_TTL_MS })
    return { id, url: geoOrigin + '/r/' + id }
  }

  let geoOrigin = ''

  function deploymentPolicy() {
    return {
      version: 1,
      capabilities: ['project:edit', 'data:add', 'export:data'],
      sharing: { embedOrigins: [dshOrigin, 'dsh-app://app'] },
      plugins: { sideload: false, allowed: [] },
      basemaps: { regional: false },
      ai: { enabled: false },
    }
  }

  async function serveStatic(req, res, pathname) {
    if (!runtimeDir) {
      res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('GeoLibre runtimeDir is not configured. Build GeoLibre and set runtimeDir in cordis.patch.yml.')
      return
    }
    let decoded
    try { decoded = decodeURIComponent(pathname) } catch { res.writeHead(400); res.end('bad path'); return }
    let rel = decoded === '/' ? '/index.html' : decoded
    let filePath = path.normalize(path.join(runtimeDir, rel))
    const rootWithSep = runtimeDir.endsWith(path.sep) ? runtimeDir : runtimeDir + path.sep
    if (filePath !== runtimeDir && !filePath.startsWith(rootWithSep)) {
      res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('forbidden')
      return
    }
    let info = await stat(filePath).catch(() => null)
    if (info && info.isDirectory()) {
      filePath = path.join(filePath, 'index.html')
      info = await stat(filePath).catch(() => null)
    }
    if (!info || !info.isFile()) {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('not found')
      return
    }
    const ext = path.extname(filePath).toLowerCase()
    const headers = {
      'content-type': MIME[ext] ?? 'application/octet-stream',
      'content-length': info.size,
      'cache-control': ext === '.html' ? 'no-store' : 'public, max-age=60',
    }
    if (ext === '.html') headers['content-security-policy'] = 'frame-ancestors ' + dshOrigin + ' dsh-app://app'
    res.writeHead(200, headers)
    if (req.method === 'HEAD') { res.end(); return }
    createReadStream(filePath).pipe(res)
  }

  function handleGeoRequest(req, res) {
    const u = new URL(req.url ?? '/', 'http://127.0.0.1')
    const pathname = u.pathname
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { allow: 'GET, HEAD' }); res.end(); return
    }
    if (pathname === '/deployment.json') {
      sendJson(res, 200, deploymentPolicy())
      return
    }
    if (pathname.startsWith('/r/')) {
      const grantId = pathname.slice(3)
      const grant = grants.get(grantId)
      if (!grant) { res.writeHead(404); res.end('unknown grant'); return }
      if (grant.expiresAt < Date.now()) { grants.delete(grantId); res.writeHead(410); res.end('grant expired'); return }
      readFile(grant.path).then(data => {
        res.writeHead(200, {
          'content-type': 'application/geo+json; charset=utf-8',
          'content-length': data.length,
          'cache-control': 'no-store',
        })
        res.end(req.method === 'HEAD' ? undefined : data)
      }, () => { res.writeHead(404); res.end('resource not found') })
      return
    }
    serveStatic(req, res, pathname).catch(err => {
      if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' })
      res.end('static error: ' + String(err?.message ?? err))
    })
  }

  const geoServer = http.createServer(handleGeoRequest)
  await new Promise((resolve, reject) => {
    geoServer.once('error', reject)
    geoServer.listen(0, '127.0.0.1', () => { geoServer.off('error', reject); resolve() })
  })
  const geoAddr = geoServer.address()
  geoOrigin = 'http://127.0.0.1:' + geoAddr.port
  diagnostics.geoOrigin = geoOrigin

  // ── DSH ↔ workbench tab channel (SSE down, POST ack up) ────────────────────
  /** @type {Map<string, {clientId: string, sessionId: string, res: any, pending: Map<string, any>, lastSeenAt: number}>} */
  const connections = new Map()
  const ssePing = setInterval(() => {
    for (const conn of connections.values()) {
      try { conn.res.write(': ping\n\n') } catch { /* close handler removes it */ }
    }
  }, 20000)
  if (ssePing.unref) ssePing.unref()

  function findConnection(sessionId) {
    let best = null
    for (const conn of connections.values()) {
      if (conn.sessionId !== sessionId) continue
      if (!best || conn.lastSeenAt > best.lastSeenAt) best = conn
    }
    return best
  }

  function callClient(conn, method, params, timeoutMs = cfg.requestTimeoutMs) {
    return new Promise((resolve, reject) => {
      const requestId = randomUUID()
      const timer = setTimeout(() => {
        conn.pending.delete(requestId)
        reject(Object.assign(new Error('Workbench did not answer ' + method + ' within ' + timeoutMs + ' ms'), { code: 'E_TIMEOUT' }))
      }, timeoutMs)
      conn.pending.set(requestId, { resolve, reject, timer, method })
      try {
        conn.res.write('event: request\ndata: ' + JSON.stringify({ requestId, method, params: params ?? {} }) + '\n\n')
      } catch (err) {
        clearTimeout(timer)
        conn.pending.delete(requestId)
        reject(Object.assign(new Error('Failed to write to workbench channel'), { code: 'E_NOT_CONNECTED' }))
      }
    })
  }

  function closeConnection(conn) {
    for (const p of conn.pending.values()) {
      clearTimeout(p.timer)
      p.reject(Object.assign(new Error('Workbench disconnected before answering ' + p.method), { code: 'E_NOT_CONNECTED' }))
    }
    conn.pending.clear()
    if (connections.get(conn.clientId) === conn) connections.delete(conn.clientId)
  }

  async function handleEventsRoute(req, res) {
    const u = new URL(req.url ?? '/', 'http://127.0.0.1')
    const clientId = u.searchParams.get('clientId') || randomUUID()
    const sessionId = u.searchParams.get('sessionId') || ''
    if (!sessionId) { sendJson(res, 400, { error: 'sessionId is required' }); return }
    const existing = connections.get(clientId)
    if (existing) closeConnection(existing)

    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    })
    res.write('retry: 2000\n\n')

    const conn = { clientId, sessionId, res, pending: new Map(), lastSeenAt: Date.now() }
    connections.set(clientId, conn)
    res.write('event: hello\ndata: ' + JSON.stringify({ clientId, sessionId, geoOrigin }) + '\n\n')

    req.on('close', () => { closeConnection(conn) })
    res.on('error', () => { closeConnection(conn) })
  }

  async function handleAckRoute(req, res) {
    let body
    try { body = await readJsonBody(req) } catch (err) { sendJson(res, err.status ?? 400, { error: String(err.message) }); return }
    const conn = connections.get(body?.clientId)
    if (!conn) { sendJson(res, 404, { error: 'unknown client' }); return }
    conn.lastSeenAt = Date.now()
    const pending = conn.pending.get(body.requestId)
    if (!pending) { sendJson(res, 200, { accepted: false }); return }
    conn.pending.delete(body.requestId)
    clearTimeout(pending.timer)
    if (body.ok) pending.resolve(body.result)
    else pending.reject(Object.assign(new Error(String(body.error ?? 'workbench error')), { code: 'E_WORKBENCH' }))
    sendJson(res, 200, { accepted: true })
  }

  async function handleConfigRoute(req, res) {
    const grant = mintGrant(String(cfg.projectFile))
    sendJson(res, 200, {
      origin: geoOrigin,
      dshOrigin,
      projectUrl: grant.url,
      runtimePresent: await runtimeAvailable(),
      runtimeDir,
      embedProtocol: 2,
    })
  }

  async function handleStatusRoute(req, res) {
    sendJson(res, 200, {
      diagnostics: { ...diagnostics, runtimePresent: await runtimeAvailable() },
      connections: [...connections.values()].map(c => ({ clientId: c.clientId, sessionId: c.sessionId, pending: c.pending.size, lastSeenAt: c.lastSeenAt })),
      grants: grants.size,
    })
  }

  // ── tool ──────────────────────────────────────────────────────────────────
  const probeOutputSchema = {
    type: 'object',
    additionalProperties: false,
    required: ['ok', 'connected', 'summary'],
    properties: {
      ok: { type: 'boolean' },
      connected: { type: 'boolean' },
      code: { type: 'string' },
      message: { type: 'string' },
      sessionId: { type: 'string' },
      summary: { type: 'string' },
      layers: { type: 'array', items: { type: 'object', additionalProperties: true } },
      viewport: { type: 'object', additionalProperties: true },
      renderer: { type: 'string' },
      screenshot: {
        type: 'object',
        additionalProperties: false,
        required: ['attachmentId', 'mediaType', 'bytes', 'width', 'height'],
        properties: {
          attachmentId: { type: 'string' },
          mediaType: { type: 'string' },
          bytes: { type: 'number' },
          width: { type: 'number' },
          height: { type: 'number' },
          name: { type: 'string' },
        },
      },
      diagnostics: { type: 'object', additionalProperties: true },
    },
  }

  function renderProbe(_args, value) {
    const blocks = [{ type: 'text', text: JSON.stringify(value) }]
    if (value && value.ok && value.screenshot && value.screenshot.attachmentId) {
      blocks.push({ type: 'image', attachment: value.screenshot })
    }
    return blocks
  }

  const probeTool = {
    name: 'geolibre_probe',
    host: 'independent',
    description: 'M0 probe: through the GeoLibre workbench connected to this session, read the map layers and viewport and capture a screenshot as an image attachment. Returns an explicit E_NOT_CONNECTED result when no workbench is open.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {},
    },
    output: { schema: probeOutputSchema, render: renderProbe },
    async execute(_args, exec) {
      const sessionId = exec?.agent?.id ? String(exec.agent.id) : undefined
      if (!sessionId) {
        return { ok: false, connected: false, code: 'E_NO_AGENT', summary: 'No agent/session is attached to this tool call.', message: 'exec.agent is unavailable.' }
      }
      const runtimePresent = await runtimeAvailable()
      const conn = findConnection(sessionId)
      if (!conn) {
        return {
          ok: false, connected: false, sessionId, code: 'E_NOT_CONNECTED',
          summary: 'No GeoLibre workbench is connected to this session. Open the GeoLibre workbench tab first.',
          diagnostics: { ...diagnostics, runtimePresent, connections: connections.size },
        }
      }
      try {
        const layers = await callClient(conn, 'listLayers', {})
        const viewport = await callClient(conn, 'getViewport', {})
        let renderer
        try { renderer = await callClient(conn, 'getRenderer', {}) } catch { /* optional */ }
        const dataUrl = await callClient(conn, 'exportImage', {})
        if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/png;base64,')) {
          throw Object.assign(new Error('exportImage did not return a PNG data URL'), { code: 'E_VALIDATION' })
        }
        const png = Buffer.from(dataUrl.slice('data:image/png;base64,'.length), 'base64')
        const [shot] = await ctx.attachments.saveImages([{ data: png, mediaType: 'image/png', name: contentDispositionNamed('geolibre-probe-' + sessionId.slice(0, 8) + '.png') }])
        const simplifiedLayers = Array.isArray(layers) ? layers.map(l => ({ id: l.id, name: l.name, type: l.type, visible: l.visible })) : layers
        return {
          ok: true,
          connected: true,
          sessionId,
          summary: 'GeoLibre workbench probe succeeded: ' + (Array.isArray(layers) ? layers.length : '?') + ' layer(s), screenshot ' + shot.width + 'x' + shot.height + '.',
          layers: simplifiedLayers,
          viewport,
          ...(typeof renderer === 'string' ? { renderer } : {}),
          screenshot: shot,
          diagnostics: { ...diagnostics, runtimePresent, geoOrigin },
        }
      } catch (err) {
        return {
          ok: false,
          connected: true,
          sessionId,
          code: err?.code ?? 'E_INTERNAL',
          message: String(err?.message ?? err).slice(0, 600),
          summary: 'GeoLibre workbench probe failed: ' + (err?.code ?? 'E_INTERNAL'),
          diagnostics: { ...diagnostics, runtimePresent, geoOrigin },
        }
      }
    },
  }

  ctx.effect(() => {
    const disposers = []
    disposers.push(ctx.webServer.register({ kind: 'exact', path: '/geolibre-m0/events', auth: 'required', handler: handleEventsRoute }))
    disposers.push(ctx.webServer.register({ kind: 'exact', path: '/geolibre-m0/ack', auth: 'required', handler: handleAckRoute }))
    disposers.push(ctx.webServer.register({ kind: 'exact', path: '/geolibre-m0/config', auth: 'required', handler: handleConfigRoute }))
    disposers.push(ctx.webServer.register({ kind: 'exact', path: '/geolibre-m0/status', auth: 'required', handler: handleStatusRoute }))
    disposers.push(ctx.tools.register(probeTool))
    return () => {
      clearInterval(ssePing)
      for (const conn of [...connections.values()]) {
        try { conn.res.end() } catch { /* ignore */ }
        closeConnection(conn)
      }
      for (const d of disposers.reverse()) { try { d?.() } catch { /* ignore */ } }
      try { geoServer.closeAllConnections?.() } catch { /* ignore */ }
      try { geoServer.close() } catch { /* ignore */ }
    }
  }, 'geolibre-workbench: m0 routes and tool')

  // Best-effort diagnostics; DSH logs them in the Host console.
  console.log('[geolibre-workbench] M0 ready', JSON.stringify(diagnostics))

}
