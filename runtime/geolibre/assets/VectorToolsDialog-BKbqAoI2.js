import{o as be}from"./rolldown-runtime-5tRUasCf.js";import{t as Pe}from"./processing-parameter-visibility-BJnTCBQH.js";import{i as Re,n as Ce,r as Ge,t as we}from"./processing-tool-defaults-BS0G6feO.js";import{r as Le}from"./style-a9OJz1SU.js";import{s as Ve}from"./geoarrow-DioeMTaq.js";import{l as oe,p as Fe}from"./vector-dataset-store-Bh7rC0C7.js";import{_ as De}from"./reactive-dataflow-DM09QTWb.js";import{i as R,n as Me}from"./store-DOYvlP9p.js";import{o as qe}from"./layer-selectors-gj_r5vYJ.js";import{$i as xe,Qi as ie,ea as Ue,hi as je,mi as Je,qa as Be}from"./src-DkhfjecW.js";import{n as We}from"./abortable-BK3b9D29.js";import{t as ze}from"./useCrsTransformWarning-B4zLg1MU.js";import{r as He}from"./processing-output-DHadOL0o.js";import{t as Xe}from"./unique-layer-name-CAfwAPEe.js";import{t as $e}from"./pyodide-config-CR5X5Hof.js";import{t as Ke}from"./duckdb-processing-DCnMTxCt.js";import{t as Ye}from"./processing-history-DG-0xNps.js";import{t as ke}from"./button-DT09Kqvq.js";import{a as Qe,i as Ze,n as en,r as nn,t as tn}from"./dialog-ChofKXUU.js";import{t as rn}from"./label-C9M0jr8e.js";import{D as on,et as an}from"./sidecar-client-BAOCr730.js";import{t as Se}from"./scroll-area-BYzX9I71.js";import{t as sn}from"./select-DYFYNApd.js";import{l as ln,o as dn}from"./createLucideIcon-CMHu8qWy.js";import{a as cn,c as un,o as pn,s as fn}from"./processing-tool-i18n-DrY8jkqp.js";import{t as gn}from"./ParameterField-B_Zu0fhh.js";import{t as mn}from"./loader-circle-BuFOvIbl.js";import{t as yn}from"./play-DUkythb_.js";import{t as hn}from"./server-BHFihIjz.js";import{t as _n}from"./square-C5nGlM6B.js";import{t as vn}from"./react-Bm_Do6xB.js";import{t as bn}from"./jsx-runtime-C7SY2e1g.js";var wn=`# AUTO-GENERATED — do not edit. Source of truth:
# backend/geolibre_server/geolibre_server/vector_ops.py
# Regenerated on each Vite dev-server start / build by
# apps/geolibre-desktop/vite-plugins/copy-vector-ops.ts

"""Pure vector geometry operations (GeoPandas/Shapely), framework-free.

This module is the single source of truth for the GeoLibre vector tools. It has
**no FastAPI dependency** so the exact same code runs in two places:

* the FastAPI sidecar (\`\`app/vector.py\`\` wraps :func:\`run_vector_tool\` and maps
  the exceptions below to HTTP status codes), and
* the browser, where the source is loaded into Pyodide and \`\`run_vector_tool\`\`
  is called directly (see \`\`apps/geolibre-desktop/src/lib/pyodide\`\`).

Keeping one implementation guarantees the "Sidecar (GeoPandas)" and
"Python (Pyodide)" engines produce identical results. Handlers raise
:class:\`ValueError\` (or :class:\`VectorInputTooLarge\`) on bad input; the sidecar
translates those to 400/413 responses.
"""

from __future__ import annotations

import json
import math
from collections.abc import Iterable
from typing import Any, Callable, Optional

WGS84 = "EPSG:4326"

# Cap the input size so a very large layer cannot block the event loop or
# exhaust memory (GeoPandas runs synchronously). The sidecar maps the
# resulting VectorInputTooLarge to HTTP 413.
MAX_FEATURES = 50_000

# Conversion factors from the requested unit to meters.
_DISTANCE_UNITS = {
    "kilometers": 1000.0,
    "meters": 1.0,
    "miles": 1609.344,
}

# Which side of a feature's boundary the buffer keeps. Mirrors the \`side\`
# parameter of the client-side buffer tool in packages/processing.
_BUFFER_SIDES = ("outside", "inside", "both")


# Strings both engines read as a boolean parameter, matched case-insensitively
# after stripping. Plain truthiness cannot be shared with the client: \`bool([])\`
# is False while JavaScript's \`Boolean([])\` is true, and a checkbox that arrived
# as the *string* "false" (a query string, a CSV batch row, a replayed history
# entry) is truthy in both languages, which is the opposite of what the caller
# meant. Spelling the accepted words out keeps the two engines on one reading.
_TRUE_STRINGS = frozenset({"true", "1", "yes", "on"})
_FALSE_STRINGS = frozenset({"", "false", "0", "no", "off"})


class VectorInputTooLarge(ValueError):
    """Raised when an input layer exceeds :data:\`MAX_FEATURES\`.

    A :class:\`ValueError\` subclass so generic callers treat it as bad input,
    while the sidecar can catch it specifically to return HTTP 413.
    """


def _import_geopandas() -> Any:
    """Import GeoPandas, raising ImportError if the optional dependency is missing."""
    import geopandas as gpd  # noqa: PLC0415

    return gpd


def geopandas_import_error() -> Optional[str]:
    """Return the GeoPandas import error message, or None if it imports cleanly.

    Lets callers log *why* the runtime is unavailable (a missing package vs. a
    subtler failure such as a compiled-extension ABI mismatch) rather than a
    generic "unavailable".
    """
    try:
        _import_geopandas()
        return None
    except Exception as exc:  # noqa: BLE001 - report any import failure
        return str(exc)


def _check_size(geojson: Optional[dict], label: str) -> None:
    """Reject payloads with more than \`\`MAX_FEATURES\`\` features."""
    if geojson and len(geojson.get("features", [])) > MAX_FEATURES:
        raise VectorInputTooLarge(f"{label} exceeds the {MAX_FEATURES}-feature limit")


def _load_gdf(geojson: Optional[dict], label: str) -> Any:
    """Build a WGS84 GeoDataFrame from a GeoJSON FeatureCollection."""
    gpd = _import_geopandas()
    if not geojson or not geojson.get("features"):
        raise ValueError(f"{label} has no features")
    gdf = gpd.GeoDataFrame.from_features(geojson["features"], crs=WGS84)
    if gdf.empty:
        raise ValueError(f"{label} has no features")
    return gdf


def _to_feature_collection(gdf: Any) -> dict:
    """Serialize a GeoDataFrame back to a GeoJSON FeatureCollection dict."""
    # GeoPandas only emits valid GeoJSON in WGS84; reproject if needed.
    if gdf.crs is not None and gdf.crs.to_epsg() != 4326:
        gdf = gdf.to_crs(WGS84)
    return json.loads(gdf.to_json())


def _require_finite_bounds(bounds: Any, message: str) -> None:
    """Raise ValueError when total_bounds coordinates contain NaN/Infinity."""
    if not all(math.isfinite(v) for v in bounds):
        raise ValueError(message)


def _estimate_metric_crs(gdf: Any) -> Any:
    """Estimate a local metric (UTM) CRS, guarding against antimeridian crossings.

    \`\`estimate_utm_crs\`\` picks a zone from the mean of the layer's
    \`\`total_bounds\`\` longitudes, so a layer spanning the antimeridian (features
    at, say, +179° and -179°) centers near 0° longitude — the opposite side of
    the planet — and metric results come out severely distorted.

    The >180° span is a heuristic, and deliberately measured layer-wide to match
    the granularity of what it guards: a layer already split into individually
    non-crossing features still yields the same wrong zone, so a per-geometry
    test would wave it through. The cost of that choice is that a single feature
    genuinely spanning over 180° of longitude without touching the dateline is
    rejected as well.
    """
    _require_finite_bounds(
        gdf.total_bounds, "Input layer contains no valid geometry coordinates to project"
    )
    minx, _, maxx, _ = gdf.total_bounds
    span = maxx - minx
    if span > 180.0:
        raise ValueError(
            f"Input layer crosses the antimeridian (longitude span > 180°, "
            f"got {span:.1f}°). Split the geometry at the dateline into "
            "per-hemisphere layers, or reproject to an explicit projected CRS, "
            "before running metric operations."
        )
    return gdf.estimate_utm_crs()


def _boolean_param(raw: Any) -> Optional[bool]:
    """Read a checkbox parameter the way the client's \`\`booleanParam\`\` does.

    Args:
        raw: The raw parameter value as it arrived from the caller.

    Returns:
        The boolean — an absent or \`\`None\`\` value is the unchecked default, a
        JSON boolean passes through, a finite number is its zero/non-zero
        truthiness, and a string must be one of :data:\`_TRUE_STRINGS\` /
        :data:\`_FALSE_STRINGS\` — or \`\`None\`\` when the value is not a boolean at
        all (a list, a dict, NaN), so the caller rejects it rather than pick a
        coercion the client engine does not share.
    """
    if raw is None:
        return False
    # \`bool\` first: it is an \`int\` subclass, so the numeric branch would swallow it.
    if isinstance(raw, bool):
        return raw
    if isinstance(raw, (int, float)):
        try:
            finite = math.isfinite(raw)
        except OverflowError:
            # \`json.loads\` keeps an arbitrarily large integer exact, and
            # \`math.isfinite\` raises converting it to a float. The same literal
            # reaches the client as \`Infinity\`, which \`booleanParam\` refuses, so
            # refuse it here too rather than fail the request as a 500.
            return None
        return raw != 0 if finite else None
    if isinstance(raw, str):
        text = raw.strip().lower()
        if text in _TRUE_STRINGS:
            return True
        if text in _FALSE_STRINGS:
            return False
        return None
    return None


# Every tool handler below shares the signature
# \`\`(geojson, overlay, parameters) -> (feature_collection, messages)\`\` so they
# can be dispatched uniformly (see _DISPATCH). Single-layer tools accept but
# ignore \`\`overlay\`\`; two-layer tools (clip/overlay/union/joins) read it.
def _buffer(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Buffer each feature by a distance applied in a local metric (UTM) CRS.

    Reads \`\`distance\`\` (in \`\`units\`\`: kilometers/meters/miles) and \`\`side\`\`
    (\`\`outside\`\` grows each feature, \`\`inside\`\` shrinks it, \`\`both\`\` keeps the
    zone within the distance on either side of its boundary) from
    \`\`parameters\`\`, buffers in the estimated UTM CRS so the offset is in
    real-world meters, then reprojects back to WGS84. Direction is carried by
    \`\`side\`\`, so a negative distance is still rejected.

    With \`\`dissolve\`\` set, the buffers are merged into a single attribute-less
    feature with the overlaps between them dissolved away.
    """
    gpd = _import_geopandas()
    gdf = _load_gdf(geojson, "Input layer")
    # An absent parameter and an explicit JSON \`null\` both take the default, for
    # all three of units/side/distance — \`str(None)\` would otherwise reach the
    # lookup below as the unit "None". The client reads \`null\` the same way, so
    # a caller that omits a field and one that nulls it get the same buffer.
    raw_units = parameters.get("units")
    units = "kilometers" if raw_units is None else str(raw_units)
    # An explicitly *empty* side is not a missing one: it falls through to the
    # unknown-side check below, the way an empty \`units\` reaches the unit lookup
    # and is rejected there. Direction is a deliberate choice, so a caller that
    # sends a blank one gets an error rather than a silent grow.
    raw_side = parameters.get("side")
    side = "outside" if raw_side is None else str(raw_side)
    factor = _DISTANCE_UNITS.get(units)
    if factor is None:
        raise ValueError(f"Unknown unit '{units}'. Accepted: {list(_DISTANCE_UNITS)}")
    if side not in _BUFFER_SIDES:
        raise ValueError(f"Unknown buffer side '{side}'. Accepted: {list(_BUFFER_SIDES)}")
    # Checked before the distance, so a call with a bad dissolve flag and a bad
    # distance reports the same first error from both engines.
    dissolve_result = _boolean_param(parameters.get("dissolve"))
    if dissolve_result is None:
        raise ValueError("Buffer dissolve must be true or false")
    # Parse the distance only after \`units\` and \`side\`, so a call with several
    # bad parameters reports the same *first* error here as on the client (whose
    # \`bufferTool.run\` checks them in this order). Converting earlier would let
    # an unparseable distance pre-empt both checks above.
    raw_distance = parameters.get("distance")
    if raw_distance is None:
        raw_distance = 1
    # A distance must be a number or a numeric string. \`or 0\` below reads every
    # other falsy value (False, [], {}) as 0 while raising on a non-empty list,
    # where JavaScript coerces the same values to 0/1/5 — so the type is checked
    # before the value, giving both engines one reading to share. \`bool\` is
    # excluded explicitly because it is an \`int\` subclass in Python.
    if isinstance(raw_distance, bool) or not isinstance(raw_distance, (int, float, str)):
        raise ValueError("Buffer distance must be a finite number")
    try:
        distance = float(raw_distance or 0)
    except (TypeError, ValueError, OverflowError) as exc:
        # Surface the tool's own message rather than \`float\`'s raw "could not
        # convert string to float: 'abc'", which the client never produces.
        # OverflowError joins them for an integer too large to convert: the same
        # literal is \`Infinity\` on the client, which rejects it the same way.
        raise ValueError("Buffer distance must be a finite number") from exc
    if not math.isfinite(distance):
        # \`json.loads\` accepts NaN/Infinity, so a raw request payload can carry
        # one. NaN in particular compares False against every bound below and
        # would reach Shapely, which buffers each geometry away to nothing.
        raise ValueError("Buffer distance must be a finite number")
    meters = distance * factor
    if meters < 0:
        # Direction belongs to \`side\`; keep the server consistent with the UI's
        # non-negative distance rather than silently accepting a second way to
        # ask for an inward (erosion) buffer.
        raise ValueError("Buffer distance must be >= 0; use 'side' to buffer inward")
    # Buffer in a local metric CRS so the distance is in real-world meters,
    # then reproject the result back to WGS84.
    metric_crs = _estimate_metric_crs(gdf)
    projected = gdf.to_crs(metric_crs)
    if side == "inside":
        geometry = projected.geometry.buffer(-meters)
    elif side == "both":
        # The band across the boundary: grown shape minus eroded shape. For a
        # feature with no interior left to erode (a point, a line, a polygon
        # thinner than 2 x distance) the eroded shape is empty and the
        # difference is the grown shape, which is exactly the band.
        geometry = projected.geometry.buffer(meters).difference(projected.geometry.buffer(-meters))
    else:
        geometry = projected.geometry.buffer(meters)
    projected = projected.assign(geometry=geometry)
    # An inward buffer can consume a feature entirely, and on a point or line it
    # always does. Shapely answers with an empty geometry, which serializes to a
    # ring-less polygon that no renderer can draw; drop those instead. \`isna\`
    # rather than \`notna\`: GeoSeries.notna warns when the series holds empty
    # geometries, which is precisely the case being filtered here.
    kept = projected[~(projected.geometry.isna() | projected.geometry.is_empty)]
    messages = [f"Buffered {len(kept)} feature(s) by {distance} {units} ({side})"]
    if len(kept) < len(projected):
        # Deliberately not "the inward buffer": an outward buffer can also drop a
        # feature when the input geometry is already empty or invalid.
        messages.append(f"Dropped {len(projected) - len(kept)} feature(s) the buffer left empty")
    result = kept
    if dissolve_result and len(kept):
        try:
            merged = kept.geometry.union_all()
        except Exception as exc:  # noqa: BLE001 - any GEOS failure is bad input
            raise ValueError("Unable to dissolve the buffered features") from exc
        if merged.is_empty:
            raise ValueError("Unable to dissolve the buffered features")
        # The merged ring belongs to no single input feature, so it carries no
        # attributes — the client engine's union drops them the same way.
        result = gpd.GeoDataFrame(geometry=[merged], crs=kept.crs)
        messages.append(f"Dissolved {len(kept)} buffer(s) into 1 feature")
    return _to_feature_collection(result), messages


def _centroids(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Replace each feature with its centroid (computed in a local metric CRS)."""
    gdf = _load_gdf(geojson, "Input layer")
    # Compute centroids in a local metric CRS (like _buffer) so the result is
    # accurate for large or elongated features, then reproject back to WGS84.
    metric_crs = _estimate_metric_crs(gdf)
    projected = gdf.to_crs(metric_crs)
    result = projected.copy()
    result["geometry"] = projected.geometry.centroid
    result = result.to_crs(WGS84)
    return _to_feature_collection(result), [f"Computed {len(result)} centroid(s)"]


def _convex_hull(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Compute the single convex hull enclosing every input feature."""
    gpd = _import_geopandas()
    gdf = _load_gdf(geojson, "Input layer")
    hull = gdf.geometry.union_all().convex_hull
    result = gpd.GeoDataFrame(geometry=[hull], crs=WGS84)
    return _to_feature_collection(result), ["Computed convex hull"]


def _dissolve(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Merge features into one geometry, optionally grouped by \`\`field\`\`."""
    gdf = _load_gdf(geojson, "Input layer")
    field = str(parameters.get("field", "") or "").strip()
    if field and field not in gdf.columns:
        raise ValueError(f"Dissolve field '{field}' not found in layer attributes.")
    if field:
        dissolved = gdf.dissolve(by=field).reset_index()
    else:
        dissolved = gdf.dissolve()
    return (
        _to_feature_collection(dissolved),
        [f"Dissolved {len(gdf)} feature(s) into {len(dissolved)} feature(s)"],
    )


def _bounding_box(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Compute the axis-aligned bounding box of all features as one polygon."""
    gpd = _import_geopandas()
    from shapely.geometry import box  # noqa: PLC0415

    gdf = _load_gdf(geojson, "Input layer")
    _require_finite_bounds(
        gdf.total_bounds, "Input layer contains no valid geometry to compute a bounding box"
    )
    minx, miny, maxx, maxy = gdf.total_bounds
    result = gpd.GeoDataFrame(geometry=[box(minx, miny, maxx, maxy)], crs=WGS84)
    return _to_feature_collection(result), ["Computed bounding box"]


def _simplify(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Reduce vertex count with Douglas-Peucker (\`\`tolerance\`\` in degrees)."""
    gdf = _load_gdf(geojson, "Input layer")
    # Tolerance is in degrees (the geometry stays in WGS84), matching the UI
    # label and the client engine. Do not introduce a metric-projected path
    # here without also reinterpreting the tolerance unit.
    raw_tolerance = parameters.get("tolerance", 0.01)
    if raw_tolerance is None:
        raw_tolerance = 0.01
    if isinstance(raw_tolerance, bool):
        raise ValueError("Simplify tolerance must be a finite, non-negative number")
    try:
        tolerance = float(raw_tolerance)
    except (TypeError, ValueError, OverflowError) as exc:
        raise ValueError("Simplify tolerance must be a finite, non-negative number") from exc
    if not math.isfinite(tolerance) or tolerance < 0:
        raise ValueError("Simplify tolerance must be a finite, non-negative number")
    result = gdf.copy()
    result["geometry"] = gdf.geometry.simplify(tolerance)
    return (
        _to_feature_collection(result),
        [f"Simplified {len(result)} feature(s) (tolerance {tolerance} degrees)"],
    )


def _overlay_op(
    geojson: Optional[dict],
    overlay: Optional[dict],
    parameters: dict[str, Any],
    how: str,
) -> tuple[dict, list[str]]:
    """Run a two-layer GeoPandas overlay (\`\`how\`\`: intersection/difference)."""
    gpd = _import_geopandas()
    left = _load_gdf(geojson, "Input layer")
    right = _load_gdf(overlay, "Overlay layer")
    # Keep only polygonal output for difference so degenerate boundary slivers
    # (lines/points at shared edges) are dropped, per GIS convention.
    result = gpd.overlay(left, right, how=how, keep_geom_type=(how == "difference"))
    return (
        _to_feature_collection(result),
        [f"{how.capitalize()}: produced {len(result)} feature(s)"],
    )


def _clip(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Clip the input layer to the overlay layer's geometry."""
    gpd = _import_geopandas()
    left = _load_gdf(geojson, "Input layer")
    right = _load_gdf(overlay, "Overlay layer")
    clipped = gpd.clip(left, right)
    return _to_feature_collection(clipped), [f"Clip: produced {len(clipped)} feature(s)"]


# Suffix a join tool gives a join field whose name clashes with an input field;
# mirrors the client's JOIN_FIELD_SUFFIX and GeoPandas' sjoin rsuffix.
_JOIN_FIELD_SUFFIX = "_right"


def _join_field_output_names(
    input_keys: Iterable[str], join_keys: Iterable[str], reserved: Iterable[str] = ()
) -> dict[str, str]:
    """Output name for each join field so no two columns differ only in case.

    Mirrors the client's \`\`joinFieldOutputNames\`\`. DuckDB treats column names
    case-insensitively, so a join that keeps both \`\`NAME\`\` and \`\`name\`\` yields a
    layer the SQL workspace cannot query (issue #3514). A join field that exactly
    matches an input field keeps its name (the input value wins); one that
    matches an input field, or an earlier join field, only case-insensitively is
    renamed \`\`<name>_right\`\` (then \`\`<name>_right_2\`\`, ...).

    Args:
        input_keys: Every property name on the input (target) features.
        join_keys: Join-layer property names in first-seen order.
        reserved: Names no join field may take in any casing, such as the
            \`\`index_right\`\` column \`\`gpd.sjoin\`\` adds itself.

    Returns:
        A mapping from each join key to its output name.
    """
    input_set = set(input_keys)
    taken = {key.lower() for key in input_set} | {key.lower() for key in reserved}
    names: dict[str, str] = {}
    for key in join_keys:
        if key in names:
            continue
        if key in input_set:
            names[key] = key
            continue
        name = key
        if name.lower() in taken:
            name = f"{key}{_JOIN_FIELD_SUFFIX}"
            n = 2
            while name.lower() in taken:
                name = f"{key}{_JOIN_FIELD_SUFFIX}_{n}"
                n += 1
        taken.add(name.lower())
        names[key] = name
    return names


def _dedupe_columns_case_insensitive(columns: Iterable[str], keep: Iterable[str] = ()) -> list[str]:
    """Rename later columns that repeat an earlier one ignoring case.

    A safety net after \`\`gpd.sjoin\`\`: its own \`\`_left\`\`/\`\`_right\`\` suffixes can
    land on a name another column already has in a different case. It also
    renames a case-only clash that was already on the input layer (\`\`name\`\`
    next to \`\`NAME\`\` becomes \`\`name_2\`\`), which the client engine leaves as
    is; either output loads in the SQL workspace, which dedupes on register.

    Args:
        columns: Column names in output order.
        keep: Names that are never renamed (such as the active geometry
            column); they claim their name before any other column.

    Returns:
        The names with each case-insensitive repeat suffixed \`\`_2\`\`, \`\`_3\`\`, ...
    """
    keep_set = set(keep)
    taken: set[str] = {name.lower() for name in keep_set}
    out: list[str] = []
    for column in columns:
        if column in keep_set:
            out.append(column)
            continue
        name = column
        n = 2
        while name.lower() in taken:
            name = f"{column}_{n}"
            n += 1
        taken.add(name.lower())
        out.append(name)
    return out


# Spatial-join predicates exposed by the UI (a safe subset of the predicates
# GeoPandas' spatial index accepts). The relationship reads left (input) → right
# (join): "within" is input-within-join, "contains" is input-contains-join.
_SJOIN_PREDICATES = {"intersects", "within", "contains"}
_SJOIN_HOW = {"inner", "left"}


def _spatial_join(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Join overlay attributes onto input features by a spatial \`\`predicate\`\`.

    \`\`predicate\`\` is one of intersects/within/contains and \`\`how\`\` is inner or
    left; an empty overlay keeps every input feature (left) or none (inner).
    """
    gpd = _import_geopandas()
    # Validate parameters before loading the layers so an unknown predicate/how
    # surfaces its actionable message instead of a generic load error.
    predicate = str(parameters.get("predicate", "intersects") or "intersects")
    if predicate not in _SJOIN_PREDICATES:
        raise ValueError(f"Unknown predicate '{predicate}'. Accepted: {sorted(_SJOIN_PREDICATES)}")
    how = str(parameters.get("how", "inner") or "inner")
    if how not in _SJOIN_HOW:
        raise ValueError(f"Unknown join type '{how}'. Accepted: {sorted(_SJOIN_HOW)}")
    left = _load_gdf(geojson, "Input layer")
    # An empty join layer is still well-defined and avoids a misleading "has no
    # features" error: a left join keeps every input feature unchanged, an inner
    # join yields nothing. Matches the client engine.
    if not overlay or not overlay.get("features"):
        result = left if how == "left" else left.iloc[0:0]
        return (
            _to_feature_collection(result),
            [f"Spatial join: produced {len(result)} feature(s)"],
        )
    right = _load_gdf(overlay, "Join layer")
    # sjoin suffixes exact name clashes _left/_right but keeps \`NAME\` and \`name\`
    # side by side; rename case-only clashes first (issue #3514).
    left_columns = [c for c in left.columns if c != left.geometry.name]
    right_columns = [c for c in right.columns if c != right.geometry.name]
    # Reserve the index column sjoin adds, which it refuses to overwrite.
    renames = _join_field_output_names(
        left_columns, right_columns, reserved=("index_left", "index_right")
    )
    right = right.rename(columns={k: v for k, v in renames.items() if k != v})
    joined = gpd.sjoin(left, right, predicate=predicate, how=how)
    # sjoin appends an "index_right" bookkeeping column; drop it so the output
    # carries only the two layers' real attributes.
    joined = joined.drop(columns=["index_right"], errors="ignore")
    joined.columns = _dedupe_columns_case_insensitive(joined.columns, keep=(joined.geometry.name,))
    return (
        _to_feature_collection(joined),
        [f"Spatial join: produced {len(joined)} feature(s)"],
    )


# Comparison operators for Select by value; kept in sync with the client engine.
_VALUE_OPERATORS = {
    "eq",
    "neq",
    "gt",
    "gte",
    "lt",
    "lte",
    "contains",
    "starts-with",
    "is-null",
    "is-not-null",
}
# Spatial predicates for Select by location.
_SELECT_LOCATION_PREDICATES = {"intersects", "within", "contains", "disjoint"}


def _value_to_string(value: Any) -> str:
    """Stringify a property value the way the client's \`\`valueToString\`\` does."""
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, float) and math.isfinite(value) and value.is_integer():
        # Match JS, where 5.0 prints as "5"; avoids "5.0" vs "5" divergence.
        return str(int(value))
    if isinstance(value, (list, dict)):
        # Canonical JSON (sorted keys, no spaces) matching the client's
        # stableStringify, so eq/contains agree across engines for non-scalars.
        return json.dumps(value, sort_keys=True, separators=(",", ":"))
    return str(value)


def _is_finite_number(text: str) -> bool:
    try:
        return math.isfinite(float(text))
    except (TypeError, ValueError):
        return False


def _match_value(value: Any, operator: str, raw: str) -> bool:
    """Evaluate one attribute value against an operator and the user's input.

    Mirrors \`\`matchesValue\`\` in the client engine: comparisons are numeric only
    when both sides are finite numbers, otherwise string-based; empty values
    (None/NaN/empty string) match only the is-empty/is-not-empty operators.
    """
    is_empty = (
        value is None
        or (isinstance(value, float) and math.isnan(value))
        or _value_to_string(value) == ""
    )
    if operator == "is-null":
        return is_empty
    if operator == "is-not-null":
        return not is_empty
    if is_empty:
        return False

    sv = _value_to_string(value)
    if operator == "contains":
        # Python \`in\` puts the needle on the left: sv contains raw.
        return raw.lower() in sv.lower()
    if operator == "starts-with":
        return sv.lower().startswith(raw.lower())

    numeric = (
        raw.strip() != ""
        and not isinstance(value, bool)
        and _is_finite_number(sv)
        and _is_finite_number(raw)
    )
    if numeric:
        a: Any = float(sv)
        b: Any = float(raw)
    else:
        a, b = sv, raw
    if operator == "eq":
        return a == b
    if operator == "neq":
        return a != b
    if operator == "gt":
        return a > b
    if operator == "gte":
        return a >= b
    if operator == "lt":
        return a < b
    if operator == "lte":
        return a <= b
    return False


def _select_by_value(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Filter features by an attribute \`\`field\`\`/\`\`operator\`\`/\`\`value\`\` test."""
    # Pure attribute filter on the raw GeoJSON properties (no geometry), so it
    # produces byte-identical results to the client engine and needs no GeoPandas.
    if not geojson or not geojson.get("features"):
        raise ValueError("Input layer has no features")
    field = str(parameters.get("field", "") or "").strip()
    if not field:
        raise ValueError("A field is required")
    operator = str(parameters.get("operator", "eq") or "eq")
    if operator not in _VALUE_OPERATORS:
        raise ValueError(f"Unknown operator '{operator}'. Accepted: {sorted(_VALUE_OPERATORS)}")
    raw_param = parameters.get("value", "")
    raw = "" if raw_param is None else str(raw_param)
    if operator not in ("is-null", "is-not-null") and raw == "":
        raise ValueError("A value is required for this operator")
    features = geojson["features"]
    # A field absent from every feature is treated as all-empty (schemaless
    # GeoJSON): is-empty matches everything, the rest match nothing. _match_value
    # handles the missing value per feature; mirrors the client engine.
    selected = [
        f for f in features if _match_value((f.get("properties") or {}).get(field), operator, raw)
    ]
    fc = {"type": "FeatureCollection", "features": selected}
    return (
        fc,
        [f"Select by value: {len(selected)} of {len(features)} feature(s) matched"],
    )


def _select_by_location(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Select input features by spatial relationship to the filter layer.

    \`\`predicate\`\` is one of intersects/within/contains/disjoint; an empty
    filter layer selects everything for disjoint and nothing otherwise.
    """
    gpd = _import_geopandas()
    predicate = str(parameters.get("predicate", "intersects") or "intersects")
    if predicate not in _SELECT_LOCATION_PREDICATES:
        raise ValueError(
            f"Unknown predicate '{predicate}'. Accepted: {sorted(_SELECT_LOCATION_PREDICATES)}"
        )
    left = _load_gdf(geojson, "Input layer")
    # \`total\` is every input feature (matching the client's input.features.length
    # in the log); drop null-geometry rows from the candidates the same way the
    # client (\`f.geometry\` filter) does, so they never count as a disjoint match.
    total = len(left)
    left = left[left.geometry.notna()]
    # An empty filter layer selects everything for "disjoint" (nothing to
    # intersect) and nothing for the positive predicates. Matches the client.
    if not overlay or not overlay.get("features"):
        result = left if predicate == "disjoint" else left.iloc[0:0]
        return (
            _to_feature_collection(result),
            [f"Select by location: {len(result)} of {total} feature(s) matched"],
        )
    right = _load_gdf(overlay, "Filter layer")
    # Drop null geometries from the filter frame too; sjoin can raise or behave
    # unexpectedly on null-geometry rows depending on the GeoPandas version.
    right = right[right.geometry.notna()]
    test = "intersects" if predicate == "disjoint" else predicate
    matched = gpd.sjoin(left, right, predicate=test, how="inner").index.unique()
    # Preserve input order and emit one row per input feature (sjoin can match
    # several filter features). For disjoint, keep the features that matched none.
    mask = left.index.isin(matched)
    result = left[~mask] if predicate == "disjoint" else left[mask]
    return (
        _to_feature_collection(result),
        [f"Select by location: {len(result)} of {total} feature(s) matched"],
    )


# Join types for Attribute join; kept in sync with the client engine.
_ATTRIBUTE_JOIN_HOW = {"inner", "left"}


def _attribute_join_key(value: Any) -> Optional[str]:
    """Match key for Attribute join; mirrors the client's \`\`attributeJoinKey\`\`.

    Empty values (None/NaN/empty string) never match a row (like a SQL/pandas
    NaN join key). Non-empty values are keyed by :func:\`_value_to_string\`, so a
    numeric \`\`5\`\` and the string \`\`"5"\`\` join while a zero-padded code like
    \`\`"01001"\`\` only matches another \`\`"01001"\`\`.
    """
    is_empty = (
        value is None
        or (isinstance(value, float) and math.isnan(value))
        or _value_to_string(value) == ""
    )
    if is_empty:
        return None
    return _value_to_string(value)


def _attribute_join(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Attach a join layer's attributes onto each input feature by a key field.

    A pure attribute (non-spatial) join on the raw GeoJSON properties (geometry
    is carried through untouched), so it produces results identical to the client
    engine and needs no GeoPandas. One-to-one: the first matching join row wins.
    """
    if not geojson or not geojson.get("features"):
        raise ValueError("Input layer has no features")
    target_field = str(parameters.get("target_field", "") or "").strip()
    if not target_field:
        raise ValueError("A target key field is required")
    join_field = str(parameters.get("join_field", "") or "").strip()
    if not join_field:
        raise ValueError("A join key field is required")
    how = str(parameters.get("how", "left") or "left")
    if how not in _ATTRIBUTE_JOIN_HOW:
        raise ValueError(f"Unknown join type '{how}'. Accepted: {sorted(_ATTRIBUTE_JOIN_HOW)}")
    fields_raw = parameters.get("fields")
    requested_fields = None
    if isinstance(fields_raw, str) and fields_raw.strip():
        requested_fields = [s.strip() for s in fields_raw.split(",") if s.strip()]

    # An empty join layer is well-defined: a left join keeps every target feature
    # (no columns added), an inner join yields nothing. Matches the client.
    join_features = overlay.get("features", []) if overlay else []

    # Collect every join key in first-seen order so the output schema is
    # deterministic across both engines.
    join_keys_order: list[str] = []
    join_key_set: set[str] = set()
    for jf in join_features:
        if not isinstance(jf, dict):
            continue
        for key in jf.get("properties") or {}:
            if key not in join_key_set:
                join_key_set.add(key)
                join_keys_order.append(key)

    messages: list[str] = []
    # An empty list (e.g. fields = "," or ", ,") means the user effectively left
    # the field blank, so it is falsy and falls through to the default below.
    if requested_fields:
        selected_fields = [f for f in requested_fields if f in join_key_set]
        missing = [f for f in requested_fields if f not in join_key_set]
        if missing:
            messages.append("Note: join field(s) not found and skipped: " + ", ".join(missing))
        if not selected_fields:
            raise ValueError("None of the requested join fields exist in the join layer")
    else:
        # Default: every join field except the key (which would just duplicate
        # the target key column).
        selected_fields = [k for k in join_keys_order if k != join_field]
        # A join layer that carries only the key column transfers no attributes;
        # warn so the user isn't left thinking a silent no-op succeeded.
        if join_features and not selected_fields:
            messages.append(
                "Note: no fields to bring over (join layer only contains the key column)"
            )

    # First-match lookup: when several join rows share a key, the first wins.
    lookup: dict[str, dict] = {}
    for jf in join_features:
        if not isinstance(jf, dict):
            continue
        props = jf.get("properties") or {}
        key = _attribute_join_key(props.get(join_field))
        if key is None:
            continue
        if key not in lookup:
            lookup[key] = props

    # Rename brought-over fields that clash case-insensitively with a target
    # field, so the output never carries both \`NAME\` and \`name\` (issue #3514).
    input_keys: dict[str, None] = {}
    for feature in geojson["features"]:
        if isinstance(feature, dict):
            input_keys.update(dict.fromkeys(feature.get("properties") or {}))
    output_names = _join_field_output_names(input_keys, selected_fields)
    null_fill = {output_names[f]: None for f in selected_fields}
    input_features = geojson["features"]
    results = []
    matched = 0
    for feature in input_features:
        # The input layer must be strictly valid (a malformed feature is a hard
        # error), whereas non-dict entries in the join table are skipped above —
        # the same lenient-join convention as _spatial_join.
        if not isinstance(feature, dict):
            raise ValueError("Each feature must be a GeoJSON Feature object")
        props = feature.get("properties") or {}
        key = _attribute_join_key(props.get(target_field))
        join_props = lookup.get(key) if key is not None else None
        if join_props is None:
            if how == "left":
                # Target attributes win on a collision with a null-filled column.
                new_props = dict(null_fill)
                new_props.update(props)
                out = {
                    "type": "Feature",
                    "properties": new_props,
                    "geometry": feature.get("geometry"),
                }
                if "id" in feature:
                    out["id"] = feature["id"]
                results.append(out)
            continue
        matched += 1
        # .get returns None for a key absent from this particular join row,
        # matching the client's null fill for a schemaless join layer.
        picked = {output_names[f]: join_props.get(f) for f in selected_fields}
        # Target attributes win on name collisions with brought-over fields.
        picked.update(props)
        out = {
            "type": "Feature",
            "properties": picked,
            "geometry": feature.get("geometry"),
        }
        if "id" in feature:
            out["id"] = feature["id"]
        results.append(out)
    fc = {"type": "FeatureCollection", "features": results}
    messages.append(
        f"Attribute join: {matched} of {len(input_features)} feature(s) matched; "
        f"produced {len(results)} feature(s)"
    )
    return fc, messages


def _union(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Merge both layers into a single dissolved geometry."""
    gpd = _import_geopandas()
    left = _load_gdf(geojson, "Input layer")
    right = _load_gdf(overlay, "Overlay layer")
    # Match the client engine: dissolve both layers into a single merged
    # geometry rather than gpd.overlay(how="union")'s full-outer-join, which
    # would return many attributed parts and diverge from the Turf.js result.
    merged = gpd.GeoSeries(
        [left.geometry.union_all(), right.geometry.union_all()], crs=WGS84
    ).union_all()
    result = gpd.GeoDataFrame(geometry=[merged], crs=WGS84)
    return _to_feature_collection(result), ["Union: produced 1 feature"]


def _reproject(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Reinterpret a layer's coordinates as a source CRS and transform to WGS84.

    GeoLibre stores and displays every vector layer as WGS84 GeoJSON, so the
    only reprojection that yields a *displayable* result is mapping data that is
    really in some other CRS back to longitude/latitude. The common case is data
    whose coordinates are in a projected CRS (e.g. Web Mercator EPSG:3857) but
    were loaded as if they were lon/lat, so the layer lands in the wrong place.
    This reads the input coordinates as \`\`source_crs\`\` and reprojects them to
    WGS84 (:func:\`_to_feature_collection\` always normalizes the output to WGS84).
    """
    gpd = _import_geopandas()
    if not geojson or not geojson.get("features"):
        raise ValueError("Input layer has no features")
    source_crs = str(parameters.get("source_crs", "") or "").strip()
    if not source_crs:
        raise ValueError("A source CRS is required (e.g. EPSG:3857)")
    # Build the frame WITHOUT the WGS84 assumption in _load_gdf: the stored
    # coordinates are really in \`source_crs\`. An unknown CRS raises here.
    try:
        gdf = gpd.GeoDataFrame.from_features(geojson["features"], crs=source_crs)
    except Exception as exc:  # noqa: BLE001 - surface any CRS/parse failure as 400
        raise ValueError(f"Invalid source CRS '{source_crs}': {exc}") from exc
    if gdf.empty:
        raise ValueError("Input layer has no features")
    return (
        _to_feature_collection(gdf),
        [f"Reprojected {len(gdf)} feature(s) from {source_crs} to WGS84"],
    )


def _explode(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Split multipart geometries into single-part features (multi -> single)."""
    gdf = _load_gdf(geojson, "Input layer")
    # index_parts=False keeps a flat index so the output is a plain list of
    # single-part features carrying each parent's attributes (one row per part).
    exploded = gdf.explode(index_parts=False).reset_index(drop=True)
    return (
        _to_feature_collection(exploded),
        [f"Exploded {len(gdf)} feature(s) into {len(exploded)} single-part feature(s)"],
    )


# Summary statistics supported by Aggregate by attribute; kept in sync with the
# client engine. "count" needs no value field; the rest reduce a numeric field.
_AGGREGATE_STATS = {"count", "sum", "mean", "min", "max", "median"}


def _aggregate(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Dissolve geometries by an attribute and attach a per-group summary stat.

    Mirrors GeoPandas \`\`dissolve(by=...)\`\` for the geometry merge plus a
    pandas \`\`groupby\`\` for the statistic. The output has one feature per group
    with the group field and a single statistic column (\`\`count\`\` or
    \`\`<field>_<stat>\`\`); kept in sync with the client engine.
    """
    import pandas as pd  # noqa: PLC0415

    gdf = _load_gdf(geojson, "Input layer")
    # The geometry column is in gdf.columns but is not a groupable/numeric
    # attribute; reject it explicitly so it fails with a clean 400 instead of a
    # later TypeError (unhashable geometry) surfacing as a 500.
    geom_col = gdf.geometry.name
    group_field = str(parameters.get("group_field", "") or "").strip()
    if not group_field:
        raise ValueError("A group field is required")
    if group_field not in gdf.columns or group_field == geom_col:
        raise ValueError(f"Group field '{group_field}' not found in layer attributes.")
    statistic = str(parameters.get("statistic", "count") or "count")
    if statistic not in _AGGREGATE_STATS:
        raise ValueError(f"Unknown statistic '{statistic}'. Accepted: {sorted(_AGGREGATE_STATS)}")
    stat_field = str(parameters.get("stat_field", "") or "").strip()
    if statistic != "count":
        if not stat_field:
            raise ValueError(f"A statistic field is required for '{statistic}'")
        if stat_field not in gdf.columns or stat_field == geom_col:
            raise ValueError(f"Statistic field '{stat_field}' not found in layer attributes.")
    # Restrict to polygons to match the client engine (and the tool's polygon-only
    # layer picker), so a mixed-geometry layer can't make the two engines count
    # different features per group.
    total = len(gdf)
    gdf = gdf[gdf.geometry.geom_type.isin(["Polygon", "MultiPolygon"])]
    if gdf.empty:
        raise ValueError("Aggregate by attribute requires polygon features")
    skipped = total - len(gdf)
    # Merge each group's geometries into one (union), keeping only geometry so the
    # output carries just the group key and the computed statistic.
    result = gdf.dissolve(by=group_field)[["geometry"]].copy()
    if statistic == "count":
        out_col = "count"
        values = gdf.groupby(group_field).size()
    else:
        out_col = f"{stat_field}_{statistic}"
        # Coerce non-numeric/empty values to NaN so they are skipped, matching the
        # client engine. Call the GroupBy reducer by name (e.g. .median()) rather
        # than .agg("median"), whose NaN-skipping can vary by pandas version.
        numeric = pd.to_numeric(gdf[stat_field], errors="coerce")
        values = getattr(numeric.groupby(gdf[group_field]), statistic)()
    # Align the statistic to the dissolved geometry explicitly by index label so the
    # assignment stays correct even if either call's group ordering changes.
    result[out_col] = values.reindex(result.index)
    result = result.reset_index()
    message = f"Aggregated {len(gdf)} feature(s) into {len(result)} group(s) by '{group_field}'"
    # Mirror the client's "(N skipped, not polygons)" note for mixed-geometry input.
    if skipped:
        message += f" ({skipped} skipped, not polygons)"
    return _to_feature_collection(result), [message]


# Largest iteration count Smooth accepts; kept in sync with the client engine.
_SMOOTH_MAX_ITERATIONS = 10


def _chaikin_point(a: list[float], b: list[float], wa: float) -> list[float]:
    """Interpolate the point a fraction \`\`wa\`\` from \`\`a\`\` toward \`\`b\`\`.

    \`\`wa = 0.75\`\` lands closer to \`\`a\`\`. Z/elevation is carried through and
    interpolated when both endpoints are 3D; otherwise the result is 2D.
    """
    wb = 1 - wa
    x = a[0] * wa + b[0] * wb
    y = a[1] * wa + b[1] * wb
    if len(a) > 2 and len(b) > 2:
        return [x, y, a[2] * wa + b[2] * wb]
    return [x, y]


def _chaikin(points: list[list[float]], closed: bool) -> list[list[float]]:
    """One pass of Chaikin's corner-cutting over a list of positions.

    Each segment A->B contributes two new points at 1/4 and 3/4 along it. For a
    closed ring the segments wrap (every vertex is cut); for an open line the
    endpoints are preserved. Z is preserved/interpolated (see
    :func:\`_chaikin_point\`); extra coordinate dimensions are dropped. The
    arithmetic and ordering mirror the client's \`\`chaikinOnce\`\` exactly so both
    engines return bit-identical coordinates.
    """
    n = len(points)
    if n < (3 if closed else 2):
        return points
    out: list[list[float]] = []
    if closed:
        for i in range(n):
            a = points[i]
            b = points[(i + 1) % n]
            out.append(_chaikin_point(a, b, 0.75))
            out.append(_chaikin_point(a, b, 0.25))
    else:
        out.append(list(points[0][:3]))
        for i in range(n - 1):
            a = points[i]
            b = points[i + 1]
            out.append(_chaikin_point(a, b, 0.75))
            out.append(_chaikin_point(a, b, 0.25))
        out.append(list(points[n - 1][:3]))
    return out


def _smooth_line(coords: list[list[float]], iterations: int) -> list[list[float]]:
    """Apply \`\`iterations\`\` Chaikin passes to an open line's coordinates."""
    pts = [list(p[:3]) for p in coords]
    for _ in range(iterations):
        pts = _chaikin(pts, False)
    return pts


def _smooth_ring(ring: list[list[float]], iterations: int) -> list[list[float]]:
    """Apply \`\`iterations\`\` Chaikin passes to a polygon ring (re-closed)."""
    closed = len(ring) > 1 and ring[0][0] == ring[-1][0] and ring[0][1] == ring[-1][1]
    pts = [list(p[:3]) for p in (ring[:-1] if closed else ring)]
    for _ in range(iterations):
        pts = _chaikin(pts, True)
    # A ring needs >= 3 distinct vertices to form a valid polygon; an empty or
    # otherwise degenerate (1-2 vertex) ring collapses to an empty ring rather
    # than being re-closed into invalid GeoJSON (and never an IndexError 500).
    if len(pts) < 3:
        return []
    pts.append(list(pts[0]))
    return pts


def _smooth_geometry(geometry: dict, iterations: int) -> dict:
    """Smooth one GeoJSON geometry; non-line/polygon geometries pass through."""
    gtype = geometry.get("type")
    coords = geometry.get("coordinates")
    # \`coords or []\` guards a malformed feature missing its coordinates key
    # (e.g. {"type": "LineString"}), whose \`None\` would otherwise raise a
    # TypeError (500) since the server accepts arbitrary JSON.
    if gtype == "LineString":
        return {"type": gtype, "coordinates": _smooth_line(coords or [], iterations)}
    if gtype == "MultiLineString":
        return {
            "type": gtype,
            "coordinates": [_smooth_line(line, iterations) for line in coords or []],
        }
    if gtype == "Polygon":
        return {
            "type": gtype,
            "coordinates": [_smooth_ring(ring, iterations) for ring in coords or []],
        }
    if gtype == "MultiPolygon":
        return {
            "type": gtype,
            "coordinates": [
                [_smooth_ring(ring, iterations) for ring in poly] for poly in coords or []
            ],
        }
    if gtype == "GeometryCollection":
        # Recurse so line/polygon members are smoothed instead of silently
        # passing through; point members fall to the pass-through below.
        return {
            "type": gtype,
            "geometries": [_smooth_geometry(g, iterations) for g in geometry.get("geometries", [])],
        }
    return geometry


def _smooth(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Round the corners of line/polygon features with Chaikin's algorithm.

    Works directly on the GeoJSON coordinates (no GeoPandas) so it produces
    bit-identical output to the client engine, distinct from Simplify's vertex
    reduction. Points pass through unchanged.
    """
    if not geojson or not geojson.get("features"):
        raise ValueError("Input layer has no features")
    # Mirror the client's \`Math.round(numberParam(ctx, "iterations", 3))\`: a
    # non-finite/unparseable value falls back to 3, and math.floor(x + 0.5)
    # rounds half up exactly like JS Math.round (not Python round()'s
    # banker's rounding), keeping the two engines bit-identical.
    raw_iterations = parameters.get("iterations", 3)
    # A JSON boolean is not a number on the client (numberParam returns the
    # fallback), so treat it as the default rather than float(True/False) = 1/0.
    if isinstance(raw_iterations, bool):
        value = 3.0
    else:
        try:
            value = float(raw_iterations)
        except (TypeError, ValueError):
            value = 3.0
    if not math.isfinite(value):
        value = 3.0
    iterations = math.floor(value + 0.5)
    if iterations < 1 or iterations > _SMOOTH_MAX_ITERATIONS:
        raise ValueError(f"Iterations must be between 1 and {_SMOOTH_MAX_ITERATIONS}")
    out_features = []
    smoothed = 0
    _smoothable = ("LineString", "MultiLineString", "Polygon", "MultiPolygon")
    for feature in geojson["features"]:
        # The server accepts arbitrary JSON, so a \`null\`/non-object feature would
        # raise AttributeError (500); reject it as bad input (ValueError -> 400),
        # matching the module contract.
        if not isinstance(feature, dict):
            raise ValueError("Each feature must be a GeoJSON Feature object")
        geometry = feature.get("geometry")
        if not geometry:
            out_features.append(feature)
            continue
        gtype = geometry.get("type")
        if gtype in _smoothable:
            smoothed += 1
        elif gtype == "GeometryCollection" and any(
            g.get("type") in _smoothable for g in geometry.get("geometries", [])
        ):
            # Only count a collection that actually has a line/polygon member;
            # a points-only collection passes through unchanged.
            smoothed += 1
        new_feature = {
            "type": "Feature",
            "properties": feature.get("properties") or {},
            "geometry": _smooth_geometry(geometry, iterations),
        }
        # Preserve the feature id (this raw-JSON path can keep it cheaply, unlike
        # the GeoPandas handlers that lose it through the GeoDataFrame round-trip).
        if "id" in feature:
            new_feature["id"] = feature["id"]
        out_features.append(new_feature)
    fc = {"type": "FeatureCollection", "features": out_features}
    return fc, [f"Smoothed {smoothed} feature(s) with {iterations} iteration(s)"]


def _voronoi(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Build a Voronoi diagram or Delaunay triangulation from a point layer."""
    gpd = _import_geopandas()
    from shapely.geometry import MultiPoint, box  # noqa: PLC0415
    from shapely.ops import triangulate, voronoi_diagram  # noqa: PLC0415

    kind = str(parameters.get("type", "voronoi") or "voronoi")
    if kind not in ("voronoi", "delaunay"):
        raise ValueError(f"Unknown diagram type '{kind}'. Accepted: delaunay, voronoi")
    gdf = _load_gdf(geojson, "Input layer")
    # Collect every point, exploding MultiPoint into its members (mirrors the
    # client's collectPoints), so a MultiPoint layer is handled the same way.
    points = []
    for geom in gdf.geometry:
        if geom is None:
            continue
        if geom.geom_type == "Point":
            points.append(geom)
        elif geom.geom_type == "MultiPoint":
            points.extend(list(geom.geoms))
    if len(points) < 3:
        raise ValueError("Voronoi / Delaunay needs at least 3 points")
    # NaN slips past every bounds comparison below, so reject it explicitly.
    if any(not (math.isfinite(point.x) and math.isfinite(point.y)) for point in points):
        raise ValueError("Input points must have finite coordinates")
    multipoint = MultiPoint(points)
    # Both diagrams are undefined for collinear/coincident points (a zero-area
    # bounding box); bail with a clear message rather than a degenerate result.
    # Mirrors the client guard.
    minx, miny, maxx, maxy = multipoint.bounds
    if minx == maxx or miny == maxy:
        raise ValueError(
            "The points are collinear or coincident; Voronoi / Delaunay needs "
            "points that span an area"
        )
    if kind == "delaunay":
        triangles = triangulate(multipoint)
        # The bbox guard above catches axis-aligned collinearity; diagonally
        # collinear points still yield no triangle with area, so report that.
        if not triangles:
            raise ValueError(
                "Could not triangulate — the points are collinear (no triangle has area)"
            )
        result = gpd.GeoDataFrame(geometry=triangles, crs=WGS84)
        message = f"Delaunay: produced {len(triangles)} triangle(s) from {len(points)} point(s)"
        return _to_feature_collection(result), [message]
    # Clip the (otherwise unbounded outer) cells to the points' bbox expanded by a
    # 10% margin, matching the client, clamped to WGS84 bounds so coordinates
    # stay within valid geographic domain. Guard against antimeridian crossings.
    # Out-of-range points would clamp the envelope to a sliver that no longer
    # contains them, so reject those up front.
    if minx < -180.0 or maxx > 180.0 or miny < -90.0 or maxy > 90.0:
        raise ValueError(
            "Input points must use valid WGS84 coordinates "
            "(longitude in [-180, 180], latitude in [-90, 90])"
        )
    dx = maxx - minx
    if dx > 180.0:
        raise ValueError(
            f"Input points cross the antimeridian (longitude span > 180°, "
            f"got {dx:.1f}°). Split the layer at the dateline into "
            "per-hemisphere layers, or reproject to a local projected CRS, "
            "before running Voronoi."
        )
    dy = maxy - miny
    env_minx = max(-180.0, minx - dx * 0.1)
    env_maxx = min(180.0, maxx + dx * 0.1)
    env_miny = max(-90.0, miny - dy * 0.1)
    env_maxy = min(90.0, maxy + dy * 0.1)
    envelope = box(env_minx, env_miny, env_maxx, env_maxy)
    diagram = voronoi_diagram(multipoint, envelope=envelope)
    cells = [cell.intersection(envelope) for cell in diagram.geoms]
    # Clipping a cell whose edge coincides with the envelope can yield a
    # GeometryCollection (polygon + stray line); keep only polygonal parts so a
    # non-Polygon geometry never lands in the output.
    cells = [
        cell
        for cell in cells
        if not cell.is_empty and cell.geom_type in ("Polygon", "MultiPolygon")
    ]
    if not cells:
        raise ValueError("Could not build a Voronoi diagram — the points are collinear")
    result = gpd.GeoDataFrame(geometry=cells, crs=WGS84)
    message = f"Voronoi: produced {len(cells)} cell(s) from {len(points)} point(s)"
    return _to_feature_collection(result), [message]


def _first_coordinate(geom: Any) -> Optional[tuple[float, float]]:
    """Return the first (x, y) coordinate of a geometry, or None if empty.

    Used to anchor a validity-error marker when :func:\`explain_validity\` does
    not include a problem location. Works on invalid geometry (no GEOS
    operations that require validity).

    Args:
        geom: Any Shapely geometry.

    Returns:
        The first coordinate as \`\`(x, y)\`\`, or \`\`None\`\` for empty geometry.
    """
    if geom is None or geom.is_empty:
        return None
    if geom.geom_type == "Point":
        return (geom.x, geom.y)
    if geom.geom_type in ("LineString", "LinearRing"):
        x, y = geom.coords[0][:2]
        return (x, y)
    if geom.geom_type == "Polygon":
        x, y = geom.exterior.coords[0][:2]
        return (x, y)
    for part in getattr(geom, "geoms", []):
        found = _first_coordinate(part)
        if found is not None:
            return found
    return None


def _validity_anchor(reason: str, geom: Any) -> Optional[tuple[float, float]]:
    """Choose a marker location for an invalid geometry.

    Prefers the \`\`[x y]\`\` location embedded in a GEOS
    :func:\`~shapely.validation.explain_validity\` message (e.g.
    \`\`"Self-intersection[2 2]"\`\`); falls back to the geometry's first
    coordinate.

    Args:
        reason: The \`\`explain_validity\`\` message.
        geom: The invalid Shapely geometry.

    Returns:
        The marker \`\`(x, y)\`\`, or \`\`None\`\` when no coordinate exists at all.
    """
    import re  # noqa: PLC0415 - tiny stdlib import, keep local like the engines

    match = re.search(r"\\[([-+0-9.eE]+)\\s+([-+0-9.eE]+)\\]", reason)
    if match:
        try:
            return (float(match.group(1)), float(match.group(2)))
        except ValueError:
            pass
    return _first_coordinate(geom)


def _check_validity(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Report features with invalid geometry as a marker point layer.

    Mirrors the client tool: each invalid feature produces one point feature
    with \`\`feature_index\`\` and a \`\`detail\`\` message. Unlike the DuckDB client
    engine (a bare valid/invalid verdict), Shapely's \`\`explain_validity\`\`
    supplies the reason and, when GEOS embeds one, the problem location.
    """
    from shapely.validation import explain_validity  # noqa: PLC0415

    gdf = _load_gdf(geojson, "Input layer")
    markers: list[dict] = []
    missing = 0
    invalid = 0
    for index, geom in enumerate(gdf.geometry):
        if geom is None or geom.is_empty:
            missing += 1
            continue
        if geom.is_valid:
            continue
        # Count the feature as invalid even when no marker location can be
        # resolved, so the summary never understates the problem.
        invalid += 1
        reason = explain_validity(geom)
        anchor = _validity_anchor(reason, geom)
        if anchor is None:
            continue
        markers.append(
            {
                "type": "Feature",
                "properties": {"feature_index": index, "detail": reason},
                "geometry": {"type": "Point", "coordinates": list(anchor)},
            }
        )
    checked = len(gdf) - missing
    message = f"Checked {checked} feature(s): {invalid} invalid"
    if missing:
        message += f", {missing} without geometry"
    messages = [message]
    if invalid == 0:
        messages.append("No invalid geometries found")
    return {"type": "FeatureCollection", "features": markers}, messages


def _fix_geometries(
    geojson: Optional[dict], overlay: Optional[dict], parameters: dict[str, Any]
) -> tuple[dict, list[str]]:
    """Repair invalid geometries with \`\`make_valid\`\`; valid features pass through.

    A repair that raises or produces empty geometry leaves the original
    geometry unchanged (and is counted), matching the client tool's behavior.
    """
    from shapely.validation import make_valid  # noqa: PLC0415

    gdf = _load_gdf(geojson, "Input layer")
    fixed = 0
    unfixable = 0

    def _repair(geom: Any) -> Any:
        nonlocal fixed, unfixable
        if geom is None or geom.is_empty or geom.is_valid:
            return geom
        try:
            repaired = make_valid(geom)
        except Exception:  # noqa: BLE001 - keep the original geometry
            unfixable += 1
            return geom
        if repaired is None or repaired.is_empty:
            unfixable += 1
            return geom
        fixed += 1
        return repaired

    gdf["geometry"] = gdf.geometry.apply(_repair)
    if fixed == 0 and unfixable == 0:
        message = "All geometries are already valid — nothing to fix"
    else:
        message = f"Fixed {fixed} invalid geometr{'y' if fixed == 1 else 'ies'}"
        if unfixable:
            message += f"; {unfixable} could not be repaired and were left unchanged"
    return _to_feature_collection(gdf), [message]


# tool_id -> handler(geojson, overlay, parameters) -> (feature_collection, messages)
_DISPATCH: dict[str, Callable[..., tuple[dict, list[str]]]] = {
    "buffer": _buffer,
    "centroids": _centroids,
    "convex-hull": _convex_hull,
    "dissolve": _dissolve,
    "bounding-box": _bounding_box,
    "simplify": _simplify,
    "clip": _clip,
    "intersection": lambda g, o, p: _overlay_op(g, o, p, "intersection"),
    "difference": lambda g, o, p: _overlay_op(g, o, p, "difference"),
    "union": _union,
    "spatial-join": _spatial_join,
    "attribute-join": _attribute_join,
    "select-by-value": _select_by_value,
    "select-by-location": _select_by_location,
    "reproject": _reproject,
    "explode": _explode,
    "aggregate": _aggregate,
    "smooth": _smooth,
    "voronoi": _voronoi,
    "check-validity": _check_validity,
    "fix-geometries": _fix_geometries,
}


def run_vector_tool(
    tool_id: str,
    geojson: Optional[dict] = None,
    overlay: Optional[dict] = None,
    parameters: Optional[dict[str, Any]] = None,
) -> tuple[dict, list[str]]:
    """Run a single vector geometry operation.

    Args:
        tool_id: One of the keys in :data:\`_DISPATCH\`.
        geojson: The input layer as a GeoJSON FeatureCollection dict.
        overlay: The overlay layer for two-layer tools (clip/overlay/union).
        parameters: Tool-specific parameters (e.g. \`\`distance\`\`, \`\`units\`\`).

    Returns:
        A \`\`(feature_collection, messages)\`\` tuple where \`\`feature_collection\`\`
        is a GeoJSON FeatureCollection dict and \`\`messages\`\` is a list of log
        strings.

    Raises:
        VectorInputTooLarge: An input layer exceeds :data:\`MAX_FEATURES\`.
        ValueError: Unknown \`\`tool_id\`\` or invalid input/parameters.
    """
    if not tool_id:
        raise ValueError("tool_id is required")
    handler = _DISPATCH.get(tool_id)
    if handler is None:
        raise ValueError(f"Unknown vector tool: {tool_id!r}")

    _check_size(geojson, "Input layer")
    _check_size(overlay, "Overlay layer")

    return handler(geojson, overlay, parameters or {})


def run_vector_tool_json(payload: str) -> str:
    """JSON-string wrapper around :func:\`run_vector_tool\` for the Pyodide boundary.

    Takes a JSON string \`\`{tool_id, geojson, overlay, parameters}\`\` and returns a
    JSON string \`\`{geojson, messages}\`\`. Errors propagate as exceptions for the
    caller (the Pyodide worker) to translate.

    Args:
        payload: JSON-encoded request object.

    Returns:
        JSON-encoded \`\`{"geojson": ..., "messages": [...]}\`\` result.
    """
    request = json.loads(payload)
    if not isinstance(request, dict):
        raise ValueError(f"Expected a JSON object, got {type(request).__name__}")
    geojson, messages = run_vector_tool(
        request.get("tool_id"),
        request.get("geojson"),
        request.get("overlay"),
        request.get("parameters") or {},
    )
    return json.dumps({"geojson": geojson, "messages": messages})
`;function xn(c){const t=c.replace(/\s+$/,"").split(/\r?\n/);let _=-1;for(let d=t.length-1;d>=0;d--)if(t[d].startsWith("Traceback (most recent call last):")){_=d;break}if(_===-1)return c;let j=-1;for(let d=_+1;d<t.length;d++)if(t[d]!==""&&!/^\s/.test(t[d])){j=d;break}return j===-1?c:t.slice(j).join(`
`).trim().replace(/^ValueError: /,"")||c}var jn=12e4,kn=3e5,J=null,Sn=0,C=new Map,ae=new Set;function En(c){return ae.add(c),()=>ae.delete(c)}function Tn(c){for(const t of ae)t(c)}function Nn(){return"/pyodide/pyodide-worker.js"}function An(){const c=$e(),t=new Worker(Nn()),_=new Promise((j,d)=>{let N,S=!1;const v=E=>{if(!S){S=!0,N&&clearTimeout(N),t.terminate(),J=null;for(const[m,w]of C)C.delete(m),w.reject(new Error(E))}};N=setTimeout(()=>{const E="Timed out loading the Python runtime. Check your connection and try again.";v(E),d(new Error(E))},jn),t.onmessage=E=>{const m=E.data??{};switch(m.type){case"progress":Tn(m.phase);break;case"ready":N&&clearTimeout(N),j();break;case"result":{const w=C.get(m.id);w&&(C.delete(m.id),w.resolve({geojson:m.geojson,messages:m.messages}));break}case"error":{const w=xn(m.message||"Pyodide error");if(m.id===void 0)v(w),d(new Error(w));else{const D=C.get(m.id);D&&(C.delete(m.id),D.reject(new Error(w)))}break}}},t.onerror=E=>{const m=E.message||"Pyodide worker failed";v(m),d(new Error(m))}});return t.postMessage({type:"init",indexURL:c,vectorOpsSource:wn}),_.then(()=>({worker:t}))}function On(){return J??=An().catch(c=>{throw J=null,c}),J}async function In(c){const{worker:t}=await On(),_=Sn++;return new Promise((j,d)=>{const N=setTimeout(()=>{if(C.has(_)){C.delete(_),t.terminate(),J=null;for(const[S,v]of C)C.delete(S),v.reject(new Error("Pyodide worker was reset after a timeout."));d(new Error("The Python (Pyodide) operation timed out."))}},kn);C.set(_,{resolve:S=>{clearTimeout(N),j(S)},reject:S=>{clearTimeout(N),d(S)}}),t.postMessage({type:"run",id:_,request:c})})}var s=be(vn(),1),a=be(bn(),1);function Pn(){const c=[];for(const t of ie){const _=t.group??"Tools";let j=c.find(d=>d.group===_);j||(j={group:_,tools:[]},c.push(j)),j.tools.push(t)}return c}var z="__geolibre_cleared_aoi__";function Ee(c){if(!c||typeof c!="object"||Array.isArray(c))return!1;const t=c;return(t.type==="Polygon"||t.type==="MultiPolygon")&&Array.isArray(t.coordinates)}function Rn({mapControllerRef:c}){const{t}=ln(),_=R(e=>e.ui.vectorToolOpen),j=R(e=>e.setVectorToolOpen),d=qe(_!==null),N=R(e=>e.addGeoJsonLayer),S=R(e=>e.appParameters),v=R(e=>e.ui.processingRerun),E=R(e=>e.setProcessingRerun),m=_!==null,[w,D]=(0,s.useState)(_??ie[0].id),[g,M]=(0,s.useState)({}),[A,se]=(0,s.useState)(!1),[H,X]=(0,s.useState)({}),[h,$]=(0,s.useState)("client"),[K,B]=(0,s.useState)([]),[Y,le]=(0,s.useState)(!1),[Q,de]=(0,s.useState)(null),[ce,ue]=(0,s.useState)(!1),pe=(0,s.useRef)(null),fe=(0,s.useRef)(null),O=(0,s.useRef)(null),q=(0,s.useRef)(null),o=(0,s.useMemo)(()=>xe(w)??ie[0],[w]),ge=(0,s.useMemo)(()=>Ke(),[]);(0,s.useEffect)(()=>{if(m)return;const e=q.current;q.current=null,e&&M(n=>Ce(n,o,e))},[m,o]),(0,s.useEffect)(()=>{_&&D(_)},[_]);const Z=(0,s.useRef)(h);Z.current=h,(0,s.useEffect)(()=>{const e=o.requiresSidecar?"sidecar":o.supportsSidecar?Z.current:"client",n=e!=="client"||je.has(o.id);M(we(o,{carriedLayerId:q.current,layers:R.getState().layers,supportsBatchOnly:n})),X({}),B([]),e!==Z.current&&$(e)},[o]),(0,s.useEffect)(()=>{if(!m||!v||v.kind!=="vector")return;const e=Ue(v.toolId,v.parameters);if(!xe(e.toolId)){B(u=>[...u,`Error: ${t("processing.history.toolUnavailable",{toolId:v.toolId})}`]),E(null);return}if(e.toolId!==o.id){w!==e.toolId&&D(e.toolId);return}const n={...we(o),...e.parameters},r=Re(o),l=r?n[r.id]:void 0;v.carryLayerAcrossTools&&typeof l=="string"&&R.getState().layers.some(u=>u.id===l)?q.current=l:q.current=null,M(n),se(!1),X({}),(v.engine==="client"||v.engine==="sidecar"||v.engine==="pyodide")&&$((v.engine,v.engine)),E(null),v.autoRun&&ue(!0)},[m,v,o,w,E,t]),(0,s.useEffect)(()=>{if(w!=="dggs-grid"||g.source!=="bbox"||g.west!==void 0||g.south!==void 0||g.east!==void 0||g.north!==void 0)return;const e=c.current?.getViewBounds();if(!e)return;const n=r=>Number(r.toFixed(6));M(r=>({...r,west:n(e[0]),south:n(e[1]),east:n(e[2]),north:n(e[3])}))},[w,g.source,c]),(0,s.useEffect)(()=>{if(!m)return;let e=!1;return on().then(n=>{e||de(n.available)}).catch(()=>{e||de(!1)}),()=>{e=!0}},[m]),(0,s.useEffect)(()=>{pe.current?.scrollIntoView({block:"end"})},[K]);const ee=(0,s.useRef)(null),G=(0,s.useCallback)(e=>{e.startsWith("Error:")&&(ee.current=e.slice(6).trim()),B(n=>[...n,e])},[]),me=h!=="client"||je.has(o.id),Te=(0,s.useCallback)(e=>d.filter(n=>Ge(n,e,me)),[d,me]),ye=(0,s.useMemo)(()=>{const n=new Map;if(!m)return n;for(const r of d){if(r.type!=="geojson")continue;const l=Fe(r);if(l&&!r.geojson){n.set(r.id,Ve(l));continue}if(!r.geojson)continue;const u=new Set;for(const b of r.geojson.features.slice(0,1e3))for(const P of Object.keys(b.properties??{}))u.add(P);n.set(r.id,[...u])}return n},[d,m]),Ne=(0,s.useCallback)(e=>{const n=g[e.fieldSource??"layer"];return n&&ye.get(n)||[]},[ye,g]),Ae=(0,s.useCallback)((e,n)=>{M(r=>{const l={...r,[e]:n};for(const u of o.parameters)u.type==="field"&&(u.fieldSource??"layer")===e&&(l[u.id]=void 0);return l})},[o]),W=(0,s.useCallback)(e=>Pe(e,g),[g]),I=(0,s.useMemo)(()=>{const e={};for(const[n,r]of Object.entries(H))r&&(e[n]=r);return Object.keys(e).length>0?e:void 0},[H]),he=(0,s.useCallback)((e,n,r,l)=>{const u=A&&h==="client";if(!n.features.length&&!u){G(`No features produced for "${e}"`);return}const b=Xe(e,R.getState().layers),P={...g};if(u)for(const p of o.parameters){if(p.type!=="layer")continue;const x=P[p.id];(x===z||Ee(x))&&delete P[p.id]}const L=u?{kind:"vector-tool",toolId:o.id,parameters:P,...I?{parameterBindings:I}:{},autoUpdate:!0}:void 0,k=r||l?{...r?{crsTransform:r}:{},...l?{crsTransformSourceExpression:l}:{}}:void 0,V=L||k?{...L?{derivation:L}:{},...k?{metadata:k}:{}}:void 0,i=N(b,n,void 0,null,V);He(i),fe.current?.addOutputLayer(b);const f=R.getState().layers.find(p=>p.id===i);f&&n.features.length>0&&Me()&&c.current?.fitLayer(f)},[N,G,c,A,h,o.id,o.parameters,g,I]),ne=(0,s.useCallback)(async(e,n,r)=>{const{appendLog:l,addResultLayer:u}=r,b=d.find(p=>p.id===g.layer),P=d.find(p=>p.id===g.overlay),L=oe(b),k=P?oe(P):void 0;if(!L){const p="input layer no longer exists in the project";return l(`Error: ${p}`),p}if(g.overlay&&!k){const p="overlay layer no longer exists in the project";return l(`Error: ${p}`),p}l(`Running "${o.name}" ${e}...`);const V=await n({tool_id:o.id,geojson:L,overlay:k,parameters:g});for(const p of V.messages)l(p);const i=V.geojson;if(i?.type==="FeatureCollection"&&Array.isArray(i.features))return u(o.name,i),null;const f="engine returned invalid GeoJSON";return l(`Error: ${f}`),f},[d,g,o]),te=(0,s.useCallback)(async()=>{B([]),ee.current=null;for(const i of o.parameters){if(!i.required||!W(i)||A&&h==="client"&&I?.[i.id])continue;const f=g[i.id];if(!(i.type==="layer"&&f===z)&&(f===void 0||f===""||f===null||Array.isArray(f)&&f.length===0||i.type==="number"&&Number.isNaN(f))){G(`Error: "${i.label}" is required`);return}}const e=new Map(S.map(i=>[i.id,i])),n=h==="client"&&A&&I?De({kind:"vector-tool",toolId:o.id,parameters:g,parameterBindings:I},e,void 0,o.parameters):{parameters:{...g},syntheticLayers:[]},r={...n.parameters};if(h==="client"&&A&&I)for(const[i,f]of Object.entries(I)){const p=e.get(f),x=o.parameters.find(T=>T.id===i);p?.type==="aoi"&&(p.value?r[i]=p.value:x?.type==="layer"&&i!=="layer"?r[i]=z:delete r[i])}if(h==="client")for(const i of o.parameters){if(i.type!=="layer")continue;const f=n.parameters[i.id];if(Ee(f)){const p=`__geolibre_history_aoi_${i.id}`;n.syntheticLayers.push({id:p,name:i.label,geojson:{type:"FeatureCollection",features:[{type:"Feature",properties:{},geometry:f}]}}),n.parameters[i.id]=p}}const l=new Map;if(h==="client"&&A)for(const i of o.parameters){if(i.type!=="layer"&&i.type!=="layers")continue;const f=n.parameters[i.id],p=typeof f=="string"?[f]:Array.isArray(f)?f:[];for(const x of p){if(typeof x!="string")continue;const T=d.find(y=>y.id===x);T&&l.set(x,T.geojson??T.datasetId??T.geoarrow)}}O.current?.abort();const u=new AbortController;O.current=u;const{signal:b}=u;let P=null,L;if(o.id==="reproject"){const i=String(n.parameters.source_crs??"").trim();if(i){const f=n.parameters.layer,p=typeof f=="string"?d.find(T=>T.id===f)?.name??o.name:o.name,x=await ze(i,{layerName:p,signal:b,allowContinueOnUnavailable:h!=="client"});if(b.aborted||O.current!==u)return;if(!x.proceed){O.current===u&&(O.current=null),G(t("crsTransform.warning.cancelledLog"));return}P=x.record,L=i}}const k={appendLog:i=>{b.aborted||G(i)},addResultLayer:(i,f)=>{if(!b.aborted){if(h==="client"&&A&&l.size>0){const p=R.getState().layers;for(const[x,T]of l.entries()){const y=p.find(F=>F.id===x);if(!y||(y.geojson??y.datasetId??y.geoarrow)!==T){G(t("processing.vectorTools.linkedSourceChanged",{tool:o.name}));return}}}he(i,f,P,L)}}},V=Ye({kind:"vector",toolId:o.id,toolName:o.name,engine:h,parameters:r});fe.current=V,le(!0);try{const i=async()=>{if(h==="sidecar")return ne("on the Python sidecar",an,k);if(h==="pyodide"){const y=En(F=>k.appendLog(`${F}...`));try{return await ne("in your browser (Pyodide)",In,k)}finally{y()}}const p=o.parameters.some(y=>y.type==="layer"&&y.id!=="layer"&&n.parameters[y.id]===z),x=A&&I&&Object.entries(I).some(([y,F])=>{const U=e.get(F),re=o.parameters.find(Ie=>Ie.id===y);return U?.type==="aoi"&&U.value===null&&re?.type==="layer"&&y!=="layer"});if(p||x){const y=g.layer;if(typeof y=="string"){const F=d.find(re=>re.id===y),U=oe(F);if(F&&U)return k.appendLog(t("processing.vectorTools.aoiClearedPassthrough",{layer:F.name,tool:o.name})),k.addResultLayer(o.name,{type:"FeatureCollection",features:U.features.slice()}),null}}const T={layers:n.syntheticLayers.length>0?[...d,...n.syntheticLayers.map(y=>({id:y.id,name:y.name,type:"geojson",source:{type:"geojson"},visible:!1,opacity:1,style:{...Le},metadata:{},geojson:y.geojson}))]:d,parameters:n.parameters,log:k.appendLog,fitBounds:y=>{b.aborted||c.current?.fitBounds(y)},addResultLayer:k.addResultLayer,duckdb:ge,viewportBounds:()=>c.current?.getViewBounds()??null,signal:b};return await Je(o,T),null},f=await Promise.race([i(),We(b)])??ee.current;f?V.finish("error",f):V.finish("success")}catch(i){if(b.aborted){O.current===null&&G(t("processing.vectorTools.cancelled"));return}G(`Error: ${i.message}`),V.finish("error",i.message)}finally{O.current===u&&(O.current=null),O.current===null&&le(!1)}},[o,g,h,d,G,he,ne,c,W,ge,A,I,S,t]),_e=(0,s.useCallback)(()=>{const e=O.current;O.current=null,e?.abort()},[]),ve=(0,s.useRef)(te);(0,s.useEffect)(()=>{ve.current=te}),(0,s.useEffect)(()=>{ce&&(ue(!1),ve.current())},[ce]);const Oe=(0,s.useMemo)(Pn,[]);return(0,a.jsx)(tn,{open:m,onOpenChange:e=>{e||(_e(),j(null))},children:(0,a.jsxs)(en,{className:"max-w-3xl",children:[(0,a.jsxs)(Ze,{children:[(0,a.jsx)(Qe,{children:t("processing.vectorTools.title")}),(0,a.jsx)(nn,{children:t("processing.vectorTools.description")})]}),(0,a.jsxs)("div",{className:"flex gap-4",children:[(0,a.jsx)(Se,{className:"h-[22rem] w-48 shrink-0 rounded-md border",children:(0,a.jsx)("div",{className:"p-1",children:Oe.map(e=>(0,a.jsxs)("div",{className:"mb-1",children:[(0,a.jsx)("div",{className:"px-2 py-1 text-xs font-medium text-muted-foreground",children:fn(t,e.group)}),e.tools.map(n=>(0,a.jsx)("button",{type:"button",onClick:()=>D(n.id),className:dn("w-full rounded-md px-2 py-1.5 text-start text-sm transition-colors hover:bg-accent",n.id===w&&"bg-accent font-medium text-accent-foreground"),children:un(t,"vector",n)},n.id))]},e.group))})}),(0,a.jsxs)("div",{className:"flex min-w-0 flex-1 flex-col gap-3",children:[(0,a.jsx)("p",{className:"text-sm text-muted-foreground",children:pn(t,"vector",o)}),(0,a.jsx)("div",{className:"flex flex-col gap-3",children:o.parameters.filter(W).map(e=>{const n=cn(t,"vector",o.id,e),r=(o.id==="dggs-grid"||o.id==="dggs-bin"||o.id==="dggs-compact")&&e.id==="resolution"?(()=>{const l=g.dggsType==="s2"||g.dggsType==="a5"||g.dggsType==="dggrid"||g.dggsType==="dggal"?g.dggsType:"h3",u=l==="dggal"?g.dggalType:g.dggridType,b=Be(l,typeof u=="string"?u:void 0);return{...n,max:b,label:t("processing.vectorTools.resolutionRange",{max:b})}})():n;return(0,a.jsx)(gn,{param:r,value:g[e.id],layerOptions:Te(e.geometryFilter),fieldOptions:e.type==="field"?Ne(e):void 0,onChange:l=>Ae(e.id,l)},e.id)})}),h==="client"&&(0,a.jsxs)("div",{className:"space-y-2 rounded-md border bg-muted/30 p-2",children:[(0,a.jsxs)("label",{className:"flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground",children:[(0,a.jsx)("input",{type:"checkbox",checked:A,onChange:e=>se(e.target.checked),className:"h-3.5 w-3.5 accent-primary"}),(0,a.jsx)("span",{children:t("processing.vectorTools.keepLinked")})]}),A&&S.length>0&&(0,a.jsx)("div",{className:"space-y-1.5 pt-1",children:o.parameters.filter(e=>W(e)&&(e.type==="number"||e.type==="select"||e.type==="boolean"||e.type==="string"||e.type==="layer"&&e.id!=="layer")).map(e=>{const n=S.filter(r=>{if(e.type==="layer")return r.type==="aoi";if(e.type==="number")return r.type==="number"?!0:r.type==="select"?r.options.every(l=>{const u=l.value.trim();return u!==""&&Number.isFinite(Number(u))}):!1;if(e.type==="boolean")return r.type==="boolean"?!0:r.type==="select"?r.options.every(l=>["true","false","1","0"].includes(l.value.trim().toLowerCase())):!1;if(e.type==="select"){if(r.type!=="select")return!1;const l=new Set((e.options??[]).map(u=>u.value));return r.options.every(u=>l.has(u.value))}return r.type==="select"||r.type==="number"||r.type==="boolean"});return n.length===0?null:(0,a.jsxs)("div",{className:"flex items-center justify-between gap-2 text-[11px]",children:[(0,a.jsx)("span",{className:"truncate text-muted-foreground",children:t("processing.vectorTools.bindParameter",{name:e.label})}),(0,a.jsxs)("select",{value:H[e.id]??"",onChange:r=>X(l=>({...l,[e.id]:r.target.value})),"aria-label":t("processing.vectorTools.bindParameter",{name:e.label}),className:"h-6 max-w-[11rem] rounded border bg-background px-1.5 text-[11px]",children:[(0,a.jsx)("option",{value:"",children:t("processing.vectorTools.bindNone")}),n.map(r=>(0,a.jsxs)("option",{value:r.id,children:[r.label," (",r.id,")"]},r.id))]})]},e.id)})})]}),o.supportsSidecar||o.requiresSidecar?(0,a.jsxs)("div",{className:"flex flex-col gap-1",children:[(0,a.jsxs)(rn,{className:"flex items-center gap-1.5 text-xs",children:[(0,a.jsx)(hn,{className:"h-3.5 w-3.5"})," ",t("processing.vectorTools.engine")]}),(0,a.jsxs)(sn,{value:h,onChange:e=>$(e.target.value),children:[(0,a.jsx)("option",{value:"client",disabled:o.requiresSidecar,children:t("processing.vectorTools.engineClient")}),(0,a.jsx)("option",{value:"sidecar",children:t("processing.vectorTools.engineSidecar")}),(0,a.jsx)("option",{value:"pyodide",children:t("processing.vectorTools.enginePyodide")})]}),h==="sidecar"&&Q===null?(0,a.jsx)("p",{className:"text-xs text-muted-foreground",children:t("processing.vectorTools.checkingSidecar")}):null,h==="sidecar"&&Q===!1?(0,a.jsx)("p",{className:"text-xs text-destructive",children:o.requiresSidecar?t("processing.vectorTools.sidecarUnavailablePyodide"):t("processing.vectorTools.sidecarUnavailableClient")}):null,h==="pyodide"?(0,a.jsx)("p",{className:"text-xs text-muted-foreground",children:t("processing.vectorTools.pyodideNote")}):null]}):null,(0,a.jsxs)("div",{className:"flex gap-2",children:[(0,a.jsxs)(ke,{onClick:te,disabled:Y||h==="sidecar"&&Q!==!0,className:"gap-2",children:[Y?(0,a.jsx)(mn,{className:"h-4 w-4 animate-spin"}):(0,a.jsx)(yn,{className:"h-4 w-4"}),t("processing.vectorTools.run")]}),Y?(0,a.jsxs)(ke,{variant:"outline",onClick:_e,className:"gap-2",children:[(0,a.jsx)(_n,{className:"h-4 w-4"}),t("processing.vectorTools.cancel")]}):null]}),(0,a.jsxs)(Se,{className:"h-24 rounded-md border bg-muted/30 p-2 font-mono text-xs",children:[K.length===0?(0,a.jsx)("span",{className:"text-muted-foreground",children:t("processing.vectorTools.outputPlaceholder")}):K.map((e,n)=>(0,a.jsx)("div",{className:"whitespace-pre-wrap",children:e},n)),(0,a.jsx)("div",{ref:pe})]})]})]})]})})}export{Rn as VectorToolsDialog};
