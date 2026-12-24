// Restricted, read-only SQL subset over one GeoJSON layer's properties.
// No eval, no writes, no JOIN/GROUP BY/subqueries. Paging via LIMIT (max 50) + OFFSET.

function sqlError(code, message) { return Object.assign(new Error(message), { code }) }

export function sqlTokenize(text) {
  const tokens = []
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (/\s/.test(ch)) { i += 1; continue }
    if (ch === ';') throw sqlError('E_UNSUPPORTED', 'Multiple statements are not allowed (remove the semicolon).')
    if (ch === "'") {
      let j = i + 1, val = ''
      while (j < text.length) {
        if (text[j] === "'") { if (text[j + 1] === "'") { val += "'"; j += 2; continue } break }
        val += text[j]; j += 1
      }
      if (j >= text.length) throw sqlError('E_VALIDATION', 'Unterminated string literal.')
      tokens.push({ t: 'str', v: val }); i = j + 1; continue
    }
    if (ch === '"') {
      const end = text.indexOf('"', i + 1)
      if (end < 0) throw sqlError('E_VALIDATION', 'Unterminated quoted identifier.')
      tokens.push({ t: 'id', v: text.slice(i + 1, end) }); i = end + 1; continue
    }
    const rest = text.slice(i)
    let m = rest.match(/^-?\d+(?:\.\d+)?(?![\w])/)
    if (m) { tokens.push({ t: 'num', v: Number(m[0]) }); i += m[0].length; continue }
    m = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/)
    if (m) { tokens.push({ t: 'id', v: m[0] }); i += m[0].length; continue }
    m = rest.match(/^(<=|>=|<>|!=|=|<|>|\(|\)|,|\*)/)
    if (m) { tokens.push({ t: 'punct', v: m[0] }); i += m[0].length; continue }
    throw sqlError('E_VALIDATION', 'Unexpected SQL token at position ' + i + ': ' + JSON.stringify(rest.slice(0, 20)))
  }
  return tokens
}

const SQL_AGG = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'])
const SQL_KEYWORDS = new Set(['AND', 'OR', 'NOT', 'IS', 'NULL', 'LIKE', 'IN', 'BETWEEN', 'AS', 'FROM', 'WHERE', 'ORDER', 'BY', 'LIMIT', 'OFFSET', 'ASC', 'DESC', 'TRUE', 'FALSE', 'ESCAPE'])

function sqlLikeToRegex(pattern) {
  let out = ''
  for (const ch of String(pattern)) {
    if (ch === '%') out += '.*'
    else if (ch === '_') out += '.'
    else out += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  }
  return new RegExp('^' + out + '$', 'i')
}
function sqlEq(a, b) {
  if (a === null || a === undefined || b === null) return false
  if (typeof a === 'number' && typeof b === 'number') return a === b
  if (typeof a === 'boolean' || typeof b === 'boolean') return Boolean(a) === Boolean(b)
  return String(a) === String(b) || ((typeof a === 'number' || typeof b === 'number') && Number(a) === Number(b))
}
function sqlCompare(a, b) {
  if (a === null || a === undefined) return null
  if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : a > b ? 1 : 0
  const sa = String(a), sb = String(b)
  return sa < sb ? -1 : sa > sb ? 1 : 0
}
function sqlReadLiterals(toks, i) {
  if (!toks[i] || toks[i].v !== '(') throw sqlError('E_VALIDATION', 'Expected ( after IN.')
  i += 1
  const vals = []
  while (i < toks.length) {
    const t = toks[i]
    if (t.v === ')') { i += 1; return [vals, i] }
    if (t.t === 'num' || t.t === 'str') vals.push(t.v)
    else if (t.t === 'id' && /^(TRUE|FALSE|NULL)$/i.test(t.v)) vals.push(t.v.toUpperCase() === 'NULL' ? null : t.v.toUpperCase() === 'TRUE')
    else throw sqlError('E_UNSUPPORTED', 'IN list only supports literal values.')
    i += 1
    if (toks[i] && toks[i].v === ',') i += 1
    else if (toks[i] && toks[i].v !== ')') throw sqlError('E_VALIDATION', 'Expected , or ) in IN list.')
  }
  throw sqlError('E_VALIDATION', 'Unterminated IN list.')
}
function sqlParseWhere(toks) {
  let i = 0
  const isKw = (t, w) => t && t.t === 'id' && String(t.v).toUpperCase() === w
  const peek = () => toks[i]
  const next = () => toks[i++]
  function primary() {
    if (peek() && peek().v === '(') { i += 1; const e = orExpr(); if (!peek() || peek().v !== ')') throw sqlError('E_VALIDATION', 'Missing ) in WHERE.'); i += 1; return e }
    const col = next()
    if (!col || col.t !== 'id' || SQL_KEYWORDS.has(String(col.v).toUpperCase())) throw sqlError('E_VALIDATION', 'WHERE condition must start with a column name.')
    if (isKw(peek(), 'IS')) {
      i += 1; let neg = false
      if (isKw(peek(), 'NOT')) { neg = true; i += 1 }
      if (!isKw(next(), 'NULL')) throw sqlError('E_VALIDATION', 'Only IS [NOT] NULL is supported.')
      return f => { const v = f[col.v]; const isn = v === null || v === undefined; return neg ? !isn : isn }
    }
    let neg = false
    if (isKw(peek(), 'NOT')) { neg = true; i += 1 }
    if (isKw(peek(), 'LIKE')) {
      i += 1; const p = next()
      if (!p || p.t !== 'str') throw sqlError('E_VALIDATION', 'LIKE needs a string pattern.')
      const re = sqlLikeToRegex(p.v)
      return f => { const v = f[col.v]; if (v === null || v === undefined) return false; const hit = re.test(String(v)); return neg ? !hit : hit }
    }
    if (isKw(peek(), 'IN')) {
      i += 1; const [vals, ni] = sqlReadLiterals(toks, i); i = ni
      return f => { const v = f[col.v]; if (v === null || v === undefined) return false; const hit = vals.some(x => sqlEq(v, x)); return neg ? !hit : hit }
    }
    if (isKw(peek(), 'BETWEEN')) {
      i += 1; const a = next(), b = next()
      if (!a || !b || (a.t !== 'num' && a.t !== 'str') || (b.t !== 'num' && b.t !== 'str')) throw sqlError('E_VALIDATION', 'BETWEEN needs two literal bounds.')
      if (!isKw(next(), 'AND')) throw sqlError('E_VALIDATION', 'BETWEEN needs AND.')
      return f => { const v = f[col.v]; if (v === null || v === undefined) return false; const l = sqlCompare(v, a.v), r = sqlCompare(v, b.v); const hit = l !== null && r !== null && l >= 0 && r <= 0; return neg ? !hit : hit }
    }
    const op = next()
    if (!op || !['=', '!=', '<>', '<', '>', '<=', '>='].includes(op.v)) throw sqlError('E_VALIDATION', 'Unsupported WHERE operator after ' + col.v + '.')
    const lit = next()
    if (!lit) throw sqlError('E_VALIDATION', 'Missing literal after operator.')
    let val
    if (lit.t === 'num' || lit.t === 'str') val = lit.v
    else if (lit.t === 'id' && /^(TRUE|FALSE|NULL)$/i.test(lit.v)) val = lit.v.toUpperCase() === 'NULL' ? null : lit.v.toUpperCase() === 'TRUE'
    else throw sqlError('E_UNSUPPORTED', 'WHERE right-hand side must be a literal (no column comparisons).')
    return f => {
      const v = f[col.v]
      if (v === null || v === undefined || val === null) return false
      if (op.v === '=') return sqlEq(v, val)
      if (op.v === '!=' || op.v === '<>') return !sqlEq(v, val)
      const c = sqlCompare(v, val)
      if (c === null) return false
      return op.v === '<' ? c < 0 : op.v === '>' ? c > 0 : op.v === '<=' ? c <= 0 : c >= 0
    }
  }
  function notExpr() { if (isKw(peek(), 'NOT')) { i += 1; const e = notExpr(); return f => !e(f) } return primary() }
  function andExpr() { let left = notExpr(); while (isKw(peek(), 'AND')) { i += 1; const right = notExpr(); const l = left; left = f => l(f) && right(f) } return left }
  function orExpr() { let left = andExpr(); while (isKw(peek(), 'OR')) { i += 1; const right = andExpr(); const l = left; left = f => l(f) || right(f) } return left }
  const fn = orExpr()
  if (i < toks.length) throw sqlError('E_UNSUPPORTED', 'Unsupported token in WHERE: ' + String(peek().v))
  return fn
}
function sqlSplitTop(toks, sep) {
  const out = []; let cur = []; let depth = 0
  for (const t of toks) {
    if (t.v === '(') depth += 1
    if (t.v === ')') depth -= 1
    if (t.v === sep && depth === 0) { out.push(cur); cur = [] } else cur.push(t)
  }
  if (cur.length) out.push(cur)
  return out
}

export function runReadOnlySql(features, sql, limitArg, offsetArg) {
  if (typeof sql !== 'string' || !sql.trim()) throw sqlError('E_VALIDATION', 'mode=sql needs a sql string (SELECT ... FROM layer ...).')
  if (sql.length > 4000) throw sqlError('E_VALIDATION', 'SQL text is limited to 4000 characters.')
  const toks = sqlTokenize(sql)
  if (!toks.length || String(toks[0].v).toUpperCase() !== 'SELECT') throw sqlError('E_UNSUPPORTED', 'Only read-only SELECT statements are allowed.')
  const fromIdx = toks.findIndex((t, k) => t.t === 'id' && String(t.v).toUpperCase() === 'FROM' && k > 0)
  if (fromIdx < 1) throw sqlError('E_VALIDATION', 'SELECT needs a FROM clause.')
  const listToks = toks.slice(1, fromIdx)
  const table = toks[fromIdx + 1]
  if (!table || table.t !== 'id') throw sqlError('E_VALIDATION', 'FROM needs a layer name/id.')
  let i = fromIdx + 2
  if (toks[i] && toks[i].t === 'id' && !SQL_KEYWORDS.has(String(toks[i].v).toUpperCase())) i += 1
  let whereFn = null, orderBy = [], limitParsed = null, offsetParsed = 0
  while (i < toks.length) {
    const t = toks[i]; const kw = String(t.v).toUpperCase()
    if (kw === 'WHERE') {
      i += 1; const start = i
      while (i < toks.length && !(toks[i].t === 'id' && ['ORDER', 'LIMIT', 'OFFSET', 'GROUP', 'HAVING', 'UNION', 'JOIN'].includes(String(toks[i].v).toUpperCase()))) i += 1
      whereFn = sqlParseWhere(toks.slice(start, i)); continue
    }
    if (kw === 'ORDER') {
      if (!toks[i + 1] || String(toks[i + 1].v).toUpperCase() !== 'BY') throw sqlError('E_VALIDATION', 'Expected ORDER BY.')
      i += 2
      while (i < toks.length && !(toks[i].t === 'id' && ['LIMIT', 'OFFSET'].includes(String(toks[i].v).toUpperCase()))) {
        const c = toks[i]
        if (!c || c.t !== 'id') throw sqlError('E_UNSUPPORTED', 'ORDER BY supports plain column names with optional ASC/DESC.')
        i += 1; let dir = 'ASC'
        if (toks[i] && toks[i].t === 'id' && ['ASC', 'DESC'].includes(String(toks[i].v).toUpperCase())) { dir = String(toks[i].v).toUpperCase(); i += 1 }
        orderBy.push([c.v, dir])
        if (toks[i] && toks[i].v === ',') i += 1
      }
      continue
    }
    if (kw === 'LIMIT') { const n = toks[i + 1]; if (!n || n.t !== 'num') throw sqlError('E_VALIDATION', 'LIMIT needs an integer.'); limitParsed = Math.trunc(n.v); i += 2; continue }
    if (kw === 'OFFSET') { const n = toks[i + 1]; if (!n || n.t !== 'num') throw sqlError('E_VALIDATION', 'OFFSET needs an integer.'); offsetParsed = Math.max(0, Math.trunc(n.v)); i += 2; continue }
    throw sqlError('E_UNSUPPORTED', 'Unsupported SQL clause near: ' + String(t.v) + ' (supported: SELECT, FROM, WHERE, ORDER BY, LIMIT, OFFSET; single layer; no JOIN/GROUP BY/subqueries).')
  }
  const maxLimit = 50
  const limitWanted = limitParsed === null ? (limitArg ?? 20) : limitParsed
  const limit = Math.max(1, Math.min(maxLimit, Math.trunc(limitWanted)))
  const offset = Math.max(0, Math.min(1000000, Math.trunc(offsetArg ?? offsetParsed)))
  const items = sqlSplitTop(listToks, ',')
  const cols = new Set()
  for (const f of features) { const p = f && f.properties && typeof f.properties === 'object' ? f.properties : {}; for (const k of Object.keys(p)) cols.add(k) }
  const allCols = [...cols].slice(0, 80)
  const projections = []
  let aggregate = null, star = false
  for (const raw of items) {
    const it = raw.filter(t => !(t.t === 'id' && String(t.v).toUpperCase() === 'DISTINCT'))
    if (!it.length) throw sqlError('E_VALIDATION', 'Empty SELECT item.')
    if (it.length === 1 && it[0].v === '*') { star = true; continue }
    if (it.length >= 2 && it[0].t === 'id' && it[1].v === '(') {
      const fn = String(it[0].v).toUpperCase()
      if (!SQL_AGG.has(fn)) throw sqlError('E_UNSUPPORTED', 'Unsupported function ' + fn + ' (allowed: COUNT, SUM, AVG, MIN, MAX).')
      const close = it.findIndex(t => t.v === ')')
      if (close < 0) throw sqlError('E_VALIDATION', 'Unclosed aggregate call.')
      const inner = it.slice(2, close)
      if (inner.length !== 1 || (inner[0].v !== '*' && inner[0].t !== 'id')) throw sqlError('E_UNSUPPORTED', 'Aggregate argument must be a column or *.')
      let alias = fn.toLowerCase()
      const tail = it.slice(close + 1)
      if (tail.length > 2) throw sqlError('E_UNSUPPORTED', 'Unexpected tokens after aggregate expression.')
      if (tail[0] && String(tail[0].v).toUpperCase() === 'AS' && tail[1]) alias = String(tail[1].v)
      else if (tail[0] && tail[0].t === 'id') alias = String(tail[0].v)
      const arg = inner[0].v === '*' ? '*' : inner[0].v
      if (arg !== '*' && !cols.has(arg)) throw sqlError('E_VALIDATION', 'Unknown column ' + arg + '. Available: ' + allCols.join(', '))
      if (aggregate) throw sqlError('E_UNSUPPORTED', 'Only one aggregate per SELECT (no GROUP BY or mixed aggregates).')
      aggregate = { fn, arg, alias }; continue
    }
    if (it[0].t !== 'id' || SQL_KEYWORDS.has(String(it[0].v).toUpperCase())) throw sqlError('E_UNSUPPORTED', 'SELECT list supports plain column names, * or a single aggregate.')
    const name = String(it[0].v)
    if (!cols.has(name)) throw sqlError('E_VALIDATION', 'Unknown column ' + name + '. Available: ' + allCols.join(', '))
    let alias = name
    if (it[1] && String(it[1].v).toUpperCase() === 'AS' && it[2]) alias = String(it[2].v)
    else if (it[1] && it[1].t === 'id' && !SQL_KEYWORDS.has(String(it[1].v).toUpperCase())) alias = String(it[1].v)
    if (it.length > 3) throw sqlError('E_UNSUPPORTED', 'Unexpected tokens in SELECT item ' + name + '.')
    projections.push([name, alias])
  }
  if (star && aggregate) throw sqlError('E_UNSUPPORTED', 'SELECT * cannot be mixed with aggregates.')
  if (!items.length) throw sqlError('E_VALIDATION', 'Empty SELECT list.')
  if (star) for (const c of allCols) projections.push([c, c])
  if (!projections.length && !aggregate) throw sqlError('E_VALIDATION', 'Empty SELECT list.')
  const rows = features.map(f => (f && f.properties && typeof f.properties === 'object' ? f.properties : {}))
  const matched = whereFn ? rows.filter(whereFn) : rows.slice()
  if (aggregate) {
    let value = null
    if (aggregate.fn === 'COUNT') value = aggregate.arg === '*' ? matched.length : matched.filter(p => p[aggregate.arg] !== null && p[aggregate.arg] !== undefined).length
    else {
      const nums = matched.map(p => p[aggregate.arg]).filter(v => v !== null && v !== undefined && !(typeof v === 'number' && Number.isNaN(v)))
      if (aggregate.fn === 'SUM' || aggregate.fn === 'AVG') {
        const ns = nums.filter(v => typeof v === 'number').length ? nums.filter(v => typeof v === 'number') : nums.map(Number).filter(n => Number.isFinite(n))
        value = ns.length ? (aggregate.fn === 'AVG' ? Number((ns.reduce((a, b) => a + b, 0) / ns.length).toFixed(6)) : Number(ns.reduce((a, b) => a + b, 0).toFixed(6))) : null
      } else if (aggregate.fn === 'MIN') value = nums.length ? nums.reduce((a, b) => (sqlCompare(a, b) <= 0 ? a : b)) : null
      else if (aggregate.fn === 'MAX') value = nums.length ? nums.reduce((a, b) => (sqlCompare(a, b) >= 0 ? a : b)) : null
    }
    const outRow = {}; outRow[aggregate.alias] = value
    return { columns: [aggregate.alias], rows: [outRow], rowCount: 1, matchedCount: matched.length, limit, offset: 0, hasMore: false, totalFeatures: features.length, aggregate: aggregate.fn, note: 'Single aggregate over all matched rows; LIMIT/OFFSET do not apply to aggregates. ' }
  }
  if (orderBy.length) for (const [c] of orderBy) if (!cols.has(c)) throw sqlError('E_VALIDATION', 'Unknown ORDER BY column ' + c + '.')
  if (orderBy.length) matched.sort((a, b) => {
    for (const [c, dir] of orderBy) {
      const av = a[c], bv = b[c]
      if ((av === null || av === undefined) && (bv === null || bv === undefined)) continue
      if (av === null || av === undefined) return 1
      if (bv === null || bv === undefined) return -1
      const cc = sqlCompare(av, bv)
      if (cc !== 0) return dir === 'DESC' ? -cc : cc
    }
    return 0
  })
  const page = matched.slice(offset, offset + limit).map(p => { const o = {}; for (const [c, a] of projections) { const v = p[c]; o[a] = v === undefined ? null : v } return o })
  return { columns: projections.map(x => x[1]), rows: page, rowCount: page.length, matchedCount: matched.length, limit, offset, hasMore: offset + page.length < matched.length, totalFeatures: features.length, note: 'Read-only SQL subset over one layer: SELECT list, WHERE (= != <> < > <= >= LIKE IN BETWEEN IS NULL, AND/OR/NOT, parentheses), ORDER BY, LIMIT (max 50), OFFSET; one aggregate (COUNT/SUM/AVG/MIN/MAX). No JOIN, GROUP BY, subqueries or writes. Values are returned as stored. Paging: repeat with OFFSET += LIMIT; hasMore tells whether more rows match.' }
}
