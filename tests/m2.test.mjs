import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { applyChangeOps, documentFingerprint, viewFingerprint, validateFilterExpression, validateStylePatch, M2Error } from '../m2.js'

const sample = () => JSON.parse(fs.readFileSync(new URL('../fixtures/sample.geolibre', import.meta.url), 'utf8'))

test('graduated style + global legend + custom layer legend in one atomic batch', () => {
  const p = sample()
  const before = documentFingerprint(p)
  const r = applyChangeOps(p, [
    { op: 'layer.setStyle', layerId: 'cities', style: { vectorStyleMode: 'graduated', vectorStyleProperty: 'pop', vectorStyleClassCount: 2, vectorStyleClassificationScheme: 'manual', vectorStyleColorRamp: 'blue', vectorStyleStops: [{ value: 0, color: '#dbeafe' }, { value: 50, color: '#2563eb', label: 'High' }] } },
    { op: 'legend.set', legend: { title: 'Population', groupByLayer: true, panelVisible: true, panelPosition: 'bottom-right' } },
    { op: 'legend.set', layerId: 'cities', legend: { title: 'Cities', items: [{ label: 'Low', color: '#dbeafe' }, { label: 'High', color: '#2563eb' }] } },
  ])
  assert.equal(before, documentFingerprint(p))
  assert.notEqual(before, documentFingerprint(r.project))
  assert.equal(r.project.layers[0].style.vectorStyleMode, 'graduated')
  assert.equal(r.project.layers[0].style.vectorStyleProperty, 'pop')
  assert.equal(r.project.styles.cities.vectorStyleMode, 'graduated')
  assert.deepEqual(r.project.styles.cities.vectorStyleStops, r.project.layers[0].style.vectorStyleStops)
  assert.equal(r.project.legend.title, 'Population')
  assert.equal(r.project.legend.panelVisible, true)
  assert.equal(r.project.legend.customEntries.cities.items.length, 2)
  assert.equal(r.diffSummary.rows.length, 3)
  assert.match(r.diffSummary.summary, /layer.setStyle\[cities\]/)
})

test('invalid op rejects whole batch with op index and leaves input untouched', () => {
  const p = sample()
  const snapshot = JSON.stringify(p)
  assert.throws(() => applyChangeOps(p, [
    { op: 'layer.setVisibility', layerId: 'cities', visible: false },
    { op: 'layer.setStyle', layerId: 'cities', style: { fillColor: 'red' } },
  ]), err => err instanceof M2Error && err.code === 'E_VALIDATION' && err.details.opIndex === 1)
  assert.equal(JSON.stringify(p), snapshot)
  assert.throws(() => applyChangeOps(p, [{ op: 'layer.explode', layerId: 'cities' }]), err => err.code === 'E_UNSUPPORTED' && err.details.opIndex === 0)
  assert.throws(() => applyChangeOps(p, Array.from({ length: 65 }, () => ({ op: 'layer.setVisibility', layerId: 'cities', visible: true }))), err => err.code === 'E_TOO_LARGE')
})

test('style validation covers colors, enums, bounds, stop schemas, rules and cross-field constraints', () => {
  assert.throws(() => validateStylePatch({ fillColor: 'tomato' }), /hex color/)
  assert.throws(() => validateStylePatch({ unknownField: 1 }), /unknown LayerStyle field/)
  assert.throws(() => validateStylePatch({ vectorStyleMode: 'nonsense' }), /one of/)
  assert.throws(() => validateStylePatch({ minZoom: 10 }, { maxZoom: 5 }), /minZoom must be <=/)
  assert.throws(() => validateStylePatch({ vectorStyleMode: 'graduated' }, { vectorStyleProperty: '' }), /vectorStyleProperty is required/)
  assert.throws(() => validateStylePatch({ vectorStyleMode: 'graduated', vectorStyleProperty: 'pop' }, { vectorStyleStops: [] }), /at least one stop/)
  assert.throws(() => validateStylePatch({ vectorStyleStops: [{ value: 'high', color: '#ffffff' }] }, { vectorStyleMode: 'graduated', vectorStyleProperty: 'pop' }), /finite number/)
  assert.throws(() => validateStylePatch({ vectorStyleStops: [{ value: '', color: '#ffffff' }] }, { vectorStyleMode: 'categorized', vectorStyleProperty: 'name' }), /non-empty string for categorized/)
  assert.throws(() => validateStylePatch({ vectorRules: [{ id: 'r1', label: 'bad', filter: '[]', color: '#ffffff' }] }, { vectorStyleMode: 'rule-based' }), /invalid/)
  assert.equal(validateStylePatch({ vectorRules: [{ id: 'r1', label: 'A', filter: '["==",["get","name"],"A"]', color: '#ffffff', isElse: false }] }, { vectorStyleMode: 'rule-based', vectorRules: [] }), true)
  assert.equal(validateStylePatch({ fillColor: '#112233', strokeOpacity: 0.5, labels: { enabled: true, field: 'name', color: '#111111' } }), true)
})

test('filter expressions validate boolean operators and clear on null', () => {
  for (const e of [['all', ['>=', ['get', 'pop'], 20], ['has', 'name']], ['==', ['get', 'name'], 'A'], ['!', ['has', 'x']], ['in', ['get', 'name'], ['literal', ['A', 'B']]], ['all', ['any', ['>', ['get', 'pop'], 5], ['<', ['get', 'pop'], 1]]]]) assert.equal(validateFilterExpression(e), true)
  assert.throws(() => validateFilterExpression('pop > 10'), err => err instanceof M2Error && err.code === 'E_VALIDATION')
  assert.throws(() => validateFilterExpression(['bogusOp', 1]), /unknown MapLibre/)
  assert.throws(() => validateFilterExpression(['get', 'pop']), /does not produce a boolean/)
  assert.throws(() => validateFilterExpression(['==', ['get', 'pop']]), /expects two operands/)
  let p = applyChangeOps(sample(), [{ op: 'layer.setFilter', layerId: 'cities', expression: ['>', ['get', 'pop'], 50] }]).project
  assert.deepEqual(p.layers[0].filterExpression, ['>', ['get', 'pop'], 50])
  p = applyChangeOps(p, [{ op: 'layer.setFilter', layerId: 'cities', expression: null }]).project
  assert.equal('filterExpression' in p.layers[0], false)
})

test('add inline GeoJSON layer, visibility, remove with reference scrub', () => {
  let r = applyChangeOps(sample(), [{ op: 'layer.add', name: 'Counties', id: 'counties', geojson: { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { name: 'One', density: 12 }, geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]] } }] }, style: { fillColor: '#aabbcc', vectorStyleMode: 'graduated', vectorStyleProperty: 'density', vectorStyleStops: [{ value: 0, color: '#aabbcc' }], vectorStyleClassCount: 1 } }])
  assert.equal(r.project.layers.length, 2)
  assert.equal(r.project.layers[1].id, 'counties')
  assert.equal(r.project.styles.counties.fillColor, '#aabbcc')
  assert.throws(() => applyChangeOps(r.project, [{ op: 'layer.add', id: 'counties', geojson: { type: 'FeatureCollection', features: [] } }]), /already exists/)
  assert.throws(() => applyChangeOps(r.project, [{ op: 'layer.add', layer: { type: 'raster', id: 'raster-1' } }]), err => err.code === 'E_UNSUPPORTED')
  r = applyChangeOps(r.project, [{ op: 'layer.setVisibility', layerId: 'counties', visible: false }, { op: 'legend.set', legend: { order: ['counties', 'cities'], overrides: { counties: { label: 'County' } } } }, { op: 'layer.remove', layerId: 'counties' }])
  assert.equal(r.project.layers.length, 1)
  assert.equal('counties' in r.project.styles, false)
  assert.equal('counties' in r.project.legend.overrides, false)
  assert.deepEqual(r.project.legend.order, ['cities'])
})

test('legend validation rejects malformed custom entries', () => {
  assert.throws(() => applyChangeOps(sample(), [{ op: 'legend.set', legend: { title: '' } }]), /non-empty string/)
  assert.throws(() => applyChangeOps(sample(), [{ op: 'legend.set', layerId: 'cities', legend: { items: [{ label: 'x', color: 'red' }] } }]), /hex or rgb color/)
  assert.throws(() => applyChangeOps(sample(), [{ op: 'legend.set', layerId: 'missing', legend: { items: [{ label: 'x', color: '#000000' }] } }]), /layer not found/)
})

test('document fingerprint ignores mapView and selection; viewFingerprint tracks camera only', () => {
  const p = sample()
  const h = documentFingerprint(p)
  assert.equal(h, documentFingerprint({ ...p, mapView: { center: [1, 2], zoom: 3 }, selectedLayerId: 'x', selectedFeatureIds: ['a'] }))
  const v1 = viewFingerprint({ center: [0, 20], zoom: 2, bearing: 0, pitch: 0, bbox: [1, 2, 3, 4] })
  const v2 = viewFingerprint({ center: [0, 20], zoom: 2, bearing: 0, pitch: 0, bbox: [9, 9, 9, 9] })
  assert.equal(v1, v2)
  assert.notEqual(v1, viewFingerprint({ center: [0, 20], zoom: 2.1, bearing: 0, pitch: 0 }))
})
