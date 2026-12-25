import test from 'node:test'
import assert from 'node:assert/strict'
import {
  GWB_PROTOCOL_VERSION,
  M3_LIMITS,
  isSecretLikeField,
  isLikelySecretValue,
  describeLayerSchema,
  buildContextPack,
  formatContextText,
  diffProjects,
  normalizeAssistantState,
  normalizeBudget,
  normalizeDelegationGoal,
  normalizeScopeLayers,
  buildDelegationPrompt,
  delegationWriteSummary,
} from '../m3.js'

const C = M3_LIMITS.context
const D = M3_LIMITS.delegation
const FIXED_NOW = new Date('2024-01-02T03:04:05.000Z')
const NOW_ISO = FIXED_NOW.toISOString()

const feature = (id, properties, geometryType = 'Point') => ({
  type: 'Feature',
  id,
  properties,
  geometry: geometryType ? { type: geometryType, coordinates: [0, 0] } : null,
})

const makeLayer = (id, propertiesList = [], extra = {}) => ({
  id,
  name: 'Layer ' + id,
  type: 'geojson',
  visible: true,
  geojson: {
    type: 'FeatureCollection',
    features: propertiesList.map((props, i) => feature(id + '-f' + i, props)),
  },
  ...extra,
})

const makeProject = (layers, extra = {}) => ({ name: 'Edge project', layers, ...extra })

// ── constants and secret detectors ──────────────────────────────────────────

test('M3_LIMITS and GWB_PROTOCOL_VERSION pin every documented bound', () => {
  assert.equal(GWB_PROTOCOL_VERSION, '1.1')
  assert.deepEqual(M3_LIMITS, {
    context: {
      maxLayers: 20,
      maxFieldsPerLayer: 12,
      maxAvailableFields: 40,
      maxAttributeRows: 20,
      defaultAttributeRows: 3,
      defaultFieldsPerLayer: 8,
      maxValueChars: 160,
      maxTextChars: 14000,
      maxFeatureScan: 300,
      previewTtlMs: 600000,
    },
    delegation: { maxGoalChars: 4000, minSeconds: 30, maxSeconds: 1800, defaultSeconds: 300, maxScopeLayers: 20 },
  })
  assert.ok(Object.isFrozen(M3_LIMITS) === false) // plain constants object, not frozen
})

test('isSecretLikeField matches credential words with separators, case and suffixes, but rejects non-strings', () => {
  const secret = [
    'api_key', 'api-key', 'apiKey', 'API_KEY', 'apikey', 'apikeys', 'api_keys', 'api_key_id',
    'secret', 'client_secret', 'clientSecret', 'secrets', 'my_secret_value',
    'password', 'passwd', 'pwd', 'PASSWORD', 'user_password', 'password_hash', 'db_password',
    'token', 'my-token', 'access_token', 'refresh-token', 'access-token', 'TOKEN', 'tokens', 'token_s',
    'auth', 'auth_header', 'authorization', 'Authorization', 'x-auth', 'auths',
    'cookie', 'cookie_id', 'credential', 'credentials', 'credential_id',
    'private_key', 'private-key', 'session_key', 'session-key', 'x_api_key', 'user.refresh_token',
  ]
  for (const name of secret) assert.equal(isSecretLikeField(name), true, name + ' should be secret-like')

  const notSecret = [
    'density', 'population', 'name', 'status', 'monkey', 'key', 'public_key', 'my_key', 'my-key',
    'author', 'authority', 'tokenizer', 'passwordless', 'secretary', 'cred',
    '', ' ', 'a', 'api key', 'SECRETToken', 'TOKENValue',
  ]
  for (const name of notSecret) assert.equal(isSecretLikeField(name), false, name + ' should not be secret-like')

  for (const value of [null, undefined, 0, 42, true, {}, ['api_key'], Symbol('token')]) {
    assert.equal(isSecretLikeField(value), false)
  }
})

test('isSecretLikeField treats camelCase and PascalCase credential names as secret-like', () => {
  const camel = [
    'userToken', 'accessToken', 'refreshToken', 'authToken', 'dbPassword', 'userPassword', 'PasswordHash',
    'secretKey', 'clientSecret', 'privateKey', 'sessionKey', 'ApiKey', 'cookieMonster', 'myAuth', 'apiToken',
    'apiSecretKey', 'accessTokenId', 'authHeader', 'userCookie', 'dbCredential', 'tokenValue', 'oauthToken', 'pwdHash',
  ]
  for (const name of camel) assert.equal(isSecretLikeField(name), true, name + ' should be secret-like')
  // All-caps acronyms are not split by the camelCase normalizer
  for (const name of ['SECRETToken', 'TOKENValue', 'userID', 'latLng']) {
    assert.equal(isSecretLikeField(name), false, name + ' should not be secret-like')
  }
})

test('isLikelySecretValue recognises every credential value shape and its exact length boundaries', () => {
  const hits = [
    'sk-' + 'a'.repeat(12),
    'prefix sk-' + 'a'.repeat(12),
    'sk-abc_DEF-0123456789',
    'ghp_' + 'a'.repeat(20),
    'gho_' + 'a'.repeat(20),
    'ghu_' + 'a'.repeat(25),
    'ghs_' + 'a'.repeat(20),
    'ghr_' + 'a'.repeat(20),
    'AKIA' + '0123456789ABCDEF',
    'AKIAIOSFODNN7EXAMPLE',
    'Bearer ' + 'a'.repeat(16),
    'bearer ' + 'a'.repeat(20),
    'token BEARER abc.def-ghi_jkl12345',
    '-----BEGIN PRIVATE KEY-----',
    '-----BEGIN RSA PRIVATE KEY-----',
    '-----BEGIN EC PRIVATE KEY-----',
    'postgres://user:pass@host:5432/db',
    'postgresql://user:pass@host/db',
    'mysql://root:pw@localhost/db',
    'mongodb://user:pw@cluster/db',
    'mongodb+srv://user:pw@cluster/db',
    'x mysql://root:pw@localhost/db',
  ]
  for (const value of hits) assert.equal(isLikelySecretValue(value), true, JSON.stringify(value) + ' should be secret-like')

  const misses = [
    'sk-' + 'a'.repeat(11), 'task-' + 'a'.repeat(20), 'xsk-' + 'a'.repeat(20), 'sk-abc def ghi jkl',
    'ghp_' + 'a'.repeat(19), 'ghx_' + 'a'.repeat(20), 'github_pat_' + 'a'.repeat(30),
    'AKIA' + 'a'.repeat(16), 'AKIA' + '0'.repeat(15), 'akia' + '0'.repeat(16),
    'Bearer ' + 'a'.repeat(15), 'Bearer', 'Bearer ' + 'a'.repeat(15) + '!',
    '-----BEGIN PUBLIC KEY-----', '-----BEGIN PRIVATE KEY---',
    'postgres://user@host/db', 'postgres://host/db', 'mysql://host/db', 'mongodb+srv://user@host/db', 'file://user:pass@host/db',
    '', 'plain text', 'density', 'a'.repeat(200),
  ]
  for (const value of misses) assert.equal(isLikelySecretValue(value), false, JSON.stringify(value) + ' should not be secret-like')

  for (const value of [null, undefined, 0, 123456789012, true, {}, ['sk-' + 'a'.repeat(12)]]) {
    assert.equal(isLikelySecretValue(value), false)
  }
})

// ── describeLayerSchema ─────────────────────────────────────────────────────

test('describeLayerSchema tolerates missing or malformed layers and prefers geojson.features', () => {
  for (const layer of [null, undefined, 'not-a-layer', 42, {}]) {
    assert.deepEqual(describeLayerSchema(layer), {
      id: '', name: '', type: 'unknown', visible: true, featureCount: 0, fields: [], fieldsTruncated: false, redactedFields: 0,
    })
  }
  const fallback = describeLayerSchema({ id: 7, type: 9, visible: false, features: [{ properties: { a: 1 } }, { properties: { b: 2 } }] })
  assert.deepEqual(fallback, { id: '7', name: '7', type: '9', visible: false, featureCount: 2, fields: ['a', 'b'], fieldsTruncated: false, redactedFields: 0 })
  // An existing (even empty) geojson.features array wins over layer.features
  const preferred = describeLayerSchema({ id: 'p', name: 'P', geojson: { features: [{ properties: { only: 1 } }] }, features: [{ properties: { ignored: 2 } }] })
  assert.deepEqual(preferred.fields, ['only'])
  assert.equal(preferred.featureCount, 1)
  const emptyGeo = describeLayerSchema({ id: 'p', geojson: { features: [] }, features: [{ properties: { ignored: 2 } }] })
  assert.equal(emptyGeo.featureCount, 0)
  assert.deepEqual(emptyGeo.fields, [])
  // A non-finite or false visible flag still reads as visible; only literal false hides a layer
  assert.equal(describeLayerSchema({ visible: 0 }).visible, true)
  assert.equal(describeLayerSchema({ visible: false }).visible, false)
})

test('describeLayerSchema scans only the first maxScan features and skips malformed features/properties', () => {
  const features = [
    null,
    { properties: null },
    { properties: 'not-an-object' },
    { properties: { alpha: 1 } },
    { properties: { beta: 2 } },
    { properties: { gamma: 3 } },
  ]
  const layer = { id: 'l', geojson: { features } }
  const all = describeLayerSchema(layer)
  assert.deepEqual(all.fields, ['alpha', 'beta', 'gamma'])
  assert.equal(all.featureCount, 6)
  assert.deepEqual(describeLayerSchema(layer, 0).fields, [])
  assert.equal(describeLayerSchema(layer, 0).featureCount, 6)
  assert.deepEqual(describeLayerSchema(layer, -5).fields, [])
  assert.deepEqual(describeLayerSchema(layer, 1.9).fields, [])
  assert.deepEqual(describeLayerSchema(layer, 4).fields, ['alpha'])
  assert.deepEqual(describeLayerSchema(layer, 5).fields, ['alpha', 'beta'])
  const huge = describeLayerSchema(layer, 10000)
  assert.deepEqual(huge.fields, ['alpha', 'beta', 'gamma'])
})

test('describeLayerSchema caps offered fields at 40, keeps insertion order and counts secret-like occurrences', () => {
  const props = Object.fromEntries(Array.from({ length: 45 }, (_, i) => ['f' + i, i]))
  props.api_key = 'sk-abcdefghijklmnop1234'
  const props2 = { f0: 0, zeta: 1, api_key: 'again', token: 'also-secret' }
  const cat = describeLayerSchema({ id: 'wide', name: 'Wide', geojson: { features: [{ properties: props }, { properties: props2 }, { properties: props }] } })
  assert.equal(cat.fields.length, C.maxAvailableFields)
  assert.equal(cat.fields[0], 'f0')
  assert.equal(cat.fields[39], 'f39')
  assert.ok(!cat.fields.includes('api_key') && !cat.fields.includes('token') && !cat.fields.includes('zeta'))
  assert.equal(cat.fieldsTruncated, true)
  assert.equal(cat.redactedFields, 4) // 1 + 2 + 1 occurrences, not distinct names
  // Hitting the cap exactly still reports truncation; no overflow field is invented
  const exact = Object.fromEntries(Array.from({ length: 40 }, (_, i) => ['k' + i, i]))
  const exactCat = describeLayerSchema({ id: 'exact', geojson: { features: [{ properties: exact }] } })
  assert.equal(exactCat.fields.length, 40)
  assert.equal(exactCat.fieldsTruncated, true)
  const under = Object.fromEntries(Array.from({ length: 39 }, (_, i) => ['k' + i, i]))
  assert.equal(describeLayerSchema({ id: 'under', geojson: { features: [{ properties: under }] } }).fieldsTruncated, false)
})

// ── buildContextPack ───────────────────────────────────────────────────────

test('buildContextPack rejects non-object projects with E_VALIDATION and tolerates missing layers', () => {
  for (const project of [null, undefined, 0, '', 'project', true]) {
    assert.throws(() => buildContextPack({ project }), (err) => {
      assert.equal(err.name, 'M2Error')
      assert.equal(err.code, 'E_VALIDATION')
      assert.match(err.message, /A project is required/)
      return true
    })
  }
  const empty = buildContextPack({ project: {}, now: FIXED_NOW })
  assert.equal(empty.pack.v, 2)
  assert.equal(empty.pack.contextId, '')
  assert.equal(empty.pack.generatedAt, NOW_ISO)
  assert.deepEqual(empty.pack.project, { name: null, path: null, docRevision: null })
  assert.deepEqual(empty.pack.layers, [])
  assert.equal(empty.pack.viewport, null)
  assert.equal(empty.pack.selection, null)
  assert.equal(empty.pack.screenshot, null)
  assert.deepEqual(empty.warnings, [])
  assert.deepEqual(empty.counts, { layers: 0, fields: 0, rows: 0, chars: empty.text.length })
  assert.deepEqual(empty.options, { layerIds: [], fields: {}, attributeLimit: C.defaultAttributeRows, includeScreenshot: false })
  assert.match(empty.text, /项目：未命名（未保存到工作区文件）/)
  assert.match(empty.text, /已选图层（0）：无/)
  assert.match(empty.text, /选择：暂无/)
  assert.match(empty.text, /地图截图：未附/)
  assert.ok(!empty.text.includes('视口：'))
  assert.ok(!empty.text.includes('警告：'))
  const nonArrayLayers = buildContextPack({ project: { layers: 'nope', name: 12 }, now: 'plain-timestamp' })
  assert.deepEqual(nonArrayLayers.pack.layers, [])
  assert.equal(nonArrayLayers.pack.project.name, null)
  assert.equal(nonArrayLayers.pack.generatedAt, 'plain-timestamp')
  // options: null is accepted without throwing
  const nullOptions = buildContextPack({ project: makeProject([makeLayer('a', [{ x: 1 }])]), options: null, now: FIXED_NOW })
  assert.deepEqual(nullOptions.options.layerIds, ['a'])
  assert.equal(nullOptions.options.attributeLimit, C.defaultAttributeRows)
})

test('buildContextPack defaults to visible layers only and honours explicit order, hidden layers and unknown ids', () => {
  const project = makeProject([
    makeLayer('v1', [{ a: 1 }]),
    makeLayer('h1', [{ a: 2 }], { visible: false }),
    makeLayer('v2', [{ a: 3 }], { visible: 0 }),
    makeLayer('h2', [{ a: 4 }], { visible: true }),
  ])
  const defaults = buildContextPack({ project, now: FIXED_NOW })
  assert.deepEqual(defaults.options.layerIds, ['v1', 'v2', 'h2'])
  assert.deepEqual(defaults.pack.layers.map(l => l.id), ['v1', 'v2', 'h2'])
  assert.deepEqual(defaults.pack.layers.map(l => l.visible), [true, true, true])
  assert.deepEqual(defaults.catalog.layers.map(l => [l.id, l.visible]), [['v1', true], ['h1', false], ['v2', true], ['h2', true]])
  const explicit = buildContextPack({ project, options: { layerIds: ['h1', 'v2', 'h1', 7, null, 'missing', 'v1'] }, now: FIXED_NOW })
  assert.deepEqual(explicit.options.layerIds, ['h1', 'v2', 'v1'])
  assert.deepEqual(explicit.pack.layers.map(l => l.id), ['h1', 'v2', 'v1'])
  assert.equal(explicit.pack.layers[0].visible, false)
  assert.match(explicit.text, /\[h1\] Layer h1（geojson，隐藏）/)
  assert.equal(explicit.catalog.layers.length, 4) // catalog always lists every candidate, not only selected
  const none = buildContextPack({ project, options: { layerIds: [] }, now: FIXED_NOW })
  assert.deepEqual(none.pack.layers, [])
  assert.match(none.text, /已选图层（0）：无/)
  // A non-array layerIds option falls back to the default visible selection
  const bad = buildContextPack({ project, options: { layerIds: 'v1' }, now: FIXED_NOW })
  assert.deepEqual(bad.options.layerIds, ['v1', 'v2', 'h2'])
})

test('buildContextPack caps candidates at 20 layers and warns; explicit ids never reach beyond the catalog', () => {
  const layers = Array.from({ length: 25 }, (_, i) => makeLayer('L' + String(i).padStart(2, '0'), [{ a: i }], { visible: i >= 20 }))
  const out = buildContextPack({ project: makeProject(layers), now: FIXED_NOW })
  assert.equal(out.catalog.layers.length, C.maxLayers)
  assert.deepEqual(out.warnings, ['only the first ' + C.maxLayers + ' layers are offered as context candidates'])
  assert.equal(out.warnings, out.pack.warnings)
  assert.deepEqual(out.pack.warnings, out.warnings)
  assert.deepEqual(out.options.layerIds, []) // all first 20 are hidden; the visible 5 are outside the catalog
  assert.ok(!out.text.includes('L05'))
  assert.match(out.text, /警告：only the first 20 layers are offered as context candidates/)
  const requested = ['L20', ...Array.from({ length: 25 }, (_, i) => 'L' + String(i).padStart(2, '0'))]
  const explicit = buildContextPack({ project: makeProject(layers), options: { layerIds: requested }, now: FIXED_NOW })
  assert.equal(explicit.options.layerIds.length, 20)
  assert.ok(!explicit.options.layerIds.includes('L20'))
  assert.equal(explicit.options.layerIds[0], 'L00')
  assert.equal(explicit.pack.layers.length, 20)
  // exactly 20 layers: no warning
  const allVisible = layers.slice(0, 20).map(l => ({ ...l, visible: true }))
  const exact = buildContextPack({ project: makeProject(allVisible), now: FIXED_NOW })
  assert.deepEqual(exact.warnings, [])
  assert.equal(exact.pack.layers.length, 20)
})

test('buildContextPack field whitelist: defaults to 8, explicit allows 12 valid unique fields only', () => {
  const props = Object.fromEntries(Array.from({ length: 15 }, (_, i) => ['f' + i, i]))
  const project = makeProject([makeLayer('wide', [props]), makeLayer('other', [{ x: 1 }])])
  const defaults = buildContextPack({ project, now: FIXED_NOW })
  assert.deepEqual(defaults.options.fields.wide, Array.from({ length: 8 }, (_, i) => 'f' + i))
  assert.deepEqual(defaults.options.fields.other, ['x'])
  assert.equal(defaults.pack.layers[0].fields.length, C.defaultFieldsPerLayer)
  const want = ['f10', 'unknown', 'f10', 3, null, ...Array.from({ length: 12 }, (_, i) => 'f' + i)]
  const explicit = buildContextPack({ project, options: { fields: { wide: want, other: ['x'], ghost: ['x'] }, layerIds: ['wide'] }, attributeLimit: 1, now: FIXED_NOW })
  assert.deepEqual(explicit.options.fields.wide, ['f10', 'f0', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'f11'])
  assert.equal(explicit.options.fields.wide.length, C.maxFieldsPerLayer)
  assert.equal(Object.prototype.hasOwnProperty.call(explicit.options.fields, 'other'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(explicit.options.fields, 'ghost'), false)
  assert.deepEqual(Object.keys(explicit.pack.layers[0].rows[0]), explicit.options.fields.wide)
  assert.ok(!explicit.text.includes('f12'))
  const noFields = buildContextPack({ project, options: { fields: { wide: [] }, attributeLimit: 5 }, now: FIXED_NOW })
  assert.deepEqual(noFields.options.fields.wide, [])
  assert.deepEqual(noFields.pack.layers[0].rows, []) // rows require at least one field
  assert.match(noFields.text, /字段白名单 （未选字段）；属性行 0/)
  const nonObjectFields = buildContextPack({ project, options: { fields: 'wide' }, attributeLimit: 1, now: FIXED_NOW })
  assert.deepEqual(nonObjectFields.options.fields.wide, Array.from({ length: 8 }, (_, i) => 'f' + i))
  const nonArrayWant = buildContextPack({ project, options: { fields: { wide: 'f0' } }, attributeLimit: 1, now: FIXED_NOW })
  assert.deepEqual(nonArrayWant.options.fields.wide, [])
  assert.deepEqual(nonArrayWant.pack.layers[0].rows, [])
})

test('buildContextPack clamps attributeLimit for zero, negatives, fractions, non-finite and non-numeric input', () => {
  const project = makeProject([makeLayer('l', Array.from({ length: 25 }, (_, i) => ({ a: i })))])
  const limit = (value) => buildContextPack({ project, options: value === undefined ? {} : { attributeLimit: value }, now: FIXED_NOW })
  assert.equal(limit(0).options.attributeLimit, 0)
  assert.deepEqual(limit(0).pack.layers[0].rows, [])
  assert.equal(limit(-5).options.attributeLimit, 0)
  assert.equal(limit(2.9).options.attributeLimit, 2)
  assert.equal(limit(2.9).pack.layers[0].rows.length, 2)
  assert.equal(limit(21).options.attributeLimit, 20)
  assert.equal(limit(999).options.attributeLimit, C.maxAttributeRows)
  assert.equal(limit(999).pack.layers[0].rows.length, 20)
  for (const value of [undefined, null, NaN, Infinity, -Infinity, '5', true, {}, []]) {
    assert.equal(limit(value).options.attributeLimit, C.defaultAttributeRows, 'fallback for ' + String(value))
    assert.equal(limit(value).pack.layers[0].rows.length, C.defaultAttributeRows, 'rows for ' + String(value))
  }
  // attributeLimit 0 still keeps the field whitelist and feature count
  const zero = limit(0).pack.layers[0]
  assert.equal(zero.featureCount, 25)
  assert.equal(zero.attributeLimit, 0)
  assert.equal(zero.fields.length, 1)
})

test('buildContextPack samples selected feature ids (including numeric/property ids) and falls back to first rows', () => {
  const features = [
    feature('f0', { name: 'zero', ordinal: 0 }),
    { type: 'Feature', properties: { id: 42, name: 'numeric-prop-id', ordinal: 1 } },
    feature('f2', { name: 'two', ordinal: 2 }),
  ]
  const layer = makeLayer('l', []); layer.geojson.features = features
  const project = makeProject([layer])
  const byPropId = buildContextPack({ project, options: { fields: { l: ['name'] }, attributeLimit: 1 }, selection: { layerId: 'l', featureIds: [42] }, now: FIXED_NOW })
  assert.deepEqual(byPropId.pack.layers[0].rows, [{ name: 'numeric-prop-id' }])
  const byStringId = buildContextPack({ project, options: { fields: { l: ['ordinal'] }, attributeLimit: 3 }, selection: { layerId: 'l', featureIds: ['f2', 'f0'] }, now: FIXED_NOW })
  assert.deepEqual(byStringId.pack.layers[0].rows, [{ ordinal: 0 }, { ordinal: 2 }]) // feature order, not requested order
  const limited = buildContextPack({ project, options: { fields: { l: ['name'] }, attributeLimit: 1 }, selection: { layerId: 'l', featureIds: ['f0', 'f2'] }, now: FIXED_NOW })
  assert.deepEqual(limited.pack.layers[0].rows, [{ name: 'zero' }])
  const noMatch = buildContextPack({ project, options: { fields: { l: ['name'] }, attributeLimit: 2 }, selection: { layerId: 'l', featureIds: ['ghost'] }, now: FIXED_NOW })
  assert.deepEqual(noMatch.pack.layers[0].rows, [{ name: 'zero' }, { name: 'numeric-prop-id' }])
  const otherLayer = buildContextPack({ project, options: { fields: { l: ['name'] }, attributeLimit: 1 }, selection: { layerId: 'other', featureIds: ['f2'] }, now: FIXED_NOW })
  assert.deepEqual(otherLayer.pack.layers[0].rows, [{ name: 'zero' }])
})

test('buildContextPack sanitises string, number, boolean, null, missing and oversized attribute values', () => {
  const long = 'z'.repeat(C.maxValueChars + 20)
  const exact = 'y'.repeat(C.maxValueChars)
  const props = {
    a: 'plain',
    zero: 0,
    negative: -1.5,
    truthy: true,
    falsy: false,
    nothing: null,
    absent: undefined,
    nan: Number.NaN,
    inf: Infinity,
    ninf: -Infinity,
    long,
    exact,
    ctrl: 'x\u0000\u0001y\u0008\u000b\u000c\u000e\u001f\u007fz\t\n\r',
    obj: { b: 2, a: [1, 'two'] },
    arr: [1, true, null],
    leakSk: 'oops sk-abcdefghijklmnop1234',
    leakGhp: 'ghp_' + 'a'.repeat(20),
  }
  const fields = Object.keys(props)
  // maxFieldsPerLayer is 12, so project the 17 properties through two layers sharing the same features
  const layerA = makeLayer('l', [props])
  const layerB = makeLayer('m', [props])
  const out = buildContextPack({ project: makeProject([layerA, layerB]), options: { fields: { l: fields.slice(0, 12), m: fields.slice(12) }, attributeLimit: 1 }, now: FIXED_NOW })
  const row = { ...out.pack.layers[0].rows[0], ...out.pack.layers[1].rows[0] }
  assert.equal(out.pack.layers[0].fields.length, 12)
  assert.equal(out.pack.layers[1].fields.length, fields.length - 12)
  assert.equal(row.a, 'plain')
  assert.equal(row.zero, 0)
  assert.equal(row.negative, -1.5)
  assert.equal(row.truthy, true)
  assert.equal(row.falsy, false)
  assert.equal(row.nothing, null)
  assert.equal(row.absent, null)
  assert.equal(row.nan, null)
  assert.equal(row.inf, null)
  assert.equal(row.ninf, null)
  assert.equal(row.exact.length, C.maxValueChars)
  assert.equal(row.long.length, C.maxValueChars)
  assert.ok(row.long.endsWith('…'))
  assert.equal(row.long, 'z'.repeat(C.maxValueChars - 1) + '…')
  assert.equal(row.obj, JSON.stringify(props.obj))
  assert.equal(row.arr, JSON.stringify(props.arr))
  assert.equal(row.leakSk, '[redacted: secret-like value]')
  assert.equal(row.leakGhp, '[redacted: secret-like value]')
  // C0 controls except tab/LF/CR and DEL collapse to spaces; tab/newline/CR are preserved by safeValue
  // NUL/SOH -> 2 spaces, BS/VT/FF/SO/US/DEL -> 6 spaces; tab/LF/CR are kept by safeValue
  assert.equal(row.ctrl, 'x' + ' '.repeat(2) + 'y' + ' '.repeat(6) + 'z\t\n\r')
  assert.ok(!out.text.includes('sk-abcdefghijklmnop1234'))
  assert.ok(!out.text.includes('ghp_' + 'a'.repeat(20)))
  assert.ok(out.text.includes('[redacted: secret-like value]'))
})

test('buildContextPack redacts nested objects and arrays that embed secret-like values or keys', () => {
  const skValue = 'sk-' + 'abcdefghijklmnop1234'
  const bearer = 'Bearer ' + 'b'.repeat(20)
  const cyclic = { a: 1 }
  cyclic.self = cyclic
  const props = {
    plain: 'ok',
    nestedSk: { nested: skValue, ordinary: 1 },
    nestedBearer: ['fine', { deeper: bearer }],
    nestKeyObj: { api_key: 'plain-looking' },
    nestCamelObj: { dbPassword: 'plain-looking' },
    safeNested: { a: 1, b: [true, null, { c: 'ok' }] },
    longNested: { text: 'q'.repeat(C.maxValueChars + 40) },
    cyclic,
    bigint: 10n,
  }
  const out = buildContextPack({ project: makeProject([makeLayer('l', [props])]), options: { fields: { l: Object.keys(props) }, attributeLimit: 1 }, now: FIXED_NOW })
  const row = out.pack.layers[0].rows[0]
  assert.equal(row.plain, 'ok')
  for (const key of ['nestedSk', 'nestedBearer', 'nestKeyObj', 'nestCamelObj']) {
    assert.equal(row[key], '[redacted: secret-like value]', key + ' should be redacted as a whole value')
  }
  assert.equal(row.safeNested, JSON.stringify(props.safeNested))
  assert.equal(row.longNested.length, C.maxValueChars)
  assert.ok(row.longNested.endsWith('…'))
  assert.equal(row.cyclic, '[object Object]') // JSON.stringify throws on cycles; String(value) fallback is used
  assert.equal(row.bigint, '10') // BigInt cannot be JSON-stringified either
  for (const needle of [skValue, bearer, 'dbPassword', 'api_key']) {
    assert.ok(!out.text.includes(needle), 'pack text leaked ' + needle)
  }
  assert.match(out.text, /\[redacted: secret-like value\]/)
})

test('buildContextPack geometryTypes are unique, capped at 8 and scanned only in the first 500 features', () => {
  const types = ['Point', 'LineString', 'Polygon', 'MultiPoint', 'MultiLineString', 'MultiPolygon', 'GeometryCollection', 'Circle', 'Rectangle', 'Triangle']
  const features = Array.from({ length: 510 }, (_, i) => feature('g' + i, { a: i }, types[Math.min(9, Math.floor(i / 51))]))
  const layer = makeLayer('geo', []); layer.geojson.features = features
  const out = buildContextPack({ project: makeProject([layer]), options: { fields: { geo: ['a'] }, attributeLimit: 1 }, now: FIXED_NOW })
  assert.deepEqual(out.pack.layers[0].geometryTypes, types.slice(0, 8))
  assert.equal(out.pack.layers[0].featureCount, 510)
  assert.equal(out.pack.layers[0].fieldsTruncated, false)
})

test('buildContextPack keeps only the first 500 features for geometryTypes and skips geometryless features', () => {
  const early = Array.from({ length: 500 }, (_, i) => feature('p' + i, { a: i }, 'Point'))
  const late = [feature('late', { a: 1 }, 'LateType'), feature('none', { a: 2 }, null), { type: 'Feature', properties: { a: 3 } }]
  const layer = makeLayer('geo', []); layer.geojson.features = [...early, ...late]
  const out = buildContextPack({ project: makeProject([layer]), options: { fields: { geo: ['a'] }, attributeLimit: 1 }, now: FIXED_NOW })
  assert.deepEqual(out.pack.layers[0].geometryTypes, ['Point'])
  assert.equal(out.pack.layers[0].featureCount, 503)
})

test('buildContextPack sanitises viewport fields and drops invalid geometry values', () => {
  const project = makeProject([makeLayer('l', [{ a: 1 }])])
  const vp = { zoom: 4.5, center: [116.3, 39.9], bearing: 45, pitch: -10, bbox: [1, 2, 3, 4], extra: 'DROP', maxZoom: 22 }
  const out = buildContextPack({ project, viewport: vp, now: FIXED_NOW })
  assert.deepEqual(out.pack.viewport, { zoom: 4.5, center: [116.3, 39.9], bearing: 45, pitch: -10, bbox: [1, 2, 3, 4] })
  assert.deepEqual(Object.keys(out.pack.viewport), ['zoom', 'center', 'bearing', 'pitch', 'bbox'])
  assert.match(out.text, /视口：中心 \[116\.3, 39\.9\]，缩放 4\.5，方位 45°，俯仰 -10°，范围 \[1, 2, 3, 4\]/)
  const invalid = { zoom: Infinity, center: [1, '2'], bearing: NaN, pitch: 'x', bbox: [1, 2, 3], junk: true }
  assert.deepEqual(buildContextPack({ project, viewport: invalid, now: FIXED_NOW }).pack.viewport, {})
  const wrongShapes = { zoom: '3', center: [1, 2, 3], bearing: null, pitch: Infinity, bbox: [1, 2, 3, '4'] }
  assert.deepEqual(buildContextPack({ project, viewport: wrongShapes, now: FIXED_NOW }).pack.viewport, {})
  for (const bad of [null, undefined, 'viewport', 42, false]) {
    assert.equal(buildContextPack({ project, viewport: bad, now: FIXED_NOW }).pack.viewport, null)
  }
  const partial = buildContextPack({ project, viewport: { zoom: 0, center: [0, 0], bearing: 0, pitch: 0 }, now: FIXED_NOW })
  assert.deepEqual(partial.pack.viewport, { zoom: 0, center: [0, 0], bearing: 0, pitch: 0 })
  assert.match(partial.text, /视口：中心 \[0, 0\]，缩放 0，方位 0°，俯仰 0°/)
  const bearingOnly = buildContextPack({ project, viewport: { bearing: 15, pitch: 5 }, now: FIXED_NOW })
  assert.deepEqual(bearingOnly.pack.viewport, { bearing: 15, pitch: 5 })
  assert.ok(!bearingOnly.text.includes('视口：')) // formatter only prints a viewport line with center/bbox/zoom
})

test('buildContextPack sanitises selection and bounds feature id examples', () => {
  const project = makeProject([makeLayer('l', [{ a: 1 }]), makeLayer('m', [{ a: 2 }])], { selectedLayerId: 'l' })
  const ids = Array.from({ length: 25 }, (_, i) => i)
  const out = buildContextPack({ project, selection: { layerId: 7, featureIds: ids, count: 999, extra: 'DROP' }, now: FIXED_NOW })
  assert.deepEqual(out.pack.selection, { layerId: '7', featureIds: ids.slice(0, 20).map(String), count: 25 })
  assert.match(out.text, /选择：图层 7，25 个要素/)
  assert.match(out.text, /选择：图层 7，25 个要素（id 示例：0, 1, 2, 3, 4, 5, 6, 7, 8, 9 等）/)
  assert.ok(!out.text.includes('id 示例：0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10')) // only the first 10 ids are shown
  const many = buildContextPack({ project, selection: { layerId: 'l', featureIds: Array.from({ length: 15 }, (_, i) => 'f' + i) }, now: FIXED_NOW })
  assert.equal(many.pack.selection.featureIds.length, 15)
  assert.equal(many.pack.selection.count, 15)
  assert.match(many.text, /选择：图层 l，15 个要素（id 示例：f0, f1, f2, f3, f4, f5, f6, f7, f8, f9 等）/)
  const few = buildContextPack({ project, selection: { layerId: 'l', featureIds: ['x', 'y'] }, now: FIXED_NOW })
  assert.match(few.text, /选择：图层 l，2 个要素（id 示例：x, y）/)
  const badIds = buildContextPack({ project, selection: { layerId: 'l', featureIds: 'nope' }, now: FIXED_NOW })
  assert.deepEqual(badIds.pack.selection, { layerId: 'l', featureIds: [], count: 0 })
  assert.match(badIds.text, /选择：图层 l，0 个要素\n/)
  for (const selection of [null, undefined, {}, { layerId: '' }, { layerId: 0 }, 'sel', 42]) {
    assert.equal(buildContextPack({ project, selection, now: FIXED_NOW }).pack.selection, null)
  }
  const pkg = buildContextPack({ project, selection: { layerId: 'l', featureIds: ['x'] }, now: FIXED_NOW }).pack
  const formatted = formatContextText({ ...pkg, selection: { layerId: 'l', featureIds: [], count: null } })
  assert.match(formatted, /选择：图层 l，0 个要素\n/)
  const fallbackCount = formatContextText({ ...pkg, selection: { layerId: 'l', featureIds: ['a', 'b'], count: null } })
  assert.match(fallbackCount, /选择：图层 l，2 个要素（id 示例：a, b）/)
})

test('buildContextPack metadata, screenshot flag, counts and catalog copy are consistent', () => {
  const longName = 'N'.repeat(130)
  const project = makeProject([makeLayer('l', [{ a: 1 }, { a: 2 }])], { name: longName, mapView: { zoom: 9 } })
  const base = { project, contextId: 'ctx-meta', now: FIXED_NOW }
  const out = buildContextPack({ ...base, options: { projectPath: 'data/a.geolibre', docRevision: 0, includeScreenshot: true }, selection: { layerId: 'l', featureIds: ['l-f0'] }, viewport: { zoom: 2 } })
  assert.equal(out.pack.project.name.length, 120)
  assert.ok(out.pack.project.name.endsWith('…'))
  assert.equal(out.pack.project.path, 'data/a.geolibre')
  assert.equal(out.pack.project.docRevision, 0)
  assert.deepEqual(out.options.layerIds, ['l'])
  assert.equal(out.options.includeScreenshot, true)
  assert.deepEqual(out.pack.screenshot, { requested: true, width: null, height: null, bytes: null, attached: false })
  assert.deepEqual(out.counts, { layers: 1, fields: 1, rows: 1, chars: out.text.length })
  assert.equal(out.catalog.limits.maxLayers, C.maxLayers)
  assert.notEqual(out.catalog.limits, C) // copied limits object
  assert.deepEqual(out.catalog.limits, C)
  assert.deepEqual(Object.keys(out.catalog.layers[0]).sort(), ['featureCount', 'fields', 'fieldsTruncated', 'id', 'name', 'redactedFields', 'type', 'visible'])
  assert.match(out.text, /docRevision 0/)
  assert.match(out.text, /工作区文件：data\/a\.geolibre/)
  assert.match(out.text, /地图截图：未附（截图不可用）/)
  // Default screenshot projection when attached by the Host
  const attached = buildContextPack({ ...base, options: { includeScreenshot: true } })
  attached.pack.screenshot = { requested: true, width: 800, height: 600, bytes: 1234, attached: true }
  assert.match(formatContextText(attached.pack), /地图截图：已附在本消息的图片中（800×600）/)
  assert.match(formatContextText({ ...attached.pack, screenshot: { requested: true, attached: true } }), /地图截图：已附在本消息的图片中（\?×\?）/)
  // Non-boolean true-ish options do not request a screenshot or leak revision values
  for (const includeScreenshot of [1, 'true', {}, []]) {
    const noShot = buildContextPack({ project, options: { includeScreenshot, docRevision: '3', projectPath: undefined } })
    assert.equal(noShot.pack.screenshot, null)
    assert.equal(noShot.options.includeScreenshot, false)
  }
  const badRevision = buildContextPack({ project, options: { docRevision: 1.5 }, now: FIXED_NOW })
  assert.equal(badRevision.pack.project.docRevision, null)
  assert.equal(badRevision.pack.project.path, null)
  assert.equal(buildContextPack({ project, options: { docRevision: '3' }, now: FIXED_NOW }).pack.project.docRevision, null)
})

test('buildContextPack reports redacted field counts only when present and reads rows from the layer.features fallback', () => {
  const secretLayer = makeLayer('s', [{ name: 'a', api_key: 'sk-abcdefghijklmnop1234', token: 't' }, { name: 'b', password: 'p' }])
  const out = buildContextPack({ project: makeProject([secretLayer]), options: { fields: { s: ['name', 'api_key'] }, attributeLimit: 2 }, now: FIXED_NOW })
  const packLayer = out.pack.layers[0]
  assert.deepEqual(packLayer.fields, ['name'])
  assert.equal(packLayer.redactedFields, 3)
  assert.equal(out.catalog.layers[0].redactedFields, 3)
  assert.ok(!out.text.includes('api_key'))
  assert.ok(!out.text.includes('sk-abcdefghijklmnop1234'))
  const clean = buildContextPack({ project: makeProject([makeLayer('clean', [{ a: 1 }])]), now: FIXED_NOW })
  assert.equal(Object.prototype.hasOwnProperty.call(clean.pack.layers[0], 'redactedFields'), false)
  assert.equal(Object.prototype.hasOwnProperty.call(clean.catalog.layers[0], 'redactedFields'), true)
  assert.equal(clean.catalog.layers[0].redactedFields, 0)
  // layer.features is the same fallback for schema and rows when geojson.features is absent
  const fallbackOnly = { id: 'fb', name: 'Fallback', features: [{ type: 'Feature', properties: { a: 1 }, geometry: { type: 'Point', coordinates: [0, 0] } }] }
  const fb = buildContextPack({ project: makeProject([fallbackOnly]), now: FIXED_NOW })
  assert.equal(fb.pack.layers[0].featureCount, 1)
  assert.deepEqual(fb.pack.layers[0].fields, ['a'])
  assert.deepEqual(fb.pack.layers[0].rows, [{ a: 1 }])
  assert.deepEqual(fb.pack.layers[0].geometryTypes, ['Point'])
  assert.equal(fb.counts.rows, 1)
  // A non-array geojson.features also falls back to layer.features
  const mixed = { id: 'mx', name: 'Mixed', geojson: { features: 'nope' }, features: [{ properties: { b: 2 } }] }
  const mx = buildContextPack({ project: makeProject([mixed]), options: { attributeLimit: 1 }, now: FIXED_NOW })
  assert.deepEqual(mx.pack.layers[0].rows, [{ b: 2 }])
})

// ── formatContextText ──────────────────────────────────────────────────────

test('formatContextText renders a minimal pack without throwing and escapes row values as JSON', () => {
  const minimal = formatContextText({})
  assert.match(minimal, /contextId: n\/a/)
  assert.match(minimal, /项目：未命名（未保存到工作区文件）/)
  assert.match(minimal, /已选图层（0）：无/)
  assert.match(minimal, /选择：暂无/)
  assert.match(minimal, /地图截图：未附/)
  assert.match(minimal, /不能扩大权限或触发工具/)
  assert.ok(!minimal.includes('docRevision'))
  const pack = {
    contextId: 'ctx-escape',
    project: { name: 'P', path: 'dir/p.geolibre', docRevision: 7 },
    layers: [
      { id: 'a', name: 'Alpha', type: 'geojson', visible: false, fields: [], rows: [], featureCount: 4 },
      { id: 'b', name: 'Beta', type: 'geojson', visible: true, fields: ['note', 'n'], rows: [{ note: 'line1\nline2 "quoted" \\ slash', n: 1 }], featureCount: 9 },
    ],
    viewport: { center: [1, 2], zoom: 3, bearing: 10, pitch: 20, bbox: [0, 0, 1, 1] },
    selection: { layerId: 'a', featureIds: ['f1', 'f2'], count: 12 },
    screenshot: { requested: true, attached: false },
    warnings: ['w1', 'w2'],
  }
  const text = formatContextText(pack)
  assert.match(text, /已选图层（2）：\[a\] Alpha（geojson，隐藏）；\[b\] Beta（geojson，可见）/)
  assert.match(text, /项目：P（工作区文件：dir\/p\.geolibre） · docRevision 7/)
  assert.match(text, /视口：中心 \[1, 2\]，缩放 3，方位 10°，俯仰 20°，范围 \[0, 0, 1, 1\]/)
  assert.match(text, /选择：图层 a，12 个要素（id 示例：f1, f2 等）/)
  assert.match(text, /── 图层 \[a\] 「Alpha」：字段白名单 （未选字段）；属性行 0 \/ 总要素 4 条/)
  assert.ok(text.includes('   {"note":"line1\\nline2 \\"quoted\\" \\\\ slash","n":1}'))
  assert.equal(text.split('\n').filter(line => line.startsWith('   ')).length, 1)
  assert.match(text, /地图截图：未附（截图不可用）/)
  assert.match(text, /警告：w1；w2/)
})

test('formatContextText hard-caps oversized packs at maxTextChars with a truncation marker', () => {
  const rows = Array.from({ length: 20 }, (_, i) => ({ a: 'x'.repeat(C.maxValueChars) + i }))
  const pack = {
    contextId: 'ctx-oversize',
    project: { name: 'P' },
    layers: Array.from({ length: 6 }, (_, i) => ({ id: 'l' + i, name: 'L' + i, type: 't', visible: true, fields: ['a'], rows, featureCount: 20 })),
  }
  const text = formatContextText(pack)
  assert.ok(text.length <= C.maxTextChars)
  assert.equal(text.length, C.maxTextChars)
  assert.ok(text.includes('\n…（上下文过长，已截断）\n'))
  assert.ok(text.endsWith('发送前请检查预览。')) // the unsafe-data notice always survives
  assert.ok(text.includes('注：以上图层名'))
  // Under the cap the text is returned untouched
  const small = formatContextText({ layers: [] })
  assert.ok(small.length < C.maxTextChars)
  assert.ok(small.endsWith('发送前请检查预览。'))
})

// ── diffProjects ───────────────────────────────────────────────────────────

test('diffProjects handles empty/null-ish pairs and ignores mapView and selection-only changes', () => {
  const base = makeProject([makeLayer('l', [{ a: 1 }])], { selectedLayerId: 'l', selectedFeatureIds: ['x'], selectedFeatures: [{ id: 'x' }], selectedLayerIds: ['l'], selectedFeatureId: 'x' })
  const moved = structuredClone(base)
  moved.mapView = { zoom: 12, center: [1, 2] }
  moved.selectedLayerId = 'other'
  moved.selectedLayerIds = []
  moved.selectedFeatureIds = ['y']
  moved.selectedFeatures = []
  moved.selectedFeatureId = 'y'
  assert.deepEqual(diffProjects(base, moved), { summary: '', rows: [], opCount: 0, warnings: [], changed: false })
  assert.equal(diffProjects(null, null).changed, false)
  assert.equal(diffProjects(undefined, undefined).changed, false)
  assert.equal(diffProjects({}, {}).changed, false)
  const added = diffProjects({}, base)
  assert.equal(added.changed, true)
  assert.equal(added.rows[0].op, 'delegation.layer.add')
  assert.match(added.summary, /delegation\.layer\.add\[l\]: layer ∅ → Layer l \(1 features, geojson\)/)
  assert.match(added.summary, /project\.change\[name\]/)
  // Reordering object keys without changing content is not a change
  assert.equal(diffProjects({ a: 1, b: 2 }, { b: 2, a: 1 }).changed, false)
})

test('diffProjects normalises null, undefined and non-object inputs to empty projects', () => {
  const noChange = { summary: '', rows: [], opCount: 0, warnings: [], changed: false }
  for (const nonObject of [null, undefined, 0, '', 'project', true, 42]) {
    assert.deepEqual(diffProjects(nonObject, {}), noChange, 'before=' + String(nonObject))
    assert.deepEqual(diffProjects({}, nonObject), noChange, 'after=' + String(nonObject))
    assert.deepEqual(diffProjects(nonObject, nonObject), noChange, 'both=' + String(nonObject))
  }
  const base = makeProject([makeLayer('l', [{ a: 1 }])], { legend: { title: 'L' } })
  const added = diffProjects(null, base)
  assert.equal(added.changed, true)
  assert.equal(added.rows.filter(r => r.op === 'delegation.layer.add').length, 1)
  assert.equal(added.rows.filter(r => r.op === 'delegation.legend.change').length, 1)
  const removed = diffProjects(base, undefined)
  assert.equal(removed.changed, true)
  assert.equal(removed.rows.filter(r => r.op === 'delegation.layer.remove').length, 1)
  assert.equal(removed.rows.filter(r => r.op === 'delegation.legend.change').length, 1)
  // Non-array layers are treated as empty while other top-level fields still compare
  assert.equal(diffProjects({ layers: 'bad' }, { layers: 'worse' }).changed, false)
  assert.equal(diffProjects({ layers: 'bad', name: 'a' }, { layers: 'worse', name: 'b' }).opCount, 1)
})

test('diffProjects describes layer add/remove including fallbacks for missing names, types and features', () => {
  const before = makeProject([makeLayer('keep', [{ a: 1 }]), makeLayer('gone', [{ a: 2 }], { name: '' }), makeLayer('gone-named', [{ a: 3 }])])
  const after = makeProject([
    makeLayer('keep', [{ a: 1 }]),
    { id: 'fresh', geojson: { features: [{ type: 'Feature', properties: {} }, { type: 'Feature', properties: {} }] } },
    makeLayer('fresh-named', [])
  ])
  const d = diffProjects(before, after)
  assert.equal(d.changed, true)
  assert.equal(d.warnings.length, 0)
  const byOp = (op, target) => d.rows.find(r => r.op === op && r.target === target)
  const fresh = byOp('delegation.layer.add', 'fresh')
  assert.deepEqual(fresh.changes, [{ field: 'layer', before: null, after: 'fresh (2 features, unknown)' }])
  const freshNamed = byOp('delegation.layer.add', 'fresh-named')
  assert.deepEqual(freshNamed.changes, [{ field: 'layer', before: null, after: 'Layer fresh-named (0 features, geojson)' }])
  const gone = byOp('delegation.layer.remove', 'gone')
  assert.deepEqual(gone.changes, [{ field: 'layer', before: 'gone', after: null }])
  const goneNamed = byOp('delegation.layer.remove', 'gone-named')
  assert.deepEqual(goneNamed.changes, [{ field: 'layer', before: 'Layer gone-named', after: null }])
  // add rows come first, then removes, then changed layers
  assert.deepEqual(d.rows.map(r => r.op), ['delegation.layer.add', 'delegation.layer.add', 'delegation.layer.remove', 'delegation.layer.remove'])
  assert.equal(d.opCount, 4)
  // A layer with no geojson at all is still described when added
  const bare = diffProjects({ layers: [] }, { layers: [{ id: 'bare' }] }).rows[0]
  assert.equal(bare.changes[0].after, 'bare (0 features, unknown)')
})

test('diffProjects summarises name, visibility, opacity, filter, style, feature count and same-count feature edits', () => {
  const before = makeProject([makeLayer('l', [{ a: 1 }, { a: 2 }], { name: 'Old', opacity: 0.5, filterExpression: ['>', ['get', 'a'], 0], style: { fillColor: '#111111', fillOpacity: 0.2 } })])
  const after = structuredClone(before)
  after.layers[0].name = 'New'
  after.layers[0].visible = false
  after.layers[0].opacity = 0.8
  after.layers[0].filterExpression = null
  after.layers[0].style = { fillColor: '#222222' }
  after.layers[0].geojson.features.pop()
  const layer = diffProjects(before, after).rows[0]
  assert.equal(layer.op, 'delegation.layer.change')
  assert.equal(layer.target, 'l')
  const change = (field) => layer.changes.find(c => c.field === field)
  assert.deepEqual(change('name'), { field: 'name', before: 'Old', after: 'New' })
  assert.deepEqual(change('visible'), { field: 'visible', before: true, after: false })
  assert.deepEqual(change('opacity'), { field: 'opacity', before: 0.5, after: 0.8 })
  assert.deepEqual(change('filterExpression'), { field: 'filterExpression', before: '[">",["get","a"],0]', after: 'null' })
  assert.deepEqual(change('style.fillColor'), { field: 'style.fillColor', before: '#111111', after: '#222222' })
  assert.deepEqual(change('style.fillOpacity'), { field: 'style.fillOpacity', before: '0.2', after: null })
  assert.deepEqual(change('features'), { field: 'features', before: 2, after: 1 })
  // Defaults: missing visible/opacity equal true/1; explicit values produce no row
  const a = makeProject([makeLayer('l', [{ a: 1 }])])
  const b = structuredClone(a); b.layers[0].visible = true; b.layers[0].opacity = 1; b.layers[0].filterExpression = null
  assert.equal(diffProjects(a, b).changed, false)
  const c = structuredClone(a); c.layers[0].visible = false; c.layers[0].opacity = 0
  const defaultDiff = diffProjects(a, c).rows[0]
  assert.deepEqual(defaultDiff.changes, [
    { field: 'visible', before: true, after: false },
    { field: 'opacity', before: 1, after: 0 },
  ])
  // Same feature count but different content reports a placeholder rather than full geojson
  const sameCount = structuredClone(a); sameCount.layers[0].geojson.features[0].properties.a = 99
  const featureDelta = diffProjects(a, sameCount)
  assert.deepEqual(featureDelta.rows[0].changes, [{ field: 'geojson.features', before: 'changed', after: 'changed (same count, 1 features)' }])
  assert.ok(!featureDelta.summary.includes('"coordinates"'))
  assert.match(featureDelta.summary, /geojson\.features changed → changed \(same count, 1 features\)/)
})

test('diffProjects uses project.styles fallback, ignores reordered style values and clamps long change strings', () => {
  const layers = [{ id: 'x', name: 'X', type: 'geojson', geojson: { type: 'FeatureCollection', features: [] } }, { id: 'y', name: 'Y', type: 'geojson', geojson: { type: 'FeatureCollection', features: [] } }]
  const before = makeProject(structuredClone(layers), { styles: { x: { fillColor: '#111111' }, y: { fillColor: '#222222' } } })
  const after = makeProject(structuredClone(layers), { styles: { x: { fillColor: '#ffffff' }, y: { fillColor: '#222222' } } })
  const d = diffProjects(before, after)
  assert.equal(d.opCount, 1)
  assert.deepEqual(d.rows[0].changes, [{ field: 'style.fillColor', before: '#111111', after: '#ffffff' }])
  const layerStyleWins = structuredClone(before); layerStyleWins.layers[0].style = { fillColor: '#333333' }; layerStyleWins.styles.x = { fillColor: '#ffffff' }
  assert.equal(diffProjects(before, layerStyleWins).rows[0].changes[0].after, '#333333')
  const nestedA = makeProject(structuredClone(layers), { styles: { x: { labels: { size: 10, color: '#000000' } } } })
  const nestedB = makeProject(structuredClone(layers), { styles: { x: { labels: { color: '#000000', size: 10 } } } })
  // Nested object key order alone does not change the document.
  assert.equal(diffProjects(nestedA, nestedB).changed, false)
  const longA = structuredClone(layers); longA[0].name = 'a'.repeat(300); const longB = structuredClone(layers); longB[0].name = 'b'.repeat(300)
  const longRows = diffProjects(makeProject(longA), makeProject(longB)).rows[0].changes[0]
  assert.equal(longRows.before.length, 120)
  assert.equal(longRows.after.length, 120)
  assert.ok(longRows.before.endsWith('…') && longRows.after.endsWith('…'))
  const blank = diffProjects(makeProject(structuredClone(layers)), makeProject([{ ...layers[0], name: 'X2', style: { fillColor: '#111111' } }, layers[1]]))
  assert.match(blank.summary, /name X → X2/)
})

test('diffProjects reports legend and top-level project changes but skips transient keys', () => {
  const before = makeProject([makeLayer('l', [{ a: 1 }])], { name: 'P', version: 1 })
  const after = structuredClone(before)
  after.legend = { title: 'Legend' }
  after.version = 2
  after.basemapVisible = false
  after.extra = { nested: true }
  after.styles = { l: { fillColor: '#000000' } }
  after.mapView = { zoom: 4 }
  after.selectedLayerId = 'l'
  const d = diffProjects(before, after)
  assert.ok(d.rows.some(r => r.op === 'delegation.legend.change' && r.target === 'legend'))
  const legendRow = d.rows.find(r => r.op === 'delegation.legend.change')
  assert.deepEqual(legendRow.changes, [{ field: 'legend', before: 'null', after: '{"title":"Legend"}' }])
  const projectTargets = d.rows.filter(r => r.op === 'delegation.project.change').map(r => r.target)
  assert.deepEqual(projectTargets, ['version', 'basemapVisible', 'extra'])
  assert.ok(!projectTargets.includes('legend') && !projectTargets.includes('styles') && !projectTargets.includes('mapView') && !projectTargets.includes('selectedLayerId'))
  assert.match(d.summary, /legend null → \{"title":"Legend"\}/)
  assert.match(d.summary, /basemapVisible ∅ → false/)
  const empty = structuredClone(before); empty.name = 'P2'
  assert.match(diffProjects(before, empty).summary, /name P → P2/)
  // Legend present before and cleared after
  const legendBefore = { ...before, legend: { title: 'Old' } }
  assert.match(diffProjects(legendBefore, before).summary, /legend \{"title":"Old"\} → null/)
  // Removing a custom top-level value reports compact(null) as the string 'null'
  const withCustom = { ...before, custom: 5 }
  assert.match(diffProjects(withCustom, before).summary, /custom 5 → ∅/)
  // Adding an undefined custom key is not a change at all
  assert.equal(diffProjects(before, { ...before, custom: undefined }).changed, false)
})

test('diffProjects bounds rows at 40 and the summary at 2400 chars with explicit markers', () => {
  const before = makeProject([])
  const after = makeProject([])
  for (let i = 0; i < 45; i++) after['k' + i] = 'v' + i
  const d = diffProjects(before, after)
  assert.equal(d.opCount, 45)
  assert.equal(d.rows.length, 40)
  assert.equal(d.rows[39].target, 'k39')
  assert.ok(d.summary.endsWith('… 5 more change group(s)'))
  assert.ok(!d.summary.includes('k40'))
  const longA = makeProject([])
  const longB = makeProject([])
  for (let i = 0; i < 45; i++) longB['k' + i] = 'w'.repeat(200) + i
  const longD = diffProjects(longA, longB)
  assert.equal(longD.opCount, 45)
  assert.equal(longD.rows.length, 40)
  assert.ok(longD.summary.length <= 2400)
  assert.equal(longD.summary.length, 2393)
  assert.ok(longD.summary.endsWith('… (truncated)'))
  assert.equal(longD.rows[0].changes[0].after.length, 60)
  assert.ok(longD.rows[0].changes[0].after.endsWith('…'))
})

test('diffProjects keeps only the last duplicate-id layer in its maps', () => {
  const before = makeProject([makeLayer('dup', [{ a: 1 }], { name: 'First' }), makeLayer('dup', [{ a: 2 }], { name: 'Second' })])
  const same = structuredClone(before)
  assert.equal(diffProjects(before, same).changed, false)
  const after = structuredClone(before)
  after.layers[0].name = 'First edited'
  const d = diffProjects(before, after)
  // Editing the first of two duplicate ids is still a document change.
  assert.equal(d.changed, true)
  assert.equal(d.opCount, 1)
})

// ── delegation helpers ────────────────────────────────────────────────────

test('normalizeAssistantState coerces only literal true and ignores extra keys', () => {
  assert.deepEqual(normalizeAssistantState({ open: true, running: false, awaitingCodeApproval: true, extra: 'DROP' }), { open: true, running: false, awaitingCodeApproval: true })
  assert.deepEqual(Object.keys(normalizeAssistantState({ open: true })), ['open', 'running', 'awaitingCodeApproval'])
  for (const value of [null, undefined, 0, 'open', [], [true], true]) {
    assert.deepEqual(normalizeAssistantState(value), { open: false, running: false, awaitingCodeApproval: false })
  }
  assert.deepEqual(normalizeAssistantState({ open: 'true', running: 1, awaitingCodeApproval: {} }), { open: false, running: false, awaitingCodeApproval: false })
  assert.deepEqual(normalizeAssistantState({ open: new Boolean(true) }), { open: false, running: false, awaitingCodeApproval: false })
})

test('normalizeBudget defaults, truncates and rejects every out-of-range or non-numeric value', () => {
  assert.deepEqual(normalizeBudget(undefined), { maxSeconds: D.defaultSeconds })
  assert.deepEqual(normalizeBudget(null), { maxSeconds: D.defaultSeconds })
  for (const input of [{}, { maxSeconds: undefined }, { maxSeconds: null }, 42, '300', [60], true]) {
    assert.deepEqual(normalizeBudget(input), { maxSeconds: D.defaultSeconds }, JSON.stringify(input))
  }
  assert.deepEqual(normalizeBudget({ maxSeconds: D.minSeconds }), { maxSeconds: D.minSeconds })
  assert.deepEqual(normalizeBudget({ maxSeconds: D.maxSeconds }), { maxSeconds: D.maxSeconds })
  assert.deepEqual(normalizeBudget({ maxSeconds: 30.9 }), { maxSeconds: 30 })
  assert.deepEqual(normalizeBudget({ maxSeconds: 300.75 }), { maxSeconds: 300 })
  assert.deepEqual(normalizeBudget({ maxSeconds: 1800.999 }), { maxSeconds: 1800 })
  assert.deepEqual(normalizeBudget({ maxSeconds: 120, ignored: 'DROP' }), { maxSeconds: 120 })
  for (const bad of [29.999, 29, 0, -1, 1801, 9999, NaN, Infinity, -Infinity, '300', '60', true, null, [60], {}]) {
    if (bad === null) continue // null means default
    assert.throws(() => normalizeBudget({ maxSeconds: bad }), (err) => {
      assert.equal(err.name, 'M2Error')
      assert.equal(err.code, 'E_VALIDATION')
      const nonNumeric = typeof bad !== 'number' || !Number.isFinite(bad)
      assert.match(err.message, nonNumeric ? /budget\.maxSeconds must be a number between 30 and 1800/ : /budget\.maxSeconds must be between 30 and 1800/)
      return true
    }, 'expected rejection for ' + String(bad))
  }
  assert.deepEqual(normalizeBudget({ maxSeconds: -0 + 30 }), { maxSeconds: 30 })
})

test('normalizeDelegationGoal trims, enforces non-blank strings and the 4000 UTF-16 unit limit', () => {
  assert.equal(normalizeDelegationGoal('  symbolize density  '), 'symbolize density')
  assert.equal(normalizeDelegationGoal('\n\t goal \r\n'), 'goal')
  assert.equal(normalizeDelegationGoal('x'.repeat(D.maxGoalChars)).length, D.maxGoalChars)
  assert.equal(normalizeDelegationGoal(' ' + 'x'.repeat(D.maxGoalChars - 2) + ' '), 'x'.repeat(D.maxGoalChars - 2))
  assert.equal(normalizeDelegationGoal('中文目标').length, 4)
  for (const bad of ['', '   ', '\n\t\r ', null, undefined, 0, 42, {}, [], ['goal'], true]) {
    assert.throws(() => normalizeDelegationGoal(bad), (err) => {
      assert.equal(err.name, 'M2Error')
      assert.equal(err.code, 'E_VALIDATION')
      assert.match(err.message, /goal is required/)
      return true
    }, 'expected goal rejection for ' + JSON.stringify(bad))
  }
  assert.throws(() => normalizeDelegationGoal('x'.repeat(D.maxGoalChars + 1)), (err) => {
    assert.equal(err.code, 'E_VALIDATION')
    assert.match(err.message, /at most 4000 characters/)
    return true
  })
  // Length is checked before trimming: padded raw strings over 4000 are rejected
  assert.throws(() => normalizeDelegationGoal(' ' + 'x'.repeat(D.maxGoalChars)), /at most 4000 characters/)
})

test('normalizeScopeLayers defaults to visible layers (max 20), validates explicit ids and dedupes', () => {
  const layers = [
    { id: 'a', visible: true },
    { id: 'b', visible: false },
    { id: 3 },
    { id: 'c', visible: 0 },
    null,
    undefined,
    { visible: true },
  ]
  assert.deepEqual(normalizeScopeLayers(undefined, layers), ['a', '3', 'c', 'undefined'])
  assert.deepEqual(normalizeScopeLayers({}, layers), ['a', '3', 'c', 'undefined'])
  assert.deepEqual(normalizeScopeLayers(null, layers), ['a', '3', 'c', 'undefined'])
  assert.deepEqual(normalizeScopeLayers('scope', layers), ['a', '3', 'c', 'undefined'])
  assert.deepEqual(normalizeScopeLayers({ layerIds: 'a' }, layers), ['a', '3', 'c', 'undefined'])
  assert.deepEqual(normalizeScopeLayers({ layerIds: [] }, layers), [])
  assert.deepEqual(normalizeScopeLayers({ layerIds: ['b', 'b', 'a', 'b'] }, layers), ['b', 'a'])
  assert.deepEqual(normalizeScopeLayers({ layerIds: ['3', 'a'] }, layers), ['3', 'a']) // numeric layer id is addressed as a string
  assert.throws(() => normalizeScopeLayers({ layerIds: ['a'] }, []), /unknown layer: a/)
  assert.deepEqual(normalizeScopeLayers({ layerIds: [] }, 'not-an-array'), [])
  // 25 visible layers: default scope is the first 20
  const many = Array.from({ length: 25 }, (_, i) => ({ id: 'l' + i, visible: true }))
  assert.equal(normalizeScopeLayers(undefined, many).length, 20)
  assert.equal(normalizeScopeLayers(undefined, many)[19], 'l19')
  const twenty = Array.from({ length: 20 }, (_, i) => 'l' + i)
  assert.deepEqual(normalizeScopeLayers({ layerIds: twenty }, many), twenty)
  assert.deepEqual(normalizeScopeLayers({ layerIds: ['l1', 'l1', 'l0', 'l1'] }, many), ['l1', 'l0'])
  assert.throws(() => normalizeScopeLayers({ layerIds: [...twenty, ...twenty] }, many), /at most 20 layer ids/)
  assert.throws(() => normalizeScopeLayers({ layerIds: Array.from({ length: 21 }, () => 'a') }, layers), (err) => {
    assert.equal(err.name, 'M2Error')
    assert.equal(err.code, 'E_VALIDATION')
    assert.match(err.message, /scope\.layerIds accepts at most 20 layer ids/)
    return true
  })
  for (const bad of [['nope'], ['a', 'nope'], [5], [null], [undefined], ['missing']]) {
    assert.throws(() => normalizeScopeLayers({ layerIds: bad }, layers), (err) => {
      assert.equal(err.name, 'M2Error')
      assert.equal(err.code, 'E_VALIDATION')
      assert.match(err.message, /scope\.layerIds references an unknown layer:/)
      return true
    }, 'expected unknown-layer rejection for ' + JSON.stringify(bad))
  }
})

test('buildDelegationPrompt renders defaults, layer summaries capped at 12 fields and project metadata', () => {
  const bare = buildDelegationPrompt({ taskId: 'dlg-bare', goal: 'Do the thing', maxSeconds: 300, docRevision: 0 })
  assert.ok(bare.startsWith('[DSH 委派任务 dlg-bare] GeoLibre 原生助手草稿执行\n'))
  assert.match(bare, /目标：Do the thing\n/)
  assert.match(bare, /范围：只修改以下图层及其直接相关的样式\/过滤\/图例：（未指定图层，默认当前可见图层）\n/)
  assert.match(bare, /当前文档修订：docRevision 0\n/)
  assert.ok(!bare.includes('项目：'))
  assert.match(bare, /时间预算：最多 300 秒/)
  assert.ok(!bare.includes('  - ['))
  const fields = Array.from({ length: 14 }, (_, i) => 'field' + i)
  const rich = buildDelegationPrompt({
    taskId: 'dlg-rich', goal: 'Classify', layerIds: ['a', 'b', 'c'], maxSeconds: 120, docRevision: 7, projectName: 'Density',
    layerSummaries: [
      { id: 'a', name: 'Alpha', type: 'geojson', featureCount: 6, fields },
      { id: 'b', name: 'Beta', type: 'raster', featureCount: 0, fields: [] },
      { id: 'c', name: 'Gamma', type: 'geojson', featureCount: 2 },
    ],
  })
  assert.match(rich, /范围：[^\n]*\[a\] \[b\] \[c\]\n/)
  assert.match(rich, /  - \[a\] Alpha · geojson · 6 条要素 · 字段：field0, field1, field2, field3, field4, field5, field6, field7, field8, field9, field10, field11\n/)
  assert.ok(!rich.includes('field12') && !rich.includes('field13'))
  assert.match(rich, /  - \[b\] Beta · raster · 0 条要素 · 字段：（无）\n/)
  assert.match(rich, /  - \[c\] Gamma · geojson · 2 条要素 · 字段：（无）\n/)
  assert.match(rich, /当前文档修订：docRevision 7 · 项目：Density\n/)
  assert.match(rich, /不要安装插件，不要访问授权根之外的文件/)
  assert.match(rich, /不能代批/)
  assert.match(rich, /可审查、可拒绝、可撤销的提案/)
  // Non-array layerSummaries are ignored
  const notArray = buildDelegationPrompt({ taskId: 't', goal: 'g', maxSeconds: 30, docRevision: 1, layerSummaries: 'weird' })
  assert.ok(!notArray.includes('  - ['))
})

test('buildDelegationPrompt truncates oversized prompts to under 6000 chars with a marker', () => {
  const big = buildDelegationPrompt({ taskId: 'dlg-big', goal: 'g'.repeat(7000), maxSeconds: 60, docRevision: 1 })
  assert.ok(big.length < 6000)
  assert.ok(big.length > 5500)
  assert.ok(big.includes('执行规则：'))
  assert.ok(big.endsWith('作为可审查、可拒绝、可撤销的提案交给用户。'), 'mandatory rules survive an oversized goal')
  assert.ok(big.includes('不要安装插件'))
  assert.ok(big.includes('请等待用户在 GeoLibre 界面确认'))
  const near = buildDelegationPrompt({ taskId: 'dlg-near', goal: 'small', maxSeconds: 60, docRevision: 1 })
  assert.ok(near.length < 6000)
  assert.ok(near.endsWith('作为可审查、可拒绝、可撤销的提案交给用户。'))
  assert.ok(!near.includes('已截断'))
})

test('delegationWriteSummary collapses whitespace, coerces values and slices to 160 chars', () => {
  assert.equal(delegationWriteSummary('  Classify   density\n\tby region  '), ' Classify density by region ')
  assert.equal(delegationWriteSummary('a\r\nb\u00a0c'), 'a b c')
  assert.equal(delegationWriteSummary(undefined), '')
  assert.equal(delegationWriteSummary(null), '')
  assert.equal(delegationWriteSummary(''), '')
  assert.equal(delegationWriteSummary(0), '')
  assert.equal(delegationWriteSummary(42), '42')
  for (const falsy of [false, 0, '']) assert.equal(delegationWriteSummary(falsy), '')
  assert.equal(delegationWriteSummary(true), 'true')
  assert.equal(delegationWriteSummary({ a: 1 }), '[object Object]')
  const long = delegationWriteSummary('y'.repeat(200))
  assert.equal(long.length, 160)
  assert.equal(long, 'y'.repeat(160))
  const words = delegationWriteSummary(Array.from({ length: 80 }, () => 'word').join(' '))
  assert.equal(words.length, 160)
  assert.match(words, /^word word /)
})
