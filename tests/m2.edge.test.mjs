import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
  M2Error,
  STYLE_KEYS,
  applyChangeOps,
  clone,
  createUndoSummary,
  documentFingerprint,
  previewChangeOps,
  sha256Hex,
  validateFilterExpression,
  validateLegendConfigPatch,
  validateStylePatch,
  viewFingerprint,
} from '../m2.js'

const sample = () => JSON.parse(fs.readFileSync(new URL('../fixtures/sample.geolibre', import.meta.url), 'utf8'))

function captureThrow(fn) {
  try { fn() } catch (err) { return err }
  assert.fail('expected function to throw')
}

function throwsM2(fn, code, pattern) {
  const err = captureThrow(fn)
  assert.ok(err instanceof M2Error, 'expected M2Error but got: ' + (err && err.stack ? err.stack : String(err)))
  assert.equal(err.name, 'M2Error')
  if (code !== undefined) assert.equal(err.code, code)
  if (pattern instanceof RegExp) assert.match(err.message, pattern)
  else if (pattern !== undefined) assert.equal(err.message, pattern)
  return err
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value)
    for (const key of Object.keys(value)) deepFreeze(value[key])
  }
  return value
}

const FC = (features = []) => ({ type: 'FeatureCollection', features })
const FEATURE = { type: 'Feature', properties: { name: 'One' }, geometry: { type: 'Point', coordinates: [0, 0] } }
const rule = (over = {}) => ({ id: 'r1', label: 'Rule', filter: '["has","pop"]', color: '#112233', ...over })

test('M2Error, clone and sha256Hex behave as pure helpers', () => {
  const err = new M2Error('E_TEST', 'boom')
  assert.ok(err instanceof Error)
  assert.equal(err.name, 'M2Error')
  assert.equal(err.code, 'E_TEST')
  assert.equal(err.message, 'boom')
  assert.deepEqual(err.details, {})
  const details = { opIndex: 2 }
  assert.equal(new M2Error('E_X', 'x', details).details, details)

  assert.equal(clone(undefined), undefined)
  const source = { a: [1, { b: 2 }] }
  const copy = clone(source)
  assert.deepEqual(copy, source)
  assert.notEqual(copy, source)
  assert.notEqual(copy.a[1], source.a[1])
  copy.a[1].b = 9
  assert.equal(source.a[1].b, 2)

  assert.equal(sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
  assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  assert.match(sha256Hex('图谱'), /^[0-9a-f]{64}$/)
  assert.equal(sha256Hex(Buffer.from('abc')), sha256Hex('abc'))
})

test('validateStylePatch rejects non-objects, empty patches and unknown fields', () => {
  for (const bad of [null, undefined, [], 'fillColor', 42, true]) {
    throwsM2(() => validateStylePatch(bad), 'E_VALIDATION', 'style must be an object')
  }
  throwsM2(() => validateStylePatch({}), 'E_VALIDATION', 'style patch must contain at least one LayerStyle field')
  throwsM2(() => validateStylePatch({ fillColor: '#112233', notAField: 1 }), 'E_VALIDATION', 'unknown LayerStyle field: notAField')
  assert.equal(validateStylePatch({ fillColor: '#112233' }), true)
  assert.ok(STYLE_KEYS instanceof Set)
  assert.ok(STYLE_KEYS.size >= 90)
  for (const key of ['fillColor', 'labels', 'vectorRules', 'diagramFields', 'blendMode', 'rasterHueRotate']) assert.ok(STYLE_KEYS.has(key))
})

test('validateStylePatch validates every color field and hex format', () => {
  const colorKeys = ['fillColor', 'strokeColor', 'textColor', 'textHaloColor', 'extrusionColor', 'markerColor', 'geometryGeneratorFillColor', 'geometryGeneratorStrokeColor']
  for (const key of colorKeys) {
    assert.equal(validateStylePatch({ [key]: '#abc' }), true, key + ' 3-digit')
    assert.equal(validateStylePatch({ [key]: '#A1b2C3' }), true, key + ' 6-digit')
    for (const bad of ['red', '#1234', '#12345', '#1234567', '#12345678', '#gggggg', '', 'rgb(1,2,3)', null, undefined, 5]) {
      throwsM2(() => validateStylePatch({ [key]: bad }), 'E_VALIDATION', new RegExp('style\\.' + key + ' must be a hex color'))
    }
  }
  assert.equal(validateStylePatch({ fillPatternColor: '#abc' }), true)
  assert.equal(validateStylePatch({ fillPatternColor: '' }), true)
  throwsM2(() => validateStylePatch({ fillPatternColor: 'none' }), 'E_VALIDATION', 'style.fillPatternColor must be a hex color')
  assert.equal(validateStylePatch({ lineDecorationColor: '' }), true)
  assert.equal(validateStylePatch({ lineDecorationColor: '#DDEEFF' }), true)
  for (const bad of ['blue', '#1234', null, 5]) {
    throwsM2(() => validateStylePatch({ lineDecorationColor: bad }), 'E_VALIDATION', 'style.lineDecorationColor must be empty or a hex color')
  }
})

test('validateStylePatch validates every boolean field', () => {
  const boolKeys = ['extrusionEnabled', 'extrusionAdvancedStyleEnabled', 'elevation3dEnabled', 'proportionalSizeEnabled', 'markerEnabled', 'simpleStyleEnabled', 'diagramDeclutter', 'invertedFillEnabled']
  for (const key of boolKeys) {
    assert.equal(validateStylePatch({ [key]: true }), true)
    assert.equal(validateStylePatch({ [key]: false }), true)
    for (const bad of [1, 0, 'true', null, undefined, {}]) {
      throwsM2(() => validateStylePatch({ [key]: bad }), 'E_VALIDATION', new RegExp('style\\.' + key + ' must be boolean'))
    }
  }
})

test('validateStylePatch validates every enum field and vectorStyleMode variants', () => {
  const enums = {
    strokeWidthUnit: ['pixels', 'meters'],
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
  for (const [key, values] of Object.entries(enums)) {
    for (const value of values) assert.equal(validateStylePatch({ [key]: value }), true, key + '=' + value)
    for (const bad of ['bogus', '', 5, null]) {
      throwsM2(() => validateStylePatch({ [key]: bad }), 'E_VALIDATION', new RegExp('style\\.' + key + ' must be one of'))
    }
  }
  const modes = {
    single: null,
    graduated: { vectorStyleProperty: 'pop', vectorStyleStops: [{ value: 0, color: '#000000' }] },
    categorized: { vectorStyleProperty: 'name', vectorStyleStops: [{ value: 'A', color: '#000000' }] },
    'rule-based': { vectorRules: [rule()] },
    expression: null,
  }
  for (const [mode, existing] of Object.entries(modes)) {
    assert.equal(validateStylePatch({ vectorStyleMode: mode }, existing), true, 'mode=' + mode)
  }
  for (const bad of ['graduated ', 'GRADUATED', '', 5, null]) {
    throwsM2(() => validateStylePatch({ vectorStyleMode: bad }), 'E_VALIDATION', 'style.vectorStyleMode must be one of single, graduated, categorized, rule-based, expression')
  }
})

test('validateStylePatch enforces numeric bounds, integer counts and unbounded numeric fields', () => {
  const bounded = [
    ['minZoom', 0, 24], ['maxZoom', 0, 24], ['strokeWidth', 0, 100], ['strokeOpacity', 0, 1], ['strokeBlur', 0, 100],
    ['fillOpacity', 0, 1], ['circleRadius', 0, 200], ['textHaloWidth', 0, 50], ['textSize', 0, 200], ['extrusionOpacity', 0, 1],
    ['extrusionHeightScale', 0, 100000], ['extrusionBaseScale', 0, 100000], ['extrusionFloorHeight', 0, 100000],
    ['elevation3dVerticalScale', 0.001, 1000], ['elevation3dOffset', -100000, 100000], ['vectorStyleClassCount', 1, 12],
    ['proportionalSizeMinRadius', 0, 200], ['proportionalSizeMaxRadius', 0, 200], ['markerSize', 0, 500], ['diagramSize', 0, 1000],
    ['diagramMinZoom', 0, 24], ['heatmapRadius', 0, 200], ['heatmapIntensity', 0, 100], ['clusterRadius', 0, 500], ['clusterMaxZoom', 0, 24],
    ['lineDecorationSize', 0, 200], ['lineDecorationSpacing', 0, 2000], ['geometryGeneratorStrokeWidth', 0, 100],
    ['geometryGeneratorOpacity', 0, 1], ['geometryGeneratorCircleRadius', 0, 200], ['rasterBrightnessMin', 0, 1], ['rasterBrightnessMax', 0, 1],
    ['rasterSaturation', -1, 1], ['rasterContrast', -1, 1], ['rasterHueRotate', 0, 360],
  ]
  for (const [key, min, max] of bounded) {
    assert.equal(validateStylePatch({ [key]: min }), true, key + ' min')
    assert.equal(validateStylePatch({ [key]: max }), true, key + ' max')
    throwsM2(() => validateStylePatch({ [key]: min - 1 }), 'E_VALIDATION', new RegExp('style\\.' + key + ' must be between'))
    throwsM2(() => validateStylePatch({ [key]: max + 1 }), 'E_VALIDATION', new RegExp('style\\.' + key + ' must be between'))
    for (const nonFinite of [NaN, Infinity, -Infinity, String(min), null, '5']) {
      throwsM2(() => validateStylePatch({ [key]: nonFinite }), 'E_VALIDATION', new RegExp('style\\.' + key + ' must be a finite number'))
    }
  }
  for (let n = 1; n <= 12; n++) assert.equal(validateStylePatch({ vectorStyleClassCount: n }), true)
  throwsM2(() => validateStylePatch({ vectorStyleClassCount: 1.5 }), 'E_VALIDATION', 'style.vectorStyleClassCount must be an integer')
  throwsM2(() => validateStylePatch({ vectorStyleClassCount: 0 }), 'E_VALIDATION', 'style.vectorStyleClassCount must be between 1 and 12')
  throwsM2(() => validateStylePatch({ vectorStyleClassCount: 13 }), 'E_VALIDATION', 'style.vectorStyleClassCount must be between 1 and 12')

  const unbounded = ['extrusionBase', 'proportionalSizeMinValue', 'proportionalSizeMaxValue', 'geometryGeneratorBufferDistance', 'geometryGeneratorSizeMinValue', 'geometryGeneratorSizeMaxValue', 'geometryGeneratorSizeMinRadius', 'geometryGeneratorSizeMaxRadius']
  for (const key of unbounded) {
    assert.equal(validateStylePatch({ [key]: -5 }), true)
    assert.equal(validateStylePatch({ [key]: 1e9 }), true)
    for (const bad of ['5', null, NaN, Infinity]) {
      throwsM2(() => validateStylePatch({ [key]: bad }), 'E_VALIDATION', new RegExp('style\\.' + key + ' must be a finite number'))
    }
  }
})

test('validateStylePatch validates string fields and the vectorStyleProperty length cap', () => {
  const stringKeys = ['vectorStyleProperty', 'vectorStyleColorRamp', 'vectorStyleExpression', 'extrusionHeightProperty', 'extrusionBaseProperty', 'extrusionColorExpression', 'extrusionHeightExpression', 'extrusionBaseExpression', 'fillPatternSvg', 'markerSvg', 'diagramSizeProperty', 'heatmapColorRamp', 'heatmapWeightProperty', 'geometryGeneratorBufferProperty', 'geometryGeneratorSizeProperty', 'proportionalSizeProperty']
  for (const key of stringKeys) {
    assert.equal(validateStylePatch({ [key]: '' }), true)
    assert.equal(validateStylePatch({ [key]: 'abc' }), true)
    for (const bad of [5, null, undefined, ['x'], {}]) {
      throwsM2(() => validateStylePatch({ [key]: bad }), 'E_VALIDATION', new RegExp('style\\.' + key + ' must be a string'))
    }
  }
  assert.equal(validateStylePatch({ vectorStyleProperty: 'p'.repeat(160) }), true)
  throwsM2(() => validateStylePatch({ vectorStyleProperty: 'p'.repeat(161) }), 'E_VALIDATION', 'style.vectorStyleProperty is too long')
  assert.equal(validateStylePatch({ vectorStyleExpression: 'e'.repeat(500) }), true)
})

test('validateStylePatch validates strokeDash length and numeric bounds', () => {
  for (const good of [[], [0], [1, 2.5, 100], Array(8).fill(0)]) assert.equal(validateStylePatch({ strokeDash: good }), true)
  for (const bad of ['dash', {}, [0, 101], [-1], [NaN], [Infinity], ['1'], Array(9).fill(0)]) {
    throwsM2(() => validateStylePatch({ strokeDash: bad }), 'E_VALIDATION', 'style.strokeDash must be an array of 0-100 numbers (max 8)')
  }
})

test('validateStylePatch validates vectorStyleStops array, stop schema and value modes', () => {
  for (const bad of ['x', {}, null, { length: 0 }]) {
    throwsM2(() => validateStylePatch({ vectorStyleStops: bad }), 'E_VALIDATION', 'style.vectorStyleStops must be an array (max 80)')
  }
  throwsM2(() => validateStylePatch({ vectorStyleStops: Array.from({ length: 81 }, (_, i) => ({ value: i, color: '#000000' })) }), 'E_VALIDATION', 'style.vectorStyleStops must be an array (max 80)')
  assert.equal(validateStylePatch({ vectorStyleStops: Array.from({ length: 80 }, (_, i) => ({ value: i, color: '#000000' })) }), true)
  assert.equal(validateStylePatch({ vectorStyleStops: [] }), true)

  for (const stop of [null, [], 'x', 5]) {
    throwsM2(() => validateStylePatch({ vectorStyleStops: [stop] }), 'E_VALIDATION', 'vectorStyleStops[0] must be an object')
  }
  throwsM2(() => validateStylePatch({ vectorStyleStops: [{ value: 1, color: '#000000', extra: 1 }] }), 'E_VALIDATION', 'unknown vectorStyleStops[0] field: extra')

  const graduated = { vectorStyleMode: 'graduated', vectorStyleProperty: 'pop' }
  for (const value of ['1', null, true, {}, NaN]) {
    throwsM2(() => validateStylePatch({ vectorStyleStops: [{ value, color: '#000000' }] }, graduated), 'E_VALIDATION', 'vectorStyleStops[0].value must be a finite number for graduated symbology')
  }
  const categorized = { vectorStyleMode: 'categorized', vectorStyleProperty: 'name' }
  for (const value of ['', '   ', 5, null, true]) {
    throwsM2(() => validateStylePatch({ vectorStyleStops: [{ value, color: '#000000' }] }, categorized), 'E_VALIDATION', 'vectorStyleStops[0].value must be a non-empty string for categorized symbology')
  }
  for (const value of ['', '   ', null, true, { a: 1 }, []]) {
    throwsM2(() => validateStylePatch({ vectorStyleStops: [{ value, color: '#000000' }] }), 'E_VALIDATION', 'vectorStyleStops[0].value must be a finite number or non-empty string')
  }
  assert.equal(validateStylePatch({ vectorStyleStops: [{ value: 0, color: '#000000' }, { value: ' x ', color: '#ABCDEF' }] }), true)

  for (const color of ['#abc', 'red', '#1234567', '#12345', '', null]) {
    throwsM2(() => validateStylePatch({ vectorStyleStops: [{ value: 1, color }] }), 'E_VALIDATION', 'vectorStyleStops[0].color must be a #rrggbb hex color')
  }
  for (const label of [5, null, 'x'.repeat(121)]) {
    throwsM2(() => validateStylePatch({ vectorStyleStops: [{ value: 1, color: '#000000', label }] }), 'E_VALIDATION', 'vectorStyleStops[0].label must be a string up to 120 chars')
  }
  assert.equal(validateStylePatch({ vectorStyleStops: [{ value: 1, color: '#000000', label: '' }, { value: 2, color: '#ffffff', label: 'x'.repeat(120) }] }), true)
})

test('validateStylePatch validates vectorRules fields, filters and option types', () => {
  const existing = { vectorStyleMode: 'rule-based', vectorRules: [] }
  for (const bad of [null, [], 'r', 5]) {
    throwsM2(() => validateStylePatch({ vectorRules: [bad] }, existing), 'E_VALIDATION', 'vectorRules[0] must be an object')
  }
  throwsM2(() => validateStylePatch({ vectorRules: [rule({ extra: 1 })] }, existing), 'E_VALIDATION', 'unknown vectorRules[0] field: extra')
  for (const id of ['', 5, null]) {
    throwsM2(() => validateStylePatch({ vectorRules: [rule({ id })] }, existing), 'E_VALIDATION', 'vectorRules[0].id is required')
  }
  for (const label of [5, null, ['x']]) {
    throwsM2(() => validateStylePatch({ vectorRules: [rule({ label })] }, existing), 'E_VALIDATION', 'vectorRules[0].label must be a string')
  }
  throwsM2(() => validateStylePatch({ vectorRules: [rule({ filter: ['has', 'pop'] })] }, existing), 'E_VALIDATION', 'vectorRules[0].filter must be a JSON string')
  for (const color of ['#fff', 'red', '#1234567', null]) {
    throwsM2(() => validateStylePatch({ vectorRules: [rule({ color })] }, existing), 'E_VALIDATION', 'vectorRules[0].color must be a #rrggbb hex color')
  }
  throwsM2(() => validateStylePatch({ vectorRules: [rule({ isElse: 'yes' })] }, existing), 'E_VALIDATION', 'vectorRules[0].isElse must be boolean')
  throwsM2(() => validateStylePatch({ vectorRules: [rule({ enabled: 'yes' })] }, existing), 'E_VALIDATION', 'vectorRules[0].enabled must be boolean')
  throwsM2(() => validateStylePatch({ vectorRules: [rule({ parentId: 5 })] }, existing), 'E_VALIDATION', 'vectorRules[0].parentId must be a string')
  throwsM2(() => validateStylePatch({ vectorRules: [rule({ strokeColor: '#fff' })] }, existing), 'E_VALIDATION', 'vectorRules[0].strokeColor must be a #rrggbb hex color')

  for (const [field, bad] of [['minZoom', 25], ['minZoom', -1], ['maxZoom', 25], ['maxZoom', '5'], ['strokeWidth', 101], ['strokeWidth', -1], ['fillOpacity', 2], ['fillOpacity', -0.1], ['circleRadius', 201], ['circleRadius', '6']]) {
    throwsM2(() => validateStylePatch({ vectorRules: [rule({ [field]: bad })] }, existing), 'E_VALIDATION', new RegExp('style\\.' + field + ' must be '))
  }

  throwsM2(() => validateStylePatch({ vectorRules: [rule({ filter: '{not json' })] }, existing), 'E_VALIDATION', 'vectorRules[0].filter is not valid JSON')
  throwsM2(() => validateStylePatch({ vectorRules: [rule({ filter: '[]' })] }, existing), 'E_VALIDATION', /vectorRules\[0\]\.filter invalid: expression array is empty/)
  throwsM2(() => validateStylePatch({ vectorRules: [rule({ filter: '["get","pop"]' })] }, existing), 'E_VALIDATION', /vectorRules\[0\]\.filter invalid: operator "get" does not produce a boolean filter/)
  throwsM2(() => validateStylePatch({ vectorRules: [rule({ filter: '{"a":1}' })] }, existing), 'E_VALIDATION', /filter invalid: expression operands must be literals or arrays/)
  throwsM2(() => validateStylePatch({ vectorRules: [rule({ filter: '["all"]' })] }, existing), 'E_VALIDATION', /filter invalid: all expects at least one operand/)

  const full = rule({ isElse: false, enabled: true, minZoom: 0, maxZoom: 24, parentId: '', strokeColor: '#AABBCC', strokeWidth: 2, fillOpacity: 0.5, circleRadius: 200, label: '' })
  assert.equal(validateStylePatch({ vectorRules: [full] }, existing), true)
  assert.equal(validateStylePatch({ vectorRules: [rule({ isElse: true, filter: 'not json at all' })] }, existing), true)
})

test('validateStylePatch enforces vectorRules array limits and rule-based requirements', () => {
  const existing = { vectorStyleMode: 'rule-based', vectorRules: [] }
  const rules = (n) => Array.from({ length: n }, (_, i) => rule({ id: 'r' + i }))
  assert.equal(validateStylePatch({ vectorRules: rules(100) }, existing), true)
  throwsM2(() => validateStylePatch({ vectorRules: rules(101) }, existing), 'E_VALIDATION', 'style.vectorRules must be an array (max 100)')
  throwsM2(() => validateStylePatch({ vectorRules: 'rules' }), 'E_VALIDATION', 'style.vectorRules must be an array (max 100)')
  throwsM2(() => validateStylePatch({ vectorStyleMode: 'rule-based' }, {}), 'E_VALIDATION', 'style.vectorRules must contain at least one rule for rule-based symbology')
  throwsM2(() => validateStylePatch({ vectorStyleMode: 'rule-based' }, { vectorRules: [] }), 'E_VALIDATION', 'style.vectorRules must contain at least one rule for rule-based symbology')
  assert.equal(validateStylePatch({ vectorStyleMode: 'rule-based' }, { vectorRules: [rule()] }), true)
  assert.equal(validateStylePatch({ vectorStyleMode: 'single', vectorRules: [] }), true)
})

test('validateStylePatch validates diagramFields array entries', () => {
  assert.equal(validateStylePatch({ diagramFields: [{ property: 'pop', color: '#abc' }, { property: '', color: '#AABBCC' }] }), true)
  for (const bad of ['x', {}, null, { length: 1 }]) {
    throwsM2(() => validateStylePatch({ diagramFields: bad }), 'E_VALIDATION', 'style.diagramFields must be an array (max 24)')
  }
  const field = (property = 'pop', color = '#000000') => ({ property, color })
  assert.equal(validateStylePatch({ diagramFields: Array.from({ length: 24 }, () => field()) }), true)
  throwsM2(() => validateStylePatch({ diagramFields: Array.from({ length: 25 }, () => field()) }), 'E_VALIDATION', 'style.diagramFields must be an array (max 24)')
  for (const entry of [null, [], 'x', 5, {}, { property: 5, color: '#000000' }, { property: 'pop' }, { property: 'pop', color: 'red' }, { property: 'pop', color: '#1234' }]) {
    throwsM2(() => validateStylePatch({ diagramFields: [entry] }), 'E_VALIDATION', 'style.diagramFields[0] needs property and hex color')
  }
  throwsM2(() => validateStylePatch({ diagramFields: [field(), null] }), 'E_VALIDATION', 'style.diagramFields[1] needs property and hex color')
})

test('validateStylePatch validates labels field types, enums and colors', () => {
  const full = {
    enabled: true, field: 'name', expression: '', placement: 'line', lineGap: true, lineGapPadding: 3, lineSpacing: 250,
    onePerPolygon: true, size: 14, color: '#abc', haloColor: '#AABBCC', haloWidth: 2, minZoom: 0, maxZoom: 24,
    allowOverlap: false, anchor: 'bottom-right', offsetX: 0, offsetY: 1, rotation: 45, maxWidth: 10, transform: 'lowercase',
    numberFormatEnabled: true, numberDecimals: 2, numberLocale: 'en-US', dedupe: 'concatenate', sizeExpression: '',
    colorExpression: '', opacityExpression: '', visibilityExpression: '', priorityExpression: '',
  }
  assert.equal(validateStylePatch({ labels: full }), true)

  for (const bad of [null, undefined, [], 'labels', 5]) {
    throwsM2(() => validateStylePatch({ labels: bad }), 'E_VALIDATION', 'style.labels must be an object')
  }
  throwsM2(() => validateStylePatch({ labels: { bogus: true } }), 'E_VALIDATION', 'unknown style.labels field: bogus')
  for (const key of ['enabled', 'lineGap', 'onePerPolygon', 'allowOverlap', 'numberFormatEnabled']) {
    assert.equal(validateStylePatch({ labels: { [key]: false } }), true)
    for (const bad of ['yes', 1, null, undefined]) {
      throwsM2(() => validateStylePatch({ labels: { [key]: bad } }), 'E_VALIDATION', new RegExp('style\\.labels\\.' + key + ' must be boolean'))
    }
  }
  for (const key of ['field', 'expression', 'color', 'haloColor', 'numberLocale', 'sizeExpression', 'colorExpression', 'opacityExpression', 'visibilityExpression', 'priorityExpression', 'placement', 'anchor', 'transform', 'dedupe']) {
    for (const bad of [5, null, undefined, ['x']]) {
      throwsM2(() => validateStylePatch({ labels: { [key]: bad } }), 'E_VALIDATION', new RegExp('style\\.labels\\.' + key + ' must be a string'))
    }
  }
  for (const key of ['lineGapPadding', 'lineSpacing', 'size', 'haloWidth', 'minZoom', 'maxZoom', 'offsetX', 'offsetY', 'rotation', 'maxWidth', 'numberDecimals']) {
    for (const bad of ['5', null, undefined, NaN, Infinity]) {
      throwsM2(() => validateStylePatch({ labels: { [key]: bad } }), 'E_VALIDATION', new RegExp('style\\.labels\\.' + key + ' must be a finite number'))
    }
    assert.equal(validateStylePatch({ labels: { [key]: 0 } }), true)
  }
  for (const value of ['point', 'line']) assert.equal(validateStylePatch({ labels: { placement: value } }), true)
  for (const value of ['none', 'uppercase', 'lowercase']) assert.equal(validateStylePatch({ labels: { transform: value } }), true)
  for (const value of ['off', 'unique', 'concatenate']) assert.equal(validateStylePatch({ labels: { dedupe: value } }), true)
  for (const value of ['center', 'left', 'right', 'top', 'bottom', 'top-left', 'top-right', 'bottom-left', 'bottom-right']) assert.equal(validateStylePatch({ labels: { anchor: value } }), true)
  for (const [key, bad, values] of [['placement', 'area', 'point, line'], ['transform', 'capitalize', 'none, uppercase, lowercase'], ['dedupe', 'merge', 'off, unique, concatenate'], ['anchor', 'middle', 'center, left, right, top, bottom, top-left, top-right, bottom-left, bottom-right']]) {
    throwsM2(() => validateStylePatch({ labels: { [key]: bad } }), 'E_VALIDATION', 'style.labels.' + key + ' must be one of ' + values)
  }
  for (const key of ['color', 'haloColor']) {
    for (const bad of ['red', '#abcd', '#12', 'rgb(1,2,3)', '']) {
      throwsM2(() => validateStylePatch({ labels: { [key]: bad } }), 'E_VALIDATION', 'style.labels.' + key + ' must be a hex color')
    }
    assert.equal(validateStylePatch({ labels: { [key]: '#abc' } }), true)
    assert.equal(validateStylePatch({ labels: { [key]: '#AABBCC' } }), true)
  }
})

test('validateStylePatch merges zoom constraints with plain existing style only', () => {
  assert.equal(validateStylePatch({ minZoom: 5 }, { maxZoom: 5 }), true)
  throwsM2(() => validateStylePatch({ maxZoom: 4 }, { minZoom: 5 }), 'E_VALIDATION', 'style.minZoom must be <= style.maxZoom')
  throwsM2(() => validateStylePatch({ minZoom: 9, maxZoom: 8 }), 'E_VALIDATION', 'style.minZoom must be <= style.maxZoom')
  assert.equal(validateStylePatch({ minZoom: 1, maxZoom: 2 }, { minZoom: 10, maxZoom: 0 }), true)
  assert.equal(validateStylePatch({ minZoom: 3 }, null), true)
  assert.equal(validateStylePatch({ minZoom: 3 }, 'not an object'), true)
  assert.equal(validateStylePatch({ minZoom: 3 }, [1, 2]), true)
  assert.equal(validateStylePatch({ minZoom: 3 }, 42), true)
  assert.equal(validateStylePatch({ maxZoom: 10 }, { minZoom: 5, fillColor: '#000000' }), true)
})

test('validateStylePatch enforces graduated, categorized and rule-based cross-field requirements', () => {
  const stop = { value: 0, color: '#ffffff' }
  assert.equal(validateStylePatch({ vectorStyleMode: 'graduated', vectorStyleClassCount: 5 }, { vectorStyleProperty: 'pop', vectorStyleStops: [stop] }), true)
  assert.equal(validateStylePatch({ vectorStyleStops: [{ value: 5, color: '#000000' }] }, { vectorStyleMode: 'graduated', vectorStyleProperty: 'pop' }), true)
  assert.equal(validateStylePatch({ vectorStyleProperty: 'density' }, { vectorStyleMode: 'graduated', vectorStyleStops: [stop] }), true)
  assert.equal(validateStylePatch({ vectorStyleMode: 'categorized' }, { vectorStyleProperty: 'name', vectorStyleStops: [{ value: 'A', color: '#000000' }] }), true)

  throwsM2(() => validateStylePatch({ vectorStyleMode: 'graduated' }, { vectorStyleStops: [stop] }), 'E_VALIDATION', 'style.vectorStyleProperty is required for graduated symbology')
  throwsM2(() => validateStylePatch({ vectorStyleMode: 'graduated', vectorStyleProperty: '' }, { vectorStyleStops: [stop] }), 'E_VALIDATION', 'style.vectorStyleProperty is required for graduated symbology')
  throwsM2(() => validateStylePatch({ vectorStyleMode: 'graduated' }, { vectorStyleProperty: 5, vectorStyleStops: [stop] }), 'E_VALIDATION', 'style.vectorStyleProperty is required for graduated symbology')
  throwsM2(() => validateStylePatch({ vectorStyleMode: 'graduated' }, { vectorStyleProperty: 'pop' }), 'E_VALIDATION', 'style.vectorStyleStops must contain at least one stop for graduated symbology')
  throwsM2(() => validateStylePatch({ vectorStyleMode: 'graduated' }, { vectorStyleProperty: 'pop', vectorStyleStops: [] }), 'E_VALIDATION', 'style.vectorStyleStops must contain at least one stop for graduated symbology')
  throwsM2(() => validateStylePatch({ vectorStyleMode: 'categorized' }, { vectorStyleStops: [{ value: 'A', color: '#000000' }] }), 'E_VALIDATION', 'style.vectorStyleProperty is required for categorized symbology')
  throwsM2(() => validateStylePatch({ vectorStyleMode: 'categorized' }, { vectorStyleProperty: 'name' }), 'E_VALIDATION', 'style.vectorStyleStops must contain at least one stop for categorized symbology')
  throwsM2(() => validateStylePatch({ vectorStyleMode: 'categorized' }, { vectorStyleProperty: 'name', vectorStyleStops: [] }), 'E_VALIDATION', 'style.vectorStyleStops must contain at least one stop for categorized symbology')
  throwsM2(() => validateStylePatch({ vectorStyleMode: 'categorized' }, { vectorStyleProperty: 'name', vectorStyleStops: [stop] }), 'E_VALIDATION', 'vectorStyleStops[0].value must be a non-empty string for categorized symbology')
})

test('validateLegendConfigPatch validates global fields, panel bounds and enums', () => {
  for (const bad of [null, undefined, [], 'legend', 5]) {
    throwsM2(() => validateLegendConfigPatch(bad), 'E_VALIDATION', 'legend must be an object')
  }
  throwsM2(() => validateLegendConfigPatch({}), 'E_VALIDATION', 'legend patch must contain at least one field')
  throwsM2(() => validateLegendConfigPatch({ nope: true }), 'E_VALIDATION', 'unknown legend field: nope')

  for (const title of ['', '   ', 5, null, 'x'.repeat(121)]) {
    throwsM2(() => validateLegendConfigPatch({ title }), 'E_VALIDATION', 'legend.title must be a non-empty string (max 120)')
  }
  assert.equal(validateLegendConfigPatch({ title: 'x'.repeat(120) }), true)
  assert.equal(validateLegendConfigPatch({ title: '  Padded  ' }), true)

  for (const key of ['groupByLayer', 'panelVisible', 'panelCollapsed']) {
    assert.equal(validateLegendConfigPatch({ [key]: true }), true)
    assert.equal(validateLegendConfigPatch({ [key]: false }), true)
    for (const bad of ['yes', 1, null]) {
      throwsM2(() => validateLegendConfigPatch({ [key]: bad }), 'E_VALIDATION', 'legend.' + key + ' must be boolean')
    }
  }

  for (const pos of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) assert.equal(validateLegendConfigPatch({ panelPosition: pos }), true)
  for (const pos of ['center', 'top', '', 5, null]) {
    throwsM2(() => validateLegendConfigPatch({ panelPosition: pos }), 'E_VALIDATION', 'legend.panelPosition must be top-left, top-right, bottom-left or bottom-right')
  }

  for (const width of [120, 800, 320.5]) assert.equal(validateLegendConfigPatch({ panelWidth: width }), true)
  for (const width of [119, 801, NaN, Infinity, '300', null]) {
    throwsM2(() => validateLegendConfigPatch({ panelWidth: width }), 'E_VALIDATION', 'legend.panelWidth must be 120-800')
  }
  for (const height of [80, 1200, 400.5]) assert.equal(validateLegendConfigPatch({ panelHeight: height }), true)
  for (const height of [79, 1201, NaN, Infinity, '400', null]) {
    throwsM2(() => validateLegendConfigPatch({ panelHeight: height }), 'E_VALIDATION', 'legend.panelHeight must be 80-1200')
  }

  assert.equal(validateLegendConfigPatch({
    title: 'Full', groupByLayer: false, order: ['cities'], overrides: { cities: { label: 'Cities', hidden: true } },
    customEntries: { cities: { title: 'Cities', items: [{ label: 'Low', color: '#dbeafe', shape: 'circle', size: 10 }] } },
    panelVisible: true, panelCollapsed: false, panelPosition: 'top-left', panelWidth: 120, panelHeight: 80,
  }), true)
})

test('validateLegendConfigPatch validates order and overrides maps', () => {
  for (const order of ['cities', ['cities', 5], ['a', 'a'], Array.from({ length: 201 }, (_, i) => 'l' + i), {}]) {
    throwsM2(() => validateLegendConfigPatch({ order }), 'E_VALIDATION', /legend\.order/)
  }
  assert.equal(validateLegendConfigPatch({ order: Array.from({ length: 200 }, (_, i) => 'l' + i) }), true)
  assert.equal(validateLegendConfigPatch({ order: [] }), true)

  for (const overrides of [null, [], 'x', 5]) {
    throwsM2(() => validateLegendConfigPatch({ overrides }), 'E_VALIDATION', 'legend.overrides must be an object (max 500)')
  }
  throwsM2(() => validateLegendConfigPatch({ overrides: Object.fromEntries(Array.from({ length: 501 }, (_, i) => ['l' + i, { hidden: true }])) }), 'E_VALIDATION', 'legend.overrides must be an object (max 500)')
  for (const bad of [null, [], 'x', 5]) {
    throwsM2(() => validateLegendConfigPatch({ overrides: { cities: bad } }), 'E_VALIDATION', 'legend.overrides[cities] must be an object')
  }
  throwsM2(() => validateLegendConfigPatch({ overrides: { cities: { nope: 1 } } }), 'E_VALIDATION', 'legend.overrides[cities] has unknown field: nope')
  for (const label of [5, null, 'x'.repeat(121)]) {
    throwsM2(() => validateLegendConfigPatch({ overrides: { cities: { label } } }), 'E_VALIDATION', 'legend.overrides[cities].label must be a string (max 120)')
  }
  for (const hidden of ['yes', 1, null]) {
    throwsM2(() => validateLegendConfigPatch({ overrides: { cities: { hidden } } }), 'E_VALIDATION', 'legend.overrides[cities].hidden must be boolean')
  }
  assert.equal(validateLegendConfigPatch({ overrides: { cities: { label: '', hidden: false }, other: {} } }), true)
})

test('validateLegendConfigPatch validates customEntries and legend items', () => {
  for (const customEntries of [null, [], 'x', 5]) {
    throwsM2(() => validateLegendConfigPatch({ customEntries }), 'E_VALIDATION', 'legend.customEntries must be an object (max 200)')
  }
  throwsM2(() => validateLegendConfigPatch({ customEntries: Object.fromEntries(Array.from({ length: 201 }, (_, i) => ['l' + i, { items: [] }])) }), 'E_VALIDATION', 'legend.customEntries must be an object (max 200)')
  for (const bad of [null, [], 'x', 5]) {
    throwsM2(() => validateLegendConfigPatch({ customEntries: { cities: bad } }), 'E_VALIDATION', 'legend.customEntries[cities] must be an object')
  }
  throwsM2(() => validateLegendConfigPatch({ customEntries: { cities: { items: [], nope: 1 } } }), 'E_VALIDATION', 'legend.customEntries[cities] has unknown field: nope')
  for (const title of [5, null, 'x'.repeat(121)]) {
    throwsM2(() => validateLegendConfigPatch({ customEntries: { cities: { title, items: [] } } }), 'E_VALIDATION', 'legend.customEntries[cities].title must be a string (max 120)')
  }
  throwsM2(() => validateLegendConfigPatch({ customEntries: { cities: {} } }), 'E_VALIDATION', 'legend items must be an array (max 100)')

  for (const items of [null, 'x', {}, Array.from({ length: 101 }, (_, i) => ({ label: 'L' + i, color: '#fff' }))]) {
    throwsM2(() => validateLegendConfigPatch({ customEntries: { cities: { items } } }), 'E_VALIDATION', 'legend items must be an array (max 100)')
  }
  for (const item of [null, [], 'x', 5]) {
    throwsM2(() => validateLegendConfigPatch({ customEntries: { cities: { items: [item] } } }), 'E_VALIDATION', 'legend.items[0] must be an object')
  }
  throwsM2(() => validateLegendConfigPatch({ customEntries: { cities: { items: [{ label: 'x', color: '#fff', extra: 1 }] } } }), 'E_VALIDATION', 'unknown legend.items[0] field: extra')
  for (const label of [undefined, '', '   ', 5, 'x'.repeat(121)]) {
    throwsM2(() => validateLegendConfigPatch({ customEntries: { cities: { items: [{ label, color: '#fff' }] } } }), 'E_VALIDATION', 'legend.items[0].label must be a non-empty string (max 120)')
  }
  for (const color of [undefined, 'red', '#12', '#123456789', 'rgb(a)', 'rgb()', 'hsl(0,0%,0%)', 5, null]) {
    throwsM2(() => validateLegendConfigPatch({ customEntries: { cities: { items: [{ label: 'x', color }] } } }), 'E_VALIDATION', 'legend.items[0].color must be a hex or rgb color')
  }
  for (const color of ['#abc', '#abcd', '#aabbcc', '#aabbccdd', 'rgb(255,0,0)', 'rgb(1,2)', 'rgba(0, 0, 0, 0.5)', 'rgb(100%, 0%, 0%)']) {
    assert.equal(validateLegendConfigPatch({ customEntries: { cities: { items: [{ label: 'x', color }] } } }), true, color)
  }
  for (const shape of [undefined, 'square', 'circle', 'line']) {
    assert.equal(validateLegendConfigPatch({ customEntries: { cities: { items: [{ label: 'x', color: '#fff', shape }] } } }), true)
  }
  for (const shape of ['triangle', 5, null]) {
    throwsM2(() => validateLegendConfigPatch({ customEntries: { cities: { items: [{ label: 'x', color: '#fff', shape }] } } }), 'E_VALIDATION', 'legend.items[0].shape must be square, circle or line')
  }
  for (const size of [undefined, 0, 200, 12.5]) {
    assert.equal(validateLegendConfigPatch({ customEntries: { cities: { items: [{ label: 'x', color: '#fff', size }] } } }), true)
  }
  for (const size of [-1, 201, NaN, Infinity, '5', null]) {
    throwsM2(() => validateLegendConfigPatch({ customEntries: { cities: { items: [{ label: 'x', color: '#fff', size }] } } }), 'E_VALIDATION', 'legend.items[0].size must be 0-200')
  }
  assert.equal(validateLegendConfigPatch({ customEntries: { cities: { title: '', items: [{ label: 'x', color: '#fff' }] } } }), true)
})

test('validateFilterExpression rejects malformed expressions and operator arity errors', () => {
  for (const bad of [undefined, null, 'pop > 10', 42, {}, [], ['all'], [1, 2], [['get', 'x'], 1]]) {
    throwsM2(() => validateFilterExpression(bad), 'E_VALIDATION', 'filter expression must be a non-empty array starting with an operator')
  }
  throwsM2(() => validateFilterExpression(['all', []]), 'E_VALIDATION', 'expression array is empty')
  throwsM2(() => validateFilterExpression(['all', {}]), 'E_VALIDATION', 'expression operands must be literals or arrays')
  throwsM2(() => validateFilterExpression(['all', ['get', 'x']]), 'E_VALIDATION', 'operator "get" does not produce a boolean filter')
  throwsM2(() => validateFilterExpression(['!', ['get', 'x']]), 'E_VALIDATION', 'operator "get" does not produce a boolean filter')
  throwsM2(() => validateFilterExpression(['+', 1, 2]), 'E_VALIDATION', 'operator "+" does not produce a boolean filter')

  for (const op of ['==', '!=', '<', '<=', '>', '>=', 'in', '!in']) {
    throwsM2(() => validateFilterExpression([op, ['get', 'x']]), 'E_VALIDATION', op + ' expects two operands')
    assert.equal(validateFilterExpression([op, ['get', 'x'], 1]), true, op)
  }
  for (const op of ['has', '!has']) {
    throwsM2(() => validateFilterExpression(['all', [op]]), 'E_VALIDATION', op + ' expects a key')
    assert.equal(validateFilterExpression([op, 'x']), true, op)
  }
  throwsM2(() => validateFilterExpression(['!', ['has', 'x'], ['has', 'y']]), 'E_VALIDATION', '! expects 1 operand')
  throwsM2(() => validateFilterExpression(['==', ['to-boolean'], true]), 'E_VALIDATION', 'to-boolean expects 1 operand')
  throwsM2(() => validateFilterExpression(['to-boolean', ['has', 'x'], 1]), 'E_VALIDATION', 'to-boolean expects 1 operand')
  throwsM2(() => validateFilterExpression(['==', ['boolean', 1, 2], true]), 'E_VALIDATION', 'boolean expects 1 operand')
  for (const op of ['all', 'any', 'none']) {
    throwsM2(() => validateFilterExpression(['==', [op], true]), 'E_VALIDATION', op + ' expects at least one operand')
  }
})

test('validateFilterExpression accepts case, boolean wrappers, literals and value operators', () => {
  assert.equal(validateFilterExpression(['to-boolean', ['get', 'x']]), true)
  assert.equal(validateFilterExpression(['boolean', ['has', 'x']]), true)
  assert.equal(validateFilterExpression(['!', ['!has', 'x']]), true)
  assert.equal(validateFilterExpression(['case', ['has', 'x'], 'a', 'b']), true)
  assert.equal(validateFilterExpression(['case', ['has', 'x'], 'a', ['has', 'y'], 'b', 'c']), true)
  assert.equal(validateFilterExpression(['all', ['case', ['has', 'x'], ['has', 'y'], ['has', 'z']]]), true)
  assert.equal(validateFilterExpression(['all', ['none', ['>', ['get', 'pop'], 5], ['<', ['get', 'pop'], 1]]]), true)

  throwsM2(() => validateFilterExpression(['case', ['has', 'x'], 'a']), 'E_VALIDATION', 'case expects at least one condition/result pair and a fallback')
  throwsM2(() => validateFilterExpression(['case', ['get', 'x'], 'a', 'b']), 'E_VALIDATION', 'operator "get" does not produce a boolean filter')
  throwsM2(() => validateFilterExpression(['literal', true]), 'E_VALIDATION', 'operator "literal" does not produce a boolean filter')
  assert.equal(validateFilterExpression(['==', ['literal', ['not', 'validated', { raw: [] }]], true]), true)

  assert.equal(validateFilterExpression(['>=', ['+', ['get', 'a'], ['get', 'b']], 10]), true)
  assert.equal(validateFilterExpression(['==', ['concat', ['get', 'a'], 'x'], 'ax']), true)
  assert.equal(validateFilterExpression(['==', ['typeof', ['get', 'x']], 'string']), true)
  assert.equal(validateFilterExpression(['>=', ['step', ['get', 'pop'], 0, 10, 1], 0.5]), true)
  assert.equal(validateFilterExpression(['==', ['let', 'v', 1, ['var', 'v']], 1]), true)
  assert.equal(validateFilterExpression(['==', ['coalesce', ['get', 'a'], 0], 0]), true)
  assert.equal(validateFilterExpression(['==', ['upcase', ['get', 'a']], 'X']), true)
  assert.equal(validateFilterExpression(['==', ['slice', ['get', 'a'], 0, 1], 'x']), true)
  assert.equal(validateFilterExpression(['all', ['==', ['geometry-type'], 'Point'], ['==', ['id'], 1], ['==', ['zoom'], 4]]), true)
})

test('validateFilterExpression boundary-checks nesting depth and truncates unknown operators', () => {
  let depth31 = ['has', 'x']
  for (let i = 0; i < 31; i++) depth31 = ['all', depth31]
  assert.equal(validateFilterExpression(depth31), true)
  const depth32 = ['all', depth31]
  throwsM2(() => validateFilterExpression(depth32), 'E_VALIDATION', 'expression is nested too deeply')

  const longOp = 'z'.repeat(60)
  const err = throwsM2(() => validateFilterExpression([longOp, 1]), 'E_VALIDATION')
  assert.equal(err.message, 'unknown MapLibre expression operator: ' + 'z'.repeat(40))
  assert.ok(!err.message.includes('z'.repeat(41)))
  assert.equal(validateFilterExpression(['all', ['none', ['>=', ['get', 'pop'], 100], ['has', 'name']]]), true)
})

test('applyChangeOps rejects malformed projects, ops and enforces the 64-op ceiling', () => {
  for (const project of [null, undefined, [], 'project', 5, {}, { layers: null }, { layers: {} }]) {
    throwsM2(() => applyChangeOps(project, [{ op: 'layer.setVisibility', layerId: 'cities', visible: false }]), 'E_VALIDATION', 'No valid project document is available')
  }
  for (const ops of [null, undefined, [], {}, 'ops', 5]) {
    throwsM2(() => applyChangeOps(sample(), ops), 'E_VALIDATION', 'ops must be a non-empty array')
  }
  for (const badOp of [null, undefined, 'layer.setVisibility', 5, [], {}, { op: '' }, { op: 5 }]) {
    const err = throwsM2(() => applyChangeOps(sample(), [badOp]), 'E_VALIDATION', 'op[0] unknown: op must be an object with an op name')
    assert.deepEqual(err.details, { opIndex: 0, op: 'unknown', reason: 'op must be an object with an op name' })
  }
  const p = sample()
  const snapshot = JSON.stringify(p)
  const ok64 = Array.from({ length: 64 }, () => ({ op: 'layer.setVisibility', layerId: 'cities', visible: true }))
  const r = applyChangeOps(p, ok64)
  assert.equal(r.diffSummary.opCount, 64)
  assert.equal(r.diffSummary.rows.length, 64)
  assert.equal(r.diffSummary.rows[63].opIndex, 63)
  assert.deepEqual(r.diffSummary.rows[63].changes, [])
  assert.equal(JSON.stringify(p), snapshot)

  const tooMany = throwsM2(() => applyChangeOps(p, [...ok64, { op: 'layer.setVisibility', layerId: 'cities', visible: false }]), 'E_TOO_LARGE', 'A proposal may contain at most 64 ops')
  assert.deepEqual(tooMany.details, { maxOps: 64 })
  assert.equal('opIndex' in tooMany.details, false)
})

test('applyChangeOps isolates results from project and ops inputs, including top-level layer.add', () => {
  const p = sample()
  const projectBefore = JSON.stringify(p)
  const addedGeojson = FC([FEATURE])
  const addedStyle = { fillColor: '#0a0b0c' }
  const inlineGeojson = FC([FEATURE])
  const inlineStyle = { fillColor: '#0c0d0e', strokeDash: [3, 1], labels: { enabled: true, field: 'name' } }
  const ops = [
    { op: 'layer.setStyle', layerId: 'cities', style: { fillColor: '#010203', strokeDash: [1, 2] } },
    { op: 'layer.add', layer: { id: 'new-one', name: 'New', geojson: addedGeojson, style: addedStyle } },
    { op: 'layer.setFilter', layerId: 'cities', expression: ['>', ['get', 'pop'], 5] },
    { op: 'legend.set', legend: { title: 'T', order: ['cities'] } },
    { op: 'layer.add', id: 'inline-one', name: 'Inline', geojson: inlineGeojson, style: inlineStyle, visible: false },
  ]
  const opsBefore = JSON.stringify(ops)
  const inlineGeojsonBefore = JSON.stringify(inlineGeojson)
  const inlineStyleBefore = JSON.stringify(inlineStyle)
  const result = applyChangeOps(p, ops)
  assert.equal(JSON.stringify(p), projectBefore)
  assert.equal(JSON.stringify(ops), opsBefore)
  assert.notEqual(result.project, p)
  assert.notEqual(result.project.layers, p.layers)
  assert.notEqual(result.project.layers[0], p.layers[0])
  assert.notEqual(result.project.layers[0].style, p.layers[0].style)
  assert.notEqual(result.project.styles.cities, result.project.layers[0].style)

  result.project.layers[0].style.fillColor = '#ffffff'
  result.project.layers[0].style.strokeDash.push(99)
  assert.equal(p.layers[0].style.fillColor, '#3b82f6')
  assert.deepEqual(p.layers[0].style.strokeDash, [])
  assert.deepEqual(ops[0].style.strokeDash, [1, 2])

  result.project.layers[0].filterExpression[2] = 999
  assert.deepEqual(ops[2].expression, ['>', ['get', 'pop'], 5])

  const added = result.project.layers.find(l => l.id === 'new-one')
  added.style.fillColor = '#eeeeee'
  added.geojson.features.push({ type: 'Feature', properties: null, geometry: null })
  assert.deepEqual(addedStyle, { fillColor: '#0a0b0c' })
  assert.equal(addedGeojson.features.length, 1)

  // Top-level layer.add must deep-clone geojson/style: the returned layer never
  // shares nested references with the caller-owned op.
  const inline = result.project.layers.find(l => l.id === 'inline-one')
  assert.equal(inline.visible, false)
  assert.equal(inline.name, 'Inline')
  assert.notEqual(inline.geojson, inlineGeojson)
  assert.notEqual(inline.geojson.features, inlineGeojson.features)
  assert.notEqual(inline.geojson.features[0], FEATURE)
  assert.notEqual(inline.geojson.features[0].properties, FEATURE.properties)
  assert.notEqual(inline.geojson.features[0].geometry, FEATURE.geometry)
  assert.notEqual(inline.geojson.features[0].geometry.coordinates, FEATURE.geometry.coordinates)
  assert.notEqual(inline.style, inlineStyle)
  assert.notEqual(inline.style.strokeDash, inlineStyle.strokeDash)
  assert.notEqual(inline.style.labels, inlineStyle.labels)
  assert.notEqual(result.project.styles['inline-one'], inline.style)
  assert.deepEqual(inline.style, inlineStyle)

  // direction 1: mutating the result must not leak back into ops inputs
  inline.style.fillColor = '#111111'
  inline.style.strokeDash.push(9)
  inline.style.labels.enabled = false
  inline.geojson.features[0].properties.name = 'Changed in result'
  inline.geojson.features[0].geometry.coordinates[0] = 99
  inline.geojson.features.push({ type: 'Feature', properties: null, geometry: null })
  assert.equal(JSON.stringify(inlineStyle), inlineStyleBefore)
  assert.equal(JSON.stringify(inlineGeojson), inlineGeojsonBefore)
  assert.equal(JSON.stringify(ops[4].style), inlineStyleBefore)
  assert.equal(JSON.stringify(ops[4].geojson), inlineGeojsonBefore)
  assert.deepEqual(inlineStyle, { fillColor: '#0c0d0e', strokeDash: [3, 1], labels: { enabled: true, field: 'name' } })
  assert.deepEqual(inlineGeojson, FC([FEATURE]))
  assert.equal(result.project.styles['inline-one'].fillColor, '#0c0d0e')
  assert.deepEqual(result.project.styles['inline-one'].strokeDash, [3, 1])
  assert.deepEqual(result.project.styles['inline-one'].labels, { enabled: true, field: 'name' })

  // direction 2: mutating ops after apply must not leak into the result
  const inlineSnapshot = JSON.stringify(inline)
  ops[4].name = 'Renamed op'
  ops[4].id = 'renamed-id'
  ops[4].visible = true
  ops[4].style.fillColor = '#222222'
  ops[4].style.strokeDash.push(7)
  ops[4].style.labels.enabled = false
  ops[4].geojson.features[0].properties.name = 'Ops Mutated'
  ops[4].geojson.features[0].geometry.coordinates[0] = 123
  ops[4].geojson.features.push({ type: 'Feature', properties: null, geometry: null })
  assert.equal(JSON.stringify(inline), inlineSnapshot)
  assert.equal(inline.name, 'Inline')
  assert.equal(inline.id, 'inline-one')
  assert.equal(inline.visible, false)
  assert.equal(inline.style.fillColor, '#111111')
  assert.deepEqual(inline.style.strokeDash, [3, 1, 9])
  assert.equal(inline.style.labels.enabled, false)
  assert.equal(inline.geojson.features.length, 2)
  assert.equal(inline.geojson.features[0].properties.name, 'Changed in result')
  assert.equal(inline.geojson.features[0].geometry.coordinates[0], 99)

  result.project.legend.order.push('new-one')
  assert.deepEqual(ops[3].legend.order, ['cities'])
})

test('applyChangeOps accepts deeply frozen projects and ops without mutating them', () => {
  const p = deepFreeze(sample())
  const ops = deepFreeze([
    { op: 'layer.setStyle', layerId: 'cities', style: { fillColor: '#010203' } },
    { op: 'layer.add', layer: { id: 'frozen-add', name: 'Frozen', geojson: FC([FEATURE]), style: { fillColor: '#111111' } } },
    { op: 'layer.add', id: 'frozen-inline', name: 'Frozen Inline', geojson: FC([FEATURE]), style: { fillColor: '#121212', strokeDash: [2] } },
    { op: 'layer.setVisibility', layerId: 'frozen-add', visible: false },
    { op: 'layer.setFilter', layerId: 'cities', expression: ['has', 'pop'] },
    { op: 'legend.set', legend: { title: 'Frozen', order: ['cities'] } },
    { op: 'legend.set', layerId: 'cities', legend: { items: [{ label: 'All', color: '#123456' }] } },
  ])
  const result = applyChangeOps(p, ops)
  assert.equal(result.project.layers[0].style.fillColor, '#010203')
  assert.equal(result.project.layers.find(l => l.id === 'frozen-add').visible, false)
  const frozenInline = result.project.layers.find(l => l.id === 'frozen-inline')
  assert.deepEqual(frozenInline.style, { fillColor: '#121212', strokeDash: [2] })
  assert.equal(frozenInline.geojson.features.length, 1)
  assert.equal(result.project.legend.title, 'Frozen')
  assert.deepEqual(result.project.legend.customEntries.cities.items, [{ label: 'All', color: '#123456' }])
  assert.equal(p.layers[0].style.fillColor, '#3b82f6')
  assert.equal(Object.isFrozen(p.layers), true)
  assert.equal(Object.isFrozen(ops[0].style), true)
  assert.equal(ops[0].style.fillColor, '#010203')
})

test('layer.setStyle merges with the existing style, syncs legacy styles and reports diffs', () => {
  const p = sample()
  delete p.styles
  const r = applyChangeOps(p, [{ op: 'layer.setStyle', layerId: 'cities', style: { fillColor: '#010203', strokeDash: [4, 2] } }])
  assert.equal(r.project.layers[0].style.fillColor, '#010203')
  assert.equal(r.project.layers[0].style.strokeColor, '#1e40af')
  assert.deepEqual(r.project.layers[0].style.strokeDash, [4, 2])
  assert.deepEqual(r.project.styles.cities, r.project.layers[0].style)
  assert.notEqual(r.project.styles.cities, r.project.layers[0].style)
  assert.deepEqual(r.diffSummary.rows[0], {
    opIndex: 0, op: 'layer.setStyle', target: 'cities',
    changes: [
      { field: 'fillColor', before: '#3b82f6', after: '#010203' },
      { field: 'strokeDash', before: '[]', after: '[4,2]' },
    ],
  })
  assert.equal(r.diffSummary.summary, 'layer.setStyle[cities]: fillColor #3b82f6 → #010203; strokeDash [] → [4,2]')

  const noop = applyChangeOps(sample(), [{ op: 'layer.setStyle', layerId: 'cities', style: { fillColor: '#3b82f6' } }])
  assert.deepEqual(noop.diffSummary.rows[0].changes, [])
  assert.equal(noop.diffSummary.summary, 'layer.setStyle[cities]: no effective change')

  const bare = sample()
  delete bare.styles
  delete bare.layers[0].style
  const created = applyChangeOps(bare, [{ op: 'layer.setStyle', layerId: 'cities', style: { fillColor: '#112233' } }])
  assert.deepEqual(created.project.layers[0].style, { fillColor: '#112233' })
  assert.deepEqual(created.project.styles, { cities: { fillColor: '#112233' } })
  assert.deepEqual(created.diffSummary.rows[0].changes, [{ field: 'fillColor', before: null, after: '#112233' }])
  assert.equal(created.diffSummary.summary, 'layer.setStyle[cities]: fillColor ∅ → #112233')

  const nullStyle = sample()
  nullStyle.layers[0].style = null
  nullStyle.styles = {}
  const fromNull = applyChangeOps(nullStyle, [{ op: 'layer.setStyle', layerId: 'cities', style: { fillOpacity: 0.25 } }])
  assert.deepEqual(fromNull.project.layers[0].style, { fillOpacity: 0.25 })
  assert.deepEqual(fromNull.project.styles.cities, { fillOpacity: 0.25 })

  throwsM2(() => applyChangeOps(sample(), [{ op: 'layer.setStyle', layerId: 'cities', style: { fillColor: 'red' } }]), 'E_VALIDATION', 'op[0] layer.setStyle: style.fillColor must be a hex color')
  throwsM2(() => applyChangeOps(sample(), [{ op: 'layer.setStyle', layerId: 'cities', style: {} }]), 'E_VALIDATION', 'op[0] layer.setStyle: style patch must contain at least one LayerStyle field')
  throwsM2(() => applyChangeOps(sample(), [{ op: 'layer.setStyle', layerId: 'cities' }]), 'E_VALIDATION', 'op[0] layer.setStyle: style must be an object')
})

test('layer.setVisibility reports transitions, no-ops and validation errors', () => {
  const p = sample()
  const hidden = applyChangeOps(p, [{ op: 'layer.setVisibility', layerId: 'cities', visible: false }])
  assert.equal(hidden.project.layers[0].visible, false)
  assert.deepEqual(hidden.diffSummary.rows[0].changes, [{ field: 'visible', before: true, after: false }])
  assert.equal(hidden.diffSummary.summary, 'layer.setVisibility[cities]: visible true → false')
  assert.equal(p.layers[0].visible, true)

  const again = applyChangeOps(hidden.project, [{ op: 'layer.setVisibility', layerId: 'cities', visible: false }])
  assert.deepEqual(again.diffSummary.rows[0].changes, [])
  assert.equal(again.diffSummary.summary, 'layer.setVisibility[cities]: no effective change')

  const shown = applyChangeOps(again.project, [{ op: 'layer.setVisibility', layerId: 'cities', visible: true }])
  assert.deepEqual(shown.diffSummary.rows[0].changes, [{ field: 'visible', before: false, after: true }])

  const implicit = sample()
  delete implicit.layers[0].visible
  const implicitHidden = applyChangeOps(implicit, [{ op: 'layer.setVisibility', layerId: 'cities', visible: false }])
  assert.deepEqual(implicitHidden.diffSummary.rows[0].changes, [{ field: 'visible', before: true, after: false }])

  implicit.layers[0].visible = false
  const hiddenNoop = applyChangeOps(implicit, [{ op: 'layer.setVisibility', layerId: 'cities', visible: false }])
  assert.deepEqual(hiddenNoop.diffSummary.rows[0].changes, [])

  const err = throwsM2(() => applyChangeOps(p, [{ op: 'layer.setVisibility', layerId: 'cities', visible: 'no' }]), 'E_VALIDATION', 'op[0] layer.setVisibility: visible must be boolean')
  assert.deepEqual(err.details, { opIndex: 0, op: 'layer.setVisibility', reason: 'visible must be boolean' })
  throwsM2(() => applyChangeOps(p, [{ op: 'layer.setVisibility', layerId: 'ghost', visible: true }]), 'E_VALIDATION', 'op[0] layer.setVisibility: layer not found: ghost')
  throwsM2(() => applyChangeOps(p, [{ op: 'layer.setVisibility', layerId: '', visible: true }]), 'E_VALIDATION', 'op[0] layer.setVisibility: layerId is required')
  throwsM2(() => applyChangeOps(p, [{ op: 'layer.setVisibility', layerId: 7, visible: true }]), 'E_VALIDATION', 'op[0] layer.setVisibility: layerId is required')
})

test('layer.setFilter sets, replaces, clears and reports diffs', () => {
  const p = sample()
  delete p.layers[0].filterExpression
  const expr = ['>=', ['get', 'pop'], 50]
  const set = applyChangeOps(p, [{ op: 'layer.setFilter', layerId: 'cities', expression: expr }])
  assert.deepEqual(set.project.layers[0].filterExpression, expr)
  assert.notEqual(set.project.layers[0].filterExpression, expr)
  assert.deepEqual(set.diffSummary.rows[0].changes, [{ field: 'filterExpression', before: null, after: '[">=",["get","pop"],50]' }])
  assert.equal(set.diffSummary.summary, 'layer.setFilter[cities]: filterExpression ∅ → [">=",["get","pop"],50]')

  const same = applyChangeOps(set.project, [{ op: 'layer.setFilter', layerId: 'cities', expression: ['>=', ['get', 'pop'], 50] }])
  assert.deepEqual(same.diffSummary.rows[0].changes, [])
  assert.equal(same.diffSummary.summary, 'layer.setFilter[cities]: no effective change')

  const replaced = applyChangeOps(same.project, [{ op: 'layer.setFilter', layerId: 'cities', expression: ['<', ['get', 'pop'], 10] }])
  assert.deepEqual(replaced.diffSummary.rows[0].changes, [{ field: 'filterExpression', before: '[">=",["get","pop"],50]', after: '["<",["get","pop"],10]' }])

  const cleared = applyChangeOps(replaced.project, [{ op: 'layer.setFilter', layerId: 'cities', expression: null }])
  assert.equal('filterExpression' in cleared.project.layers[0], false)
  assert.deepEqual(cleared.diffSummary.rows[0].changes, [{ field: 'filterExpression', before: '["<",["get","pop"],10]', after: null }])
  assert.equal(cleared.diffSummary.summary, 'layer.setFilter[cities]: filterExpression ["<",["get","pop"],10] → ∅')

  const clearAgain = applyChangeOps(cleared.project, [{ op: 'layer.setFilter', layerId: 'cities', expression: null }])
  assert.deepEqual(clearAgain.diffSummary.rows[0].changes, [])

  const clearMissing = applyChangeOps(p, [{ op: 'layer.setFilter', layerId: 'cities', expression: null }])
  assert.deepEqual(clearMissing.diffSummary.rows[0].changes, [])

  const err = throwsM2(() => applyChangeOps(p, [{ op: 'layer.setFilter', layerId: 'cities' }]), 'E_VALIDATION', 'op[0] layer.setFilter: expression is required (use null to clear)')
  assert.equal(err.details.opIndex, 0)
  assert.equal(err.details.op, 'layer.setFilter')
  const invalid = throwsM2(() => applyChangeOps(p, [{ op: 'layer.setFilter', layerId: 'cities', expression: ['get', 'pop'] }]), 'E_VALIDATION', 'op[0] layer.setFilter: operator "get" does not produce a boolean filter')
  assert.equal(invalid.details.opIndex, 0)
  assert.equal(invalid.details.op, 'layer.setFilter')
  throwsM2(() => applyChangeOps(p, [{ op: 'layer.setFilter', layerId: 'cities', expression: 'pop > 1' }]), 'E_VALIDATION', /op\[0\] layer\.setFilter: filter expression must be a non-empty array starting with an operator/)
  throwsM2(() => applyChangeOps(p, [{ op: 'layer.setFilter', layerId: 'ghost', expression: null }]), 'E_VALIDATION', 'op[0] layer.setFilter: layer not found: ghost')
})

test('layer.add accepts Feature or features input, generates slugs and applies defaults', () => {
  const fromFeature = applyChangeOps(sample(), [{ op: 'layer.add', name: 'Points', geojson: FEATURE }])
  const points = fromFeature.project.layers[1]
  assert.equal(points.id, 'points')
  assert.equal(points.name, 'Points')
  assert.equal(points.type, 'geojson')
  assert.equal(points.visible, true)
  assert.equal(points.opacity, 1)
  assert.deepEqual(points.metadata, {})
  assert.deepEqual(points.source, { type: 'geojson' })
  assert.deepEqual(points.style, {})
  assert.deepEqual(fromFeature.project.styles.points, {})
  assert.deepEqual(points.geojson, { type: 'FeatureCollection', features: [FEATURE] })
  assert.equal('features' in points, false)
  assert.deepEqual(fromFeature.diffSummary.rows[0], {
    opIndex: 0, op: 'layer.add', target: 'points', changes: [{ field: 'layer', before: null, after: 'Points (1 features)' }],
  })

  const fromFeatures = applyChangeOps(sample(), [{ op: 'layer.add', layer: { name: 'From Features', features: [FEATURE] } }])
  const featsLayer = fromFeatures.project.layers[1]
  assert.equal(featsLayer.id, 'from-features')
  assert.equal(featsLayer.name, 'From Features')
  assert.deepEqual(featsLayer.geojson, { type: 'FeatureCollection', features: [FEATURE] })
  assert.equal('features' in featsLayer, false)

  const defaults = applyChangeOps(sample(), [{ op: 'layer.add', geojson: FC() }])
  assert.equal(defaults.project.layers[1].id, 'layer')
  assert.equal(defaults.project.layers[1].name, 'layer')
  assert.equal(defaults.diffSummary.rows[0].changes[0].after, 'layer (0 features)')

  const seeded = sample()
  seeded.layers.push({ id: 'layer' }, { id: 'layer-2' }, { id: 'my-layer-2024' }, { id: 'a'.repeat(40) })
  const slugged = applyChangeOps(seeded, [
    { op: 'layer.add', geojson: FC() },
    { op: 'layer.add', name: 'My Layer!! 2024', geojson: FC() },
    { op: 'layer.add', name: 'A'.repeat(60) + '!', geojson: FC() },
    { op: 'layer.add', name: '图层', geojson: FC() },
  ])
  assert.deepEqual(slugged.project.layers.slice(-4).map(l => l.id), ['layer-3', 'my-layer-2024-2', 'a'.repeat(40) + '-2', 'layer-4'])
  assert.equal(slugged.project.layers.find(l => l.id === 'my-layer-2024-2').name, 'My Layer!! 2024')
})

test('layer.add layer spec validates ids, fields, style and metadata', () => {
  const p = sample()
  const addLayer = (layer) => applyChangeOps(p, [{ op: 'layer.add', layer }])
  const full = addLayer({
    id: 'A.b:c_d-1', type: 'geojson', name: 'Full', visible: false, opacity: 0.5,
    style: { fillColor: '#ABCDEF' }, geojson: FC([FEATURE]), metadata: { source: 'unit' }, source: { type: 'geojson', url: 'inline' },
  }).project.layers[1]
  assert.equal(full.id, 'A.b:c_d-1')
  assert.equal(full.type, 'geojson')
  assert.equal(full.name, 'Full')
  assert.equal(full.visible, false)
  assert.equal(full.opacity, 0.5)
  assert.deepEqual(full.style, { fillColor: '#ABCDEF' })
  assert.deepEqual(full.metadata, { source: 'unit' })
  assert.deepEqual(full.source, { type: 'geojson', url: 'inline' })
  assert.equal(full.geojson.features.length, 1)

  assert.equal(addLayer({ id: 'a'.repeat(80), geojson: FC() }).project.layers[1].id.length, 80)
  assert.equal(addLayer({ id: 'bad-opacity', geojson: FC(), opacity: 'half' }).project.layers[1].opacity, 1)
  assert.equal(addLayer({ id: 'zero-opacity', geojson: FC(), opacity: 0 }).project.layers[1].opacity, 0)
  assert.equal(addLayer({ id: 'default-opacity', geojson: FC() }).project.layers[1].opacity, 1)
  assert.equal(addLayer({ id: 'blank-name', name: '', geojson: FC() }).project.layers[1].name, 'blank-name')
  assert.deepEqual(addLayer({ id: 'with-style', geojson: FC(), style: { fillColor: '#112233' } }).project.styles['with-style'], { fillColor: '#112233' })

  throwsM2(() => addLayer({ id: 'cities', geojson: FC() }), 'E_VALIDATION', 'op[0] layer.add: layer id already exists: cities')
  for (const id of ['', '-bad', 'has space', '图层', 'a'.repeat(81), 5, null]) {
    throwsM2(() => addLayer({ id, geojson: FC() }), 'E_VALIDATION', 'op[0] layer.add: layer.id must be 1-80 letters, digits, dot, colon, underscore or dash')
  }
  for (const [patch, pattern] of [
    [{ name: 5 }, 'op[0] layer.add: name must be a string'],
    [{ visible: 'no' }, 'op[0] layer.add: visible must be boolean'],
    [{ style: { fillColor: 'red' } }, 'op[0] layer.add: style.fillColor must be a hex color'],
    [{ style: null }, 'op[0] layer.add: style must be an object'],
    [{ style: {} }, 'op[0] layer.add: style patch must contain at least one LayerStyle field'],
    [{ metadata: [] }, 'op[0] layer.add: metadata must be an object'],
    [{ metadata: 'x' }, 'op[0] layer.add: metadata must be an object'],
    [{ source: [] }, 'op[0] layer.add: source must be an object'],
    [{ source: 5 }, 'op[0] layer.add: source must be an object'],
    [{ bogus: true }, 'op[0] layer.add: unknown layer field: bogus'],
  ]) {
    throwsM2(() => addLayer({ id: 'valid-id', geojson: FC(), ...patch }), 'E_VALIDATION', pattern)
  }
  for (const badLayer of [null, [], 'layer', 5]) {
    throwsM2(() => applyChangeOps(p, [{ op: 'layer.add', layer: badLayer }]), 'E_VALIDATION', 'op[0] layer.add: layer must be an object')
  }
  for (const type of ['raster', 'csv', 'tile', '']) {
    const err = throwsM2(() => addLayer({ type, geojson: FC() }), 'E_UNSUPPORTED', 'op[0] layer.add: inline layer.add only supports type "geojson"; use geolibre_project import for other formats')
    assert.equal(err.details.opIndex, 0)
    assert.equal(err.details.op, 'layer.add')
  }
  throwsM2(() => addLayer({ id: 'missing-geo' }), 'E_VALIDATION', 'op[0] layer.add: GeoJSON FeatureCollection.features must be an array')

  const both = addLayer({ id: 'both', geojson: FC([FEATURE]), features: [null] }).project.layers[1]
  assert.equal('features' in both, false)
  assert.equal(both.geojson.features.length, 1)
})

test('layer.add validates inline GeoJSON structure and feature limits', () => {
  const p = sample()
  const add = (geojson) => applyChangeOps(p, [{ op: 'layer.add', id: 'geo', geojson }])
  for (const bad of [null, [], 'geojson', 5]) {
    throwsM2(() => add(bad), 'E_VALIDATION', 'op[0] layer.add: layer.add geojson must be a GeoJSON object')
  }
  for (const bad of [{ type: 'Point', coordinates: [0, 0] }, { type: 'GeometryCollection', geometries: [] }, { type: 'Topology' }, {}]) {
    throwsM2(() => add(bad), 'E_VALIDATION', 'op[0] layer.add: layer.add only accepts a GeoJSON FeatureCollection or Feature')
  }
  throwsM2(() => add({ type: 'FeatureCollection' }), 'E_VALIDATION', 'op[0] layer.add: GeoJSON FeatureCollection.features must be an array')
  throwsM2(() => add({ type: 'FeatureCollection', features: 'x' }), 'E_VALIDATION', 'op[0] layer.add: GeoJSON FeatureCollection.features must be an array')
  throwsM2(() => add(FC([null])), 'E_VALIDATION', 'op[0] layer.add: GeoJSON features[0] must be a Feature')
  throwsM2(() => add(FC([{ type: 'Feature', properties: null, geometry: null }, { type: 'Point' }])), 'E_VALIDATION', 'op[0] layer.add: GeoJSON features[1] must be a Feature')

  for (const properties of ['x', 5, [], true]) {
    throwsM2(() => add(FC([{ type: 'Feature', properties, geometry: null }])), 'E_VALIDATION', 'op[0] layer.add: GeoJSON features[0].properties must be an object or null')
  }
  assert.equal(add(FC([{ type: 'Feature', properties: null, geometry: null }])).project.layers[1].geojson.features.length, 1)
  assert.equal(add(FC([{ type: 'Feature', geometry: null }])).project.layers[1].geojson.features.length, 1)

  for (const geometry of ['x', 5, [], true, undefined]) {
    throwsM2(() => add(FC([{ type: 'Feature', properties: null, geometry }])), 'E_VALIDATION', 'op[0] layer.add: GeoJSON features[0].geometry must be an object or null')
  }
  throwsM2(() => add(FC([{ type: 'Feature', properties: null }])), 'E_VALIDATION', 'op[0] layer.add: GeoJSON features[0].geometry must be an object or null')

  const tooMany = FC(Array.from({ length: 50001 }, () => ({ type: 'Feature', properties: null, geometry: null })))
  const tooLarge = throwsM2(() => add(tooMany), 'E_TOO_LARGE', 'op[0] layer.add: layer.add supports at most 50000 inline features')
  assert.equal(tooLarge.details.opIndex, 0)
  assert.equal(tooLarge.details.op, 'layer.add')
  const maxed = add(FC(Array.from({ length: 50000 }, () => ({ type: 'Feature', properties: null, geometry: null }))))
  assert.equal(maxed.project.layers[1].geojson.features.length, 50000)
})

test('layer.remove scrubs styles, selection, legend references and group memberships', () => {
  const p = sample()
  p.layers.push(
    { id: 'doomed', name: 'Doomed', type: 'geojson', style: {}, geojson: FC() },
    { id: 'other', name: 'Other', type: 'geojson', style: {}, geojson: FC() },
    { id: 'noname', type: 'geojson', style: {}, geojson: FC() },
  )
  p.styles = { cities: p.layers[0].style, doomed: { fillColor: '#000000' }, other: { fillColor: '#111111' } }
  p.legend = {
    title: 'L', groupByLayer: true,
    order: ['other', 'doomed', 'missing'],
    overrides: { doomed: { label: 'D' }, 'doomed::x': { hidden: true }, doomed2: { label: 'keep' }, other: { hidden: false } },
    customEntries: { doomed: { items: [] }, other: { items: [] } },
  }
  p.selectedLayerId = 'doomed'
  p.selectedLayerIds = ['doomed']
  p.selectedFeatureId = 'f1'
  p.selectedFeatureIds = ['f1', 'f2']
  p.layerGroups = [
    { id: 'g1', layerIds: ['doomed', 'other'], children: ['doomed', 'other'] },
    null,
    { id: 'g2', layerIds: 'not-an-array' },
    { id: 'g3', layerIds: ['doomed'] },
  ]
  const originalLayers = p.layers.length
  const r = applyChangeOps(p, [{ op: 'layer.remove', layerId: 'doomed' }])
  assert.deepEqual(r.project.layers.map(l => l.id), ['cities', 'other', 'noname'])
  assert.equal('doomed' in r.project.styles, false)
  assert.ok('other' in r.project.styles)
  for (const key of ['selectedLayerId', 'selectedLayerIds', 'selectedFeatureId', 'selectedFeatureIds']) assert.equal(key in r.project, false)
  assert.deepEqual(r.project.legend.order, ['other', 'missing'])
  assert.deepEqual(Object.keys(r.project.legend.overrides).sort(), ['doomed2', 'other'])
  assert.deepEqual(Object.keys(r.project.legend.customEntries), ['other'])
  assert.deepEqual(r.project.layerGroups[0], { id: 'g1', layerIds: ['other'], children: ['other'] })
  assert.equal(r.project.layerGroups[1], null)
  assert.deepEqual(r.project.layerGroups[2], { id: 'g2', layerIds: 'not-an-array' })
  assert.deepEqual(r.project.layerGroups[3], { id: 'g3', layerIds: [] })
  assert.deepEqual(r.diffSummary.rows[0].changes, [{ field: 'layer', before: 'Doomed', after: null }])
  assert.equal(p.layers.length, originalLayers)

  const unnamed = applyChangeOps(r.project, [{ op: 'layer.remove', layerId: 'noname' }])
  assert.deepEqual(unnamed.diffSummary.rows[0].changes, [{ field: 'layer', before: 'noname', after: null }])

  const sparse = sample()
  delete sparse.styles
  delete sparse.legend
  delete sparse.layerGroups
  delete sparse.selectedLayerId
  delete sparse.selectedLayerIds
  delete sparse.selectedFeatureId
  delete sparse.selectedFeatureIds
  const empty = applyChangeOps(sparse, [{ op: 'layer.remove', layerId: 'cities' }])
  assert.deepEqual(empty.project.layers, [])
  assert.equal('styles' in empty.project, false)
  assert.equal('legend' in empty.project, false)

  const odd = sample()
  odd.legend = 'not-a-legend'
  odd.layerGroups = 'not-groups'
  const removedOdd = applyChangeOps(odd, [{ op: 'layer.remove', layerId: 'cities' }])
  assert.deepEqual(removedOdd.project.layers, [])
  assert.equal(removedOdd.project.legend, 'not-a-legend')

  throwsM2(() => applyChangeOps(sample(), [{ op: 'layer.remove', layerId: 'ghost' }]), 'E_VALIDATION', 'op[0] layer.remove: layer not found: ghost')
  throwsM2(() => applyChangeOps(sample(), [{ op: 'layer.remove' }]), 'E_VALIDATION', 'op[0] layer.remove: layerId is required')
})

test('legend.set global merges defaults, clears and falls back for malformed legend', () => {
  const p = sample()
  delete p.legend
  const first = applyChangeOps(p, [{ op: 'legend.set', legend: { title: 'First', panelVisible: false } }])
  assert.deepEqual(first.project.legend, { title: 'First', groupByLayer: true, order: [], overrides: {}, panelVisible: false })
  assert.equal(first.diffSummary.rows[0].op, 'legend.set')
  assert.equal(first.diffSummary.rows[0].target, 'legend')
  assert.deepEqual(first.diffSummary.rows[0].changes, [
    { field: 'title', before: 'Legend', after: 'First' },
    { field: 'panelVisible', before: null, after: false },
  ])
  assert.equal(first.diffSummary.summary, 'legend.set[legend]: title Legend → First; panelVisible ∅ → false')

  const merged = applyChangeOps(first.project, [{ op: 'legend.set', legend: { title: 'Second', order: ['cities'], overrides: { cities: { hidden: true } } } }])
  assert.deepEqual(merged.project.legend, {
    title: 'Second', groupByLayer: true, order: ['cities'], overrides: { cities: { hidden: true } }, panelVisible: false,
  })
  assert.deepEqual(merged.diffSummary.rows[0].changes.map(c => c.field), ['title', 'order', 'overrides'])

  const noop = applyChangeOps(merged.project, [{ op: 'legend.set', legend: { title: 'Second' } }])
  assert.deepEqual(noop.diffSummary.rows[0].changes, [])
  assert.equal(noop.diffSummary.summary, 'legend.set[legend]: no effective change')

  const cleared = applyChangeOps(merged.project, [{ op: 'legend.set', legend: null }])
  assert.equal('legend' in cleared.project, false)
  assert.equal(cleared.diffSummary.rows[0].changes.length, 1)
  assert.equal(cleared.diffSummary.rows[0].changes[0].field, 'legend')
  assert.equal(cleared.diffSummary.rows[0].changes[0].after, null)
  assert.match(cleared.diffSummary.rows[0].changes[0].before, /"title":"Second"/)

  const clearMissing = applyChangeOps(p, [{ op: 'legend.set', legend: null }])
  assert.deepEqual(clearMissing.diffSummary.rows[0].changes, [])
  assert.equal(clearMissing.diffSummary.summary, 'legend.set[legend]: no effective change')

  const nullLayer = applyChangeOps(p, [{ op: 'legend.set', layerId: null, legend: { title: 'Global via null' } }])
  assert.equal(nullLayer.project.legend.title, 'Global via null')

  const malformed = sample()
  malformed.legend = 'broken'
  const replaced = applyChangeOps(malformed, [{ op: 'legend.set', legend: { title: 'Fresh' } }])
  assert.deepEqual(replaced.project.legend, { title: 'Fresh', groupByLayer: true, order: [], overrides: {} })
  assert.deepEqual(replaced.diffSummary.rows[0].changes, [{ field: 'title', before: 'Legend', after: 'Fresh' }])

  const arrayLegend = sample()
  arrayLegend.legend = []
  const fromArray = applyChangeOps(arrayLegend, [{ op: 'legend.set', legend: { groupByLayer: false } }])
  assert.deepEqual(fromArray.project.legend, { title: 'Legend', groupByLayer: false, order: [], overrides: {} })
  assert.deepEqual(fromArray.diffSummary.rows[0].changes, [{ field: 'groupByLayer', before: true, after: false }])

  throwsM2(() => applyChangeOps(sample(), [{ op: 'legend.set', legend: { bogus: 1 } }]), 'E_VALIDATION', 'op[0] legend.set: unknown legend field: bogus')
  throwsM2(() => applyChangeOps(sample(), [{ op: 'legend.set', legend: {} }]), 'E_VALIDATION', 'op[0] legend.set: legend patch must contain at least one field')
  throwsM2(() => applyChangeOps(sample(), [{ op: 'legend.set', legend: 'x' }]), 'E_VALIDATION', 'op[0] legend.set: legend must be an object')
  throwsM2(() => applyChangeOps(sample(), [{ op: 'legend.set' }]), 'E_VALIDATION', 'op[0] legend.set: legend must be an object')
})

test('legend.set per-layer entries create, replace, clear and clean up customEntries', () => {
  const p = sample()
  delete p.legend
  const entry = { title: 'Cities A', items: [{ label: 'Low', color: '#dbeafe' }, { label: 'High', color: '#2563eb', shape: 'circle', size: 8 }] }
  const first = applyChangeOps(p, [{ op: 'legend.set', layerId: 'cities', legend: entry }])
  assert.deepEqual(first.project.legend, { title: 'Legend', groupByLayer: true, order: [], overrides: {}, customEntries: { cities: entry } })
  assert.notEqual(first.project.legend.customEntries.cities, entry)
  assert.equal(first.diffSummary.rows[0].target, 'cities')
  const entryJson = JSON.stringify(entry)
  assert.ok(entryJson.length > 100)
  assert.deepEqual(first.diffSummary.rows[0].changes, [{ field: 'legend.customEntries.cities', before: null, after: entryJson.slice(0, 99) + '…' }])

  const same = applyChangeOps(first.project, [{ op: 'legend.set', layerId: 'cities', legend: { title: 'Cities A', items: [{ label: 'Low', color: '#dbeafe' }, { label: 'High', color: '#2563eb', shape: 'circle', size: 8 }] } }])
  assert.deepEqual(same.diffSummary.rows[0].changes, [])
  assert.equal(same.diffSummary.summary, 'legend.set[cities]: no effective change')

  const replacedEntry = { items: [{ label: 'All', color: 'rgba(1, 2, 3, 0.5)' }] }
  const replaced = applyChangeOps(same.project, [{ op: 'legend.set', layerId: 'cities', legend: replacedEntry }])
  assert.deepEqual(replaced.project.legend.customEntries.cities, replacedEntry)
  assert.equal(replaced.project.legend.customEntries.cities.title, undefined)

  const cleared = applyChangeOps(replaced.project, [{ op: 'legend.set', layerId: 'cities', legend: null }])
  assert.equal('customEntries' in cleared.project.legend, false)
  assert.deepEqual(cleared.diffSummary.rows[0].changes, [{ field: 'legend.customEntries.cities', before: JSON.stringify(replacedEntry), after: null }])

  const clearedAgain = applyChangeOps(cleared.project, [{ op: 'legend.set', layerId: 'cities', legend: null }])
  assert.deepEqual(clearedAgain.diffSummary.rows[0].changes, [])
  assert.equal('customEntries' in clearedAgain.project.legend, false)

  const withMany = sample()
  withMany.legend = {
    title: 'Legend', groupByLayer: true, order: [],
    customEntries: { cities: { items: [{ label: 'C', color: '#000' }] }, other: { items: [{ label: 'O', color: '#fff' }] } },
  }
  const oneLeft = applyChangeOps(withMany, [{ op: 'legend.set', layerId: 'cities', legend: null }])
  assert.deepEqual(Object.keys(oneLeft.project.legend.customEntries), ['other'])

  const missingEntry = applyChangeOps(cleared.project, [{ op: 'legend.set', layerId: 'cities', legend: null }])
  assert.deepEqual(missingEntry.diffSummary.rows[0].changes, [])

  const oddCustom = sample()
  oddCustom.legend = { title: 'Legend', groupByLayer: true, order: [], overrides: {}, customEntries: 'weird' }
  const oddCleared = applyChangeOps(oddCustom, [{ op: 'legend.set', layerId: 'cities', legend: null }])
  assert.deepEqual(oddCleared.diffSummary.rows[0].changes, [])

  throwsM2(() => applyChangeOps(p, [{ op: 'legend.set', layerId: '', legend: { items: [] } }]), 'E_VALIDATION', 'op[0] legend.set: layerId is required')
  throwsM2(() => applyChangeOps(p, [{ op: 'legend.set', layerId: 'ghost', legend: null }]), 'E_VALIDATION', 'op[0] legend.set: layer not found: ghost')
  throwsM2(() => applyChangeOps(p, [{ op: 'legend.set', layerId: 'cities', legend: 'x' }]), 'E_VALIDATION', 'op[0] legend.set: legend must be an object or null for a layer entry')
  throwsM2(() => applyChangeOps(p, [{ op: 'legend.set', layerId: 'cities', legend: { items: [], bogus: 1 } }]), 'E_VALIDATION', 'op[0] legend.set: layer legend accepts only title and items')
  throwsM2(() => applyChangeOps(p, [{ op: 'legend.set', layerId: 'cities', legend: { title: 'x'.repeat(121), items: [] } }]), 'E_VALIDATION', 'op[0] legend.set: legend.title must be a string (max 120)')
  throwsM2(() => applyChangeOps(p, [{ op: 'legend.set', layerId: 'cities', legend: { title: 5, items: [] } }]), 'E_VALIDATION', 'op[0] legend.set: legend.title must be a string (max 120)')
  throwsM2(() => applyChangeOps(p, [{ op: 'legend.set', layerId: 'cities', legend: { title: 'No items' } }]), 'E_VALIDATION', 'op[0] legend.set: legend items must be an array (max 100)')
  throwsM2(() => applyChangeOps(p, [{ op: 'legend.set', layerId: 'cities', legend: { items: [{ label: 'x', color: 'red' }] } }]), 'E_VALIDATION', 'op[0] legend.set: legend.items[0].color must be a hex or rgb color')
  assert.equal(applyChangeOps(p, [{ op: 'legend.set', layerId: 'cities', legend: { items: [] } }]).project.legend.customEntries.cities.items.length, 0)
})

test('applyChangeOps is atomic and M2Error details locate the failing op', () => {
  const p = sample()
  const snapshot = JSON.stringify(p)
  const err = throwsM2(() => applyChangeOps(p, [
    { op: 'layer.setStyle', layerId: 'cities', style: { fillColor: '#000000' } },
    { op: 'layer.add', layer: { id: 'added', geojson: FC() } },
    { op: 'layer.setVisibility', layerId: 'cities', visible: 'not-bool' },
  ]), 'E_VALIDATION', 'op[2] layer.setVisibility: visible must be boolean')
  assert.deepEqual(err.details, { opIndex: 2, op: 'layer.setVisibility', reason: 'visible must be boolean' })
  assert.equal(JSON.stringify(p), snapshot)
  assert.equal('styles' in p, true)
  assert.equal('added' in (p.styles || {}), false)

  const styleErr = throwsM2(() => applyChangeOps(p, [
    { op: 'layer.setVisibility', layerId: 'cities', visible: false },
    { op: 'layer.setStyle', layerId: 'cities', style: { fillColor: 'red' } },
  ]), 'E_VALIDATION', 'op[1] layer.setStyle: style.fillColor must be a hex color')
  assert.deepEqual(styleErr.details, { opIndex: 1, op: 'layer.setStyle', reason: 'style.fillColor must be a hex color' })

  const missing = throwsM2(() => applyChangeOps(p, [{ op: 'layer.remove', layerId: 'ghost' }]), 'E_VALIDATION', 'op[0] layer.remove: layer not found: ghost')
  assert.deepEqual(missing.details, { opIndex: 0, op: 'layer.remove', reason: 'layer not found: ghost' })

  const unsupported = throwsM2(() => applyChangeOps(p, [{ op: 'layer.explode' }]), 'E_UNSUPPORTED', 'op[0] layer.explode: unknown change op')
  assert.deepEqual(unsupported.details, { opIndex: 0, op: 'layer.explode', reason: 'unknown change op' })

  const malformed = throwsM2(() => applyChangeOps(p, [{ op: 'layer.setVisibility', layerId: 'cities', visible: true }, { nope: 1 }]), 'E_VALIDATION', 'op[1] unknown: op must be an object with an op name')
  assert.deepEqual(malformed.details, { opIndex: 1, op: 'unknown', reason: 'op must be an object with an op name' })

  const filterErr = throwsM2(() => applyChangeOps(p, [{ op: 'layer.setFilter', layerId: 'cities', expression: ['get', 'pop'] }]), 'E_VALIDATION', 'op[0] layer.setFilter: operator "get" does not produce a boolean filter')
  assert.deepEqual(filterErr.details, { opIndex: 0, op: 'layer.setFilter', reason: 'operator "get" does not produce a boolean filter' })
  assert.equal(JSON.stringify(p), snapshot)

  const later = applyChangeOps(p, [{ op: 'layer.setVisibility', layerId: 'cities', visible: false }])
  assert.equal(later.project.layers[0].visible, false)
  assert.equal(JSON.stringify(p), snapshot)
})

test('diffSummary rows, compact placeholders and truncation are stable', () => {
  const base = sample()
  delete base.layers[0].filterExpression
  const r = applyChangeOps(base, [
    { op: 'layer.setVisibility', layerId: 'cities', visible: false },
    { op: 'layer.setFilter', layerId: 'cities', expression: ['has', 'x'] },
  ])
  assert.deepEqual(r.diffSummary.warnings, [])
  assert.equal(r.diffSummary.opCount, 2)
  assert.equal(r.diffSummary.rows.length, 2)
  assert.deepEqual(r.diffSummary.rows.map(row => row.opIndex), [0, 1])
  assert.equal(r.diffSummary.summary, 'layer.setVisibility[cities]: visible true → false | layer.setFilter[cities]: filterExpression ∅ → ["has","x"]')

  const eightStops = Array.from({ length: 8 }, (_, i) => ({ value: i, color: '#00000' + i }))
  const stops = applyChangeOps(sample(), [{ op: 'layer.setStyle', layerId: 'cities', style: { vectorStyleMode: 'graduated', vectorStyleProperty: 'pop', vectorStyleStops: eightStops } }])
  const stopsChange = stops.diffSummary.rows[0].changes.find(c => c.field === 'vectorStyleStops')
  assert.equal(stopsChange.after, '8 stops [#000000, #000001, #000002, #000003, …]')
  assert.match(stops.diffSummary.summary, /8 stops \[#000000, #000001, #000002, #000003, …\]/)

  const dash = applyChangeOps(sample(), [{ op: 'layer.setStyle', layerId: 'cities', style: { strokeDash: [1, 2, 3, 4, 5, 6, 7, 8] } }])
  assert.equal(dash.diffSummary.rows[0].changes[0].after, '[8 items]')

  const prop = applyChangeOps(sample(), [{ op: 'layer.setStyle', layerId: 'cities', style: { vectorStyleProperty: 'p'.repeat(160) } }])
  const propChange = prop.diffSummary.rows[0].changes[0]
  assert.equal(propChange.before, '')
  assert.equal(propChange.after.length, 100)
  assert.equal(propChange.after, 'p'.repeat(99) + '…')

  const labels = { field: 'f'.repeat(80), expression: 'e'.repeat(80) }
  const labelled = applyChangeOps(sample(), [{ op: 'layer.setStyle', layerId: 'cities', style: { labels } }])
  const labelsChange = labelled.diffSummary.rows[0].changes[0]
  assert.equal(labelsChange.field, 'labels')
  assert.equal(labelsChange.after.length, 100)
  assert.equal(labelsChange.after, JSON.stringify(labels).slice(0, 99) + '…')

  const longKeys = ['vectorStyleColorRamp', 'vectorStyleExpression', 'extrusionHeightProperty', 'extrusionBaseProperty', 'extrusionColorExpression', 'extrusionHeightExpression', 'extrusionBaseExpression', 'fillPatternSvg', 'markerSvg', 'diagramSizeProperty', 'heatmapColorRamp', 'heatmapWeightProperty', 'geometryGeneratorBufferProperty', 'geometryGeneratorSizeProperty', 'proportionalSizeProperty', 'vectorStyleProperty']
  const bulkyStyle = Object.fromEntries(longKeys.map(key => [key, 'v'.repeat(150)]))
  const bulkyStyle2 = Object.fromEntries(longKeys.map(key => [key, 'w'.repeat(150)]))
  const bulky = applyChangeOps(sample(), [
    { op: 'layer.setStyle', layerId: 'cities', style: bulkyStyle },
    { op: 'layer.setStyle', layerId: 'cities', style: bulkyStyle2 },
  ])
  assert.equal(bulky.diffSummary.rows.length, 2)
  assert.equal(bulky.diffSummary.summary.length, 2393)
  assert.ok(bulky.diffSummary.summary.endsWith('… (truncated)'))
  assert.ok(bulky.diffSummary.summary.length < 2400)
})

test('ops in one batch observe earlier changes and slug/duplicate checks', () => {
  const p = sample()
  const r = applyChangeOps(p, [
    { op: 'layer.add', layer: { id: 'batch', name: 'Batch', geojson: FC() } },
    { op: 'layer.setVisibility', layerId: 'batch', visible: false },
    { op: 'layer.setFilter', layerId: 'batch', expression: ['has', 'name'] },
    { op: 'legend.set', layerId: 'batch', legend: { items: [{ label: 'B', color: '#fff' }] } },
    { op: 'layer.add', name: 'Batch', geojson: FC() },
    { op: 'layer.add', name: 'Batch', geojson: FC() },
  ])
  assert.deepEqual(r.project.layers.map(l => l.id), ['cities', 'batch', 'batch-2', 'batch-3'])
  const batch = r.project.layers[1]
  assert.equal(batch.visible, false)
  assert.deepEqual(batch.filterExpression, ['has', 'name'])
  assert.deepEqual(Object.keys(r.project.legend.customEntries), ['batch'])
  assert.equal(r.diffSummary.rows.length, 6)

  const dup = throwsM2(() => applyChangeOps(p, [
    { op: 'layer.add', layer: { id: 'batch', geojson: FC() } },
    { op: 'layer.add', layer: { id: 'batch', geojson: FC() } },
  ]), 'E_VALIDATION', 'op[1] layer.add: layer id already exists: batch')
  assert.equal(dup.details.opIndex, 1)

  const removedAndReadded = applyChangeOps(p, [
    { op: 'layer.add', layer: { id: 'temp', geojson: FC(), style: { fillColor: '#000000' } } },
    { op: 'legend.set', layerId: 'temp', legend: { items: [{ label: 'T', color: '#000' }] } },
    { op: 'layer.remove', layerId: 'temp' },
    { op: 'layer.add', layer: { id: 'temp', name: 'Again', geojson: FC([FEATURE]) } },
  ])
  assert.deepEqual(removedAndReadded.project.layers.map(l => l.id), ['cities', 'temp'])
  assert.equal(removedAndReadded.project.layers[1].name, 'Again')
  assert.deepEqual(removedAndReadded.project.legend.customEntries, {})
  assert.deepEqual(removedAndReadded.project.styles.temp, {})
  assert.equal(removedAndReadded.project.layers[1].geojson.features.length, 1)
})

test('previewChangeOps dry-runs without mutating and matches applyChangeOps', () => {
  const p = sample()
  const ops = [
    { op: 'layer.setStyle', layerId: 'cities', style: { fillColor: '#abcdef' } },
    { op: 'layer.add', layer: { id: 'preview-layer', geojson: FC([FEATURE]) } },
    { op: 'legend.set', legend: { title: 'Preview' } },
  ]
  const snapshot = JSON.stringify(p)
  const preview = previewChangeOps(p, ops)
  assert.equal(JSON.stringify(p), snapshot)
  assert.equal(preview.project.layers[0].style.fillColor, '#abcdef')
  assert.equal(preview.project.layers.length, 2)
  assert.equal(preview.project.legend.title, 'Preview')
  assert.notEqual(preview.project, p)
  const applied = applyChangeOps(sample(), ops)
  assert.deepEqual(preview.diffSummary, applied.diffSummary)
  assert.deepEqual(preview.project, applied.project)
  throwsM2(() => previewChangeOps(p, [{ op: 'layer.setStyle', layerId: 'cities', style: { fillColor: 'red' } }]), 'E_VALIDATION', 'op[0] layer.setStyle: style.fillColor must be a hex color')
  assert.equal(JSON.stringify(p), snapshot)
})

test('documentFingerprint ignores transient fields and handles invalid inputs', () => {
  for (const bad of [null, undefined, 'project', 42, false]) assert.equal(documentFingerprint(bad), '')
  const p = sample()
  const base = documentFingerprint(p)
  assert.match(base, /^[0-9a-f]{16}$/)

  const stripped = { ...p }
  for (const key of ['mapView', 'selectedLayerId', 'selectedLayerIds', 'selectedFeatureId', 'selectedFeatureIds', 'selectedFeatures']) delete stripped[key]
  assert.equal(base, documentFingerprint(stripped))
  assert.equal(base, documentFingerprint({
    ...p,
    mapView: { zoom: 99, center: [0, 0], pitch: 50 },
    selectedLayerId: 'other',
    selectedLayerIds: ['a', 'b'],
    selectedFeatureId: 'f',
    selectedFeatureIds: ['f'],
    selectedFeatures: [{ id: 'f' }],
  }))
  assert.notEqual(base, documentFingerprint({ ...p, name: 'Changed' }))
  assert.notEqual(base, documentFingerprint({ ...p, layers: p.layers.slice(1) }))
  assert.notEqual(base, documentFingerprint({ ...p, legend: { title: 'Changed' } }))

  const snapshot = JSON.stringify(p)
  documentFingerprint(p)
  assert.equal(JSON.stringify(p), snapshot)
})

test('viewFingerprint rounds five decimals, defaults bearing/pitch and rejects empties', () => {
  for (const bad of [undefined, null, 0, '', false]) assert.equal(viewFingerprint(bad), '')
  const base = viewFingerprint({ center: [0, 20], zoom: 2, bearing: 0, pitch: 0 })
  assert.match(base, /^[0-9a-f]{16}$/)
  assert.equal(base, viewFingerprint({ center: [0, 20], zoom: 2 }))
  assert.equal(base, viewFingerprint({ center: [0, 20], zoom: 2, bearing: null, pitch: undefined }))
  assert.equal(base, viewFingerprint({ center: [0, 20], zoom: 2, bbox: [1, 2, 3, 4], extra: true }))

  assert.equal(
    viewFingerprint({ center: [1.000004, 2.123451], zoom: 3.000004 }),
    viewFingerprint({ center: [1, 2.12345], zoom: 3 }),
  )
  assert.equal(viewFingerprint({ zoom: 2.000001 }), viewFingerprint({ zoom: 2.000002 }))
  assert.notEqual(viewFingerprint({ zoom: 2.00001 }), viewFingerprint({ zoom: 2 }))
  assert.notEqual(viewFingerprint({ center: [0, 20, 30], zoom: 2 }), base)
  assert.notEqual(viewFingerprint({ zoom: 2, pitch: 30 }), viewFingerprint({ zoom: 2 }))
  assert.notEqual(viewFingerprint({ zoom: 2, bearing: 10 }), viewFingerprint({ zoom: 2 }))

  assert.equal(viewFingerprint({ center: [NaN, Infinity], zoom: 1 }), viewFingerprint({ center: [null, null], zoom: 1 }))
  assert.equal(viewFingerprint({ center: 'not-an-array', zoom: 1 }), viewFingerprint({ center: null, zoom: 1 }))
  assert.equal(viewFingerprint({ center: undefined, zoom: 1 }), viewFingerprint({ center: null, zoom: 1 }))
  assert.notEqual(viewFingerprint({}), '')
})

test('createUndoSummary defaults, converts labels and caps length', () => {
  assert.deepEqual(createUndoSummary(), { label: 'change', ops: 0 })
  assert.deepEqual(createUndoSummary(''), { label: 'change', ops: 0 })
  assert.deepEqual(createUndoSummary(null, [{}, {}]), { label: 'change', ops: 2 })
  assert.deepEqual(createUndoSummary(0, []), { label: 'change', ops: 0 })
  assert.deepEqual(createUndoSummary('Move layers', [1, 2, 3]), { label: 'Move layers', ops: 3 })
  assert.deepEqual(createUndoSummary(12345), { label: '12345', ops: 0 })
  assert.equal(createUndoSummary('x'.repeat(300)).label.length, 160)
  assert.equal(createUndoSummary('x'.repeat(300)).label, 'x'.repeat(160))
  assert.deepEqual(Object.keys(createUndoSummary('lab', [1])), ['label', 'ops'])
  assert.deepEqual(createUndoSummary('lab', undefined), { label: 'lab', ops: 0 })
})
