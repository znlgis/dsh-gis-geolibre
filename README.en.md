[简体中文](README.md) | **English**

# @dsh-gis/dsh-gis-geolibre

[![CI](https://github.com/znlgis/dsh-gis-geolibre/actions/workflows/ci.yml/badge.svg)](https://github.com/znlgis/dsh-gis-geolibre/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

Put the [GeoLibre](https://github.com/opengeos/GeoLibre) map workbench inside a [DeepSeek Harness](https://github.com/deepseek-ai) (DSH) right sidebar: an embedded live GIS panel, plus DSH tools that read and drive the same map.

**GeoLibre ships inside this plugin.** Installing the plugin is all you need: there is no separate GeoLibre checkout, build or `runtimeDir` to configure. The bundled GeoLibre is **v3.15.0**; when a new GeoLibre release arrives, upgrade the plugin and the runtime comes with it. Nothing at runtime depends on an external GeoLibre installation.

> Plugin version **0.0.8** · bundled GeoLibre **3.15.0** (upstream tag `v3.15.0`, commit `b8dc9cc8`) · requires DSH `^0.3.0-rc.5` · Node built-ins only for the Host, no third-party npm dependencies.

![The connected workbench using the bundled GeoLibre in DSH Desktop](docs/evidence/geolibre-3.15.0-dsh-workbench-live.webp)

*Live DSH Desktop: with no GeoLibre configuration at all, the GeoLibre workbench loads the bundled runtime, shows the `cities` layer and reports the green "已连接 DSH" status.*

## Contents

- [Highlights](#highlights)
- [Requirements](#requirements)
- [Install and enable](#install-and-enable)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Tools](#tools)
- [Example: population-density choropleth](#example-population-density-choropleth)
- [Workbench UI](#workbench-ui)
- [Security & limits](#security--limits)
- [Project layout](#project-layout)
- [Tests and CI](#tests-and-ci)
- [Updating the bundled GeoLibre](#updating-the-bundled-geolibre)
- [Troubleshooting](#troubleshooting)
- [Further reading](#further-reading)
- [License and credits](#license-and-credits)

## Highlights

- **A ready-to-run bundled runtime.** `runtime/geolibre/` is a complete, runnable GeoLibre v3.15.0 web build (upstream stable tag + two DSH compatibility patches; provenance in `runtime/build-info.json`). No external GeoLibre, no first-run application download.
- **A live right-sidebar workbench.** GeoLibre is served on the plugin's own loopback HTTP origin and handshakes with the DSH client over `postMessage`; the map, editing, SQL workspace, processing tools, exports and native assistant are all usable in the panel.
- **Read it and change it.** Eight `geolibre_*` tools cover status, camera/highlight, PNG rendering, read-only SQL, declarative map edits (preview first, then confirm), project open/save/snapshots/export, and the native-assistant delegation pilot.
- **Guarded writes.** `docRevision` plus content/hash CAS, 10-minute confirmation tickets, a read-only policy, a per-session auto-apply toggle, an undo stack, atomic saves and a persistent audit log; tools can never approve a save or restore for you.
- **Native-assistant collaboration (M3 pilot).** Opening GeoLibre's own assistant switches the writer mode and takes the writer lock: DSH document writes get `E_WRITER_LOCKED`. Bounded, editable context packs can be handed to DSH, or a prompt draft can be staged for GeoLibre's assistant (the user presses Send themselves).
- **Bilingual UI.** Follows DSH locale and light/dark theme; switching is refused while there are unsaved changes, an active preview, pending confirmations, an active delegation or a non-`dsh` writer mode, so work is never silently discarded.
- **Zero third-party dependencies.** Host, client, pure logic modules and tests use only Node built-ins and browser-native APIs; `npm test` runs as-is.

## Requirements

- **DSH Desktop 0.3.0-rc.5** or a compatible 0.3.0 release (`engines.dsh` is `^0.3.0-rc.5`).
- A Chromium-based DSH Desktop: the workbench runs in a cross-origin iframe.
- **Nothing else to install**: the plugin bundles `runtime/geolibre/` (~218 MB, 1712 files), served by the Host on a loopback origin.
- **Node.js 22+** is needed only for development/tests (built-in coverage and lcov reporter; CI uses Node 22, 24 and 26). Rebuilding the bundled GeoLibre needs Node 22 (upstream `.nvmrc` is `22`, `engines.node >=22.19`).

> CI runs the unit/integration suite on Ubuntu and Windows. The live DSH Desktop check was done on Windows: no GeoLibre config at all, `connected:true`, one `cities` layer, `assistant.supported:true`.

## Install and enable

Install the bundle from DSH's **Plugins / Plugin Manager** in any of these ways:

- **npm**: add the package name `@dsh-gis/dsh-gis-geolibre` (release cadence is tracked in the repository Releases).
- **GitHub tag tarball**: paste a tag archive URL (available once the tag is released), for example `https://github.com/znlgis/dsh-gis-geolibre/archive/refs/tags/v0.0.8.tar.gz`.
- **Local directory**: choose the repository root in **Add plugin**, or point the Plugin Manager's `install_bundle` at that directory during development.

After install, no GeoLibre configuration is needed: open the **GeoLibre 地图** tab and the workbench loads the bundled runtime. To let it open/save local files, add `workspaceRoots` when needed (Plugin Manager → **GeoLibre 地图工作台** → config, or the profile's `cordis.patch.yml`):

```yaml
- insert:
    - id: geolibre-workbench
      name: '@dsh-gis/dsh-gis-geolibre'
      config:
        requestTimeoutMs: 30000
        workspaceRoots:
          - 'C:/path/to/your/maps'
        # everything below is optional:
        dataDir: 'C:/Users/<you>/.dsh/geolibre-workbench'   # default
        history:
          maxSnapshots: 20                                    # snapshots per project
          maxUndo: 50                                         # undo depth per workbench connection
        permissions:
          read: true
          edit:
            enabled: true                                     # false = read-only document policy
            requireConfirmation: true                         # DSH apply waits for UI approval by default
          save:
            requireConfirmation: true                         # saves/restores always need explicit confirmation (not disableable)
          allowNativeAiDelegation: false                      # M3 pilot, OFF by default (also needs a per-session toggle)
```

Open the workbench from the **GeoLibre 地图** button in the composer dock or from the right-sidebar guide. Optional settings such as `permissions` belong under the entry's `config:`, not at the top level or next to `disabled`.

## Quick start

1. Install and open the **GeoLibre 地图** tab. On first load GeoLibre fetches its remote basemap (OpenFreeMap styles and tiles) and may take a while; the status bar goes from "GeoLibre 加载中…" to a green **"已连接 DSH"** when ready.
2. Just tell DSH what you want, for example:
   - "What layers and viewport does GeoLibre have, and are there unsaved changes?" → `geolibre_status`
   - "Style `cities` with a graduated population ramp, but only preview it first" → `geolibre_change action=propose`
   - "Export the current map as a 1200 px wide PNG with the legend" → `geolibre_render`
   - "Query the `cities` features with population above 20" → `geolibre_query`
3. **Preview, then confirm.** `propose` only creates a preview; when satisfied, call `apply` with the same `proposalId` and `baseRevision`. By default you click **应用 / Apply** in the workbench preview banner (a session-wide auto-apply toggle can allow reversible edits to apply without a banner).
4. **Saving needs your click.** `geolibre_project action=save` only returns `E_CONFIRMATION_REQUIRED` plus a ticket; the workbench shows **确认保存 / 拒绝**. Tools never write the file directly. Before writing, `expectedDocRevision` and `expectedSavedHash` are checked.
5. To try native-assistant delegation: set `permissions.allowNativeAiDelegation` to `true`, then switch on the per-session toggle in the workbench. `geolibre_ai delegate` only puts the prompt into GeoLibre's assistant composer — **you press Send in GeoLibre** (spending GeoLibre's own model quota), and code execution is confirmed only in GeoLibre's UI.

## Configuration

Settings live under the `geolibre-workbench` entry's `config:` (see [cordis.patch.yml](cordis.patch.yml)). The plugin exports no JSON Schema; the profile's `cordis.patch.yml` is the source of truth.

| Setting | Default | Meaning |
| --- | --- | --- |
| `runtimeDir` | unset | **Development-only override**: points at an external GeoLibre build directory (with `index.html`). Unset or empty serves the bundled `runtime/geolibre`. An external build must carry the two patches in `docs/patches/`, otherwise `assistant.supported` is `false`. |
| `workspaceRoots` | `[]` | Absolute directories the workbench may read/write (`open`, `save`, `saveAs`, `import`, `new`, `export`, `resourceRef`). Empty makes file tools return `E_PERMISSION`; symlink/junction escapes are rejected. |
| `requestTimeoutMs` | `30000` | Default workbench client-call timeout. |
| `projectFile` | bundled `fixtures/sample.geolibre` | Optional first sample project. |
| `dshOrigin` | derived | Optional DSH page origin override; normally derived from the running DSH web server. |
| `dataDir` | `$DSH_HOME/geolibre-workbench` (fallback `~/.dsh/geolibre-workbench`) | Plugin data directory for snapshots and audit JSONL. |
| `history.maxSnapshots` | `20` | Snapshot retention per project, clamped to 1–200. |
| `history.maxUndo` | `50` | Undo depth per workbench connection, clamped to 1–200. |
| `permissions.read` | `true` | `false` makes every controlled tool return `E_PERMISSION`. |
| `permissions.edit.enabled` | `true` | `false` enables the read-only policy: propose/apply/undo/import/save(As)/restore/open/reload/new return `E_PERMISSION`; the UI shows **只读策略**. |
| `permissions.edit.requireConfirmation` | `true` | `true` makes DSH `apply` wait for workbench approval (or the per-session auto-apply toggle); irreversible saves/restores are always explicitly confirmed. |
| `permissions.allowNativeAiDelegation` | `false` | M3 pilot: this flag alone is not enough — the user also switches on **原生助手委派（本会话）** in the workbench. Code-execution confirmation always stays in GeoLibre. |

The complete security rules are in [docs/protocol/geolibre-workbench-v1.md](docs/protocol/geolibre-workbench-v1.md).

## Tools

| Tool | What it does |
| --- | --- |
| `geolibre_probe` | Health probe: connected layers, viewport, renderer and a workbench screenshot. |
| `geolibre_status` | Full state: layers and style diagnostics, viewport, project/path, revision state (`docRevision`, `savedRevision`, `savedFileHash`, `viewHash`, `savedViewHash`, `dirty`), policy, active preview, undo availability, writer mode, assistant and delegation state. |
| `geolibre_view` | Camera (`center`/`zoom`/`bearing`/`pitch` or `bbox`) and feature highlight/clear. Presentation-only: updates `viewHash`/dirty, never `docRevision`, and does not invalidate a preview. |
| `geolibre_render` | PNG of the current viewport or a `bbox` (the view is restored afterwards), optional `width`/`height` resampling, `includeLegend` (draws graduated/categorised/rule classes from GeoLibre `LayerStyle` stops and custom legends), `timeoutMs` deadline. Returns a clickable map card. |
| `geolibre_query` | `summary` / `schema`, or a restricted read-only SQL subset: expressions, scalar functions, `WHERE`, `GROUP BY`, `HAVING`, `DISTINCT`, `INNER/LEFT JOIN ... ON`, `ORDER BY`, `LIMIT` (≤ 50) / `OFFSET`. No subqueries or writes. |
| `geolibre_change` | `action: propose/apply/discard/undo`. `propose` submits typed document ops for an in-memory preview; `apply` with the same `proposalId` and `baseRevision` (by default returns `E_CONFIRMATION_REQUIRED`, then takes effect after workbench approval); `discard` restores the committed document; `undo` with `expectedRevision` creates a **new** revision. Ops: `layer.setStyle`, `layer.setVisibility`, `layer.setFilter`, `layer.add`, `layer.remove`, `legend.set`. |
| `geolibre_project` | `open`, `reload`, `import`, `new` (never overwrite an existing file); `save`/`saveAs` need `expectedDocRevision` (and `expectedSavedHash` to overwrite) and only create a confirmation ticket — never write; `snapshots`, `snapshot`, `restoreSnapshot` (explicit confirmation ticket); `export` (`artifact` is `map` / `data` / `project`, `path` must be a new file inside `workspaceRoots`, returns an ArtifactRef, never overwrites). |
| `geolibre_ai` | M3 pilot: `action: status/delegate/cancel/complete`. `status` returns writer mode, assistant state, active/last delegation and consent flags; `delegate` needs `goal`, `baseRevision` (optional `scope.layerIds`, `budget.maxSeconds` 30–1800), the config flag **and** the session consent toggle, writer mode `dsh` and no active preview; it stages the prompt in GeoLibre's native assistant composer and enters `delegated` draft mode — the **user must press Send** (GeoLibre's own model/quota is used). While delegated, `docRevision` stays at `baseRevision`, DSH document writes get `E_WRITER_LOCKED`, reads/queries/renders still work. On completion (or manual `complete`) the draft becomes a normal review proposal (`activePreview.source='delegation'`): `apply` accepts it, `discard` rejects with zero document change; `cancel` stops the run and restores the baseline. |

All tools are per-session: they only see the workbench connected to the calling session id; with no open tab they return `E_NOT_CONNECTED`. Change errors carry `details` with `opIndex`/`op`/`reason` (validation) or `currentRevision`/`reason` (conflict).

## Example: population-density choropleth

Arguments for `geolibre_change` with `action: "propose"` (the project is [fixtures/population-density.geolibre](fixtures/population-density.geolibre)):

```json
{
  "action": "propose",
  "baseRevision": 1,
  "label": "Population density choropleth (3 classes)",
  "ops": [
    { "op": "layer.setStyle", "layerId": "regions", "style": {
        "vectorStyleMode": "graduated", "vectorStyleProperty": "density", "vectorStyleClassCount": 3,
        "vectorStyleClassificationScheme": "manual", "vectorStyleColorRamp": "blues",
        "vectorStyleStops": [
          { "value": 0,   "color": "#dbeafe", "label": "Low (0–99)" },
          { "value": 100, "color": "#60a5fa", "label": "Medium (100–249)" },
          { "value": 250, "color": "#1d4ed8", "label": "High (≥ 250)" }
        ],
        "fillOpacity": 0.86, "strokeColor": "#ffffff", "strokeWidth": 2.2,
        "labels": { "transform": "none", "sizeExpression": "", "visibilityExpression": "", "numberFormatEnabled": false }
    }},
    { "op": "legend.set", "legend": {
        "title": "Population density (people/km²)", "groupByLayer": true,
        "order": ["regions"], "panelVisible": true, "panelPosition": "top-right"
    }}
  ]
}
```

Then call `geolibre_render({ width: 900, includeLegend: true })` to see the preview; approve it in the workbench (revision becomes 2), then `geolibre_project({ action: "save", expectedDocRevision: 2, expectedSavedHash })` and confirm. Saved demo projects and exported samples are under `fixtures/` and `docs/evidence/`.

## Workbench UI

- **Top bar**: connection state (e.g. the green "已连接 DSH"), layer count, project name, `doc rN / saved rM` and the unsaved marker, a read-only policy badge, plus Undo, Snapshots, Send to DSH, Save and Activity.
- **Writer mode badge** (`data-geolibre-mode`): `DSH 主导` / `原生助手接管中 · DSH 只读` / `委派草稿中`. Opening GeoLibre's own assistant switches to `native-assistant` and shows the writer-lock notice; closing it returns to `dsh` — re-read `docRevision` afterwards (edits made while the native assistant owns the map are audited with actor `native-ai`). Switching writer mode invalidates old previews and pending confirmation tickets.
- **Preview and confirmation banners**: a preview shows `label`, `baseRevision` and a diff summary with **应用 / Apply** and **放弃 / Discard**. DSH-requested apply, save, save-as and snapshot restore show a confirmation banner (target + details); tickets are valid for 10 minutes and can only be approved in the authenticated workbench UI.
- **Send to DSH**: opens an editable, bounded context summary — choose layers and a per-layer field whitelist, attribute rows per layer (0–20, default 3) and whether to attach a map screenshot. Any change rebuilds the Host-side preview (`contextId`). Only **确认发送** injects one user message (text + optional screenshot attachment) into the current session; Cancel sends nothing. Secret-like fields are excluded and secret-like values redacted.
- **Snapshots and Activity**: the snapshots panel lists persisted snapshots for this project and can take a new snapshot or restore one (it creates a pre-restore snapshot first; restoring is a new unsaved revision and never writes the project file). Activity shows the last 200 persisted audit entries for the current project (time, actor, action, revision transition, error code, summary); an unsaved project without a path falls back to the current session's in-memory entries.
- **Save conflicts**: saving is two-step — capture `docRevision` and `savedFileHash`, then confirm. If the document changed meanwhile, the dialog offers an *overwrite with latest* re-prepare flow; if the file on disk changed externally, it explains the disk conflict and does **not** offer overwrite.
- **Layout**: the GeoLibre iframe is the fixed top slot; below it is one scrollable controls area (status bar, notices, banners, handoff editor, snapshots, audit). A draggable horizontal divider defaults to 3:1 (map 75% / controls 25%, clamped to 25–85% map); double-click or `Home` resets, arrow keys nudge 5%, and the ratio is stored in `localStorage['geolibre-workbench.mapRatio']`. Resizing never remounts or reloads the iframe.
- **Locale and theme**: follow DSH zh/en and light/dark via GeoLibre's `locale` / `theme` query parameters. Switching reloads the iframe, project and tab connection, so it is refused while there are unsaved changes, an active preview, pending confirmations, an active delegation, a save in progress or a writer mode other than `dsh`, with an explanation of what to resolve first. The tab is `keepMounted: true`, so its connection survives a session switch.
- **Auto-apply toggle** (shown only when editing is enabled and confirmation is required): "本会话自动应用" authorises only DSH `apply` of reversible edits for this tab session; saves and snapshot restores always require explicit confirmation.
- **Native-assistant delegation controls** (only with `permissions.allowNativeAiDelegation=true`): a session toggle, a delegation banner (task id, status, goal, budget/remaining time, diff summary), **取消委派** and **完成委派（手动收尾）**. Manual completion is for a native run that ended without finalising: it turns the current draft into a normal review proposal.

## Security & limits

- **Isolated origin.** The GeoLibre iframe is served from the plugin's own loopback HTTP origin (a random `127.0.0.1` port); DSH routes (`/geolibre-m1/*`, config, status, M2 actions, snapshots, audit) require DSH authentication. The page CSP's `frame-ancestors` allows both the current DSH HTTP origin and `dsh-app://app`.
- **File boundary.** File access is confined to canonicalised `workspaceRoots` (exports and snapshot files are equally confined; symlinks/junctions pointing outside are rejected). Data/URL grants live 15 minutes, are capped at 2048 and swept on mint; `/r/<grantId>` supports GET/HEAD/Range. File grants are reusable; **memory grants are one-shot**, and preview projects never touch disk. On save/export, this connection's grant URLs are rewritten to portable `dshgl://workspace/<relative>` placeholders and re-granted on open/restore (including snapshot restore). The embedded runtime is likewise served only through canonical paths inside the runtime directory (the bundled `runtime/geolibre`, or an explicit `runtimeDir`).
- **Restricted SQL.** Only inline GeoJSON properties are queried; no eval/writes; JOIN nested-loop pairs are capped at 2,000,000; three-valued NULL logic; linear-time LIKE; ambiguous bare JOIN columns are rejected; expression nesting is capped at 64; `LIMIT 0` is clamped to 1 as part of the subset. `setFilter` is structurally validated against a MapLibre boolean-operator allowlist; the plugin does not fully type-check/compile it.
- **Write safety.** Saves use a same-directory temp file + fsync + atomic rename; overwrite requires `expectedDocRevision` and a matching `expectedSavedHash`/recorded hash, and never silently overwrites on revision or disk conflict. `docRevision` is a content-change counter reset to 1 on open/reload/new; `viewHash` covers center/zoom/bearing/pitch (not bbox/selection/highlight).
- **Startup settlement.** For an unbound sample (no `projectPath`), during the first 10 seconds and with no undo history or preview, GeoLibre auto-presentation/first-frame normalisation changes to the document or camera are adopted into the initial clean baseline. A project opened from a workspace file is not settled this way.
- **Audit and snapshots.** Persisted as JSONL/JSON under `dataDir`; audit reads return the last 200 entries per project and snapshots rotate per `history.maxSnapshots`. They are plugin-owned, not DSH session events. Unsaved-project snapshots and audit are scoped by DSH session (`unbound-<sha256(sessionId)[:16]>`), so separate sessions cannot list or restore each other's unsaved work. Snapshot index updates are serialised per project; a damaged index is reported and copied aside rather than replaced with an empty list.
- **Reload-based editing.** Preview/discard/undo/snapshot restore reload the whole project via GeoLibre `loadProject`, clearing native selection and GeoLibre's own undo stack. This plugin's undo stack is per tab connection in memory (not across reloads); use persisted snapshots for cross-reload rollback.
- **M3 native-assistant limits.** The writer lock and delegation state come from a small [GeoLibre assistant bridge patch](docs/patches/geolibre-0002-assistant-embed-bridge.patch); the bundled runtime already includes it. An external build via `runtimeDir` must also include it, or `assistant.supported:false` (M2 tools still work). The DSH Host does not implement GeoLibre's same-origin `/ai` managed proxy (`ai.enabled:false`) and never injects DSH credentials; the native assistant needs a provider you configure in GeoLibre's own assistant card. No native model provider was available in this environment, so a real model run has not been verified end to end: the review/accept/reject/undo loop was verified with the manual `geolibre_ai complete` fallback, and `native-ai.edit` with an in-map edit after opening the assistant. See [docs/spikes/m3-progress.md](docs/spikes/m3-progress.md).
- **Known limit (bundled GeoLibre 3.15.0).** Under DSH display scaling, `geolibre_probe` / `geolibre_render` export PNGs at the map canvas's backing-store pixel size while the on-screen iframe is CSS-scaled; exports can therefore show white margins and a smaller globe even though the live workbench fills its panel (see [docs/runtime-bundle.md](docs/runtime-bundle.md)). The bundled build also **does not include** the optional JupyterLite Notebook site (it needs the `jupyter lite` CLI; the Notebook panel reports it as unavailable), without affecting the map, SQL workspace, processing tools, export or assistant bridge.
- **Not implemented / not covered.** Full MapLibre expression type checker; modal focus trap and a full screen-reader pass; a full SQL dialect (no subqueries/UNION/window functions); real native-LLM automatic completion; stable loopback port and provider settings across Host reloads. Automated tests use a scripted GWB workbench and pure-module fixtures; they do not cover real GeoLibre/MapLibre rendering, real native-assistant model runs, keyboard/mouse UI walks, clipboard flows, live delegation budget expiry, or the browser retry after a mismatched saved-file hash.
- Not affiliated with GeoLibre or DeepSeek Harness. GeoLibre is MIT-licensed by Qiusheng Wu; its license and third-party notices ship with the bundled runtime (`runtime/LICENSE-GeoLibre.txt`, `runtime/geolibre/licenses/`).

## Project layout

The repository root **is** the npm package `@dsh-gis/dsh-gis-geolibre` (ESM, no build step).

| Path | Purpose |
| --- | --- |
| [index.js](index.js) | Host plugin: loopback GeoLibre origin, SSE request channel + ack, `geolibre_*` tools, DSH routes, M2 control plane, snapshot/audit storage, M3 writer mode and delegation. |
| [client.js](client.js) | DSH client: right-sidebar tab, composer button, map toolview, state machine, M2 preview/confirmation/snapshots/audit UI, save ticket flow, class-aware legend overlay, editable handoff and writer-mode UI. No static imports; asks the DSH loader only for `react`. |
| [m2.js](m2.js) | Pure logic: declarative change model, validation, diff and fingerprints. |
| [m3.js](m3.js) | Pure logic: ContextPack v2 builder/formatter (bounded fields/rows, redaction, untrusted-data notice), `diffProjects`, delegation prompt builder and option validators. |
| [sql.js](sql.js) | Restricted read-only SQL subset (dependency-free). |
| [runtime/geolibre/](runtime/geolibre) | **Bundled GeoLibre v3.15.0 web build** (embed mode: `GEOLIBRE_EMBED=1`, `GEOLIBRE_PGLITE_CDN=1`, no service worker, entry `main-1s3V3HJ9.js`). [runtime/build-info.json](runtime/build-info.json) records version, commit and build mode; [runtime/LICENSE-GeoLibre.txt](runtime/LICENSE-GeoLibre.txt) is the upstream MIT license. |
| [skills/geolibre-workbench/SKILL.md](skills/geolibre-workbench/SKILL.md) | Packaged DSH skill registered by the Host (GWB v1.1). |
| [fixtures/](fixtures) | `sample.geolibre` (with a story map) and `population-density.geolibre` demo projects. |
| [tests/](tests) | 217 `node:test` cases plus `helpers/harness.mjs` (the real Host driven over loopback HTTP/SSE by a scripted workbench). |
| [scripts/real-runtime-smoke.mjs](scripts/real-runtime-smoke.mjs) | Manual real-browser smoke: Playwright + Edge loads the bundled GeoLibre, checks v2 `loadProject`/`listLayers` and the assistant bridge, and can save a screenshot. |
| [docs/protocol/geolibre-workbench-v1.md](docs/protocol/geolibre-workbench-v1.md) | Implemented GWB v1.1 semantics (error codes, tickets, writer modes, delegation, handoff). |
| [docs/runtime-bundle.md](docs/runtime-bundle.md) | Bundled runtime provenance, build, patches, upgrade steps, live verification and known issues. |
| [docs/patches/](docs/patches) | The two GeoLibre patches rebased on upstream v3.15.0: `geolibre-0001-embed-origin-dsh-desktop.patch` (embed origin and broadcast target) and `geolibre-0002-assistant-embed-bridge.patch` (native-assistant state bridge). |
| [docs/adr/](docs/adr), [docs/spikes/](docs/spikes), [docs/reviews/](docs/reviews), [docs/evidence/](docs/evidence) | Architecture decisions, M0–M3 notes and acceptance evidence, the v0.0.6 security/consistency audit, exported maps/data/screenshots. |
| [cordis.patch.yml](cordis.patch.yml), [package.json](package.json), [locale/](locale), [icon.svg](icon.svg), [LICENSE](LICENSE) | DSH bundle patch, package metadata and published-file whitelist, zh/en strings, icon, MIT license. |

### Layers and boundaries

- **Host (`index.js`)** depends only on Node built-ins and `./m2.js`, `./m3.js`, `./sql.js`. It starts the loopback static/grant server, registers DSH routes and the eight tools, keeps per-connection revision/preview/undo/ticket state and persists snapshots and audit.
- **Client (`client.js`)** is a single-file plugin loaded by DSH's module loader: iframe, message protocol, UI and request forwarding; it never touches the filesystem directly.
- **Pure logic (`m2.js` / `m3.js` / `sql.js`)** has no I/O or third-party dependencies and is imported directly by the Host and tests.

## Tests and CI

Node.js 22 or newer is required (for the built-in coverage and lcov reporter). No dependency install and no GeoLibre build is needed — the bundled runtime is checked in.

```sh
npm test                 # all node:test cases under tests/ (currently 217)
npm run test:coverage    # thresholds: lines >= 90, branches >= 80, functions >= 75, plus lcov.info
npm run check:syntax     # node --check for index.js, m2.js, m3.js, sql.js, client.js
npm pack --dry-run       # verify the published file list (~1730 files incl. the bundled runtime)
```

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs on pushes to `main`, PRs and manual `workflow_dispatch`: the `test` matrix runs the syntax check, the full suite and `npm pack --dry-run` on Ubuntu and Windows with Node 22/24/26; the `coverage` job enforces the thresholds on Node 24 and uploads `lcov.info`. CI does not install DSH Desktop: the workbench side is a scripted GWB client over real loopback HTTP/SSE.

**Manual real-browser smoke.** It needs a Playwright install (not a plugin dependency) and Edge; point `PLAYWRIGHT_MODULE` or `GEOLIBRE_REPO` at Playwright:

```powershell
$env:PLAYWRIGHT_MODULE = 'D:/path/to/GeoLibre/node_modules/playwright'
node scripts/real-runtime-smoke.mjs --plain-map --screenshot docs/evidence/geolibre-3.15.0-real-runtime.png
```

It loads the bundled GeoLibre v3.15.0 iframe, waits for v2 `ready`, uses the same v2 calls as `client.js` to load the sample project and list layers, opens/closes the native-assistant bridge, and can load a story-map-free variant to confirm the plain map view. **Live DSH Desktop verification** (no GeoLibre config at all): `geolibre_status` returned `connected:true` with one `cities` layer and `assistant.supported:true`; `geolibre_probe` succeeded with a screenshot; see [docs/evidence/geolibre-3.15.0-dsh-workbench-live.webp](docs/evidence/geolibre-3.15.0-dsh-workbench-live.webp).

## Updating the bundled GeoLibre

The runtime ships as **built files** in the repository, so users never fetch GeoLibre at runtime; upgrading GeoLibre means releasing a new plugin version. To refresh the bundled runtime:

1. Confirm the latest upstream **stable tag** (currently `v3.15.0`, commit `b8dc9cc8f33504d37759657f2bf3c30d2475a1fc`). Do not treat a `main` development commit as the stable release.
2. Check out that tag in a detached worktree (leaving the user's GeoLibre checkout untouched), install dependencies as described in [docs/runtime-bundle.md](docs/runtime-bundle.md) (npm ci; switch to the official npmjs registry if a mirror lacks packages), and apply the two patches in `docs/patches/`. If upstream moved the code, rebase the patches and regenerate the patch files.
3. Build in embed mode and replace `runtime/geolibre/` with `apps/geolibre-desktop/dist-dsh/`:

   ```sh
   GEOLIBRE_EMBED=1 GEOLIBRE_PGLITE_CDN=1 npm run build -w geolibre-desktop -- --outDir dist-dsh
   ```

4. Update `runtime/build-info.json` (version, tag, commit, build time, patches, build command), the upstream `LICENSE`, and the pinned version in `tests/package.test.mjs`.
5. Run `npm test`, `npm pack --dry-run` and `scripts/real-runtime-smoke.mjs`; fully restart DSH Desktop and confirm live that `geolibre_status` is `connected` and `geolibre_probe` succeeds.

## Troubleshooting

- **First open takes a while.** GeoLibre initialises inside the iframe and must fetch the remote OpenFreeMap basemap style and tiles. The status bar goes from "GeoLibre 加载中…" to "项目加载中…" and then to the green "已连接 DSH". Slow networks take longer; this is expected.
- **Stuck on "GeoLibre 加载中…" / `geolibre_status` returns `E_NOT_CONNECTED`.**
  - First make sure you are on a newer plugin build (0.0.8+ fixes the `dsh-app://app` parent never receiving `ready`/`ack`). In older builds GeoLibre did load, but events went only to the HTTP origin and the real parent window heard none; after upgrading, **fully quit and restart DSH Desktop**.
  - If `client.js` was edited in place while DSH was running: the DSH client bundle URL carries a rev hash, and hot-editing makes the old rev 404 so the tab stops working; **fully restart DSH Desktop** rather than only reloading the page. Runtime-only changes under `runtime/geolibre/**` do not change the rev; reloading the DSH page reloads the iframe with the new hashed assets.
  - Confirm the status bar is "已连接 DSH" and `geolibre_status.ok === true`; `geolibre_probe` diagnostics should show `runtimeSource: 'bundled'` and `runtimePresent: true`.
- **`E_PERMISSION` / cannot read files.** Check that `workspaceRoots` is configured and the target is inside a root (and does not reach it through a symlink/junction escaping the root); check `permissions.read` and `permissions.edit.enabled`.
- **`assistant.supported: false`.** The supplied GeoLibre build lacks the assistant bridge patch. Remove the `runtimeDir` override to use the bundled runtime (which includes it), or apply `docs/patches/geolibre-0002-assistant-embed-bridge.patch` to the external build.
- **`E_WRITER_LOCKED`.** GeoLibre's native assistant holds the writer role; close the assistant in GeoLibre (✕) to return to `dsh`, then re-read `docRevision` before changing the map. Reads, queries and renders remain available under the lock.
- **`E_CONFIRMATION_REQUIRED`.** By design: approve in the workbench preview/save/restore banner. Reversible edits can be allowed with the per-session auto-apply toggle; saves and restores always need explicit confirmation.
- **`E_CONFLICT` / `E_UNSAVED_CHANGES`.** Re-read `geolibre_status` first; `open`/`reload`/`new` refuse to discard unsaved changes or an active preview unless you save/discard first or pass `force: true` explicitly.
- **Exported PNG has wide white margins and a tiny globe.** Known GeoLibre 3.15.0 capture-size behaviour under DSH display scaling; the live panel itself fills its area. See [docs/runtime-bundle.md](docs/runtime-bundle.md).
- **Notebook panel does not open / says not built.** The bundled runtime omits the optional JupyterLite site (needs the `jupyter lite` CLI); the map, SQL workspace, processing tools, export and assistant bridge are unaffected.

## Further reading

- [docs/protocol/geolibre-workbench-v1.md](docs/protocol/geolibre-workbench-v1.md) – GWB v1.1 protocol (tools, changes, tickets, writer modes, handoff and delegation)
- [docs/runtime-bundle.md](docs/runtime-bundle.md) – how the bundled GeoLibre is built, patched, refreshed and verified live
- [docs/patches/](docs/patches) – the GeoLibre patches against upstream v3.15.0
- [docs/adr/](docs/adr) – architecture decisions (iframe shell, independent origin, Host control plane, workbench protocol, native-assistant writer lock)
- [docs/spikes/](docs/spikes) – M0–M3 notes and acceptance evidence; [docs/reviews/audit-2026-12-25.md](docs/reviews/audit-2026-12-25.md) – the v0.0.6 audit
- [docs/evidence/](docs/evidence) – exported maps, data, projects and live screenshots
- [skills/geolibre-workbench/SKILL.md](skills/geolibre-workbench/SKILL.md) – the GeoLibre workbench skill packaged for sessions

## License and credits

- This plugin: MIT ([LICENSE](LICENSE)).
- GeoLibre: MIT, Copyright (c) 2026 Qiusheng Wu ([runtime/LICENSE-GeoLibre.txt](runtime/LICENSE-GeoLibre.txt)); third-party notices are in `runtime/geolibre/licenses/`.
- GeoLibre source: <https://github.com/opengeos/GeoLibre>; DeepSeek Harness: <https://github.com/deepseek-ai>.
- Not affiliated with GeoLibre or DeepSeek Harness. The bundled runtime is built from an upstream stable GeoLibre release with two small compatibility patches.

---

**English** · [简体中文](README.md)
