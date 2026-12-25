/**
 * M0 probe Client plugin.
 *
 * Registers the GeoLibre workbench as a right-sidebar tab type and its body:
 * an iframe pointed at the loopback GeoLibre origin (learned from the Host),
 * a postMessage bridge for the embed API v2, and an EventSource channel that
 * receives probe requests from the Host tool and posts their acknowledgements.
 */
window.__ModuleLoader__.load({
  id: '@dsh-gis/dsh-gis-geolibre',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const PLUGIN_ID = '@dsh-gis/dsh-gis-geolibre'
    const KIND = 'geolibre-workbench'
    const EMBED_METHODS = new Set([
      'listLayers', 'getViewport', 'getRenderer', 'exportImage', 'setView',
      'highlightFeature', 'setLayerVisibility', 'setFilter', 'addLayer', 'addData',
      'getLayerFeatures', 'getDrawnFeatures', 'loadProject', 'openTool', 'setRenderer', 'ping',
    ])

    let LANG = 'zh'
    const LANG_LISTENERS = new Set()
    let THEME = 'light'
    const THEME_LISTENERS = new Set()
    let READ_THEME_SNAPSHOT = function () { return null }
    function t2(zh, en) { return LANG === 'en' ? en : zh }

    function newId() {
      try { if (crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID() } catch (e) { /* ignore */ }
      return 'c_' + Math.random().toString(36).slice(2) + Date.now().toString(36)
    }

    async function readJson(response) {
      const text = await response.text()
      try { return JSON.parse(text) } catch (e) { return { raw: text } }
    }

    function statusLabel(phase) {
      switch (phase) {
        case 'boot': return t2('启动中…', 'Starting…')
        case 'config': return t2('读取托管配置…', 'Reading host config…')
        case 'iframe-loading': return t2('GeoLibre 加载中…', 'Loading GeoLibre…')
        case 'project-loading': return t2('项目加载中…', 'Loading project…')
        case 'channel': return t2('连接 DSH 通道…', 'Connecting DSH channel…')
        case 'connected': return t2('已连接 DSH', 'Connected to DSH')
        case 'error': return t2('出错', 'Error')
        default: return phase
      }
    }

    function GeoLibreBody(props) {
      const [, bumpLang] = React.useReducer(function (n) { return n + 1 }, 0)
      React.useEffect(function () {
        function onLang() { bumpLang(); setState(function (prev) { return prev.locale === LANG ? prev : Object.assign({}, prev, { locale: LANG }) }) }
        function onTheme() { bumpLang(); setState(function (prev) { return prev.scheme === THEME ? prev : Object.assign({}, prev, { scheme: THEME }) }) }
        LANG_LISTENERS.add(onLang)
        THEME_LISTENERS.add(onTheme)
        return function () { LANG_LISTENERS.delete(onLang); THEME_LISTENERS.delete(onTheme) }
      }, [])
      const tabInfo = typeof props.useTabInfo === 'function' ? props.useTabInfo() : null
      const sessionId = props.sessionId || (tabInfo && tabInfo.tab && (tabInfo.tab.sessionId || (tabInfo.tab.record && tabInfo.tab.record.sessionId)))
      const [state, setState] = React.useState({ locale: LANG, scheme: THEME, phase: 'boot', detail: '', origin: '', error: '', layers: null, projectLoaded: false, projectName: '', rev: 0, handoffPhase: 'idle', handoffText: '', handoffError: '', handoffPack: null, saveState: 'idle', saveMessage: '', saveConflict: null, saveConfirm: null, auditOpen: false, auditEntries: [], auditError: '', m2: null, m2Busy: '', m2Note: '', snapshotsOpen: false, snapshots: [], snapshotsError: '', restoreConfirm: null })
      const iframeRef = React.useRef(null)
      const actions = React.useRef({})
      const [frameKey, setFrameKey] = React.useState(0)

      React.useEffect(() => {
        let alive = true
        let es = null
        let clientId = newId()
        const pending = new Map()
        let seq = 0
        let origin = ''
        let config = null
        let started = false
        let lastMsg = ''
        let projectState = null
        let projectStateSeq = 0
        var stateWaiters = []
        let embedReady = false
        let seqCounter = 0
        let lastSelection = null
        let lastM2 = null
        let m2Poll = null

        function notifyState(msg) {
          projectState = msg.project
          projectStateSeq += 1
          const waiters = stateWaiters.slice(); stateWaiters = []
          for (const w of waiters) { clearTimeout(w.timer); w.resolve({ project: projectState, seq: projectStateSeq }) }
        }

        function requestProjectState(timeoutMs) {
          return new Promise((resolve, reject) => {
            const frame = iframeRef.current
            if (!frame || !frame.contentWindow) { reject(new Error('GeoLibre iframe is not ready')); return }
            const waiter = { resolve, reject }
            waiter.timer = setTimeout(() => { stateWaiters = stateWaiters.filter(w => w !== waiter); reject(new Error('GeoLibre did not send project state in time')) }, timeoutMs || 8000)
            stateWaiters.push(waiter)
            try { frame.contentWindow.postMessage({ type: 'geolibre:request-state' }, origin) } catch (e) { clearTimeout(waiter.timer); reject(e) }
          })
        }

        const set = (patch) => { if (alive) setState(prev => Object.assign({}, prev, patch)) }

        function sendEmbed(type, payload, timeoutMs) {
          return new Promise((resolve, reject) => {
            const frame = iframeRef.current
            if (!frame || !frame.contentWindow || !origin) { reject(new Error('GeoLibre iframe is not ready')); return }
            const requestId = 'c-' + (++seq)
            const timer = setTimeout(() => { pending.delete(requestId); reject(new Error('GeoLibre embed command timed out: ' + type)) }, timeoutMs || 30000)
            pending.set(requestId, { resolve, reject, timer })
            frame.contentWindow.postMessage({ v: 2, type, payload: payload || {}, requestId }, origin)
          })
        }

        async function postAck(body) {
          try {
            await fetch('/geolibre-m1/ack', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify(body),
            })
          } catch (e) { /* the channel may be reconnecting */ }
        }

        function drawLegend(canvas, g, width, height) {
          const proj = projectState
          if (!proj) return { drawn: false, reason: 'no project state' }
          const legend = proj.legend && typeof proj.legend === 'object' ? proj.legend : {}
          const all = Array.isArray(proj.layers) ? proj.layers : []
          const visible = all.filter(l => l && l.visible !== false).reverse().slice(0, 6)
          if (!visible.length) return { drawn: false, reason: 'no visible layers' }
          const overrides = legend.overrides && typeof legend.overrides === 'object' ? legend.overrides : {}
          const customEntries = legend.customEntries && typeof legend.customEntries === 'object' ? legend.customEntries : {}
          function fmtNum(v) {
            const n = Number(v); if (!Number.isFinite(n)) return String(v)
            if (Math.abs(n) >= 10000) return (n / 1000).toFixed(1) + 'K'
            if (Number.isInteger(n)) return n.toLocaleString()
            return n.toLocaleString(undefined, { maximumFractionDigits: 2 })
          }
          function csvColor(v, fallback) { return typeof v === 'string' && /^(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))$/.test(v.trim()) ? v : fallback }
          const rows = []
          for (const layer of visible) {
            const st = layer.style && typeof layer.style === 'object' ? layer.style : {}
            const ov = (key, fallback) => { const o = overrides[key]; return { hidden: !!(o && o.hidden), label: (o && typeof o.label === 'string' && o.label.trim()) ? o.label.trim() : fallback } }
            const headOv = ov(layer.id, String(layer.name || layer.id || 'Layer'))
            if (headOv.hidden) continue
            const custom = customEntries[layer.id]
            let items = []
            if (custom && Array.isArray(custom.items)) {
              items = custom.items.map(it => ({ label: String(it.label || ''), color: csvColor(it.color, '#94a3b8') }))
              rows.push({ kind: 'heading', label: custom.title || headOv.label, color: items[0] ? items[0].color : '#94a3b8' })
            } else if ((st.vectorStyleMode === 'graduated' || st.vectorStyleMode === 'categorized') && Array.isArray(st.vectorStyleStops) && st.vectorStyleStops.length) {
              const graduated = st.vectorStyleMode === 'graduated'
              const rawStops = graduated ? st.vectorStyleStops.slice().sort((a, b) => Number(a.value) - Number(b.value)) : st.vectorStyleStops
              const stops = rawStops.slice(0, 10)
              items = stops.map((stop, i) => {
                let label = typeof stop.label === 'string' && stop.label.trim() ? stop.label.trim() : (graduated ? (i >= stops.length - 1 ? '≥ ' + fmtNum(stop.value) : fmtNum(stop.value) + ' – ' + fmtNum(stops[i + 1].value)) : String(stop.value))
                return { label, color: csvColor(stop.color, '#94a3b8') }
              })
              rows.push({ kind: 'heading', label: headOv.label, color: items[0] ? items[0].color : '#94a3b8' })
            } else if (st.vectorStyleMode === 'rule-based' && Array.isArray(st.vectorRules) && st.vectorRules.length) {
              items = st.vectorRules.filter(r => r && r.enabled !== false).slice(0, 10).map(r => ({ label: String(r.label || r.filter || 'Rule'), color: csvColor(r.color, '#94a3b8') }))
              rows.push({ kind: 'heading', label: headOv.label, color: items[0] ? items[0].color : '#94a3b8' })
            } else {
              const fill = csvColor(st.fillColor, csvColor(st.circleColor, '#3b82f6'))
              items = [{ label: headOv.label, color: fill, single: true, shape: layer.type === 'geojson' && st.circleRadius !== undefined ? 'circle' : 'square' }]
            }
            items.forEach((it, idx) => {
              const o = ov(layer.id + '::' + idx, it.label)
              if (o.hidden) return
              rows.push({ kind: it.single ? 'single' : 'item', label: o.label, color: it.color, shape: it.shape || 'square' })
            })
          }
          const limited = rows.slice(0, 24)
          if (!limited.length) return { drawn: false, reason: 'no legend rows' }
          const title = String(legend.title || 'Legend')
          const fs1 = Math.max(11, Math.round(width * 0.014)), fs2 = Math.max(10, Math.round(fs1 * 0.92))
          const pad = Math.round(width * 0.012), line = Math.round(fs1 * 1.65), sw = Math.round(fs1 * 1.4), gap = 10
          g.font = '600 ' + fs1 + 'px "Microsoft YaHei", "Segoe UI", sans-serif'
          let maxW = g.measureText(title).width
          for (const r of limited) { g.font = (r.kind === 'heading' ? '600 ' : '') + fs2 + 'px "Microsoft YaHei", "Segoe UI", sans-serif'; maxW = Math.max(maxW, g.measureText(r.label).width + (r.kind === 'heading' ? 0 : sw + gap)) }
          const boxW = Math.min(width - 16, Math.ceil(maxW + pad * 2 + 4))
          const boxH = pad * 2 + line + limited.length * line
          const x0 = Math.max(8, width - boxW - pad), y0 = Math.max(8, height - boxH - pad)
          g.save()
          g.fillStyle = 'rgba(255,255,255,0.9)'; g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1
          g.beginPath(); g.roundRect(x0, y0, boxW, boxH, 6); g.fill(); g.stroke()
          g.fillStyle = '#111827'; g.textBaseline = 'middle'; g.font = '600 ' + fs1 + 'px "Microsoft YaHei", "Segoe UI", sans-serif'
          g.fillText(title, x0 + pad, y0 + pad + line / 2)
          let y = y0 + pad + line
          for (const r of limited) {
            const filled = r.kind !== 'heading'
            if (r.kind !== 'heading') {
              g.fillStyle = r.color; g.strokeStyle = 'rgba(0,0,0,0.28)'; g.lineWidth = 1
              if (r.shape === 'circle') { g.beginPath(); g.arc(x0 + pad + sw / 2, y + line / 2, Math.min(sw / 2, Math.max(3, fs2 * 0.4)), 0, Math.PI * 2); g.fill(); g.stroke() }
              else { g.fillRect(x0 + pad, y + line / 2 - sw / 3, sw, sw * 0.66); g.strokeRect(x0 + pad, y + line / 2 - sw / 3, sw, sw * 0.66) }
            }
            g.fillStyle = r.kind === 'heading' ? '#111827' : '#334155'
            g.font = (r.kind === 'heading' ? '600 ' : '') + fs2 + 'px "Microsoft YaHei", "Segoe UI", sans-serif'
            g.fillText(r.label, x0 + pad + (filled ? sw + gap : 0), y + line / 2)
            y += line
          }
          g.restore()
          return { drawn: true, title, entries: limited.filter(r => r.kind !== 'heading').length, rows: limited.length, layers: visible.length, masked: all.length - visible.length, source: 'LayerStyle stops/custom legend' }
        }
        async function exportImageSized(params) {
          const dataUrl = await sendEmbed('exportImage', {}, 90000)
          const wantW = typeof params.width === 'number' && Number.isFinite(params.width) ? Math.max(64, Math.min(8000, Math.round(params.width))) : null
          const wantH = typeof params.height === 'number' && Number.isFinite(params.height) ? Math.max(64, Math.min(8000, Math.round(params.height))) : null
          if (!params.includeLegend && !wantW && !wantH) return { dataUrl, width: null, height: null, native: true }
          const img = new Image()
          await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('Could not decode the exported map PNG')); img.src = dataUrl })
          const nw = img.naturalWidth || img.width, nh = img.naturalHeight || img.height
          const tw = wantW || (wantH ? Math.round(nw * (wantH / nh)) : nw)
          const th = wantH || (wantW ? Math.round(nh * (wantW / nw)) : nh)
          const canvas = document.createElement('canvas')
          canvas.width = tw; canvas.height = th
          const g = canvas.getContext('2d')
          if (!g) throw new Error('2D canvas is not available for resizing')
          g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
          g.drawImage(img, 0, 0, tw, th)
          let legend = null
          if (params.includeLegend) legend = drawLegend(canvas, g, tw, th)
          return { dataUrl: canvas.toDataURL('image/png'), width: tw, height: th, nativeWidth: nw, nativeHeight: nh, ...(params.includeLegend ? { legend } : {}) }
        }

        function handleRequest(ev) {
          let req
          try { req = JSON.parse(ev.data) } catch (e) { return }
          const requestId = req && req.requestId
          const method = req && req.method
          if (!requestId || !method) return
          if (method === 'getProjectState') {
            requestProjectState(8000).then(v => postAck({ clientId, requestId, ok: true, result: v }), err => postAck({ clientId, requestId, ok: false, error: String((err && err.message) || err) }))
            return
          }
          if (method === 'exportImageSized') {
            exportImageSized(req.params || {}).then(result => postAck({ clientId, requestId, ok: true, result }), err => postAck({ clientId, requestId, ok: false, error: String((err && err.message) || err) }))
            return
          }
          if (method === 'getSummary') {
            postAck({ clientId, requestId, ok: true, result: { projectName: projectState && projectState.name ? String(projectState.name) : null, layerCount: projectState && Array.isArray(projectState.layers) ? projectState.layers.length : null, stateSeq: projectStateSeq, embedReady, selection: lastSelection, scheme: THEME, locale: LANG, iframeSrc: iframeRef.current ? iframeRef.current.src : null, bodyDark: typeof document !== 'undefined' && document.body ? document.body.hasAttribute('data-ds-dark-theme') : null, themeSource: typeof document !== 'undefined' && document.documentElement ? document.documentElement.dataset.dsThemeSource ?? null : null, themeSnapshotScheme: READ_THEME_SNAPSHOT() } })
            return
          }
          if (!EMBED_METHODS.has(method)) {
            postAck({ clientId, requestId, ok: false, error: 'Unsupported embed method: ' + method })
            return
          }
          sendEmbed(method, req.params || {}, 30000).then(result => {
            if (method === 'listLayers' && Array.isArray(result)) set({ layers: result.length })
            postAck({ clientId, requestId, ok: true, result })
          }, err => {
            postAck({ clientId, requestId, ok: false, error: String((err && err.message) || err) })
          })
        }

        function startChannel() {
          if (es) return
          set({ phase: 'channel', detail: '正在打开事件通道' })
          es = new EventSource('/geolibre-m1/events?clientId=' + encodeURIComponent(clientId) + '&sessionId=' + encodeURIComponent(sessionId || ''))
          es.addEventListener('hello', () => { set({ phase: 'connected', detail: '会话 ' + String(sessionId || '?').slice(0, 8), error: '' }); loadM2State() })
          es.addEventListener('request', handleRequest)
          es.addEventListener('m2state', function (ev) { try { var d = JSON.parse(ev.data); if (d && d.policy) { lastM2 = d; set({ m2: d }) } } catch (e) { /* ignore */ } })
          es.addEventListener('error', () => { set({ detail: 'EventSource 重连中' }) })
          es.addEventListener('open', () => set({ error: '' }))
          if (m2Poll) clearInterval(m2Poll)
          m2Poll = setInterval(function () { if (alive) loadM2State() }, 1800)
        }

        async function startProject() {
          if (started) return
          started = true
          set({ phase: 'project-loading' })
          try {
            await sendEmbed('loadProject', { url: config.projectUrl }, 60000)
            set({ projectLoaded: true })
            // Wait for a real project snapshot from the project bridge before opening the
            // tool channel, so a freshly opened tab never answers tools with an empty project.
            await requestProjectState(8000).catch(function () { /* state may arrive late */ })
            startChannel()
          } catch (err) {
            started = false
            set({ phase: 'error', error: 'loadProject: ' + String((err && err.message) || err) })
          }
        }

        function onMessage(event) {
          if (!alive || !origin) return
          const frame = iframeRef.current
          if (!frame || event.source !== frame.contentWindow) return
          if (event.origin !== origin) return
          const msg = event.data
          if (!msg || typeof msg !== 'object') return
          const mtype = typeof msg.type === 'string' ? msg.type : ''
          if (mtype === 'geolibre:ready') { embedReady = true; try { frame.contentWindow.postMessage({ type: 'geolibre:request-state' }, origin) } catch (e) { /* ignore */ } return }
          if (mtype === 'geolibre:state') {
            if (msg.project && typeof msg.project === 'object') {
              notifyState(msg)
              const layers = Array.isArray(msg.project.layers) ? msg.project.layers.length : 0
              set({ projectName: String(msg.project.name || ''), layers, rev: projectStateSeq })
            }
            return
          }
          if (mtype === 'geolibre:error') { set({ error: 'GeoLibre: ' + String(msg.message || 'error') }); return }
          if (msg.source !== 'geolibre') return
          if (msg.type === 'selectionChanged') {
            const p = msg.payload || {}
            lastSelection = { layerId: typeof p.layerId === 'string' ? p.layerId : null, featureIds: Array.isArray(p.featureIds) ? p.featureIds.slice(0, 50) : [] }
            return
          }
          if (msg.type === 'ack' && msg.payload) {
            const p = pending.get(msg.payload.requestId)
            if (p) {
              pending.delete(msg.payload.requestId)
              clearTimeout(p.timer)
              if (msg.payload.ok) p.resolve(msg.payload.result)
              else p.reject(new Error(String(msg.payload.error || 'GeoLibre command failed')))
            }
            return
          }
          if (msg.type === 'ready') {
            lastMsg = 'ready v' + (msg.payload && msg.payload.version)
            set({ phase: 'iframe-loading', detail: 'embed ' + lastMsg })
            startProject()
            return
          }
          if (msg.type === 'projectLoaded') {
            set({ projectLoaded: true, detail: '已加载项目 ' + String((msg.payload && msg.payload.name) || '') })
            return
          }
        }

        async function boot() {
          if (!sessionId) { set({ phase: 'error', error: 'missing sessionId prop' }); return }
          window.addEventListener('message', onMessage)
          try {
            set({ phase: 'config' })
            const response = await fetch('/geolibre-m0/config', { credentials: 'same-origin', headers: { accept: 'application/json' } })
            if (!response.ok) throw new Error('config HTTP ' + response.status)
            config = await response.json()
            if (!alive) return
            origin = config.origin
            set({ origin, detail: 'host ' + origin, phase: 'iframe-loading' })
            setFrameKey(k => k + 1)
            if (!config.runtimePresent) set({ error: 'GeoLibre 构建目录为空：请先构建并配置 runtimeDir' })
          } catch (err) {
            set({ phase: 'error', error: 'config: ' + String((err && err.message) || err) })
          }
        }

        async function postJson(url, body) {
          const res = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
          let data = null
          try { data = await res.json() } catch (e) { /* ignore */ }
          if (!res.ok || (data && data.ok === false)) throw new Error((data && (data.message || data.error || data.summary)) || ('HTTP ' + res.status))
          return data || {}
        }
        async function previewHandoff() {
          handoffIsOpen = true
          set({ handoffPhase: 'loading', handoffError: '', handoffText: '' })
          try {
            const d = await postJson('/geolibre-m1/context-preview', { sessionId })
            set({ handoffPhase: 'preview', handoffText: String(d.text || ''), handoffPack: d.pack || null })
          } catch (err) { set({ handoffPhase: 'error', handoffError: String((err && err.message) || err).slice(0, 300) }) }
        }
        async function confirmHandoff() {
          set({ handoffPhase: 'sending', handoffError: '' })
          try {
            const d = await postJson('/geolibre-m1/handoff', { sessionId })
            handoffIsOpen = true
            set({ handoffPhase: 'sent', handoffError: '', handoffText: String((d && d.message) || '已交给 DSH 当前会话。') })
          } catch (err) { set({ handoffPhase: 'error', handoffError: String((err && err.message) || err).slice(0, 300) }) }
        }
        function cancelHandoff() { handoffIsOpen = false; set({ handoffPhase: 'idle', handoffError: '', handoffText: '' }) }
        let auditIsOpen = false
        let handoffIsOpen = false
        let auditReturnFocus = null
        function restoreFocus(el) { try { if (el && typeof el.focus === 'function' && document.contains(el)) el.focus() } catch (e) { /* ignore */ } }
        function onKeyDown(e) { if (e.key !== 'Escape') return; if (handoffIsOpen) { handoffIsOpen = false; set({ handoffPhase: 'idle', handoffError: '', handoffText: '' }) } else if (auditIsOpen) { auditIsOpen = false; set({ auditOpen: false, auditError: '' }); restoreFocus(auditReturnFocus); auditReturnFocus = null } }
        window.addEventListener('keydown', onKeyDown)
        async function loadAudit() {
          try {
            const res = await fetch('/geolibre-m1/audit?sessionId=' + encodeURIComponent(sessionId || ''), { credentials: 'same-origin', headers: { accept: 'application/json' } })
            const data = await res.json()
            if (!res.ok) throw new Error(data.message || ('HTTP ' + res.status))
            set({ auditEntries: Array.isArray(data.entries) ? data.entries.slice().reverse() : [], auditError: '' })
          } catch (err) { set({ auditError: String((err && err.message) || err).slice(0, 200) }) }
        }
        async function toggleAudit() {
          const opening = !auditIsOpen
          if (opening) auditReturnFocus = document.activeElement
          auditIsOpen = opening
          set({ auditOpen: auditIsOpen, auditError: '' })
          if (auditIsOpen) await loadAudit()
          else { restoreFocus(auditReturnFocus); auditReturnFocus = null }
        }
        function applyM2Data(d) { if (!d) return; lastM2 = d; set({ m2: d }) }
        async function loadM2State() {
          try {
            const res = await fetch('/geolibre-m1/m2/state?sessionId=' + encodeURIComponent(sessionId || ''), { credentials: 'same-origin', headers: { accept: 'application/json' } })
            if (!alive) return
            const d = await res.json().catch(function () { return {} })
            if (res.ok && d.ok) applyM2Data(d)
          } catch (e) { /* disconnected/reconnecting */ }
        }
        async function loadSnapshots() {
          try {
            const res = await fetch('/geolibre-m1/snapshots?sessionId=' + encodeURIComponent(sessionId || ''), { credentials: 'same-origin', headers: { accept: 'application/json' } })
            const d = await res.json().catch(function () { return {} })
            if (!res.ok || d.ok === false) throw new Error(d.message || ('HTTP ' + res.status))
            set({ snapshots: Array.isArray(d.snapshots) ? d.snapshots : [], snapshotsError: '' })
          } catch (err) { set({ snapshotsError: String((err && err.message) || err).slice(0, 200) }) }
        }
        let snapshotsIsOpen = false
        async function toggleSnapshots() {
          snapshotsIsOpen = !snapshotsIsOpen
          set({ snapshotsOpen: snapshotsIsOpen, snapshotsError: '', restoreConfirm: null })
          if (snapshotsIsOpen) await loadSnapshots()
        }
        let restoreTarget = null
        function requestRestore(snap) { restoreTarget = snap; set({ restoreConfirm: snap, m2Note: '' }) }
        function cancelRestore() { restoreTarget = null; set({ restoreConfirm: null }) }
        async function runM2Action(action, extra) {
          set({ m2Busy: action, m2Note: '' })
          try {
            const res = await fetch('/geolibre-m1/m2/action', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({ sessionId, action }, extra || {})) })
            const d = await res.json().catch(function () { return {} })
            if (d && d.state) applyM2Data(d.state)
            if (!res.ok || d.ok === false) {
              set({ m2Busy: '', m2Note: String(d.message || ('HTTP ' + res.status)).slice(0, 400) })
              return null
            }
            set({ m2Busy: '', m2Note: t2('操作已完成。', 'Done.') })
            return d
          } catch (err) { set({ m2Busy: '', m2Note: String((err && err.message) || err).slice(0, 400) }); return null }
        }
        function applyPreview() { const p = lastM2 && lastM2.activePreview; if (p) return runM2Action('apply', { proposalId: p.proposalId, baseRevision: p.baseRevision }); return null }
        function discardPreview() { const p = lastM2 && lastM2.activePreview; if (p) return runM2Action('discard', { proposalId: p.proposalId }); return null }
        function undoChange() { if (lastM2) return runM2Action('undo', { expectedRevision: lastM2.docRevision }); return null }
        function approveTicket(id) { return runM2Action('approve', { ticketId: id }) }
        function denyTicket(id) { return runM2Action('deny', { ticketId: id }) }
        function toggleAutoApply() { if (lastM2) return runM2Action('setAutoApply', { autoApplyUndoable: !lastM2.policy.autoApplyUndoable }); return null }
        function manualSnapshot() { return runM2Action('snapshot', { label: 'Manual snapshot' }).then(function (d) { if (d) return loadSnapshots(); return null }) }
        async function confirmRestore() {
          const snap = restoreTarget
          if (!snap || !lastM2) return
          const d = await runM2Action('restoreSnapshot', { snapshotId: snap.id, expectedDocRevision: lastM2.docRevision, confirm: true })
          if (d) { restoreTarget = null; set({ restoreConfirm: null }); await loadSnapshots() }
        }
        let conflictCurrent = null
        let pendingSaveExpected = null
        let pendingSaveTicket = null
        async function saveViaUi() {
          set({ saveState: 'checking', saveMessage: '', saveConflict: null, saveConfirm: null })
          try {
            const rv = await fetch('/geolibre-m1/revision?sessionId=' + encodeURIComponent(sessionId || ''), { credentials: 'same-origin', headers: { accept: 'application/json' } })
            const rev = await rv.json().catch(function () { return {} })
            if (!rv.ok || rev.ok === false) throw new Error(rev.message || ('HTTP ' + rv.status))
            if (rev.docRevision !== rev.savedRevision && rev.dirty) { /* confirmation is still required */ }
            const pr = await fetch('/geolibre-m1/save', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId, mode: 'save', expectedDocRevision: rev.docRevision, expectedSavedHash: rev.savedFileHash }) })
            const d = await pr.json().catch(function () { return {} })
            if (!pr.ok || d.ok === false) {
              if (d.code === 'E_CONFLICT') { conflictCurrent = d.details && d.details.reason === 'doc_revision' ? (d.currentRevision || rev.docRevision) : null; set({ saveState: 'conflict', saveConflict: { expected: rev.docRevision, current: d.currentRevision != null ? d.currentRevision : rev.docRevision, kind: (d.details && d.details.reason) || 'conflict' }, saveMessage: String(d.message || '保存冲突') }); return }
              throw new Error(d.message || d.error || ('HTTP ' + pr.status))
            }
            pendingSaveTicket = d.ticketId
            pendingSaveExpected = rev.docRevision
            if (d.state) applyM2Data(d.state)
            set({ saveState: 'confirm', saveConfirm: { expected: rev.docRevision, targetPath: d.preview && d.preview.targetPath, dirty: !!(d.preview && d.preview.dirty) }, saveMessage: '' })
          } catch (err) { set({ saveState: 'error', saveMessage: String((err && err.message) || err).slice(0, 300) }) }
        }
        async function confirmSave() {
          if (!pendingSaveTicket) return
          const ticketId = pendingSaveTicket
          const expected = pendingSaveExpected
          set({ saveState: 'saving', saveConfirm: null, saveMessage: '' })
          try {
            const res = await fetch('/geolibre-m1/save', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId, ticketId }) })
            const d = await res.json().catch(function () { return {} })
            if (d && d.state) applyM2Data(d.state)
            if (res.status === 409 && d.code === 'E_CONFLICT') {
              pendingSaveTicket = null
              const reason = (d.details && d.details.reason) || 'conflict'
              conflictCurrent = reason === 'doc_revision' ? (d.currentRevision || expected) : null
              set({ saveState: 'conflict', saveConflict: { expected, current: d.currentRevision != null ? d.currentRevision : expected, kind: reason }, saveMessage: String(d.message || '项目已变化，请确认是否覆盖最新版本。') })
              return
            }
            if (!res.ok || d.ok === false) throw new Error(d.message || d.error || ('HTTP ' + res.status))
            pendingSaveTicket = null
            set({ saveState: 'saved', saveMessage: '已保存到工作区：' + String(d.path || '') + '（' + String(d.bytes || 0) + ' 字节 · docRevision ' + String(d.docRevision) + '）' })
          } catch (err) { set({ saveState: 'error', saveMessage: String((err && err.message) || err).slice(0, 300) }) }
        }
        function cancelSaveConfirm() { pendingSaveTicket = null; pendingSaveExpected = null; set({ saveState: 'idle', saveConfirm: null, saveMessage: '' }) }
        async function overwriteAfterConflict() {
          if (conflictCurrent === null) return
          set({ saveState: 'saving', saveConflict: null, saveMessage: '' })
          try {
            const rv = await fetch('/geolibre-m1/revision?sessionId=' + encodeURIComponent(sessionId || ''), { credentials: 'same-origin', headers: { accept: 'application/json' } })
            const rev = await rv.json().catch(function () { return {} })
            if (!rv.ok || rev.ok === false) throw new Error(rev.message || ('HTTP ' + rv.status))
            const pr = await fetch('/geolibre-m1/save', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId, mode: 'save', expectedDocRevision: rev.docRevision, expectedSavedHash: rev.savedFileHash }) })
            const pd = await pr.json().catch(function () { return {} })
            if (pd && pd.state) applyM2Data(pd.state)
            if (!pr.ok || pd.ok === false) throw new Error(pd.message || ('HTTP ' + pr.status))
            const res = await fetch('/geolibre-m1/save', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId, ticketId: pd.ticketId }) })
            const d = await res.json().catch(function () { return {} })
            if (d && d.state) applyM2Data(d.state)
            if (!res.ok || d.ok === false) throw new Error(d.message || ('HTTP ' + res.status))
            conflictCurrent = null
            set({ saveState: 'saved', saveMessage: '已用最新版本保存：' + String(d.path || '') + '（' + String(d.bytes || 0) + ' 字节 · docRevision ' + String(d.docRevision) + '）' })
          } catch (err) { set({ saveState: 'error', saveMessage: String((err && err.message) || err).slice(0, 300) }) }
        }
        function cancelSaveConflict() { conflictCurrent = null; set({ saveState: 'idle', saveConflict: null, saveMessage: '' }) }
        actions.current = { previewHandoff, confirmHandoff, cancelHandoff, saveViaUi, confirmSave, cancelSaveConfirm, toggleAudit, loadAudit, overwriteAfterConflict, cancelSaveConflict, loadM2State, loadSnapshots, toggleSnapshots, requestRestore, cancelRestore, runM2Action, applyPreview, discardPreview, undoChange, approveTicket, denyTicket, toggleAutoApply, manualSnapshot, confirmRestore }

        boot()

        return () => {
          actions.current = {}
          window.removeEventListener('keydown', onKeyDown)
          alive = false
          window.removeEventListener('message', onMessage)
          for (const p of pending.values()) { clearTimeout(p.timer); p.reject(new Error('workbench tab closed')) }
          pending.clear()
          for (const w of stateWaiters) { clearTimeout(w.timer); w.reject(new Error('workbench tab closed')) }
          stateWaiters = []
          if (m2Poll) { clearInterval(m2Poll); m2Poll = null }
          if (es) { try { es.close() } catch (e) { /* ignore */ } }
          clientId = ''
        }
      }, [sessionId, state.locale, state.scheme])

      const rootStyle = {
        display: 'flex', flexDirection: 'column', width: '100%', height: '100%', minHeight: 0,
        color: 'var(--dsw-alias-label-primary, #1f2328)',
        background: 'var(--dsw-alias-bg-base, transparent)',
        font: 'inherit',
      }
      const barStyle = {
        display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px',
        borderBottom: '1px solid var(--dsw-alias-border-primary, rgba(127,127,127,.25))',
        fontSize: 12, lineHeight: '18px', flex: '0 0 auto', flexWrap: 'wrap',
      }
      const dotColor = state.phase === 'connected' ? '#2f9e5b' : state.phase === 'error' ? '#cc3a3a' : '#c99a2e'
      const actionBtn = { padding: '2px 8px', cursor: 'pointer', border: '1px solid var(--dsw-alias-border-primary, rgba(127,127,127,.35))', borderRadius: 999, background: 'transparent', color: 'inherit', font: 'inherit', fontSize: 12, lineHeight: '18px' }
      const panelStyle = { padding: '8px 10px', borderBottom: '1px solid var(--dsw-alias-border-primary, rgba(127,127,127,.25))', fontSize: 12, background: 'var(--dsw-alias-bg-subtle, rgba(127,127,127,.06))', flex: '0 0 auto' }
      const m2 = state.m2
      const preview = m2 && m2.activePreview ? m2.activePreview : null
      const confirmations = m2 && Array.isArray(m2.pendingConfirmations) ? m2.pendingConfirmations : []
      const busy = !!state.m2Busy
      return h('div', { 'data-geolibre-workbench': 'm0', style: rootStyle },
        h('div', { style: barStyle },
          h('span', { 'data-geolibre-status': state.phase, 'aria-live': 'polite', style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 } },
            h('span', { 'aria-hidden': true, style: { width: 8, height: 8, borderRadius: '50%', background: dotColor, display: 'inline-block' } }),
            statusLabel(state.phase)),
          state.detail ? h('span', { style: { opacity: 0.7, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1 1 80px' } }, state.detail) : null,
          state.layers !== null ? h('span', { style: { opacity: 0.7 } }, '图层 ' + state.layers) : null,
          state.projectName ? h('span', { style: { opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 } }, state.projectName) : null,
          m2 ? h('span', { 'data-geolibre-revision': 'm2', style: { opacity: 0.6, whiteSpace: 'nowrap' } }, 'doc r' + m2.docRevision + ' / saved r' + m2.savedRevision + (m2.dirty ? ' • ' + t2('未保存', 'unsaved') : '')) : (state.rev ? h('span', { style: { opacity: 0.5 } }, 'r' + state.rev) : null),
          m2 && !m2.policy.editEnabled ? h('span', { 'data-geolibre-readonly': 'm2', style: { padding: '1px 7px', borderRadius: 999, border: '1px solid currentColor', opacity: 0.8 } }, t2('只读策略', 'Read-only policy')) : null,
          h('span', { style: { marginLeft: 'auto', display: 'inline-flex', gap: 6 } },
            h('button', { type: 'button', 'data-geolibre-action': 'undo', title: m2 && m2.nextUndoLabel ? t2('撤销：', 'Undo: ') + m2.nextUndoLabel : '', disabled: busy || !m2 || !m2.undoAvailable, onClick: function () { if (actions.current.undoChange) actions.current.undoChange() }, style: Object.assign({}, actionBtn, { opacity: (!m2 || !m2.undoAvailable) ? 0.45 : 1 }) }, t2('撤销', 'Undo')),
            h('button', { type: 'button', 'data-geolibre-action': 'snapshots', 'aria-expanded': state.snapshotsOpen ? 'true' : 'false', onClick: function () { if (actions.current.toggleSnapshots) actions.current.toggleSnapshots() }, style: actionBtn }, state.snapshotsOpen ? t2('收起快照', 'Hide snapshots') : t2('快照', 'Snapshots')),
            h('button', { type: 'button', 'data-geolibre-action': 'handoff', onClick: function () { if (actions.current.previewHandoff) actions.current.previewHandoff() }, disabled: state.handoffPhase === 'loading' || state.handoffPhase === 'sending', style: actionBtn },
              state.handoffPhase === 'sent' ? t2('已交给 DSH', 'Sent to DSH') : t2('交给 DSH', 'Send to DSH')),
            h('button', { type: 'button', 'data-geolibre-action': 'save', onClick: function () { if (actions.current.saveViaUi) actions.current.saveViaUi() }, disabled: state.saveState === 'saving', style: actionBtn },
              state.saveState === 'saving' ? t2('保存中…', 'Saving…') : t2('保存', 'Save')),
            h('button', { type: 'button', 'data-geolibre-action': 'audit', 'aria-expanded': state.auditOpen ? 'true' : 'false', onClick: function () { if (actions.current.toggleAudit) actions.current.toggleAudit() }, style: actionBtn }, state.auditOpen ? t2('收起记录', 'Hide log') : t2('操作记录', 'Activity')),
          ),
          state.error ? h('span', { role: 'alert', style: { color: '#cc3a3a', flexBasis: '100%' } }, state.error) : null
        ),
        m2 && m2.policy.editEnabled && m2.policy.requireConfirmation ? h('div', { style: { padding: '3px 10px', fontSize: 11, display: 'flex', alignItems: 'center', gap: 8, borderBottom: '1px solid var(--dsw-alias-border-primary, rgba(127,127,127,.18))', flex: '0 0 auto' } },
          h('span', { style: { opacity: 0.7 } }, t2('可撤销修改的确认策略：', 'Confirmation policy for reversible edits: ')),
          h('button', { type: 'button', 'data-geolibre-action': 'auto-apply', 'aria-pressed': m2.policy.autoApplyUndoable ? 'true' : 'false', disabled: busy, onClick: function () { if (actions.current.toggleAutoApply) actions.current.toggleAutoApply() }, style: Object.assign({}, actionBtn, { border: '1px solid var(--dsw-alias-border-primary, rgba(127,127,127,.35))' }) }, m2.policy.autoApplyUndoable ? t2('本会话自动应用：开', 'Session auto-apply: on') : t2('本会话自动应用：关（默认确认）', 'Session auto-apply: off (confirm by default)'))
        ) : null,
        preview ? h('div', { role: 'region', 'aria-label': t2('变更预览', 'Change preview'), 'data-geolibre-preview': 'm2', style: panelStyle },
          h('div', { style: { fontWeight: 600, marginBottom: 4 } }, t2('预览中：', 'Previewing: ') + String(preview.label || '') + ' · ' + t2('基础修订 ', 'baseRevision ') + preview.baseRevision),
          h('pre', { style: { whiteSpace: 'pre-wrap', margin: '2px 0 6px', maxHeight: 110, overflow: 'auto', font: 'inherit', opacity: 0.85 } }, (preview.diffSummary && preview.diffSummary.summary) || ''),
          h('div', { style: { display: 'flex', gap: 8 } },
            h('button', { type: 'button', 'data-geolibre-action': 'preview-apply', disabled: busy, onClick: function () { if (actions.current.applyPreview) actions.current.applyPreview() }, style: actionBtn }, t2('应用', 'Apply')),
            h('button', { type: 'button', 'data-geolibre-action': 'preview-discard', disabled: busy, onClick: function () { if (actions.current.discardPreview) actions.current.discardPreview() }, style: actionBtn }, t2('放弃', 'Discard'))
          )
        ) : null,
        confirmations.map(function (t) {
          var s = t.summary || {}
          var isSave = t.kind === 'save'; var isRestore = t.kind === 'restore'
          return h('div', { key: t.id, role: 'region', 'aria-label': String(s.title || t.kind), 'data-geolibre-confirmation': t.kind, style: panelStyle },
            h('div', { style: { fontWeight: 600, marginBottom: 2 } }, String(s.title || t.kind) + (s.label ? ': ' + String(s.label) : '')),
            s.detail ? h('div', { style: { opacity: 0.85, marginBottom: 4, whiteSpace: 'pre-wrap' } }, String(s.detail).slice(0, 600)) : null,
            h('div', { style: { display: 'flex', gap: 8, marginTop: 4 } },
              h('button', { type: 'button', 'data-geolibre-action': 'confirm-approve', disabled: busy, onClick: function () { if (actions.current.approveTicket) actions.current.approveTicket(t.id) }, style: actionBtn }, isSave ? t2('确认保存', 'Confirm save') : isRestore ? t2('确认恢复', 'Confirm restore') : t2('批准应用', 'Approve apply')),
              h('button', { type: 'button', 'data-geolibre-action': 'confirm-deny', disabled: busy, onClick: function () { if (actions.current.denyTicket) actions.current.denyTicket(t.id) }, style: actionBtn }, t2('拒绝', 'Deny'))
            )
          )
        }),
        state.m2Note ? h('div', { role: 'status', 'data-geolibre-m2-note': 'm2', style: { padding: '3px 10px', fontSize: 11, opacity: 0.85, flex: '0 0 auto' } }, state.m2Note) : null,
        state.handoffPhase !== 'idle'
          ? h('div', { role: 'region', 'aria-label': t2('交给 DSH', 'Send to DSH'), style: panelStyle },
              h('div', { style: { fontWeight: 600, marginBottom: 4 } },
                state.handoffPhase === 'loading' ? '正在准备上下文…' : state.handoffPhase === 'preview' ? t2('确认发送给 DSH 当前会话？', 'Send to the current DSH session?') : state.handoffPhase === 'sending' ? '正在发送…' : state.handoffPhase === 'sent' ? '已交给 DSH' : '发送失败'),
              state.handoffText ? h('pre', { style: { whiteSpace: 'pre-wrap', margin: '4px 0', maxHeight: 150, overflow: 'auto', font: 'inherit' } }, state.handoffText) : null,
              state.handoffError ? h('div', { role: 'alert', style: { color: '#cc3a3a' } }, state.handoffError) : null,
              state.handoffPhase === 'preview'
                ? h('div', { style: { display: 'flex', gap: 8, marginTop: 6 } },
                    h('button', { type: 'button', 'data-geolibre-action': 'handoff-confirm', onClick: function () { if (actions.current.confirmHandoff) actions.current.confirmHandoff() }, style: actionBtn }, t2('确认发送', 'Send')),
                    h('button', { type: 'button', 'data-geolibre-action': 'handoff-cancel', onClick: function () { if (actions.current.cancelHandoff) actions.current.cancelHandoff() }, style: actionBtn }, t2('取消', 'Cancel')))
                : (state.handoffPhase === 'sent' || state.handoffPhase === 'error'
                    ? h('button', { type: 'button', onClick: function () { if (actions.current.cancelHandoff) actions.current.cancelHandoff() }, style: actionBtn }, t2('关闭', 'Close'))
                    : null)
            )
          : null,
        state.saveMessage ? h('div', { role: 'status', style: { padding: '4px 10px', fontSize: 12, color: state.saveState === 'error' ? '#cc3a3a' : 'inherit' } }, state.saveMessage) : null,
        state.saveConfirm ? h('div', { role: 'region', 'aria-label': '保存确认', 'data-geolibre-save-confirm': 'm1', style: panelStyle },
          h('span', null, t2('将把当前项目保存到 ', 'Save the current project to ') + String(state.saveConfirm.targetPath || '') + t2('（docRevision ', ' (docRevision ') + state.saveConfirm.expected + t2('，保存前会创建快照）。确认保存？', '; a pre-save snapshot will be kept). Save now?')),
          h('button', { type: 'button', 'data-geolibre-action': 'save-confirm', onClick: function () { if (actions.current.confirmSave) actions.current.confirmSave() }, style: actionBtn }, t2('确认保存', 'Confirm save')),
          h('button', { type: 'button', 'data-geolibre-action': 'save-confirm-cancel', onClick: function () { if (actions.current.cancelSaveConfirm) actions.current.cancelSaveConfirm() }, style: actionBtn }, t2('取消', 'Cancel'))) : null,
        state.saveConflict ? h('div', { role: 'alertdialog', 'aria-label': '保存冲突', 'data-geolibre-save-conflict': 'm1', style: panelStyle },
          h('strong', null, t2('保存冲突', 'Save conflict')),
          h('div', { style: { margin: '4px 0' } }, state.saveMessage),
          state.saveConflict.kind === 'disk_changed' ? h('div', { style: { opacity: 0.8, marginBottom: 6 } }, t2('磁盘文件在打开/保存后被外部改动；为保护数据，不会自动覆盖。', 'The file on disk changed externally; it will not be overwritten automatically.')) : h('div', { style: { opacity: 0.8, marginBottom: 6 } }, t2('期望 docRevision ', 'Expected docRevision ') + state.saveConflict.expected + t2('，当前 ', ', current ') + state.saveConflict.current),
          h('div', { style: { display: 'flex', gap: 8 } },
            state.saveConflict.kind !== 'disk_changed' ? h('button', { type: 'button', 'data-geolibre-action': 'save-overwrite', onClick: function () { if (actions.current.overwriteAfterConflict) actions.current.overwriteAfterConflict() }, style: actionBtn }, t2('用最新版本覆盖保存', 'Overwrite with latest')) : null,
            h('button', { type: 'button', 'data-geolibre-action': 'save-cancel', onClick: function () { if (actions.current.cancelSaveConflict) actions.current.cancelSaveConflict() }, style: actionBtn }, t2('取消', 'Cancel')))) : null,
        state.snapshotsOpen ? h('div', { role: 'region', 'aria-label': t2('项目快照', 'Project snapshots'), 'data-geolibre-snapshots': 'm2', style: panelStyle },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 } },
            h('strong', null, t2('项目快照（插件数据目录，按最大保留数自动轮转）', 'Project snapshots (plugin data directory, rotated to max retention)')),
            h('button', { type: 'button', 'data-geolibre-action': 'snapshot-create', disabled: busy, onClick: function () { if (actions.current.manualSnapshot) actions.current.manualSnapshot() }, style: actionBtn }, t2('立即快照', 'Snapshot now')),
            h('button', { type: 'button', onClick: function () { if (actions.current.loadSnapshots) actions.current.loadSnapshots() }, style: actionBtn }, t2('刷新', 'Refresh')),
            h('button', { type: 'button', onClick: function () { if (actions.current.toggleSnapshots) actions.current.toggleSnapshots() }, style: actionBtn }, t2('关闭', 'Close'))),
          state.snapshotsError ? h('div', { role: 'alert', style: { color: '#cc3a3a' } }, state.snapshotsError) : null,
          !state.snapshotsError && state.snapshots.length === 0 ? h('div', { style: { opacity: 0.6 } }, t2('暂无快照', 'No snapshots')) : null,
          h('div', { style: { maxHeight: 140, overflow: 'auto', fontSize: 11, lineHeight: '17px' } },
            state.snapshots.slice(0, 40).map(function (sn) {
              return h('div', { key: sn.id, style: { display: 'flex', alignItems: 'center', gap: 6 } },
                h('span', { style: { flex: '1 1 auto', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, String(sn.id) + ' · ' + String(sn.reason || '') + ' · ' + String(sn.label || '') + ' · ' + String(sn.bytes || 0) + 'B · r' + String(sn.docRevision ?? '?')),
                h('button', { type: 'button', 'data-geolibre-action': 'snapshot-restore', onClick: function () { if (actions.current.requestRestore) actions.current.requestRestore(sn) }, style: actionBtn }, t2('恢复', 'Restore')))
            })),
          state.restoreConfirm ? h('div', { role: 'alertdialog', 'aria-label': t2('确认恢复快照', 'Confirm snapshot restore'), 'data-geolibre-restore-confirm': 'm2', style: { marginTop: 6, paddingTop: 6, borderTop: '1px solid var(--dsw-alias-border-primary, rgba(127,127,127,.25))' } },
            h('div', { style: { marginBottom: 4 } }, t2('将先保存当前状态为 pre-restore 快照，再把文档恢复为 ', 'The current state will be kept as a pre-restore snapshot, then the document will be restored to ') + String(state.restoreConfirm.id) + t2('（生成一个新修订，不直接写项目文件）。', ' (new revision; project file is not written).')),
            h('div', { style: { display: 'flex', gap: 8 } },
              h('button', { type: 'button', 'data-geolibre-action': 'restore-confirm', disabled: busy, onClick: function () { if (actions.current.confirmRestore) actions.current.confirmRestore() }, style: actionBtn }, t2('确认恢复', 'Confirm restore')),
              h('button', { type: 'button', 'data-geolibre-action': 'restore-cancel', onClick: function () { if (actions.current.cancelRestore) actions.current.cancelRestore() }, style: actionBtn }, t2('取消', 'Cancel')))) : null) : null,
        state.auditOpen ? h('div', { role: 'region', 'aria-label': t2('操作记录', 'Activity'), 'data-geolibre-audit': 'm1', style: panelStyle },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 } },
            h('strong', null, t2('操作记录（本项目，最近 200 条，持久保存）', 'Activity (this project, last 200, persistent)')),
            h('button', { type: 'button', onClick: function () { if (actions.current.loadAudit) actions.current.loadAudit() }, style: actionBtn }, t2('刷新', 'Refresh')),
            h('button', { type: 'button', onClick: function () { if (actions.current.toggleAudit) actions.current.toggleAudit() }, style: actionBtn }, t2('关闭', 'Close'))),
          state.auditError ? h('div', { role: 'alert', style: { color: '#cc3a3a' } }, state.auditError) : null,
          !state.auditError && state.auditEntries.length === 0 ? h('div', { style: { opacity: 0.6 } }, t2('暂无记录', 'No records')) : null,
          h('div', { style: { maxHeight: 190, overflow: 'auto', fontSize: 11, lineHeight: '16px' } },
            state.auditEntries.slice(0, 60).map(function (e, i) {
              var t = e.at ? String(e.at).slice(11, 19) : ''
              var revs = (e.beforeRevision != null || e.afterRevision != null) ? '  r' + String(e.beforeRevision != null ? e.beforeRevision : '?') + '→' + String(e.afterRevision != null ? e.afterRevision : '?') : ''
              var tail = e.summary ? '  ' + String(e.summary) : (e.path ? '  ' + String(e.path) : (e.sql ? '  ' + String(e.sql) : ''))
              return h('div', { key: 'a' + i, style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, t + '  ' + String(e.actor || 'system') + '  ' + String(e.action || '') + revs + (e.ok === false ? '  ✗ ' + String(e.code || '') : '') + tail)
            }))) : null,
        state.origin
          ? h('iframe', {
              key: frameKey,
              ref: iframeRef,
              title: 'GeoLibre 地图工作台',
              src: state.origin + '/?loading=true&embed=1&locale=' + encodeURIComponent(state.locale || 'zh') + '&theme=' + (state.scheme === 'dark' ? 'dark' : 'light'),
              'data-geolibre-frame': 'm0',
              style: { flex: '1 1 auto', width: '100%', minHeight: 260, border: '0', display: 'block', background: '#fff' },
              allow: 'fullscreen; geolocation',
            })
          : h('div', { style: { flex: '1 1 auto', display: 'grid', placeItems: 'center', opacity: 0.7, fontSize: 13 } }, '正在准备 GeoLibre 工作台…')
      )
    }

    function OpenButton(props) {
      const ctx = props.ctx
      return h('button', {
        type: 'button',
        title: '打开 GeoLibre 地图工作台',
        'data-geolibre-open': 'm0',
        onClick: () => { try { ctx.sidebarRight.openTab(KIND) } catch (e) { console.error('[geolibre-workbench] openTab failed', e) } },
        style: {
          display: 'inline-flex', alignItems: 'center', gap: 4, padding: '2px 8px', cursor: 'pointer',
          border: '1px solid var(--dsw-alias-border-primary, rgba(127,127,127,.35))', borderRadius: 999,
          background: 'transparent', color: 'inherit', font: 'inherit', fontSize: 12, lineHeight: '20px',
        },
      }, 'GeoLibre 地图')
    }

    function makeRenderCard(ctx) {
      function GeoLibreRenderCard(props) {
        const block = props.block || {}
        const phase = props.phase
        const [url, setUrl] = React.useState('')
        const [err, setErr] = React.useState('')
        const content = Array.isArray(block.content) ? block.content : []
        const imageBlock = content.find(b => b && b.type === 'image' && b.attachment)
        const textBlock = content.find(b => b && b.type === 'text' && typeof b.text === 'string')
        let info = null
        if (textBlock) { try { info = JSON.parse(textBlock.text) } catch (e) { info = null } }
        const attachment = imageBlock ? imageBlock.attachment : (info && info.screenshot) || null
        React.useEffect(() => {
          let alive = true
          if (!attachment || typeof props.loadImage !== 'function') return undefined
          Promise.resolve(props.loadImage(attachment)).then(u => { if (alive) setUrl(String(u || '')) }, e => { if (alive) setErr(String((e && e.message) || e)) })
          return () => { alive = false }
        }, [attachment && attachment.attachmentId, phase])
        function openWorkbench() {
          try { ctx.sidebarRight.openTab('geolibre-workbench') } catch (e) { console.error('[geolibre-workbench] openTab failed', e) }
        }
        const wrap = { border: '1px solid var(--dsw-alias-border-primary, rgba(127,127,127,.3))', borderRadius: 10, padding: 10, margin: '6px 0', maxWidth: 420, background: 'var(--dsw-alias-bg-subtle, rgba(127,127,127,.05))' }
        const btn = { padding: '4px 10px', cursor: 'pointer', border: '1px solid var(--dsw-alias-border-primary, rgba(127,127,127,.35))', borderRadius: 999, background: 'transparent', color: 'inherit', font: 'inherit', fontSize: 12 }
        const title = info && info.summary ? String(info.summary) : (phase === 'result' ? 'GeoLibre 地图截图' : 'GeoLibre 地图…')
        return h('div', { 'data-geolibre-map-card': 'm1', style: wrap },
          h('div', { style: { fontWeight: 600, fontSize: 13, marginBottom: 6 } }, title),
          url ? h('img', { src: url, alt: 'GeoLibre 地图截图', style: { display: 'block', maxWidth: '100%', height: 'auto', borderRadius: 6, border: '1px solid var(--dsw-alias-border-primary, rgba(127,127,127,.2))' } }) : null,
          err ? h('div', { role: 'alert', style: { color: '#cc3a3a', fontSize: 12 } }, '图片加载失败：' + err) : null,
          !url && !err && attachment ? h('div', { style: { fontSize: 12, opacity: 0.6 } }, '正在加载地图截图…') : null,
          info && info.viewport ? h('div', { style: { fontSize: 12, opacity: 0.7, marginTop: 6 } },
            '视口 中心 [' + (Array.isArray(info.viewport.center) ? info.viewport.center.map(n => Number(n).toFixed(2)).join(', ') : '?') + '] · 缩放 ' + Number(info.viewport.zoom).toFixed(2)) : null,
          h('div', { style: { marginTop: 8, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' } },
            h('button', { type: 'button', 'data-geolibre-open-workbench': 'm1', onClick: openWorkbench, style: btn }, '打开 GeoLibre 工作台'),
            info && info.docRevision != null ? h('span', { style: { fontSize: 12, opacity: 0.55 } }, 'state #' + info.docRevision) : null))
      }
      return GeoLibreRenderCard
    }

    function makeOpenButton(ctx) {
      return function GeoLibreOpenButton() { return OpenButton({ ctx }) }
    }

    return {
      inject: ['slots', 'sidebarRightTabs', 'sidebarRight', 'locale', 'theme'],
      apply(ctx) {
        try {
          const initial = ctx.locale.getLocale()
          LANG = String(initial && initial.active || '').toLowerCase().startsWith('en') ? 'en' : 'zh'
          ctx.effect(function () {
            // LocaleRuntime.subscribe(fn: () => void) passes NO argument: read the current snapshot.
            return ctx.locale.subscribe(function () {
              const snap = ctx.locale.getLocale()
              LANG = String(snap && snap.active || '').toLowerCase().startsWith('en') ? 'en' : 'zh'
              for (const fn of [...LANG_LISTENERS]) { try { fn() } catch (e) { /* ignore */ } }
            })
          }, 'geolibre-workbench: locale follow')
        } catch (e) { /* locale service unavailable: stay zh */ }
        try {
          function readScheme() { const t = ctx.theme.getTheme(); return t && t.active && t.active.colorScheme === 'dark' ? 'dark' : 'light' }
          READ_THEME_SNAPSHOT = function () { try { return ctx.theme.getTheme().active.colorScheme } catch (e) { return null } }
          THEME = readScheme()
          function applyTheme() {
            const next = readScheme()
            if (next === THEME) return
            THEME = next
            for (const fn of [...THEME_LISTENERS]) { try { fn() } catch (e) { /* ignore */ } }
          }
          ctx.effect(function () {
            // ctx.on('theme/change') can race the theme runtime's snapshot commit; poll as a fallback.
            const off = ctx.on('theme/change', applyTheme)
            const timer = setInterval(applyTheme, 500)
            return function () { clearInterval(timer); if (typeof off === 'function') off() }
          }, 'geolibre-workbench: theme follow')
        } catch (e) { /* theme service unavailable: stay light */ }
        ctx.effect(function () {
          const el = document.createElement('style')
          el.setAttribute('data-geolibre-focus', 'm1')
          el.textContent = '[data-geolibre-action]:focus-visible, [data-geolibre-open]:focus-visible, [data-geolibre-open-workbench]:focus-visible, [data-geolibre-save-conflict] button:focus-visible, [data-geolibre-save-confirm] button:focus-visible, [data-geolibre-audit] button:focus-visible { outline: 2px solid var(--dsw-alias-border-selected, #4c8dff); outline-offset: 2px; }'
          document.head.appendChild(el)
          return function () { el.remove() }
        }, 'geolibre-workbench: focus-visible styles')
        ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
          name: 'sidebar.right.pane.tab',
          key: PLUGIN_ID,
        }, GeoLibreBody))

        ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'geolibre-m0-open',
          order: 90,
        }, makeOpenButton(ctx)))

        ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({
          name: 'tool.call.toolview',
          key: 'geolibre_render',
        }, makeRenderCard(ctx)))

        ctx.effect(() => ctx.sidebarRightTabs.register({
          id: PLUGIN_ID,
          kind: KIND,
          multiple: true,
          keepMounted: true,
          priority: 'extension',
          title: () => 'GeoLibre 工作台',
          guide: [{
            id: 'open',
            order: 32,
            title: () => 'GeoLibre 地图',
            description: () => '打开本地 GeoLibre 地图工作台',
          }],
        }), 'geolibre-workbench: tab type')
      },
    }
  },
})
