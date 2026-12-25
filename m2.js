/**
 * M2 declarative document changes for the GeoLibre workbench.
 *
 * Pure functions only: apply/validate typed ops on a GeoLibre project JSON
 * object, produce a bounded diff summary and fingerprint the document part of
 * the project. The Host owns previews, revisions, persistence and policy.
 *
 * Ops (GWB v1):
 *   layer.setStyle      { layerId, style }        merge a partial LayerStyle
 *   layer.setVisibility { layerId, visible }
 *   layer.setFilter     { layerId, expression }   MapLibre boolean filter or null
 *   layer.add           { layer } | { geojson, name?, style?, id? }
 *   layer.remove        { layerId }
 *   legend.set          { legend } | { layerId, legend }  global LegendConfig or
 *                                                     per-layer custom legend entry
 */
import { createHash } from 'node:crypto'

export class M2Error extends Error {
  constructor(code, message, details = {}) {
    super(message)
    this.name = 'M2Error'
    this.code = code
    this.details = details
  }
}

export function clone(value) { return value === undefined ? undefined : JSON.parse(JSON.stringify(value)) }
function isPlain(v) { return !!v && typeof v === 'object' && !Array.isArray(v) }
function isFiniteNumber(v) { return typeof v === 'number' && Number.isFinite(v) }
function isHex6(v) { return typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) }
function isHexColor(v) { return typeof v === 'string' && /^#[0-9a-fA-F]{3}$|^#[0-9a-fA-F]{6}$/.test(v) }
function isCssColor(v) { return typeof v === 'string' && /^(#[0-9a-fA-F]{3,8}|rgba?\([0-9.,\s%]+\))$/.test(v) }
export function sha256Hex(value) { return createHash('sha256').update(value).digest('hex') }

export function viewFingerprint(vp) {
  const round = (v) => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toFixed(5)) : v)
  if (!vp) return ''
  const pick = {
    center: Array.isArray(vp.center) ? vp.center.map(round) : null,
    zoom: round(vp.zoom),
    bearing: round(vp.bearing ?? 0),
    pitch: round(vp.pitch ?? 0),
  }
  return createHash('sha256').update(JSON.stringify(pick)).digest('hex').slice(0, 16)
}

/** Fingerprint only document content: mapView and transient selection do not count. */
export function documentFingerprint(project) {
  if (!project || typeof project !== 'object') return ''
  const copy = { ...project }
  for (const key of ['mapView', 'selectedLayerId', 'selectedLayerIds', 'selectedFeatureId', 'selectedFeatureIds', 'selectedFeatures']) delete copy[key]
  return createHash('sha256').update(JSON.stringify(copy)).digest('hex').slice(0, 16)
}

export const STYLE_KEYS = new Set([
  'minZoom', 'maxZoom', 'fillColor', 'strokeColor', 'strokeWidth', 'strokeWidthUnit', 'strokeOpacity', 'strokeDash', 'strokeBlur',
  'fillOpacity', 'circleRadius', 'textColor', 'textHaloColor', 'textHaloWidth', 'textSize', 'labels', 'extrusionEnabled',
  'extrusionColor', 'extrusionOpacity', 'extrusionHeightProperty', 'extrusionHeightScale', 'extrusionBase', 'extrusionBaseProperty',
  'extrusionBaseScale', 'extrusionFloorHeight', 'extrusionAdvancedStyleEnabled', 'extrusionColorExpression',
  'extrusionHeightExpression', 'extrusionBaseExpression', 'elevation3dEnabled', 'elevation3dVerticalScale', 'elevation3dOffset',
  'vectorStyleMode', 'vectorStyleProperty', 'vectorStyleClassCount', 'vectorStyleColorRamp', 'vectorStyleClassificationScheme',
  'vectorStyleStops', 'vectorStyleExpression', 'vectorRules', 'proportionalSizeEnabled', 'proportionalSizeProperty',
  'proportionalSizeMinValue', 'proportionalSizeMaxValue', 'proportionalSizeMinRadius', 'proportionalSizeMaxRadius', 'fillPattern',
  'fillPatternColor', 'fillPatternSvg', 'markerEnabled', 'markerShape', 'markerColor', 'markerSize', 'markerSvg',
  'simpleStyleEnabled', 'diagramType', 'diagramFields', 'diagramSizeMode', 'diagramSize', 'diagramSizeProperty',
  'diagramMinZoom', 'diagramDeclutter', 'pointRenderer', 'heatmapRadius', 'heatmapIntensity', 'heatmapColorRamp',
  'heatmapWeightProperty', 'clusterRadius', 'clusterMaxZoom', 'invertedFillEnabled', 'lineDecoration', 'lineDecorationColor',
  'lineDecorationSize', 'lineDecorationSpacing', 'geometryGenerator', 'geometryGeneratorBufferDistance',
  'geometryGeneratorBufferProperty', 'geometryGeneratorFillColor', 'geometryGeneratorStrokeColor', 'geometryGeneratorStrokeWidth',
  'geometryGeneratorOpacity', 'geometryGeneratorCircleRadius', 'geometryGeneratorSizeProperty', 'geometryGeneratorSizeMinValue',
  'geometryGeneratorSizeMaxValue', 'geometryGeneratorSizeMinRadius', 'geometryGeneratorSizeMaxRadius', 'rasterBrightnessMin',
  'rasterBrightnessMax', 'rasterSaturation', 'rasterContrast', 'rasterHueRotate', 'blendMode',
])

const LABEL_KEYS = new Set([
  'enabled', 'field', 'expression', 'placement', 'lineGap', 'lineGapPadding', 'lineSpacing', 'onePerPolygon', 'size', 'color',
  'haloColor', 'haloWidth', 'minZoom', 'maxZoom', 'allowOverlap', 'anchor', 'offsetX', 'offsetY', 'rotation', 'maxWidth',
  'transform', 'numberFormatEnabled', 'numberDecimals', 'numberLocale', 'dedupe', 'sizeExpression', 'colorExpression',
  'opacityExpression', 'visibilityExpression', 'priorityExpression',
])

const COLOR_KEYS = new Set(['fillColor', 'strokeColor', 'textColor', 'textHaloColor', 'extrusionColor', 'fillPatternColor', 'markerColor', 'geometryGeneratorFillColor', 'geometryGeneratorStrokeColor'])
const COLOR_OPTIONAL_KEYS = new Set(['lineDecorationColor', 'geometryGeneratorSizeProperty'])
const BOOL_KEYS = new Set(['extrusionEnabled', 'extrusionAdvancedStyleEnabled', 'elevation3dEnabled', 'proportionalSizeEnabled', 'markerEnabled', 'simpleStyleEnabled', 'diagramDeclutter', 'invertedFillEnabled'])
const STRING_KEYS = new Set([
  'strokeWidthUnit', 'vectorStyleProperty', 'vectorStyleColorRamp', 'vectorStyleClassificationScheme', 'vectorStyleExpression',
  'extrusionHeightProperty', 'extrusionBaseProperty', 'extrusionColorExpression', 'extrusionHeightExpression', 'extrusionBaseExpression',
  'fillPattern', 'fillPatternColor', 'fillPatternSvg', 'markerShape', 'markerColor', 'markerSvg', 'diagramType', 'diagramSizeMode',
  'diagramSizeProperty', 'pointRenderer', 'heatmapColorRamp', 'heatmapWeightProperty', 'lineDecoration', 'lineDecorationColor',
  'geometryGenerator', 'geometryGeneratorBufferProperty', 'geometryGeneratorSizeProperty', 'blendMode', 'strokeWidthUnit',
  'proportionalSizeProperty', 'vectorStyleMode',
])
const ENUMS = {
  strokeWidthUnit: ['pixels', 'meters'],
  vectorStyleMode: ['single', 'graduated', 'categorized', 'rule-based', 'expression'],
  vectorStyleClassificationScheme: ['equal-interval', 'quantile', 'natural-breaks', 'standard-deviation', 'geometric-interval', 'manual'],
  fillPattern: ['none', 'hatch', 'cross-hatch', 'horizontal', 'vertical', 'dots', 'svg'],
  markerShape: ['circle', 'square', 'triangle', 'diamond', 'star', 'cross', 'pin', 'custom'],
  diagramType: ['none', 'pie', 'donut', 'bar', 'stacked-bar'],
  diagramSizeMode: ['fixed', 'sum', 'attribute'],
  pointRenderer: ['single', 'heatmap', 'cluster'],
  lineDecoration: ['none', 'arrow', 'triangle', 'circle', 'square'],
  geometryGenerator: ['none', 'centroid', 'bounding-box', 'convex-hull', 'buffer'],
  blendMode: ['normal', 'multiply', 'screen', 'lighten', 'add'],
}
const NUM_BOUNDS = {
  minZoom: [0, 24], maxZoom: [0, 24], strokeWidth: [0, 100], strokeOpacity: [0, 1], strokeBlur: [0, 100],
  fillOpacity: [0, 1], circleRadius: [0, 200], textHaloWidth: [0, 50], textSize: [0, 200], extrusionOpacity: [0, 1],
  extrusionHeightScale: [0, 100000], extrusionBaseScale: [0, 100000], extrusionFloorHeight: [0, 100000],
  elevation3dVerticalScale: [0.001, 1000], elevation3dOffset: [-100000, 100000], vectorStyleClassCount: [1, 12],
  proportionalSizeMinRadius: [0, 200], proportionalSizeMaxRadius: [0, 200], markerSize: [0, 500], diagramSize: [0, 1000],
  diagramMinZoom: [0, 24], heatmapRadius: [0, 200], heatmapIntensity: [0, 100], clusterRadius: [0, 500], clusterMaxZoom: [0, 24],
  lineDecorationSize: [0, 200], lineDecorationSpacing: [0, 2000], geometryGeneratorStrokeWidth: [0, 100],
  geometryGeneratorOpacity: [0, 1], geometryGeneratorCircleRadius: [0, 200], rasterBrightnessMin: [0, 1], rasterBrightnessMax: [0, 1],
  rasterSaturation: [-1, 1], rasterContrast: [-1, 1], rasterHueRotate: [0, 360],
}
const NUM_KEYS = new Set([
  'minZoom', 'maxZoom', 'strokeWidth', 'strokeOpacity', 'strokeBlur', 'fillOpacity', 'circleRadius', 'textHaloWidth', 'textSize',
  'extrusionOpacity', 'extrusionHeightScale', 'extrusionBase', 'extrusionBaseScale', 'extrusionFloorHeight',
  'elevation3dVerticalScale', 'elevation3dOffset', 'vectorStyleClassCount', 'proportionalSizeMinValue', 'proportionalSizeMaxValue',
  'proportionalSizeMinRadius', 'proportionalSizeMaxRadius', 'markerSize', 'diagramSize', 'diagramMinZoom', 'heatmapRadius',
  'heatmapIntensity', 'clusterRadius', 'clusterMaxZoom', 'lineDecorationSize', 'lineDecorationSpacing',
  'geometryGeneratorBufferDistance', 'geometryGeneratorStrokeWidth', 'geometryGeneratorOpacity', 'geometryGeneratorCircleRadius',
  'geometryGeneratorSizeMinValue', 'geometryGeneratorSizeMaxValue', 'geometryGeneratorSizeMinRadius', 'geometryGeneratorSizeMaxRadius',
  'rasterBrightnessMin', 'rasterBrightnessMax', 'rasterSaturation', 'rasterContrast', 'rasterHueRotate',
])
const KNOWN_OPERATORS = new Set([
  'all', 'any', 'none', '==', '!=', '<', '<=', '>', '>=', 'in', '!in', 'has', '!has', '!', 'to-boolean', 'boolean',
  'get', 'at', 'index-of', 'slice', 'length', 'to-string', 'to-number', 'to-color', 'typeof', 'literal', 'coalesce', 'case',
  'interpolate', 'interpolate-hcl', 'interpolate-lab', 'step', 'let', 'var', 'concat', 'downcase', 'upcase', 'number-format',
  'image', 'feature-state', 'geometry-type', 'properties', 'id', 'zoom', 'heatmap-density', 'line-progress', 'accumulated',
  'distance', 'within', 'rgb', 'rgba', '+', '-', '*', '/', '%', '^', 'abs', 'acos', 'asin', 'atan', 'atan2', 'ceil', 'cos',
  'e', 'floor', 'ln', 'log10', 'log2', 'max', 'min', 'pi', 'pow', 'round', 'sin', 'sqrt', 'tan', 'resolved-locale',
])
const BOOLEAN_OPERATORS = new Set(['all', 'any', 'none', '==', '!=', '<', '<=', '>', '>=', 'in', '!in', 'has', '!has', '!', 'to-boolean', 'boolean', 'case'])

function expressionNode(node, depth, expectBoolean) {
  if (depth > 32) throw new Error('expression is nested too deeply')
  if (node === null || typeof node === 'boolean' || typeof node === 'string' || isFiniteNumber(node)) return
  if (!Array.isArray(node)) throw new Error('expression operands must be literals or arrays')
  if (node.length === 0) throw new Error('expression array is empty')
  const op = node[0]
  if (typeof op !== 'string') throw new Error('expression must start with an operator string')
  if (!KNOWN_OPERATORS.has(op)) throw new Error('unknown MapLibre expression operator: ' + op.slice(0, 40))
  if (expectBoolean && !BOOLEAN_OPERATORS.has(op)) throw new Error('operator "' + op + '" does not produce a boolean filter')
  if (op === '!' || op === 'to-boolean' || op === 'boolean') {
    if (node.length !== 2) throw new Error(op + ' expects 1 operand')
    expressionNode(node[1], depth + 1, op === '!')
    return
  }
  if (op === 'literal') return
  if (op === 'case') {
    if (node.length < 4) throw new Error('case expects at least one condition/result pair and a fallback')
    for (let i = 1; i < node.length - 1; i += 2) {
      expressionNode(node[i], depth + 1, true)
      expressionNode(node[i + 1], depth + 1, false)
    }
    expressionNode(node[node.length - 1], depth + 1, false)
    return
  }
  if (op === 'all' || op === 'any' || op === 'none') {
    if (node.length < 2) throw new Error(op + ' expects at least one operand')
    for (let i = 1; i < node.length; i++) expressionNode(node[i], depth + 1, expectBoolean)
    return
  }
  if (['==', '!=', '<', '<=', '>', '>=', 'in', '!in', 'has', '!has'].includes(op)) {
    if (node.length < 3 && op !== 'has' && op !== '!has') throw new Error(op + ' expects two operands')
    if (op === 'has' || op === '!has') {
      if (node.length < 2) throw new Error(op + ' expects a key')
      expressionNode(node[1], depth + 1, false)
      return
    }
    expressionNode(node[1], depth + 1, false)
    expressionNode(node[2], depth + 1, false)
    return
  }
  // Other operators are only accepted in value position. We check shape, not
  // the complete MapLibre type system; GeoLibre compiles the final expression.
  for (let i = 1; i < node.length; i++) expressionNode(node[i], depth + 1, false)
}

export function validateFilterExpression(expression) {
  if (!Array.isArray(expression) || expression.length < 2 || typeof expression[0] !== 'string') {
    throw new M2Error('E_VALIDATION', 'filter expression must be a non-empty array starting with an operator')
  }
  try { expressionNode(expression, 0, true) } catch (err) { throw new M2Error('E_VALIDATION', err.message) }
  return true
}

function validateNumberField(key, value, allowInteger = false) {
  if (!isFiniteNumber(value)) throw new M2Error('E_VALIDATION', 'style.' + key + ' must be a finite number')
  if (allowInteger && !Number.isInteger(value)) throw new M2Error('E_VALIDATION', 'style.' + key + ' must be an integer')
  const bounds = NUM_BOUNDS[key]
  if (bounds && (value < bounds[0] || value > bounds[1])) throw new M2Error('E_VALIDATION', 'style.' + key + ' must be between ' + bounds[0] + ' and ' + bounds[1])
}

function validateStop(stop, index, mode, allowLabel) {
  if (!isPlain(stop)) throw new M2Error('E_VALIDATION', 'vectorStyleStops[' + index + '] must be an object')
  const keys = ['value', 'color', ...(allowLabel ? ['label'] : [])]
  if (!allowLabel && Object.keys(stop).some(k => k === 'label')) {
    if (typeof stop.label !== 'string' || stop.label.length > 120) throw new M2Error('E_VALIDATION', 'vectorStyleStops[' + index + '].label must be a string up to 120 chars')
  }
  for (const k of Object.keys(stop)) if (!keys.includes(k) && k !== 'label') throw new M2Error('E_VALIDATION', 'unknown vectorStyleStops[' + index + '] field: ' + k)
  if (mode === 'graduated') { if (!isFiniteNumber(stop.value)) throw new M2Error('E_VALIDATION', 'vectorStyleStops[' + index + '].value must be a finite number for graduated symbology') }
  else if (mode === 'categorized') { if (typeof stop.value !== 'string' || !stop.value.trim()) throw new M2Error('E_VALIDATION', 'vectorStyleStops[' + index + '].value must be a non-empty string for categorized symbology') }
  else if (!(isFiniteNumber(stop.value) || (typeof stop.value === 'string' && stop.value.trim()))) throw new M2Error('E_VALIDATION', 'vectorStyleStops[' + index + '].value must be a finite number or non-empty string')
  if (!isHex6(stop.color)) throw new M2Error('E_VALIDATION', 'vectorStyleStops[' + index + '].color must be a #rrggbb hex color')
  if (stop.label !== undefined && (typeof stop.label !== 'string' || stop.label.length > 120)) throw new M2Error('E_VALIDATION', 'vectorStyleStops[' + index + '].label must be a string up to 120 chars')
}

function validateRule(rule, index) {
  if (!isPlain(rule)) throw new M2Error('E_VALIDATION', 'vectorRules[' + index + '] must be an object')
  const allowed = new Set(['id', 'label', 'filter', 'color', 'isElse', 'enabled', 'minZoom', 'maxZoom', 'parentId', 'strokeColor', 'strokeWidth', 'fillOpacity', 'circleRadius'])
  for (const k of Object.keys(rule)) if (!allowed.has(k)) throw new M2Error('E_VALIDATION', 'unknown vectorRules[' + index + '] field: ' + k)
  if (typeof rule.id !== 'string' || !rule.id) throw new M2Error('E_VALIDATION', 'vectorRules[' + index + '].id is required')
  if (typeof rule.label !== 'string') throw new M2Error('E_VALIDATION', 'vectorRules[' + index + '].label must be a string')
  if (typeof rule.filter !== 'string') throw new M2Error('E_VALIDATION', 'vectorRules[' + index + '].filter must be a JSON string')
  if (!isHex6(rule.color)) throw new M2Error('E_VALIDATION', 'vectorRules[' + index + '].color must be a #rrggbb hex color')
  if (rule.isElse !== undefined && typeof rule.isElse !== 'boolean') throw new M2Error('E_VALIDATION', 'vectorRules[' + index + '].isElse must be boolean')
  if (rule.isElse !== true) {
    let parsed
    try { parsed = JSON.parse(rule.filter) } catch { throw new M2Error('E_VALIDATION', 'vectorRules[' + index + '].filter is not valid JSON') }
    try { expressionNode(parsed, 0, true) } catch (err) { throw new M2Error('E_VALIDATION', 'vectorRules[' + index + '].filter invalid: ' + err.message) }
  }
  if (rule.enabled !== undefined && typeof rule.enabled !== 'boolean') throw new M2Error('E_VALIDATION', 'vectorRules[' + index + '].enabled must be boolean')
  if (rule.minZoom !== undefined) validateNumberField('minZoom', rule.minZoom)
  if (rule.maxZoom !== undefined) validateNumberField('maxZoom', rule.maxZoom)
  if (rule.parentId !== undefined && typeof rule.parentId !== 'string') throw new M2Error('E_VALIDATION', 'vectorRules[' + index + '].parentId must be a string')
  if (rule.strokeColor !== undefined && !isHex6(rule.strokeColor)) throw new M2Error('E_VALIDATION', 'vectorRules[' + index + '].strokeColor must be a #rrggbb hex color')
  if (rule.strokeWidth !== undefined) validateNumberField('strokeWidth', rule.strokeWidth)
  if (rule.fillOpacity !== undefined) validateNumberField('fillOpacity', rule.fillOpacity)
  if (rule.circleRadius !== undefined) validateNumberField('circleRadius', rule.circleRadius)
}

function validateLabels(labels) {
  if (!isPlain(labels)) throw new M2Error('E_VALIDATION', 'style.labels must be an object')
  for (const [k, v] of Object.entries(labels)) {
    if (!LABEL_KEYS.has(k)) throw new M2Error('E_VALIDATION', 'unknown style.labels field: ' + k)
    if (['enabled', 'lineGap', 'onePerPolygon', 'allowOverlap', 'numberFormatEnabled'].includes(k)) {
      if (typeof v !== 'boolean') throw new M2Error('E_VALIDATION', 'style.labels.' + k + ' must be boolean')
    } else if (['field', 'expression', 'color', 'haloColor', 'numberLocale', 'sizeExpression', 'colorExpression', 'opacityExpression', 'visibilityExpression', 'priorityExpression'].includes(k)) {
      if (typeof v !== 'string') throw new M2Error('E_VALIDATION', 'style.labels.' + k + ' must be a string')
    } else if (['placement', 'anchor', 'transform', 'dedupe'].includes(k)) {
      if (typeof v !== 'string') throw new M2Error('E_VALIDATION', 'style.labels.' + k + ' must be a string')
    } else if (['lineGapPadding', 'lineSpacing', 'size', 'haloWidth', 'minZoom', 'maxZoom', 'offsetX', 'offsetY', 'rotation', 'maxWidth', 'numberDecimals'].includes(k)) {
      if (!isFiniteNumber(v)) throw new M2Error('E_VALIDATION', 'style.labels.' + k + ' must be a finite number')
    }
  }
  const enums = {
    placement: ['point', 'line'], transform: ['none', 'uppercase', 'lowercase'], dedupe: ['off', 'unique', 'concatenate'],
    anchor: ['center', 'left', 'right', 'top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right'],
  }
  for (const [k, vals] of Object.entries(enums)) if (labels[k] !== undefined && !vals.includes(labels[k])) throw new M2Error('E_VALIDATION', 'style.labels.' + k + ' must be one of ' + vals.join(', '))
  for (const k of ['color', 'haloColor']) if (labels[k] !== undefined && !isHexColor(labels[k])) throw new M2Error('E_VALIDATION', 'style.labels.' + k + ' must be a hex color')
}

/** Validate a partial LayerStyle patch and cross-field constraints against the existing style. */
export function validateStylePatch(style, existing = null) {
  if (!isPlain(style)) throw new M2Error('E_VALIDATION', 'style must be an object')
  const keys = Object.keys(style)
  if (keys.length === 0) throw new M2Error('E_VALIDATION', 'style patch must contain at least one LayerStyle field')
  for (const key of keys) {
    if (!STYLE_KEYS.has(key)) throw new M2Error('E_VALIDATION', 'unknown LayerStyle field: ' + key)
    const v = style[key]
    if (COLOR_KEYS.has(key)) {
      if (key === 'fillPatternColor' && v === '') { /* normalized default can be empty */ }
      else if (!isHexColor(v)) throw new M2Error('E_VALIDATION', 'style.' + key + ' must be a hex color')
    } else if (key === 'lineDecorationColor') {
      if (v !== '' && !isHexColor(v)) throw new M2Error('E_VALIDATION', 'style.lineDecorationColor must be empty or a hex color')
    } else if (BOOL_KEYS.has(key)) {
      if (typeof v !== 'boolean') throw new M2Error('E_VALIDATION', 'style.' + key + ' must be boolean')
    } else if (ENUMS[key]) {
      if (!ENUMS[key].includes(v)) throw new M2Error('E_VALIDATION', 'style.' + key + ' must be one of ' + ENUMS[key].join(', '))
    } else if (NUM_KEYS.has(key)) {
      validateNumberField(key, v, key === 'vectorStyleClassCount')
    } else if (STRING_KEYS.has(key)) {
      if (typeof v !== 'string') throw new M2Error('E_VALIDATION', 'style.' + key + ' must be a string')
      if (key === 'vectorStyleProperty' && v.length > 160) throw new M2Error('E_VALIDATION', 'style.vectorStyleProperty is too long')
    } else if (key === 'labels') {
      validateLabels(v)
    } else if (key === 'strokeDash') {
      if (!Array.isArray(v) || v.length > 8 || v.some(n => !isFiniteNumber(n) || n < 0 || n > 100)) throw new M2Error('E_VALIDATION', 'style.strokeDash must be an array of 0-100 numbers (max 8)')
    } else if (key === 'vectorStyleStops') {
      if (!Array.isArray(v) || v.length > 80) throw new M2Error('E_VALIDATION', 'style.vectorStyleStops must be an array (max 80)')
    } else if (key === 'vectorRules') {
      if (!Array.isArray(v) || v.length > 100) throw new M2Error('E_VALIDATION', 'style.vectorRules must be an array (max 100)')
    } else if (key === 'diagramFields') {
      if (!Array.isArray(v) || v.length > 24) throw new M2Error('E_VALIDATION', 'style.diagramFields must be an array (max 24)')
      v.forEach((d, i) => { if (!isPlain(d) || typeof d.property !== 'string' || !isHexColor(d.color)) throw new M2Error('E_VALIDATION', 'style.diagramFields[' + i + '] needs property and hex color') })
    } else if (key === 'vectorStyleClassCount') {
      validateNumberField(key, v, true)
    } else {
      // Remaining historical fields are numeric (proportional size limits etc.).
      if (!isFiniteNumber(v)) throw new M2Error('E_VALIDATION', 'style.' + key + ' must be a finite number')
    }
  }
  const merged = { ...(isPlain(existing) ? existing : {}), ...style }
  const mode = merged.vectorStyleMode || 'single'
  if (isFiniteNumber(merged.minZoom) && isFiniteNumber(merged.maxZoom) && merged.minZoom > merged.maxZoom) throw new M2Error('E_VALIDATION', 'style.minZoom must be <= style.maxZoom')
  if (Array.isArray(merged.vectorStyleStops)) {
    merged.vectorStyleStops.forEach((s, i) => validateStop(s, i, mode, true))
  }
  if (Array.isArray(merged.vectorRules)) merged.vectorRules.forEach((r, i) => validateRule(r, i))
  if (mode === 'graduated' || mode === 'categorized') {
    if (!merged.vectorStyleProperty || typeof merged.vectorStyleProperty !== 'string') throw new M2Error('E_VALIDATION', 'style.vectorStyleProperty is required for ' + mode + ' symbology')
    if (!Array.isArray(merged.vectorStyleStops) || merged.vectorStyleStops.length === 0) throw new M2Error('E_VALIDATION', 'style.vectorStyleStops must contain at least one stop for ' + mode + ' symbology')
  }
  if (mode === 'rule-based') {
    if (!Array.isArray(merged.vectorRules) || merged.vectorRules.length === 0) throw new M2Error('E_VALIDATION', 'style.vectorRules must contain at least one rule for rule-based symbology')
  }
  return true
}

// ── legend validation ───────────────────────────────────────────────────────
const LEGEND_KEYS = new Set(['title', 'groupByLayer', 'order', 'overrides', 'customEntries', 'panelVisible', 'panelCollapsed', 'panelPosition', 'panelWidth', 'panelHeight'])
const PANEL_POSITIONS = new Set(['top-left', 'top-right', 'bottom-left', 'bottom-right'])

function validateLegendItems(items) {
  if (!Array.isArray(items) || items.length > 100) throw new M2Error('E_VALIDATION', 'legend items must be an array (max 100)')
  items.forEach((it, i) => {
    if (!isPlain(it)) throw new M2Error('E_VALIDATION', 'legend.items[' + i + '] must be an object')
    for (const k of Object.keys(it)) if (!['label', 'color', 'shape', 'size'].includes(k)) throw new M2Error('E_VALIDATION', 'unknown legend.items[' + i + '] field: ' + k)
    if (typeof it.label !== 'string' || !it.label.trim() || it.label.length > 120) throw new M2Error('E_VALIDATION', 'legend.items[' + i + '].label must be a non-empty string (max 120)')
    if (!isCssColor(it.color)) throw new M2Error('E_VALIDATION', 'legend.items[' + i + '].color must be a hex or rgb color')
    if (it.shape !== undefined && !['square', 'circle', 'line'].includes(it.shape)) throw new M2Error('E_VALIDATION', 'legend.items[' + i + '].shape must be square, circle or line')
    if (it.size !== undefined && (!isFiniteNumber(it.size) || it.size < 0 || it.size > 200)) throw new M2Error('E_VALIDATION', 'legend.items[' + i + '].size must be 0-200')
  })
}

export function validateLegendConfigPatch(legend) {
  if (!isPlain(legend)) throw new M2Error('E_VALIDATION', 'legend must be an object')
  const keys = Object.keys(legend)
  if (keys.length === 0) throw new M2Error('E_VALIDATION', 'legend patch must contain at least one field')
  for (const k of keys) if (!LEGEND_KEYS.has(k)) throw new M2Error('E_VALIDATION', 'unknown legend field: ' + k)
  if (legend.title !== undefined && (typeof legend.title !== 'string' || !legend.title.trim() || legend.title.length > 120)) throw new M2Error('E_VALIDATION', 'legend.title must be a non-empty string (max 120)')
  if (legend.groupByLayer !== undefined && typeof legend.groupByLayer !== 'boolean') throw new M2Error('E_VALIDATION', 'legend.groupByLayer must be boolean')
  if (legend.order !== undefined) {
    if (!Array.isArray(legend.order) || legend.order.length > 200 || legend.order.some(x => typeof x !== 'string')) throw new M2Error('E_VALIDATION', 'legend.order must be an array of layer ids (max 200)')
    if (new Set(legend.order).size !== legend.order.length) throw new M2Error('E_VALIDATION', 'legend.order contains duplicate ids')
  }
  if (legend.overrides !== undefined) {
    if (!isPlain(legend.overrides) || Object.keys(legend.overrides).length > 500) throw new M2Error('E_VALIDATION', 'legend.overrides must be an object (max 500)')
    for (const [k, ov] of Object.entries(legend.overrides)) {
      if (!isPlain(ov)) throw new M2Error('E_VALIDATION', 'legend.overrides[' + k + '] must be an object')
      for (const f of Object.keys(ov)) if (!['label', 'hidden'].includes(f)) throw new M2Error('E_VALIDATION', 'legend.overrides[' + k + '] has unknown field: ' + f)
      if (ov.label !== undefined && (typeof ov.label !== 'string' || ov.label.length > 120)) throw new M2Error('E_VALIDATION', 'legend.overrides[' + k + '].label must be a string (max 120)')
      if (ov.hidden !== undefined && typeof ov.hidden !== 'boolean') throw new M2Error('E_VALIDATION', 'legend.overrides[' + k + '].hidden must be boolean')
    }
  }
  if (legend.customEntries !== undefined) {
    if (!isPlain(legend.customEntries) || Object.keys(legend.customEntries).length > 200) throw new M2Error('E_VALIDATION', 'legend.customEntries must be an object (max 200)')
    for (const [k, ce] of Object.entries(legend.customEntries)) {
      if (!isPlain(ce)) throw new M2Error('E_VALIDATION', 'legend.customEntries[' + k + '] must be an object')
      for (const f of Object.keys(ce)) if (!['title', 'items'].includes(f)) throw new M2Error('E_VALIDATION', 'legend.customEntries[' + k + '] has unknown field: ' + f)
      if (ce.title !== undefined && (typeof ce.title !== 'string' || ce.title.length > 120)) throw new M2Error('E_VALIDATION', 'legend.customEntries[' + k + '].title must be a string (max 120)')
      validateLegendItems(ce.items)
    }
  }
  for (const k of ['panelVisible', 'panelCollapsed']) if (legend[k] !== undefined && typeof legend[k] !== 'boolean') throw new M2Error('E_VALIDATION', 'legend.' + k + ' must be boolean')
  if (legend.panelPosition !== undefined && !PANEL_POSITIONS.has(legend.panelPosition)) throw new M2Error('E_VALIDATION', 'legend.panelPosition must be top-left, top-right, bottom-left or bottom-right')
  if (legend.panelWidth !== undefined && (!isFiniteNumber(legend.panelWidth) || legend.panelWidth < 120 || legend.panelWidth > 800)) throw new M2Error('E_VALIDATION', 'legend.panelWidth must be 120-800')
  if (legend.panelHeight !== undefined && (!isFiniteNumber(legend.panelHeight) || legend.panelHeight < 80 || legend.panelHeight > 1200)) throw new M2Error('E_VALIDATION', 'legend.panelHeight must be 80-1200')
  return true
}

function defaultLegend() { return { title: 'Legend', groupByLayer: true, order: [], overrides: {} } }
function ensureLegend(project) { if (!isPlain(project.legend)) project.legend = defaultLegend(); return project.legend }
function scrubLegendRefs(project, layerId) {
  const l = project.legend
  if (!isPlain(l)) return
  if (Array.isArray(l.order)) l.order = l.order.filter(id => id !== layerId)
  if (isPlain(l.overrides)) for (const k of Object.keys(l.overrides)) if (k === layerId || k.startsWith(layerId + '::')) delete l.overrides[k]
  if (isPlain(l.customEntries) && layerId in l.customEntries) delete l.customEntries[layerId]
}

// ── ops ─────────────────────────────────────────────────────────────────────
function getLayer(project, layerId, index, opName) {
  if (typeof layerId !== 'string' || !layerId) throw opErr(index, opName, 'layerId is required')
  if (isUnsafeKey(layerId)) throw opErr(index, opName, 'layerId is not allowed: ' + layerId)
  const layer = Array.isArray(project.layers) ? project.layers.find(l => l && l.id === layerId) : null
  if (!layer) throw opErr(index, opName, 'layer not found: ' + layerId, 'E_VALIDATION')
  return layer
}
function isUnsafeKey(value) { return value === '__proto__' || value === 'constructor' || value === 'prototype' }
function opErr(index, op, reason, code = 'E_VALIDATION') {
  return new M2Error(code, 'op[' + index + '] ' + op + ': ' + reason, { opIndex: index, op, reason })
}

function compact(v, max = 100) {
  if (v === undefined) return null
  if (Array.isArray(v)) {
    if (v.length > 6 && v.every(x => isPlain(x) && 'color' in x && 'value' in x)) return v.length + ' stops [' + v.slice(0, 4).map(x => x.color).join(', ') + (v.length > 4 ? ', …' : '') + ']'
    if (v.length > 6) return '[' + v.length + ' items]'
    const s = JSON.stringify(v)
    return s.length > max ? s.slice(0, max - 1) + '…' : s
  }
  if (isPlain(v)) { const s = JSON.stringify(v); return s.length > max ? s.slice(0, max - 1) + '…' : s }
  if (typeof v === 'string') return v.length > max ? v.slice(0, max - 1) + '…' : v
  return v
}
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b) }
function diffChanges(before, after, keys) {
  const changes = []
  for (const k of keys) if (!same(before?.[k], after?.[k])) changes.push({ field: k, before: compact(before?.[k]), after: compact(after?.[k]) })
  return changes
}
function slugId(name, existing) {
  const base = String(name || 'layer').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'layer'
  if (!existing.has(base)) return base
  for (let i = 2; i < 100000; i++) if (!existing.has(base + '-' + i)) return base + '-' + i
  return base + '-' + Date.now().toString(36)
}
function validateGeojson(geojson) {
  if (!isPlain(geojson)) throw new M2Error('E_VALIDATION', 'layer.add geojson must be a GeoJSON object')
  let fc
  if (geojson.type === 'FeatureCollection') fc = geojson
  else if (geojson.type === 'Feature') fc = { type: 'FeatureCollection', features: [geojson] }
  else throw new M2Error('E_VALIDATION', 'layer.add only accepts a GeoJSON FeatureCollection or Feature')
  if (!Array.isArray(fc.features)) throw new M2Error('E_VALIDATION', 'GeoJSON FeatureCollection.features must be an array')
  if (fc.features.length > 50000) throw new M2Error('E_TOO_LARGE', 'layer.add supports at most 50000 inline features')
  fc.features.forEach((f, i) => {
    if (!isPlain(f) || f.type !== 'Feature') throw new M2Error('E_VALIDATION', 'GeoJSON features[' + i + '] must be a Feature')
    if (f.properties !== null && f.properties !== undefined && !isPlain(f.properties)) throw new M2Error('E_VALIDATION', 'GeoJSON features[' + i + '].properties must be an object or null')
    if (f.geometry !== null && !isPlain(f.geometry)) throw new M2Error('E_VALIDATION', 'GeoJSON features[' + i + '].geometry must be an object or null')
  })
  return fc
}

/** Apply a typed batch atomically to a copy of project. Throws M2Error on the first invalid op. */
export function applyChangeOps(project, ops) {
  if (!isPlain(project) || !Array.isArray(project.layers)) throw new M2Error('E_VALIDATION', 'No valid project document is available')
  if (!Array.isArray(ops) || ops.length === 0) throw new M2Error('E_VALIDATION', 'ops must be a non-empty array')
  if (ops.length > 64) throw new M2Error('E_TOO_LARGE', 'A proposal may contain at most 64 ops', { maxOps: 64 })
  const next = clone(project)
  next.layers = Array.isArray(next.layers) ? next.layers : []
  for (const layer of next.layers) {
    if (!isPlain(layer) || typeof layer.id !== 'string' || !layer.id) throw new M2Error('E_VALIDATION', 'Project contains a layer without a valid string id')
    if (isUnsafeKey(layer.id)) throw new M2Error('E_VALIDATION', 'Project contains a reserved layer id: ' + layer.id)
  }
  const rows = []
  const warnings = []
  for (let i = 0; i < ops.length; i++) {
    const op = ops[i]
    if (!isPlain(op) || typeof op.op !== 'string' || !op.op) throw opErr(i, 'unknown', 'op must be an object with an op name')
    const name = op.op
    try {
      if (name === 'layer.setStyle') {
        const layer = getLayer(next, op.layerId, i, name)
        validateStylePatch(op.style, layer.style || {})
        const before = layer.style && isPlain(layer.style) ? layer.style : {}
        const after = { ...before, ...clone(op.style) }
        layer.style = after
        // GeoLibre projects serialise every layer style into the top-level
        // `styles` map, and hydration treats that legacy copy as authoritative
        // over `layer.style`. Keep both copies in sync or a reload silently
        // rolls the change back to the pre-preview style.
        if (!isPlain(next.styles)) next.styles = {}
        next.styles[layer.id] = clone(after)
        rows.push({ opIndex: i, op: name, target: layer.id, changes: diffChanges(before, after, Object.keys(op.style)) })
      } else if (name === 'layer.setVisibility') {
        if (typeof op.visible !== 'boolean') throw opErr(i, name, 'visible must be boolean')
        const layer = getLayer(next, op.layerId, i, name)
        const before = layer.visible !== false
        layer.visible = op.visible
        rows.push({ opIndex: i, op: name, target: layer.id, changes: before === op.visible ? [] : [{ field: 'visible', before, after: op.visible }] })
      } else if (name === 'layer.setFilter') {
        const layer = getLayer(next, op.layerId, i, name)
        if (op.expression === null || op.expression === undefined) {
          if (op.expression === undefined) throw opErr(i, name, 'expression is required (use null to clear)')
          const before = layer.filterExpression ?? null
          delete layer.filterExpression
          if (before !== null) rows.push({ opIndex: i, op: name, target: layer.id, changes: [{ field: 'filterExpression', before: compact(before), after: null }] })
          else rows.push({ opIndex: i, op: name, target: layer.id, changes: [] })
        } else {
          validateFilterExpression(op.expression)
          const before = layer.filterExpression ?? null
          layer.filterExpression = clone(op.expression)
          rows.push({ opIndex: i, op: name, target: layer.id, changes: before !== null && same(before, op.expression) ? [] : [{ field: 'filterExpression', before: compact(before), after: compact(op.expression) }] })
        }
      } else if (name === 'layer.add') {
        const existingIds = new Set(next.layers.map(l => l?.id))
        let spec
        if (op.layer !== undefined) {
          if (!isPlain(op.layer)) throw opErr(i, name, 'layer must be an object')
          spec = clone(op.layer)
        } else {
          // Clone the nested values up front so the returned project never aliases
          // caller-owned ops (same isolation as the op.layer form).
          spec = clone({ type: 'geojson', geojson: op.geojson, style: op.style, visible: op.visible, name: op.name, id: op.id })
          for (const k of Object.keys(spec)) if (spec[k] === undefined) delete spec[k]
        }
        if (spec.type === undefined) spec.type = 'geojson'
        if (spec.type !== 'geojson') throw opErr(i, name, 'inline layer.add only supports type "geojson"; use geolibre_project import for other formats', 'E_UNSUPPORTED')
        if (spec.geojson === undefined) {
          const fc = validateGeojson({ type: 'FeatureCollection', features: spec.features })
          spec.geojson = fc
        } else spec.geojson = validateGeojson(spec.geojson)
        delete spec.features
        if (spec.id !== undefined) {
          if (typeof spec.id !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,79}$/.test(spec.id)) throw opErr(i, name, 'layer.id must be 1-80 letters, digits, dot, colon, underscore or dash')
          if (existingIds.has(spec.id)) throw opErr(i, name, 'layer id already exists: ' + spec.id)
        } else spec.id = slugId(spec.name, existingIds)
        if (spec.name !== undefined && typeof spec.name !== 'string') throw opErr(i, name, 'name must be a string')
        if (spec.visible !== undefined && typeof spec.visible !== 'boolean') throw opErr(i, name, 'visible must be boolean')
        if (spec.style !== undefined) validateStylePatch(spec.style, {})
        else spec.style = {}
        if (spec.metadata !== undefined && !isPlain(spec.metadata)) throw opErr(i, name, 'metadata must be an object')
        if (spec.source !== undefined && !isPlain(spec.source)) throw opErr(i, name, 'source must be an object')
        spec.name = spec.name || spec.id
        spec.visible = spec.visible !== false
        // Existing contract: non-numeric opacity falls back to the default 1.
        spec.opacity = isFiniteNumber(spec.opacity) ? spec.opacity : 1
        spec.metadata = spec.metadata || {}
        spec.source = spec.source || { type: 'geojson' }
        const keys = new Set(['id', 'name', 'type', 'visible', 'opacity', 'style', 'geojson', 'metadata', 'source'])
        for (const k of Object.keys(spec)) if (!keys.has(k)) throw opErr(i, name, 'unknown layer field: ' + k)
        next.layers.push(spec)
        if (!isPlain(next.styles)) next.styles = {}
        if (isPlain(spec.style)) next.styles[spec.id] = clone(spec.style)
        rows.push({ opIndex: i, op: name, target: spec.id, changes: [{ field: 'layer', before: null, after: spec.name + ' (' + spec.geojson.features.length + ' features)' }] })
      } else if (name === 'layer.remove') {
        const layer = getLayer(next, op.layerId, i, name)
        next.layers = next.layers.filter(l => l !== layer)
        if (isPlain(next.styles)) delete next.styles[layer.id]
        delete next.selectedLayerId
        delete next.selectedLayerIds
        if (next.selectedFeatureId !== undefined) delete next.selectedFeatureId
        if (next.selectedFeatureIds !== undefined) delete next.selectedFeatureIds
        scrubLegendRefs(next, layer.id)
        if (Array.isArray(next.layerGroups)) for (const g of next.layerGroups) {
          if (isPlain(g) && Array.isArray(g.layerIds)) g.layerIds = g.layerIds.filter(id => id !== layer.id)
          if (isPlain(g) && Array.isArray(g.children)) g.children = g.children.filter(id => id !== layer.id)
        }
        rows.push({ opIndex: i, op: name, target: layer.id, changes: [{ field: 'layer', before: layer.name || layer.id, after: null }] })
      } else if (name === 'legend.set') {
        if (op.layerId !== undefined && op.layerId !== null) {
          const layer = getLayer(next, op.layerId, i, name)
          const legend = ensureLegend(next)
          const before = isPlain(legend.customEntries) && legend.customEntries[layer.id] ? legend.customEntries[layer.id] : null
          if (op.legend === null) {
            if (isPlain(legend.customEntries)) {
              delete legend.customEntries[layer.id]
              if (Object.keys(legend.customEntries).length === 0) delete legend.customEntries
            }
          } else {
            if (!isPlain(op.legend)) throw opErr(i, name, 'legend must be an object or null for a layer entry')
            for (const k of Object.keys(op.legend)) if (!['title', 'items'].includes(k)) throw opErr(i, name, 'layer legend accepts only title and items')
            if (op.legend.title !== undefined && (typeof op.legend.title !== 'string' || op.legend.title.length > 120)) throw opErr(i, name, 'legend.title must be a string (max 120)')
            validateLegendItems(op.legend.items)
            if (!isPlain(legend.customEntries)) legend.customEntries = {}
            legend.customEntries[layer.id] = clone(op.legend)
          }
          const after = legend.customEntries?.[layer.id] ?? null
          rows.push({ opIndex: i, op: name, target: layer.id, changes: same(before, after) ? [] : [{ field: 'legend.customEntries.' + layer.id, before: before ? compact(before) : null, after: after ? compact(after) : null }] })
        } else {
          if (op.legend === null) {
            const before = next.legend ?? null
            delete next.legend
            rows.push({ opIndex: i, op: name, target: 'legend', changes: before ? [{ field: 'legend', before: compact(before), after: null }] : [] })
          } else {
            validateLegendConfigPatch(op.legend)
            const before = isPlain(next.legend) ? next.legend : defaultLegend()
            const after = { ...before, ...clone(op.legend) }
            next.legend = after
            rows.push({ opIndex: i, op: name, target: 'legend', changes: diffChanges(before, after, Object.keys(op.legend)) })
          }
        }
      } else {
        throw opErr(i, name, 'unknown change op', 'E_UNSUPPORTED')
      }
    } catch (err) {
      if (err instanceof M2Error) {
        if (err.details && typeof err.details.opIndex === 'number') throw err
        throw opErr(i, name, err.message, err.code)
      }
      throw opErr(i, name, String(err?.message ?? err))
    }
  }
  const summaryLines = []
  for (const row of rows) {
    const changes = row.changes.length ? row.changes.map(c => c.field + ' ' + String(c.before === null ? '∅' : c.before) + ' → ' + String(c.after === null ? '∅' : c.after)).join('; ') : 'no effective change'
    summaryLines.push(row.op + '[' + row.target + ']: ' + changes)
  }
  let summary = summaryLines.join(' | ')
  if (summary.length > 2400) summary = summary.slice(0, 2380) + '… (truncated)'
  return { project: next, diffSummary: { summary, rows, opCount: ops.length, warnings } }
}

/** Pre-validate and return a dry-run diff without mutating the input. */
export function previewChangeOps(project, ops) { return applyChangeOps(project, ops) }

export function createUndoSummary(label, rows = []) {
  return { label: String(label || 'change').slice(0, 160), ops: rows.length }
}
