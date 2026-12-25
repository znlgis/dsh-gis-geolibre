const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["assets/dist-BKOFins-.js","assets/maplibre-geoagent-B3yvcPY8.js","assets/maplibre-Df_Q-S_U.js","assets/rolldown-runtime-5tRUasCf.js","assets/preload-helper-DCCMlpyX.js","assets/dist-A_c7kyEy.js","assets/maplibre-earth-engine-D1lyWGqT.js","assets/browser-CFnN8bBX.js","assets/earth-engine-browser-Cf5RlW99.js"])))=>i.map(i=>d[i]);
import { o as __toESM } from "./rolldown-runtime-5tRUasCf.js";
import { D as GEOAGENT_PLUGIN_ID, a as builtInPluginProperties } from "./builtin-plugin-metadata-DcqIjabc.js";
import { r as pluginDisplayTitle, t as createPluginTranslator } from "./plugin-i18n-CgaB8Q8N.js";
import { n as unmountMapControlFromPanel, t as mountMapControlInPanel } from "./dockable-map-control-nBDoPmXx.js";
import { i as DRAPE_AS_VECTOR_TILES, r as DEFAULT_LAYER_STYLE } from "./style-a9OJz1SU.js";
import { i as useAppStore } from "./store-DOYvlP9p.js";
import { a as closeTauriOauthPopups, c as installEarthEngineFunctionInfoFallback, d as oauthClientIdValue, f as preloadEarthEngineAuthLibrary, i as clearEarthEngineFunctionInfo, l as isEarthEngineAvailable, m as shouldUseTauriEarthEngineOAuth, n as authenticateEarthEngine$1, o as errorMessage, p as projectValue$1, r as captureEarthEngineFunctionInfo, s as importMetaEnv } from "./earth-engine-auth-BB2_5MI_.js";
import { xt as maplibre_gl_exports } from "./maplibre-Df_Q-S_U.js";
import { t as createCesiumDomMarker } from "./cesium-dom-marker-CYDnNbst.js";
import { t as createMapPopup } from "./map-popup-BSaBVEHF.js";
import { n as getStyleMap, t as getControlMap } from "./style-map-BFnnvTBE.js";
import { t as __vitePreload } from "./preload-helper-DCCMlpyX.js";
// ../../packages/plugins/src/plugins/geoagent-layer-sync.ts
var GEOAGENT_SOURCE_KIND = "geoagent-overlay";
var NATIVE_OPACITY_PROPERTIES = {
	background: ["background-opacity"],
	circle: ["circle-opacity"],
	fill: ["fill-opacity"],
	"fill-extrusion": ["fill-extrusion-opacity"],
	heatmap: ["heatmap-opacity"],
	line: ["line-opacity"],
	raster: ["raster-opacity"],
	symbol: ["icon-opacity", "text-opacity"]
};
var syncedTools = null;
var storeUnsubscribe = null;
var syncingOverlaysToStore = false;
var lastSyncedSourceData = /* @__PURE__ */ new Map();
function geoAgentStoreLayerId(overlayName) {
	return `geoagent:${overlayName}`;
}
function isGeoAgentStoreLayer(layer) {
	return layer.metadata.sourceKind === GEOAGENT_SOURCE_KIND && layer.metadata.externalNativeLayer === true;
}
function geoAgentOverlayName(layer) {
	return typeof layer.metadata.geoAgentOverlayName === "string" ? layer.metadata.geoAgentOverlayName : layer.name;
}
/**
* Overlays the GeoAgent tools track that should appear in GeoLibre's layer
* panel. Markers carry no style layers and internal records ("__terrain",
* "__sky") are map state rather than layers, so both are excluded.
*/
function isSyncableOverlay(overlay) {
	return overlay.kind !== "marker" && !overlay.name.startsWith("__") && overlay.layerIds.length > 0;
}
function createGeoAgentStoreLayer(overlay, map, reusedGeoJson) {
	const sourceId = overlay.sourceIds[0] ? { sourceId: overlay.sourceIds[0] } : {};
	const base = {
		id: geoAgentStoreLayerId(overlay.name),
		name: overlay.name,
		type: "raster",
		source: {
			type: "raster",
			...sourceId,
			...overlay.url ? { tiles: [overlay.url] } : {},
			...overlay.attribution ? { attribution: overlay.attribution } : {}
		},
		visible: true,
		opacity: 1,
		style: { ...DEFAULT_LAYER_STYLE },
		metadata: {
			externalNativeLayer: true,
			geoAgentOverlayKind: overlay.kind,
			geoAgentOverlayName: overlay.name,
			nativeLayerIds: [...overlay.layerIds],
			...sourceId,
			sourceIds: [...overlay.sourceIds],
			sourceKind: GEOAGENT_SOURCE_KIND
		},
		sourcePath: overlay.url ?? overlay.name
	};
	if (overlay.kind === "geojson") {
		const sourceSpec = overlay.data || reusedGeoJson !== void 0 ? void 0 : readOverlaySourceSpec(overlay, map);
		const geojson = reusedGeoJson ?? extractFeatureCollection(overlay.data) ?? extractFeatureCollection(sourceSpec?.data);
		return {
			...base,
			type: "geojson",
			source: {
				type: "geojson",
				...sourceId,
				...overlay.url ? { url: overlay.url } : {}
			},
			...geojson ? { geojson } : {},
			style: geoJsonOverlayStyle(overlay.style ?? {})
		};
	}
	if (overlay.kind === "native") {
		const customLayerType = overlay.layerSpecs?.[0]?.layer.type ?? "custom";
		const opacity = nativeOverlayOpacity(overlay);
		const sourceSpec = readOverlaySourceSpec(overlay, map);
		if (sourceSpec?.type === "image") {
			const url = stringValue(sourceSpec.url);
			const coordinates = parseImageCoordinates(sourceSpec.coordinates);
			if (url && coordinates) return {
				...base,
				type: "image",
				source: {
					type: "image",
					...sourceId,
					url,
					coordinates
				},
				opacity,
				metadata: {
					...base.metadata,
					customLayerType,
					identifiable: false
				},
				sourcePath: url
			};
		}
		if (sourceSpec?.type === "geojson") {
			if (sourceSpec.cluster === true) {
				const geojson = extractFeatureCollection(sourceSpec.data);
				const url = typeof sourceSpec.data === "string" ? stringValue(sourceSpec.data) : void 0;
				return {
					...base,
					type: "geojson",
					source: {
						type: "geojson",
						...sourceId,
						...url ? { url } : {}
					},
					...geojson ? { geojson } : {},
					opacity,
					style: clusterOverlayStyle(overlay, sourceSpec),
					metadata: {
						...base.metadata,
						customLayerType,
						identifiable: false
					},
					...url ? { sourcePath: url } : {}
				};
			}
			return {
				...base,
				opacity,
				metadata: {
					...base.metadata,
					customLayerType,
					identifiable: false,
					renderViaControlOverlay: true
				}
			};
		}
		if (sourceSpec?.type === "vector") {
			const url = stringValue(sourceSpec.url);
			const tiles = stringArray(sourceSpec.tiles);
			if (url || tiles?.length) {
				const sourceLayers = distinctSourceLayers(overlay);
				const minzoom = numberValue(sourceSpec.minzoom);
				const maxzoom = numberValue(sourceSpec.maxzoom);
				return {
					...base,
					type: "vector-tiles",
					source: {
						type: "vector",
						...sourceId,
						...url ? { url } : {},
						...tiles?.length ? { tiles } : {},
						...sourceLayers.length === 1 ? { sourceLayer: sourceLayers[0] } : sourceLayers.length > 1 ? { sourceLayers } : {},
						...minzoom !== void 0 ? { minzoom } : {},
						...maxzoom !== void 0 ? { maxzoom } : {}
					},
					opacity,
					style: vectorNativeOverlayStyle(overlay),
					metadata: {
						...base.metadata,
						customLayerType,
						identifiable: false,
						[DRAPE_AS_VECTOR_TILES]: true
					},
					sourcePath: url ?? tiles?.[0] ?? overlay.name
				};
			}
		}
		return {
			...base,
			opacity,
			metadata: {
				...base.metadata,
				customLayerType,
				identifiable: false
			}
		};
	}
	return {
		...base,
		opacity: rasterOverlayOpacity(overlay),
		metadata: {
			...base.metadata,
			identifiable: false,
			tileType: "raster",
			...overlay.url ? { tileUrl: overlay.url } : {},
			...overlay.attribution ? { attribution: overlay.attribution } : {}
		}
	};
}
/**
* Diff the GeoAgent tools' overlay registry into the app store so the layer
* panel lists agent-added layers. Adds new overlays, drops store layers whose
* overlays are gone, and refreshes native ids when an overlay is re-added,
* while leaving user-editable fields (name, visibility, opacity, style)
* untouched on existing layers.
*/
function syncGeoAgentOverlaysToStore(overlays, map) {
	if (!overlays) return;
	const activeMap = map ?? syncedTools?.map;
	const syncable = Array.from(overlays.values()).filter(isSyncableOverlay);
	const syncableIds = new Set(syncable.map((overlay) => geoAgentStoreLayerId(overlay.name)));
	syncingOverlaysToStore = true;
	try {
		for (const storeLayer of useAppStore.getState().layers) {
			if (!isGeoAgentStoreLayer(storeLayer)) continue;
			if (!syncableIds.has(storeLayer.id)) {
				lastSyncedSourceData.delete(storeLayer.id);
				useAppStore.getState().removeLayer(storeLayer.id);
			}
		}
		for (const overlay of syncable) {
			const layerId = geoAgentStoreLayerId(overlay.name);
			const existing = useAppStore.getState().layers.find((current) => current.id === layerId);
			const primarySourceId = overlayPrimarySourceId(overlay);
			const liveDataRef = overlay.data === void 0 ? readLiveSourceDataRef(primarySourceId, activeMap) : void 0;
			const cachedSource = lastSyncedSourceData.get(layerId);
			const sourceRefUnchanged = Boolean(existing && primarySourceId && liveDataRef !== void 0 && cachedSource && cachedSource.sourceId === primarySourceId && cachedSource.rawRef === liveDataRef && existing.geojson === cachedSource.geojson);
			const layer = createGeoAgentStoreLayer(overlay, activeMap, overlay.kind === "geojson" && sourceRefUnchanged ? existing?.geojson : void 0);
			if (!existing) {
				if (overlay.data === void 0 && primarySourceId && liveDataRef !== void 0) lastSyncedSourceData.set(layer.id, {
					sourceId: primarySourceId,
					rawRef: liveDataRef,
					geojson: layer.geojson
				});
				else lastSyncedSourceData.delete(layer.id);
				const selectedLayerId = useAppStore.getState().selectedLayerId;
				useAppStore.getState().addLayer(layer);
				if (useAppStore.getState().selectedLayerId !== selectedLayerId) useAppStore.setState({ selectedLayerId });
				continue;
			}
			const typeChanged = existing.type !== layer.type;
			const clusterStyleChanged = overlay.kind === "native" && layer.style.pointRenderer === "cluster" && (existing.style.pointRenderer !== layer.style.pointRenderer || existing.style.clusterRadius !== layer.style.clusterRadius || existing.style.clusterMaxZoom !== layer.style.clusterMaxZoom);
			const geojsonChanged = overlay.data !== void 0 ? !sameDirectGeoJson(existing.geojson, layer.geojson, overlay.data) : sourceRefUnchanged ? false : !geojsonEqual(existing.geojson, layer.geojson);
			if (overlay.data === void 0 && primarySourceId && liveDataRef !== void 0) lastSyncedSourceData.set(layer.id, {
				sourceId: primarySourceId,
				rawRef: liveDataRef,
				geojson: geojsonChanged ? layer.geojson : existing.geojson
			});
			else lastSyncedSourceData.delete(layer.id);
			if (typeChanged || clusterStyleChanged || JSON.stringify(existing.metadata.nativeLayerIds) !== JSON.stringify(layer.metadata.nativeLayerIds) || JSON.stringify(existing.metadata.sourceIds) !== JSON.stringify(layer.metadata.sourceIds) || JSON.stringify(existing.source) !== JSON.stringify(layer.source) || existing.metadata.tileUrl !== layer.metadata.tileUrl || existing.metadata.customLayerType !== layer.metadata.customLayerType || existing.metadata.renderViaControlOverlay !== layer.metadata.renderViaControlOverlay || existing.metadata["drapeAsVectorTiles"] !== layer.metadata["drapeAsVectorTiles"] || existing.sourcePath !== layer.sourcePath || geojsonChanged) useAppStore.getState().updateLayer(layer.id, {
				geojson: geojsonChanged ? layer.geojson : existing.geojson,
				metadata: layer.metadata,
				source: layer.source,
				sourcePath: layer.sourcePath,
				type: layer.type,
				...typeChanged ? { style: layer.style } : clusterStyleChanged ? { style: {
					...existing.style,
					pointRenderer: layer.style.pointRenderer,
					clusterRadius: layer.style.clusterRadius,
					clusterMaxZoom: layer.style.clusterMaxZoom
				} } : {}
			});
		}
	} finally {
		syncingOverlaysToStore = false;
	}
}
/**
* Propagate agent-triggered `set_layer_visibility` / `set_layer_opacity` tool
* calls onto the mirrored store layer so store-rendered layers (Cesium
* `gee`, `raster`, `basemap`, `geojson`, `image`, draped `vector-tiles`) and
* the Layers panel reflect the change immediately without echoing back to
* GeoAgent.
*/
function syncGeoAgentCommandLayerState(command, args) {
	const name = stringValue(args.name);
	if (!name) return false;
	const target = findStoreLayerForGeoAgentCommand(useAppStore.getState().layers, name);
	if (!target) return false;
	syncingOverlaysToStore = true;
	try {
		if (command === "set_layer_visibility") {
			const visible = Boolean(args.visible);
			if (target.visible !== visible) useAppStore.getState().updateLayer(target.id, { visible });
			return true;
		}
		const rawOpacity = numberValue(args.opacity);
		if (rawOpacity === void 0) return false;
		const opacity = clamp01(rawOpacity);
		if (target.opacity !== opacity) useAppStore.getState().updateLayer(target.id, { opacity });
		return true;
	} finally {
		syncingOverlaysToStore = false;
	}
}
function findStoreLayerForGeoAgentCommand(layers, name) {
	const exactGeoAgentId = geoAgentStoreLayerId(name);
	return layers.find((layer) => layer.id === exactGeoAgentId) ?? layers.find((layer) => isGeoAgentStoreLayer(layer) && Array.isArray(layer.metadata.nativeLayerIds) && layer.metadata.nativeLayerIds.includes(name)) ?? layers.find((layer) => layer.id === name || Array.isArray(layer.metadata.nativeLayerIds) && layer.metadata.nativeLayerIds.includes(name));
}
/**
* Remove every GeoAgent-registered layer from the store. Used when the plugin
* deactivates, after the control's teardown has already cleared the overlays
* from the map.
*/
function removeGeoAgentStoreLayers() {
	lastSyncedSourceData.clear();
	syncingOverlaysToStore = true;
	try {
		for (const layer of useAppStore.getState().layers) if (isGeoAgentStoreLayer(layer)) useAppStore.getState().removeLayer(layer.id);
	} finally {
		syncingOverlaysToStore = false;
	}
}
/**
* Watch the store for panel-side changes to GeoAgent layers. Removing a layer
* in the panel drops GeoAgent's overlay record (the native layers and sources
* are already torn down by removeLayerFromMap), so the overlay is not
* resurrected on the agent's next basemap change and list_layers stays
* accurate. Custom native layers (clusters, choropleths, 3D buildings) skip
* the generic visibility/paint sync in layer-sync, so visibility and opacity
* are applied here directly.
*
* Subscribes once; later calls just point the sync at the latest tools
* instance (the control recreates tools on every onAdd).
*/
function wireGeoAgentStoreSync(tools) {
	syncedTools = tools;
	storeUnsubscribe ??= useAppStore.subscribe((state, previous) => {
		const activeTools = syncedTools;
		if (!activeTools || syncingOverlaysToStore || state.layers === previous.layers) return;
		if (!previous.layers.some(isGeoAgentStoreLayer)) return;
		const currentById = new Map(state.layers.map((layer) => [layer.id, layer]));
		for (const layer of previous.layers) {
			if (!isGeoAgentStoreLayer(layer)) continue;
			const current = currentById.get(layer.id);
			if (!current) {
				activeTools.removeOverlay?.(geoAgentOverlayName(layer));
				continue;
			}
			if (typeof current.metadata.customLayerType === "string") applyGeoAgentCustomLayerState(activeTools.map, current, {
				opacity: current.opacity !== layer.opacity,
				visibility: current.visible !== layer.visible
			});
		}
	});
}
function unwireGeoAgentStoreSync() {
	storeUnsubscribe?.();
	storeUnsubscribe = null;
	syncedTools = null;
	lastSyncedSourceData.clear();
}
function applyGeoAgentCustomLayerState(map, layer, changed) {
	if (!map || !changed.opacity && !changed.visibility) return;
	const nativeLayerIds = Array.isArray(layer.metadata.nativeLayerIds) ? layer.metadata.nativeLayerIds : [];
	for (const nativeLayerId of nativeLayerIds) {
		if (typeof nativeLayerId !== "string") continue;
		const nativeLayer = map.getLayer(nativeLayerId);
		if (!nativeLayer) continue;
		if (changed.visibility) try {
			map.setLayoutProperty(nativeLayerId, "visibility", layer.visible ? "visible" : "none");
		} catch {}
		if (!changed.opacity) continue;
		for (const property of NATIVE_OPACITY_PROPERTIES[nativeLayer.type] ?? []) try {
			map.setPaintProperty(nativeLayerId, property, layer.opacity);
		} catch {}
	}
}
function overlayPrimarySourceId(overlay) {
	return overlay.sourceIds[0] ?? stringValue(overlay.layerSpecs?.[0]?.layer.source);
}
function readLiveSourceDataRef(sourceId, map) {
	if (!sourceId) return void 0;
	const source = map?.getSource?.(sourceId);
	return source && "data" in source ? source.data : void 0;
}
function readOverlaySourceSpec(overlay, map) {
	const sourceId = overlayPrimarySourceId(overlay);
	if (!sourceId) return void 0;
	const serialized = map?.getSource?.(sourceId)?.serialize?.();
	if (isSourceSpecRecord(serialized)) return serialized;
	const fallback = overlay.sourceSpecs?.[sourceId];
	return isSourceSpecRecord(fallback) ? fallback : void 0;
}
function isSourceSpecRecord(value) {
	return Boolean(value) && typeof value === "object" && !Array.isArray(value) && typeof value.type === "string";
}
function parseImageCoordinates(value) {
	if (!Array.isArray(value) || value.length !== 4) return void 0;
	const corners = [];
	for (const entry of value) {
		if (!Array.isArray(entry) || entry.length < 2) return void 0;
		const lng = numberValue(entry[0]);
		const lat = numberValue(entry[1]);
		if (lng === void 0 || lat === void 0) return void 0;
		corners.push([lng, lat]);
	}
	return corners;
}
function distinctSourceLayers(overlay) {
	const seen = /* @__PURE__ */ new Set();
	for (const spec of overlay.layerSpecs ?? []) {
		const sourceLayer = stringValue(spec.layer["source-layer"]);
		if (sourceLayer) seen.add(sourceLayer);
	}
	return [...seen];
}
function clusterOverlayStyle(overlay, sourceSpec) {
	let fillColor = DEFAULT_LAYER_STYLE.fillColor;
	let circleRadius = DEFAULT_LAYER_STYLE.circleRadius;
	for (const spec of overlay.layerSpecs ?? []) {
		if (spec.layer.type !== "circle") continue;
		const paint = spec.layer.paint;
		const color = stringValue(paint?.["circle-color"]);
		const radius = numberValue(paint?.["circle-radius"]);
		if (color) fillColor = color;
		if (radius !== void 0) circleRadius = Math.max(0, radius);
	}
	return {
		...DEFAULT_LAYER_STYLE,
		fillColor,
		circleRadius,
		pointRenderer: "cluster",
		clusterRadius: Math.max(1, numberValue(sourceSpec.clusterRadius) ?? DEFAULT_LAYER_STYLE.clusterRadius),
		clusterMaxZoom: numberValue(sourceSpec.clusterMaxZoom) ?? DEFAULT_LAYER_STYLE.clusterMaxZoom
	};
}
function vectorNativeOverlayStyle(overlay) {
	let fillColor = DEFAULT_LAYER_STYLE.fillColor;
	let strokeColor = DEFAULT_LAYER_STYLE.strokeColor;
	for (const spec of overlay.layerSpecs ?? []) {
		const paint = spec.layer.paint;
		if (!paint) continue;
		const fill = stringValue(paint["fill-extrusion-color"]) ?? stringValue(paint["fill-color"]) ?? stringValue(paint["circle-color"]);
		const stroke = stringValue(paint["line-color"]);
		if (fill) fillColor = fill;
		if (stroke) strokeColor = stroke;
	}
	return {
		...DEFAULT_LAYER_STYLE,
		fillColor,
		strokeColor
	};
}
/**
* Map a GeoAgent geojson overlay style onto GeoLibre's LayerStyle using the
* same keys and defaults as geojsonLayerPaint in maplibre-gl-geoagent, so the
* store-driven repaint reproduces what the agent drew.
*/
function geoJsonOverlayStyle(style) {
	const color = stringValue(style.color) ?? stringValue(style["line-color"]) ?? "#1c7ed6";
	const fillColor = stringValue(style["fill-color"]) ?? stringValue(style.fillColor) ?? color;
	const strokeColor = stringValue(style["line-color"]) ?? stringValue(style.lineColor) ?? color;
	const fillOpacity = clamp01(numberValue(style.opacity) ?? numberValue(style["fill-opacity"]) ?? .35);
	return {
		...DEFAULT_LAYER_STYLE,
		fillColor,
		strokeColor,
		fillOpacity,
		strokeWidth: Math.max(0, numberValue(style["line-width"]) ?? numberValue(style.lineWidth) ?? 2),
		circleRadius: Math.max(0, numberValue(style["circle-radius"]) ?? numberValue(style.radius) ?? 6)
	};
}
function rasterOverlayOpacity(overlay) {
	return clamp01(numberValue(overlay.style?.opacity) ?? 1);
}
function nativeOverlayOpacity(overlay) {
	for (const spec of overlay.layerSpecs ?? []) for (const property of NATIVE_OPACITY_PROPERTIES[spec.layer.type] ?? []) {
		const opacity = numberValue(spec.layer.paint?.[property]);
		if (opacity !== void 0) return clamp01(opacity);
	}
	return 1;
}
function extractFeatureCollection(data) {
	if (!data || typeof data !== "object") return void 0;
	const record = data;
	if (record.type === "FeatureCollection" && Array.isArray(record.features)) return data;
	if (record.type === "Feature" && record.geometry && typeof record.geometry === "object") return {
		type: "FeatureCollection",
		features: [data]
	};
}
function sameDirectGeoJson(existing, next, rawData) {
	if (existing === next) return true;
	if (!existing || !next) return false;
	if (rawData.type === "Feature") return existing.features.length === 1 && next.features.length === 1 && existing.features[0] === rawData && next.features[0] === rawData;
	return false;
}
function geojsonEqual(a, b) {
	if (a === b) return true;
	if (!a || !b) return false;
	if (a.features.length !== b.features.length) return false;
	return JSON.stringify(a) === JSON.stringify(b);
}
function stringArray(value) {
	if (!Array.isArray(value)) return void 0;
	const items = value.map((entry) => stringValue(entry)).filter((entry) => entry !== void 0);
	return items.length > 0 ? items : void 0;
}
function stringValue(value) {
	if (typeof value !== "string") return void 0;
	return value.trim() || void 0;
}
function numberValue(value) {
	if (typeof value !== "number" && typeof value !== "string") return void 0;
	if (typeof value === "string" && !value.trim()) return void 0;
	const numeric = Number(value);
	return Number.isFinite(numeric) ? numeric : void 0;
}
function clamp01(value) {
	return Math.max(0, Math.min(1, value));
}
// ../../packages/plugins/src/plugins/geoagent-map-engine.ts
function normalizeLngLat(value) {
	if (Array.isArray(value)) return [Number(value[0]), Number(value[1])];
	const lng = "lng" in value ? value.lng : value.lon;
	return [Number(lng), Number(value.lat)];
}
function createGeoAgentPinElement(color) {
	const doc = globalThis.document;
	const el = doc.createElement("button");
	el.type = "button";
	el.className = "geolibre-cesium-geoagent-marker maplibregl-marker";
	el.setAttribute("aria-label", "Map marker");
	el.dataset.color = color;
	Object.assign(el.style, {
		display: "block",
		width: "24px",
		height: "24px",
		padding: "0",
		margin: "0",
		borderRadius: "50% 50% 50% 0",
		transform: "rotate(-45deg)",
		backgroundColor: color,
		border: "2px solid #ffffff",
		boxShadow: "0 2px 6px rgba(0, 0, 0, 0.35)",
		boxSizing: "border-box",
		cursor: "pointer",
		pointerEvents: "auto"
	});
	const dot = doc.createElement("span");
	dot.setAttribute("aria-hidden", "true");
	Object.assign(dot.style, {
		display: "block",
		width: "8px",
		height: "8px",
		borderRadius: "50%",
		backgroundColor: "#ffffff",
		margin: "6px auto 0"
	});
	el.appendChild(dot);
	return el;
}
/**
* MapLibre-shaped Popup backed by {@link createMapPopup} for the Cesium globe.
*
* MapLibre's own `Popup` reads `map._camera.transform`, which the Cesium
* control facade does not have; wrapping `createMapPopup` projects the popup
* on every render frame and hides it cleanly behind the horizon or off-screen.
*/
var CesiumGeoAgentPopup = class {
	popup;
	getMap;
	constructor(options = {}, getMap = () => null) {
		this.getMap = getMap;
		this.popup = createMapPopup(getMap() ?? {}, {
			closeButton: typeof options.closeButton === "boolean" ? options.closeButton : true,
			closeButtonLabel: typeof options.closeButtonLabel === "string" ? options.closeButtonLabel : void 0,
			className: typeof options.className === "string" ? options.className : void 0,
			offset: typeof options.offset === "number" ? options.offset : 18
		});
	}
	setLngLat(lngLat) {
		this.popup.setLngLat(normalizeLngLat(lngLat));
		return this;
	}
	setText(text) {
		this.popup.setText(text);
		return this;
	}
	setHTML(html) {
		const wrapper = globalThis.document.createElement("div");
		wrapper.innerHTML = html;
		this.popup.setDOMContent(wrapper);
		return this;
	}
	setDOMContent(content) {
		this.popup.setDOMContent(content);
		return this;
	}
	addTo(map) {
		const target = map ?? this.getMap();
		if (target) this.popup.addTo(target);
		return this;
	}
	remove() {
		this.popup.remove();
		return this;
	}
	isOpen() {
		return this.popup.isOpen();
	}
};
/**
* MapLibre-shaped Marker backed by {@link createCesiumDomMarker} for the
* Cesium globe, with click-to-toggle popup support.
*/
var CesiumGeoAgentMarker = class {
	element;
	domMarker;
	getMap;
	lngLat = null;
	map = null;
	popup = null;
	clickBound = false;
	onClick = (event) => {
		event.stopPropagation?.();
		this.togglePopup();
	};
	constructor(options = {}, getScene = () => null, getMap = () => null) {
		this.getMap = getMap;
		const color = typeof options.color === "string" && options.color.trim() ? options.color.trim() : "#3388ff";
		this.element = options.element ?? createGeoAgentPinElement(color);
		this.domMarker = createCesiumDomMarker(getScene, this.element);
	}
	setLngLat(lngLat) {
		this.lngLat = normalizeLngLat(lngLat);
		this.domMarker.setLngLat(this.lngLat);
		this.popup?.setLngLat?.(this.lngLat);
		return this;
	}
	addTo(map) {
		this.map = map ?? this.getMap();
		this.domMarker.addTo(map);
		this.element.style.pointerEvents = "auto";
		this.element.style.cursor = "pointer";
		if (!this.clickBound) {
			this.element.addEventListener("click", this.onClick);
			this.clickBound = true;
		}
		return this;
	}
	setPopup(popup) {
		const next = popup ?? null;
		if (this.popup && this.popup !== next && this.popup.isOpen?.()) this.popup.remove?.();
		this.popup = next;
		if (this.popup && this.lngLat) this.popup.setLngLat?.(this.lngLat);
		return this;
	}
	getPopup() {
		return this.popup;
	}
	togglePopup() {
		if (!this.popup) return this;
		if (this.popup.isOpen?.()) {
			this.popup.remove?.();
			return this;
		}
		if (this.lngLat) this.popup.setLngLat?.(this.lngLat);
		const target = this.map ?? this.getMap();
		if (target) this.popup.addTo?.(target);
		return this;
	}
	getElement() {
		return this.element;
	}
	remove() {
		if (this.popup?.isOpen?.()) this.popup.remove?.();
		if (this.clickBound) {
			this.element.removeEventListener("click", this.onClick);
			this.clickBound = false;
		}
		this.domMarker.remove();
		this.map = null;
		return this;
	}
};
/**
* Whether `app` is currently hosting GeoAgent on the Cesium globe.
*
* Follows the same renderer-first rule as {@link geoAgentMapEngine} so a
* mid-swap window cannot misclassify an outgoing scene handle.
*/
function isCesiumGeoAgentHost(app) {
	if (!app) return false;
	const renderer = app.getMapRenderer?.();
	if (renderer) return renderer === "cesium";
	return !getStyleMap(app) && Boolean(app.getCesiumScene?.() || app.getCesiumControlMap?.());
}
/**
* Which map library the GeoAgent tools should speak.
*
* Almost every tool already stays on the Style Spec surface both 2D engines
* share. Four cannot, and each breaks differently on a mapbox-gl map:
* `add_marker` builds MapLibre's `Marker`/`Popup` (whose position update reads
* `map._camera.transform` and throws), `set_projection` writes `{ type }`
* (Mapbox takes a name string), `get_map_state` reads `projection.type` (which
* is `undefined` there), and `run_maplibre_script` hands user-authored code the
* wrong namespace. `maplibre-gl-geoagent` 0.6.0 takes the engine as one option
* and all four follow it — which matters more here than in a control that
* simply fails to mount: an agent run that breaks does so mid-way, after it has
* already changed the map.
*
* On the Cesium globe, the control facade speaks the MapLibre Style Spec
* surface (including `{ type }` projection), so `kind` stays `"maplibre"` while
* `Marker` and `Popup` are replaced by {@link CesiumGeoAgentMarker} and
* {@link CesiumGeoAgentPopup}, which project through Cesium rather than reading
* MapLibre's internal camera transform.
*
* Lives in its own module so it can be unit-tested: the plugin's entry module
* pulls the Earth Engine browser client in at import time.
*
* Two deliberate choices about *when* things are read. The engine is decided
* from the renderer, which the store flips synchronously, rather than from the
* namespace, which only appears once `MapboxEngine` has mounted — and GeoAgent
* is built behind a dynamic import, so that window is wide. The renderer is
* authoritative when the host reports one; the namespace only answers for a
* host that does not. And the namespace itself is resolved on access rather
* than now, so a control constructed while the engine was still mounting still
* hands its tools the right library.
*
* @param app - The plugin host API, read for the renderer and the namespace.
* @returns The Mapbox engine descriptor on a Mapbox host, a Cesium-backed
*   MapLibre descriptor on a Cesium host, else `undefined`, which leaves the
*   upstream default of this package's own `maplibre-gl`.
*/
function geoAgentMapEngine(app) {
	const renderer = app?.getMapRenderer?.();
	if (renderer ? renderer === "mapbox" : !!app?.getMapboxGl?.()) return {
		kind: "mapbox",
		get namespace() {
			const mapboxgl = app?.getMapboxGl?.();
			if (!mapboxgl) throw new Error("GeoAgent needs the mapbox-gl namespace to drive a Mapbox map.");
			return mapboxgl;
		}
	};
	if (!isCesiumGeoAgentHost(app)) return void 0;
	const getScene = () => app?.getCesiumScene?.() ?? null;
	const getMap = () => getControlMap(app);
	class BoundCesiumGeoAgentMarker extends CesiumGeoAgentMarker {
		constructor(options) {
			super(options, getScene, getMap);
		}
	}
	class BoundCesiumGeoAgentPopup extends CesiumGeoAgentPopup {
		constructor(options) {
			super(options, getMap);
		}
	}
	return {
		kind: "maplibre",
		namespace: {
			...maplibre_gl_exports,
			Marker: BoundCesiumGeoAgentMarker,
			Popup: BoundCesiumGeoAgentPopup
		}
	};
}
// ../../packages/plugins/src/plugins/maplibre-geoagent.ts
var STORAGE_PREFIX = "geolibre.geoagent";
var PANEL_ID = "geoagent-panel";
var GEOAGENT_OPTIONS = {
	title: "GeoAgent + Earth Engine",
	collapsed: false,
	storagePrefix: STORAGE_PREFIX,
	allowCodeExecutionDefault: true,
	allowDestructiveToolsDefault: true,
	showPermissionToggles: false,
	earthEngine: {
		oauthClientId: oauthClientIdValue(importMetaEnv().VITE_GEE_OAUTH_CLIENT_ID),
		projectId: projectValue(importMetaEnv().VITE_GEE_PROJECT_ID),
		includeCommunityCatalog: true
	}
};
var geoAgentControl = null;
/** The dynamic import, shared across activations: the module is engine-neutral. */
var geoAgentModulePromise = null;
var unregisterPanel = null;
var geoAgentActive = false;
var geoAgentActivationGeneration = 0;
var earthEngineAccessTokenOverride = "";
var earthEngineTokenTypeOverride = "Bearer";
var earthEngineTokenExpiresInOverride = 3600;
var geoAgentEarthEngineFunctionInfo;
/**
* GeoAgent, hosted in GeoLibre's dockable side panel. The upstream
* `GeoAgentControl` still drives the agent and its map tools, but its floating
* shell and toolbar button are replaced by the host-owned dock (see
* {@link mountMapControlInPanel}).
*/
var maplibreGeoAgentPlugin = {
	...builtInPluginProperties("maplibre-gl-geoagent"),
	activate: (app) => {
		if (!getControlMap(app) || !app.registerRightPanel || !app.openRightPanel) return false;
		geoAgentActive = true;
		return openGeoAgentPanel(app, ++geoAgentActivationGeneration);
	},
	deactivate: (app) => {
		geoAgentActive = false;
		if (geoAgentControl) unmountMapControlFromPanel(geoAgentControl);
		app.closeRightPanel?.(PANEL_ID);
		unregisterPanel?.();
		unregisterPanel = null;
		releaseGeoAgentControl();
	}
};
async function openGeoAgentPanel(app, activationGeneration) {
	let module;
	try {
		module = await loadGeoAgentModule();
	} catch (error) {
		if (activationGeneration === geoAgentActivationGeneration) geoAgentActive = false;
		console.warn("GeoAgent failed to load.", error);
		return false;
	}
	if (!geoAgentActive || activationGeneration !== geoAgentActivationGeneration) return false;
	if (!app.registerRightPanel || !app.openRightPanel) return false;
	unregisterPanel?.();
	unregisterPanel = app.registerRightPanel({
		id: PANEL_ID,
		title: pluginDisplayTitle(app, GEOAGENT_PLUGIN_ID, "GeoAgent"),
		dock: "replace-style",
		defaultWidth: 400,
		deactivatePluginOnClose: true,
		render: (container) => {
			const control = new module.GeoAgentControl(getGeoAgentOptions(app));
			const release = () => {
				if (geoAgentControl === control) releaseGeoAgentControl();
			};
			const unmount = mountMapControlInPanel(app, control, container, () => app.closeRightPanel?.(PANEL_ID), release);
			if (!unmount) return;
			control.collapse = () => {};
			geoAgentControl = control;
			patchGeoAgentToolRunner(control);
			control.expand();
			const stopSignInRelabel = enhanceEarthEngineSignIn(container, app);
			preloadEarthEngineAuthLibrary();
			return () => {
				stopSignInRelabel();
				unmount();
				release();
			};
		}
	});
	if (!app.openRightPanel(PANEL_ID)) {
		unregisterPanel();
		unregisterPanel = null;
		geoAgentActive = false;
		return false;
	}
	return true;
}
/** Drop the mounted control along with its store sync and Layers-panel rows. */
function releaseGeoAgentControl() {
	unwireGeoAgentStoreSync();
	geoAgentControl = null;
	removeGeoAgentStoreLayers();
}
/**
* Import the GeoAgent chunk, sharing one import across activations.
*
* @returns The `maplibre-gl-geoagent` module.
*/
function loadGeoAgentModule() {
	installEarthEngineFunctionInfoFallback();
	geoAgentModulePromise ??= __vitePreload(() => import("./dist-BKOFins-.js"), __vite__mapDeps([0,1,2,3,4])).catch((error) => {
		geoAgentModulePromise = null;
		throw error;
	});
	return geoAgentModulePromise;
}
var CESIUM_SYSTEM_PROMPT = "The active map is a 3D Cesium globe. MapLibre-only setSky and custom WebGL layers are unavailable; standard GeoJSON, raster, GEE tile, image, cluster, choropleth, marker, popup, terrain, and camera tools work.";
function getGeoAgentOptions(app) {
	return {
		...GEOAGENT_OPTIONS,
		mapEngine: geoAgentMapEngine(app),
		...isCesiumGeoAgentHost(app) ? { customSystemPrompt: CESIUM_SYSTEM_PROMPT } : {}
	};
}
function patchGeoAgentToolRunner(control) {
	const tools = control.tools;
	if (!tools?.runCommand || tools.__geolibreToolRunnerPatched === true) return;
	const runCommand = tools.runCommand.bind(tools);
	tools.runCommand = async (command, args) => {
		try {
			if (isEarthEngineToolCommand(command)) {
				if (command === "load_gee_dataset") return await loadGeoAgentDatasetWithGeoLibreEarthEngine(tools, args);
				installEarthEngineFunctionInfoFallback(geoAgentEarthEngineFunctionInfo);
				try {
					return await runCommand(command, args);
				} finally {
					geoAgentEarthEngineFunctionInfo = captureEarthEngineFunctionInfo();
				}
			}
			const result = await runCommand(command, args);
			if (command === "set_layer_visibility" || command === "set_layer_opacity") syncGeoAgentCommandLayerState(command, recordArg(args));
			return result;
		} finally {
			syncGeoAgentOverlaysToStore(tools.overlays, tools.map);
		}
	};
	tools.__geolibreToolRunnerPatched = true;
	wireGeoAgentStoreSync(tools);
	syncGeoAgentOverlaysToStore(tools.overlays, tools.map);
}
async function loadGeoAgentDatasetWithGeoLibreEarthEngine(tools, args) {
	if (!tools.map) throw new Error("GeoAgent map is unavailable.");
	const input = recordArg(args);
	const assetId = stringArg(input, "asset_id");
	if (!assetId) throw new Error("load_gee_dataset requires asset_id.");
	const layerName = stringArg(input, "layer_name") || assetId;
	const vis = geoAgentVisualizeOptions(input);
	const earthEngine = geoAgentEarthEngineOptions();
	const oauthClientId = oauthClientIdValue(earthEngine.oauthClientId);
	const projectId = projectValue(earthEngine.projectId);
	let accessToken = earthEngine.accessToken || earthEngineAccessTokenOverride;
	if (shouldUseTauriEarthEngineOAuth() && !accessToken) {
		await authenticateEarthEngine(oauthClientId);
		accessToken = earthEngineAccessTokenOverride;
	}
	const { authenticateWithOAuth, renderEeLayer } = await __vitePreload(async () => {
		const { authenticateWithOAuth, renderEeLayer } = await import("./dist-A_c7kyEy.js");
		return {
			authenticateWithOAuth,
			renderEeLayer
		};
	}, __vite__mapDeps([5,6]));
	clearEarthEngineFunctionInfo();
	await authenticateWithOAuth({
		accessToken: accessToken || void 0,
		oauthClientId,
		projectId,
		tokenExpiresIn: earthEngine.tokenExpiresIn ?? earthEngineTokenExpiresInOverride,
		tokenType: earthEngine.tokenType || earthEngineTokenTypeOverride
	});
	await tools.waitForMapIdle?.();
	tools.removeOverlay?.(layerName);
	clearEarthEngineFunctionInfo();
	const layerBaseId = geoAgentSlug(layerName);
	const sourceId = tools.uniqueSourceId?.(`${layerBaseId}-source`) ?? `${layerBaseId}-source`;
	const layerId = tools.uniqueLayerBaseId?.(layerBaseId, [""]) ?? layerBaseId;
	const result = await renderEeLayer(tools.map, assetId, vis, sourceId, layerId);
	tools.overlays?.set(layerName, {
		attribution: "Google Earth Engine",
		geeLayerName: layerName,
		kind: "gee",
		layerIds: [result.layerId],
		name: layerName,
		sourceIds: [result.sourceId],
		url: result.tileUrl
	});
	tools.requireEarthEngine?.().registerLayer?.({
		asset_id: assetId,
		asset_type: stringArg(input, "asset_type") || "Image",
		eeObject: result.eeObject,
		layer_name: layerName,
		name: layerName,
		object_type: stringArg(input, "asset_type") || "Image",
		source: "earth_engine",
		tile_url: result.tileUrl,
		vis_params: vis
	});
	tools.publishEarthEngineState?.();
	return {
		success: true,
		asset_id: assetId,
		asset_type: stringArg(input, "asset_type") || "Image",
		layer_name: layerName,
		source: "maplibre-gl-earth-engine",
		tile_url: result.tileUrl,
		vis_params: vis
	};
}
function isEarthEngineToolCommand(command) {
	return command === "initialize_earth_engine" || command.startsWith("gee_") || command.includes("_gee_");
}
function geoAgentEarthEngineOptions() {
	const control = geoAgentControl;
	return {
		...GEOAGENT_OPTIONS.earthEngine,
		...control?.options?.earthEngine ?? {}
	};
}
function recordArg(args) {
	return args && typeof args === "object" && !Array.isArray(args) ? args : {};
}
function stringArg(args, key) {
	const value = args[key];
	return typeof value === "string" ? value.trim() : "";
}
function numberArg(args, key) {
	const value = args[key];
	const numberValue = typeof value === "number" || typeof value === "string" ? Number(value) : NaN;
	return Number.isFinite(numberValue) ? numberValue : void 0;
}
function geoAgentVisualizeOptions(args) {
	const vis = {};
	const bands = stringArg(args, "bands") || stringArg(args, "band");
	const palette = stringArg(args, "palette");
	const min = numberArg(args, "min_value") ?? numberArg(args, "min");
	const max = numberArg(args, "max_value") ?? numberArg(args, "max");
	const opacity = numberArg(args, "opacity");
	if (bands) vis.bands = bands;
	if (palette) vis.palette = palette;
	if (min !== void 0) vis.min = min;
	if (max !== void 0) vis.max = max;
	if (opacity !== void 0) vis.opacity = Math.max(0, Math.min(1, opacity));
	return vis;
}
function geoAgentSlug(value) {
	return value.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "layer";
}
function projectValue(envValue) {
	return projectValue$1(envValue, STORAGE_PREFIX);
}
/**
* Add the Earth Engine Sign in button to GeoAgent's settings, labelled in the
* active language and re-labelled when the language changes.
*
* @param root - The panel container.
* @param app - The host API, for translation and locale changes.
* @returns A function that stops following the language.
*/
function enhanceEarthEngineSignIn(root, app) {
	const tr = createPluginTranslator(app, GEOAGENT_PLUGIN_ID);
	const details = root.querySelector(".geoagent-earth-engine");
	const status = details?.querySelector(".geoagent-earth-engine-status");
	const clientIdInput = details?.querySelector(".geoagent-ee-client-id");
	const projectIdInput = details?.querySelector(".geoagent-ee-project-id");
	if (details && !isEarthEngineAvailable()) {
		details.hidden = true;
		return () => {};
	}
	if (!details || !status || !clientIdInput || !projectIdInput || details.querySelector(".geolibre-ee-sign-in")) return () => {};
	const button = document.createElement("button");
	button.className = "geolibre-ee-sign-in secondary";
	button.type = "button";
	button.textContent = tr("signIn", "Sign in");
	button.addEventListener("click", async () => {
		const oauthClientId = oauthClientIdValue(clientIdInput.value);
		clientIdInput.value = oauthClientId;
		button.disabled = true;
		status.textContent = tr("signInOpening", "Opening Google sign-in…");
		try {
			await authenticateEarthEngine(oauthClientId);
			await applyEarthEngineAccessToken(oauthClientId, projectValue(projectIdInput.value));
			closeTauriOauthPopups();
			status.textContent = tr("signInComplete", "Earth Engine sign-in complete.");
		} catch (error) {
			status.textContent = errorMessage(error);
		} finally {
			button.disabled = false;
		}
	});
	status.insertAdjacentElement("beforebegin", button);
	return app.onLocaleChange?.(() => {
		button.textContent = tr("signIn", "Sign in");
	}) ?? (() => {});
}
async function applyEarthEngineAccessToken(oauthClientId, projectId) {
	const accessToken = await earthEngineAccessToken();
	if (!accessToken || !geoAgentControl) return;
	const control = geoAgentControl;
	const earthEngineOptions = {
		...GEOAGENT_OPTIONS.earthEngine,
		...control.options?.earthEngine ?? {},
		oauthClientId,
		projectId,
		accessToken,
		tokenType: earthEngineTokenTypeOverride,
		tokenExpiresIn: earthEngineTokenExpiresInOverride
	};
	if (control.options) control.options.earthEngine = earthEngineOptions;
	control.tools?.updateEarthEngineOptions?.(earthEngineOptions);
	control.invalidateAgent?.();
}
async function earthEngineAccessToken() {
	if (earthEngineAccessTokenOverride) return earthEngineAccessTokenOverride;
	if (shouldUseTauriEarthEngineOAuth()) return "";
	installEarthEngineFunctionInfoFallback();
	const { default: earthEngine } = await __vitePreload(async () => {
		const { default: earthEngine } = await import("./browser-CFnN8bBX.js").then((m) => /* @__PURE__ */ __toESM(m.default, 1));
		return { default: earthEngine };
	}, __vite__mapDeps([7,8,3]));
	return (earthEngine.data?.getAuthToken?.() ?? "").replace(/^Bearer\s+/i, "").trim();
}
async function authenticateEarthEngine(oauthClientId) {
	const token = await authenticateEarthEngine$1(oauthClientId);
	if (token?.accessToken) {
		earthEngineAccessTokenOverride = token.accessToken.replace(/^Bearer\s+/i, "").trim();
		earthEngineTokenTypeOverride = token.tokenType || "Bearer";
		earthEngineTokenExpiresInOverride = token.expiresIn || 3600;
	}
}
export { maplibreGeoAgentPlugin as n, patchGeoAgentToolRunner as r, getGeoAgentOptions as t };
