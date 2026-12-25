import test from 'node:test'
import assert from 'node:assert/strict'
import { sqlTokenize, runReadOnlySql } from '../sql.js'

// Dataset shared by the SQL subset tests. Missing properties on purpose: the
// engine exposes them as NULL and tableColumns unions keys across all rows.
function makeTables() {
  const cities = {
    id: 'cities',
    name: 'Cities',
    rows: [
      { name: 'Alpha', pop: 50, region: 'north', note: null, active: true },
      { name: 'beta', pop: 10, region: 'north', note: 'x', active: false },
      { name: 'Gamma', pop: 80, region: 'north', note: null, active: true },
      { name: 'Delta', pop: 20, region: 'south' },
      { name: 'Echo', pop: 120, region: 'east', note: 'y', active: true },
    ],
  }
  const regions = {
    id: 'regions',
    name: 'Regions',
    rows: [
      { region: 'north', label: 'North', area: 100 },
      { region: 'south', label: 'South', area: 200 },
      { region: 'west', label: 'West', area: 50 },
    ],
  }
  return [cities, regions]
}

function makeManyTable() {
  return { id: 'many', name: 'Many', rows: Array.from({ length: 60 }, (_, i) => ({ n: i })) }
}

const run = (sql, limit, offset) => runReadOnlySql(makeTables(), sql, limit, offset)
const namesOf = (input, limit, offset) => (typeof input === 'string' ? run(input, limit, offset) : input).rows.map((r) => r.name)

function expectSqlError(code, pattern, fn) {
  assert.throws(fn, (err) => {
    assert.ok(err instanceof Error, 'expected an Error instance')
    assert.equal(err.code, code)
    assert.match(err.message, pattern)
    return true
  })
}

test('sqlTokenize classifies keywords, identifiers, numbers, operators, strings and quoted identifiers', () => {
  const toks = sqlTokenize('select "Display Name", \'it\'\'s\', 12.50 from t where a <= 2 AND b <> 3 OR c != 4')
  assert.deepEqual(toks, [
    { t: 'id', v: 'select' },
    { t: 'id', v: 'Display Name', q: true },
    { t: 'op', v: ',' },
    { t: 'str', v: "it's" },
    { t: 'op', v: ',' },
    { t: 'num', v: 12.5 },
    { t: 'id', v: 'from' },
    { t: 'id', v: 't' },
    { t: 'id', v: 'where' },
    { t: 'id', v: 'a' },
    { t: 'op', v: '<=' },
    { t: 'num', v: 2 },
    { t: 'id', v: 'AND' },
    { t: 'id', v: 'b' },
    { t: 'op', v: '<>' },
    { t: 'num', v: 3 },
    { t: 'id', v: 'OR' },
    { t: 'id', v: 'c' },
    { t: 'op', v: '!=' },
    { t: 'num', v: 4 },
  ])
  // Whole-token coverage of the operator set and whitespace handling.
  assert.deepEqual(sqlTokenize('>= > = < ( ) , . + - * / %').map((t) => t.v), ['>=', '>', '=', '<', '(', ')', ',', '.', '+', '-', '*', '/', '%'])
  assert.deepEqual(sqlTokenize('  \t\r\n '), [])
  // Semicolons inside string literals are data, not statement separators.
  assert.deepEqual(sqlTokenize("'a;b'"), [{ t: 'str', v: 'a;b' }])
})

test('sqlTokenize rejects semicolons, unterminated literals and stray characters with coded errors', () => {
  expectSqlError('E_UNSUPPORTED', /Multiple statements/, () => sqlTokenize('SELECT 1;'))
  expectSqlError('E_UNSUPPORTED', /Multiple statements/, () => sqlTokenize("SELECT 'x';"))
  expectSqlError('E_VALIDATION', /Unterminated string literal/, () => sqlTokenize("SELECT 'abc"))
  expectSqlError('E_VALIDATION', /Unterminated quoted identifier/, () => sqlTokenize('SELECT "abc'))
  expectSqlError('E_VALIDATION', /Unexpected SQL token at position 7/, () => sqlTokenize('SELECT ? FROM t'))
  expectSqlError('E_VALIDATION', /Unexpected SQL token at position 0/, () => sqlTokenize('12abc'))
})

test('runReadOnlySql rejects missing input, overlong SQL and non-SELECT statements', () => {
  for (const bad of [undefined, null, '', '   \n\t', 42, {}]) {
    expectSqlError('E_VALIDATION', /mode=sql needs a sql string/, () => runReadOnlySql(makeTables(), bad))
  }
  expectSqlError('E_VALIDATION', /8000 characters/, () => run("SELECT name FROM cities WHERE name = '" + 'x'.repeat(8000) + "'"))
  for (const sql of ['INSERT INTO cities VALUES (1)', 'UPDATE cities SET pop = 0', 'DELETE FROM cities', 'DROP TABLE cities', 'CREATE TABLE x (a int)', 'PRAGMA table_info(cities)']) {
    expectSqlError('E_UNSUPPORTED', /Only read-only SELECT statements are allowed/, () => run(sql))
  }
  expectSqlError('E_VALIDATION', /Expected FROM/, () => run('SELECT 1'))
  expectSqlError('E_VALIDATION', /Expected FROM/, () => run('SELECT FROM cities'))
  // Keywords and identifiers are matched case-insensitively.
  assert.deepEqual(run('select NAME from CITIES where Pop > 100').rows, [{ NAME: 'Echo' }])
  assert.deepEqual(run('SeLeCt count(*) As n FrOm cities').rows, [{ n: 5 }])
})

test('runReadOnlySql rejects multi-statement SQL, UNION, subqueries and trailing clauses', () => {
  expectSqlError('E_UNSUPPORTED', /Multiple statements/, () => run('SELECT name FROM cities;'))
  expectSqlError('E_UNSUPPORTED', /Multiple statements/, () => run('SELECT name FROM cities; SELECT name FROM cities'))
  expectSqlError('E_UNSUPPORTED', /Unsupported SQL near: SELECT/, () => run('SELECT name FROM cities UNION SELECT region FROM cities'))
  expectSqlError('E_UNSUPPORTED', /Unsupported SQL near: ALL/, () => run('SELECT name FROM cities UNION ALL SELECT region FROM cities'))
  expectSqlError('E_UNSUPPORTED', /Unsupported SQL near: UPDATE/, () => run('SELECT name FROM cities FOR UPDATE'))
  expectSqlError('E_UNSUPPORTED', /Unsupported SQL near: SELECT/, () => run('SELECT name FROM cities LIMIT 1 SELECT 1'))
  expectSqlError('E_VALIDATION', /Expected an identifier/, () => run('SELECT name FROM (SELECT name FROM cities)'))
  expectSqlError('E_VALIDATION', /Expected \)/, () => run('SELECT name FROM cities WHERE pop > (SELECT 1 FROM cities LIMIT 1)'))
})

test('projects columns, aliases, expressions and default column names', () => {
  const r = run("SELECT name, pop AS population, pop + 5, LOWER(name), name label FROM cities WHERE name = 'Alpha'")
  assert.deepEqual(r.columns, ['name', 'population', 'column_3', 'lower', 'label'])
  assert.deepEqual(r.rows, [{ name: 'Alpha', population: 50, column_3: 55, lower: 'alpha', label: 'Alpha' }])
  assert.equal(r.rowCount, 1)
  assert.equal(r.matchedCount, 1)
  assert.equal(r.limit, 20)
  assert.equal(r.offset, 0)
  assert.equal(r.hasMore, false)
  assert.equal(r.aggregate, false)
  assert.equal(r.totalFeatures, 8)
  assert.equal('groupCount' in r, false)
  assert.match(r.note, /Read-only SQL/)
  assert.match(r.note, /No subqueries or writes/)
  assert.match(r.note, /hasMore/)
})

test('expands SELECT * and table.* into source columns, using NULL for missing properties', () => {
  const all = run('SELECT * FROM regions ORDER BY area ASC')
  assert.deepEqual(all.columns, ['region', 'label', 'area'])
  assert.deepEqual(all.rows, [
    { region: 'west', label: 'West', area: 50 },
    { region: 'north', label: 'North', area: 100 },
    { region: 'south', label: 'South', area: 200 },
  ])
  assert.equal(all.matchedCount, 3)
  assert.equal(all.aggregate, false)
  assert.equal(all.totalFeatures, 8)
  const qualifiedStar = run('SELECT r.* FROM regions r ORDER BY r.area ASC')
  assert.deepEqual(qualifiedStar.columns, ['region', 'label', 'area'])
  assert.deepEqual(qualifiedStar.rows, all.rows)
  const alpha = run("SELECT * FROM cities WHERE name = 'Alpha'")
  assert.deepEqual(alpha.columns, ['name', 'pop', 'region', 'note', 'active'])
  assert.deepEqual(alpha.rows, [{ name: 'Alpha', pop: 50, region: 'north', note: null, active: true }])
  const delta = run("SELECT * FROM cities WHERE name = 'Delta'")
  assert.deepEqual(delta.rows, [{ name: 'Delta', pop: 20, region: 'south', note: null, active: null }])
})

test('filters with comparison operators, numeric coercion and boolean equality', () => {
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE pop = 50')), ['Alpha'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE pop = '50'")), ['Alpha'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE pop != 50 ORDER BY pop')), ['beta', 'Delta', 'Gamma', 'Echo'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE pop <> 50 ORDER BY pop')), ['beta', 'Delta', 'Gamma', 'Echo'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE pop < 30 ORDER BY pop')), ['beta', 'Delta'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE pop <= 20 ORDER BY pop')), ['beta', 'Delta'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE pop > 80 ORDER BY pop')), ['Echo'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE pop >= 80 ORDER BY pop')), ['Gamma', 'Echo'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE name = 'Alpha'")), ['Alpha'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE name = 'alpha'")), [])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE active = TRUE ORDER BY pop')), ['Alpha', 'Gamma', 'Echo'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE active = FALSE ORDER BY pop')), ['beta'])
})

test('combines AND, OR, NOT with SQL precedence and parentheses', () => {
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE region = 'north' AND pop <= 50 ORDER BY pop")), ['beta', 'Alpha'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE region = 'north' AND pop <= 50 OR name = 'Echo' ORDER BY pop")), ['beta', 'Alpha', 'Echo'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE region = 'north' AND (pop <= 50 OR name = 'Echo') ORDER BY pop")), ['beta', 'Alpha'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE region = 'south' OR region = 'east' AND pop > 200 ORDER BY pop")), ['Delta'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE NOT (region = 'north' OR pop < 30) ORDER BY pop")), ['Echo'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE NOT region = 'north' ORDER BY pop")), ['Delta', 'Echo'])
})

test('supports IN, NOT IN, BETWEEN and NOT BETWEEN', () => {
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE region IN ('north', 'east') ORDER BY pop")), ['beta', 'Alpha', 'Gamma', 'Echo'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE pop IN (10, 20, 999) ORDER BY pop')), ['beta', 'Delta'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE region NOT IN ('north', 'south') ORDER BY pop")), ['Echo'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE pop BETWEEN 20 AND 50 ORDER BY pop')), ['Delta', 'Alpha'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE pop NOT BETWEEN 20 AND 50 ORDER BY pop')), ['beta', 'Gamma', 'Echo'])
  assert.deepEqual(run('SELECT name FROM cities WHERE pop IN ()').rows, [])
})

test('handles IS NULL, IS NOT NULL and case-insensitive LIKE patterns', () => {
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE note IS NULL ORDER BY pop')), ['Delta', 'Alpha', 'Gamma'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE note IS NOT NULL ORDER BY pop')), ['beta', 'Echo'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE name LIKE 'a%'")), ['Alpha'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE name LIKE '%ta' ORDER BY pop")), ['beta', 'Delta'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE name LIKE '_eta'")), ['beta'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE name LIKE '%A' ORDER BY pop")), ['beta', 'Delta', 'Alpha', 'Gamma'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE name NOT LIKE '%a'")), ['Echo'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE note LIKE '%' ORDER BY pop")), ['beta', 'Echo'])
  // Regex metacharacters in LIKE patterns are matched literally.
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE 'a.b' LIKE 'a.b' AND 'axb' NOT LIKE 'a.b' LIMIT 1")), ['Alpha'])
})

test('evaluates arithmetic, operator precedence and NULL propagation', () => {
  const r = run("SELECT pop + 5 AS plus, pop - 3 AS minus, pop * 2 AS times, pop / 4 AS div, pop % 7 AS rem, -pop AS neg, +pop AS pos, 1 / 0 AS dz, 1 % 0 AS dm, pop + NULL AS np, '12' + 3 AS coerce FROM cities WHERE name = 'Alpha'")
  assert.deepEqual(r.rows, [{ plus: 55, minus: 47, times: 100, div: 12.5, rem: 1, neg: -50, pos: 50, dz: null, dm: null, np: null, coerce: 15 }])
  assert.deepEqual(run('SELECT 2 + 3 * 4 AS a, (2 + 3) * 4 AS b, 10 - 2 - 3 AS c, 20 / 5 / 2 AS d FROM cities LIMIT 1').rows, [{ a: 14, b: 20, c: 5, d: 2 }])
  assert.deepEqual(run("SELECT name + 1 AS bad FROM cities WHERE name = 'Alpha'").rows, [{ bad: null }])
})

test('applies scalar functions LOWER, UPPER, LENGTH, ROUND, ABS and COALESCE', () => {
  const r = run("SELECT LOWER(name) AS lo, UPPER(name) AS up, LENGTH(name) AS len, ROUND(1.23456, 2) AS rounded, ROUND(2.5) AS whole, ABS(-3.5) AS absolute, COALESCE(note, 'none') AS noteOr, COALESCE(NULL, NULL, 'fallback') AS fb, COALESCE(NULL, NULL) AS allNull, LENGTH(note) AS noteLen, ABS(NULL) AS absNull, ROUND('bad') AS roundBad FROM cities WHERE name = 'Alpha'")
  assert.deepEqual(r.rows, [{ lo: 'alpha', up: 'ALPHA', len: 5, rounded: 1.23, whole: 3, absolute: 3.5, noteOr: 'none', fb: 'fallback', allNull: null, noteLen: null, absNull: null, roundBad: null }])
  const edge = run("SELECT ROUND(1.23456789, 12) AS clampDigits, ROUND(-1.234, 2) AS negative, ROUND(1.25, 1) AS quarter, LENGTH(1234) AS lenNumber, UPPER(pop) AS upperNumber, COALESCE(0, 9) AS zero, COALESCE(FALSE, TRUE) AS falsy FROM cities WHERE name = 'Alpha'")
  assert.deepEqual(edge.rows, [{ clampDigits: 1.234568, negative: -1.23, quarter: 1.3, lenNumber: 4, upperNumber: '50', zero: 0, falsy: false }])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE COALESCE(note, 'none') = 'none' ORDER BY pop")), ['Delta', 'Alpha', 'Gamma'])
  assert.deepEqual(run("SELECT COALESCE(note, 'none') AS noteOr FROM cities WHERE name = 'beta'").rows, [{ noteOr: 'x' }])
})

test('DISTINCT removes duplicate projected rows and honours ORDER BY and LIMIT', () => {
  const r = run('SELECT DISTINCT region FROM cities ORDER BY region')
  assert.deepEqual(r.columns, ['region'])
  assert.deepEqual(r.rows, [{ region: 'east' }, { region: 'north' }, { region: 'south' }])
  assert.equal(r.rowCount, 3)
  assert.equal(r.hasMore, false)
  assert.equal(r.aggregate, false)
  // matchedCount counts pre-dedup rows in this subset.
  assert.equal(r.matchedCount, 5)
  const paged = run('SELECT DISTINCT region FROM cities ORDER BY region DESC LIMIT 2')
  assert.deepEqual(paged.rows, [{ region: 'south' }, { region: 'north' }])
  assert.equal(paged.hasMore, true)
  assert.equal(paged.matchedCount, 5)
  assert.deepEqual(run('SELECT DISTINCT active FROM cities ORDER BY active').rows, [{ active: false }, { active: true }, { active: null }])
})

test('groups rows and computes COUNT, SUM, AVG, MIN and MAX aggregates', () => {
  const r = run('SELECT region, COUNT(*) AS n, COUNT(note) AS withNote, SUM(pop) AS total, AVG(pop) AS avgPop, MIN(pop) AS minPop, MAX(pop) AS maxPop FROM cities GROUP BY region ORDER BY region')
  assert.deepEqual(r.columns, ['region', 'n', 'withNote', 'total', 'avgPop', 'minPop', 'maxPop'])
  assert.deepEqual(r.rows, [
    { region: 'east', n: 1, withNote: 1, total: 120, avgPop: 120, minPop: 120, maxPop: 120 },
    { region: 'north', n: 3, withNote: 1, total: 140, avgPop: 46.666667, minPop: 10, maxPop: 80 },
    { region: 'south', n: 1, withNote: 0, total: 20, avgPop: 20, minPop: 20, maxPop: 20 },
  ])
  assert.equal(r.rowCount, 3)
  assert.equal(r.matchedCount, 5)
  assert.equal(r.aggregate, true)
  assert.equal(r.groupCount, 3)
  assert.equal(r.hasMore, false)
})

test('supports multi-column GROUP BY and grouping expressions', () => {
  assert.deepEqual(run('SELECT region, active, COUNT(*) AS n FROM cities GROUP BY region, active ORDER BY region, active').rows, [
    { region: 'east', active: true, n: 1 },
    { region: 'north', active: false, n: 1 },
    { region: 'north', active: true, n: 2 },
    { region: 'south', active: null, n: 1 },
  ])
  assert.deepEqual(run('SELECT LOWER(region) AS r, COUNT(*) AS n FROM cities GROUP BY LOWER(region) ORDER BY LOWER(region)').rows, [
    { r: 'east', n: 1 },
    { r: 'north', n: 3 },
    { r: 'south', n: 1 },
  ])
})

test('aggregates without GROUP BY return one row for empty input and honour DISTINCT', () => {
  const empty = run('SELECT COUNT(*) AS n, COUNT(note) AS notes, SUM(pop) AS total, AVG(pop) AS average, MIN(pop) AS lo, MAX(pop) AS hi FROM cities WHERE pop > 1000')
  assert.deepEqual(empty.rows, [{ n: 0, notes: 0, total: null, average: null, lo: null, hi: null }])
  assert.equal(empty.rowCount, 1)
  assert.equal(empty.matchedCount, 0)
  assert.equal(empty.aggregate, true)
  assert.equal(empty.groupCount, 1)
  assert.equal(empty.hasMore, false)
  assert.deepEqual(run('SELECT COUNT(*) AS n FROM cities').rows, [{ n: 5 }])
  assert.deepEqual(run('SELECT MIN(region) AS lo, MAX(region) AS hi, MIN(name) AS loName, MAX(name) AS hiName, SUM(name) AS nameSum, AVG(name) AS nameAvg FROM cities').rows, [{ lo: 'east', hi: 'south', loName: 'Alpha', hiName: 'beta', nameSum: null, nameAvg: null }])
  const scores = [{ id: 'scores', name: 'Scores', rows: [{ team: 'a', score: 10 }, { team: 'a', score: 10 }, { team: 'b', score: 20 }, { team: 'c', score: null }] }]
  assert.deepEqual(runReadOnlySql(scores, 'SELECT COUNT(*) AS allRows, COUNT(score) AS present, COUNT(DISTINCT score) AS distinctScores, SUM(DISTINCT score) AS sumDistinct, SUM(score) AS sumAll, AVG(DISTINCT score) AS avgDistinct, AVG(score) AS avgAll FROM scores').rows, [{ allRows: 4, present: 3, distinctScores: 2, sumDistinct: 30, sumAll: 40, avgDistinct: 15, avgAll: 13.333333 }])
})

test('filters groups with HAVING aggregate expressions', () => {
  assert.deepEqual(run('SELECT region, COUNT(*) AS n FROM cities GROUP BY region HAVING COUNT(*) > 1').rows, [{ region: 'north', n: 3 }])
  assert.deepEqual(run('SELECT region, SUM(pop) AS total FROM cities GROUP BY region HAVING SUM(pop) >= 100 ORDER BY region').rows, [{ region: 'east', total: 120 }, { region: 'north', total: 140 }])
  assert.deepEqual(run('SELECT region, COUNT(*) AS n FROM cities GROUP BY region HAVING COUNT(*) > 1 AND SUM(pop) > 130').rows, [{ region: 'north', n: 3 }])
  const none = run('SELECT region, COUNT(*) AS n FROM cities GROUP BY region HAVING COUNT(*) > 99')
  assert.deepEqual(none.rows, [])
  assert.equal(none.rowCount, 0)
  assert.equal(none.groupCount, 3)
})

test('orders by multiple columns with ASC/DESC and places NULLs last', () => {
  assert.deepEqual(namesOf(run('SELECT name, region, pop FROM cities ORDER BY region ASC, pop DESC')), ['Echo', 'Gamma', 'Alpha', 'beta', 'Delta'])
  assert.deepEqual(namesOf(run('SELECT name, note FROM cities ORDER BY note ASC')), ['beta', 'Echo', 'Alpha', 'Gamma', 'Delta'])
  assert.deepEqual(namesOf(run('SELECT name, note FROM cities ORDER BY note DESC')), ['Echo', 'beta', 'Alpha', 'Gamma', 'Delta'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities ORDER BY pop DESC LIMIT 2')), ['Echo', 'Gamma'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities ORDER BY pop ASC')), ['beta', 'Delta', 'Alpha', 'Gamma', 'Echo'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities ORDER BY LENGTH(name) DESC, name ASC')), ['Alpha', 'Delta', 'Gamma', 'Echo', 'beta'])
})

test('orders by output aliases, including aggregate aliases, case-insensitively', () => {
  assert.deepEqual(run('SELECT name AS label, pop AS p FROM cities ORDER BY p DESC').rows.map((r) => r.label), ['Echo', 'Gamma', 'Alpha', 'Delta', 'beta'])
  assert.deepEqual(run('SELECT name AS label, pop AS p FROM cities ORDER BY P ASC').rows.map((r) => r.label), ['beta', 'Delta', 'Alpha', 'Gamma', 'Echo'])
  assert.deepEqual(run('SELECT name, pop * 2 AS doubled FROM cities ORDER BY doubled DESC, name ASC').rows.map((r) => [r.name, r.doubled]), [['Echo', 240], ['Gamma', 160], ['Alpha', 100], ['Delta', 40], ['beta', 20]])
  // Regression: aggregate aliases in ORDER BY must work with matching or different case.
  assert.deepEqual(run('SELECT region, COUNT(*) AS n FROM cities GROUP BY region ORDER BY n DESC').rows.map((r) => r.n), [3, 1, 1])
  assert.deepEqual(run('SELECT region, COUNT(*) AS n FROM cities GROUP BY region ORDER BY N DESC').rows.map((r) => r.n), [3, 1, 1])
  // Ties keep first-seen group order: south (Delta), east (Echo), north.
  const asc = run('SELECT region, COUNT(*) AS n FROM cities GROUP BY region ORDER BY n ASC')
  assert.deepEqual(asc.rows.map((r) => r.region), ['south', 'east', 'north'])
  assert.deepEqual(asc.rows.map((r) => r.n), [1, 1, 3])
  assert.deepEqual(run('SELECT region, SUM(pop) AS total FROM cities GROUP BY region ORDER BY total DESC').rows.map((r) => r.region), ['north', 'east', 'south'])
})

test('joins layers with INNER JOIN and resolves qualified and bare columns', () => {
  const r = run('SELECT c.name AS city, r.label AS regionLabel, c.pop AS pop, r.area AS area FROM cities c INNER JOIN regions r ON c.region = r.region ORDER BY c.name')
  assert.deepEqual(r.columns, ['city', 'regionLabel', 'pop', 'area'])
  assert.deepEqual(r.rows, [
    { city: 'Alpha', regionLabel: 'North', pop: 50, area: 100 },
    { city: 'Delta', regionLabel: 'South', pop: 20, area: 200 },
    { city: 'Gamma', regionLabel: 'North', pop: 80, area: 100 },
    { city: 'beta', regionLabel: 'North', pop: 10, area: 100 },
  ])
  assert.equal(r.rowCount, 4)
  assert.equal(r.matchedCount, 4)
  assert.equal(r.aggregate, false)
  assert.equal(r.totalFeatures, 8)
  assert.deepEqual(namesOf(run('SELECT c.name AS name FROM cities c JOIN regions r ON c.region = r.region AND r.area >= 150')), ['Delta'])
  assert.deepEqual(namesOf(run('SELECT c.name AS name FROM cities c INNER JOIN regions r ON c.region = r.region AND c.pop > 30 ORDER BY c.pop')), ['Alpha', 'Gamma'])
  assert.deepEqual(run('SELECT cities.name AS city, regions.label AS label FROM cities JOIN regions ON cities.region = regions.region ORDER BY cities.pop').rows, [
    { city: 'beta', label: 'North' },
    { city: 'Delta', label: 'South' },
    { city: 'Alpha', label: 'North' },
    { city: 'Gamma', label: 'North' },
  ])
})

test('LEFT JOIN keeps unmatched rows with NULL right-hand columns', () => {
  const r = run('SELECT c.name AS name, r.label AS label, r.area AS area FROM cities c LEFT JOIN regions r ON c.region = r.region ORDER BY c.pop')
  assert.deepEqual(r.rows, [
    { name: 'beta', label: 'North', area: 100 },
    { name: 'Delta', label: 'South', area: 200 },
    { name: 'Alpha', label: 'North', area: 100 },
    { name: 'Gamma', label: 'North', area: 100 },
    { name: 'Echo', label: null, area: null },
  ])
  assert.equal(r.rowCount, 5)
  assert.equal(r.matchedCount, 5)
  const star = run("SELECT c.name AS city, r.* FROM cities c LEFT JOIN regions r ON c.region = r.region WHERE c.name = 'Echo'")
  assert.deepEqual(star.columns, ['city', 'region', 'label', 'area'])
  assert.deepEqual(star.rows, [{ city: 'Echo', region: null, label: null, area: null }])
  assert.deepEqual(run("SELECT c.name AS name, r.label AS label FROM cities c LEFT OUTER JOIN regions r ON c.region = r.region WHERE c.name = 'Echo'").rows, [{ name: 'Echo', label: null }])
})

test('validates table and column references and rejects output aliases outside ORDER BY', () => {
  expectSqlError('E_VALIDATION', /Unknown table nope\. Available: cities, regions/, () => run('SELECT name FROM nope'))
  expectSqlError('E_VALIDATION', /Unknown column nope\. Available: name, pop, region, note, active/, () => run('SELECT nope FROM cities'))
  expectSqlError('E_VALIDATION', /Unknown column nope\. Available: name, pop, region, note, active/, () => run('SELECT nope AS x FROM cities'))
  expectSqlError('E_VALIDATION', /Unknown column nope\. Available: name, pop, region, note, active/, () => run('SELECT name, nope FROM cities'))
  expectSqlError('E_VALIDATION', /Unknown column nope/, () => run('SELECT name FROM cities WHERE nope = 1'))
  expectSqlError('E_VALIDATION', /Unknown column nope/, () => run('SELECT name FROM cities ORDER BY nope'))
  expectSqlError('E_VALIDATION', /Unknown column nope/, () => run('SELECT COUNT(*) AS n FROM cities GROUP BY nope'))
  // Regression: output aliases are addressable in ORDER BY only, not in WHERE/HAVING/GROUP BY.
  expectSqlError('E_VALIDATION', /Unknown column p\. Available/, () => run('SELECT pop AS p FROM cities WHERE p > 15'))
  expectSqlError('E_VALIDATION', /Unknown column n\. Available/, () => run('SELECT region, COUNT(*) AS n FROM cities GROUP BY region HAVING n > 1'))
  expectSqlError('E_VALIDATION', /Unknown column r\. Available/, () => run('SELECT region AS r, COUNT(*) AS n FROM cities GROUP BY r'))
  expectSqlError('E_VALIDATION', /Unknown column cities\.nope/, () => run('SELECT cities.nope FROM cities'))
  expectSqlError('E_VALIDATION', /Unknown table alias nope/, () => run('SELECT nope.* FROM cities'))
  // Regression: JOIN ON is validated against the real columns of the tables joined so far.
  expectSqlError('E_VALIDATION', /Unknown column c\.nope/, () => run('SELECT c.name FROM cities c JOIN regions r ON c.nope = r.region'))
  expectSqlError('E_VALIDATION', /Unknown column r\.nope/, () => run('SELECT c.name FROM cities c JOIN regions r ON c.region = r.nope'))
  expectSqlError('E_VALIDATION', /Unknown column nope\. Available: name, pop, region, note, active, label, area/, () => run('SELECT c.name FROM cities c JOIN regions r ON nope = r.region'))
})

test('resolves tables by id or name case-insensitively and supports table aliases', () => {
  const custom = [{ id: 'layer_one', name: 'Places', rows: [{ name: 'A', pop: 1 }, { name: 'B', pop: 2 }] }]
  assert.deepEqual(runReadOnlySql(custom, 'SELECT places.name AS n FROM PLACES WHERE POP = 1').rows, [{ n: 'A' }])
  assert.deepEqual(runReadOnlySql(custom, 'SELECT layer_one.name AS n FROM LAYER_ONE ORDER BY pop DESC').rows, [{ n: 'B' }, { n: 'A' }])
  assert.deepEqual(run('SELECT p.name AS n FROM cities p ORDER BY p.pop').rows, [{ n: 'beta' }, { n: 'Delta' }, { n: 'Alpha' }, { n: 'Gamma' }, { n: 'Echo' }])
  assert.deepEqual(run('SELECT c.name FROM cities c LIMIT 1').columns, ['c.name'])
  assert.deepEqual(run('SELECT c.name FROM cities c LIMIT 1').rows, [{ 'c.name': 'Alpha' }])
  expectSqlError('E_VALIDATION', /Unknown column cities\.name/, () => run('SELECT cities.name FROM cities c'))
  expectSqlError('E_UNSUPPORTED', /Unsupported SQL near: AS/, () => run('SELECT c.name FROM cities AS c'))
})

test('rejects unknown functions and malformed aggregate or scalar calls', () => {
  expectSqlError('E_UNSUPPORTED', /Unsupported function NOPE/, () => run('SELECT NOPE(name) FROM cities'))
  expectSqlError('E_UNSUPPORTED', /Only COUNT\(\*\) accepts \*/, () => run('SELECT SUM(*) FROM cities'))
  expectSqlError('E_VALIDATION', /COUNT takes exactly one argument/, () => run('SELECT COUNT(name, pop) FROM cities'))
  expectSqlError('E_VALIDATION', /LOWER needs arguments/, () => run('SELECT LOWER() FROM cities'))
  expectSqlError('E_VALIDATION', /ABS needs arguments/, () => run('SELECT ABS(*) FROM cities'))
  expectSqlError('E_VALIDATION', /Aggregate COUNT needs a grouped query/, () => run('SELECT name FROM cities WHERE COUNT(*) > 1'))
  expectSqlError('E_VALIDATION', /Aggregate COUNT needs a grouped query/, () => run('SELECT COUNT(*) AS n FROM cities WHERE COUNT(*) > 1'))
})

test('implements the truthiness and NULL comparison semantics of the subset', () => {
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE active ORDER BY pop')), ['Alpha', 'Gamma', 'Echo'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE NOT active ORDER BY pop')), ['beta'])
  for (const [cond, n] of [['TRUE', 5], ['1', 5], ["'abc'", 5], ['FALSE', 0], ['0', 0], ["''", 0], ['NULL', 0]]) {
    assert.deepEqual(run('SELECT COUNT(*) AS n FROM cities WHERE ' + cond).rows, [{ n }], cond)
  }
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE note = 'x' ORDER BY pop")), ['beta'])
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE note != 'x' ORDER BY pop")), ['Echo'])
  // Three-valued logic: NOT UNKNOWN stays UNKNOWN, so NULL notes are not rows.
  assert.deepEqual(namesOf(run("SELECT name FROM cities WHERE NOT (note = 'x') ORDER BY pop")), ['Echo'])
  assert.deepEqual(namesOf(run('SELECT name FROM cities WHERE NOT (note = NULL) ORDER BY pop')), [])
  assert.deepEqual(run('SELECT name FROM cities WHERE note = NULL').rows, [])
  assert.deepEqual(run("SELECT 1 AS one, 'text' AS text, TRUE AS t, FALSE AS f, NULL AS nothing FROM cities LIMIT 1").rows, [{ one: 1, text: 'text', t: true, f: false, nothing: null }])
})

test('pages rows with LIMIT/OFFSET and reports hasMore', () => {
  const first = run('SELECT name, pop FROM cities ORDER BY pop ASC LIMIT 2')
  assert.deepEqual(first.rows, [{ name: 'beta', pop: 10 }, { name: 'Delta', pop: 20 }])
  assert.equal(first.rowCount, 2)
  assert.equal(first.matchedCount, 5)
  assert.equal(first.limit, 2)
  assert.equal(first.offset, 0)
  assert.equal(first.hasMore, true)
  const second = run('SELECT name, pop FROM cities ORDER BY pop ASC LIMIT 2 OFFSET 2')
  assert.deepEqual(second.rows, [{ name: 'Alpha', pop: 50 }, { name: 'Gamma', pop: 80 }])
  assert.equal(second.offset, 2)
  assert.equal(second.hasMore, true)
  const last = run('SELECT name, pop FROM cities ORDER BY pop ASC LIMIT 2 OFFSET 4')
  assert.deepEqual(last.rows, [{ name: 'Echo', pop: 120 }])
  assert.equal(last.hasMore, false)
  const beyond = run('SELECT name FROM cities ORDER BY pop ASC LIMIT 2 OFFSET 10')
  assert.deepEqual(beyond.rows, [])
  assert.equal(beyond.rowCount, 0)
  assert.equal(beyond.matchedCount, 5)
  assert.equal(beyond.hasMore, false)
})

test('clamps LIMIT and OFFSET and lets numeric arguments override the SQL clause', () => {
  const many = makeManyTable()
  const q = (sql, limit, offset) => runReadOnlySql([many], sql, limit, offset)
  const def = q('SELECT n FROM many ORDER BY n')
  assert.equal(def.rowCount, 20)
  assert.equal(def.limit, 20)
  assert.equal(def.matchedCount, 60)
  assert.equal(def.hasMore, true)
  assert.deepEqual(def.rows.at(-1), { n: 19 })
  const cap = q('SELECT n FROM many ORDER BY n LIMIT 500')
  assert.equal(cap.limit, 50)
  assert.equal(cap.rowCount, 50)
  assert.equal(cap.hasMore, true)
  assert.deepEqual(cap.rows.at(-1), { n: 49 })
  const tail = q('SELECT n FROM many ORDER BY n LIMIT 100 OFFSET 50')
  assert.equal(tail.limit, 50)
  assert.equal(tail.offset, 50)
  assert.deepEqual(tail.rows.map((r) => r.n), [50, 51, 52, 53, 54, 55, 56, 57, 58, 59])
  assert.equal(tail.hasMore, false)
  const zero = q('SELECT n FROM many ORDER BY n LIMIT 0')
  assert.equal(zero.limit, 1)
  assert.deepEqual(zero.rows, [{ n: 0 }])
  assert.equal(zero.hasMore, true)
  const decimal = q('SELECT n FROM many ORDER BY n LIMIT 2.9 OFFSET 1.9')
  assert.equal(decimal.limit, 2)
  assert.equal(decimal.offset, 1)
  assert.deepEqual(decimal.rows.map((r) => r.n), [1, 2])
  assert.equal(q('SELECT n FROM many ORDER BY n', 0, 0).limit, 1)
  assert.equal(q('SELECT n FROM many ORDER BY n', 999, 0).limit, 50)
  const neg = q('SELECT n FROM many ORDER BY n', -5, -5)
  assert.equal(neg.limit, 1)
  assert.equal(neg.offset, 0)
  const bigOffset = q('SELECT n FROM many ORDER BY n', 5, 2e9)
  assert.equal(bigOffset.offset, 1000000)
  assert.deepEqual(bigOffset.rows, [])
  assert.equal(bigOffset.hasMore, false)
  const override = run('SELECT name FROM cities ORDER BY pop LIMIT 1 OFFSET 0', 3, 1)
  assert.deepEqual(override.rows.map((r) => r.name), ['Delta', 'Alpha', 'Gamma'])
  assert.equal(override.limit, 3)
  assert.equal(override.offset, 1)
  assert.equal(override.hasMore, true)
  for (const sql of ['SELECT n FROM many LIMIT -1', 'SELECT n FROM many OFFSET -3', 'SELECT n FROM many LIMIT', "SELECT n FROM many LIMIT 'a'", "SELECT n FROM many OFFSET 'a'"]) {
    expectSqlError('E_VALIDATION', /needs an integer/, () => q(sql))
  }
})

test('accepts the legacy array-of-features input as an implicit "data" table', () => {
  const features = [
    { properties: { name: 'a', value: 1 } },
    { properties: { name: 'b', value: 2 } },
    { geometry: { type: 'Point', coordinates: [0, 0] } },
    { properties: null },
  ]
  const r = runReadOnlySql(features, 'SELECT name, value FROM data WHERE value >= 1 ORDER BY value')
  assert.deepEqual(r.columns, ['name', 'value'])
  assert.deepEqual(r.rows, [{ name: 'a', value: 1 }, { name: 'b', value: 2 }])
  assert.equal(r.totalFeatures, 4)
  assert.equal(r.matchedCount, 2)
  expectSqlError('E_VALIDATION', /Unknown table x\. Available: data/, () => runReadOnlySql(features, 'SELECT name FROM x'))
})
