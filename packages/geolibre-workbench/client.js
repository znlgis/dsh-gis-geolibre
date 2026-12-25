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
      const [state, setState] = React.useState({ locale: LANG, scheme: THEME, phase: 'boot', detail: '', origin: '', error: '', layers: null, projectLoaded: false, projectName: '', rev: 0, handoffPhase: 'idle', handoffText: '', handoffError: '', handoffPack: null, saveState: 'idle', saveMessage: '', saveConflict: null, saveConfirm: null, auditOpen: false, auditEntries: [], auditError: '' })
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
          const legend = proj.legend && typeof proj.legend === 'object' ? proj.legend : null
          const all = Array.isArray(proj.layers) ? proj.layers : []
          const layers = all.filter(l => l && l.visible !== false).slice(0, 8)
          const rows = layers.map(l => ({ name: String(l.name || l.id || 'Layer'), style: l.style && typeof l.style === 'object' ? l.style : {} }))
          if (!rows.length) return { drawn: false, reason: 'no visible layers' }
          const title = String((legend && legend.title) || 'Legend')
          const fs1 = Math.max(11, Math.round(width * 0.014)), fs2 = fs1
          const pad = Math.round(width * 0.012), line = Math.round(fs1 * 1.65), sw = Math.round(fs1 * 1.4)
          g.font = '600 ' + fs1 + 'px "Microsoft YaHei", "Segoe UI", sans-serif'
          let maxW = g.measureText(title).width
          g.font = fs2 + 'px "Microsoft YaHei", "Segoe UI", sans-serif'
          for (const r of rows) maxW = Math.max(maxW, g.measureText(r.name).width)
          const boxW = Math.min(width - 16, Math.ceil(maxW + sw + 20 + pad * 2))
          const boxH = pad * 2 + line + rows.length * line
          const x0 = Math.max(8, width - boxW - pad), y0 = Math.max(8, height - boxH - pad)
          g.save()
          g.fillStyle = 'rgba(255,255,255,0.86)'; g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 1
          g.beginPath(); g.roundRect(x0, y0, boxW, boxH, 6); g.fill(); g.stroke()
          g.fillStyle = '#111827'; g.textBaseline = 'middle'; g.font = '600 ' + fs1 + 'px "Microsoft YaHei", "Segoe UI", sans-serif'
          g.fillText(title, x0 + pad, y0 + pad + line / 2)
          let y = y0 + pad + line
          for (const r of rows) {
            const st = r.style
            const fill = typeof st.fillColor === 'string' ? st.fillColor : (typeof st.circleColor === 'string' ? st.circleColor : '#3b82f6')
            g.fillStyle = fill; g.strokeStyle = typeof st.strokeColor === 'string' ? st.strokeColor : '#1e40af'; g.lineWidth = 1
            if (st.circleRadius !== undefined && st.circleRadius !== null) { g.beginPath(); g.arc(x0 + pad + sw / 2, y + line / 2, Math.min(sw / 2, Math.max(3, fs2 * 0.4)), 0, Math.PI * 2); g.fill(); g.stroke() }
            else { g.fillRect(x0 + pad, y + line / 2 - sw / 3, sw, sw * 0.66); g.strokeRect(x0 + pad, y + line / 2 - sw / 3, sw, sw * 0.66) }
            g.fillStyle = '#111827'; g.font = fs2 + 'px "Microsoft YaHei", "Segoe UI", sans-serif'
            g.fillText(r.name, x0 + pad + sw + 10, y + line / 2)
            y += line
          }
          g.restore()
          return { drawn: true, title, entries: rows.length, masked: all.length - layers.length }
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
          es.addEventListener('hello', () => { set({ phase: 'connected', detail: '会话 ' + String(sessionId || '?').slice(0, 8), error: '' }) })
          es.addEventListener('request', handleRequest)
          es.addEventListener('error', () => { set({ detail: 'EventSource 重连中' }) })
          es.addEventListener('open', () => set({ error: '' }))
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
        let conflictCurrent = null
        let pendingSaveExpected = null
        async function saveViaUi() {
          set({ saveState: 'checking', saveMessage: '', saveConflict: null, saveConfirm: null })
          try {
            const rv = await fetch('/geolibre-m1/revision?sessionId=' + encodeURIComponent(sessionId || ''), { credentials: 'same-origin', headers: { accept: 'application/json' } })
            const rev = await rv.json().catch(function () { return {} })
            if (!rv.ok || rev.ok === false) throw new Error(rev.message || ('HTTP ' + rv.status))
            pendingSaveExpected = rev.docRevision
            set({ saveState: 'confirm', saveConfirm: { expected: rev.docRevision }, saveMessage: '' })
          } catch (err) { set({ saveState: 'error', saveMessage: String((err && err.message) || err).slice(0, 300) }) }
        }
        async function confirmSave() {
          if (pendingSaveExpected === null) return
          const expected = pendingSaveExpected
          set({ saveState: 'saving', saveConfirm: null, saveMessage: '' })
          try {
            const res = await fetch('/geolibre-m1/save', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId, expectedDocRevision: expected }) })
            const d = await res.json().catch(function () { return {} })
            if (res.status === 409 && d.code === 'E_REVISION_CONFLICT') {
              conflictCurrent = d.docRevision
              set({ saveState: 'conflict', saveConflict: { expected, current: d.docRevision }, saveMessage: String(d.message || '项目已变化，请确认是否覆盖最新版本。') })
              return
            }
            if (!res.ok || d.ok === false) throw new Error(d.message || d.error || ('HTTP ' + res.status))
            pendingSaveExpected = null
            set({ saveState: 'saved', saveMessage: '已保存到工作区：' + String(d.path || '') + '（' + String(d.bytes || 0) + ' 字节 · docRevision ' + String(d.docRevision) + '）' })
          } catch (err) { set({ saveState: 'error', saveMessage: String((err && err.message) || err).slice(0, 300) }) }
        }
        function cancelSaveConfirm() { pendingSaveExpected = null; set({ saveState: 'idle', saveConfirm: null, saveMessage: '' }) }
        async function overwriteAfterConflict() {
          if (conflictCurrent === null) return
          set({ saveState: 'saving', saveConflict: null })
          try {
            const d = await postJson('/geolibre-m1/save', { sessionId, expectedDocRevision: conflictCurrent })
            conflictCurrent = null
            set({ saveState: 'saved', saveMessage: '已用最新版本保存：' + String(d.path || '') + '（' + String(d.bytes || 0) + ' 字节 · docRevision ' + String(d.docRevision) + '）' })
          } catch (err) { set({ saveState: 'error', saveMessage: String((err && err.message) || err).slice(0, 300) }) }
        }
        function cancelSaveConflict() { conflictCurrent = null; set({ saveState: 'idle', saveConflict: null, saveMessage: '' }) }
        actions.current = { previewHandoff, confirmHandoff, cancelHandoff, saveViaUi, confirmSave, cancelSaveConfirm, toggleAudit, loadAudit, overwriteAfterConflict, cancelSaveConflict }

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
      return h('div', { 'data-geolibre-workbench': 'm0', style: rootStyle },
        h('div', { style: barStyle },
          h('span', { 'data-geolibre-status': state.phase, 'aria-live': 'polite', style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600 } },
            h('span', { 'aria-hidden': true, style: { width: 8, height: 8, borderRadius: '50%', background: dotColor, display: 'inline-block' } }),
            statusLabel(state.phase)),
          state.detail ? h('span', { style: { opacity: 0.7, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1 1 80px' } }, state.detail) : null,
          state.layers !== null ? h('span', { style: { opacity: 0.7 } }, '图层 ' + state.layers) : null,
          state.projectName ? h('span', { style: { opacity: 0.7, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 180 } }, state.projectName) : null,
          state.rev ? h('span', { style: { opacity: 0.5 } }, 'r' + state.rev) : null,
          h('span', { style: { marginLeft: 'auto', display: 'inline-flex', gap: 6 } },
            h('button', { type: 'button', 'data-geolibre-action': 'handoff', onClick: function () { if (actions.current.previewHandoff) actions.current.previewHandoff() }, disabled: state.handoffPhase === 'loading' || state.handoffPhase === 'sending', style: actionBtn },
              state.handoffPhase === 'sent' ? t2('已交给 DSH', 'Sent to DSH') : t2('交给 DSH', 'Send to DSH')),
            h('button', { type: 'button', 'data-geolibre-action': 'save', onClick: function () { if (actions.current.saveViaUi) actions.current.saveViaUi() }, disabled: state.saveState === 'saving', style: actionBtn },
              state.saveState === 'saving' ? t2('保存中…', 'Saving…') : t2('保存', 'Save')),
            h('button', { type: 'button', 'data-geolibre-action': 'audit', 'aria-expanded': state.auditOpen ? 'true' : 'false', onClick: function () { if (actions.current.toggleAudit) actions.current.toggleAudit() }, style: actionBtn }, state.auditOpen ? t2('收起记录', 'Hide log') : t2('操作记录', 'Activity')),
          ),
          state.error ? h('span', { role: 'alert', style: { color: '#cc3a3a', flexBasis: '100%' } }, state.error) : null
        ),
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
          h('span', null, t2('将在 docRevision ', 'Will save at docRevision ') + state.saveConfirm.expected + t2(' 基础上保存。确认保存？', '. Save now?')),
          h('button', { type: 'button', 'data-geolibre-action': 'save-confirm', onClick: function () { if (actions.current.confirmSave) actions.current.confirmSave() }, style: actionBtn }, t2('确认保存', 'Confirm save')),
          h('button', { type: 'button', 'data-geolibre-action': 'save-confirm-cancel', onClick: function () { if (actions.current.cancelSaveConfirm) actions.current.cancelSaveConfirm() }, style: actionBtn }, t2('取消', 'Cancel'))) : null,
        state.saveConflict ? h('div', { role: 'alertdialog', 'aria-label': '保存冲突', 'data-geolibre-save-conflict': 'm1', style: panelStyle },
          h('strong', null, t2('保存冲突', 'Save conflict')),
          h('div', { style: { margin: '4px 0' } }, state.saveMessage),
          h('div', { style: { opacity: 0.8, marginBottom: 6 } }, t2('期望 docRevision ', 'Expected docRevision ') + state.saveConflict.expected + t2('，当前 ', ', current ') + state.saveConflict.current),
          h('div', { style: { display: 'flex', gap: 8 } },
            h('button', { type: 'button', 'data-geolibre-action': 'save-overwrite', onClick: function () { if (actions.current.overwriteAfterConflict) actions.current.overwriteAfterConflict() }, style: actionBtn }, t2('用最新版本覆盖保存', 'Overwrite with latest')),
            h('button', { type: 'button', 'data-geolibre-action': 'save-cancel', onClick: function () { if (actions.current.cancelSaveConflict) actions.current.cancelSaveConflict() }, style: actionBtn }, t2('取消', 'Cancel')))) : null,
        state.auditOpen ? h('div', { role: 'region', 'aria-label': t2('操作记录', 'Activity'), 'data-geolibre-audit': 'm1', style: panelStyle },
          h('div', { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 } },
            h('strong', null, t2('操作记录（当前会话，最近 100 条，仅内存）', 'Activity (this session, last 100, memory only)')),
            h('button', { type: 'button', onClick: function () { if (actions.current.loadAudit) actions.current.loadAudit() }, style: actionBtn }, t2('刷新', 'Refresh')),
            h('button', { type: 'button', onClick: function () { if (actions.current.toggleAudit) actions.current.toggleAudit() }, style: actionBtn }, t2('关闭', 'Close'))),
          state.auditError ? h('div', { role: 'alert', style: { color: '#cc3a3a' } }, state.auditError) : null,
          !state.auditError && state.auditEntries.length === 0 ? h('div', { style: { opacity: 0.6 } }, t2('暂无记录', 'No records')) : null,
          h('div', { style: { maxHeight: 160, overflow: 'auto', fontSize: 11, lineHeight: '16px' } },
            state.auditEntries.slice(0, 60).map(function (e, i) {
              var t = e.at ? String(e.at).slice(11, 19) : ''
              return h('div', { key: 'a' + i, style: { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, t + '  ' + String(e.action || '') + (e.ok === false ? '  ✗ ' + String(e.code || '') : '') + (e.path ? '  ' + String(e.path) : '') + (e.sql ? '  ' + String(e.sql) : ''))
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
