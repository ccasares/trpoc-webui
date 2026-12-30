'use strict';
/* =====================================================================
   Técnicas Reunidas | Agent Fabric Experience
   Aplicación de un único fichero servida por server.js, que además ofrece el servicio de token de Entra ID (/api/token). Configuración y tokens en cookies locales (o localStorage si no hay cookies); historial sólo en memoria.
   ===================================================================== */

/* ------------------------------ Utilidades ------------------------------ */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const ICON_PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M10 21v-6h4v6"/>',
  tool: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3.6 17.2a1.9 1.9 0 0 0 2.7 2.7l5.7-5.7a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.5-.5-2.4z"/>',
  copilot: '<path d="M21 12a8.5 8.5 0 0 1-12.4 7.6L3 21l1.5-5.2A8.5 8.5 0 1 1 21 12z"/><path d="M12 8.2l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9z"/>',
  cloud: '<path d="M7 18.5h10.5a4 4 0 0 0 .6-8 6 6 0 0 0-11.6 1.7A3.2 3.2 0 0 0 7 18.5z"/>',
  route: '<circle cx="6" cy="5" r="2.2"/><circle cx="6" cy="19" r="2.2"/><circle cx="18" cy="12" r="2.2"/><path d="M6 7.2v9.6"/><path d="M6 10c0 2 2 2 5 2h4.8"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 13 9 5 9-5"/>',
  activity: '<path d="M3 12h4l2.5-7 5 14L17 12h4"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  chevLeft: '<path d="m15 6-6 6 6 6"/>',
  chevRight: '<path d="m9 6 6 6-6 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  userEdit: '<circle cx="10" cy="8" r="4"/><path d="M3 21a7 7 0 0 1 10.5-6"/><path d="m17.5 13.5 3 3L16 21h-3v-3z"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  key: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 9.3-9.3"/><path d="m17 6 3 3"/><path d="m14.5 8.5 2 2"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.4 8.3 8 9 4.6-.7 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/>',
  plug: '<path d="M9 2v6M15 2v6"/><path d="M6 8h12v4a6 6 0 0 1-12 0z"/><path d="M12 18v4"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
  terminal: '<path d="m5 8 4 4-4 4"/><path d="M12 17h7"/><rect x="2" y="3" width="20" height="18" rx="2"/>',
  refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.3L3 16"/><path d="M3 12a9 9 0 0 1 15.5-6.3L21 8"/><path d="M21 3v5h-5"/><path d="M3 21v-5h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4.5"/><path d="M12 17.5v.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/><path d="M12 7.6v.01"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 20h16"/>',
  upload: '<path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M4 20h16"/>',
  file: '<path d="M14 3H6v18h12V7z"/><path d="M14 3v4h4"/><path d="M9 13h6M9 17h4"/>',
  sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
  send: '<path d="M21 3 10 14"/><path d="M21 3 14.5 21l-4.5-7-7-4.5z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  code: '<path d="m8 7-5 5 5 5"/><path d="m16 7 5 5-5 5"/><path d="m14 4-4 16"/>',
  coins: '<ellipse cx="9" cy="7" rx="6" ry="3"/><path d="M3 7v4c0 1.7 2.7 3 6 3s6-1.3 6-3V7"/><path d="M9 14v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-4c0-1.6-2.4-2.9-5.5-3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18z"/>',
  link: '<path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  network: '<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="17" width="6" height="5" rx="1"/><rect x="16" y="17" width="6" height="5" rx="1"/><path d="M12 7v5M5 17v-3h14v3"/>',
  eye2: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5h4"/>',
  card: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2.2"/><path d="M5.5 16.5a3.8 3.8 0 0 1 7 0"/><path d="M15 9h3M15 13h3"/>',
  chat: '<path d="M4 5h16v11H8l-4 4z"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  compare: '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="16" rx="1.5"/>',
  filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
  json: '<path d="M8 3H7a2 2 0 0 0-2 2v4a2 2 0 0 1-2 2 2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1"/><path d="M16 3h1a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2 2 2 0 0 0-2 2v4a2 2 0 0 1-2 2h-1"/>',
  form: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M7 8h10M7 12h10M7 16h6"/>',
  building: '<path d="M4 21V5l8-3v19"/><path d="M12 8l8 3v10"/><path d="M8 8v.01M8 12v.01M8 16v.01M16 14v.01M16 18v.01"/><path d="M2 21h20"/>',
  gateway: '<path d="M12 2 3 6v6c0 5 3.8 9 9 10 5.2-1 9-5 9-10V6z"/><path d="M8 12h8M12 8v8"/>',
  brain: '<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 3 3h0a2 2 0 0 0 3-1.7V5.7A2 2 0 0 0 9 4z"/><path d="M15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-3 3 2 2 0 0 1-3-1.7"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'
};
function icon(name, cls = '') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
}

/** Constructor de DOM seguro: el texto siempre se inserta como textContent. */
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'icon') el.insertAdjacentHTML('afterbegin', icon(v)); // iconos internos de confianza
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  appendChildren(el, children);
  return el;
}
function appendChildren(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.appendChild(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}
/** Inserta marcado estático interno (nunca datos de APIs). */
function staticHTML(el, html) { el.innerHTML = html; hydrateIcons(el); return el; }
function hydrateIcons(root) { $$('[data-icon]', root).forEach(e => { if (!e.dataset.iconDone) { e.insertAdjacentHTML('afterbegin', icon(e.dataset.icon)); e.dataset.iconDone = '1'; } }); }

const Util = {
  uuid() {
    if (window.crypto && crypto.randomUUID) { try { return crypto.randomUUID(); } catch (_) { /* contexto no seguro */ } }
    const b = new Uint8Array(16); crypto.getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
    const x = Array.from(b, v => v.toString(16).padStart(2, '0')).join('');
    return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
  },
  randInt() { const a = new Uint32Array(1); crypto.getRandomValues(a); return 10000000 + (a[0] % 89999999); },
  fmtMs(ms) { if (ms == null || isNaN(ms)) return '—'; return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(ms < 10000 ? 2 : 1)} s`; },
  fmtBytes(n) { if (n == null) return '—'; if (n < 1024) return `${n} B`; if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`; return `${(n / 1048576).toFixed(2)} MB`; },
  fmtTime(d) { if (!d) return '—'; d = new Date(d); return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' }); },
  fmtDateTime(d) { if (!d) return '—'; d = new Date(d); return d.toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }); },
  fmtDuration(sec) {
    if (sec == null) return '—'; if (sec <= 0) return 'caducado';
    const hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = Math.floor(sec % 60);
    return hh ? `${hh} h ${String(mm).padStart(2, '0')} min` : `${mm} min ${String(ss).padStart(2, '0')} s`;
  },
  fmtNum(n) { return n == null ? '—' : Number(n).toLocaleString('es-ES'); },
  ago(d) {
    if (!d) return '—'; const s = Math.round((Date.now() - new Date(d)) / 1000);
    if (s < 5) return 'ahora mismo'; if (s < 60) return `hace ${s} s`; if (s < 3600) return `hace ${Math.floor(s / 60)} min`; return `hace ${Math.floor(s / 3600)} h`;
  },
  tryJson(t) { if (typeof t !== 'string') return undefined; const s = t.trim(); if (!s || !/^[\[{"]/.test(s)) return undefined; try { return JSON.parse(s); } catch (_) { return undefined; } },
  pretty(v) { try { return typeof v === 'string' ? v : JSON.stringify(v, null, 2); } catch (_) { return String(v); } },
  byteLen(s) { try { return new TextEncoder().encode(s || '').length; } catch (_) { return (s || '').length; } },
  get(o, path) { return path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o); },
  isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); },
  trunc(s, n) { s = String(s ?? ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; },
  clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); },
  mask(v) { if (!v) return ''; const s = String(v); return s.length <= 8 ? '••••••' : `${s.slice(0, 4)}••••••${s.slice(-2)}`; },
  joinUrl(base, ...parts) {
    let u = String(base || '').trim().replace(/\/+$/, '');
    for (const p of parts) { if (p == null || p === '') continue; u += '/' + String(p).trim().replace(/^\/+/, ''); }
    return u;
  },
  isHttpUrl(u) { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:'; } catch (_) { return false; } },
  async copy(text) {
    try { await navigator.clipboard.writeText(text); }
    catch (_) {
      const ta = h('textarea', { style: { position: 'fixed', opacity: '0' } }); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } finally { ta.remove(); }
    }
    UI.toast('Copiado al portapapeles', '', 'ok', 1800);
  },
  download(name, content, mime) {
    const blob = new Blob([content], { type: mime }); const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name }); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  },
  decodeJwt(token) {
    try {
      const p = token.split('.'); if (p.length < 2) return null;
      const b = p[1].replace(/-/g, '+').replace(/_/g, '/'); const pad = b + '='.repeat((4 - b.length % 4) % 4);
      const json = decodeURIComponent(Array.from(atob(pad), c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''));
      return JSON.parse(json);
    } catch (_) { return null; }
  },
  /** Decodifica cabecera y payload de un JWT (sin verificar la firma). */
  decodeJwtParts(token) {
    const dec = (seg) => { const b = seg.replace(/-/g, '+').replace(/_/g, '/'); const pad = b + '='.repeat((4 - b.length % 4) % 4); return JSON.parse(decodeURIComponent(Array.from(atob(pad), c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join(''))); };
    try { const p = String(token).split('.'); if (p.length < 2) return null; return { header: dec(p[0]), payload: dec(p[1]), signatureLength: (p[2] || '').length }; } catch (_) { return null; }
  },
  debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
};

/* ------------------------------ Event bus ------------------------------ */
const Bus = {
  map: {},
  on(ev, fn) { (this.map[ev] = this.map[ev] || []).push(fn); return () => { this.map[ev] = this.map[ev].filter(f => f !== fn); }; },
  emit(ev, data) { (this.map[ev] || []).forEach(fn => { try { fn(data); } catch (e) { console.error(e); } }); }
};

/* ------------------------------ AppState ------------------------------ */
const ROLES = {
  colaborador: { key: 'colaborador', label: 'Colaborador', desc: 'Identidad con permisos de colaboración', icon: 'userEdit' },
  lector: { key: 'lector', label: 'Lector', desc: 'Identidad con permisos de lectura', icon: 'eye' },
  compras: { key: 'compras', label: 'Compras', desc: 'Identidad del área de Compras', icon: 'coins' },
  ingenieria: { key: 'ingenieria', label: 'Ingeniería', desc: 'Identidad del área de Ingeniería', icon: 'building' }
};
/* Identidades seleccionables en el MCP Tool Explorer. El resto se usará en otros casos de uso. */
const MCP_ROLES = ['colaborador', 'lector'];
const ROLE_USES = { colaborador: 'MCP Tool Explorer', lector: 'MCP Tool Explorer', compras: 'Caso de uso pendiente de definir', ingenieria: 'Caso de uso pendiente de definir' };
const roleCap = (r) => r.charAt(0).toUpperCase() + r.slice(1);
/** Claves de configuración del Client ID / Client Secret de una identidad. */
const credKeys = (role) => ({ id: `entraClientId${roleCap(role)}`, secret: `entraSecret${roleCap(role)}` });
const MODULES = {
  inicio: { label: 'Inicio', icon: 'home' },
  mcp: { label: 'MCP Tool Explorer', icon: 'tool', color: '#5f7997' },
  copilot: { label: 'Copilot Studio Agent', icon: 'copilot', color: '#00a0df' },
  gcp: { label: 'Google Cloud Agent', icon: 'cloud', color: '#469ba9' },
  semantic: { label: 'LLM Semantic Routing', icon: 'route', color: '#9ec60d' },
  models: { label: 'LLM Model Routing', icon: 'layers', color: '#74d1e0' },
  monitor: { label: 'Monitor de actividad', icon: 'activity' },
  config: { label: 'Configuración', icon: 'gear' }
};

const AppState = {
  mcp: { role: 'colaborador', tab: 'server', selectedTool: null, searchResults: null, lastSearchRec: null, compare: null },
  copilot: { epoch: 0, contextId: null, taskId: null, taskState: null, mode: 'sync', pollMode: 'auto', polling: null, messages: [], busy: false, agentCard: null },
  gcp: { epoch: 0, contextId: null, taskId: null, taskState: null, busy: false, usage: null, agentCard: null, lastLatency: null },
  semantic: { busy: false, last: null, expected: null },
  models: { tab: 'single', selected: null, compareSel: [], busy: false, last: null, compare: null },
  monitor: { filterModule: '', filterOutcome: '', q: '', sort: 'ts', dir: 'desc', expanded: new Set() },
  importReport: null
};

/* ------------------------------ ConfigurationManager ------------------------------ */
const DEFAULT_MODELS = [
  { id: 'custom-gemini/gemini-4-carbon', label: 'Google Gemini 4 Carbon', provider: 'Google Gemini', source: 'Postman · Model routing (gemini-4-carbon)' },
  { id: 'msfoundryopenai/gpt-5.4', label: 'Azure AI Foundry GPT-5.4', provider: 'Azure AI Foundry (OpenAI)', source: 'Postman · Model routing (gpt-5.4)' },
  { id: 'anthropic/claude-haiku-5-5', label: 'Anthropic Claude Haiku 5.5', provider: 'Anthropic', source: 'Postman · Model routing (gpt-5.4 nano -fallback-) — el payload solicita este modelo' }
];
const PROVIDER_NAMES = { 'custom-gemini': 'Google Gemini', gemini: 'Google Gemini', google: 'Google', msfoundryopenai: 'Azure AI Foundry (OpenAI)', azure: 'Azure', openai: 'OpenAI', anthropic: 'Anthropic', bedrock: 'AWS Bedrock', mistral: 'Mistral' };

const CONFIG_GROUPS = [
  { key: 'general', title: 'Omni Gateway (general)', icon: 'gateway', desc: 'Parámetros comunes de MuleSoft Omni Gateway utilizados por Copilot Studio A2A.' },
  { key: 'copilot', title: 'Copilot Studio', icon: 'copilot', desc: 'Agente de Microsoft Copilot Studio expuesto mediante A2A a través de Omni Gateway.' },
  { key: 'gcp', title: 'Google Cloud Agent', icon: 'cloud', desc: 'Agente de Google Cloud (ADK / Agent Engine) expuesto mediante A2A a través de Omni Gateway.' },
  { key: 'llm', title: 'LLM Model Proxies', icon: 'layers', desc: 'Model Proxies de MuleSoft para Semantic Routing y Model Routing.' },
  { key: 'mcp', title: 'MCP Server', icon: 'tool', desc: 'MCP Server de EasyVista protegido mediante Bearer Token de Microsoft Entra ID (identidades Colaborador y Lector).' },
  { key: 'entra', title: 'Identidades y Entra ID', icon: 'shield', desc: 'Identidades de Microsoft Entra ID (client_credentials) compartidas por todos los casos de uso. Cada identidad tiene su propio token. Los valores configurados en el servidor (Config Vars) tienen prioridad sobre estos.' },
  { key: 'http', title: 'Red y tiempos', icon: 'clock', desc: 'Timeouts de las invocaciones HTTP.' }
];
const CONFIG_FIELDS = [
  { key: 'ogBaseUrl', pm: 'Omni Gateway Base URL', group: 'general', label: 'Omni Gateway Base URL', type: 'url', persist: true, placeholder: 'https://…', required: ['copilot'] },
  { key: 'ogClientId', pm: 'omnigateway_client_id', group: 'general', label: 'omnigateway_client_id', sensitive: true, required: ['copilot'] },
  { key: 'ogClientSecret', pm: 'omnigateway_client_secret', group: 'general', label: 'omnigateway_client_secret', sensitive: true, secret: true, required: ['copilot'] },

  { key: 'copilotBasePath', pm: 'Copilot Studio API Base Path', group: 'copilot', label: 'Copilot Studio API Base Path', persist: true, placeholder: 'p. ej. copilot-studio', required: ['copilot'] },
  { key: 'copilotPollInterval', group: 'copilot', label: 'Intervalo de polling (ms)', type: 'number', persist: true, def: 2500, min: 1000, max: 30000, hint: 'Intervalo inicial entre consultas GetTask. Tras 10 consultas se amplía progresivamente hasta 10 s.' },
  { key: 'copilotTaskTimeout', group: 'copilot', label: 'Timeout máximo de tareas (s)', type: 'number', persist: true, def: 180, min: 10, max: 1800, hint: 'Tiempo máximo de polling automático. Detener el polling no cancela la tarea remota.' },

  { key: 'gcpEndpoint', group: 'gcp', label: 'Endpoint', type: 'url', persist: true, full: true, def: 'https://large-gateway-pc8vdu.2ky31l-1.deu-c1.eu1.cloudhub.io/gcp/reasoningEngines/v1/projects/918892144379/locations/europe-west1/reasoningEngines/2688604997075075072/api/a2a/app', required: ['gcp'] },
  { key: 'gcpClientId', group: 'gcp', label: 'Client ID', sensitive: true, required: ['gcp'], hint: 'Se importa de las cabeceras de la petición «Prueba GCP vía MuleSoft Gateway».' },
  { key: 'gcpClientSecret', group: 'gcp', label: 'Client Secret', sensitive: true, secret: true, required: ['gcp'] },
  { key: 'gcpSessionId', group: 'gcp', label: 'Session ID (metadata.sessionId)', sensitive: true, hint: 'Valor enviado en params.metadata.sessionId. Se importa del payload de la colección. Si se deja vacío no se envía metadata.' },

  { key: 'llmBaseDomain', pm: 'gateway_base_domain', group: 'llm', label: 'gateway_base_domain', type: 'url', persist: true, placeholder: 'https://…', required: ['semantic', 'models'], hint: 'La URL se compone como {{gateway_base_domain}}{{basepath}}/responses (concatenación directa, igual que en Postman).' },
  { key: 'llmSemanticPath', pm: 'multimodal_semanticrouting_basepath', group: 'llm', label: 'multimodal_semanticrouting_basepath', persist: true, placeholder: '/…', required: ['semantic'] },
  { key: 'llmModelPath', pm: 'multimodel_modelrouting_basepath', group: 'llm', label: 'multimodel_modelrouting_basepath', persist: true, placeholder: '/…', required: ['models'] },
  { key: 'llmClientId', pm: 'client_id', group: 'llm', label: 'client_id', sensitive: true, required: ['semantic', 'models'] },
  { key: 'llmClientSecret', pm: 'client_secret', group: 'llm', label: 'client_secret', sensitive: true, secret: true, required: ['semantic', 'models'] },
  { key: 'llmTimeout', group: 'llm', label: 'Timeout de invocaciones LLM (s)', type: 'number', persist: true, def: 120, min: 5, max: 600 },

  { key: 'mcpEndpoint', group: 'mcp', label: 'Endpoint MCP (Streamable HTTP)', type: 'url', persist: true, full: true, def: 'https://large-gateway-pc8vdu.2ky31l-1.deu-c1.eu1.cloudhub.io/easyvistamcpserver/mcp', required: ['mcp'] },
  { key: 'mcpProtocolVersion', group: 'mcp', label: 'Versión MCP propuesta en initialize', persist: true, def: '2025-06-18', type: 'select', options: ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'], hint: 'Versión que el cliente propone. Se utiliza la versión que devuelva el servidor en la respuesta de initialize.' },
  { key: 'mcpDefaultRole', pm: 'agente', group: 'mcp', label: 'Rol inicial (variable «agente»)', type: 'select', options: ['colaborador', 'lector'], def: 'colaborador', persist: true },
  { key: 'tokenServiceUrl', group: 'entra', label: 'Servicio de token (backend)', persist: true, full: true, def: '/api/token', hint: 'Servicio del servidor de la aplicación (server.js en Heroku) que solicita el token a Entra ID. La página web nunca llama directamente a Entra ID. Ruta relativa al origen de la aplicación o URL absoluta.' },
  { key: 'entraTenantId', group: 'entra', label: 'Tenant ID de Entra ID', persist: true, placeholder: 'No informado en los ficheros exportados', hint: 'Se envía al servicio de token sólo si el servidor no tiene ENTRA_TENANT_ID configurado. También se usa en el comando curl alternativo.' },
  { key: 'entraTokenEndpoint', group: 'entra', label: 'Token endpoint', persist: true, full: true, def: 'https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/token', hint: 'Sólo para el comando curl alternativo. El servicio de token del servidor utiliza siempre https://login.microsoftonline.com/{tenantId}/oauth2/v2.0/token.' },
  { key: 'entraScope', group: 'entra', label: 'Scope / resource', persist: true, placeholder: 'p. ej. api://<application-id>/.default', hint: 'No informado en los ficheros exportados.' },
  { key: 'entraGrantType', group: 'entra', label: 'Grant type', persist: true, def: 'client_credentials', type: 'select', options: ['client_credentials'] },
  { key: 'entraClientIdColaborador', group: 'entra', label: 'Client ID · Colaborador', persist: true, placeholder: 'No informado en los ficheros exportados' },
  { key: 'entraSecretColaborador', pm: 'entra_secret_colaborador', group: 'entra', label: 'Client Secret · Colaborador', sensitive: true, secret: true },
  { key: 'entraClientIdLector', group: 'entra', label: 'Client ID · Lector', persist: true, placeholder: 'No informado en los ficheros exportados' },
  { key: 'entraSecretLector', pm: 'entra_secret_lector', group: 'entra', label: 'Client Secret · Lector', sensitive: true, secret: true },
  { key: 'entraClientIdCompras', group: 'entra', label: 'Client ID · Compras', persist: true, placeholder: 'Pendiente' },
  { key: 'entraSecretCompras', group: 'entra', label: 'Client Secret · Compras', sensitive: true, secret: true },
  { key: 'entraClientIdIngenieria', group: 'entra', label: 'Client ID · Ingeniería', persist: true, placeholder: 'Pendiente' },
  { key: 'entraSecretIngenieria', group: 'entra', label: 'Client Secret · Ingeniería', sensitive: true, secret: true },
  { key: 'mcpTimeout', group: 'mcp', label: 'Timeout de invocaciones MCP (s)', type: 'number', persist: true, def: 90, min: 5, max: 600 },

  { key: 'httpTimeout', group: 'http', label: 'Timeout general (s)', type: 'number', persist: true, def: 90, min: 5, max: 600, hint: 'Se aplica a Copilot Studio, Google Cloud y Agent Cards. Implementado con AbortController.' }
];
const PREFS_KEY = 'tr-agentfabric-experience.prefs.v1'; // almacenamiento anterior (se migra a cookies)

/* ------------------------------ CookieStore ------------------------------ */
/* Toda la configuración se guarda en cookies locales del origen de la aplicación (una cookie por dato,
   SameSite=Strict, Secure en HTTPS, 180 días). Los valores grandes se dividen en trozos de 3000 caracteres. */
const CookieStore = {
  PREFIX: 'traf_', MAX_AGE: 180 * 24 * 3600, CHUNK: 3000,
  available() {
    try { if (!navigator.cookieEnabled) return false; document.cookie = 'traf__probe=1; path=/; SameSite=Strict'; const ok = /(?:^|;\s*)traf__probe=1/.test(document.cookie); document.cookie = 'traf__probe=; path=/; max-age=0; SameSite=Strict'; return ok; } catch (_) { return false; }
  },
  attrs(maxAge) { return `; path=/; max-age=${maxAge}; SameSite=Strict${location.protocol === 'https:' ? '; Secure' : ''}`; },
  all() { const o = {}; String(document.cookie || '').split(/;\s*/).forEach(c => { const i = c.indexOf('='); if (i > 0) o[c.slice(0, i)] = c.slice(i + 1); }); return o; },
  raw(name, value, maxAge = this.MAX_AGE) { document.cookie = `${this.PREFIX}${name}=${value}${this.attrs(maxAge)}`; },
  get(name) {
    const all = this.all(); const base = this.PREFIX + name;
    if (all[base + '__n'] !== undefined) { const n = Number(all[base + '__n']); let s = ''; for (let i = 0; i < n; i++) { if (all[`${base}__${i}`] === undefined) return undefined; s += all[`${base}__${i}`]; } try { return decodeURIComponent(s); } catch (_) { return undefined; } }
    if (all[base] === undefined) return undefined;
    try { return decodeURIComponent(all[base]); } catch (_) { return undefined; }
  },
  set(name, value, maxAge = this.MAX_AGE) {
    this.remove(name);
    const enc = encodeURIComponent(String(value ?? ''));
    if (enc.length <= this.CHUNK) { this.raw(name, enc, maxAge); return; }
    const parts = enc.match(new RegExp(`.{1,${this.CHUNK}}`, 'g'));
    // No cortar una secuencia %XX entre dos trozos
    for (let i = 0; i < parts.length - 1; i++) { const m = parts[i].match(/%[0-9A-F]?$/i); if (m) { parts[i + 1] = m[0] + parts[i + 1]; parts[i] = parts[i].slice(0, -m[0].length); } }
    parts.forEach((c, i) => this.raw(`${name}__${i}`, c, maxAge)); this.raw(`${name}__n`, String(parts.length), maxAge);
  },
  remove(name) { const all = this.all(); const base = this.PREFIX + name; Object.keys(all).filter(k => k === base || k.startsWith(base + '__')).forEach(k => { document.cookie = `${k}=${this.attrs(0)}`; }); },
  clearAll() { Object.keys(this.all()).filter(k => k.startsWith(this.PREFIX)).forEach(k => { document.cookie = `${k}=${this.attrs(0)}`; }); }
};

/* ------------------------------ LocalStore ------------------------------ */
/* Respaldo cuando el navegador no admite cookies (p. ej. fichero abierto con doble clic, file://): localStorage. */
const LocalStore = {
  PREFIX: 'traf_',
  available() { try { localStorage.setItem('traf__probe', '1'); const ok = localStorage.getItem('traf__probe') === '1'; localStorage.removeItem('traf__probe'); return ok; } catch (_) { return false; } },
  raw(name, value) { localStorage.setItem(this.PREFIX + name, value); },
  get(name) { const v = localStorage.getItem(this.PREFIX + name); return v === null ? undefined : v; },
  set(name, value) { localStorage.setItem(this.PREFIX + name, String(value ?? '')); }, // la caducidad de los tokens se gestiona en TokenManager
  remove(name) { localStorage.removeItem(this.PREFIX + name); },
  clearAll() { Object.keys(localStorage).filter(k => k.startsWith(this.PREFIX)).forEach(k => localStorage.removeItem(k)); }
};

const ConfigurationManager = {
  values: {},
  models: Util.clone(DEFAULT_MODELS),
  ui: { collapsed: false },
  cookiesOk: false, store: null, storeKind: null,
  init() {
    CONFIG_FIELDS.forEach(f => { this.values[f.key] = f.def !== undefined ? f.def : ''; });
    // Cookies locales si el navegador las admite; si no (file://), localStorage.
    if (CookieStore.available()) { this.store = CookieStore; this.storeKind = 'cookie'; }
    else if (LocalStore.available()) { this.store = LocalStore; this.storeKind = 'local'; }
    this.cookiesOk = !!this.store;
    if (!this.cookiesOk) return;
        try {
      // Migración única desde el almacenamiento anterior en localStorage
      const legacy = (() => { try { return localStorage.getItem(PREFS_KEY); } catch (_) { return null; } })();
      if (legacy && this.store.get('v') === undefined) {
        const p = JSON.parse(legacy);
        Object.entries(p.values || {}).forEach(([k, v]) => { if (k in this.values) this.values[k] = v; });
        if (Array.isArray(p.models) && p.models.length) this.models = p.models;
        if (p.ui) this.ui = Object.assign(this.ui, p.ui);
        this.save();
      }
      try { localStorage.removeItem(PREFS_KEY); } catch (_) { }
      CONFIG_FIELDS.forEach(f => { const v = this.store.get('c_' + f.key); if (v !== undefined) this.values[f.key] = f.type === 'number' ? Number(v) : v; });
      const m = this.store.get('models'); if (m) { const arr = JSON.parse(m); if (Array.isArray(arr) && arr.length) this.models = arr.filter(x => x && typeof x.id === 'string'); }
      const u = this.store.get('ui'); if (u) this.ui = Object.assign(this.ui, JSON.parse(u));
    } catch (_) { /* cookies corruptas: se ignoran */ }
  },
  get(k) { return this.values[k]; },
  num(k) { const f = CONFIG_FIELDS.find(x => x.key === k); const n = Number(this.values[k]); return isFinite(n) && n > 0 ? n : (f ? f.def : 0); },
  set(k, v, silent) { this.values[k] = typeof v === 'string' ? v.trim() : v; this.saveField(k); if (!silent) Bus.emit('config', { key: k }); },
  /** Guarda un dato de configuración en su cookie. Los valores vacíos o iguales al valor por defecto eliminan la cookie. */
  saveField(k) {
    if (!this.cookiesOk) return;
    const f = CONFIG_FIELDS.find(x => x.key === k); const v = this.values[k];
    if (v === '' || v === null || v === undefined || (f && f.def !== undefined && String(v) === String(f.def))) this.store.remove('c_' + k);
    else this.store.set('c_' + k, v);
  },
  /** Toda la configuración (incluidos secretos y credenciales) se guarda en cookies locales. Tokens e historial: sólo memoria. */
  save() {
    if (!this.cookiesOk) return;
    this.store.raw('v', '1');
    CONFIG_FIELDS.forEach(f => this.saveField(f.key));
    this.store.set('models', JSON.stringify(this.models));
    this.store.set('ui', JSON.stringify(this.ui));
  },
  missingFor(module) {
    return CONFIG_FIELDS.filter(f => (f.required || []).includes(module) && !String(this.values[f.key] || '').trim());
  },
  missingEntra(role) {
    const req = [['entraTokenEndpoint', 'Token endpoint'], ['entraScope', 'Scope / resource'],
      [credKeys(role).id, `Client ID · ${ROLES[role].label}`],
      [credKeys(role).secret, `Client Secret · ${ROLES[role].label}`]];
    const out = req.filter(([k]) => !String(this.values[k] || '').trim()).map(([, l]) => l);
    if (String(this.values.entraTokenEndpoint || '').includes('{tenantId}') && !String(this.values.entraTenantId || '').trim()) out.unshift('Tenant ID');
    return out;
  },
  tokenServiceUrl() { const v = String(this.values.tokenServiceUrl || '/api/token').trim() || '/api/token'; try { return new URL(v, location.href).href; } catch (_) { return v; } },
  tokenEndpoint() { return String(this.values.entraTokenEndpoint || '').replace('{tenantId}', encodeURIComponent(String(this.values.entraTenantId || '').trim())); },
  addModel(m) { if (!m.id || this.models.some(x => x.id === m.id)) return false; this.models.push(m); this.save(); Bus.emit('models'); return true; },
  removeModel(id) { this.models = this.models.filter(m => m.id !== id); this.save(); Bus.emit('models'); },
  resetPrefs() { try { CookieStore.clearAll(); } catch (_) { } try { LocalStore.clearAll(); localStorage.removeItem(PREFS_KEY); } catch (_) { } },
  storeLabel() { return this.storeKind === 'cookie' ? 'cookie local' : this.storeKind === 'local' ? 'almacenamiento local' : 'sólo memoria'; },
};
function providerOf(modelId) {
  if (!modelId || typeof modelId !== 'string') return null;
  const conf = ConfigurationManager.models.find(m => m.id === modelId);
  if (conf && conf.provider) return conf.provider;
  const i = modelId.indexOf('/'); if (i <= 0) return null;
  const p = modelId.slice(0, i); return PROVIDER_NAMES[p] || p;
}

/* ------------------------------ PostmanImporter ------------------------------ */
const PostmanImporter = {
  /** Variables de Postman → campos de configuración. */
  varMap() { const m = {}; CONFIG_FIELDS.forEach(f => { if (f.pm) m[f.pm] = f.key; }); return m; },
  flatten(items, path = []) {
    const out = [];
    (items || []).forEach(it => {
      if (Array.isArray(it.item)) out.push(...this.flatten(it.item, path.concat(it.name)));
      else out.push({ ...it, _path: path.concat(it.name).join(' / ') });
    });
    return out;
  },
  hasVar(s) { return typeof s === 'string' && /\{\{[^}]+\}\}/.test(s); },
  parseBody(it) {
    const raw = it.request && it.request.body && it.request.body.raw;
    if (!raw) return null;
    try { return JSON.parse(raw.replace(/\{\{\$guid\}\}/g, '00000000-0000-4000-8000-000000000000').replace(/"\{\{([^}]+)\}\}"/g, '"__VAR_$1__"')); } catch (_) { return null; }
  },
  headerMap(it) { const m = {}; ((it.request && it.request.header) || []).forEach(x => { if (!x.disabled) m[String(x.key).toLowerCase()] = x.value; }); return m; },
  urlOf(it) { const u = it.request && it.request.url; return typeof u === 'string' ? u : (u && u.raw) || ''; },
  importCollection(json) {
    const rep = { kind: 'Colección', name: (json.info && json.info.name) || '—', applied: [], notes: [], warnings: [], prompts: {} };
    const schema = (json.info && json.info.schema) || '';
    if (!/v2\.1/.test(schema)) rep.warnings.push(`El esquema declarado no es Postman Collection v2.1 (${schema || 'no indicado'}). Se intenta la importación igualmente.`);
    const vm = this.varMap();
    (json.variable || []).forEach(v => {
      const key = vm[v.key];
      if (!key) { rep.notes.push(`Variable de colección «${v.key}» sin correspondencia en la aplicación (ignorada).`); return; }
      if (v.value !== undefined && String(v.value).trim() !== '') { ConfigurationManager.set(key, String(v.value), true); rep.applied.push(`${v.key} (variable de colección)`); }
      else rep.warnings.push(`Variable «${v.key}» presente pero vacía en la colección.`);
    });
    const items = this.flatten(json.item);
    rep.notes.push(`${items.length} peticiones analizadas.`);
    let mcpFound = false;
    items.forEach(it => {
      const name = it.name || ''; const url = this.urlOf(it); const body = this.parseBody(it); const hdr = this.headerMap(it);
      // Scripts: nunca se ejecutan. Se reconocen los patrones conocidos.
      (it.event || []).forEach(ev => {
        const code = ((ev.script && ev.script.exec) || []).join('\n').trim(); if (!code) return;
        if (/result\.task\.(id|contextId)/.test(code)) rep.notes.push(`Script «${ev.listen}» de «${name}» reconocido (extrae result.task.id / result.task.contextId). La aplicación reproduce esta lógica con código propio; el script no se ejecuta.`);
        else rep.warnings.push(`Script «${ev.listen}» de «${name}» no reconocido: no se ejecuta.`);
      });
      if (/\/mcp\b/i.test(url) || it.protocol === 'mcp' || /mcp/i.test(it.type || '')) mcpFound = true;
      // GCP
      if (/\/api\/a2a\/app/.test(url) || /Prueba GCP/i.test(name)) {
        if (url && !this.hasVar(url)) { ConfigurationManager.set('gcpEndpoint', url, true); rep.applied.push('Google Cloud · Endpoint'); }
        if (hdr.client_id && !this.hasVar(hdr.client_id)) { ConfigurationManager.set('gcpClientId', hdr.client_id, true); rep.applied.push('Google Cloud · Client ID (cabecera)'); }
        if (hdr.client_secret && !this.hasVar(hdr.client_secret)) { ConfigurationManager.set('gcpClientSecret', hdr.client_secret, true); rep.applied.push('Google Cloud · Client Secret (cabecera)'); }
        const sid = body && Util.get(body, 'params.metadata.sessionId');
        if (sid && !String(sid).startsWith('__VAR_')) { ConfigurationManager.set('gcpSessionId', String(sid), true); rep.applied.push('Google Cloud · Session ID (payload)'); }
        const t = body && Util.get(body, 'params.message.parts.0.text'); if (t) rep.prompts.gcp = t;
      }
      // Model routing
      if (/Model routing/i.test(name) && body && body.model) {
        const exists = ConfigurationManager.models.some(m => m.id === body.model);
        if (!exists) { ConfigurationManager.models.push({ id: body.model, label: body.model, provider: providerOf(body.model), source: `Postman · ${name}` }); rep.applied.push(`Modelo «${body.model}» (payload de «${name}»)`); }
        const label = (name.match(/\(([^)]+)\)/) || [])[1];
        if (label && !body.model.toLowerCase().includes(label.split(/\s/)[0].toLowerCase())) rep.warnings.push(`La petición «${name}» solicita en su payload el modelo «${body.model}». Se utiliza el valor del payload como fuente de verdad.`);
      }
      if (/Semantic routing/i.test(name) && body && body.input) { const c = (name.match(/\(([^)]+)\)/) || [])[1] || 'Otro'; (rep.prompts.semantic = rep.prompts.semantic || []).push({ cat: c, text: body.input }); }
      if (body && body.method === 'SendMessage') { const t = Util.get(body, 'params.message.parts.0.text'); if (t) (rep.prompts.copilot = rep.prompts.copilot || []).push(t); }
    });
    if (!mcpFound) rep.warnings.push('La colección no contiene peticiones MCP ni el script «Before connect» (las peticiones MCP de Postman no se exportan en el formato v2.1). Tenant ID, Client IDs y scope de Entra ID deben configurarse manualmente.');
    ConfigurationManager.save();
    return this.finish(rep);
  },
  importEnvironment(json) {
    const rep = { kind: 'Entorno', name: json.name || '—', applied: [], notes: [], warnings: [], prompts: {} };
    const vm = this.varMap();
    (json.values || []).forEach(v => {
      if (v.enabled === false) return;
      const key = vm[v.key];
      if (!key) { rep.notes.push(`Variable «${v.key}» sin correspondencia (ignorada).`); return; }
      if (String(v.value ?? '').trim() === '') { rep.warnings.push(`Variable «${v.key}» vacía en el entorno.`); return; }
      if (key === 'mcpDefaultRole') {
        if (!MCP_ROLES.includes(v.value)) { rep.warnings.push(`Valor de «agente» no reconocido: ${v.value}`); return; }
        ConfigurationManager.set(key, v.value, true); MCPView.setRole(v.value, true);
      } else ConfigurationManager.set(key, String(v.value), true);
      rep.applied.push(`${v.key}${CONFIG_FIELDS.find(f => f.key === key).secret ? ` (secreto, guardado en ${ConfigurationManager.storeLabel()})` : ''}`);
    });
    ConfigurationManager.save();
    return this.finish(rep);
  },
  finish(rep) {
    rep.missing = {};
    ['mcp', 'copilot', 'gcp', 'semantic', 'models'].forEach(m => { const miss = ConfigurationManager.missingFor(m); if (miss.length) rep.missing[m] = miss.map(f => f.label); });
    const ent = MCP_ROLES.flatMap(r => ConfigurationManager.missingEntra(r)).filter((v, i, a) => a.indexOf(v) === i);
    if (ent.length) rep.missing.entra = ent;
    Bus.emit('config', { key: '*' }); Bus.emit('models');
    return rep;
  }
};

/* ------------------------------ ActivityMonitor ------------------------------ */
const OUTCOMES = {
  success: { label: 'Correcta', cls: 'ok' },
  http_error: { label: 'Error HTTP', cls: 'err' },
  protocol_error: { label: 'Error de protocolo', cls: 'err' },
  tool_error: { label: 'Error MCP (isError)', cls: 'err' },
  network: { label: 'Red / CORS', cls: 'err' },
  timeout: { label: 'Timeout', cls: 'warn' },
  auth: { label: 'Autenticación', cls: 'err' },
  config: { label: 'Configuración', cls: 'warn' },
  aborted: { label: 'Cancelada', cls: 'warn' },
  pending: { label: 'En curso', cls: 'info' }
};
const ActivityMonitor = {
  records: [], seq: 0,
  create(base) {
    const rec = Object.assign({ id: ++this.seq, ts: new Date(), outcome: 'pending', context: {} }, base);
    this.records.push(rec); Bus.emit('activity', rec); return rec;
  },
  finalize(rec, patch) { Object.assign(rec, patch); if (patch && patch.context) rec.context = Object.assign({}, rec.context, patch.context); Bus.emit('activity', rec); return rec; },
  /** Registro de errores producidos antes de llegar a la red (configuración, autenticación). */
  logLocal(module, operation, outcome, message, extra = {}) {
    return this.create(Object.assign({ module, operation, outcome, errorMessage: message, method: extra.method || '—', url: extra.url || '', duration: null }, extra));
  },
  forModule(m) { return this.records.filter(r => r.module === m); },
  clear() { this.records = []; Bus.emit('activity', null); },
  stats(list = this.records) {
    const done = list.filter(r => r.outcome !== 'pending');
    const ok = done.filter(r => r.outcome === 'success');
    const lat = done.filter(r => r.duration != null);
    return { total: list.length, done: done.length, ok: ok.length, fail: done.length - ok.length, pending: list.length - done.length,
      avg: lat.length ? lat.reduce((a, r) => a + r.duration, 0) / lat.length : null, last: list.length ? list[list.length - 1].ts : null };
  },
  /** Exportación: nunca incluye credenciales ni tokens. El contenido sólo si se solicita explícitamente. */
  exportRows(includeContent) {
    return this.records.map(r => {
      const row = { id: r.id, timestamp: new Date(r.ts).toISOString(), module: MODULES[r.module] ? MODULES[r.module].label : r.module, operation: r.operation, role: r.role || '', method: r.method, endpoint: r.url, httpStatus: r.httpStatus ?? '', outcome: r.outcome, errorKind: OUTCOMES[r.outcome] ? OUTCOMES[r.outcome].label : '', errorMessage: r.errorMessage || '', latencyMs: r.duration != null ? Math.round(r.duration) : '', responseBytes: r.size ?? '', modelRequested: r.context.modelRequested || '', modelReturned: r.context.modelReturned || '', requestId: r.context.requestId ?? '', correlationId: r.context.correlationId || '' };
      if (includeContent) { row.requestBody = r.reqBody || ''; row.responseBody = r.resText || ''; }
      return row;
    });
  }
};

/* ------------------------------ HttpClient ------------------------------ */
class TransportError extends Error { constructor(kind, message, rec) { super(message); this.kind = kind; this.rec = rec; } }
class ProtocolError extends Error { constructor(message, rec, detail) { super(message); this.kind = 'protocol'; this.rec = rec; this.detail = detail; } }
class AuthError extends Error { constructor(message, detail) { super(message); this.kind = 'auth'; this.detail = detail; } }
class ConfigError extends Error { constructor(message, missing) { super(message); this.kind = 'config'; this.missing = missing; } }

const HTTP_MSG = {
  400: 'Petición incorrecta (400). Revise el payload y las cabeceras.',
  401: 'No autorizado (401). Credenciales ausentes, inválidas o caducadas.',
  403: 'Acceso denegado (403). La política del gateway o del servidor ha rechazado la petición.',
  404: 'Recurso no encontrado (404). Revise la URL y el base path.',
  405: 'Método no permitido (405).',
  408: 'Timeout del servidor (408).',
  413: 'Payload demasiado grande (413).',
  415: 'Tipo de contenido no soportado (415).',
  429: 'Demasiadas peticiones (429). Se ha aplicado un límite de tasa (rate limiting / SLA).',
  500: 'Error interno del servidor (500).', 502: 'Bad Gateway (502). El backend no ha respondido correctamente.',
  503: 'Servicio no disponible (503).', 504: 'Gateway Timeout (504). El backend no ha respondido a tiempo.'
};
function describeHttp(status) { return HTTP_MSG[status] || (status >= 500 ? `Error del servidor (${status}).` : `Respuesta HTTP ${status}.`); }
const NETWORK_MSG = 'Posible error de red o CORS: el navegador ha bloqueado la petición o no ha podido conectar (DNS, conectividad o política CORS del gateway). Revise la consola del navegador (F12) para ver el motivo exacto.';

const HttpClient = {
  /**
   * opts: { module, operation, method, url, headers, body, timeoutMs, role, context, secrets:{header:placeholder},
   *         sseMatchId, signal, redactRequestBody(str), redactResponse(text) }
   * Devuelve el registro de actividad (no lo finaliza si la respuesta HTTP es correcta: el cliente de protocolo lo evalúa).
   */
  async request(opts) {
    const method = (opts.method || 'GET').toUpperCase();
    const secrets = opts.secrets || {};
    const maskedHeaders = {}, curlHeaders = {};
    Object.entries(opts.headers || {}).forEach(([k, v]) => {
      const ph = secrets[k] || secrets[k.toLowerCase()];
      if (ph) { maskedHeaders[k] = k.toLowerCase() === 'authorization' ? 'Bearer ••••••(oculto)' : '••••••(oculto)'; curlHeaders[k] = ph; }
      else { maskedHeaders[k] = v; curlHeaders[k] = v; }
    });
    let bodyStr = null;
    if (opts.body !== undefined && opts.body !== null) bodyStr = typeof opts.body === 'string' ? opts.body : (opts.body instanceof URLSearchParams ? opts.body.toString() : JSON.stringify(opts.body));
    const reqBodyShown = bodyStr && opts.redactRequestBody ? opts.redactRequestBody(bodyStr) : bodyStr;
    const rec = ActivityMonitor.create({ module: opts.module, operation: opts.operation, role: opts.role || null, method, url: opts.url, reqHeaders: maskedHeaders, curlHeaders, reqBody: reqBodyShown, context: Object.assign({}, opts.context || {}) });
    if (!Util.isHttpUrl(opts.url)) {
      ActivityMonitor.finalize(rec, { outcome: 'config', errorMessage: `URL no válida o incompleta: «${opts.url || '(vacía)'}». Revise la configuración.` });
      throw new TransportError('config', rec.errorMessage, rec);
    }
    const ctrl = new AbortController(); let timedOut = false;
    const tmo = setTimeout(() => { timedOut = true; ctrl.abort(); }, opts.timeoutMs || ConfigurationManager.num('httpTimeout') * 1000);
    const onExtAbort = () => ctrl.abort();
    if (opts.signal) { if (opts.signal.aborted) ctrl.abort(); else opts.signal.addEventListener('abort', onExtAbort, { once: true }); }
    const t0 = performance.now();
    let res;
    try {
      res = await fetch(opts.url, { method, headers: opts.headers || {}, body: bodyStr, signal: ctrl.signal, cache: 'no-store', credentials: opts.credentials || 'omit', redirect: 'follow', mode: 'cors' });
    } catch (e) {
      clearTimeout(tmo);
      const duration = performance.now() - t0;
      if (timedOut) { ActivityMonitor.finalize(rec, { outcome: 'timeout', duration, errorMessage: `Timeout: sin respuesta tras ${Math.round((opts.timeoutMs || ConfigurationManager.num('httpTimeout') * 1000) / 1000)} s.` }); throw new TransportError('timeout', rec.errorMessage, rec); }
      if (opts.signal && opts.signal.aborted) { ActivityMonitor.finalize(rec, { outcome: 'aborted', duration, errorMessage: 'Petición cancelada desde la aplicación.' }); throw new TransportError('aborted', rec.errorMessage, rec); }
      ActivityMonitor.finalize(rec, { outcome: 'network', duration, errorMessage: NETWORK_MSG, rawError: String(e && e.message || e) });
      throw new TransportError('network', NETWORK_MSG, rec);
    }
    const resHeaders = {}; res.headers.forEach((v, k) => { resHeaders[k] = v; });
    rec.httpStatus = res.status; rec.statusText = res.statusText; rec.resHeaders = resHeaders;
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    let text = '';
    try {
      if (ct.includes('text/event-stream') && res.body) {
        const sse = await this.readSSE(res, opts.sseMatchId);
        text = sse.raw; rec.sseEvents = sse.events; rec.sseMatched = sse.matched;
      } else text = await res.text();
    } catch (e) {
      clearTimeout(tmo);
      const duration = performance.now() - t0;
      if (timedOut) { ActivityMonitor.finalize(rec, { outcome: 'timeout', duration, errorMessage: 'Timeout durante la lectura de la respuesta.' }); throw new TransportError('timeout', rec.errorMessage, rec); }
      ActivityMonitor.finalize(rec, { outcome: 'network', duration, errorMessage: 'Error leyendo la respuesta: ' + (e.message || e) }); throw new TransportError('network', rec.errorMessage, rec);
    } finally { clearTimeout(tmo); if (opts.signal) opts.signal.removeEventListener('abort', onExtAbort); }
    rec.duration = performance.now() - t0;
    rec.size = Util.byteLen(text);
    if (opts.onRaw) { try { opts.onRaw(text); } catch (_) { /* ignorado */ } }
    const shownText = opts.redactResponse ? opts.redactResponse(text) : text;
    rec.resText = shownText;
    rec.resJson = rec.sseMatched !== undefined ? rec.sseMatched : Util.tryJson(shownText);
    rec.contentType = ct;
    rec.context.correlationId = res.headers.get('x-correlation-id') || res.headers.get('x-request-id') || rec.context.correlationId;
    if (!res.ok) {
      const be = rec.resJson && (rec.resJson.error_description || (typeof rec.resJson.error === 'string' ? rec.resJson.error : (rec.resJson.error && rec.resJson.error.message)) || rec.resJson.message);
      ActivityMonitor.finalize(rec, { outcome: res.status === 401 ? 'auth' : 'http_error', errorMessage: describeHttp(res.status) + (be ? ` Detalle: ${be}` : '') });
    }
    rec._rawHeaderGet = (n) => res.headers.get(n);
    return rec;
  },
  /** Lectura incremental de SSE. Si se indica sseMatchId se detiene al recibir la respuesta JSON-RPC correspondiente. */
  async readSSE(res, matchId) {
    const reader = res.body.getReader(); const dec = new TextDecoder();
    let buf = '', raw = '', matched; const events = [];
    const parseBlock = (block) => {
      const ev = { event: 'message', data: '' }; const data = [];
      block.split(/\r?\n/).forEach(line => {
        if (!line || line.startsWith(':')) return;
        const i = line.indexOf(':'); const f = i < 0 ? line : line.slice(0, i); let v = i < 0 ? '' : line.slice(i + 1); if (v.startsWith(' ')) v = v.slice(1);
        if (f === 'data') data.push(v); else if (f === 'event') ev.event = v; else if (f === 'id') ev.id = v;
      });
      ev.data = data.join('\n'); ev.json = Util.tryJson(ev.data);
      if (ev.data || ev.id) events.push(ev);
      if (ev.json && matchId !== undefined && matchId !== null) {
        const arr = Array.isArray(ev.json) ? ev.json : [ev.json];
        const m = arr.find(x => x && x.id === matchId && ('result' in x || 'error' in x)); if (m) matched = m;
      }
    };
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      const chunk = dec.decode(value, { stream: true }); raw += chunk; buf += chunk;
      let idx;
      while ((idx = buf.search(/\r?\n\r?\n/)) >= 0) { const block = buf.slice(0, idx); buf = buf.slice(idx).replace(/^\r?\n\r?\n/, ''); parseBlock(block); }
      if (matched) { try { await reader.cancel(); } catch (_) { } break; }
    }
    if (buf.trim()) parseBlock(buf);
    if (matched === undefined && (matchId === undefined || matchId === null)) { const last = events.filter(e => e.json).pop(); matched = last ? last.json : undefined; }
    return { raw, events, matched };
  },
  curl(rec) {
    const q = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
    const lines = [`curl -X ${rec.method} ${q(rec.url)}`];
    Object.entries(rec.curlHeaders || rec.reqHeaders || {}).forEach(([k, v]) => lines.push(`  -H ${/^\$/.test(v) || /\$\{?[A-Z_]+/.test(v) ? `"${k}: ${v}"` : q(`${k}: ${v}`)}`));
    if (rec.reqBody) lines.push(`  --data-raw ${q(rec.reqBody)}`);
    return lines.join(' \\\n');
  }
};

/* ------------------------------ TokenManager ------------------------------ */
const SAFETY_MARGIN_MS = 60 * 1000;
const TokenManager = {
  cache: Object.fromEntries(Object.keys(ROLES).map(r => [r, null])),
  timers: {},
  STORE_PREFIX: 'tk_', COOKIE_BUDGET: 7000, warnedBudget: false,
  RENEW_BEFORE_MS: SAFETY_MARGIN_MS + 30 * 1000, // renovación automática 90 s antes de caducar
  /** Recupera los tokens guardados en cookies (o localStorage si no hay cookies) y programa su renovación. */
  init() {
    for (const role of Object.keys(ROLES)) {
      let raw = ConfigurationManager.store && ConfigurationManager.store.get(this.STORE_PREFIX + role);
      if (!raw && ConfigurationManager.store !== LocalStore && LocalStore.available()) raw = LocalStore.get(this.STORE_PREFIX + role);
      const j = raw ? Util.tryJson(raw) : null;
      if (j && j.x && j.x < Date.now()) { try { LocalStore.remove(this.STORE_PREFIX + role); } catch (_) { } continue; }
      if (!j || !j.t) continue;
      const claims = Util.decodeJwt(j.t);
      const exp = claims && claims.exp ? claims.exp * 1000 : (j.e || null);
      this.cache[role] = { token: j.t, exp, expSource: claims && claims.exp ? 'Claim «exp» del JWT' : (j.e ? 'expires_in' : null), source: j.s || 'manual', via: j.v || null, obtainedAt: j.o || null, claims, restored: true };
    }
    Bus.on('token', (r) => { if (r && ROLES[r]) { this.persist(r); this.schedule(r); } });
    Object.keys(ROLES).forEach(r => this.schedule(r));
  },
  /** Guarda (o elimina) el token de la identidad. La cookie vive hasta 24 h después de la expiración para poder renovarlo al volver. */
  persist(role) {
    const st = ConfigurationManager.store; if (!st) return;
    const e = this.cache[role];
    try {
      if (!e || !e.token) { st.remove(this.STORE_PREFIX + role); if (st !== LocalStore && LocalStore.available()) LocalStore.remove(this.STORE_PREFIX + role); return; }
      const val = JSON.stringify({ t: e.token, s: e.source, v: e.via || undefined, o: e.obtainedAt, e: e.claims && e.claims.exp ? undefined : e.exp || undefined, x: (e.exp || Date.now()) + 86400000 });
      const maxAge = e.exp ? Math.max(60, Math.round((e.exp - Date.now()) / 1000) + 86400) : 86400;
      // Las cookies viajan en cada petición al servidor: el router de Heroku limita cada cabecera a 8 KB.
      // Si guardar el token en cookie superase ~7 KB en total, se guarda en localStorage (mismo navegador, sin envío al servidor).
      if (st === CookieStore) {
        st.remove(this.STORE_PREFIX + role); LocalStore.available() && LocalStore.remove(this.STORE_PREFIX + role);
        const projected = String(document.cookie || '').length + encodeURIComponent(val).length + 64;
        if (projected > this.COOKIE_BUDGET && LocalStore.available()) {
          LocalStore.set(this.STORE_PREFIX + role, val);
          if (!this.warnedBudget) { this.warnedBudget = true; UI.toast('Token guardado en almacenamiento local', `Las cookies superarían ${Math.round(this.COOKIE_BUDGET / 1024)} KB (límite de cabecera del servidor). El token de ${ROLES[role].label} se guarda en localStorage de este navegador.`, 'info', 9000); }
          return;
        }
      }
      st.set(this.STORE_PREFIX + role, val, maxAge);
    } catch (er) { console.warn('No se ha podido guardar el token', er); }
  },
  /** Programa la renovación automática antes de la expiración (si el servicio de token puede obtenerlo). */
  schedule(role) {
    clearTimeout(this.timers[role]); delete this.timers[role];
    const e = this.cache[role]; if (!e || !e.token || !e.exp) return;
    const wait = Math.max(5000, e.exp - this.RENEW_BEFORE_MS - Date.now());
    this.timers[role] = setTimeout(() => this.autoRenew(role), Math.min(wait, 2147483000));
  },
  async autoRenew(role) {
    const e = this.cache[role]; if (!e || !e.token) return;
    if (e.exp && e.exp - this.RENEW_BEFORE_MS > Date.now()) { this.schedule(role); return; }
    if (this.backend.state !== 'ok') await this.probeBackend();
    if (!this.canAuto(role)) { Bus.emit('token', role); return; }
    try {
      await this.getToken(role, { force: true });
      const n = this.cache[role];
      UI.toast(`Token renovado · ${ROLES[role].label}`, n && n.exp ? `Válido hasta ${Util.fmtDateTime(n.exp)}` : '', 'ok', 3500);
    } catch (er) { UI.toast(`No se ha podido renovar el token · ${ROLES[role].label}`, er.message, 'warn', 9000); }
  },
  /** Tras comprobar el servicio de token: renueva los tokens guardados que hayan caducado. */
  renewExpired() { Object.keys(ROLES).forEach(r => { const e = this.cache[r]; if (e && e.token && e.exp && e.exp - this.RENEW_BEFORE_MS <= Date.now()) this.autoRenew(r); }); },
  entry(role) { return this.cache[role]; },
  isValid(role) {
    const e = this.cache[role]; if (!e || !e.token) return false;
    if (!e.exp) return true; // sin expiración conocida: válido hasta recibir 401 o invalidación manual
    return e.exp - SAFETY_MARGIN_MS > Date.now();
  },
  status(role) {
    const e = this.cache[role];
    if (!e || !e.token) return { state: 'none', label: 'Sin token', cls: '' };
    if (!e.exp) return { state: 'valid', label: 'Token cargado (expiración desconocida)', cls: 'warn', e };
    const rem = (e.exp - Date.now()) / 1000;
    if (rem <= 0) return { state: 'expired', label: 'Token caducado', cls: 'err', e, rem };
    if (rem * 1000 <= SAFETY_MARGIN_MS) return { state: 'expiring', label: 'Próximo a caducar', cls: 'warn', e, rem };
    return { state: 'valid', label: 'Autenticado', cls: 'ok', e, rem };
  },
  setManual(role, token, expDate) {
    token = String(token || '').trim().replace(/^Bearer\s+/i, '');
    if (!token) throw new Error('Introduzca un access token.');
    const claims = Util.decodeJwt(token);
    let exp = null, expSource = null;
    if (claims && claims.exp) { exp = claims.exp * 1000; expSource = 'Claim «exp» del JWT'; }
    else if (expDate) { exp = new Date(expDate).getTime(); expSource = 'Indicada manualmente'; if (isNaN(exp)) throw new Error('Fecha de expiración no válida.'); }
    this.cache[role] = { token, exp, expSource, source: 'manual', obtainedAt: Date.now(), claims };
    if (claims && claims.tid && !ConfigurationManager.get('entraTenantId')) ConfigurationManager.set('entraTenantId', claims.tid);
    Bus.emit('token', role);
    return this.cache[role];
  },
  invalidate(role, reason) {
    if (this.cache[role]) { this.cache[role] = null; Bus.emit('token', role); }
    if (reason) UI.toast(`Token de ${ROLES[role].label} invalidado`, reason, 'warn');
  },
  /* ---- Servicio de token (backend) ---- */
  backend: { state: 'unknown', cfg: null, at: 0, error: null, url: null },
  /** Consulta GET {servicio}/config: qué parámetros tiene configurados el servidor (nunca devuelve valores). */
  async probeBackend() {
    const url = ConfigurationManager.tokenServiceUrl().replace(/\/+$/, '') + '/config';
    this.backend = Object.assign({}, this.backend, { state: 'checking', url });
    Bus.emit('token', null);
    try {
      if (!Util.isHttpUrl(url)) throw new Error(location.protocol === 'file:' ? 'La aplicación está abierta como fichero local (file://): ábrala desde su servidor (Heroku o «npm start»).' : 'URL del servicio de token no válida.');
      const r = await fetch(url, { method: 'GET', cache: 'no-store', credentials: 'same-origin', headers: { Accept: 'application/json' } });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || j.service !== 'entra-token') throw new Error(r.ok ? 'La respuesta no corresponde al servicio de token.' : `HTTP ${r.status}`);
      this.backend = { state: 'ok', cfg: j, at: Date.now(), error: null, url };
      setTimeout(() => this.renewExpired(), 0);
    } catch (e) {
      this.backend = { state: 'unavailable', cfg: null, at: Date.now(), error: e.message === 'Failed to fetch' || e.name === 'TypeError' ? `No se ha podido contactar con ${url}.` : e.message, url };
    }
    Bus.emit('token', null);
    return this.backend;
  },
  /** Parámetros que faltan para que el servicio de token pueda obtener el token del rol. */
  missingAuto(role) {
    const b = this.backend;
    if (b.state !== 'ok') return [b.state === 'checking' || b.state === 'unknown' ? 'Servicio de token (comprobando…)' : 'Servicio de token disponible'];
    const C = ConfigurationManager, cfg = b.cfg, allow = cfg.allowBrowserCredentials !== false, rc = (cfg.roles && cfg.roles[role]) || {};
    const has = (srv, key) => srv || (allow && !!String(C.get(key) || '').trim());
    const out = [];
    if (!has(cfg.tenantId, 'entraTenantId')) out.push('Tenant ID');
    if (!has(cfg.scope || rc.scope, 'entraScope')) out.push('Scope / resource');
    if (!has(rc.clientId, credKeys(role).id)) out.push(`Client ID · ${ROLES[role].label}`);
    if (!has(rc.clientSecret, credKeys(role).secret)) out.push(`Client Secret · ${ROLES[role].label}`);
    return out;
  },
  /** Descripción de dónde están las credenciales del rol. */
  credentialOrigin(role) {
    const cfg = this.backend.cfg; if (!cfg) return null;
    const rc = (cfg.roles && cfg.roles[role]) || {};
    return rc.clientId && rc.clientSecret ? 'servidor' : (rc.clientId || rc.clientSecret || cfg.tenantId || cfg.scope) ? 'servidor + navegador' : 'navegador';
  },
  canAuto(role) { return this.missingAuto(role).length === 0; },
  inflight: {}, lastAutoError: Object.fromEntries(Object.keys(ROLES).map(r => [r, null])),
  /** Devuelve el token válido del rol. Nunca reutiliza tokens entre roles.
      Si no hay token válido (o está a menos de 60 s de caducar) y el servicio de token puede obtenerlo, se le solicita.
      Si ese intento falló hace menos de 5 min, sólo se reintenta de forma explícita (force). */
  async getToken(role, { force = false } = {}) {
    if (!force && this.isValid(role)) return this.cache[role].token;
    if (this.inflight[role]) return this.inflight[role];
    const recentFail = this.lastAutoError[role] && Date.now() - this.lastAutoError[role].at < 5 * 60 * 1000;
    if (this.canAuto(role) && (force || !recentFail)) {
      this.inflight[role] = this.fetchClientCredentials(role).finally(() => { delete this.inflight[role]; });
      return this.inflight[role];
    }
    const st = this.status(role);
    const why = st.state === 'expired' || st.state === 'expiring' ? `El token de ${ROLES[role].label} ha caducado o está a punto de caducar.` : `No hay ningún token disponible para el rol ${ROLES[role].label}.`;
    throw new AuthError(`${why} Pulse «Gestionar token» para obtenerlo de Entra ID.${recentFail ? ' Último intento con el servicio de token: ' + this.lastAutoError[role].msg : ''}`);
  },
  /** Solicita el token al servicio de token del servidor (POST JSON). El servidor hace el canje client_credentials con Entra ID.
      Sólo se envían los parámetros que el servidor no tiene configurados. */
  async fetchClientCredentials(role) {
    const C = ConfigurationManager, cfg = (this.backend.cfg || {}), rc = (cfg.roles && cfg.roles[role]) || {};
    const body = { role };
    if (!cfg.tenantId) body.tenantId = C.get('entraTenantId');
    if (!cfg.scope && !rc.scope) body.scope = C.get('entraScope');
    if (!rc.clientId) body.clientId = C.get(credKeys(role).id);
    if (!rc.clientSecret) body.clientSecret = C.get(credKeys(role).secret);
    const fail = (rec, msg) => { this.lastAutoError[role] = { at: Date.now(), msg }; if (rec) ActivityMonitor.finalize(rec, { outcome: 'auth', errorMessage: msg }); Bus.emit('token', role); return new AuthError(msg); };
    let rec, raw;
    try {
      rec = await HttpClient.request({
        module: 'mcp', operation: 'Servicio de token · Entra ID (client_credentials)', role, method: 'POST', url: C.tokenServiceUrl(),
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), timeoutMs: 30000, credentials: 'same-origin',
        onRaw: (t) => { raw = Util.tryJson(t); },
        redactRequestBody: (x) => x.replace(/("clientSecret"\s*:\s*")[^"]*"/, '$1$CLIENT_SECRET"'),
        redactResponse: (t) => t.replace(/("(access_token|refresh_token|id_token)"\s*:\s*")[^"]+"/g, '$1••••••(oculto)"')
      });
    } catch (e) {
      if (e.kind === 'network') throw fail(e.rec, `No se ha podido contactar con el servicio de token (${C.tokenServiceUrl()}). Compruebe que la aplicación se ha abierto desde su servidor (Heroku o «npm start») y que el servicio está en ejecución.`);
      throw fail(e.rec, e.message);
    }
    if (rec.httpStatus >= 400 || !raw || !raw.access_token) {
      const d = raw && (raw.error_description || raw.error) ? `${raw.error || ''} ${String(raw.error_description || '').split(/\r?\n|Trace ID/)[0]}`.trim() : describeHttp(rec.httpStatus);
      throw fail(rec, `Error obteniendo el token: ${d}`);
    }
    const token = raw.access_token; const claims = Util.decodeJwt(token);
    const exp = claims && claims.exp ? claims.exp * 1000 : (raw.expires_in ? Date.now() + Number(raw.expires_in) * 1000 : null);
    this.cache[role] = { token, exp, expSource: claims && claims.exp ? 'Claim «exp» del JWT' : 'expires_in', source: 'client_credentials', via: raw.credentialSource || null, obtainedAt: Date.now(), claims };
    this.lastAutoError[role] = null;
    ActivityMonitor.finalize(rec, { outcome: 'success' });
    Bus.emit('token', role);
    return token;
  },
  /** Comando curl equivalente a la petición del script «Before connect» (POST url-encoded). */
  curlCommand(role, os) {
    const C = ConfigurationManager;
    const p = [['grant_type', C.get('entraGrantType') || 'client_credentials'], ['client_id', C.get(credKeys(role).id)], ['client_secret', C.get(credKeys(role).secret)], ['scope', C.get('entraScope')]];
    const url = C.tokenEndpoint();
    if (os === 'win') {
      const q = (v) => `"${String(v).replace(/"/g, '\\"')}"`;
      return `curl.exe -s -X POST ${q(url)} -H "Content-Type: application/x-www-form-urlencoded" ${p.map(([k, v]) => `--data-urlencode ${q(`${k}=${v}`)}`).join(' ')} | clip`;
    }
    const q = (v) => `'${String(v).replace(/'/g, `'\\''`)}'`;
    return `curl -s -X POST ${q(url)} -H 'Content-Type: application/x-www-form-urlencoded' ${p.map(([k, v]) => `--data-urlencode ${q(`${k}=${v}`)}`).join(' ')} | ${os === 'linux' ? 'xclip -selection clipboard' : 'pbcopy'}`;
  },
  /** Carga la respuesta JSON de Entra ID (o un token suelto). */
  loadResponse(role, text) {
    const raw = String(text || '').trim();
    if (!raw) throw new Error('El portapapeles o el campo están vacíos.');
    const j = Util.tryJson(raw);
    if (j && typeof j === 'object') {
      if (j.error) throw new Error(`Entra ID ha devuelto un error: ${j.error}${j.error_description ? ' — ' + String(j.error_description).split(/\r?\n|Trace ID/)[0] : ''}`);
      if (!j.access_token) throw new Error('La respuesta JSON no contiene access_token.');
      const exp = j.expires_in ? new Date(Date.now() + Number(j.expires_in) * 1000).toISOString() : null;
      const e = this.setManual(role, j.access_token, exp); e.source = 'curl'; Bus.emit('token', role); return e;
    }
    if (/^[\w-]+\.[\w-]+\.[\w-]*$/.test(raw.replace(/^Bearer\s+/i, ''))) return this.setManual(role, raw);
    throw new Error('No se reconoce el contenido: pegue la respuesta JSON de Entra ID o un access token (JWT).');
  }
};
