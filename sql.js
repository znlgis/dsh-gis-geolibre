// Restricted, read-only SQL subset over GeoJSON layer properties.
// Supports: SELECT list with expressions, FROM one table, INNER/LEFT JOIN ... ON,
// WHERE, GROUP BY, HAVING, ORDER BY, LIMIT/OFFSET, DISTINCT, aggregates
// COUNT/SUM/AVG/MIN/MAX and scalar functions LOWER/UPPER/LENGTH/ROUND/ABS/COALESCE.
// No eval, no writes, no subqueries.

function sqlError(code, message) { return Object.assign(new Error(message), { code }) }

const SQL_AGG = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX'])
const SQL_SCALAR = new Set(['LOWER', 'UPPER', 'LENGTH', 'ROUND', 'ABS', 'COALESCE'])
const SQL_KEYWORDS = new Set(['SELECT', 'DISTINCT', 'FROM', 'WHERE', 'GROUP', 'BY', 'HAVING', 'ORDER', 'LIMIT', 'OFFSET', 'ASC', 'DESC', 'AND', 'OR', 'NOT', 'IS', 'NULL', 'LIKE', 'IN', 'BETWEEN', 'AS', 'JOIN', 'INNER', 'LEFT', 'OUTER', 'ON', 'TRUE', 'FALSE'])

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
      tokens.push({ t: 'id', v: text.slice(i + 1, end), q: true }); i = end + 1; continue
    }
    const rest = text.slice(i)
    let m = rest.match(/^\d+(?:\.\d+)?(?![\w])/)
    if (m) { tokens.push({ t: 'num', v: Number(m[0]) }); i += m[0].length; continue }
    m = rest.match(/^[A-Za-z_][A-Za-z0-9_]*/)
    if (m) { tokens.push({ t: 'id', v: m[0] }); i += m[0].length; continue }
    m = rest.match(/^(<=|>=|<>|!=|[-+*/%<>=(),.])/)
    if (m) { tokens.push({ t: 'op', v: m[0] }); i += m[0].length; continue }
    throw sqlError('E_VALIDATION', 'Unexpected SQL token at position ' + i + ': ' + JSON.stringify(rest.slice(0, 20)))
  }
  return tokens
}

// Linear-time (prefix + greedy backtracking) LIKE: the old RegExp translation
// turned every % into .* and allowed catastrophic backtracking on
// 'a%a%a%a%b' against long property values, blocking the whole Host process.
function sqlLikeMatch(value, pattern) {
  const s = String(value).toLowerCase(), p = String(pattern).toLowerCase()
  let si = 0, pi = 0, star = -1, mark = 0
  while (si < s.length) {
    if (pi < p.length && (p[pi] === '_' || p[pi] === s[si])) { si += 1; pi += 1 }
    else if (pi < p.length && p[pi] === '%') { star = pi++; mark = si }
    else if (star >= 0) { pi = star + 1; si = ++mark }
    else return false
  }
  while (pi < p.length && p[pi] === '%') pi += 1
  return pi === p.length
}
function sqlEq(a, b) {
  if (a === null || a === undefined || b === null) return false
  if (typeof a === 'number' && typeof b === 'number') return a === b
  if (typeof a === 'boolean' || typeof b === 'boolean') return Boolean(a) === Boolean(b)
  return String(a) === String(b) || ((typeof a === 'number' || typeof b === 'number') && Number(a) === Number(b))
}
function sqlCompare(a, b) {
  if (a === null || a === undefined || b === null || b === undefined) return null
  if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : a > b ? 1 : 0
  const sa = String(a), sb = String(b)
  return sa < sb ? -1 : sa > sb ? 1 : 0
}
function sqlTruthy(v) { return !(v === null || v === undefined || v === false || v === 0 || v === '') }
function sqlLogical(v) { return v === null || v === undefined ? null : sqlTruthy(v) }
function sqlAnd(a, b) { return a === false || b === false ? false : (a === null || b === null ? null : true) }
function sqlOr(a, b) { return a === true || b === true ? true : (a === null || b === null ? null : false) }
function sqlNum(v) { if (typeof v === 'number') return v; if (v === null || v === undefined || v === '' || typeof v === 'boolean') return null; const n = Number(v); return Number.isFinite(n) ? n : null }

class SqlParser {
  constructor(toks) { this.toks = toks; this.i = 0; this.depth = 0 }
  peek(n) { return this.toks[this.i + (n || 0)] }
  next() { return this.toks[this.i++] }
  isKw(w, n) { const t = this.peek(n || 0); return !!t && t.t === 'id' && String(t.v).toUpperCase() === w }
  acceptKw(w) { if (this.isKw(w)) { this.i += 1; return true } return false }
  expectKw(w) { if (!this.acceptKw(w)) throw sqlError('E_VALIDATION', 'Expected ' + w + ' near ' + (this.peek() ? String(this.peek().v) : 'end of SQL')) }
  isOp(v, n) { const t = this.peek(n || 0); return !!t && t.t === 'op' && t.v === v }
  acceptOp(v) { if (this.isOp(v)) { this.i += 1; return true } return false }
  expectOp(v) { if (!this.acceptOp(v)) throw sqlError('E_VALIDATION', 'Expected ' + v + ' near ' + (this.peek() ? String(this.peek().v) : 'end of SQL')) }
  expectId() { const t = this.next(); if (!t || t.t !== 'id') throw sqlError('E_VALIDATION', 'Expected an identifier near ' + (t ? String(t.v) : 'end of SQL')); return String(t.v) }
  atEnd() { return this.i >= this.toks.length }

  parseExpr() { return this.parseOr() }
  parseOr() { let l = this.parseAnd(); while (this.acceptKw('OR')) l = { k: 'logic', op: 'OR', l, r: this.parseAnd() }; return l }
  parseAnd() { let l = this.parseNot(); while (this.acceptKw('AND')) l = { k: 'logic', op: 'AND', l, r: this.parseNot() }; return l }
  enter() { this.depth += 1; if (this.depth > 64) throw sqlError('E_VALIDATION', 'SQL expression is nested too deeply (limit 64).') }
  leave() { this.depth -= 1 }
  parseNot() { if (this.acceptKw('NOT')) { this.enter(); try { return { k: 'not', e: this.parseNot() } } finally { this.leave() } } return this.parseCmp() }
  parseCmp() {
    const l = this.parseAdd()
    if (this.acceptKw('IS')) { const neg = this.acceptKw('NOT'); this.expectKw('NULL'); return { k: 'isnull', e: l, neg } }
    let neg = false
    if (this.isKw('NOT') && (this.isKw('LIKE', 1) || this.isKw('IN', 1) || this.isKw('BETWEEN', 1))) { this.i += 1; neg = true }
    if (this.acceptKw('LIKE')) return { k: 'like', e: l, pattern: this.parseAdd(), neg }
    if (this.acceptKw('IN')) {
      this.expectOp('('); const vals = []
      if (!this.isOp(')')) { do { vals.push(this.parseExpr()) } while (this.acceptOp(',')) }
      this.expectOp(')'); return { k: 'in', e: l, vals, neg }
    }
    if (this.acceptKw('BETWEEN')) { const a = this.parseAdd(); this.expectKw('AND'); const b = this.parseAdd(); return { k: 'between', e: l, a, b, neg } }
    const ops = ['=', '!=', '<>', '<', '>', '<=', '>=']
    if (this.peek() && this.peek().t === 'op' && ops.includes(this.peek().v)) { const op = this.next().v; return { k: 'cmp', op, l, r: this.parseAdd() } }
    return l
  }
  parseAdd() { let l = this.parseMul(); for (;;) { if (this.acceptOp('+')) l = { k: 'arith', op: '+', l, r: this.parseMul() }; else if (this.acceptOp('-')) l = { k: 'arith', op: '-', l, r: this.parseMul() }; else break } return l }
  parseMul() { let l = this.parseUnary(); for (;;) { if (this.acceptOp('*')) l = { k: 'arith', op: '*', l, r: this.parseUnary() }; else if (this.acceptOp('/')) l = { k: 'arith', op: '/', l, r: this.parseUnary() }; else if (this.acceptOp('%')) l = { k: 'arith', op: '%', l, r: this.parseUnary() }; else break } return l }
  parseUnary() { if (this.acceptOp('-')) { this.enter(); try { return { k: 'neg', e: this.parseUnary() } } finally { this.leave() } } if (this.acceptOp('+')) { this.enter(); try { return this.parseUnary() } finally { this.leave() } } return this.parsePrimary() }
  parsePrimary() {
    const t = this.peek()
    if (!t) throw sqlError('E_VALIDATION', 'Unexpected end of SQL expression.')
    if (t.t === 'op' && t.v === '(') { this.i += 1; this.enter(); try { const e = this.parseExpr(); this.expectOp(')'); return e } finally { this.leave() } }
    if (t.t === 'num') { this.i += 1; return { k: 'lit', v: t.v } }
    if (t.t === 'str') { this.i += 1; return { k: 'lit', v: t.v } }
    if (t.t === 'id') {
      const up = String(t.v).toUpperCase()
      if (!t.q && up === 'NULL') { this.i += 1; return { k: 'lit', v: null } }
      if (!t.q && (up === 'TRUE' || up === 'FALSE')) { this.i += 1; return { k: 'lit', v: up === 'TRUE' } }
      if (this.isOp('(', 1)) {
        this.i += 2
        const fn = up
        if (!SQL_AGG.has(fn) && !SQL_SCALAR.has(fn)) throw sqlError('E_UNSUPPORTED', 'Unsupported function ' + fn + ' (aggregates: COUNT/SUM/AVG/MIN/MAX; scalar: LOWER/UPPER/LENGTH/ROUND/ABS/COALESCE).')
        const distinct = this.acceptKw('DISTINCT')
        let star = false; const args = []
        if (this.isOp('*')) { this.i += 1; star = true }
        else if (!this.isOp(')')) { do { args.push(this.parseExpr()) } while (this.acceptOp(',')) }
        this.expectOp(')')
        if (SQL_AGG.has(fn)) {
          if (star && fn !== 'COUNT') throw sqlError('E_UNSUPPORTED', 'Only COUNT(*) accepts *.')
          if (star && distinct) throw sqlError('E_UNSUPPORTED', 'COUNT(DISTINCT *) is not supported.')
          if (!star && args.length !== 1) throw sqlError('E_VALIDATION', fn + ' takes exactly one argument.')
        } else if (star || args.length === 0) throw sqlError('E_VALIDATION', fn + ' needs arguments.')
        return { k: 'call', fn, args, distinct, star }
      }
      this.i += 1
      if (this.acceptOp('.')) return { k: 'col', table: String(t.v), name: this.expectId() }
      return { k: 'col', name: String(t.v) }
    }
    throw sqlError('E_VALIDATION', 'Unexpected token ' + String(t.v) + ' in expression.')
  }
}

function exprName(node, idx) {
  if (!node) return 'column'
  if (node.k === 'col') return node.table ? node.table + '.' + node.name : node.name
  if (node.k === 'call') return node.fn.toLowerCase()
  return 'column_' + (idx + 1)
}

function collectCols(node, out) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) { for (const x of node) collectCols(x, out); return }
  if (node.k === 'col') { out.push(node); return }
  for (const k of Object.keys(node)) { if (k === 'k' || k === 'v' || k === 'op' || k === 'fn' || k === 'name' || k === 'table') continue; const v = node[k]; if (v && typeof v === 'object') collectCols(v, out) }
}
function hasAgg(node) {
  if (!node || typeof node !== 'object') return false
  if (Array.isArray(node)) return node.some(hasAgg)
  if (node.k === 'call' && SQL_AGG.has(node.fn)) return true
  for (const k of Object.keys(node)) { if (k === 'k') continue; if (hasAgg(node[k])) return true }
  return false
}

function evalExpr(node, row, groupRows) {
  switch (node.k) {
    case 'lit': return node.v
    case 'col': {
      let key = node.table ? node.table + '.' + node.name : node.name
      if (Object.prototype.hasOwnProperty.call(row, key)) return row[key]
      const lk = key.toLowerCase()
      for (const k of Object.keys(row)) if (k.toLowerCase() === lk) return row[k]
      if (node.table) { const any = Object.keys(row).some(k => k.toLowerCase() === lk); if (!any) return null }
      return null
    }
    case 'neg': { const v = sqlNum(evalExpr(node.e, row, groupRows)); return v === null ? null : -v }
    case 'arith': {
      const a = sqlNum(evalExpr(node.l, row, groupRows)), b = sqlNum(evalExpr(node.r, row, groupRows))
      if (a === null || b === null) return null
      if (node.op === '+') return a + b
      if (node.op === '-') return a - b
      if (node.op === '*') return a * b
      if (node.op === '/') return b === 0 ? null : a / b
      return b === 0 ? null : a % b
    }
    case 'cmp': {
      const a = evalExpr(node.l, row, groupRows), b = evalExpr(node.r, row, groupRows)
      if (a === null || a === undefined || b === null || b === undefined) return null
      if (node.op === '=') return sqlEq(a, b)
      if (node.op === '!=' || node.op === '<>') return !sqlEq(a, b)
      const c = sqlCompare(a, b); if (c === null) return null
      return node.op === '<' ? c < 0 : node.op === '>' ? c > 0 : node.op === '<=' ? c <= 0 : c >= 0
    }
    case 'logic': {
      // Three-valued logic: NULL means UNKNOWN, not FALSE.
      const a = sqlLogical(evalExpr(node.l, row, groupRows))
      const b = sqlLogical(evalExpr(node.r, row, groupRows))
      return node.op === 'AND' ? sqlAnd(a, b) : sqlOr(a, b)
    }
    case 'not': {
      const v = sqlLogical(evalExpr(node.e, row, groupRows))
      return v === null ? null : !v
    }
    case 'isnull': { const v = evalExpr(node.e, row, groupRows); const isn = v === null || v === undefined; return node.neg ? !isn : isn }
    case 'like': {
      const v = evalExpr(node.e, row, groupRows); if (v === null || v === undefined) return null
      const p = evalExpr(node.pattern, row, groupRows); if (p === null || p === undefined) return null
      const hit = sqlLikeMatch(String(v), String(p)); return node.neg ? !hit : hit
    }
    case 'in': {
      const v = evalExpr(node.e, row, groupRows); if (v === null || v === undefined) return null
      let hit = false
      let sawNull = false
      for (const x of node.vals) { const vv = evalExpr(x, row, groupRows); if (vv === null || vv === undefined) { sawNull = true; continue } if (sqlEq(v, vv)) { hit = true; break } }
      if (!hit && sawNull) return null
      return node.neg ? !hit : hit
    }
    case 'between': {
      const v = evalExpr(node.e, row, groupRows); if (v === null || v === undefined) return null
      const a = evalExpr(node.a, row, groupRows), b = evalExpr(node.b, row, groupRows)
      const l = sqlCompare(v, a), r = sqlCompare(v, b)
      if (l === null || r === null) return null
      const hit = l !== null && r !== null && l >= 0 && r <= 0
      return node.neg ? !hit : hit
    }
    case 'call': {
      if (SQL_AGG.has(node.fn)) {
        if (!groupRows) throw sqlError('E_VALIDATION', 'Aggregate ' + node.fn + ' needs a grouped query.')
        return evalAgg(node, groupRows)
      }
      const args = node.args.map(a => evalExpr(a, row, groupRows))
      if (node.fn === 'LOWER') return args[0] === null || args[0] === undefined ? null : String(args[0]).toLowerCase()
      if (node.fn === 'UPPER') return args[0] === null || args[0] === undefined ? null : String(args[0]).toUpperCase()
      if (node.fn === 'LENGTH') return args[0] === null || args[0] === undefined ? null : String(args[0]).length
      if (node.fn === 'ROUND') { const n = sqlNum(args[0]); if (n === null) return null; const d = args[1] === undefined ? 0 : sqlNum(args[1]); return d === null ? null : Number(n.toFixed(Math.max(0, Math.min(6, Math.trunc(d))))) }
      if (node.fn === 'ABS') { const n = sqlNum(args[0]); return n === null ? null : Math.abs(n) }
      if (node.fn === 'COALESCE') { for (const a of args) if (a !== null && a !== undefined) return a; return null }
      throw sqlError('E_UNSUPPORTED', 'Unsupported function ' + node.fn)
    }
    default: throw sqlError('E_UNSUPPORTED', 'Unsupported expression node ' + node.k)
  }
}

function evalAgg(node, rows) {
  const fn = node.fn
  const vals = node.star ? null : rows.map(r => evalExpr(node.args[0], r, null))
  if (fn === 'COUNT') {
    if (node.star) return rows.length
    const present = vals.filter(v => v !== null && v !== undefined)
    if (node.distinct) { const s = new Set(present.map(v => (typeof v === 'object' ? JSON.stringify(v) : typeof v + ':' + String(v)))); return s.size }
    return present.length
  }
  let arr = vals.filter(v => v !== null && v !== undefined)
  if (node.distinct) { const seen = new Set(); arr = arr.filter(v => { const k = JSON.stringify(v); if (seen.has(k)) return false; seen.add(k); return true }) }
  if (fn === 'SUM' || fn === 'AVG') {
    const ns = arr.map(sqlNum).filter(n => n !== null)
    if (!ns.length) return null
    const total = ns.reduce((a, b) => a + b, 0)
    return fn === 'AVG' ? Number((total / ns.length).toFixed(6)) : Number(total.toFixed(6))
  }
  if (fn === 'MIN') return arr.length ? arr.reduce((a, b) => (sqlCompare(a, b) <= 0 ? a : b)) : null
  if (fn === 'MAX') return arr.length ? arr.reduce((a, b) => (sqlCompare(a, b) >= 0 ? a : b)) : null
  throw sqlError('E_UNSUPPORTED', 'Unsupported aggregate ' + fn)
}

function validateRefs(nodes, schemaCols, qualified, aliases, ambiguous = new Set()) {
  const refs = []
  for (const n of nodes) collectCols(n, refs)
  for (const ref of refs) {
    if (ref.table) {
      const q = (ref.table + '.' + ref.name).toLowerCase()
      if (!qualified.has(q)) throw sqlError('E_VALIDATION', 'Unknown column ' + ref.table + '.' + ref.name + '.')
    } else {
      const nm = String(ref.name).toLowerCase()
      if (!schemaCols.has(nm) && !aliases.has(nm)) throw sqlError('E_VALIDATION', 'Unknown column ' + ref.name + '. Available: ' + [...schemaCols].join(', '))
      if (ambiguous.has(nm)) throw sqlError('E_VALIDATION', 'Ambiguous column ' + ref.name + '. Qualify it with a table alias.')
    }
  }
}

function tableColumns(rows) {
  const s = new Set()
  for (const r of rows) for (const k of Object.keys(r)) s.add(k)
  return [...s]
}

export function runReadOnlySql(tables, sql, limitArg, offsetArg) {
  // Back-compat: an array means a single unnamed table of property rows.
  if (Array.isArray(tables) && !tables.some(t => t && Array.isArray(t.rows))) tables = [{ id: 'data', name: 'data', rows: tables.map(f => (f && f.properties && typeof f.properties === 'object' ? f.properties : {})) }]
  if (typeof sql !== 'string' || !sql.trim()) throw sqlError('E_VALIDATION', 'mode=sql needs a sql string (SELECT ... FROM layer ...).')
  if (sql.length > 8000) throw sqlError('E_VALIDATION', 'SQL text is limited to 8000 characters.')
  const toks = sqlTokenize(sql)
  const p = new SqlParser(toks)
  if (!p.isKw('SELECT')) throw sqlError('E_UNSUPPORTED', 'Only read-only SELECT statements are allowed.')
  p.i += 1
  const distinct = p.acceptKw('DISTINCT')
  const rawItems = []
  for (;;) {
    if (p.isOp('*')) { p.i += 1; rawItems.push({ star: true }) }
    else if (p.peek() && p.peek().t === 'id' && p.isOp('.', 1) && p.peek(2) && p.peek(2).v === '*') { const al = String(p.next().v); p.i += 2; rawItems.push({ starAlias: al }) }
    else {
      const expr = p.parseExpr()
      let alias = null
      if (p.acceptKw('AS')) alias = p.expectId()
      else { const t = p.peek(); if (t && t.t === 'id' && !SQL_KEYWORDS.has(String(t.v).toUpperCase())) { alias = String(t.v); p.i += 1 } }
      rawItems.push({ expr, alias })
    }
    if (p.acceptOp(',')) continue
    break
  }
  if (!rawItems.length) throw sqlError('E_VALIDATION', 'Empty SELECT list.')
  p.expectKw('FROM')

  function parseTableRef() {
    const name = p.expectId()
    let alias = name
    const t = p.peek()
    if (t && t.t === 'id' && !SQL_KEYWORDS.has(String(t.v).toUpperCase())) { alias = String(t.v); p.i += 1 }
    return { name, alias }
  }
  const refs = [parseTableRef()]
  const joins = []
  while (p.isKw('JOIN') || p.isKw('INNER') || p.isKw('LEFT')) {
    let kind = 'INNER'
    if (p.acceptKw('LEFT')) { p.acceptKw('OUTER'); p.expectKw('JOIN'); kind = 'LEFT' }
    else { p.acceptKw('INNER'); p.expectKw('JOIN') }
    const tr = parseTableRef()
    p.expectKw('ON')
    const on = p.parseExpr()
    joins.push({ kind, table: tr, on })
  }
  let where = null
  if (p.acceptKw('WHERE')) where = p.parseExpr()
  const groupBy = []
  if (p.acceptKw('GROUP')) { p.expectKw('BY'); do { groupBy.push(p.parseExpr()) } while (p.acceptOp(',')) }
  let having = null
  if (p.acceptKw('HAVING')) having = p.parseExpr()
  const orderBy = []
  if (p.acceptKw('ORDER')) { p.expectKw('BY'); do { const e = p.parseExpr(); let dir = 'ASC'; if (p.acceptKw('ASC')) dir = 'ASC'; else if (p.acceptKw('DESC')) dir = 'DESC'; orderBy.push({ e, dir }) } while (p.acceptOp(',')) }
  let limitParsed = null, offsetParsed = 0
  if (p.acceptKw('LIMIT')) { const t = p.next(); if (!t || t.t !== 'num') throw sqlError('E_VALIDATION', 'LIMIT needs an integer.'); limitParsed = Math.trunc(t.v) }
  if (p.acceptKw('OFFSET')) { const t = p.next(); if (!t || t.t !== 'num') throw sqlError('E_VALIDATION', 'OFFSET needs an integer.'); offsetParsed = Math.max(0, Math.trunc(t.v)) }
  if (!p.atEnd()) throw sqlError('E_UNSUPPORTED', 'Unsupported SQL near: ' + String(p.peek().v) + ' (supported: SELECT ... FROM ... JOIN ON ... WHERE ... GROUP BY ... HAVING ... ORDER BY ... LIMIT ... OFFSET ...; no subqueries)')

  const limit = Math.max(1, Math.min(50, Math.trunc(limitArg ?? limitParsed ?? 20)))
  const offset = Math.max(0, Math.min(1000000, Math.trunc(offsetArg ?? offsetParsed)))

  // resolve tables by layer id or name (case-insensitive)
  function resolveTable(name) {
    const want = String(name).toLowerCase()
    for (const t of tables) {
      if ((t.id && String(t.id).toLowerCase() === want) || (t.name && String(t.name).toLowerCase() === want)) return t
    }
    throw sqlError('E_VALIDATION', 'Unknown table ' + name + '. Available: ' + tables.map(t => t.id).join(', '))
  }
  const allRefs = [...refs, ...joins.map(j => j.table)]
  const resolved = allRefs.map(rf => {
    const t = resolveTable(rf.name)
    const rawRows = Array.isArray(t.rows) ? t.rows : []
    return { alias: rf.alias, cols: tableColumns(rawRows), rows: rawRows }
  })
  const base = resolved[0]
  // A bare column name present in more than one joined source is ambiguous;
  // only unique names are exposed unqualified. Left-side values win on merge
  // so a LEFT JOIN's NULL right side never masks a real left column.
  const lowerCols = resolved.map(r => new Set(r.cols.map(c => String(c).toLowerCase())))
  function columnOwners(lowerName, upto) { let n = 0; for (let k = 0; k <= upto; k++) if (lowerCols[k].has(lowerName)) n += 1; return n }
  function allOwners(lowerName) { return columnOwners(lowerName, resolved.length - 1) }
  function qualify(alias, props, owners) {
    const o = {}
    for (const [k, v] of Object.entries(props)) { if (owners(k.toLowerCase()) === 1) o[k] = v; o[alias + '.' + k] = v }
    return o
  }
  let joined = base.rows.map(r => qualify(base.alias, r, allOwners))
  for (let ji = 0; ji < joins.length; ji++) {
    const j = joins[ji], right = resolved[ji + 1]
    if (joined.length * right.rows.length > 2000000) throw sqlError('E_TOO_LARGE', 'JOIN would evaluate ' + (joined.length * right.rows.length) + ' row pairs (limit 2,000,000). Add a WHERE filter or use a smaller layer.')
    const next = []
    for (const lr of joined) {
      let any = false
      for (const rr of right.rows) {
        const merged = Object.assign({}, lr, qualify(right.alias, rr, allOwners))
        if (sqlTruthy(evalExpr(j.on, merged, null))) { next.push(merged); any = true }
      }
      if (!any && j.kind === 'LEFT') next.push(Object.assign({}, lr, qualify(right.alias, nullRight(right.cols), allOwners)))
    }
    joined = next
  }
  const schemaCols = new Set()
  const qualified = new Set()
  for (const r of resolved) for (const c of r.cols) { schemaCols.add(String(c).toLowerCase()); qualified.add((r.alias + '.' + c).toLowerCase()) }
  function nullRight(cols) { const o = {}; for (const c of cols) o[c] = null; return o }

  const filtered = where ? joined.filter(r => sqlTruthy(evalExpr(where, r, null))) : joined

  // expand items (star etc.)
  const items = []
  rawItems.forEach((it, idx) => {
    if (it.star) { for (const r of resolved) for (const c of r.cols) items.push({ expr: { k: 'col', name: c }, alias: c }); return }
    if (it.starAlias) {
      const rr = resolved.find(x => x.alias.toLowerCase() === String(it.starAlias).toLowerCase())
      if (!rr) throw sqlError('E_VALIDATION', 'Unknown table alias ' + it.starAlias)
      for (const c of rr.cols) items.push({ expr: { k: 'col', table: rr.alias, name: c }, alias: c })
      return
    }
    const alias = it.alias || exprName(it.expr, idx)
    items.push({ expr: it.expr, alias })
  })
  const columns = items.map(x => x.alias)
  const aliases = new Set(columns.map(c => String(c).toLowerCase()))
  // Output aliases are only addressable in ORDER BY (documented subset);
  // SELECT/WHERE/GROUP BY/HAVING must reference real source columns.
  const ambiguous = new Set([...schemaCols].filter(c => allOwners(c) > 1))
  validateRefs([...items.map(i => i.expr), where, having, ...groupBy].filter(Boolean), schemaCols, qualified, new Set(), ambiguous)
  validateRefs(orderBy.map(o => o.e).filter(Boolean), schemaCols, qualified, aliases, ambiguous)
  // JOIN ... ON may reference qualified or bare columns of any table joined so far.
  for (let ji = 0; ji < joins.length; ji++) {
    const jSchema = new Set(), jQualified = new Set()
    for (let ri = 0; ri <= ji + 1; ri++) {
      for (const c of resolved[ri].cols) {
        jSchema.add(String(c).toLowerCase())
        jQualified.add((resolved[ri].alias + '.' + c).toLowerCase())
      }
    }
    const jAmbiguous = new Set([...jSchema].filter(c => columnOwners(c, ji + 1) > 1))
    validateRefs([joins[ji].on], jSchema, jQualified, new Set(), jAmbiguous)
  }

  const aggregate = items.some(i => hasAgg(i.expr)) || groupBy.length > 0 || having != null || orderBy.some(o => hasAgg(o.e))

  function projectRow(rep, groupRows) {
    const out = {}
    for (let i = 0; i < items.length; i++) out[items[i].alias] = evalExpr(items[i].expr, rep, groupRows)
    return out
  }

  let resultRows
  if (aggregate) {
    const groups = new Map()
    if (groupBy.length) {
      for (const r of filtered) {
        const key = JSON.stringify(groupBy.map(g => evalExpr(g, r, null)))
        let g = groups.get(key)
        if (!g) { g = { first: r, rows: [], key }; groups.set(key, g) }
        g.rows.push(r)
      }
    } else {
      groups.set('__all__', { first: filtered[0] || {}, rows: filtered, key: '' })
    }
    const outs = []
    for (const g of groups.values()) {
      if (having && !sqlTruthy(evalExpr(having, g.first, g.rows))) continue
      outs.push({ out: projectRow(g.first, g.rows), rows: g.rows, first: g.first })
    }
    for (const o of outs) o.order = orderBy.map(od => {
      if (od.e.k === 'col' && !od.e.table && aliases.has(String(od.e.name).toLowerCase())) {
        const key = columns.find(c => c.toLowerCase() === String(od.e.name).toLowerCase())
        if (key !== undefined && Object.prototype.hasOwnProperty.call(o.out, key)) return o.out[key]
      }
      return evalExpr(od.e, o.first, o.rows)
    })
    outs.sort((a, b) => compareOrder(a.order, b.order, orderBy))
    const deduped = distinct ? dedupe(outs) : outs
    resultRows = deduped.map(o => o.out)
    return finish(resultRows, filtered.length, limit, offset, { columns, aggregate: true, groupCount: groups.size, totalFeatures: tables.reduce((n, t) => n + (t.rows ? t.rows.length : 0), 0) })
  }

  const outs = filtered.map(r => ({ out: projectRow(r, null), rows: null, first: r }))
  for (const o of outs) o.order = orderBy.map(od => (od.e.k === 'col' && !od.e.table && aliases.has(String(od.e.name).toLowerCase()) ? o.out[columns.find(c => c.toLowerCase() === String(od.e.name).toLowerCase())] : evalExpr(od.e, o.first, null)))
  outs.sort((a, b) => compareOrder(a.order, b.order, orderBy))
  const deduped = distinct ? dedupe(outs) : outs
  resultRows = deduped.map(o => o.out)
  return finish(resultRows, filtered.length, limit, offset, { columns, aggregate: false, totalFeatures: tables.reduce((n, t) => n + (t.rows ? t.rows.length : 0), 0) })
}

function dedupe(outs) {
  const seen = new Set(), kept = []
  for (const o of outs) { const k = JSON.stringify(o.out); if (seen.has(k)) continue; seen.add(k); kept.push(o) }
  return kept
}
function compareOrder(a, b, orderBy) {
  for (let i = 0; i < orderBy.length; i++) {
    const av = a[i], bv = b[i]
    if ((av === null || av === undefined) && (bv === null || bv === undefined)) continue
    if (av === null || av === undefined) return 1
    if (bv === null || bv === undefined) return -1
    const c = sqlCompare(av, bv)
    if (c !== 0) return orderBy[i].dir === 'DESC' ? -c : c
  }
  return 0
}
function finish(rows, matchedCount, limit, offset, extra) {
  const page = rows.slice(offset, offset + limit)
  return Object.assign({ columns: extra.columns, rows: page, rowCount: page.length, matchedCount, limit, offset, hasMore: offset + page.length < rows.length, totalFeatures: extra.totalFeatures, aggregate: extra.aggregate, ...(extra.groupCount !== undefined ? { groupCount: extra.groupCount } : {}) }, { note: 'Read-only SQL over one or more inline GeoJSON layers: SELECT expressions (arithmetic, LOWER/UPPER/LENGTH/ROUND/ABS/COALESCE), FROM table [alias], INNER/LEFT JOIN ... ON, WHERE, GROUP BY, HAVING, ORDER BY (expressions or output aliases), DISTINCT, LIMIT (max 50)/OFFSET, aggregates COUNT/SUM/AVG/MIN/MAX. No subqueries or writes. Paging: repeat with OFFSET += LIMIT; hasMore tells whether more rows match.' })
}
