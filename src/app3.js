
/* ------------------------------ ResponseRenderer ------------------------------ */
/* Todo el contenido externo se convierte en nodos DOM mediante textContent: nunca se interpreta HTML remoto. */
const ResponseRenderer = {
  safeUrl(u) { try { const x = new URL(u, 'https://invalid.local'); return ['http:', 'https:', 'mailto:'].includes(x.protocol) && !/^https:\/\/invalid\.local/.test(x.href) ? x.href : null; } catch (_) { return null; } },
  inline(str) {
    const out = [];
    const re = /(`+)([\s\S]*?[^`])\1(?!`)|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|\*([^*\s][^*\n]*?)\*|~~([\s\S]+?)~~|!?\[([^\]\n]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|(https?:\/\/[^\s<>()\[\]]+[^\s<>()\[\].,;:!?'"])/g;
    let last = 0, m;
    const pushText = (t) => { const parts = t.split('\n'); parts.forEach((p, i) => { if (i) out.push(h('br')); if (p) out.push(document.createTextNode(p)); }); };
    while ((m = re.exec(str))) {
      if (m.index > last) pushText(str.slice(last, m.index));
      if (m[1]) out.push(h('code', { text: m[2] }));
      else if (m[3] || m[4]) out.push(h('strong', null, this.inline(m[3] || m[4])));
      else if (m[5]) out.push(h('em', null, this.inline(m[5])));
      else if (m[6]) out.push(h('del', null, this.inline(m[6])));
      else if (m[7]) { const u = this.safeUrl(m[8]); out.push(u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer nofollow' }, this.inline(m[7])) : document.createTextNode(m[0])); }
      else if (m[9]) { const u = this.safeUrl(m[9]); out.push(u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer nofollow', text: m[9] }) : document.createTextNode(m[9])); }
      last = re.lastIndex;
    }
    if (last < str.length) pushText(str.slice(last));
    return out;
  },
  codeBlock(code, lang) {
    const copyBtn = h('button', { class: 'cb-copy', type: 'button', text: 'Copiar', onclick: () => Util.copy(code) });
    return h('div', { class: 'codeblock' }, h('div', { class: 'cb-head' }, h('span', { text: lang || 'código' }), copyBtn), h('pre', null, h('code', { text: code })));
  },
  /** Markdown ligero → DocumentFragment. */
  markdown(text) {
    const root = h('div', { class: 'md' });
    const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
    const isTableSep = (l) => /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l) && l.includes('-');
    const splitRow = (l) => { let s = l.trim(); if (s.startsWith('|')) s = s.slice(1); if (s.endsWith('|')) s = s.slice(0, -1); return s.split('|').map(c => c.trim()); };
    const listRe = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/;
    const blockStart = (l, next) => /^\s*(```|~~~)/.test(l) || /^#{1,6}\s/.test(l) || /^\s*>/.test(l) || listRe.test(l) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(l) || (l.includes('|') && next !== undefined && isTableSep(next));
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];
      const fence = line.match(/^\s*(```+|~~~+)\s*([\w+#.-]*)/);
      if (fence) {
        const buf = []; i++;
        while (i < lines.length && !lines[i].trim().startsWith(fence[1])) { buf.push(lines[i]); i++; }
        i++; root.appendChild(this.codeBlock(buf.join('\n'), fence[2])); continue;
      }
      if (!line.trim()) { i++; continue; }
      const hm = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/);
      if (hm) { root.appendChild(h('h' + Math.min(6, hm[1].length + 1), null, this.inline(hm[2]))); i++; continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { root.appendChild(h('hr')); i++; continue; }
      if (line.includes('|') && i + 1 < lines.length && isTableSep(lines[i + 1])) {
        const head = splitRow(line); i += 2; const rows = [];
        while (i < lines.length && lines[i].includes('|') && lines[i].trim()) { rows.push(splitRow(lines[i])); i++; }
        root.appendChild(h('table', null, h('thead', null, h('tr', null, head.map(c => h('th', null, this.inline(c))))), h('tbody', null, rows.map(r => h('tr', null, head.map((_, k) => h('td', null, this.inline(r[k] || ''))))))));
        continue;
      }
      if (/^\s*>/.test(line)) {
        const buf = []; while (i < lines.length && /^\s*>/.test(lines[i])) { buf.push(lines[i].replace(/^\s*>\s?/, '')); i++; }
        const bq = h('blockquote'); appendChildren(bq, Array.from(this.markdown(buf.join('\n')).childNodes)); root.appendChild(bq); continue;
      }
      if (listRe.test(line)) {
        const items = [];
        while (i < lines.length) {
          const l = lines[i]; const lm = l.match(listRe);
          if (lm) { items.push({ indent: lm[1].replace(/\t/g, '    ').length, ordered: /\d/.test(lm[2]), start: parseInt(lm[2], 10), text: lm[3] }); i++; }
          else if (l.trim() && /^\s{2,}/.test(l) && items.length) { items[items.length - 1].text += '\n' + l.trim(); i++; }
          else if (!l.trim() && i + 1 < lines.length && listRe.test(lines[i + 1])) { i++; }
          else break;
        }
        root.appendChild(this.buildList(items)); continue;
      }
      const buf = [];
      while (i < lines.length && lines[i].trim() && !(buf.length && blockStart(lines[i], lines[i + 1]))) { buf.push(lines[i]); i++; }
      root.appendChild(h('p', null, this.inline(buf.join('\n'))));
    }
    return root;
  },
  buildList(items) {
    const build = (start, indent) => {
      const first = items[start]; const list = h(first.ordered ? 'ol' : 'ul');
      if (first.ordered && first.start > 1) list.setAttribute('start', first.start);
      let k = start;
      while (k < items.length && items[k].indent >= indent) {
        const it = items[k];
        if (it.indent > indent) { const [sub, nk] = build(k, it.indent); (list.lastChild || list.appendChild(h('li'))).appendChild(sub); k = nk; continue; }
        list.appendChild(h('li', null, this.inline(it.text))); k++;
      }
      return [list, k];
    };
    return build(0, items[0].indent)[0];
  },
  /** Texto de agente/LLM: JSON → vista estructurada; en otro caso Markdown. */
  text(t) {
    const j = Util.tryJson(t);
    if (j !== undefined && typeof j === 'object') return this.value(j);
    return this.markdown(t);
  },
  isRecordArray(a) { return Array.isArray(a) && a.length > 0 && a.every(x => Util.isObj(x)); },
  scalar(v) {
    if (v === null) return h('span', { class: 'muted', text: 'null' });
    if (typeof v === 'boolean') return h('span', { class: `tag ${v ? 'ok' : 'opt'}`, text: String(v) });
    if (typeof v === 'number') return h('span', { class: 'mono', text: String(v) });
    if (typeof v === 'string') { const u = /^https?:\/\//.test(v) ? this.safeUrl(v) : null; if (u) return h('a', { href: u, target: '_blank', rel: 'noopener noreferrer nofollow', text: v }); return v.includes('\n') || v.length > 160 ? this.markdown(v) : document.createTextNode(v); }
    return document.createTextNode(String(v));
  },
  table(arr) {
    const cols = []; arr.forEach(o => Object.keys(o).forEach(k => { if (!cols.includes(k) && cols.length < 14) cols.push(k); }));
    const cell = (v) => v !== null && typeof v === 'object' ? h('code', { text: Util.trunc(JSON.stringify(v), 180) }) : this.scalar(v);
    return h('div', null,
      h('div', { class: 'small muted mb', style: { marginBottom: '6px' }, text: `${arr.length} registro${arr.length === 1 ? '' : 's'} · ${cols.length} columna${cols.length === 1 ? '' : 's'}` }),
      h('div', { class: 'rtable-wrap' }, h('table', { class: 'rtable' }, h('thead', null, h('tr', null, cols.map(c => h('th', { text: c })))), h('tbody', null, arr.slice(0, 500).map(o => h('tr', null, cols.map(c => h('td', null, cell(o[c])))))))));
  },
  value(v, depth = 0) {
    if (v === undefined) return h('span', { class: 'muted', text: '(sin contenido)' });
    if (v === null || typeof v !== 'object') return h('div', null, this.scalar(v));
    if (depth > 3) return jsonPre(v);
    if (this.isRecordArray(v)) return this.table(v);
    if (Array.isArray(v)) {
      if (!v.length) return h('span', { class: 'muted', text: '[] (lista vacía)' });
      return h('ul', { style: { margin: '0', paddingLeft: '1.2em' } }, v.map(x => h('li', null, x !== null && typeof x === 'object' ? this.value(x, depth + 1) : this.scalar(x))));
    }
    const keys = Object.keys(v);
    if (!keys.length) return h('span', { class: 'muted', text: '{} (objeto vacío)' });
    // Un único array de registros dentro del objeto: se destaca como tabla.
    return h('div', { class: 'obj-view' }, keys.map(k => h('div', { class: 'ov-row' }, h('div', { class: 'ov-k', text: k }), h('div', { class: 'ov-v' }, v[k] !== null && typeof v[k] === 'object' ? this.value(v[k], depth + 1) : this.scalar(v[k])))));
  },
  /** Resultado MCP tools/call: isError, structuredContent, content[]. */
  mcpResult(result) {
    const wrap = h('div', { class: 'stack' });
    if (!result || typeof result !== 'object') { wrap.appendChild(h('div', { class: 'notice warn', icon: 'alert' }, h('div', { text: 'Resultado vacío o no reconocido.' }))); return wrap; }
    if (result.isError) wrap.appendChild(h('div', { class: 'notice err', icon: 'alert' }, h('div', null, h('b', { text: 'La herramienta ha devuelto un error (isError: true). ' }), h('span', { text: 'La respuesta HTTP fue correcta, pero la ejecución MCP no lo ha sido.' }))));
    if (result.structuredContent !== undefined) {
      wrap.appendChild(h('div', { class: 'flabel', text: 'structuredContent' }));
      wrap.appendChild(this.unwrapStructured(result.structuredContent));
    }
    const content = Array.isArray(result.content) ? result.content : [];
    if (content.length) {
      if (result.structuredContent !== undefined) wrap.appendChild(h('div', { class: 'flabel mt-s', text: `content (${content.length})` }));
      content.forEach(c => wrap.appendChild(this.mcpContent(c, result.structuredContent !== undefined)));
    }
    if (result.structuredContent === undefined && !content.length) wrap.appendChild(jsonPre(result));
    return wrap;
  },
  unwrapStructured(sc) {
    if (Util.isObj(sc)) { const ks = Object.keys(sc); if (ks.length === 1 && Array.isArray(sc[ks[0]])) return h('div', null, h('div', { class: 'tiny muted', text: ks[0] }), this.value(sc[ks[0]])); }
    return this.value(sc);
  },
  mcpContent(c, collapsedJson) {
    if (!c || typeof c !== 'object') return jsonPre(c);
    if (c.type === 'text') {
      const j = Util.tryJson(c.text);
      if (j !== undefined && typeof j === 'object') {
        if (collapsedJson) return h('details', { class: 'panel' }, h('summary', null, h('span', { text: 'Texto JSON (equivalente al contenido estructurado)' })), h('div', { class: 'panel-body' }, jsonPre(j)));
        return this.unwrapStructured(j);
      }
      return h('div', { class: 'card card-pad' }, this.markdown(c.text));
    }
    if (c.type === 'image' && typeof c.data === 'string' && /^image\/(png|jpe?g|gif|webp)$/.test(c.mimeType || '')) return h('img', { src: `data:${c.mimeType};base64,${c.data.replace(/[^A-Za-z0-9+/=]/g, '')}`, alt: 'Imagen devuelta por la herramienta', style: { maxWidth: '100%', borderRadius: '10px' } });
    if (c.type === 'resource_link' || c.type === 'resource') {
      const r = c.resource || c; const u = this.safeUrl(r.uri || '');
      return h('div', { class: 'card card-pad' }, h('div', { class: 'row' }, h('span', { class: 'tag info', text: c.type }), u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: r.uri }) : h('code', { text: r.uri || '' })), r.text ? h('div', { class: 'mt-s' }, this.text(r.text)) : null);
    }
    return jsonPre(c);
  }
};
function jsonPre(v, cls = 'json') {
  const pre = h('pre', { class: cls });
  let s; try { s = typeof v === 'string' ? v : JSON.stringify(v, null, 2); } catch (_) { s = String(v); }
  if (s === undefined) s = 'undefined';
  if (typeof v === 'string') { pre.textContent = s; return pre; }
  const re = /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*")(\s*:)?|\b(true|false)\b|\bnull\b|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;
  let last = 0, m;
  while ((m = re.exec(s))) {
    if (m.index > last) pre.appendChild(document.createTextNode(s.slice(last, m.index)));
    let cls2 = 'j-n'; if (m[1]) cls2 = m[2] ? 'j-k' : 'j-s'; else if (m[3]) cls2 = 'j-b'; else if (m[0] === 'null') cls2 = 'j-z';
    pre.appendChild(h('span', { class: cls2, text: m[1] ? m[1] : m[0] }));
    if (m[2]) pre.appendChild(document.createTextNode(m[2]));
    last = re.lastIndex;
  }
  if (last < s.length) pre.appendChild(document.createTextNode(s.slice(last)));
  return pre;
}

/* ------------------------------ JsonSchemaFormRenderer ------------------------------ */
class JsonSchemaFormRenderer {
  constructor(schema, opts = {}) { this.schema = schema || { type: 'object', properties: {} }; this.opts = opts; this.root = null; this.el = null; }
  static normalize(s) {
    if (!s || typeof s !== 'object') return { kind: 'json', s: s || {} };
    if (s.$ref || s.allOf || s.not) return { kind: 'json', s };
    let t = s.type;
    if (Array.isArray(t)) { const nn = t.filter(x => x !== 'null'); t = nn.length === 1 ? nn[0] : null; if (!t) return { kind: 'json', s }; }
    const alts = s.anyOf || s.oneOf;
    if (alts) {
      const vals = []; let ok = true;
      alts.forEach(a => { if (a && a.const !== undefined) vals.push(a.const); else if (a && Array.isArray(a.enum)) vals.push(...a.enum); else if (a && a.type === 'null') { /* nullable */ } else ok = false; });
      if (ok && vals.length) return { kind: 'enum', s: Object.assign({}, s, { enum: vals }) };
      const nonNull = alts.filter(a => !(a && a.type === 'null'));
      if (nonNull.length === 1) return JsonSchemaFormRenderer.normalize(Object.assign({}, s, nonNull[0], { anyOf: undefined, oneOf: undefined, description: s.description || nonNull[0].description }));
      return { kind: 'json', s };
    }
    if (Array.isArray(s.enum)) return { kind: 'enum', s };
    if (s.const !== undefined) return { kind: 'const', s };
    if (!t && s.properties) t = 'object';
    if (!t) return { kind: 'json', s };
    if (t === 'object') return s.properties && Object.keys(s.properties).length ? { kind: 'object', s } : { kind: 'json', s, jsonType: 'object' };
    if (t === 'array') {
      const it = s.items && JsonSchemaFormRenderer.normalize(s.items);
      if (it && ['string', 'number', 'integer', 'enum'].includes(it.kind)) return { kind: 'array', s, item: it };
      return { kind: 'json', s, jsonType: 'array' };
    }
    if (['string', 'number', 'integer', 'boolean'].includes(t)) return { kind: t, s };
    return { kind: 'json', s };
  }
  render(initial) {
    this.root = this.buildObject(this.schema, initial, '', true, 0, true);
    this.el = h('div', { class: 'sform' }, this.root.el);
    return this.el;
  }
  getValue() { const errors = []; const r = this.root.get(errors); return { value: r.present ? r.value : {}, errors }; }
  label(name, s, required, path) {
    const typeTxt = s.format ? `${s.type || ''}${s.type ? ' · ' : ''}${s.format}` : (Array.isArray(s.type) ? s.type.join('|') : s.type || (s.enum ? 'enum' : 'json'));
    return h('label', { for: this.id(path) }, h('span', { text: s.title || name }), required ? h('span', { class: 'req-star', text: '*', title: 'Obligatorio' }) : null, h('span', { class: `tag ${required ? 'req' : 'opt'}`, text: required ? 'obligatorio' : 'opcional' }), typeTxt ? h('span', { class: 'tag', text: typeTxt }) : null);
  }
  id(path) { return 'sf_' + (this.opts.idPrefix || '') + path.replace(/[^\w]/g, '_'); }
  hintFor(s) {
    const bits = [];
    if (s.default !== undefined) bits.push(`Por defecto: ${JSON.stringify(s.default)}`);
    if (s.minLength !== undefined) bits.push(`mín. ${s.minLength} caracteres`);
    if (s.maxLength !== undefined) bits.push(`máx. ${s.maxLength} caracteres`);
    if (s.minimum !== undefined) bits.push(`≥ ${s.minimum}`); if (s.exclusiveMinimum !== undefined) bits.push(`> ${s.exclusiveMinimum}`);
    if (s.maximum !== undefined) bits.push(`≤ ${s.maximum}`); if (s.exclusiveMaximum !== undefined) bits.push(`< ${s.exclusiveMaximum}`);
    if (s.pattern) bits.push(`patrón ${s.pattern}`);
    if (s.minItems !== undefined) bits.push(`mín. ${s.minItems} elementos`); if (s.maxItems !== undefined) bits.push(`máx. ${s.maxItems} elementos`);
    const ex = Array.isArray(s.examples) ? s.examples[0] : s.example;
    if (ex !== undefined) bits.push(`Ejemplo: ${typeof ex === 'string' ? ex : JSON.stringify(ex)}`);
    return bits.join(' · ');
  }
  wrapField(name, s, required, path, control, errEl) {
    const hint = this.hintFor(s);
    return h('div', { class: `field ${required ? 'f-req' : 'f-opt'}` }, this.label(name, s, required, path), s.description ? h('div', { class: 'f-desc', text: s.description }) : null, control, hint ? h('div', { class: 'hint', text: hint }) : null, errEl);
  }
  buildField(name, schema, init, path, required, depth) {
    const n = JsonSchemaFormRenderer.normalize(schema); const s = n.s;
    const errEl = h('div', { class: 'field-err', hidden: true });
    const setErr = (ctrl, msg) => { if (msg) { errEl.textContent = msg; errEl.hidden = false; ctrl && ctrl.classList.add('invalid'); } else { errEl.hidden = true; ctrl && ctrl.classList.remove('invalid'); } };
    const label = s.title || name || 'valor';
    const initOrDef = init !== undefined ? init : (required && s.default !== undefined ? s.default : undefined);
    const ex = Array.isArray(s.examples) ? s.examples[0] : s.example;
    const ph = s.default !== undefined ? `Por defecto: ${typeof s.default === 'string' ? s.default : JSON.stringify(s.default)}` : (ex !== undefined ? `Ej.: ${typeof ex === 'string' ? ex : JSON.stringify(ex)}` : '');
    if (n.kind === 'object' && depth < 4) return this.buildObject(s, init, path, required, depth + 1, false, name);
    if (n.kind === 'string') {
      const fmt = s.format; let type = 'text';
      if (fmt === 'date') type = 'date'; else if (fmt === 'date-time') type = 'datetime-local'; else if (fmt === 'email') type = 'email'; else if (fmt === 'uri' || fmt === 'url') type = 'url'; else if (fmt === 'time') type = 'time';
      const long = (s.maxLength || 0) > 200 || /description|body|comment|text|content|message/i.test(name || '');
      const ctrl = long && type === 'text' ? h('textarea', { class: 'textarea', id: this.id(path), placeholder: ph, rows: 3 }) : h('input', { class: 'input', id: this.id(path), type, placeholder: ph, step: type === 'datetime-local' ? 1 : null });
      if (initOrDef !== undefined && initOrDef !== null) ctrl.value = type === 'datetime-local' ? String(initOrDef).replace(/(\.\d+)?(Z|[+-]\d\d:?\d\d)$/, '').slice(0, 19) : String(initOrDef);
      if (s.maxLength) ctrl.maxLength = s.maxLength;
      const field = this.wrapField(name, s, required, path, ctrl, errEl);
      return { el: field, get: (errors) => {
        let v = ctrl.value; setErr(ctrl, null);
        if (v === '' ) { if (required) { setErr(ctrl, 'Campo obligatorio'); errors.push(`${label}: obligatorio`); } return { present: false }; }
        if (type === 'datetime-local') { const d = new Date(v); if (isNaN(d)) { setErr(ctrl, 'Fecha no válida'); errors.push(`${label}: fecha no válida`); return { present: false }; } v = d.toISOString(); }
        if (s.minLength && v.length < s.minLength) { setErr(ctrl, `Mínimo ${s.minLength} caracteres`); errors.push(`${label}: longitud mínima ${s.minLength}`); }
        if (s.maxLength && v.length > s.maxLength) { setErr(ctrl, `Máximo ${s.maxLength} caracteres`); errors.push(`${label}: longitud máxima ${s.maxLength}`); }
        if (s.pattern) { try { if (!new RegExp(s.pattern, 'u').test(v)) { setErr(ctrl, `No cumple el patrón ${s.pattern}`); errors.push(`${label}: patrón`); } } catch (_) { } }
        return { present: true, value: v };
      } };
    }
    if (n.kind === 'number' || n.kind === 'integer') {
      const ctrl = h('input', { class: 'input', id: this.id(path), type: 'number', placeholder: ph, step: n.kind === 'integer' ? 1 : 'any', min: s.minimum, max: s.maximum });
      if (initOrDef !== undefined && initOrDef !== null) ctrl.value = String(initOrDef);
      return { el: this.wrapField(name, s, required, path, ctrl, errEl), get: (errors) => {
        setErr(ctrl, null); const raw = ctrl.value.trim();
        if (raw === '') { if (required) { setErr(ctrl, 'Campo obligatorio'); errors.push(`${label}: obligatorio`); } return { present: false }; }
        const v = Number(raw);
        if (!isFinite(v)) { setErr(ctrl, 'Número no válido'); errors.push(`${label}: número no válido`); return { present: false }; }
        if (n.kind === 'integer' && !Number.isInteger(v)) { setErr(ctrl, 'Debe ser un entero'); errors.push(`${label}: debe ser entero`); }
        if (s.minimum !== undefined && v < s.minimum) { setErr(ctrl, `Mínimo ${s.minimum}`); errors.push(`${label}: mínimo ${s.minimum}`); }
        if (s.maximum !== undefined && v > s.maximum) { setErr(ctrl, `Máximo ${s.maximum}`); errors.push(`${label}: máximo ${s.maximum}`); }
        if (s.exclusiveMinimum !== undefined && typeof s.exclusiveMinimum === 'number' && v <= s.exclusiveMinimum) { setErr(ctrl, `Debe ser > ${s.exclusiveMinimum}`); errors.push(`${label}: > ${s.exclusiveMinimum}`); }
        if (s.exclusiveMaximum !== undefined && typeof s.exclusiveMaximum === 'number' && v >= s.exclusiveMaximum) { setErr(ctrl, `Debe ser < ${s.exclusiveMaximum}`); errors.push(`${label}: < ${s.exclusiveMaximum}`); }
        return { present: true, value: v };
      } };
    }
    if (n.kind === 'boolean') {
      if (required) {
        const cb = h('input', { type: 'checkbox', id: this.id(path) }); cb.checked = initOrDef === true;
        const ctrl = h('label', { class: 'switch' }, cb, h('span', { class: 'sl' }), h('span', { text: 'true / false' }));
        cb.addEventListener('change', () => { ctrl.lastChild.textContent = cb.checked ? 'true' : 'false'; }); ctrl.lastChild.textContent = cb.checked ? 'true' : 'false';
        return { el: this.wrapField(name, s, required, path, ctrl, errEl), get: () => ({ present: true, value: cb.checked }) };
      }
      const sel = h('select', { class: 'select', id: this.id(path) }, h('option', { value: '', text: '— no enviar —' }), h('option', { value: 'true', text: 'true' }), h('option', { value: 'false', text: 'false' }));
      if (init === true) sel.value = 'true'; else if (init === false) sel.value = 'false';
      return { el: this.wrapField(name, s, required, path, sel, errEl), get: () => sel.value === '' ? { present: false } : { present: true, value: sel.value === 'true' } };
    }
    if (n.kind === 'enum' || n.kind === 'const') {
      const vals = n.kind === 'const' ? [s.const] : s.enum;
      const sel = h('select', { class: 'select', id: this.id(path) }, h('option', { value: '', text: required ? '— seleccione —' : '— no enviar —' }), vals.map((v, i) => h('option', { value: String(i), text: typeof v === 'string' ? v : JSON.stringify(v) })));
      const idx = vals.findIndex(v => JSON.stringify(v) === JSON.stringify(initOrDef)); if (idx >= 0) sel.value = String(idx);
      if (n.kind === 'const' && required) sel.value = '0';
      return { el: this.wrapField(name, s, required, path, sel, errEl), get: (errors) => {
        setErr(sel, null);
        if (sel.value === '') { if (required) { setErr(sel, 'Seleccione un valor'); errors.push(`${label}: obligatorio`); } return { present: false }; }
        return { present: true, value: vals[Number(sel.value)] };
      } };
    }
    if (n.kind === 'array') {
      const list = h('div', { class: 'arr-list' }); const it = n.item;
      const rows = [];
      const addRow = (val) => {
        const sub = this.buildField('', Object.assign({}, it.s, { description: undefined, title: undefined }), val, `${path}[${rows.length}]`, true, depth + 1);
        const ctrlEl = sub.el.querySelector('input,select,textarea');
        const row = h('div', { class: 'arr-item' }, ctrlEl, h('button', { class: 'btn btn-ghost btn-xs', type: 'button', title: 'Eliminar', icon: 'x', onclick: () => { const i = rows.indexOf(entry); rows.splice(i, 1); row.remove(); } }));
        const entry = { row, get: (errs) => sub.get(errs) }; rows.push(entry); list.appendChild(row);
      };
      (Array.isArray(init) ? init : []).forEach(v => addRow(v));
      const add = h('button', { class: 'btn btn-ghost btn-xs', type: 'button', icon: 'plus', onclick: () => addRow(undefined) }, 'Añadir elemento');
      const ctrl = h('div', { class: 'stack', style: { gap: '6px' } }, list, h('div', null, add));
      return { el: this.wrapField(name, s, required, path, ctrl, errEl), get: (errors) => {
        errEl.hidden = true; const vals = [];
        rows.forEach(r => { const e2 = []; const v = r.get(e2); if (v.present) vals.push(v.value); });
        if (!vals.length) { if (required) { errEl.textContent = 'Añada al menos un elemento'; errEl.hidden = false; errors.push(`${label}: obligatorio`); } return { present: false }; }
        if (s.minItems && vals.length < s.minItems) { errEl.textContent = `Mínimo ${s.minItems} elementos`; errEl.hidden = false; errors.push(`${label}: mínimo ${s.minItems} elementos`); }
        if (s.maxItems && vals.length > s.maxItems) { errEl.textContent = `Máximo ${s.maxItems} elementos`; errEl.hidden = false; errors.push(`${label}: máximo ${s.maxItems} elementos`); }
        if (s.uniqueItems && new Set(vals.map(v => JSON.stringify(v))).size !== vals.length) { errEl.textContent = 'Los elementos deben ser únicos'; errEl.hidden = false; errors.push(`${label}: elementos repetidos`); }
        return { present: true, value: vals };
      } };
    }
    // Esquemas complejos: editor JSON del campo.
    const ta = h('textarea', { class: 'textarea code', id: this.id(path), rows: 4, placeholder: n.jsonType === 'array' ? '[ … ]' : (n.jsonType === 'object' ? '{ … }' : 'Valor JSON'), style: { minHeight: '90px' } });
    if (initOrDef !== undefined) ta.value = JSON.stringify(initOrDef, null, 2);
    const note = h('div', { class: 'hint', text: 'Esquema complejo: introduzca el valor en formato JSON.' });
    const schemaView = h('details', { class: 'panel', style: { marginTop: '4px' } }, h('summary', null, h('span', { class: 'small', text: 'Ver esquema del campo' })), h('div', { class: 'panel-body' }, jsonPre(s)));
    return { el: this.wrapField(name, s, required, path, h('div', { class: 'stack', style: { gap: '6px' } }, ta, note, schemaView), errEl), get: (errors) => {
      setErr(ta, null); const raw = ta.value.trim();
      if (!raw) { if (required) { setErr(ta, 'Campo obligatorio'); errors.push(`${label}: obligatorio`); } return { present: false }; }
      try { const v = JSON.parse(raw);
        if (n.jsonType === 'array' && !Array.isArray(v)) { setErr(ta, 'Debe ser un array JSON'); errors.push(`${label}: debe ser array`); }
        if (n.jsonType === 'object' && !Util.isObj(v)) { setErr(ta, 'Debe ser un objeto JSON'); errors.push(`${label}: debe ser objeto`); }
        return { present: true, value: v };
      } catch (e) { setErr(ta, 'JSON no válido'); errors.push(`${label}: JSON no válido`); return { present: false }; }
    } };
  }
  buildObject(schema, init, path, required, depth, isRoot, name) {
    const s = schema || {}; const props = s.properties || {}; const req = Array.isArray(s.required) ? s.required : [];
    const initObj = Util.isObj(init) ? init : {};
    const keys = Object.keys(props).sort((a, b) => (req.includes(b) ? 1 : 0) - (req.includes(a) ? 1 : 0));
    const children = keys.map(k => ({ k, f: this.buildField(k, props[k], initObj[k], path ? `${path}.${k}` : k, req.includes(k), depth) }));
    const extraKeys = Object.keys(initObj).filter(k => !props[k]);
    const body = h('div', { class: 'f-row' }, children.map(c => c.f.el));
    let el;
    if (isRoot) el = keys.length ? body : h('div', { class: 'notice info', icon: 'info' }, h('div', { text: 'La herramienta no declara parámetros de entrada.' }));
    else el = h('fieldset', null, h('legend', null, h('span', { text: s.title || name }), ' ', h('span', { class: `tag ${required ? 'req' : 'opt'}`, text: required ? 'obligatorio' : 'opcional' }), ' ', h('span', { class: 'tag', text: 'object' })), s.description ? h('div', { class: 'f-desc', text: s.description }) : null, body);
    if (extraKeys.length && isRoot) el = h('div', { class: 'stack' }, el, h('div', { class: 'notice warn', icon: 'alert' }, h('div', { text: `Propiedades no declaradas en el esquema conservadas desde el editor JSON: ${extraKeys.join(', ')}` })));
    return { el, get: (errors) => {
      const out = {}; let any = false;
      children.forEach(c => { const r = c.f.get(errors); if (r.present) { out[c.k] = r.value; any = true; } });
      extraKeys.forEach(k => { out[k] = initObj[k]; any = true; });
      if (!any && !required && !isRoot) return { present: false };
      return { present: true, value: out };
    } };
  }
}

/* ------------------------------ UI helpers ------------------------------ */
const UI = {
  toast(title, msg = '', type = 'info', ms = 4500) {
    const t = h('div', { class: `toast ${type}`, role: 'status' }, h('div', { style: { flex: '1' } }, h('b', { text: title }), msg ? h('div', { class: 'small', text: msg }) : null), h('button', { class: 'x', 'aria-label': 'Cerrar', text: '×', onclick: () => t.remove() }));
    $('#toasts').appendChild(t); if (ms) setTimeout(() => t.remove(), ms);
  },
  modal({ title, body, actions = [], size = '' }) {
    return new Promise(resolve => {
      const close = (v) => { back.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape') close(false); };
      const foot = h('div', { class: 'modal-foot' }, (actions.length ? actions : [{ label: 'Cerrar', cls: 'btn-ghost', value: false }]).map(a => h('button', { class: `btn ${a.cls || 'btn-ghost'}`, type: 'button', onclick: () => close(a.value) }, a.label)));
      const back = h('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) close(false); } },
        h('div', { class: `modal ${size}`, role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
          h('div', { class: 'modal-head' }, h('h3', { text: title }), h('button', { class: 'icon-btn', 'aria-label': 'Cerrar', icon: 'x', onclick: () => close(false) })),
          h('div', { class: 'modal-body' }, body), foot));
      $('#modal-root').appendChild(back); document.addEventListener('keydown', onKey);
      const primary = foot.querySelector('.btn-primary,.btn-danger'); (primary || foot.lastChild).focus();
    });
  },
  confirm(title, body, okLabel = 'Confirmar', danger = false) {
    return this.modal({ title, body, size: 'sm', actions: [{ label: 'Cancelar', cls: 'btn-ghost', value: false }, { label: okLabel, cls: danger ? 'btn-danger' : 'btn-primary', value: true }] });
  },
  showJson(title, v) { return this.modal({ title, body: h('div', { class: 'stack' }, h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost btn-sm', icon: 'copy', onclick: () => Util.copy(Util.pretty(v)) }, 'Copiar JSON')), jsonPre(v)) }); },
  busy(btn, on, label) {
    if (!btn) return;
    if (on) { btn.dataset.label = btn.dataset.label || btn.innerHTML; btn.disabled = true; btn.classList.add('busy'); btn.replaceChildren(h('span', { class: `spinner ${btn.classList.contains('btn-primary') ? 'light' : ''}` }), label || 'Procesando…'); }
    else { btn.disabled = false; btn.classList.remove('busy'); if (btn.dataset.label) { btn.innerHTML = btn.dataset.label; delete btn.dataset.label; } }
  },
  outcomeTag(rec) { const o = OUTCOMES[rec.outcome] || OUTCOMES.pending; return h('span', { class: `tag ${o.cls}`, text: o.label }); },
  httpTag(code) { if (code == null) return h('span', { class: 'tag', text: 'sin HTTP' }); return h('span', { class: `tag ${code < 300 ? 'ok' : code < 400 ? 'warn' : 'err'}`, text: `HTTP ${code}` }); },
  errorNotice(e, extra) {
    const rec = e && e.rec; const kind = e && e.kind;
    const title = ({ network: 'Error de red o CORS', timeout: 'Tiempo de espera agotado', auth: 'Autenticación necesaria', config: 'Configuración incompleta', protocol: 'Error devuelto por el servicio', aborted: 'Petición cancelada' })[kind] || 'Error';
    const n = h('div', { class: `notice ${kind === 'config' || kind === 'aborted' ? 'warn' : 'err'}`, icon: 'alert' }, h('div', null, h('p', null, h('b', { text: title + '. ' }), h('span', { text: e.message })), rec && rec.protocolError ? h('p', { class: 'small mono', text: `code: ${rec.protocolError.code ?? '—'} · message: ${rec.protocolError.message || '—'}` }) : null, extra || null,
      kind === 'config' ? h('p', null, h('a', { href: '#/config', text: 'Ir a Configuración →' })) : null));
    return n;
  }
};

/* ------------------------------ Inspector técnico ------------------------------ */
const Inspector = {
  create(moduleKey, title = 'Inspector técnico de invocaciones') {
    const state = { sel: null };
    const body = h('div', { class: 'panel-body' });
    const countTag = h('span', { class: 'tag', text: '0' });
    const det = h('details', { class: 'panel inspector' }, h('summary', null, h('span', { icon: 'chevRight', class: 'chev-wrap' }), h('span', { icon: 'terminal' }), h('span', { class: 'grow', text: title }), countTag), body);
    $$('.chev-wrap svg', det).forEach(s => s.classList.add('chev')); $$('summary > span > svg', det).forEach(s => { s.style.width = '18px'; s.style.height = '18px'; });
    const render = () => {
      const recs = ActivityMonitor.forModule(moduleKey);
      countTag.textContent = `${recs.length} ${recs.length === 1 ? 'invocación' : 'invocaciones'}`;
      body.replaceChildren();
      if (!recs.length) { body.appendChild(h('div', { class: 'empty' }, h('h4', { text: 'Sin invocaciones todavía' }), h('p', { text: 'Las peticiones y respuestas reales de este módulo aparecerán aquí.' }))); return; }
      if (!state.sel || !recs.some(r => r.id === state.sel)) state.sel = recs[recs.length - 1].id;
      const sel = h('select', { class: 'select ins-sel', 'aria-label': 'Seleccionar invocación', onchange: () => { state.sel = Number(sel.value); state.pinned = true; render(); } },
        recs.slice().reverse().map(r => h('option', { value: r.id, text: `#${r.id} · ${Util.fmtTime(r.ts)} · ${r.operation}${r.role ? ' · ' + ROLES[r.role].label : ''} · ${r.httpStatus ? 'HTTP ' + r.httpStatus : (OUTCOMES[r.outcome] || {}).label}` })));
      sel.value = String(state.sel);
      body.appendChild(h('div', { class: 'ins-bar' }, sel));
      body.appendChild(this.detail(recs.find(r => r.id === state.sel)));
    };
    Bus.on('activity', (rec) => { if (!rec || rec.module === moduleKey) { if (rec && rec.outcome === 'pending') state.sel = rec.id; if (det.open || !rec) render(); else countTag.textContent = `${ActivityMonitor.forModule(moduleKey).length} ${ActivityMonitor.forModule(moduleKey).length === 1 ? 'invocación' : 'invocaciones'}`; } });
    det.addEventListener('toggle', () => { if (det.open) render(); });
    render();
    return det;
  },
  contextRows(rec) {
    const c = rec.context || {}; const rows = [];
    const add = (k, v) => { if (v !== undefined && v !== null && v !== '') rows.push([k, v]); };
    add('Correlation ID', c.correlationId); add('Request ID (JSON-RPC)', c.requestId); add('Message ID', c.messageId);
    add('Task ID', c.taskId); add('Estado de la tarea', c.taskState); add('Context ID', c.contextId); add('Session ID', c.sessionId); add('ADK session (respuesta)', c.adkSessionId);
    add('Mcp-Session-Id', c.mcpSessionId); add('MCP-Protocol-Version', c.protocolVersion); add('Método MCP', c.mcpMethod); add('Herramienta', c.toolName);
    if (rec.role) add('Rol activo', ROLES[rec.role].label);
    add('Modelo solicitado', c.modelRequested); add('Modelo devuelto', c.modelReturned); add('Response ID', c.responseId);
    return rows;
  },
  detail(rec) {
    if (!rec) return h('div');
    const reqJson = Util.tryJson(rec.reqBody || '');
    const reqHdr = h('table', { class: 'hdr-table' }, Object.entries(rec.reqHeaders || {}).map(([k, v]) => h('tr', null, h('td', { text: k }), h('td', { text: v }))));
    const resHdr = rec.resHeaders && Object.keys(rec.resHeaders).length ? h('table', { class: 'hdr-table' }, Object.entries(rec.resHeaders).map(([k, v]) => h('tr', null, h('td', { text: k }), h('td', { text: v })))) : h('div', { class: 'small muted', text: rec.httpStatus ? 'El navegador sólo expone las cabeceras permitidas por CORS (Access-Control-Expose-Headers).' : 'Sin respuesta HTTP.' });
    const ctx = this.contextRows(rec);
    const respPayload = rec.resJson !== undefined && rec.resJson !== null ? rec.resJson : (rec.resText || null);
    const actions = h('div', { class: 'row', style: { marginBottom: '12px' } },
      h('button', { class: 'btn btn-ghost btn-sm', icon: 'copy', onclick: () => Util.copy(`${rec.method} ${rec.url}\n${Object.entries(rec.reqHeaders || {}).map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${reqJson ? JSON.stringify(reqJson, null, 2) : (rec.reqBody || '')}`) }, 'Copiar request'),
      h('button', { class: 'btn btn-ghost btn-sm', icon: 'copy', disabled: !rec.resText, onclick: () => Util.copy(rec.resText || '') }, 'Copiar respuesta'),
      h('button', { class: 'btn btn-ghost btn-sm', icon: 'json', disabled: rec.resJson === undefined, onclick: () => Util.copy(JSON.stringify(rec.resJson, null, 2)) }, 'Copiar JSON formateado'),
      h('button', { class: 'btn btn-ghost btn-sm', icon: 'terminal', disabled: !rec.url, onclick: () => UI.modal({ title: 'Comando curl equivalente', body: h('div', { class: 'stack' }, h('div', { class: 'notice info', icon: 'info' }, h('div', { text: 'Las credenciales se han sustituido por variables de entorno (p. ej. $CLIENT_SECRET). Defínalas antes de ejecutar el comando.' })), jsonPre(HttpClient.curl(rec), 'raw'), h('div', null, h('button', { class: 'btn btn-primary btn-sm', icon: 'copy', onclick: () => Util.copy(HttpClient.curl(rec)) }, 'Copiar curl'))) }) }, 'Generar curl'));
    const resSummary = h('div', { class: 'row', style: { marginBottom: '8px' } }, UI.httpTag(rec.httpStatus), UI.outcomeTag(rec), rec.duration != null ? h('span', { class: 'tag slate', text: `⏱ ${Util.fmtMs(rec.duration)}` }) : null, rec.size != null ? h('span', { class: 'tag', text: `≈ ${Util.fmtBytes(rec.size)}` }) : null, rec.contentType ? h('span', { class: 'tag', text: rec.contentType.split(';')[0] }) : null, rec.sseEvents ? h('span', { class: 'tag info', text: `SSE · ${rec.sseEvents.length} evento(s)` }) : null);
    return h('div', null, actions,
      h('div', { class: 'ins-grid' },
        h('div', { class: 'ins-sec stack' },
          h('h5', { text: 'Request' }),
          h('div', { class: 'row' }, h('span', { class: `method ${rec.method}`, text: rec.method }), h('span', { class: 'small muted', text: Util.fmtDateTime(rec.ts) })),
          h('div', { class: 'ins-url', text: rec.url || '(sin URL)' }),
          h('div', { class: 'flabel', text: 'Cabeceras (credenciales enmascaradas)' }), reqHdr,
          rec.reqBody ? h('div', { class: 'flabel', text: 'Payload' }) : null, rec.reqBody ? jsonPre(reqJson !== undefined ? reqJson : rec.reqBody) : null),
        h('div', { class: 'ins-sec stack' },
          h('h5', { text: 'Response' }), resSummary,
          rec.errorMessage ? h('div', { class: `notice ${rec.outcome === 'success' ? 'info' : 'err'}`, icon: 'alert' }, h('div', { text: rec.errorMessage })) : null,
          rec.protocolError ? h('div', null, h('div', { class: 'flabel', text: 'Error de protocolo' }), jsonPre(rec.protocolError)) : null,
          h('div', { class: 'flabel', text: 'Cabeceras accesibles desde el navegador' }), resHdr,
          respPayload !== null ? h('div', { class: 'flabel', text: rec.resJson !== undefined ? 'Payload (JSON formateado)' : 'Payload original' }) : null,
          respPayload !== null ? jsonPre(respPayload) : null,
          rec.resJson !== undefined && rec.resText && rec.resText.length < 200000 ? h('details', { class: 'panel' }, h('summary', null, h('span', { class: 'small', text: 'Ver payload original sin formatear' })), h('div', { class: 'panel-body' }, jsonPre(rec.resText, 'raw'))) : null)),
      ctx.length ? h('div', { class: 'ins-sec mt' }, h('h5', { text: 'Información contextual' }), h('dl', { class: 'kv' }, ctx.map(([k, v]) => [h('dt', { text: k }), h('dd', { class: 'mono', text: String(v) })]))) : null);
  }
};
