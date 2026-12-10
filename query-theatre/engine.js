/* A small SQL engine that records every step it takes, so the steps can be played back.
   Supports SELECT [DISTINCT] … FROM … [INNER|LEFT] JOIN … ON … WHERE … GROUP BY … HAVING … ORDER BY … LIMIT. */
(function (global) {
  'use strict';
  const KW = new Set(['SELECT', 'DISTINCT', 'FROM', 'JOIN', 'INNER', 'LEFT', 'OUTER', 'ON', 'WHERE', 'GROUP', 'BY', 'HAVING', 'ORDER', 'ASC', 'DESC', 'LIMIT',
    'AND', 'OR', 'NOT', 'AS', 'IN', 'IS', 'NULL', 'LIKE', 'BETWEEN', 'TRUE', 'FALSE', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END']);
  const AGG = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX']);

  class SqlError extends Error { constructor(msg, pos) { super(msg); this.pos = pos; } }

  /* ---------- tokens ---------- */
  function lex(src) {
    const out = []; let i = 0;
    while (i < src.length) {
      const c = src[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '-' && src[i + 1] === '-') { while (i < src.length && src[i] !== '\n') i++; continue; }
      const start = i;
      if (/[A-Za-z_]/.test(c)) {
        while (i < src.length && /[A-Za-z0-9_]/.test(src[i])) i++;
        const w = src.slice(start, i), U = w.toUpperCase();
        out.push(KW.has(U) ? { t: 'kw', v: U, pos: start, end: i } : { t: 'id', v: w, pos: start, end: i });
      } else if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1]))) {
        while (i < src.length && /[0-9.]/.test(src[i])) i++;
        out.push({ t: 'num', v: parseFloat(src.slice(start, i)), pos: start, end: i });
      } else if (c === "'") {
        i++; let s = '';
        while (i < src.length) { if (src[i] === "'" && src[i + 1] === "'") { s += "'"; i += 2; } else if (src[i] === "'") break; else s += src[i++]; }
        if (src[i] !== "'") throw new SqlError('A text value is missing its closing quote \'', start);
        i++; out.push({ t: 'str', v: s, pos: start, end: i });
      } else if (c === '"' || c === '`') {
        const q = c; i++; while (i < src.length && src[i] !== q) i++; i++;
        out.push({ t: 'id', v: src.slice(start + 1, i - 1), pos: start, end: i });
      } else {
        const two = src.slice(i, i + 2);
        if (['<=', '>=', '<>', '!=', '||'].includes(two)) { out.push({ t: 'op', v: two === '!=' ? '<>' : two, pos: start, end: i + 2 }); i += 2; }
        else if ('=<>+-*/%(),.;'.includes(c)) { out.push({ t: 'op', v: c, pos: start, end: i + 1 }); i++; }
        else throw new SqlError(`Unexpected character "${c}"`, start);
      }
    }
    out.push({ t: 'eof', v: '', pos: src.length, end: src.length });
    return out;
  }

  /* ---------- parser ---------- */
  function parse(src) {
    const toks = lex(src); let p = 0;
    const peek = (o = 0) => toks[p + o];
    const isKw = (v, o = 0) => peek(o).t === 'kw' && peek(o).v === v;
    const isOp = (v, o = 0) => peek(o).t === 'op' && peek(o).v === v;
    const take = () => toks[p++];
    const want = (t, v, what) => {
      const k = peek();
      if (k.t !== t || (v != null && k.v !== v)) throw new SqlError(`Expected ${what || v || t} but found ${k.t === 'eof' ? 'the end of the query' : '"' + (k.v) + '"'}`, k.pos);
      return take();
    };
    const clauses = []; // {name, start, end} spans of the written query
    const mark = (name, start) => clauses.push({ name, start });

    function expr() { return or(); }
    function or() { let l = and(); while (isKw('OR')) { take(); l = { k: 'bin', op: 'OR', l, r: and() }; } return l; }
    function and() { let l = not(); while (isKw('AND')) { take(); l = { k: 'bin', op: 'AND', l, r: not() }; } return l; }
    function not() { if (isKw('NOT')) { take(); return { k: 'not', e: not() }; } return cmp(); }
    function cmp() {
      const l = add();
      if (peek().t === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(peek().v)) { const op = take().v; return { k: 'bin', op, l, r: add() }; }
      if (isKw('IS')) { take(); const neg = isKw('NOT') ? (take(), true) : false; want('kw', 'NULL'); return { k: 'isnull', e: l, neg }; }
      let neg = false; if (isKw('NOT') && (isKw('IN', 1) || isKw('LIKE', 1) || isKw('BETWEEN', 1))) { take(); neg = true; }
      if (isKw('IN')) { take(); want('op', '('); const list = [expr()]; while (isOp(',')) { take(); list.push(expr()); } want('op', ')'); return { k: 'in', e: l, list, neg }; }
      if (isKw('LIKE')) { take(); return { k: 'like', e: l, pat: add(), neg }; }
      if (isKw('BETWEEN')) { take(); const lo = add(); want('kw', 'AND'); return { k: 'between', e: l, lo, hi: add(), neg }; }
      return l;
    }
    function add() { let l = mul(); while (isOp('+') || isOp('-') || isOp('||')) { const op = take().v; l = { k: 'bin', op, l, r: mul() }; } return l; }
    function mul() { let l = unary(); while (isOp('*') || isOp('/') || isOp('%')) { const op = take().v; l = { k: 'bin', op, l, r: unary() }; } return l; }
    function unary() { if (isOp('-')) { take(); return { k: 'neg', e: unary() }; } return prim(); }
    function prim() {
      const k = peek();
      if (k.t === 'num') { take(); return { k: 'lit', v: k.v }; }
      if (k.t === 'str') { take(); return { k: 'lit', v: k.v }; }
      if (isKw('NULL')) { take(); return { k: 'lit', v: null }; }
      if (isKw('TRUE') || isKw('FALSE')) { take(); return { k: 'lit', v: k.v === 'TRUE' }; }
      if (isKw('CASE')) {
        take(); const whens = []; let els = null;
        while (isKw('WHEN')) { take(); const c = expr(); want('kw', 'THEN'); whens.push([c, expr()]); }
        if (isKw('ELSE')) { take(); els = expr(); }
        want('kw', 'END'); return { k: 'case', whens, els };
      }
      if (isOp('(')) { take(); const e = expr(); want('op', ')'); return e; }
      if (k.t === 'id') {
        take();
        if (isOp('(')) {
          take(); const fn = k.v.toUpperCase();
          if (fn === 'COUNT' && isOp('*')) { take(); want('op', ')'); return { k: 'agg', fn, star: true, src: k }; }
          const distinct = isKw('DISTINCT') ? (take(), true) : false;
          const args = []; if (!isOp(')')) { args.push(expr()); while (isOp(',')) { take(); args.push(expr()); } }
          want('op', ')');
          if (AGG.has(fn)) { if (args.length !== 1) throw new SqlError(`${fn} takes one value`, k.pos); return { k: 'agg', fn, e: args[0], distinct }; }
          return { k: 'fn', fn, args, pos: k.pos };
        }
        if (isOp('.')) { take(); const c = want('id', null, 'a column name'); return { k: 'col', t: k.v, c: c.v, pos: k.pos }; }
        return { k: 'col', t: null, c: k.v, pos: k.pos };
      }
      throw new SqlError(k.t === 'eof' ? 'The query ends too early' : `Didn't expect "${k.v}" here`, k.pos);
    }
    function tableRef() {
      const n = want('id', null, 'a table name'); let alias = n.v;
      if (isKw('AS')) { take(); alias = want('id', null, 'an alias').v; } else if (peek().t === 'id') alias = take().v;
      return { name: n.v, alias, pos: n.pos };
    }

    const q = { distinct: false, cols: [], joins: [], where: null, group: [], having: null, order: [], limit: null };
    mark('SELECT', want('kw', 'SELECT', 'SELECT at the start').pos);
    if (isKw('DISTINCT')) { take(); q.distinct = true; }
    do {
      if (isOp(',')) take();
      if (isOp('*')) { const s = take(); q.cols.push({ star: true, pos: s.pos }); continue; }
      if (peek().t === 'id' && isOp('.', 1) && isOp('*', 2)) { const t = take(); take(); take(); q.cols.push({ star: true, t: t.v, pos: t.pos }); continue; }
      const s = peek().pos, e = expr(); let as = null;
      if (isKw('AS')) { take(); as = want('id', null, 'a name after AS').v; } else if (peek().t === 'id') as = take().v;
      q.cols.push({ e, as, text: src.slice(s, toks[p - 1].end).trim() });
    } while (isOp(','));
    mark('FROM', want('kw', 'FROM').pos);
    q.from = tableRef();
    while (isKw('JOIN') || isKw('INNER') || isKw('LEFT')) {
      const s = peek().pos; let type = 'INNER';
      if (isKw('LEFT')) { take(); type = 'LEFT'; if (isKw('OUTER')) take(); } else if (isKw('INNER')) take();
      want('kw', 'JOIN'); mark('JOIN', s);
      const t = tableRef(); want('kw', 'ON'); const os = peek().pos; const on = expr();
      q.joins.push({ type, t, on, text: src.slice(os, toks[p - 1].end) });
    }
    if (isKw('WHERE')) { mark('WHERE', take().pos); const s = peek().pos; q.where = expr(); q.whereText = src.slice(s, toks[p - 1].end); }
    if (isKw('GROUP')) { mark('GROUP BY', take().pos); want('kw', 'BY'); const s = peek().pos; q.group.push(expr()); while (isOp(',')) { take(); q.group.push(expr()); } q.groupText = src.slice(s, toks[p - 1].end); }
    if (isKw('HAVING')) { mark('HAVING', take().pos); const s = peek().pos; q.having = expr(); q.havingText = src.slice(s, toks[p - 1].end); }
    if (isKw('ORDER')) {
      mark('ORDER BY', take().pos); want('kw', 'BY'); const s = peek().pos;
      do { if (isOp(',')) take(); const e = expr(); let desc = false; if (isKw('DESC')) { take(); desc = true; } else if (isKw('ASC')) take(); q.order.push({ e, desc }); } while (isOp(','));
      q.orderText = src.slice(s, toks[p - 1].end);
    }
    if (isKw('LIMIT')) { mark('LIMIT', take().pos); q.limit = want('num', null, 'a number after LIMIT').v; }
    if (isOp(';')) take();
    if (peek().t !== 'eof') {
      const k = peek();
      const hint = k.t === 'kw' && ['WHERE', 'GROUP', 'HAVING', 'ORDER', 'LIMIT', 'FROM', 'JOIN'].includes(k.v) ? ` Clauses have to be written in the order SELECT, FROM, JOIN, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT.` : '';
      throw new SqlError(`Didn't expect "${k.v}" here.${hint}`, k.pos);
    }
    clauses.sort((a, b) => a.start - b.start);
    clauses.forEach((c, i) => { c.end = i + 1 < clauses.length ? clauses[i + 1].start : src.length; });
    q.clauses = clauses;
    return q;
  }

  /* ---------- evaluation ---------- */
  const hasAgg = e => !!e && (e.k === 'agg' || ['bin'].includes(e.k) && (hasAgg(e.l) || hasAgg(e.r)) || ['not', 'neg', 'isnull'].includes(e.k) && hasAgg(e.e) ||
    e.k === 'fn' && e.args.some(hasAgg) || e.k === 'in' && (hasAgg(e.e) || e.list.some(hasAgg)) || e.k === 'between' && (hasAgg(e.e) || hasAgg(e.lo) || hasAgg(e.hi)) ||
    e.k === 'like' && (hasAgg(e.e) || hasAgg(e.pat)) || e.k === 'case' && (e.whens.some(w => hasAgg(w[0]) || hasAgg(w[1])) || hasAgg(e.els)));

  function show(e) {
    switch (e.k) {
      case 'lit': return e.v === null ? 'NULL' : typeof e.v === 'string' ? `'${e.v}'` : String(e.v);
      case 'col': return (e.t ? e.t + '.' : '') + e.c;
      case 'agg': return e.star ? 'COUNT(*)' : `${e.fn}(${e.distinct ? 'DISTINCT ' : ''}${show(e.e)})`;
      case 'fn': return `${e.fn}(${e.args.map(show).join(', ')})`;
      case 'bin': return `${show(e.l)} ${e.op} ${show(e.r)}`;
      case 'not': return 'NOT ' + show(e.e);
      case 'neg': return '-' + show(e.e);
      case 'isnull': return `${show(e.e)} IS ${e.neg ? 'NOT ' : ''}NULL`;
      case 'in': return `${show(e.e)} ${e.neg ? 'NOT ' : ''}IN (${e.list.map(show).join(', ')})`;
      case 'like': return `${show(e.e)} ${e.neg ? 'NOT ' : ''}LIKE ${show(e.pat)}`;
      case 'between': return `${show(e.e)} BETWEEN ${show(e.lo)} AND ${show(e.hi)}`;
      case 'case': return 'CASE …';
    }
    return '?';
  }

  function run(src, db) {
    const q = parse(src);
    const tables = [q.from, ...q.joins.map(j => j.t)];
    const seenAlias = new Set();
    for (const t of tables) {
      if (!db[t.name.toLowerCase()]) throw new SqlError(`There's no table called "${t.name}". Try ${Object.keys(db).join(', ')}.`, t.pos);
      t.name = t.name.toLowerCase();
      if (seenAlias.has(t.alias.toLowerCase())) throw new SqlError(`"${t.alias}" is used twice. Give one of the tables another alias.`, t.pos);
      seenAlias.add(t.alias.toLowerCase());
    }
    const aliases = q.cols.filter(c => c.as).map(c => c.as.toLowerCase());
    let inScope = [q.from];

    function resolve(col, row, scope) {
      if (col.t) {
        const t = scope.find(x => x.alias.toLowerCase() === col.t.toLowerCase());
        if (!t) throw new SqlError(`"${col.t}" isn't a table or alias in this query${tables.some(x => x.alias.toLowerCase() === col.t.toLowerCase()) ? ' yet at this point' : ''}.`, col.pos);
        const cols = db[t.name].cols;
        if (!cols.includes(col.c.toLowerCase())) throw new SqlError(`Table ${t.name} has no column "${col.c}". It has ${cols.join(', ')}.`, col.pos);
        return [t.alias, col.c.toLowerCase()];
      }
      const hits = scope.filter(t => db[t.name].cols.includes(col.c.toLowerCase()));
      if (hits.length > 1) throw new SqlError(`"${col.c}" is in more than one table (${hits.map(h => h.alias).join(', ')}). Write it as ${hits[0].alias}.${col.c}.`, col.pos);
      if (!hits.length) {
        if (aliases.includes(col.c.toLowerCase())) throw new SqlError(`"${col.c}" is a name given in SELECT, but this part runs before SELECT, so the name doesn't exist yet. Repeat the expression instead.`, col.pos);
        throw new SqlError(`No column called "${col.c}". Available: ${scope.flatMap(t => db[t.name].cols.map(c => t.alias + '.' + c)).join(', ')}.`, col.pos);
      }
      return [hits[0].alias, col.c.toLowerCase()];
    }

    function ev(e, ctx) {
      switch (e.k) {
        case 'lit': return e.v;
        case 'col': {
          if (!e.t && ctx.out && Object.prototype.hasOwnProperty.call(ctx.out, e.c.toLowerCase())) return ctx.out[e.c.toLowerCase()];
          const [a, c] = resolve(e, ctx.row, ctx.scope);
          if (ctx.group && !ctx.groupKeys.has(show({ k: 'col', t: e.t, c: e.c })) && !ctx.groupKeys.has(a + '.' + c) && !ctx.groupKeys.has(c) && !ctx.allowLoose)
            throw new SqlError(`"${show(e)}" isn't in GROUP BY, so each group has many values of it. Put it in GROUP BY, or wrap it in COUNT, SUM, AVG, MIN or MAX.`, e.pos);
          const v = ctx.row.vals[a]; return v ? v[c] : null;
        }
        case 'agg': {
          if (!ctx.group) throw new SqlError(`${e.fn}() adds up many rows, so it can only be used in SELECT, HAVING or ORDER BY.`, e.src ? e.src.pos : 0);
          if (e.star) return ctx.group.length;
          let vs = ctx.group.map(r => ev(e.e, { ...ctx, row: r, group: null, out: null })).filter(v => v !== null);
          if (e.distinct) vs = [...new Set(vs)];
          if (e.fn === 'COUNT') return vs.length;
          if (!vs.length) return null;
          if (e.fn === 'SUM') return round(vs.reduce((a, b) => a + +b, 0));
          if (e.fn === 'AVG') return round(vs.reduce((a, b) => a + +b, 0) / vs.length);
          if (e.fn === 'MIN') return vs.reduce((a, b) => (cmpv(b, a) < 0 ? b : a));
          if (e.fn === 'MAX') return vs.reduce((a, b) => (cmpv(b, a) > 0 ? b : a));
          return null;
        }
        case 'fn': {
          const a = e.args.map(x => ev(x, ctx));
          switch (e.fn) {
            case 'UPPER': return a[0] == null ? null : String(a[0]).toUpperCase();
            case 'LOWER': return a[0] == null ? null : String(a[0]).toLowerCase();
            case 'LENGTH': return a[0] == null ? null : String(a[0]).length;
            case 'ROUND': return a[0] == null ? null : +(+a[0]).toFixed(a[1] || 0);
            case 'ABS': return a[0] == null ? null : Math.abs(a[0]);
            case 'COALESCE': return a.find(v => v !== null) ?? null;
            case 'SUBSTR': case 'SUBSTRING': return a[0] == null ? null : String(a[0]).substr((a[1] || 1) - 1, a[2] ?? undefined);
          }
          throw new SqlError(`This theatre doesn't know the function ${e.fn}(). Try COUNT, SUM, AVG, MIN, MAX, UPPER, LOWER, LENGTH, ROUND, ABS, COALESCE.`, e.pos);
        }
        case 'neg': { const v = ev(e.e, ctx); return v === null ? null : -v; }
        case 'not': { const v = ev(e.e, ctx); return v === null ? null : !v; }
        case 'isnull': { const v = ev(e.e, ctx); return e.neg ? v !== null : v === null; }
        case 'in': { const v = ev(e.e, ctx); if (v === null) return null; const r = e.list.some(x => cmpv(ev(x, ctx), v) === 0); return e.neg ? !r : r; }
        case 'like': {
          const v = ev(e.e, ctx), pt = ev(e.pat, ctx); if (v === null || pt === null) return null;
          const re = new RegExp('^' + String(pt).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 'i');
          return e.neg ? !re.test(v) : re.test(v);
        }
        case 'between': { const v = ev(e.e, ctx); if (v === null) return null; const r = cmpv(v, ev(e.lo, ctx)) >= 0 && cmpv(v, ev(e.hi, ctx)) <= 0; return e.neg ? !r : r; }
        case 'case': { for (const [c, v] of e.whens) if (ev(c, ctx)) return ev(v, ctx); return e.els ? ev(e.els, ctx) : null; }
        case 'bin': {
          if (e.op === 'AND') { const l = ev(e.l, ctx); if (l === false) return false; const r = ev(e.r, ctx); if (r === false) return false; return l === null || r === null ? null : true; }
          if (e.op === 'OR') { const l = ev(e.l, ctx); if (l === true) return true; const r = ev(e.r, ctx); if (r === true) return true; return l === null || r === null ? null : false; }
          const l = ev(e.l, ctx), r = ev(e.r, ctx);
          if (l === null || r === null) return null;
          switch (e.op) {
            case '=': return cmpv(l, r) === 0; case '<>': return cmpv(l, r) !== 0;
            case '<': return cmpv(l, r) < 0; case '>': return cmpv(l, r) > 0; case '<=': return cmpv(l, r) <= 0; case '>=': return cmpv(l, r) >= 0;
            case '+': return round(+l + +r); case '-': return round(l - r); case '*': return round(l * r);
            case '/': return r == 0 ? null : round(l / r); case '%': return l % r; case '||': return String(l) + String(r);
          }
        }
      }
      return null;
    }
    const round = v => Math.round(v * 100) / 100;
    const cmpv = (a, b) => (a === null ? (b === null ? 0 : -1) : b === null ? 1 : typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b)));
    const truthy = v => v === true || (typeof v === 'number' && v !== 0);

    const steps = [];
    const cols = scope => scope.flatMap(t => db[t.name].cols.map(c => ({ a: t.alias, c, label: (scope.length > 1 ? t.alias + '.' : '') + c })));
    const cellsOf = (r, cs) => cs.map(c => (r.vals[c.a] ? r.vals[c.a][c.c] : null));
    const snap = (scope, rows, extra = {}) => {
      const cs = cols(scope);
      return { columns: cs.map(c => c.label), rows: rows.map(r => ({ key: r.key, from: r.from, cells: cellsOf(r, cs), tone: r.tone, badge: r.badge })), ...extra };
    };

    // FROM
    const base = db[q.from.name];
    let rows = base.rows.map((r, i) => ({ key: q.from.alias + i, vals: { [q.from.alias]: Object.fromEntries(base.cols.map((c, j) => [c, r[j]])) } }));
    steps.push({ clause: 'FROM', title: `FROM ${q.from.name}${q.from.alias !== q.from.name ? ' ' + q.from.alias : ''}`,
      say: `Every query starts here, not at SELECT. The database picks up all ${rows.length} rows of ${q.from.name}.`, ...snap(inScope, rows) });

    // JOIN
    for (const j of q.joins) {
      const right = db[j.t.name];
      const rrows = right.rows.map((r, i) => ({ key: j.t.alias + i, vals: Object.fromEntries(right.cols.map((c, k) => [c, r[k]])) }));
      const scope = [...inScope, j.t]; const out = []; let unmatched = 0;
      for (const l of rows) {
        let hit = false;
        for (const r of rrows) {
          const row = { key: l.key + '+' + r.key, from: l.key, vals: { ...l.vals, [j.t.alias]: r.vals } };
          if (truthy(ev(j.on, { row, scope }))) { out.push(row); hit = true; }
        }
        if (!hit) { unmatched++; if (j.type === 'LEFT') out.push({ key: l.key + '+∅', from: l.key, vals: { ...l.vals, [j.t.alias]: null }, tone: 'null' }); }
      }
      inScope = scope; rows = out;
      steps.push({ clause: 'JOIN', title: `${j.type === 'LEFT' ? 'LEFT ' : ''}JOIN ${j.t.name} ON ${j.text.trim()}`,
        say: `Each row is paired with every ${j.t.name} row that matches ${j.text.trim()}. ${j.type === 'LEFT'
          ? (unmatched ? `${unmatched} row${unmatched > 1 ? 's' : ''} had no match, and LEFT JOIN keeps them anyway, filled with NULL.` : 'Every row found a match.')
          : (unmatched ? `${unmatched} row${unmatched > 1 ? 's' : ''} had no match and dropped out: that's what an inner JOIN does.` : 'Every row found at least one match.')} Now ${out.length} rows.`,
        ...snap(inScope, rows) });
    }

    // WHERE
    if (q.where) {
      if (hasAgg(q.where)) throw new SqlError('WHERE runs before rows are grouped, so it can\'t use COUNT, SUM, AVG, MIN or MAX. Use HAVING for that.', q.clauses.find(c => c.name === 'WHERE').start);
      const before = rows.length;
      rows = rows.filter(r => truthy(ev(q.where, { row: r, scope: inScope })));
      steps.push({ clause: 'WHERE', title: 'WHERE ' + q.whereText.trim(), say: `Each row is checked against ${q.whereText.trim()}. ${rows.length} of ${before} pass; the other ${before - rows.length} are gone for good.`, ...snap(inScope, rows) });
    }

    // GROUP BY (or implicit single group for aggregates)
    const aggregating = q.group.length > 0 || q.cols.some(c => c.e && hasAgg(c.e)) || !!q.having;
    let groups = null;
    const groupKeys = new Set(q.group.flatMap(g => g.k === 'col' ? [show(g), g.c.toLowerCase(), ...(g.t ? [] : inScope.filter(t => db[t.name].cols.includes(g.c.toLowerCase())).map(t => t.alias + '.' + g.c.toLowerCase()))] : [show(g)]));
    if (q.group.length) {
      q.group.forEach(g => g.k === 'col' && resolve(g, null, inScope));
      const m = new Map();
      for (const r of rows) {
        const kv = q.group.map(g => ev(g, { row: r, scope: inScope }));
        const k = JSON.stringify(kv);
        if (!m.has(k)) m.set(k, { kv, rows: [] });
        m.get(k).rows.push(r);
      }
      groups = [...m.values()];
      const palette = ['g0', 'g1', 'g2', 'g3', 'g4', 'g5', 'g6', 'g7'];
      const clustered = groups.flatMap((g, i) => g.rows.map(r => ({ ...r, from: r.key, tone: palette[i % 8] })));
      steps.push({ clause: 'GROUP BY', title: 'GROUP BY ' + q.groupText.trim(), say: `Rows with the same ${q.groupText.trim()} are pulled together: ${groups.length} group${groups.length === 1 ? '' : 's'}. From here on, each group acts as one row.`, ...snap(inScope, clustered) });
      groups.forEach((g, i) => { g.key = 'G' + i; g.tone = palette[i % 8]; });
    } else if (aggregating) {
      groups = [{ kv: [], rows, key: 'G0', tone: 'g0' }];
    }

    // HAVING
    if (q.having) {
      const before = groups.length;
      groups = groups.filter(g => truthy(ev(q.having, { row: g.rows[0] || { vals: {} }, group: g.rows, groupKeys, scope: inScope })));
      steps.push({ clause: 'HAVING', title: 'HAVING ' + q.havingText.trim(), say: `HAVING is a WHERE for groups. It runs after grouping, so it can use totals like COUNT and SUM. ${groups.length} of ${before} groups pass.`,
        columns: [...q.group.map(show), 'rows in group'], rows: groups.map(g => ({ key: g.key, from: g.rows[0] && g.rows[0].key, cells: [...g.kv, g.rows.length], tone: g.tone })) });
    }

    // SELECT
    const outCols = [], exprs = [];
    for (const c of q.cols) {
      if (c.star) {
        const sc = c.t ? inScope.filter(t => t.alias.toLowerCase() === c.t.toLowerCase()) : inScope;
        if (c.t && !sc.length) throw new SqlError(`"${c.t}" isn't a table in this query.`, c.pos);
        if (aggregating) throw new SqlError('SELECT * can\'t be used with GROUP BY or totals: name the columns you want.', c.pos);
        cols(sc).forEach(x => { outCols.push(x.label); exprs.push({ k: 'col', t: x.a, c: x.c }); });
      } else { outCols.push(c.as || c.text); exprs.push(c.e); }
    }
    const lower = outCols.map(c => c.toLowerCase());
    let out;
    if (aggregating) {
      out = groups.map(g => {
        const ctx = { row: g.rows[0] || { vals: {} }, group: g.rows, groupKeys, scope: inScope };
        const cells = exprs.map(e => ev(e, ctx));
        return { key: g.key, from: g.rows[0] && g.rows[0].key, cells, tone: g.tone, ctx, badge: q.group.length ? g.rows.length + ' rows' : null };
      });
    } else {
      out = rows.map(r => { const ctx = { row: r, scope: inScope }; return { key: r.key, from: r.key, cells: exprs.map(e => ev(e, ctx)), ctx, tone: r.tone }; });
    }
    steps.push({ clause: 'SELECT', title: 'SELECT ' + q.cols.map(c => c.star ? (c.t ? c.t + '.*' : '*') : c.text + (c.as ? ' AS ' + c.as : '')).join(', '),
      say: aggregating && !q.group.length ? `With totals and no GROUP BY, all ${rows.length} rows count as one big group, so SELECT gives back exactly one row.` : aggregating ? `Now SELECT finally runs, once per group, and the totals are worked out: ${out.length} row${out.length === 1 ? '' : 's'} come out.` : `SELECT runs late: it picks and computes the ${outCols.length} column${outCols.length === 1 ? '' : 's'} you asked for, for the ${out.length} rows that survived.`,
      columns: outCols, rows: out.map(r => ({ key: r.key, from: r.from, cells: r.cells, tone: r.tone, badge: r.badge })) });

    if (q.distinct) {
      const seen = new Set(), before = out.length;
      out = out.filter(r => { const k = JSON.stringify(r.cells); if (seen.has(k)) return false; seen.add(k); return true; });
      steps.push({ clause: 'DISTINCT', title: 'DISTINCT', say: `Rows that are exact copies of an earlier row are dropped: ${before - out.length} duplicate${before - out.length === 1 ? '' : 's'} removed.`, columns: outCols, rows: out.map(r => ({ key: r.key, from: r.from, cells: r.cells, tone: r.tone, badge: r.badge })) });
    }

    if (q.order.length) {
      const keyed = out.map(r => ({ r, k: q.order.map(o => {
        const outMap = Object.fromEntries(lower.map((c, i) => [c, r.cells[i]]));
        if (o.e.k === 'lit' && typeof o.e.v === 'number') return r.cells[o.e.v - 1];
        return ev(o.e, { ...r.ctx, out: outMap, allowLoose: !aggregating });
      }) }));
      keyed.sort((a, b) => { for (let i = 0; i < q.order.length; i++) { const d = cmpv(a.k[i], b.k[i]); if (d) return q.order[i].desc ? -d : d; } return 0; });
      out = keyed.map(x => x.r);
      steps.push({ clause: 'ORDER BY', title: 'ORDER BY ' + q.orderText.trim(), say: `Only now are rows sorted by ${q.orderText.trim()}. Without ORDER BY, a database is free to return rows in any order.`, columns: outCols, rows: out.map(r => ({ key: r.key, from: r.key, cells: r.cells, tone: r.tone, badge: r.badge })) });
    }

    if (q.limit != null) {
      const before = out.length; out = out.slice(0, q.limit);
      steps.push({ clause: 'LIMIT', title: 'LIMIT ' + q.limit, say: `Last of all, LIMIT keeps the first ${q.limit} and drops the rest${before > q.limit ? ` (${before - q.limit} rows)` : ''}. Everything above still ran for every row.`, columns: outCols, rows: out.map(r => ({ key: r.key, from: r.key, cells: r.cells, tone: r.tone, badge: r.badge })) });
    }

    return { steps, clauses: q.clauses, result: { columns: outCols, rows: out.map(r => r.cells) } };
  }

  global.Theatre = { run, parse, SqlError };
})(window);
