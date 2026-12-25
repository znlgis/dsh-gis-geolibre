# @dsh-gis/dsh-gis-geolibre

GeoLibre map workbench for [DeepSeek Harness](https://github.com/deepseek-ai) (DSH): a right-sidebar panel that embeds a locally hosted [GeoLibre](https://github.com/opengeos/GeoLibre) desktop build, plus DSH tools that read and drive the same live map.

> Status: **developer preview (M1, "visible")**. Read, query, render, import, save and hand off work; destructive editing (M2) is out of scope.

## Requirements

- DSH Desktop **0.3.0-rc.5** or a compatible 0.3.0 release (`engines.dsh` = `^0.3.0-rc.5`).
- A **GeoLibre desktop build directory** (the folder containing `index.html`, typically `apps/geolibre-desktop/dist` from a GeoLibre source checkout built with Vite). The plugin serves these files on a loopback origin; it does not bundle GeoLibre itself.
- A Chromium-based DSH Desktop (the workbench runs in a cross-origin iframe).
- Node built-ins only — no npm dependencies, no build step.

## Install

From the DSH Plugin Manager, install the bundle in one of these ways:

- **npm**: add the package name `@dsh-gis/dsh-gis-geolibre`.
- **GitHub release tarball**: paste the tag URL (the repository root is the DSH bundle; the plugin code lives in `packages/geolibre-workbench/`):
  `https://github.com/znlgis/dsh-gis-geolibre/archive/refs/tags/v0.0.2.tar.gz`
- **Local checkout**: install the **repository root** directory with `install_bundle` / **Add plugin** (not the `packages/geolibre-workbench` subdirectory — it has no root bundle manifest of its own).

Both the root and `packages/geolibre-workbench/package.json` carry the version; bump both together.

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
```

| Config | Meaning |
| --- | --- |
| `runtimeDir` | Absolute path to the GeoLibre build (has `index.html`). Empty ⇒ panel shows a hint. |
| `workspaceRoots` | Absolute directories the plugin may read/write (`open`, `save`, `import`, `new`). Empty ⇒ file tools return `E_PERMISSION`. |
| `requestTimeoutMs` | Default client-call timeout (30000). |
| `projectFile` | Optional first sample project (defaults to the bundled `fixtures/sample.geolibre`). |
| `dshOrigin` | Optional override; normally derived from the running DSH web server. |

The plugin exports no `Config` schema; `cordis.patch.yml` / profile config is the source of truth.

Open the workbench from the **GeoLibre 地图** button in the composer dock, or from the right-sidebar guide.

## Tools

| Tool | What it does |
| --- | --- |
| `geolibre_probe` | M0 health probe: layers, viewport, renderer, screenshot. |
| `geolibre_status` | Layers, viewport, project name/path and revision state (`docRevision`, `savedRevision`, `viewHash`, `dirty`). |
| `geolibre_view` | Camera (`center`/`zoom`/`bearing`/`pitch` or `bbox`) and feature highlight/clear. |
| `geolibre_render` | PNG screenshot of the viewport or a `bbox` (the view is restored), optional `width`/`height` resampling, `includeLegend`, `timeoutMs` deadline. Returns a clickable map card. |
| `geolibre_query` | `summary` / `schema`, or a restricted read-only SQL subset: expressions, scalar functions, `WHERE`, `GROUP BY`, `HAVING`, `DISTINCT`, `INNER/LEFT JOIN ... ON`, `ORDER BY`, `LIMIT` (≤ 50) / `OFFSET`. No subqueries or writes. |
| `geolibre_project` | `open`, `reload`, `import`, `new` (never overwrites); `save` is gated by the UI. |

All tools are per-session: they only see a workbench connected to the calling session's id; with no open tab they return `E_NOT_CONNECTED`.

## Workbench UI

- Top bar: connection state, layer count, project name, **Send to DSH**, **Save**, **Activity**.
- **Send to DSH** previews a bounded context pack (project, stateSeq, visible layers, viewport, selection ≤ 20 feature ids; ≤ 4000 chars) and, after you confirm, appends it to the current DSH session as a user message via `agent.inject` (no auto-wake).
- **Save** is an explicit user action. It captures the current `docRevision` → asks for confirmation → sends `expectedDocRevision`. If the document changed meanwhile it shows a **Save conflict** dialog: *Overwrite with latest* / *Cancel*. `geolibre_project save` from a model only returns `E_CONFIRMATION_REQUIRED`.
- **Activity** shows the last 100 audited actions of this session (in-memory only, cleared on host reload).
- `open`/`reload`/`new` refuse to discard unsaved changes (`E_UNSAVED_CHANGES`) unless `force: true` is passed.
- The panel follows DSH locale (zh/en) and the DSH light/dark color scheme via the GeoLibre `?locale=`/`?theme=` query parameters; switching either reloads the workbench iframe and the project.
- The tab is registered with `keepMounted: true`, so its connection survives a session switch.

## Security & limits

- The GeoLibre iframe is served from its own loopback HTTP origin; the DSH-hosted routes (`/geolibre-m1/*`, config, status) require DSH authentication.
- File access is confined to `workspaceRoots`. Data URLs handed to GeoLibre are short-lived grants (`/r/<grantId>/<name>`, 15 min, Range supported); when a project is saved, grant URLs are rewritten to stable `dshgl://workspace/<relative>` placeholders and re-granted on open.
- Only a restricted SQL subset runs over inline GeoJSON properties (no `eval`, no writes). `JOIN` uses nested loops (2,000,000 row-pair cap).
- `geolibre_render width/height` resamples the PNG in the browser (64–8000 px). `timeoutMs` (1–300000) aborts the in-flight call with `E_TIMEOUT`.
- `docRevision` is a content-hash-change counter, not a persistent id; it resets to 1 on project open/new and after a host reload.
- Audit log is in memory.
- Keyboard: Tab reaches all shell controls; the Activity panel restores focus on close. A modal focus trap and a full screen-reader pass were not done.
- Theme/locale on the GeoLibre side rely on the `?theme=`/`?locale=` overrides (GeoLibre's own i18n); a few deep strings in the DSH shell remain Chinese-only.
- Not implemented: undo/redo, arbitrary editing/style changes (M2), a full SQL dialect (GROUP BY/JOIN are there; no subqueries/UNION/window functions), focus trap.
- Not affiliated with GeoLibre or DeepSeek Harness; GeoLibre is MIT-licensed and installed separately.

## Development

Repo: `https://github.com/znlgis/dsh-gis-geolibre`. Package sources live in `packages/geolibre-workbench`:

- `index.js` – Host plugin (loopback GeoLibre origin, SSE request channel to the tab, tools, routes).
- `client.js` – DSH client plugin (sidebar tab, composer button, map toolview, save/handoff/audit UI).
- `sql.js` – read-only SQL subset.
- `cordis.patch.yml`, `locale/`, `icon.svg`, `fixtures/sample.geolibre`.
- Progress notes and protocol: `docs/spikes/m1-progress.md`, `docs/protocol/geolibre-workbench-v1.md`.

License: MIT (see `LICENSE`).
