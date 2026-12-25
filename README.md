# @dsh-gis/dsh-gis-geolibre

[![CI](https://github.com/znlgis/dsh-gis-geolibre/actions/workflows/ci.yml/badge.svg)](https://github.com/znlgis/dsh-gis-geolibre/actions/workflows/ci.yml)

GeoLibre map workbench for [DeepSeek Harness](https://github.com/deepseek-ai) (DSH): a right-sidebar panel that embeds a **bundled**, locally hosted [GeoLibre](https://github.com/opengeos/GeoLibre) build, plus DSH tools that read and drive the same live map. GeoLibre is included in this plugin — installing the plugin is all you need; no separate GeoLibre checkout, build or `runtimeDir` configuration is required. Upgrade the plugin to pick up newer GeoLibre releases.

> Status: **developer preview (M3, "two-way AI")**. M1 (view/import/query/render/save/handoff) and M2 (declarative edits, preview → user-confirmed apply, CAS conflicts, undo/snapshots, explicit save/saveAs, export, confirmation tickets, read-only policy, persistent audit) remain. M3 adds writer modes and the native-assistant writer lock, editable bounded context handoff (ContextPack v2), the packaged `geolibre-workbench` skill, and the `geolibre_ai` delegation pilot (draft → review → apply/discard/undo). The bundled GeoLibre v3.15.0 runtime is built from upstream `v3.15.0` plus the two small patches in `docs/patches/` (embed-origin for `dsh-app://app`, native-assistant state bridge); `runtime/build-info.json` records the exact commit and build. An external build supplied via the optional `runtimeDir` override may lack the bridge (`assistant.supported` stays false and M2 tools still work).

## Requirements

- DSH Desktop **0.3.0-rc.5** or a compatible 0.3.0 release (`engines.dsh` = `^0.3.0-rc.5`).
- **Nothing else to install**: the plugin bundles a ready-to-run GeoLibre v3.15.0 runtime in `runtime/geolibre/` (built from the upstream stable tag + `docs/patches/`) and serves it on a loopback origin.
- A Chromium-based DSH Desktop (the workbench runs in a cross-origin iframe).
- Node built-ins only — no npm dependencies, no build step. Tests use Node's built-in test runner.

## Install

From the DSH Plugin Manager, install the bundle in one of these ways:

- **npm**: add the package name `@dsh-gis/dsh-gis-geolibre` (publish/version release is separate from local development).
- **GitHub release tarball**: paste the tag URL, e.g.
  `https://github.com/znlgis/dsh-gis-geolibre/archive/refs/tags/v0.0.3.tar.gz` (v0.0.3 predates M2).
- **Local checkout**: install the **repository root** directory with `install_bundle` / **Add plugin**. For development against an already installed profile copy, copy changed runtime files into the installed package and recompose (`plugin_manager set_plugin enabled:true`); a linked directory is not guaranteed.

After install, the workbench opens with its bundled GeoLibre runtime — there is nothing to configure first. Optionally set `workspaceRoots` (Plugin Manager → **GeoLibre 地图工作台** → config, or the profile's `cordis.patch.yml`) to allow opening/saving files:

```yaml
- insert:
    - id: geolibre-workbench
      name: '@dsh-gis/dsh-gis-geolibre'
      config:
        requestTimeoutMs: 30000
        workspaceRoots:
          - 'C:/path/to/your/maps'
        dataDir: 'C:/Users/<you>/.dsh/geolibre-workbench'   # optional; this is the default
        history:
          maxSnapshots: 20                                    # per project
          maxUndo: 50                                         # in-memory per workbench connection
        permissions:
          read: true
          edit:
            enabled: true                                     # false = read-only document policy
            requireConfirmation: true                         # DSH apply waits for UI approval by default
          save:
            requireConfirmation: true                         # saves/restores always need explicit UI confirmation
          allowNativeAiDelegation: false                      # M3 pilot: OFF by default (enable + per-session user toggle)
```

| Config | Meaning |
| --- | --- |
| `runtimeDir` | **Optional override**, only for development against an external GeoLibre build (has `index.html`). Unset or empty ⇒ the bundled `runtime/geolibre` is served. |
| `workspaceRoots` | Absolute directories the plugin may read/write (`open`, `save`, `saveAs`, `import`, `new`, `export`, `resourceRef`). Empty ⇒ file tools return `E_PERMISSION`. |
| `requestTimeoutMs` | Default client-call timeout (30000). |
| `projectFile` | Optional first sample project (defaults to the bundled `fixtures/sample.geolibre`). |
| `dshOrigin` | Optional override; normally derived from the running DSH web server. |
| `dataDir` | Plugin data directory for snapshots and audit JSONL (default `$DSH_HOME/geolibre-workbench`). |
| `history.maxSnapshots` / `history.maxUndo` | Snapshot retention per project (default 20) and per-connection undo depth (default 50). |
| `permissions.read` | `false` makes controlled tools return `E_PERMISSION`. |
| `permissions.edit.enabled` | Read-only policy when `false`: propose/apply/undo/import/save(As)/restore/open/reload/new return `E_PERMISSION`; UI shows **只读策略**. |
| `permissions.edit.requireConfirmation` | Default `true`: DSH `apply` needs UI approval (or the per-session auto-apply toggle for reversible edits). Saves/restores always need explicit UI confirmation regardless. |
| `permissions.allowNativeAiDelegation` | M3 pilot, default `false`. Enables `geolibre_ai` delegation after the user also switches on **原生助手委派（本会话）** in the workbench (which warns that GeoLibre's own model and quota are used). Code-execution confirmation stays exclusively in GeoLibre. |

The plugin exports no `Config` schema; `cordis.patch.yml` / profile config is the source of truth.

Open the workbench from the **GeoLibre 地图** button in the composer dock, or from the right-sidebar guide. **Do not put the new `permissions` block next to `disabled`; it belongs under the entry's `config:`.**

## Tools

| Tool | What it does |
| --- | --- |
| `geolibre_probe` | M0 health probe: layers, viewport, renderer, screenshot. |
| `geolibre_status` | Layers, viewport, project/path, revision state (`docRevision`, `savedRevision`, `savedFileHash`, `viewHash`, `savedViewHash`, `dirty`), policy, active preview, undo availability, layer style diagnostics and legend summary. |
| `geolibre_view` | Camera (`center`/`zoom`/`bearing`/`pitch` or `bbox`) and feature highlight/clear. Presentation-only: updates `viewHash`/dirty, never `docRevision`, and does not invalidate a preview. |
| `geolibre_render` | PNG screenshot of viewport or `bbox` (view restored), optional `width`/`height` resampling, `includeLegend` (now draws graduated/categorized/rule-based classes from GeoLibre `LayerStyle` stops and custom legends), `timeoutMs` deadline. Returns a clickable map card. |
| `geolibre_query` | `summary` / `schema`, or a restricted read-only SQL subset: expressions, scalar functions, `WHERE`, `GROUP BY`, `HAVING`, `DISTINCT`, `INNER/LEFT JOIN ... ON`, `ORDER BY`, `LIMIT` (≤ 50) / `OFFSET`. No subqueries/writes. |
| `geolibre_change` | **M2.** `action: propose/apply/discard/undo`. Propose typed document ops for an in-memory preview; apply the reviewed proposal with `proposalId` + same `baseRevision` (DSH apply normally returns `E_CONFIRMATION_REQUIRED` and the workbench shows Approve/Deny); discard restores the committed document; undo takes `expectedRevision` and creates a NEW revision. Ops: `layer.setStyle`, `layer.setVisibility`, `layer.setFilter`, `layer.add`, `layer.remove`, `legend.set`. See protocol for schemas, atomicity and error details. |
| `geolibre_project` | `open`, `reload`, `import`, `new` (never overwrites); `save` / `saveAs` require `expectedDocRevision` (+ `expectedSavedHash` to overwrite an existing file) and only create a confirmation ticket — the tool never writes; `snapshots`, `snapshot`, `restoreSnapshot` (explicit confirmation ticket), `export` (`artifact: map|data|project`, target `path` must be new inside `workspaceRoots`; returns ArtifactRef; no overwrite). |
| `geolibre_ai` | **M3 pilot.** `action: status/delegate/cancel/complete`. `status` returns writer mode, assistant state, active/last delegation and consent flags. `delegate` needs `goal`, `baseRevision` (+ optional `scope.layerIds`, `budget.maxSeconds` 30–1800): requires the config flag **and** the user's per-session consent toggle, writer mode `dsh` and no active preview; stages a prompt in the GeoLibre native assistant composer and enters `delegated` draft mode — the **user must press Send** (spends GeoLibre's own model/quota). While delegated, docRevision stays at baseRevision, DSH document writes return `E_WRITER_LOCKED`, and reads/queries/renders still work. On completion (or manual `complete`) the draft becomes a normal review proposal (`activePreview.source='delegation'`, `diffSummary`): `geolibre_change apply` (default UI confirmation) accepts it, `discard` rejects with zero document change. Code-execution confirmation is never approved by DSH. `cancel` stops the run and restores the baseline. |

All tools are per-session: they only see a workbench connected to the calling session's id; with no open tab they return `E_NOT_CONNECTED`. Change errors carry `details` (`opIndex/op/reason` for validation, `currentRevision/reason` for conflicts).

### Example: population-density choropleth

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

Then `geolibre_render({ width: 900, includeLegend: true })`, `geolibre_change({ action: "apply", proposalId, baseRevision: 1 })`, approve in the workbench, and finally `geolibre_project({ action: "save", expectedDocRevision: 2, expectedSavedHash })` and approve in the workbench. A runnable saved example is `fixtures/population-density.geolibre` (six synthetic regions, 30–366.7 people/km²); exported reference artifacts are under `docs/evidence/`.

## Workbench UI

- Top bar: connection state, layer count, project name, **doc rN / saved rM • unsaved**, **只读策略** badge when applicable, **撤销 / Undo**, **快照 / Snapshots**, **交给 DSH / Send to DSH**, **保存 / Save**, **操作记录 / Activity**.
- **Writer mode badge** (`data-geolibre-mode`): `DSH 主导` / `原生助手接管中 · DSH 只读` / `委派草稿中`. Opening GeoLibre's own AI assistant switches the instance to `native-assistant`; a writer-lock notice explains that DSH document changes return `E_WRITER_LOCKED` while reads/queries/renders still work. Closing the assistant returns to `dsh`; re-read `docRevision` (assistant edits are recorded with audit actor `native-ai`). Switching writer mode invalidates old previews and pending confirmation tickets and is audited as `mode.switch`.
- **Delegation pilot controls** (only when `permissions.allowNativeAiDelegation=true`): the session toggle “原生助手委派（本会话）：关（默认） / 开 — 使用 GeoLibre 自己的模型与额度” (also clearly says code execution is confirmed only in GeoLibre); a delegation banner showing task id/status/goal/budget/remaining time and diff summary, with **取消委派** and **完成委派（手动收尾）** (manual completion turns the current live draft into a review proposal when a native run did not finalise automatically). A review proposal uses the normal preview banner (Apply / Discard); after accepting, normal Undo works.
- **Per-session auto-apply toggle** (“本会话自动应用：关（默认确认） / 开”): only appears when editing is enabled and confirmation is required; authorizes DSH apply of reversible edits for this tab session only. Saves/restores remain explicitly confirmed.
- **Preview banner** (“预览中: label · baseRevision N”): shows the diff summary and **应用 / Apply** + **放弃 / Discard** buttons, both calling the same Host service as the tools. For a delegation review it comes from `source:'delegation'` and its “Discard” rejects the draft with zero document change.
- **交给 DSH (full version)** opens an **editable, bounded context summary**: checkboxes for layers and for each layer's fields (field whitelist), a per-layer attribute-row limit (0–20, default 3), and an optional map-screenshot checkbox. Changing any choice rebuilds the Host context preview (`contextId` appears in the text). Only after **确认发送** does the Host inject one user message (text + optional screenshot image attachment) into the session log; the message contains the `contextId` for locating the pack. Cancel sends nothing. Secret-like fields are excluded and secret-like values are redacted.
- **Confirmation banner** for DSH-requested apply/save/saveAs/snapshot restore: human-readable target/detail plus approve/deny. Tickets are valid for 10 minutes; only the authenticated workbench UI routes (`/geolibre-m1/m2/action`, `/geolibre-m1/save`) can approve them.
- **Save** is two-step: prepare ticket with a captured `docRevision` and `savedFileHash` → confirm. If the document changed meanwhile, a **Save conflict** dialog offers *Overwrite with latest* (re-prepare and confirm the new revision); if the file on disk changed externally, the dialog explains the disk conflict and does **not** offer overwrite. Tool `save`/`saveAs` calls only produce a ticket, displayed in the same confirmation banner.
- **Snapshots panel**: lists persisted snapshots for this project (id, reason/label, bytes, revision), **立即快照 / Snapshot now**, **刷新**, **关闭**, and per-row **恢复 / Restore** which must be confirmed inline. Restoring creates a pre-restore snapshot and a new unsaved revision; it does not write the project file.
- **Activity** shows the last 200 persisted audit records for the current project (project path stored in plugin data dir), newest first with time, actor (`dsh` / `user` / `system`), action, revision transition, error code and summary. For an unsaved project without a path, it falls back to the current session's in-memory entries.
- `open`/`reload`/`new` refuse to discard unsaved changes or an active preview (`E_UNSAVED_CHANGES`) unless `force: true` is passed. Under the read-only policy (`permissions.edit.enabled=false`) these actions, like `import`, return `E_PERMISSION`.
- **Layout**: the GeoLibre iframe is always the top slot of the workbench (`data-geolibre-frame-wrap`); every other control — status bar, writer-lock notice, preview/confirmation banners, handoff editor, snapshots, activity — lives in one scrollable area below it (`data-geolibre-controls`). Opening/closing those panels therefore never resizes, moves or remounts the map. A horizontal **resize divider** (`data-geolibre-divider`, between the two areas) lets the user drag the map/controls split; the default is **3:1** (map 75% / controls 25%), clamped to 25–85% map. Double-click the divider or press `Home` on it to reset to 3:1; ArrowUp/ArrowDown nudge 5% while the divider has keyboard focus. The chosen ratio is persisted in `localStorage['geolibre-workbench.mapRatio']`. Resizing only changes the split ratio; the iframe remains the same element and is reloaded only on locale/theme/origin changes (its src depends only on locale/theme/origin).
- The panel follows DSH locale (zh/en) and the DSH light/dark color scheme via the GeoLibre `?locale=`/`?theme=` query parameters; switching either reloads the iframe, the project and the tab connection. To avoid silently discarding work, the switch is refused while any mounted workbench has unsaved changes, an active preview, pending confirmations, an active delegation, a save in progress or a writer mode other than `dsh`; the workbench then shows what must be saved or resolved first.
- The tab is registered with `keepMounted: true`, so its connection survives a session switch.

## Security & limits

- The GeoLibre iframe is served from its own loopback HTTP origin; DSH-hosted routes (`/geolibre-m1/*`, config, status, M2 actions, snapshots, audit) require DSH authentication.
- File access is confined to canonicalized `workspaceRoots` (exports and snapshot files too; symlinks/junctions that escape are rejected). Data/URL grants live 15 minutes and are swept on mint (cap 2048); `/r/<grantId>` supports GET/HEAD/Range. File grants stay reusable for Range reads; **memory grants are one-shot** and preview projects never touch the project file or a temp file. On save/export, this connection's grant URLs are rewritten to stable `dshgl://workspace/<relative>` placeholders and re-granted on open/restore (including snapshot restore). The embedded runtime is likewise served only through canonical paths inside the runtime directory (the bundled `runtime/geolibre`, or an explicit `runtimeDir` override).
- Restricted SQL only over inline GeoJSON properties (no eval/writes; JOIN nested loops capped at 2,000,000 row pairs). SQL uses three-valued NULL logic, linear-time LIKE matching, rejects ambiguous bare JOIN columns, and caps expression nesting at 64; `LIMIT 0` is clamped to 1 as part of the subset. `setFilter` expressions are structurally validated against a MapLibre boolean operator allowlist, not fully type-checked/compiled by the plugin.
- `geolibre_render width/height` resamples in the browser (64–8000 px). `timeoutMs` (1–300000) aborts with `E_TIMEOUT`.
- Saves use same-directory temp file + fsync + atomic rename; overwrite requires `expectedDocRevision` and matching `expectedSavedHash`/recorded file hash; no silent overwrite on revision or disk conflicts.
- `docRevision` is a content-change counter seeded at 1 on open/reload/new; it resets on project open/new and on Host reload. `viewHash` covers center/zoom/bearing/pitch (not bbox/selection/highlight).
- **Startup settlement**: for an unbound sample (no `projectPath`), GeoLibre auto-presentation/first-frame normalization changes to the document or camera are adopted into the initial clean baseline during the first 10 seconds if there is no undo history or preview. A project opened from a workspace file is not settled this way. See limitations below.
- Audit and snapshots persist as JSONL/JSON under `dataDir`; audit is bounded per read (last 200 per project), snapshots per `history.maxSnapshots`. They are plugin-owned, not DSH session events. Unsaved-project snapshots and audit files are scoped to the DSH session (`unbound-<sha256(sessionId)[:16]>`), so separate sessions cannot list or restore each other's unsaved work; early unbound audit entries stay in that session's unbound file after opening a project. Snapshot index updates are serialized per project key, and a damaged index is reported and copied aside rather than replaced with an empty list.
- Preview/discard/undo/snapshot restore reload the whole project via GeoLibre `loadProject`; native selection and GeoLibre's own undo stack are reset. Undo stack is per tab connection (not across reloads); cross-reload rollback uses persisted snapshots.
- **M3 limits**: native-assistant writer lock and delegation state come from a small GeoLibre bridge patch (`docs/patches/geolibre-0002-assistant-embed-bridge.patch`). The bundled GeoLibre runtime is built with it already; an external build supplied through `runtimeDir` must also carry the patch or `assistant.supported:false` (M2 tools still work). The DSH Host does not implement GeoLibre's same-origin `/ai` managed proxy (`ai.enabled:false`; `assistant:use` is an app privilege, not a deployment capability) and never injects DSH credentials; the native assistant therefore needs a provider configured by the user in GeoLibre's own assistant card. In this environment no provider was available, so a real model run ended with HTTP 405 and `running` never became true; the review/accept/reject/undo loop was verified through the manual `geolibre_ai complete` fallback and `native-ai.edit` was verified with an in-map edit while the assistant was open. See `docs/spikes/m3-progress.md` for limits, evidence and the `update` details
- **Not implemented**: full MapLibre expression type checker; UI modal focus trap and full screen-reader pass; full SQL dialect (no subqueries/UNION/window functions); real native-LLM automatic completion; stable loopback port/provider setting persistence across Host reloads. Workspace and runtime paths are canonicalized before prefix checks; a save re-checks the disk hash immediately before its atomic write and serializes saves per target, but external processes writing in the final millisecond are outside the lock's guarantee.
- **Known limit (bundled GeoLibre v3.15.0)**: under DSH's display scaling, `geolibre_probe` / `geolibre_render` PNGs use the map canvas's backing-store pixel size while the on-screen iframe is CSS-scaled; the exported image can therefore show white margins around a smaller globe even though the live workbench fills its panel (see `docs/runtime-bundle.md`). The live DSH Desktop install itself is verified: with no GeoLibre config, `geolibre_probe` returned the sample `cities` layer and `assistant.supported:true` from the bundled runtime.
- **Not covered by automated tests** (tracked in `docs/spikes/m2-progress.md` / `docs/spikes/m3-progress.md`): real GeoLibre/MapLibre rendering and native-assistant model runs in DSH Desktop, mouse/keyboard walks of the UI, clipboard flows, real-time delegation budget expiry (the 30-second minimum timer is not waited out), and the browser retry after a mismatched saved-file hash. The tests below exercise the real Host plugin over real loopback HTTP/SSE, but use a scripted GeoLibre workbench tab and pure-module fixtures.
- Not affiliated with GeoLibre or DeepSeek Harness. GeoLibre is MIT-licensed by Qiusheng Wu; its license is included at `runtime/LICENSE-GeoLibre.txt` and its version/commit/build in `runtime/build-info.json`. The bundled build is GeoLibre v3.15.0; the optional JupyterLite Notebook site is not built into it (it needs the optional `jupyter lite` CLI and the Notebook panel reports that it is unavailable).

## Development

Repo: `https://github.com/znlgis/dsh-gis-geolibre`. The repository root **is** the plugin package:

- `index.js` – Host plugin (loopback GeoLibre origin, SSE request channel to the tab, tools, routes, M2 control plane, snapshots/audit storage).
- `client.js` – DSH client plugin (sidebar tab, composer button, map toolview, M2 preview/confirmation/snapshots/audit UI, save ticket flow, class-aware legend overlay).
- `runtime/geolibre/` – **bundled GeoLibre v3.15.0 web build** (upstream stable tag `v3.15.0`, commit `b8dc9cc8`, plus the two patches in `docs/patches/`); `runtime/build-info.json` records provenance and `runtime/LICENSE-GeoLibre.txt` is upstream's MIT license. Rebuild instructions are in `docs/runtime-bundle.md`.
- `m2.js` – pure declarative change model, validation, diff and fingerprints.
- `m3.js` – pure M3 helpers: ContextPack v2 builder/formatter (bounded fields/rows, secret redaction, untrusted-data notice), `diffProjects`, delegation prompt builder and option validators.
- `skills/geolibre-workbench/SKILL.md` – packaged DSH skill registered at runtime by the Host (GWB v1.1).
- `sql.js` – read-only SQL subset.
- `tests/` – Node test suite, 215 tests (`npm test`), no npm dependencies:
  - `m2.test.mjs` / `m2.edge.test.mjs` – declarative change model: style/filter/legend validation, atomic batches, `layer.add` isolation, fingerprints and diff summaries.
  - `m3.test.mjs` / `m3.edge.test.mjs` – ContextPack v2 bounds, field whitelist, camelCase/nested secret redaction, `diffProjects`, delegation validators and prompt.
  - `sql.test.mjs` – read-only SQL subset: tokenizer, expressions, aggregates, joins, ordering, paging and write/alias rejection.
  - `package.test.mjs` – package metadata, exports/files, cordis patch, locale/fixtures, packaged skill and a VM smoke test of client registration.
  - `host-m1.test.mjs` – Host routes/grants/static runtime, probe/render/view/query/export/open/new/import, timeouts and read-only policy.
  - `host-m2.test.mjs` – Host control plane: propose → confirm/apply/discard/undo, CAS conflicts, saves (disk hash, atomic write), snapshots/rotation, audit and HTTP status mapping.
  - `host-m3.test.mjs` – writer modes and native-assistant delegation (staged → running → review → accept/reject/cancel/complete), writer locks, context preview/handoff injection and TTL, audit.
  - `regressions.test.mjs` – security and consistency regressions: workspace/runtime symlink escapes, read-only policy on open/reload/new, portable placeholder rewriting and one-shot memory grants, render view restoration on failure, snapshot index serialization/corruption handling, save disk-hash recheck race, JSON/static error handling, preview rollback before handing the writer to the native assistant, SQL LIKE/3VL/JOIN/depth bounds, mandatory delegation prompt rules, bounded context packs with redaction, and staged-draft review.
  - `helpers/harness.mjs` – loads the real Host plugin with a fake DSH context, serves its routes on a random loopback port and connects a scripted workbench tab over SSE + POST ack; each test gets isolated temp workspace/data dirs.
- `docs/protocol/geolibre-workbench-v1.md` – implemented GWB v1.1 semantics; `docs/spikes/m3-progress.md` – M3 acceptance evidence and limits; `docs/spikes/m2-progress.md`, `docs/spikes/m1-progress.md` – earlier notes.
- `docs/reviews/audit-2026-12-25.md` – v0.0.6 security/consistency audit and optimization record, with verification results and remaining limits.
- `docs/adr/0005-native-assistant-writer-lock.md` – M3 decisions; `docs/patches/geolibre-0002-assistant-embed-bridge.patch` – the minimal GeoLibre assistant bridge patch (alongside the M0 embed-origin patch), both based on upstream `v3.15.0`; `docs/runtime-bundle.md` – how the bundled runtime is built and refreshed.
- `docs/evidence/m3-acceptance-audit.json` – excerpt of the M3 audit trail (mode.switch, delegation.*, native-ai.edit, change.apply, history.undo, handoff); `docs/evidence/` also has the M2 map/data/project exports.
- `fixtures/population-density.geolibre` – saved population-density choropleth demo fixture.

### Tests and CI

Requires Node.js 22 or newer for the built-in coverage and lcov reporter options; CI runs Node 22, 24 and 26 on Ubuntu and Windows (`.github/workflows/ci.yml`). No install or build step is needed — the bundled GeoLibre runtime is checked in. `scripts/real-runtime-smoke.mjs` is an optional manual Playwright/Edge smoke against the real iframe (not part of `npm test`; see `docs/runtime-bundle.md`).

```sh
npm test                 # all test files under tests/
npm run test:coverage    # coverage report (lines >= 90, branches >= 80, functions >= 75) + lcov.info
npm run check:syntax     # node --check for the runtime modules
npm pack --dry-run       # verify the published file list
```

CI triggers on pushes to `main`, pull requests, and manual `workflow_dispatch`, with read-only `contents` permission, per-ref concurrency (PR runs cancel superseded runs) and a 15-minute timeout per job. The `test` matrix runs the syntax check, the full suite, and `npm pack --dry-run`; the separate `coverage` job enforces the thresholds and uploads `lcov.info` as a short-lived artifact. GitHub Actions is the remote quality gate; no GeoLibre build or DSH Desktop install is required because the workbench side is simulated at the documented GWB wire protocol.

License: MIT (see `LICENSE`).
