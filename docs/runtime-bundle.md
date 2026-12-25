# Bundled GeoLibre runtime

The plugin ships a ready-to-run GeoLibre build in `runtime/geolibre/`. Installing
`@dsh-gis/dsh-gis-geolibre` is enough: there is no separate GeoLibre checkout, no
build step on the user's machine and no `runtimeDir` to configure. The Host serves
`runtime/geolibre/` on its own loopback origin. Upgrading GeoLibre means releasing
a new plugin version with a newer bundled runtime.

## What is bundled

| Item | Value |
| --- | --- |
| Upstream project | <https://github.com/opengeos/GeoLibre> (MIT) |
| Upstream stable tag | `v3.15.0` (the latest GitHub release at bundle time) |
| Upstream commit | `b8dc9cc8f33504d37759657f2bf3c30d2475a1fc` |
| Build | embed-mode web build (`GEOLIBRE_EMBED=1`, `GEOLIBRE_PGLITE_CDN=1`), copied from `apps/geolibre-desktop/dist-dsh` |
| Patches | `docs/patches/geolibre-0001-embed-origin-dsh-desktop.patch`, `docs/patches/geolibre-0002-assistant-embed-bridge.patch` (both rebased on `v3.15.0`) |
| Provenance | `runtime/build-info.json` |
| License | `runtime/LICENSE-GeoLibre.txt` (upstream MIT, Copyright (c) 2026 Qiusheng Wu) |

`0001` admits the `dsh-app://app` embed origin (DSH Desktop's page origin) and
keeps custom-scheme origins out of `postMessage` targets: browsers reject
`dsh-app://app` as a `targetOrigin`, which in upstream v3.15.0 aborted the whole
outbound event batch (including v2 `ack`s) whenever both an HTTP origin and
`dsh-app://app` were allowlisted. `isPostMessageTarget` distinguishes HTTP(S)
origins from custom schemes and never passes a custom scheme to `postMessage`.
An allowlist that contains **any** custom-scheme host (the DSH Desktop case:
`http://127.0.0.1:<dsh port>` **and** `dsh-app://app`) falls back to the `"*"`
target as a whole: filtering the custom scheme would leave only the HTTP entry
and DSH Desktop's real parent (`window.parent`, `dsh-app://app`) would never
receive the v1/v2 `ready` or `ack` events — the workbench stayed on "GeoLibre
加载中…" even though GeoLibre itself had loaded. The target is still only
`window.parent` (which was allowlisted as a sender), never an arbitrary window.
`0002` is the M3 assistant state bridge. Both were re-based from the older M0/M3
snapshots to the v3.15.0 source (the original context no longer applied).

The embed-mode build is used instead of the standalone PWA build so the iframe
does not register a service worker (which would cache assets under the plugin's
ephemeral loopback origin and fight plugin upgrades). Embed mode also strips
upstream's own egress credentials. The default `GEOLIBRE_APP_BASE=/` is kept
because the Host serves the build at the origin root.

Not bundled: the optional JupyterLite site for the Notebook panel (it needs the
`jupyter lite` CLI and Python build dependencies; `npm run build` only warns and
skips it when the CLI is absent). That panel reports itself unavailable; the map,
layers, SQL workspace, processing tools, project save/export, the embed API and the
native-assistant bridge do not depend on it.

## Updating to a newer GeoLibre stable release

1. Check the latest stable tag (the current one is pinned in `runtime/build-info.json`):

   ```sh
   git -C <GeoLibre checkout> fetch --tags
   git -C <GeoLibre checkout> describe --tags --abbrev=0
   ```

   Use a release tag, not a `main` commit; when the user asks for the newest stable
   version, a development snapshot is not that. Do not fetch build content from the
   network at plugin runtime — the runtime is inside the package.

2. Create a detached worktree at the tag so the user's GeoLibre checkout is untouched:

   ```sh
   git -C D:/self/code/GeoLibre worktree add D:/self/code/GeoLibre-v3.15.0 v3.15.0
   cd D:/self/code/GeoLibre-v3.15.0
   ```

   Node is pinned by upstream's `.nvmrc` (`22`); GeoLibre declares `node >=22.19`.
   `npm ci` needs the official npm registry in some environments (the npmmirror
   mirror was missing `maplibre-gl-components@0.33.2` during this build).

   ```sh
   npm ci --registry=https://registry.npmjs.org/
   ```

3. Apply the two patches and adapt them if upstream moved the context. Regenerate
   the patch files from the worktree diff (keep LF line endings) if you had to
   adapt them:

   ```sh
   git apply D:/self/code/dsh-gis-geolibre/docs/patches/geolibre-0001-embed-origin-dsh-desktop.patch
   git apply D:/self/code/dsh-gis-geolibre/docs/patches/geolibre-0002-assistant-embed-bridge.patch
   ```

4. Build the embed-mode dist:

   ```sh
   GEOLIBRE_EMBED=1 GEOLIBRE_PGLITE_CDN=1 npm run build -w geolibre-desktop -- --outDir dist-dsh
   ```

   In PowerShell set `$env:GEOLIBRE_EMBED='1'; $env:GEOLIBRE_PGLITE_CDN='1'` first.
   The `prebuild` hook also builds `@geolibre/embed` and tries the optional
   JupyterLite site (skipped with a warning when its CLI is missing).

5. Replace `runtime/geolibre/` with the new `apps/geolibre-desktop/dist-dsh/`
   (remove the old directory first so stale hashed assets cannot linger), update
   `runtime/build-info.json` and copy the upstream `LICENSE` over
   `runtime/LICENSE-GeoLibre.txt` if it changed.

6. Update the pinned version in `tests/package.test.mjs`, run `npm test` and
   `npm pack --dry-run`, and smoke-test the workbench against the real GeoLibre
   iframe (the suite's scripted tab does not load GeoLibre's JavaScript).

## Overriding for development

`config.runtimeDir` is optional and exists only for development against an external
GeoLibre build (for example a Vite `dist` from a checkout). Unset or empty uses the
bundled runtime. An invalid override yields a 503 whose message says to remove the
`runtimeDir` override or fix it; the bundled default is unaffected. External builds
must include both patches above for the M3 native-assistant bridge.

## Verification

- `tests/host-m1.test.mjs` — a fresh Host (no `runtimeDir`) reports
  `runtimePresent: true`, `runtimeSource: 'bundled'`, serves the real `index.html`
  and its built JS assets with CSP; empty `runtimeDir` falls back to bundled; a bad
  override returns 503 without the old "runtimeDir is not configured" advice.
- `scripts/real-runtime-smoke.mjs` — manual real-browser smoke (Playwright +
  Edge; not part of `npm test`). It loads the bundled runtime in an iframe from an
  allowlisted loopback parent, waits for GeoLibre v3.15.0's v1/v2 `ready`, loads
  the Host's sample project through the v2 `loadProject` call, checks `listLayers`,
  opens/closes the native-assistant bridge, and can load a story-free variant
  (`--plain-map`) and save a screenshot. Run:
  `$env:PLAYWRIGHT_MODULE='<GeoLibre checkout>/node_modules/playwright';
  node scripts/real-runtime-smoke.mjs --plain-map --screenshot
  docs/evidence/geolibre-3.15.0-real-runtime.png`
  (screenshot in `docs/evidence/`).
- `tests/package.test.mjs` — the runtime is in `files`, `index.html` and JS assets
  exist, and `runtime/build-info.json` records the v3.15.0 provenance.
- `tests/host-m2.test.mjs`, `tests/regressions.test.mjs` — runtime path traversal,
  symlink/junction escape rejection and Range/HEAD behaviour remain covered with
  explicit `runtimeDir` overrides.
- Live DSH Desktop install (v0.0.8, profile upgraded from the 0.0.7 tarball to
  this local checkout via `plugin_manager` remove_bundle + install_bundle): with
  no `geolibre-workbench` config entry at all, the GeoLibre workbench tab opened
  the bundled runtime (`runtimeSource:'bundled'`,
  `runtimeDir: <profile>/node_modules/@dsh-gis/dsh-gis-geolibre/runtime/geolibre`),
  `geolibre_probe` returned `ok:true` with the sample `cities` layer and a
  screenshot, `geolibre_status` reported `assistant.supported:true` (patch 0002)
  and `docRevision:1 / savedRevision:1`, and the tab no longer showed the old
  "GeoLibre 构建目录为空" hint. Screenshot:
  `docs/evidence/geolibre-3.15.0-dsh-workbench-live.webp`.
- **DSH Desktop (`dsh-app://app`) broadcast fix, verified live.** The desktop
  page's origin is `dsh-app://app`; the iframe's `event.origin` is its own
  loopback origin (`http://127.0.0.1:<port>`). The Host's deployment policy
  allowlists both the DSH HTTP origin and `dsh-app://app`. After an earlier fix
  that only removed the invalid `dsh-app://app` entry from the broadcast target
  list, an actual DSH Desktop restart still showed "GeoLibre 加载中…" forever:
  GeoLibre had loaded (canvas + UI present) but the v1/v2 `ready` events went to
  the HTTP origin entry only, not to the real `window.parent` (`dsh-app://app`),
  so `geolibre_status` stayed `E_NOT_CONNECTED` (and `assistant-state` POSTs
  arrived with a stale client id, 409). Fix: when ANY allowlisted host is a
  custom-scheme origin, the whole broadcast target list degrades to `"*"`
  (`embedEventTargets` in `embed-api.ts` and `broadcastTargets` in
  `embedHost.ts`); pure-HTTP allowlists keep exact origins. After rebuilding
  `runtime/geolibre` and reloading the DSH page, `data-geolibre-status` reached
  `connected`, the status bar showed the green **已连接 DSH**, `geolibre_status`
  returned `ok:true` with `cities`, `assistant.supported:true`, and
  `geolibre_probe` returned `ok:true` with a 1063×914 screenshot. This was
  re-checked 5 s later (still connected).
- **DSH Desktop client hot-reload caveat (operational).** `client.js` is served
  from a hashed plugin bundle URL (`plugins/??...client.js,rev=<hash>`). Editing
  `client.js` in place while DSH Desktop is running made the open page keep the
  old `rev` URL, which then 404s (the bundle logs "skipped after an earlier
  failure" and the tab stops working); reloading the page did not refresh the
  rev. A full DSH Desktop restart fixes it. Runtime-only changes
  (`runtime/geolibre/**`) do not change the rev; reloading the DSH page reloads
  the iframe with the new hashed assets. Keep this in mind when validating
  client.js changes live — restart DSH Desktop rather than hot-editing it.
- Known limit observed live: with DSH's display scaling, `geolibre_probe` /
  `geolibre_render` PNGs are captured at the map canvas's backing-store size
  (e.g. 1063×914) while the on-screen iframe is scaled by CSS, so the exported
  image can show white margins around a small globe even though the live
  workbench fills its panel. This is an upstream capture-size behaviour in
  GeoLibre 3.15.0, not a runtime loading failure.
