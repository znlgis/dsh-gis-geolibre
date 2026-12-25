# @dsh-gis/dsh-gis-geolibre

GeoLibre map workbench for [DeepSeek Harness](https://github.com/deepseek-ai) (DSH): a right-sidebar panel that embeds a locally hosted [GeoLibre](https://github.com/opengeos/GeoLibre) desktop build, plus DSH tools that read and drive the same live map.

> Status: **developer preview (M2, "controllable edits")**. M1 (view/import/query/render/save/handoff) remains, and M2 adds declarative document changes, preview → user-confirmed apply, CAS conflicts, undo/snapshots, explicit save/saveAs, export artifacts, confirmation tickets, read-only policy and persistent audit. M3 (native-assistant writer lock/delegation) is not implemented.

## Requirements

- DSH Desktop **0.3.0-rc.5** or a compatible 0.3.0 release (`engines.dsh` = `^0.3.0-rc.5`).
- A **GeoLibre desktop build directory** (the folder containing `index.html`, typically `apps/geolibre-desktop/dist` from a GeoLibre source checkout built with Vite). The plugin serves these files on a loopback origin; it does not bundle GeoLibre itself.
- A Chromium-based DSH Desktop (the workbench runs in a cross-origin iframe).
- Node built-ins only — no npm dependencies, no build step. Tests use Node's built-in test runner.

## Install

From the DSH Plugin Manager, install the bundle in one of these ways:

- **npm**: add the package name `@dsh-gis/dsh-gis-geolibre` (publish/version release is separate from local development).
- **GitHub release tarball**: paste the tag URL, e.g.
  `https://github.com/znlgis/dsh-gis-geolibre/archive/refs/tags/v0.0.3.tar.gz` (v0.0.3 predates M2).
- **Local checkout**: install the **repository root** directory with `install_bundle` / **Add plugin**. For development against an already installed profile copy, copy changed runtime files into the installed package and recompose (`plugin_manager set_plugin enabled:true`); a linked directory is not guaranteed.

After install, set the plugin config (Plugin Manager → **GeoLibre 地图工作台** → config, or the profile's `cordis.patch.yml`):

```yaml
- insert:
    - id: geolibre-workbench
      name: '@dsh-gis/dsh-gis-geolibre'
      config:
        runtimeDir: 'C:/path/to/GeoLibre/apps/geolibre-desktop/dist'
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
```

| Config | Meaning |
| --- | --- |
| `runtimeDir` | Absolute path to the GeoLibre build (has `index.html`). Empty ⇒ panel shows a hint. |
| `workspaceRoots` | Absolute directories the plugin may read/write (`open`, `save`, `saveAs`, `import`, `new`, `export`, `resourceRef`). Empty ⇒ file tools return `E_PERMISSION`. |
| `requestTimeoutMs` | Default client-call timeout (30000). |
| `projectFile` | Optional first sample project (defaults to the bundled `fixtures/sample.geolibre`). |
| `dshOrigin` | Optional override; normally derived from the running DSH web server. |
| `dataDir` | Plugin data directory for snapshots and audit JSONL (default `$DSH_HOME/geolibre-workbench`). |
| `history.maxSnapshots` / `history.maxUndo` | Snapshot retention per project (default 20) and per-connection undo depth (default 50). |
| `permissions.read` | `false` makes controlled tools return `E_PERMISSION`. |
| `permissions.edit.enabled` | Read-only policy when `false`: propose/apply/undo/import/save(As)/restore return `E_PERMISSION`; UI shows **只读策略**. |
| `permissions.edit.requireConfirmation` | Default `true`: DSH `apply` needs UI approval (or the per-session auto-apply toggle for reversible edits). Saves/restores always need explicit UI confirmation regardless. |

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
- **Per-session auto-apply toggle** (“本会话自动应用：关（默认确认） / 开”): only appears when editing is enabled and confirmation is required; authorizes DSH apply of reversible edits for this tab session only. Saves/restores remain explicitly confirmed.
- **Preview banner** (“预览中: label · baseRevision N”): shows the diff summary and **应用 / Apply** + **放弃 / Discard** buttons, both calling the same Host service as the tools.
- **Confirmation banner** for DSH-requested apply/save/saveAs/snapshot restore: human-readable target/detail plus approve/deny. Tickets are valid for 10 minutes; only the authenticated workbench UI routes (`/geolibre-m1/m2/action`, `/geolibre-m1/save`) can approve them.
- **Save** is two-step: prepare ticket with a captured `docRevision` and `savedFileHash` → confirm. If the document changed meanwhile, a **Save conflict** dialog offers *Overwrite with latest* (re-prepare and confirm the new revision); if the file on disk changed externally, the dialog explains the disk conflict and does **not** offer overwrite. Tool `save`/`saveAs` calls only produce a ticket, displayed in the same confirmation banner.
- **Snapshots panel**: lists persisted snapshots for this project (id, reason/label, bytes, revision), **立即快照 / Snapshot now**, **刷新**, **关闭**, and per-row **恢复 / Restore** which must be confirmed inline. Restoring creates a pre-restore snapshot and a new unsaved revision; it does not write the project file.
- **Activity** shows the last 200 persisted audit records for the current project (project path stored in plugin data dir), newest first with time, actor (`dsh` / `user` / `system`), action, revision transition, error code and summary. For an unsaved project without a path, it falls back to the current session's in-memory entries.
- `open`/`reload`/`new` refuse to discard unsaved changes or an active preview (`E_UNSAVED_CHANGES`) unless `force: true` is passed.
- The panel follows DSH locale (zh/en) and the DSH light/dark color scheme via the GeoLibre `?locale=`/`?theme=` query parameters; switching either reloads the iframe and the project.
- The tab is registered with `keepMounted: true`, so its connection survives a session switch.

## Security & limits

- The GeoLibre iframe is served from its own loopback HTTP origin; DSH-hosted routes (`/geolibre-m1/*`, config, status, M2 actions, snapshots, audit) require DSH authentication.
- File access is confined to `workspaceRoots` (exports too). Data/URL grants live 15 minutes; `/r/<grantId>` supports GET/HEAD/Range. Preview projects are served from **memory grants** and never touch the project file or a temp file. On save/export, this connection's grant URLs are rewritten to stable `dshgl://workspace/<relative>` placeholders and re-granted on open/restore (including snapshot restore).
- Restricted SQL only over inline GeoJSON properties (no eval/writes; JOIN nested loops capped at 2,000,000 row pairs). `setFilter` expressions are structurally validated against a MapLibre boolean operator allowlist, not fully type-checked/compiled by the plugin.
- `geolibre_render width/height` resamples in the browser (64–8000 px). `timeoutMs` (1–300000) aborts with `E_TIMEOUT`.
- Saves use same-directory temp file + fsync + atomic rename; overwrite requires `expectedDocRevision` and matching `expectedSavedHash`/recorded file hash; no silent overwrite on revision or disk conflicts.
- `docRevision` is a content-change counter seeded at 1 on open/reload/new; it resets on project open/new and on Host reload. `viewHash` covers center/zoom/bearing/pitch (not bbox/selection/highlight).
- **Startup settlement**: for an unbound sample (no `projectPath`), GeoLibre auto-presentation/first-frame normalization changes to the document or camera are adopted into the initial clean baseline during the first 10 seconds if there is no undo history or preview. A project opened from a workspace file is not settled this way. See limitations below.
- Audit and snapshots persist as JSONL/JSON under `dataDir`; audit is bounded per read (last 200 per project), snapshots per `history.maxSnapshots`. They are plugin-owned, not DSH session events. Early unbound audit entries stay in `unbound.jsonl` after opening a project.
- Preview/discard/undo/snapshot restore reload the whole project via GeoLibre `loadProject`; native selection and GeoLibre's own undo stack are reset. Undo stack is per tab connection (not across reloads); cross-reload rollback uses persisted snapshots.
- **Not implemented**: M3 native-assistant mode/writer lock `E_WRITER_LOCKED`, `geolibre_ai` delegation, `geolibre-workbench` skill, native-ai audit events; full MapLibre expression type checker; UI modal focus trap and full screen-reader pass; full SQL dialect (no subqueries/UNION/window functions).
- Known untested edges are listed in `docs/spikes/m2-progress.md` (e.g. `permissions.read=false`, ticket expiry clicks, snapshot rotation, keyboard walk of new M2 controls).
- Not affiliated with GeoLibre or DeepSeek Harness; GeoLibre is MIT-licensed and installed separately.

## Development

Repo: `https://github.com/znlgis/dsh-gis-geolibre`. The repository root **is** the plugin package:

- `index.js` – Host plugin (loopback GeoLibre origin, SSE request channel to the tab, tools, routes, M2 control plane, snapshots/audit storage).
- `client.js` – DSH client plugin (sidebar tab, composer button, map toolview, M2 preview/confirmation/snapshots/audit UI, save ticket flow, class-aware legend overlay).
- `m2.js` – pure declarative change model, validation, diff and fingerprints.
- `sql.js` – read-only SQL subset.
- `tests/m2.test.mjs` – Node test suite (`npm test`).
- `docs/protocol/geolibre-workbench-v1.md` – implemented GWB v1.0 semantics; `docs/spikes/m2-progress.md` – acceptance evidence and limits; `docs/spikes/m1-progress.md` – earlier M1 notes.
- `fixtures/population-density.geolibre` – saved population-density choropleth demo fixture; `docs/evidence/` – exported map/data/project evidence.

License: MIT (see `LICENSE`).
