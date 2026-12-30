
/* ------------------------------ UIController ------------------------------ */
const NAV = [
  { key: 'inicio', n: '1' }, { key: 'mcp', n: '2' }, { key: 'copilot', n: '3' }, { key: 'gcp', n: '4' },
  { key: 'semantic', n: '5' }, { key: 'models', n: '6' }, { key: 'monitor', n: '7' }, { key: 'config', n: '8' }
];
const UIController = {
  current: null, inited: {},
  views: {},
  init() {
    const nav = $('#nav');
    nav.appendChild(h('div', { class: 'nav-label', text: 'Experiencia' }));
    NAV.forEach((it, i) => {
      if (i === 1) nav.appendChild(h('div', { class: 'nav-label', text: 'Casos de uso' }));
      if (i === 6) nav.appendChild(h('div', { class: 'nav-label', text: 'Operación' }));
      const m = MODULES[it.key];
      nav.appendChild(h('a', { href: `#/${it.key}`, 'data-nav': it.key, title: m.label, icon: m.icon }, h('span', { class: 'num', text: it.n }), h('span', { text: m.label }), ['mcp', 'copilot', 'gcp', 'semantic', 'models'].includes(it.key) ? h('span', { class: 'cnt', 'data-cnt': it.key, hidden: true }) : null));
    });
    // El número va delante del icono
    $$('#nav a').forEach(a => { const num = a.querySelector('.num'); if (num) a.prepend(num); });
    hydrateIcons(document.body);
    $('#btn-collapse').addEventListener('click', () => this.setCollapsed(!$('#app').classList.contains('collapsed')));
    $('#btn-top-config').addEventListener('click', () => this.go('config'));
    this.setCollapsed(!!ConfigurationManager.ui.collapsed);
    window.addEventListener('hashchange', () => this.route());
    Bus.on('activity', Util.debounce(() => this.updateCounts(), 100));
    this.views = { inicio: HomeView, mcp: MCPView, copilot: CopilotView, gcp: GCPView, semantic: SemanticView, models: ModelsView, monitor: MonitorView, config: ConfigView };
    this.route();
  },
  setCollapsed(c) { $('#app').classList.toggle('collapsed', c); ConfigurationManager.ui.collapsed = c; ConfigurationManager.save(); $('#btn-collapse').setAttribute('aria-label', c ? 'Expandir menú' : 'Contraer menú'); },
  go(key) { if (location.hash !== `#/${key}`) location.hash = `#/${key}`; else this.route(); },
  route() {
    const key = (location.hash.match(/^#\/(\w+)/) || [])[1];
    const view = this.views[key] ? key : 'inicio';
    $$('.view').forEach(v => { v.hidden = v.dataset.view !== view; });
    $$('#nav a').forEach(a => a.classList.toggle('active', a.dataset.nav === view));
    if (!this.inited[view]) { this.views[view].init($(`#view-${view}`)); this.inited[view] = true; }
    if (this.views[view].onShow) this.views[view].onShow();
    this.current = view;
    $('#main').scrollTop = 0;
  },
  updateCounts() {
    ['mcp', 'copilot', 'gcp', 'semantic', 'models'].forEach(k => { const el = $(`[data-cnt="${k}"]`); const n = ActivityMonitor.forModule(k).length; if (el) { el.hidden = !n; el.textContent = n; } });
  }
};
function viewHead(eyebrow, title, desc, right) {
  return h('div', { class: 'view-head' }, h('div', { class: 'vh-text' }, h('div', { class: 'eyebrow', text: eyebrow }), h('h2', { text: title }), desc ? h('p', { text: desc }) : null), right ? h('div', { class: 'row' }, right) : null);
}
function emptyState(ic, title, text, action) { return h('div', { class: 'empty' }, h('div', { icon: ic }), h('h4', { text: title }), h('p', { text }), action ? h('div', { class: 'mt-s' }, action) : null); }
function configMissingNotice(module) {
  const miss = ConfigurationManager.missingFor(module);
  if (!miss.length) return null;
  return h('div', { class: 'notice warn', icon: 'alert' }, h('div', null, h('p', null, h('b', { text: 'Parámetros pendientes de configuración: ' }), h('span', { text: miss.map(f => f.label).join(' · ') })), h('p', { class: 'small', text: 'Estos valores no están informados en los ficheros exportados de Postman. Introdúzcalos en Configuración o importe una colección/entorno que los contenga.' }), h('p', null, h('a', { href: '#/config', text: 'Abrir Configuración →' }))));
}

/* ------------------------------ Inicio ------------------------------ */
const HomeView = {
  init(root) {
    this.root = root;
    const hero = h('div', { class: 'hero' });
    staticHTML(hero, `
      <svg class="deco" viewBox="0 0 520 340" fill="none" stroke="#fff" stroke-width="1.2"><circle cx="380" cy="150" r="70"/><circle cx="380" cy="150" r="120"/><circle cx="380" cy="150" r="175"/><path d="M60 300 L380 150 L520 40"/><path d="M120 20 L380 150 L500 320"/><circle cx="380" cy="150" r="6" fill="#fff"/><circle cx="120" cy="20" r="4" fill="#fff"/><circle cx="60" cy="300" r="4" fill="#fff"/><circle cx="500" cy="320" r="4" fill="#fff"/><circle cx="520" cy="40" r="4" fill="#fff"/></svg>
      <div class="hero-inner">
        <div class="eyebrow">Proof of Concept · Powered by MuleSoft Agent Fabric</div>
        <h2><b>Agent Fabric Experience</b> para Técnicas Reunidas</h2>
        <p>Gobierno centralizado de agentes, herramientas MCP y modelos de lenguaje a través de MuleSoft Omni Gateway. Todas las invocaciones de esta aplicación son reales y se ejecutan directamente desde el navegador; el token de Entra ID lo obtiene el servicio de token del servidor.</p>
        <div class="row">
          <a class="btn btn-accent" href="#/mcp" data-icon="tool">Explorar herramientas MCP</a>
          <a class="btn btn-ghost" href="#/copilot" data-icon="copilot">Agentes A2A</a>
          <a class="btn btn-ghost" href="#/models" data-icon="layers">Enrutamiento de modelos</a>
        </div>
      </div>`);
    this.kpis = h('div', { class: 'grid g5 mt' });
    const arch = h('div', { class: 'card mt' }, h('div', { class: 'card-head' }, h('h3', { text: 'Arquitectura de la POC' }), h('span', { class: 'sub', text: 'Seleccione un destino para abrir su caso de uso' })), h('div', { class: 'arch-wrap arch' }));
    staticHTML(arch.lastChild, this.archSvg());
    $$('.node', arch).forEach(n => { const go = () => UIController.go(n.dataset.go); n.addEventListener('click', go); n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }); });
    const caps = [
      ['shield', 'Gobernanza centralizada de agentes', 'Un único punto de control y políticas para agentes, herramientas y modelos.'],
      ['lock', 'Seguridad y control de acceso', 'Client ID Enforcement y validación de JWT de Entra ID por identidad.'],
      ['network', 'Interoperabilidad con protocolos abiertos', 'MCP, A2A y APIs compatibles con OpenAI Responses.'],
      ['search', 'Descubrimiento dinámico de herramientas MCP', 'search_tools + invoke_tool: catálogo dinámico, sin integraciones fijas.'],
      ['copilot', 'Comunicación entre agentes (A2A)', 'Copilot Studio y Google Cloud Agent detrás del mismo gateway.'],
      ['route', 'Enrutamiento inteligente de modelos', 'Selección del LLM según el contenido semántico del prompt.'],
      ['layers', 'Abstracción de proveedores de IA', 'Gemini, Azure AI Foundry y Anthropic mediante un único Model Proxy.'],
      ['activity', 'Observabilidad de las invocaciones', 'Monitor de la actividad generada desde esta aplicación.']
    ];
    const capGrid = h('div', { class: 'grid g4' }, caps.map(([ic, t, d]) => h('div', { class: 'card cap' }, h('div', { class: 'ic', icon: ic }), h('div', null, h('h4', { text: t }), h('p', { text: d })))));
    this.mods = h('div', { class: 'grid g5' });
    root.append(hero, h('div', { class: 'eyebrow mt', style: { marginTop: '26px' }, text: 'Actividad de la sesión (invocaciones reales)' }), this.kpis, arch,
      h('div', { class: 'eyebrow', style: { marginTop: '26px' }, text: 'Capacidades que se demuestran' }), capGrid,
      h('div', { class: 'eyebrow', style: { marginTop: '26px' }, text: 'Estado de los casos de uso' }), this.mods);
    Bus.on('activity', Util.debounce(() => this.refresh(), 150)); Bus.on('config', () => this.refresh());
    setInterval(() => { if (UIController.current === 'inicio') this.refresh(); }, 15000);
    this.refresh();
  },
  archSvg() {
    const targets = [
      ['mcp', 'EasyVista MCP Server', 'MCP · Streamable HTTP · Entra ID', '#5f7997', ICON_PATHS.tool],
      ['copilot', 'Microsoft Copilot Studio', 'A2A 1.0 · SendMessage / GetTask', '#00a0df', ICON_PATHS.copilot],
      ['gcp', 'Google Cloud Agent', 'A2A 0.3 · message/send', '#469ba9', ICON_PATHS.cloud],
      ['semantic', 'LLM Proxy · Semantic Routing', 'POST /responses · sin «model»', '#8bb10a', ICON_PATHS.route],
      ['models', 'LLM Proxy · Model Routing', 'Gemini · GPT-5.4 · Claude Haiku', '#3fb6c9', ICON_PATHS.layers]
    ];
    const ty = [30, 134, 238, 342, 446];
    let s = `<svg viewBox="0 0 1200 540" role="img" aria-label="Diagrama de arquitectura: Técnicas Reunidas, MuleSoft Agent Fabric y destinos de IA"><defs>
      <linearGradient id="gw" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2d4560"/><stop offset="1" stop-color="#3d6680"/></linearGradient>
      <linearGradient id="trg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f4f8fb"/><stop offset="1" stop-color="#e9f1f7"/></linearGradient>
      <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="#74d1e0"/></marker></defs>`;
    // conexiones
    s += `<path class="flow" d="M300 270 C 360 270, 380 270, 440 270" stroke="#74d1e0" stroke-width="2.5" fill="none" marker-end="url(#arr)"/>`;
    ty.forEach(y => { s += `<path class="flow" d="M760 270 C 820 270, 820 ${y + 42}, 880 ${y + 42}" stroke="#74d1e0" stroke-width="2" fill="none" marker-end="url(#arr)"/>`; });
    // origen
    s += `<g><rect x="30" y="150" width="270" height="240" rx="18" fill="#fff" stroke="#d3dce5" stroke-width="1.5"/>
      <text x="165" y="186" text-anchor="middle" font-size="12" fill="#469ba9" letter-spacing="2">ORIGEN</text>
      <text x="165" y="214" text-anchor="middle" font-size="20" font-weight="500" fill="#24364b">Técnicas Reunidas</text>
      <text x="165" y="236" text-anchor="middle" font-size="13" fill="#6b7684">Usuarios · Aplicaciones · Agentes</text>
      <rect x="55" y="262" width="220" height="100" rx="12" fill="url(#trg)" stroke="#d3dce5"/>
      <g transform="translate(70 280) scale(1.1)" stroke="#5f7997" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">${ICON_PATHS.building}</g>
      <text x="105" y="296" font-size="14" font-weight="500" fill="#24364b">Agent Fabric</text><text x="105" y="314" font-size="14" font-weight="500" fill="#24364b">Experience</text>
      <text x="70" y="344" font-size="11.5" fill="#6b7684">SPA · HTML único · fetch() directo</text></g>`;
    // gateway
    s += `<g><rect x="440" y="40" width="320" height="460" rx="22" fill="url(#gw)"/>
      <g transform="translate(470 66) scale(1.35)"><path fill="#fff" d="M12 0C5.373 0 0 5.373 0 12c0 6.628 5.373 12 12 12 6.628 0 12-5.373 12-12S18.627 0 12 0zm0 1.055c6.045 0 10.945 4.9 10.945 10.945S18.045 22.945 12 22.945 1.055 18.045 1.055 12c0-6.044 4.9-10.945 10.945-10.945zM7.33 4.364s-2.993 1.647-3.96 5.25c-.647 2.224-.39 4.702.903 6.914a8.957 8.957 0 0 0 3.95 3.596l.802-3.062c-1.801-.85-3.11-2.571-3.11-4.79a5.647 5.647 0 0 1 .943-3.141l3.752 5.866h2.792l3.753-5.866a5.647 5.647 0 0 1 .943 3.14c0 2.22-1.308 3.94-3.109 4.791l.802 3.062a8.957 8.957 0 0 0 3.948-3.594c1.294-2.213 1.551-4.692.904-6.916l.002.003c-.966-3.603-3.96-5.251-3.96-5.251l-.336.527-4.341 6.797h-.003L7.656 4.876z"/></g>
      <text x="514" y="82" font-size="19" font-weight="500" fill="#fff">MuleSoft Agent Fabric</text>
      <text x="514" y="104" font-size="13" fill="#bdeef6" letter-spacing="1.5">OMNI GATEWAY</text>`;
    const chips = ['Client ID Enforcement', 'JWT Validation · Entra ID', 'MCP Gateway', 'A2A Agent Gateway', 'LLM Proxy · Semantic Routing', 'LLM Proxy · Model Routing', 'Políticas y observabilidad'];
    chips.forEach((c, i) => { const y = 140 + i * 49; s += `<rect x="470" y="${y}" width="260" height="36" rx="18" fill="rgba(255,255,255,.1)" stroke="rgba(116,209,224,.45)"/><circle cx="490" cy="${y + 18}" r="4" fill="#9ec60d"/><text x="504" y="${y + 23}" font-size="13.5" fill="#fff">${c}</text>`; });
    s += `</g>`;
    targets.forEach(([key, t, sub, col, ic], i) => {
      const y = ty[i];
      s += `<g class="node" data-go="${key}" tabindex="0" role="button" aria-label="Abrir ${t}"><rect class="box" x="880" y="${y}" width="290" height="84" rx="14" fill="#fff" stroke="#d3dce5" stroke-width="1.5"/>
        <rect x="880" y="${y}" width="6" height="84" rx="3" fill="${col}"/>
        <rect x="900" y="${y + 20}" width="44" height="44" rx="11" fill="${col}" opacity=".12"/>
        <g transform="translate(910 ${y + 30})" stroke="${col}" stroke-width="1.9" fill="none" stroke-linecap="round" stroke-linejoin="round">${ic}</g>
        <text x="958" y="${y + 38}" font-size="15" font-weight="500" fill="#24364b">${t}</text>
        <text x="958" y="${y + 58}" font-size="11.5" fill="#6b7684">${sub}</text>
        <text x="1150" y="${y + 47}" font-size="18" fill="#9fb3c6">›</text></g>`;
    });
    s += `<text x="1025" y="20" text-anchor="middle" font-size="12" fill="#469ba9" letter-spacing="2">SISTEMAS Y SERVICIOS DE IA</text></svg>`;
    return s;
  },
  refresh() {
    const st = ActivityMonitor.stats();
    const kp = (cls, ic, label, val, sub) => h('div', { class: `card kpi ${cls}` }, h('div', { class: 'k-label', icon: ic }, label), h('div', { class: 'k-val' }, val), h('div', { class: 'k-sub', text: sub }));
    $$('.k-label', this.kpis).forEach(() => { });
    this.kpis.replaceChildren(
      kp('slate', 'activity', 'Número de llamadas', String(st.total), st.pending ? `${st.pending} en curso` : 'Sesión actual'),
      kp('ok', 'check', 'Llamadas correctas', String(st.ok), st.done ? `${Math.round(st.ok / st.done * 100)} % de éxito` : 'Sin datos'),
      kp('err', 'alert', 'Llamadas fallidas', String(st.fail), st.fail ? 'Incluye errores de red, HTTP y protocolo' : 'Sin errores'),
      kp('', 'clock', 'Latencia media', st.avg != null ? Util.fmtMs(st.avg) : '—', 'Medida con performance.now()'),
      kp('green', 'zap', 'Última actividad', st.last ? Util.fmtTime(st.last) : '—', st.last ? Util.ago(st.last) : 'Ninguna invocación todavía'));
    hydrateIcons(this.kpis);
    const mods = ['mcp', 'copilot', 'gcp', 'semantic', 'models'];
    const desc = { mcp: 'Descubrimiento e invocación dinámica de herramientas EasyVista con control por rol.', copilot: 'Agente de Copilot Studio vía A2A síncrono y asíncrono.', gcp: 'Agente de Google Cloud (ADK) vía A2A message/send.', semantic: 'El gateway selecciona el modelo según el prompt.', models: 'Un único proxy para varios proveedores y comparativa.' };
    this.mods.replaceChildren(...mods.map(k => {
      const miss = k === 'mcp' ? ConfigurationManager.missingFor('mcp').concat(TokenManager.isValid('colaborador') || TokenManager.isValid('lector') ? [] : [{ label: 'token' }]) : ConfigurationManager.missingFor(k);
      const st2 = ActivityMonitor.stats(ActivityMonitor.forModule(k));
      const tag = k === 'mcp' && !ConfigurationManager.missingFor('mcp').length && miss.length ? h('span', { class: 'tag warn', text: 'Requiere token' }) : miss.length ? h('span', { class: 'tag warn', text: `${miss.length} parámetro(s) pendiente(s)` }) : h('span', { class: 'tag ok', text: 'Configurado' });
      const card = h('div', { class: 'card mod-card', tabindex: 0, role: 'button', onclick: () => UIController.go(k), onkeydown: (e) => { if (e.key === 'Enter') UIController.go(k); } },
        h('div', { class: 'mc-top', icon: MODULES[k].icon }, h('h4', { text: MODULES[k].label })), h('p', { text: desc[k] }), h('div', { class: 'row' }, tag, h('span', { class: 'tag', text: `${st2.total} llamada(s)` }), st2.fail ? h('span', { class: 'tag err', text: `${st2.fail} error(es)` }) : null));
      const ic = card.querySelector('.mc-top svg'); if (ic) card.querySelector('.mc-top').prepend(ic);
      return card;
    }));
  }
};

/* ------------------------------ MCP Tool Explorer ------------------------------ */
function normMatch(m) {
  if (!m || typeof m !== 'object') return { name: String(m), description: '', schema: null, annotations: null, raw: m, extras: {} };
  let o = m; if (Util.isObj(m.tool)) o = Object.assign({}, m, m.tool);
  const nameKeys = ['name', 'tool_name', 'toolName', 'id', 'operationId'];
  const schemaKeys = ['inputSchema', 'input_schema', 'parameters', 'schema', 'arguments_schema', 'argumentsSchema'];
  const name = nameKeys.map(k => o[k]).find(v => typeof v === 'string') || '(sin nombre)';
  let schema = schemaKeys.map(k => o[k]).find(v => v);
  if (typeof schema === 'string') schema = Util.tryJson(schema) || null;
  const used = new Set(nameKeys.concat(schemaKeys, ['description', 'tool', 'annotations', 'title']));
  const extras = {}; Object.keys(o).forEach(k => { if (!used.has(k)) extras[k] = o[k]; });
  return { name, title: o.title, description: o.description || o.summary || '', schema: Util.isObj(schema) ? schema : null, annotations: o.annotations || null, outputSchema: o.outputSchema, raw: m, extras };
}
function classifyTool(t) {
  const a = t.annotations || {};
  if (a.readOnlyHint === true) return { write: false, reason: 'annotations.readOnlyHint = true' };
  if (a.destructiveHint === true) return { write: true, reason: 'annotations.destructiveHint = true' };
  const ex = t.extras || {}; const method = String(ex.method || ex.httpMethod || ex.http_method || ex.verb || '').toUpperCase();
  if (method) return { write: !['GET', 'HEAD', 'OPTIONS'].includes(method), reason: `Método HTTP declarado: ${method}` };
  const n = String(t.name).toLowerCase();
  if (/^(get|list|search|find|read|query|fetch|retrieve|lookup|describe|count|show|view)([_\-.]|[a-z])/.test(n) && !/(post|patch|put|delete|create|update|remove|insert)/.test(n)) return { write: false, reason: 'Inferido por el nombre de la operación' };
  if (/(post|patch|put|delete|create|update|remove|insert|modify|close|cancel|add|assign|upload|set_)/.test(n)) return { write: true, reason: 'Inferido por el nombre de la operación' };
  return { write: true, reason: 'No se puede acreditar que sea de sólo lectura' };
}
function schemaParams(schema) {
  const props = (schema && schema.properties) || {}; const req = (schema && Array.isArray(schema.required)) ? schema.required : [];
  return { required: Object.keys(props).filter(k => req.includes(k)), optional: Object.keys(props).filter(k => !req.includes(k)), props };
}
function extractMatches(result) {
  if (!result) return null;
  const sc = result.structuredContent;
  if (sc && Array.isArray(sc.matches)) return { list: sc.matches, from: 'structuredContent.matches' };
  if (Array.isArray(sc)) return { list: sc, from: 'structuredContent' };
  if (sc && typeof sc === 'object') { const k = Object.keys(sc).find(x => Array.isArray(sc[x])); if (k) return { list: sc[k], from: `structuredContent.${k}` }; }
  for (const c of result.content || []) {
    if (c.type !== 'text') continue; const j = Util.tryJson(c.text);
    if (j && Array.isArray(j.matches)) return { list: j.matches, from: 'content[].text → matches' };
    if (Array.isArray(j)) return { list: j, from: 'content[].text' };
  }
  return null;
}
function guessKey(props, patterns, typeTest, required) {
  const keys = Object.keys(props || {});
  for (const p of patterns) { const k = keys.find(x => p.test(x) && typeTest(props[x])); if (k) return k; }
  return keys.find(x => (required || []).includes(x) && typeTest(props[x])) || keys.find(x => typeTest(props[x])) || null;
}
const isStr = (s) => s && (s.type === 'string' || (Array.isArray(s.type) && s.type.includes('string')));
const isObjSchema = (s) => s && (s.type === 'object' || !s.type || (Array.isArray(s.type) && s.type.includes('object')));

const MCPView = {
  init(root) {
    this.root = root;
    const S = AppState.mcp;
    S.role = MCP_ROLES.includes(ConfigurationManager.get('mcpDefaultRole')) ? ConfigurationManager.get('mcpDefaultRole') : S.role;
    this.connectBtn = h('button', { class: 'btn btn-primary', icon: 'plug', onclick: () => this.connect() }, 'Conectar');
    this.discBtn = h('button', { class: 'btn btn-ghost', icon: 'x', onclick: () => this.disconnect() }, 'Desconectar');
    this.tokenBtn = h('button', { class: 'btn btn-ghost', icon: 'key', title: 'Obtiene un access token de Entra ID (client_credentials) para la identidad activa', onclick: () => this.fetchToken() }, 'Gestionar token');
    root.appendChild(viewHead('Caso de uso · Model Context Protocol', 'MCP Tool Explorer', 'Descubrimiento dinámico de herramientas del MCP Server de EasyVista a través de MuleSoft Omni Gateway, con autenticación Microsoft Entra ID por identidad y demostración del control de acceso por roles.'));
    this.cfgNotice = h('div');
    this.rolePick = h('div', { class: 'role-pick', role: 'radiogroup', 'aria-label': 'Identidad' });
    this.tiles = h('div', { class: 'status-tiles' });
    this.notices = h('div', { class: 'stack' });
    root.appendChild(this.cfgNotice);
    root.appendChild(h('div', { class: 'card mt' }, h('div', { class: 'card-head' }, h('span', { icon: 'shield' }), h('h3', { text: 'Identidad, autenticación y sesión MCP' }), h('span', { class: 'sub', text: 'Cada rol mantiene su propio token y su propia sesión MCP' })),
      h('div', { class: 'card-pad stack' }, h('div', { class: 'grid', style: { gridTemplateColumns: 'minmax(280px,420px) 1fr', gap: '20px' } }, h('div', { class: 'stack' }, h('div', { class: 'flabel', text: 'Identidad activa' }), this.rolePick, h('div', { class: 'row' }, this.connectBtn, this.discBtn, this.tokenBtn)), this.tiles), this.notices)));
    $$('.card-head > span > svg', root).forEach(s => { s.style.width = '20px'; s.style.color = 'var(--tr-teal)'; });
    this.tabsEl = h('div', { class: 'tabs mt', role: 'tablist' });
    this.tabBody = h('div');
    root.append(this.tabsEl, this.tabBody, Inspector.create('mcp'));
    this.renderRoles();
    Bus.on('token', () => this.refreshStatus()); Bus.on('mcp', () => { this.refreshStatus(); this.renderTab(); });
    Bus.on('config', () => this.refreshCfg());
    setInterval(() => { if (UIController.current === 'mcp') this.refreshTiles(); }, 1000);
    this.refreshCfg(); this.refreshStatus(); this.renderTabs(); this.renderTab();
  },
  refreshCfg() { this.cfgNotice.replaceChildren(); const n = configMissingNotice('mcp'); if (n) this.cfgNotice.appendChild(n); },
  get role() { return AppState.mcp.role; },
  setRole(role, silent) {
    if (!MCP_ROLES.includes(role)) return; AppState.mcp.role = role;
    if (!this.root) return;
    this.renderRoles(); this.refreshStatus(); this.renderTab();
    if (!silent) UI.toast(`Identidad activa: ${ROLES[role].label}`, 'Las siguientes invocaciones utilizarán exclusivamente el token y la sesión MCP de este rol.', 'info', 3000);
  },
  renderRoles() {
    this.rolePick.replaceChildren(...MCP_ROLES.map(k => ROLES[k]).map(r => {
      const b = h('button', { class: `role-opt ${r.key} ${this.role === r.key ? 'on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(this.role === r.key), onclick: () => this.setRole(r.key) }, h('span', { class: 'ri', icon: r.icon }), h('span', null, h('b', { text: r.label }), h('span', { text: r.desc })));
      return b;
    }));
  },
  refreshStatus() { if (!this.root) return; this.refreshTiles(); this.refreshNotices(); const s = MCPClient.session(this.role); this.connectBtn.replaceChildren(); this.connectBtn.insertAdjacentHTML('afterbegin', icon(s.state === 'connected' ? 'refresh' : 'plug')); this.connectBtn.append(s.state === 'connected' ? 'Reconectar' : 'Conectar'); this.connectBtn.disabled = s.state === 'connecting'; this.discBtn.disabled = s.state === 'disconnected'; },
  refreshTiles() {
    const role = this.role; const st = TokenManager.status(role); const s = MCPClient.session(role);
    const tile = (l, v, sub, dot) => h('div', { class: 'stile' }, h('div', { class: 'st-l', text: l }), h('div', { class: 'st-v' }, dot ? h('span', { class: `dot ${dot}` }) : null, h('span', { text: v })), sub ? h('div', { class: 'st-s', text: sub }) : null);
    const e = st.e;
    const connLabel = { disconnected: 'Desconectado', connecting: 'Conectando…', connected: 'Conectado', error: 'Error' }[s.state];
    this.tiles.replaceChildren(
      tile('Rol activo', ROLES[role].label, `Token y sesión independientes`, role === 'lector' ? 'ok' : 'ok'),
      tile('Autenticación', st.label, e ? `Origen: ${e.source === 'curl' ? 'Entra ID · comando curl' : e.source === 'client_credentials' ? 'Entra ID · servicio de token' : 'token cargado manualmente'}` : 'Cargue un token o configure Entra ID', st.cls || ''),
      tile('Expiración del token', e && e.exp ? Util.fmtDateTime(e.exp) : '—', e && e.exp ? `Restante: ${Util.fmtDuration((e.exp - Date.now()) / 1000)} · renovación automática 90 s antes` : (e ? 'Expiración desconocida' : '—'), e && e.exp ? (st.state === 'valid' ? 'ok' : st.state === 'expiring' ? 'warn' : 'err') : ''),
      tile('Conexión MCP', connLabel, s.state === 'connected' ? `Protocolo ${s.protocolVersion || '—'} · Sesión ${s.sessionId ? Util.trunc(s.sessionId, 22) : (s.sessionHeaderVisible === false ? 'sin Mcp-Session-Id' : '—')}` : (s.error ? Util.trunc(s.error, 90) : 'Pulse Conectar para inicializar'), s.state === 'connected' ? 'ok' : s.state === 'connecting' ? 'busy' : s.state === 'error' ? 'err' : ''));
  },
  refreshNotices() {
    const role = this.role; const out = [];
    if (!TokenManager.isValid(role)) out.push(h('div', { class: 'notice info', icon: 'info' }, h('div', null, h('p', null, h('b', { text: `Se necesita un access token para el rol ${ROLES[role].label}. ` }), h('span', { text: 'Pulse «Gestionar token»: el servicio de token del servidor lo solicita a Entra ID y, si no es posible, se ofrece el comando curl de la identidad activa para ejecutarlo en el Terminal y cargar la respuesta con un clic. El token se guarda en cookies locales y se renueva automáticamente antes de caducar.' })), ConfigurationManager.missingEntra(role).length ? h('p', { class: 'small', text: `Parámetros pendientes en Configuración → Identidades y Entra ID: ${ConfigurationManager.missingEntra(role).join(', ')}.` }) : null)));
    const s = MCPClient.session(role);
    if (s.state === 'connected' && s.sessionHeaderVisible === false) out.push(h('div', { class: 'notice warn', icon: 'info' }, h('div', { text: 'El servidor no ha devuelto la cabecera Mcp-Session-Id o el gateway no la expone mediante Access-Control-Expose-Headers. Si el servidor utiliza sesiones, añada «Mcp-Session-Id» a las cabeceras expuestas en la política CORS.' })));
    if (s.versionWarning) out.push(h('div', { class: 'notice warn', icon: 'alert' }, h('div', { text: s.versionWarning })));
    this.notices.replaceChildren(...out);
  },
  async connect() {
    try { UI.busy(this.connectBtn, true, 'Conectando…'); await MCPClient.connect(this.role, { force: true }); UI.toast('Conectado al MCP Server', `${ROLES[this.role].label} · ${MCPClient.session(this.role).tools.length} herramienta(s) disponibles`, 'ok'); }
    catch (e) { UI.toast('No se ha podido conectar', e.message, 'err', 8000); if (e.kind === 'auth') this.tokenModal(); }
    finally { UI.busy(this.connectBtn, false); this.refreshStatus(); }
  },
  async disconnect() { await MCPClient.disconnect(this.role); UI.toast('Sesión MCP cerrada', ROLES[this.role].label, 'info', 2500); },
  /** POST url-encoded al Token endpoint con grant_type, client_id, client_secret y scope de la identidad activa. */
  /** Solicita el token al servicio de token del servidor; si no es posible, abre el flujo alternativo con curl. */
  async fetchToken() {
    const role = this.role;
    UI.busy(this.tokenBtn, true, 'Solicitando token…');
    try {
      if (TokenManager.backend.state !== 'ok') await TokenManager.probeBackend();
      const miss = TokenManager.missingAuto(role);
      if (miss.length) {
        UI.toast(TokenManager.backend.state === 'ok' ? 'Faltan parámetros de Entra ID' : 'Servicio de token no disponible', TokenManager.backend.state === 'ok' ? `Configúrelos en el servidor (Config Vars) o en Configuración → Identidades y Entra ID: ${miss.join(', ')}.` : `${TokenManager.backend.error || ''} Se abre la alternativa con comando curl.`, 'warn', 10000);
        this.tokenModal(role); return;
      }
      await TokenManager.getToken(role, { force: true });
      const e = TokenManager.entry(role);
      UI.toast(`Token obtenido · ${ROLES[role].label}`, e && e.exp ? `Válido hasta ${Util.fmtDateTime(e.exp)}` : 'Expiración no informada', 'ok', 5000);
    } catch (er) {
      UI.toast('No se ha podido obtener el token', 'Se abre la alternativa con comando curl. ' + er.message, 'warn', 12000);
      this.tokenModal(role);
    } finally { UI.busy(this.tokenBtn, false); this.refreshStatus(); }
  },
  tokenModal(role = this.role) { UI.modal({ title: `Access token · ${ROLES[role].label}`, body: TokenPanel(role), size: '' }); },
  TABS: [['server', 'Servidor y herramientas'], ['search', 'Búsqueda dinámica'], ['invoke', 'Invocación'], ['compare', 'Control de acceso por roles']],
  renderTabs() {
    this.tabsEl.replaceChildren(...this.TABS.map(([k, l], i) => h('button', { class: AppState.mcp.tab === k ? 'on' : '', role: 'tab', 'aria-selected': String(AppState.mcp.tab === k), onclick: () => { AppState.mcp.tab = k; this.renderTabs(); this.renderTab(); } }, h('span', { class: 'n', text: String(i + 1) }), l)));
  },
  renderTab() {
    if (!this.root) return;
    const t = AppState.mcp.tab;
    // Las pestañas con formularios conservan su DOM si no ha cambiado el contexto.
    const key = `${t}|${this.role}|${t === 'invoke' ? (AppState.mcp.selectedTool && AppState.mcp.selectedTool.name) : ''}|${MCPClient.session(this.role).state}|${MCPClient.session(this.role).toolsAt}`;
    if (this._tabKey === key && t !== 'server') return;
    this._tabKey = key;
    const el = ({ server: () => this.tabServer(), search: () => this.tabSearch(), invoke: () => this.tabInvoke(), compare: () => this.tabCompare() })[t]();
    this.tabBody.replaceChildren(el);
  },
  needConnection() {
    const b = h('button', { class: 'btn btn-primary', icon: 'plug', onclick: () => this.connect() }, `Conectar como ${ROLES[this.role].label}`);
    return h('div', { class: 'card' }, emptyState('plug', 'Sin sesión MCP para esta identidad', 'Inicialice la conexión (initialize → notifications/initialized → tools/list) para descubrir las herramientas que expone el servidor a este rol.', b));
  },
  toolCard(t, { onSelect, selected, showRaw = true } = {}) {
    const p = schemaParams(t.schema); const cls = classifyTool(t);
    const desc = h('p', { class: 'desc' }); appendChildren(desc, [t.description || 'Sin descripción.']);
    const more = (t.description || '').length > 260 ? h('button', { class: 'btn btn-ghost btn-xs', type: 'button', onclick: () => { desc.classList.toggle('open'); more.textContent = desc.classList.contains('open') ? 'Ver menos' : 'Ver más'; } }, 'Ver más') : null;
    const extrasKeys = Object.keys(t.extras || {}).filter(k => t.extras[k] !== null && typeof t.extras[k] !== 'object');
    return h('div', { class: `tool-card ${selected ? 'sel' : ''}` },
      h('div', { class: 'tc-head' }, h('div', { class: 'tc-ic', icon: 'tool' }), h('div', { class: 'grow', style: { minWidth: '0' } }, h('h4', { text: t.name }), t.title && t.title !== t.name ? h('div', { class: 'small muted', text: t.title }) : null), h('span', { class: `tag ${cls.write ? 'warn' : 'ok'}`, title: cls.reason, text: cls.write ? 'Escritura potencial' : 'Lectura' })),
      desc, more,
      h('div', { class: 'chips' }, p.required.map(k => h('span', { class: 'tag req', title: (p.props[k] && p.props[k].description) || '', text: `${k}*` })), p.optional.slice(0, 14).map(k => h('span', { class: 'tag opt', title: (p.props[k] && p.props[k].description) || '', text: k })), p.optional.length > 14 ? h('span', { class: 'tag', text: `+${p.optional.length - 14}` }) : null, !t.schema ? h('span', { class: 'tag warn', text: 'sin inputSchema' }) : (!p.required.length && !p.optional.length ? h('span', { class: 'tag', text: 'sin parámetros' }) : null)),
      extrasKeys.length ? h('dl', { class: 'kv small' }, extrasKeys.slice(0, 8).map(k => [h('dt', { text: k }), h('dd', { class: 'mono', text: Util.trunc(String(t.extras[k]), 120) })])) : null,
      h('div', { class: 'tc-foot' }, onSelect ? h('button', { class: `btn ${selected ? 'btn-primary' : 'btn-ghost'} btn-sm`, icon: selected ? 'check' : 'play', onclick: () => onSelect(t) }, selected ? 'Seleccionada' : 'Seleccionar') : null,
        t.schema ? h('button', { class: 'btn btn-ghost btn-sm', icon: 'json', onclick: () => UI.showJson(`inputSchema · ${t.name}`, t.schema) }, 'inputSchema') : null,
        showRaw ? h('button', { class: 'btn btn-ghost btn-sm', icon: 'code', onclick: () => UI.showJson(`Definición original · ${t.name}`, t.raw) }, 'JSON') : null));
  },
  tabServer() {
    const s = MCPClient.session(this.role);
    if (s.state !== 'connected') return s.state === 'connecting' ? h('div', { class: 'card' }, emptyState('plug', 'Conectando…', 'Inicializando la sesión MCP.')) : this.needConnection();
    const si = s.serverInfo || {};
    const caps = s.capabilities ? Object.keys(s.capabilities) : [];
    const tools = s.tools.map(t => Object.assign(normMatch(t), { raw: t }));
    const hasSearch = tools.some(t => t.name === 'search_tools'), hasInvoke = tools.some(t => t.name === 'invoke_tool');
    return h('div', { class: 'grid', style: { gridTemplateColumns: 'minmax(280px,380px) 1fr', alignItems: 'start' } },
      h('div', { class: 'card card-pad stack' }, h('h3', { text: 'Servidor MCP' }),
        h('dl', { class: 'kv' }, [['Nombre', si.name], ['Título', si.title], ['Versión', si.version], ['Protocolo propuesto', s.negotiation && s.negotiation.proposed], ['Protocolo negociado', s.protocolVersion], ['Mcp-Session-Id', s.sessionId || (s.sessionHeaderVisible === false ? 'No recibido / no expuesto' : '—')], ['Transporte', 'Streamable HTTP (POST · JSON o SSE)'], ['Inicializado', Util.fmtDateTime(s.initializedAt)], ['Identidad', ROLES[this.role].label]].filter(r => r[1]).map(([k, v]) => [h('dt', { text: k }), h('dd', { class: /Session|Protocolo/.test(k) ? 'mono' : '', text: String(v) })])),
        caps.length ? h('div', null, h('div', { class: 'flabel', text: 'Capabilities' }), h('div', { class: 'row', style: { gap: '6px', marginTop: '6px' } }, caps.map(c => h('span', { class: 'tag info', text: c })))) : null,
        s.instructions ? h('div', null, h('div', { class: 'flabel', text: 'Instructions' }), h('div', { class: 'small' }, ResponseRenderer.markdown(s.instructions))) : null,
        h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost btn-sm', icon: 'refresh', onclick: async (e) => { UI.busy(e.currentTarget, true, 'tools/list…'); try { await MCPClient.listTools(this.role); } catch (er) { UI.toast('tools/list ha fallado', er.message, 'err'); } finally { UI.busy(e.currentTarget, false); } } }, 'Repetir tools/list'), h('button', { class: 'btn btn-ghost btn-sm', icon: 'json', onclick: () => UI.showJson('tools/list', s.tools) }, 'JSON de tools/list'))),
      h('div', { class: 'stack' },
        h('div', { class: 'row' }, h('h3', { class: 'grow', text: `Herramientas expuestas (${tools.length})` }), h('span', { class: `tag ${hasSearch ? 'ok' : 'warn'}`, text: `search_tools ${hasSearch ? '✓' : 'no disponible'}` }), h('span', { class: `tag ${hasInvoke ? 'ok' : 'warn'}`, text: `invoke_tool ${hasInvoke ? '✓' : 'no disponible'}` })),
        !hasSearch || !hasInvoke ? h('div', { class: 'notice warn', icon: 'alert' }, h('div', { text: `Para esta identidad el servidor no expone ${[!hasSearch && 'search_tools', !hasInvoke && 'invoke_tool'].filter(Boolean).join(' ni ')}. Se muestran exclusivamente las herramientas devueltas por tools/list.` })) : null,
        tools.length ? h('div', { class: 'grid g2' }, tools.map(t => this.toolCard(t))) : h('div', { class: 'card' }, emptyState('tool', 'tools/list no ha devuelto herramientas', 'El servidor no expone herramientas para esta identidad.'))));
  },
  /* ---- Búsqueda dinámica ---- */
  tabSearch() {
    const s = MCPClient.session(this.role);
    if (s.state !== 'connected') return this.needConnection();
    const def = MCPClient.toolDef(this.role, 'search_tools');
    if (!def) return h('div', { class: 'card' }, emptyState('search', 'search_tools no está disponible', `El servidor no expone search_tools a la identidad ${ROLES[this.role].label}.`));
    const schema = def.inputSchema || { type: 'object', properties: {} };
    const props = schema.properties || {};
    const qKey = guessKey(props, [/^query$/i, /^q$/i, /search|query|keyword|term|text/i, /name/i], isStr, schema.required);
    const restSchema = Object.assign({}, schema, { properties: Object.fromEntries(Object.entries(props).filter(([k]) => k !== qKey)), required: (schema.required || []).filter(k => k !== qKey) });
    const restForm = new JsonSchemaFormRenderer(restSchema, { idPrefix: 'st_' });
    const prev = AppState.mcp.searchArgs || {};
    const restInit = Object.fromEntries(Object.entries(prev).filter(([k]) => k !== qKey));
    const qInput = h('input', { class: 'input', style: { fontSize: '16px', padding: '12px 16px', borderRadius: '50px' }, placeholder: qKey ? `${qKey} — p. ej. patch_requests_rfc_number` : 'search_tools no declara un parámetro de texto', 'aria-label': 'Texto de búsqueda' });
    qInput.value = prev[qKey] !== undefined ? prev[qKey] : 'patch_requests_rfc_number';
    if (!qKey) qInput.disabled = true;
    const btn = h('button', { class: 'btn btn-primary', icon: 'search', style: { padding: '12px 26px' } }, 'Buscar herramientas');
    const results = h('div', { class: 'mt' });
    const restKeys = Object.keys(restSchema.properties);
    const run = async () => {
      const errs = []; const rv = restForm.getValue(); errs.push(...rv.errors);
      const args = Object.assign({}, rv.value); if (qKey && qInput.value.trim()) args[qKey] = qInput.value.trim();
      if (qKey && (schema.required || []).includes(qKey) && !args[qKey]) errs.push(`${qKey}: obligatorio`);
      if (errs.length) { UI.toast('Revise los parámetros', errs.join(' · '), 'warn'); return; }
      AppState.mcp.searchArgs = args;
      UI.busy(btn, true, 'Buscando…');
      results.replaceChildren(h('div', { class: 'card card-pad row' }, h('span', { class: 'spinner' }), h('span', { text: `Ejecutando tools/call → search_tools como ${ROLES[this.role].label}…` })));
      try {
        const { result, rec } = await MCPClient.callTool(this.role, 'search_tools', args, { retryable: true, operation: 'tools/call · search_tools' });
        AppState.mcp.searchResults = { role: this.role, args, result, rec, at: new Date() };
      } catch (e) { AppState.mcp.searchResults = { role: this.role, args, error: e, rec: e.rec, at: new Date() }; }
      finally { UI.busy(btn, false); this.renderSearchResults(results); }
    };
    btn.addEventListener('click', run); qInput.addEventListener('keydown', e => { if (e.key === 'Enter') run(); });
    const card = h('div', { class: 'card card-pad stack' },
      h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'search_tools' }), h('span', { class: 'tag slate', text: `Identidad: ${ROLES[this.role].label}` }), h('button', { class: 'btn btn-ghost btn-sm', icon: 'json', onclick: () => UI.showJson('inputSchema · search_tools', schema) }, 'inputSchema')),
      def.description ? h('p', { class: 'small muted', style: { margin: 0 }, text: def.description }) : null,
      h('div', { class: 'row', style: { flexWrap: 'nowrap' } }, h('div', { class: 'grow' }, qInput), btn),
      qKey ? h('div', { class: 'hint', text: `El texto se envía en el parámetro «${qKey}» según el inputSchema de search_tools.` }) : null,
      restKeys.length ? h('details', { class: 'panel' }, h('summary', null, h('span', { text: `Parámetros adicionales de search_tools (${restKeys.length})` })), h('div', { class: 'panel-body' }, h('div', { class: 'mt-s' }, restForm.render(restInit)))) : null);
    const wrap = h('div', null, card, results);
    this.renderSearchResults(results);
    return wrap;
  },
  renderSearchResults(box) {
    const R = AppState.mcp.searchResults; box.replaceChildren();
    if (!R) { box.appendChild(h('div', { class: 'card' }, emptyState('search', 'Busque herramientas en el catálogo dinámico', 'search_tools consulta las herramientas disponibles en el servidor. Ejemplo inicial: patch_requests_rfc_number.'))); return; }
    const head = h('div', { class: 'row mb' }, h('h3', { class: 'grow', text: 'Resultados' }), h('span', { class: 'tag slate', text: `Rol: ${ROLES[R.role].label}` }), R.rec ? UI.httpTag(R.rec.httpStatus) : null, R.rec ? UI.outcomeTag(R.rec) : null, R.rec && R.rec.duration != null ? h('span', { class: 'tag', text: Util.fmtMs(R.rec.duration) }) : null, R.result ? h('button', { class: 'btn btn-ghost btn-sm', icon: 'json', onclick: () => UI.showJson('Respuesta original de search_tools', R.result) }, 'Ver JSON original') : null);
    box.appendChild(head);
    if (R.role !== this.role) box.appendChild(h('div', { class: 'notice info mb', icon: 'info' }, h('div', { text: `Estos resultados se obtuvieron con la identidad ${ROLES[R.role].label}. Repita la búsqueda para verlos como ${ROLES[this.role].label}.` })));
    if (R.error) { box.appendChild(UI.errorNotice(R.error)); return; }
    if (R.result && R.result.isError) { box.appendChild(ResponseRenderer.mcpResult(R.result)); return; }
    const ex = extractMatches(R.result);
    if (!ex) { box.appendChild(h('div', { class: 'notice warn', icon: 'alert' }, h('div', { text: 'La respuesta no contiene structuredContent.matches ni una lista reconocible. Se muestra el resultado original.' }))); box.appendChild(ResponseRenderer.mcpResult(R.result)); return; }
    const list = ex.list.map(normMatch);
    box.appendChild(h('div', { class: 'row mb' }, h('span', { class: 'tag info', text: `${list.length} herramienta${list.length === 1 ? '' : 's'} encontrada${list.length === 1 ? '' : 's'}` }), h('span', { class: 'small muted', text: `Origen: ${ex.from}` })));
    if (!list.length) { box.appendChild(h('div', { class: 'card' }, emptyState('search', 'Sin coincidencias', 'search_tools no ha devuelto herramientas para esta consulta.'))); return; }
    box.appendChild(h('div', { class: 'grid g3' }, list.map(t => this.toolCard(t, { selected: AppState.mcp.selectedTool && AppState.mcp.selectedTool.name === t.name, onSelect: (tt) => { AppState.mcp.selectedTool = tt; AppState.mcp.invokeArgs = undefined; AppState.mcp.lastInvoke = null; AppState.mcp.tab = 'invoke'; this.renderTabs(); this.renderTab(); UI.toast('Herramienta seleccionada', tt.name, 'info', 2200); } }))));
  },
  /* ---- Invocación ---- */
  invokeMapping(def) {
    const sc = (def && def.inputSchema) || {}; const props = sc.properties || {};
    const nameKey = guessKey(props, [/^(tool_?name|toolName)$/i, /^(name|tool|tool_?id|toolId)$/i, /^(operation|operation_?id|operationId)$/i, /tool|name/i], isStr, sc.required);
    const argsKey = guessKey(props, [/^(arguments|args)$/i, /^(params|parameters|input|tool_?input|toolInput|payload|tool_?arguments)$/i, /arg|param|input/i], (s) => isObjSchema(s) || isStr(s), sc.required);
    return { nameKey, argsKey: argsKey === nameKey ? null : argsKey, props, required: sc.required || [] };
  },
  tabInvoke() {
    const s = MCPClient.session(this.role);
    if (s.state !== 'connected') return this.needConnection();
    const t = AppState.mcp.selectedTool;
    if (!t) return h('div', { class: 'card' }, emptyState('tool', 'Ninguna herramienta seleccionada', 'Seleccione una herramienta en «Búsqueda dinámica». El formulario se generará a partir de su inputSchema.', h('button', { class: 'btn btn-primary', icon: 'search', onclick: () => { AppState.mcp.tab = 'search'; this.renderTabs(); this.renderTab(); } }, 'Ir a Búsqueda dinámica')));
    const def = MCPClient.toolDef(this.role, 'invoke_tool');
    if (!def) return h('div', { class: 'card' }, emptyState('tool', 'invoke_tool no está disponible', `El servidor no expone invoke_tool a la identidad ${ROLES[this.role].label}.`));
    const cls = classifyTool(t);
    const map = this.invokeMapping(def); const S = AppState.mcp;
    S.mapping = S.mapping && S.mapping.forDef === def ? S.mapping : { forDef: def, nameKey: map.nameKey, argsKey: map.argsKey };
    const mode = S.invokeMode || 'form';
    let form = new JsonSchemaFormRenderer(t.schema || { type: 'object', properties: {} }, { idPrefix: 'inv_' });
    const formBox = h('div'); const jsonTa = h('textarea', { class: 'textarea code', rows: 14, spellcheck: 'false', 'aria-label': 'Argumentos JSON' });
    const jsonErr = h('div', { class: 'field-err', hidden: true });
    const currentArgs = () => {
      if ((S.invokeMode || 'form') === 'json') { try { const v = JSON.parse(jsonTa.value || '{}'); jsonErr.hidden = true; return { value: v, errors: Util.isObj(v) ? [] : ['Los argumentos deben ser un objeto JSON'] }; } catch (e) { jsonErr.textContent = 'JSON no válido: ' + e.message; jsonErr.hidden = false; return { value: null, errors: ['JSON no válido'] }; } }
      return form.getValue();
    };
    const paintMode = () => {
      const m = S.invokeMode || 'form';
      formBox.replaceChildren(m === 'form' ? form.render(S.invokeArgs || {}) : h('div', { class: 'stack' }, jsonTa, jsonErr, h('div', { class: 'hint', text: 'Editor JSON avanzado: los argumentos se validan contra el inputSchema al ejecutar. Al volver al formulario se conservan los valores.' })));
      if (m === 'json') jsonTa.value = JSON.stringify(S.invokeArgs || {}, null, 2);
      segBtns.forEach(b => b.classList.toggle('on', b.dataset.m === m));
      updatePreview();
    };
    const segBtns = [['form', 'Formulario dinámico', 'form'], ['json', 'Editor JSON avanzado', 'json']].map(([m, l, ic]) => h('button', { type: 'button', 'data-m': m, icon: ic, onclick: () => {
      if ((S.invokeMode || 'form') === m) return;
      const cur = currentArgs(); if (cur.value === null) { UI.toast('Corrija el JSON antes de cambiar de modo', '', 'warn'); return; }
      S.invokeArgs = cur.value; S.invokeMode = m; form = new JsonSchemaFormRenderer(t.schema || { type: 'object', properties: {} }, { idPrefix: 'inv_' }); paintMode();
    } }, l));
    const otherProps = Object.keys(map.props).filter(k => k !== S.mapping.nameKey && k !== S.mapping.argsKey);
    const otherSchema = { type: 'object', properties: Object.fromEntries(otherProps.map(k => [k, map.props[k]])), required: map.required.filter(k => otherProps.includes(k)) };
    const otherForm = new JsonSchemaFormRenderer(otherSchema, { idPrefix: 'invx_' });
    const keyOpts = (sel) => [h('option', { value: '', text: '— ninguno —' }), ...Object.keys(map.props).map(k => h('option', { value: k, text: k, selected: k === sel }))];
    const nameSel = h('select', { class: 'select', onchange: () => { S.mapping.nameKey = nameSel.value || null; this._tabKey = null; this.renderTab(); } }, keyOpts(S.mapping.nameKey));
    const argsSel = h('select', { class: 'select', onchange: () => { S.mapping.argsKey = argsSel.value || null; this._tabKey = null; this.renderTab(); } }, keyOpts(S.mapping.argsKey));
    const preview = h('div');
    const buildInvokeArgs = (args) => {
      const ov = otherProps.length ? otherForm.getValue() : { value: {}, errors: [] };
      const out = Object.assign({}, ov.value);
      if (S.mapping.nameKey) out[S.mapping.nameKey] = t.name;
      if (S.mapping.argsKey) out[S.mapping.argsKey] = isStr(map.props[S.mapping.argsKey]) && !isObjSchema(map.props[S.mapping.argsKey]) ? JSON.stringify(args || {}) : (args || {});
      return { value: out, errors: ov.errors };
    };
    const updatePreview = Util.debounce(() => {
      const a = currentArgs(); const inv = buildInvokeArgs(a.value || {});
      preview.replaceChildren(jsonPre({ jsonrpc: '2.0', id: '…', method: 'tools/call', params: { name: 'invoke_tool', arguments: inv.value } }));
    }, 250);
    formBox.addEventListener('input', updatePreview); formBox.addEventListener('change', updatePreview);
    const resultBox = h('div', { class: 'mt' });
    const execBtn = h('button', { class: 'btn btn-primary', icon: 'play', style: { padding: '12px 26px' } }, 'Ejecutar invoke_tool');
    execBtn.addEventListener('click', async () => {
      const a = currentArgs(); const errs = a.errors.slice();
      if (!S.mapping.nameKey) errs.push('No se ha determinado el parámetro de invoke_tool que identifica la herramienta');
      const inv = buildInvokeArgs(a.value || {}); errs.push(...inv.errors);
      if (errs.length) { UI.toast('Validación de argumentos', errs.join(' · '), 'warn', 7000); return; }
      S.invokeArgs = a.value;
      if (cls.write) {
        const ok = await UI.confirm('Confirmar operación', h('div', { class: 'stack' },
          h('div', { class: 'notice warn', icon: 'alert' }, h('div', null, h('p', null, h('b', { text: 'Esta operación puede crear, modificar o eliminar información en el sistema destino. ' })), h('p', { class: 'small', text: `Motivo de la clasificación: ${cls.reason}. No se reintentará automáticamente.` }))),
          h('dl', { class: 'kv' }, h('dt', { text: 'Herramienta' }), h('dd', { class: 'mono', text: t.name }), h('dt', { text: 'Identidad' }), h('dd', { text: ROLES[this.role].label })),
          h('div', { class: 'flabel', text: 'Argumentos' }), jsonPre(a.value)), 'Ejecutar operación', true);
        if (!ok) return;
      }
      UI.busy(execBtn, true, 'Ejecutando…');
      resultBox.replaceChildren(h('div', { class: 'card card-pad row' }, h('span', { class: 'spinner' }), h('span', { text: `tools/call → invoke_tool → ${t.name} (${ROLES[this.role].label})` })));
      try { const { result, rec } = await MCPClient.callTool(this.role, 'invoke_tool', inv.value, { retryable: !cls.write, operation: `invoke_tool → ${t.name}`, context: { toolName: t.name } }); S.lastInvoke = { role: this.role, tool: t.name, result, rec }; }
      catch (e) { S.lastInvoke = { role: this.role, tool: t.name, error: e, rec: e.rec }; }
      finally { UI.busy(execBtn, false); this.renderInvokeResult(resultBox); }
    });
    const el = h('div', { class: 'stack' },
      h('div', { class: 'card card-pad stack' },
        h('div', { class: 'row' }, h('div', { class: 'tc-ic', style: { width: '40px', height: '40px', borderRadius: '10px', background: '#eef2f7', color: 'var(--tr-slate)', display: 'flex', alignItems: 'center', justifyContent: 'center' }, icon: 'tool' }), h('div', { class: 'grow' }, h('div', { class: 'tiny muted', text: 'Herramienta seleccionada' }), h('h3', { class: 'mono', style: { fontSize: '16px' }, text: t.name })), h('span', { class: `tag ${cls.write ? 'warn' : 'ok'}`, title: cls.reason, text: cls.write ? 'Escritura potencial · requiere confirmación' : 'Lectura' }), h('span', { class: 'tag slate', text: `Identidad: ${ROLES[this.role].label}` })),
        t.description ? h('div', { class: 'small' }, ResponseRenderer.markdown(t.description)) : null,
        !t.schema ? h('div', { class: 'notice warn', icon: 'alert' }, h('div', { text: 'search_tools no ha devuelto un inputSchema para esta herramienta. Utilice el editor JSON avanzado.' })) : null,
        h('div', { class: 'row' }, h('div', { class: 'seg' }, segBtns), h('span', { class: 'grow' }), h('span', { class: 'small muted' }, h('span', { class: 'dot', style: { background: 'var(--err)', width: '7px', height: '7px' } }), ' obligatorio  ', h('span', { class: 'dot', style: { background: '#fff', border: '1.5px solid #9aabbc', width: '7px', height: '7px' } }), ' opcional (no se envía si está vacío)')),
        formBox),
      h('div', { class: 'grid g2', style: { alignItems: 'start' } },
        h('div', { class: 'card card-pad stack' }, h('h3', { text: 'Mapeo hacia invoke_tool' }), h('p', { class: 'small muted', style: { margin: 0 }, text: 'Determinado a partir del inputSchema real de invoke_tool devuelto por tools/list. Puede ajustarse si fuera necesario.' }),
          h('div', { class: 'grid g2' }, h('div', { class: 'field' }, h('label', { text: 'Identificador de la herramienta' }), nameSel), h('div', { class: 'field' }, h('label', { text: 'Argumentos de la herramienta' }), argsSel)),
          otherProps.length ? h('div', null, h('div', { class: 'flabel mt-s', text: 'Otros parámetros de invoke_tool' }), h('div', { class: 'mt-s' }, otherForm.render({}))) : null,
          h('div', null, h('button', { class: 'btn btn-ghost btn-sm', icon: 'json', onclick: () => UI.showJson('inputSchema · invoke_tool', def.inputSchema) }, 'inputSchema de invoke_tool'))),
        h('div', { class: 'card card-pad stack' }, h('h3', { text: 'Vista previa de la petición' }), preview, h('div', { class: 'row' }, execBtn))),
      resultBox);
    paintMode(); this.renderInvokeResult(resultBox);
    return el;
  },
  renderInvokeResult(box) {
    const L = AppState.mcp.lastInvoke; box.replaceChildren();
    if (!L || !AppState.mcp.selectedTool || L.tool !== AppState.mcp.selectedTool.name) return;
    const head = h('div', { class: 'row mb' }, h('h3', { class: 'grow', text: `Resultado · ${L.tool}` }), h('span', { class: 'tag slate', text: `Rol: ${ROLES[L.role].label}` }), L.rec ? UI.httpTag(L.rec.httpStatus) : null, L.rec ? UI.outcomeTag(L.rec) : null, L.rec && L.rec.duration != null ? h('span', { class: 'tag', text: Util.fmtMs(L.rec.duration) }) : null, L.result ? h('button', { class: 'btn btn-ghost btn-sm', icon: 'copy', onclick: () => Util.copy(JSON.stringify(L.result, null, 2)) }, 'Copiar') : null, L.result ? h('button', { class: 'btn btn-ghost btn-sm', icon: 'json', onclick: () => UI.showJson(`Resultado original · ${L.tool}`, L.result) }, 'JSON original') : null);
    box.append(h('div', { class: 'card card-pad' }, head, L.error ? UI.errorNotice(L.error) : ResponseRenderer.mcpResult(L.result)));
  },
  /* ---- Comparación por roles ---- */
  tabCompare() {
    const S = AppState.mcp; const cmp = S.compareOp || 'tools/list';
    const t = S.selectedTool; const tCls = t ? classifyTool(t) : null;
    const opSel = h('select', { class: 'select', style: { maxWidth: '380px' }, onchange: () => { S.compareOp = opSel.value; this._tabKey = null; this.renderTab(); } },
      h('option', { value: 'tools/list', text: 'Descubrimiento: tools/list' }), h('option', { value: 'search_tools', text: 'Descubrimiento: search_tools' }),
      h('option', { value: 'invoke', text: t ? `Lectura: invoke_tool → ${t.name}` : 'Lectura: invoke_tool (seleccione una herramienta)', disabled: !t || tCls.write }));
    opSel.value = cmp;
    const q = h('input', { class: 'input', placeholder: 'Consulta para search_tools', value: (S.searchArgs && Object.values(S.searchArgs).find(v => typeof v === 'string')) || 'patch_requests_rfc_number' });
    const runBtn = h('button', { class: 'btn btn-primary', icon: 'compare' }, 'Comparar Colaborador vs Lector');
    const out = h('div', { class: 'mt' });
    runBtn.addEventListener('click', async () => {
      UI.busy(runBtn, true, 'Ejecutando con ambas identidades…');
      const res = {};
      for (const role of ['colaborador', 'lector']) {
        const r = { role, at: new Date() };
        try {
          await MCPClient.ensure(role);
          if (cmp === 'tools/list') { const x = await MCPClient.listTools(role); r.rec = x.rec; r.names = x.tools.map(tt => tt.name); r.ok = true; }
          else if (cmp === 'search_tools') {
            const def = MCPClient.toolDef(role, 'search_tools'); if (!def) throw new Error('search_tools no está disponible para esta identidad (tools/list).');
            const props = (def.inputSchema && def.inputSchema.properties) || {}; const qKey = guessKey(props, [/^query$/i, /^q$/i, /search|query|keyword|term|text/i, /name/i], isStr, def.inputSchema && def.inputSchema.required);
            const args = Object.assign({}, S.searchArgs || {}); if (qKey) args[qKey] = q.value.trim();
            const x = await MCPClient.callTool(role, 'search_tools', args, { retryable: true, operation: 'tools/call · search_tools (comparación)' });
            r.rec = x.rec; r.result = x.result; r.isError = !!(x.result && x.result.isError); const ex = extractMatches(x.result); r.names = ex ? ex.list.map(m => normMatch(m).name) : null; r.ok = !r.isError;
          } else {
            if (!t || tCls.write) throw new Error('Sólo se comparan invocaciones de lectura.');
            const def = MCPClient.toolDef(role, 'invoke_tool'); if (!def) throw new Error('invoke_tool no está disponible para esta identidad (tools/list).');
            const mp = this.invokeMapping(def); const args = {}; if (mp.nameKey) args[mp.nameKey] = t.name; if (mp.argsKey) args[mp.argsKey] = S.invokeArgs || {};
            const x = await MCPClient.callTool(role, 'invoke_tool', args, { retryable: true, operation: `invoke_tool → ${t.name} (comparación)`, context: { toolName: t.name } });
            r.rec = x.rec; r.result = x.result; r.isError = !!(x.result && x.result.isError); r.ok = !r.isError;
          }
        } catch (e) { r.error = e; r.rec = e.rec; r.ok = false; }
        res[role] = r;
      }
      S.compare = { op: cmp, res, tool: t && t.name };
      UI.busy(runBtn, false); this.renderCompare(out);
    });
    const el = h('div', null,
      h('div', { class: 'card card-pad stack' }, h('h3', { text: 'Demostración del control de acceso por roles' }),
        h('p', { class: 'small muted', style: { margin: 0 }, text: 'Ejecuta la misma operación con la identidad Colaborador y con la identidad Lector, cada una con su propio token y su propia sesión MCP. Se muestra exclusivamente el comportamiento real del gateway y del servidor. Las operaciones de escritura nunca se ejecutan automáticamente para comparar permisos.' }),
        h('div', { class: 'row' }, opSel, cmp === 'search_tools' ? q : null, runBtn),
        t && tCls.write ? h('div', { class: 'small muted', text: `La herramienta seleccionada (${t.name}) está clasificada como escritura potencial: no se ofrece en la comparación automática. Puede ejecutarla manualmente en «Invocación» con cada rol.` }) : null),
      out);
    this.renderCompare(out);
    return el;
  },
  renderCompare(box) {
    const C = AppState.mcp.compare; box.replaceChildren(); if (!C) return;
    const A = C.res.colaborador, B = C.res.lector;
    const setA = new Set(A.names || []), setB = new Set(B.names || []);
    const col = (r, other) => {
      const otherSet = new Set(other.names || []);
      const pe = r.rec && r.rec.protocolError;
      return h('div', { class: 'card cmp-col' }, h('div', { class: 'cc-head' }, h('span', { class: `dot ${r.ok ? 'ok' : 'err'}` }), h('b', { text: ROLES[r.role].label }), h('span', { class: `tag ${r.ok ? 'ok' : 'err'}`, text: r.ok ? 'Autorizada' : (r.isError ? 'Error de la herramienta' : 'Rechazada / error') })),
        h('div', { class: 'card-pad stack' },
          h('div', { class: 'row' }, r.rec ? UI.httpTag(r.rec.httpStatus) : h('span', { class: 'tag', text: 'sin HTTP' }), r.rec ? UI.outcomeTag(r.rec) : null, r.rec && r.rec.duration != null ? h('span', { class: 'tag', text: `⏱ ${Util.fmtMs(r.rec.duration)}` }) : null),
          r.error ? UI.errorNotice(r.error) : null,
          pe ? h('dl', { class: 'kv small' }, h('dt', { text: 'JSON-RPC code' }), h('dd', { class: 'mono', text: String(pe.code ?? '—') }), h('dt', { text: 'message' }), h('dd', { text: pe.message || '—' })) : null,
          r.names ? h('div', null, h('div', { class: 'flabel', text: `${C.op === 'tools/list' ? 'Herramientas disponibles' : 'Herramientas descubiertas'} (${r.names.length})` }), h('div', { class: 'row', style: { gap: '6px', marginTop: '6px' } }, r.names.length ? r.names.map(n => h('span', { class: `tag ${otherSet.has(n) ? 'slate' : 'warn'}`, title: otherSet.has(n) ? 'También disponible para el otro rol' : 'Sólo disponible para este rol', text: n })) : h('span', { class: 'muted small', text: 'Ninguna' }))) : null,
          C.op === 'invoke' && r.result ? h('div', { style: { maxHeight: '420px', overflow: 'auto' } }, ResponseRenderer.mcpResult(r.result)) : null));
    };
    const onlyA = [...setA].filter(x => !setB.has(x)), onlyB = [...setB].filter(x => !setA.has(x));
    box.append(
      h('div', { class: 'row mb' }, h('h3', { class: 'grow', text: `Comparación · ${C.op === 'invoke' ? 'invoke_tool → ' + C.tool : C.op}` })),
      h('div', { class: 'grid g2' }, col(A, B), col(B, A)),
      (A.names || B.names) ? h('div', { class: 'card card-pad mt' }, h('h3', { text: 'Diferencias observadas' }), h('dl', { class: 'kv mt-s' },
        h('dt', { text: 'Sólo Colaborador' }), h('dd', { text: onlyA.length ? onlyA.join(', ') : 'Ninguna' }),
        h('dt', { text: 'Sólo Lector' }), h('dd', { text: onlyB.length ? onlyB.join(', ') : 'Ninguna' }),
        h('dt', { text: 'Resultado' }), h('dd', { text: `Colaborador: ${A.ok ? 'autorizada' : 'rechazada / error'} · Lector: ${B.ok ? 'autorizada' : 'rechazada / error'}` }))) : null);
  }
};

/* Visor del contenido de un JWT (cabecera y payload decodificados, sin verificar la firma) */
const JwtViewer = {
  open(role) {
    const e = TokenManager.entry(role);
    if (!e || !e.token) { UI.toast('No hay token', `La identidad ${ROLES[role].label} no tiene token.`, 'warn'); return; }
    const d = Util.decodeJwtParts(e.token);
    if (!d) { UI.modal({ title: `Token · ${ROLES[role].label}`, body: h('div', { class: 'notice warn', icon: 'alert' }, h('div', { text: 'El token no tiene formato JWT (cabecera.payload.firma) o no se puede decodificar.' })) }); return; }
    const p = d.payload || {};
    const when = (k) => typeof p[k] === 'number' ? Util.fmtDateTime(p[k] * 1000) : null;
    const facts = [['Identidad', ROLES[role].label], ['Emitido (iat)', when('iat')], ['Válido desde (nbf)', when('nbf')], ['Expira (exp)', when('exp')],
      ['Restante', p.exp ? Util.fmtDuration(p.exp - Date.now() / 1000) : null], ['Audiencia (aud)', p.aud], ['Emisor (iss)', p.iss], ['Aplicación (appid / azp)', p.appid || p.azp],
      ['Roles', Array.isArray(p.roles) ? p.roles.join(', ') : p.roles], ['Algoritmo', d.header && d.header.alg], ['Firma', `${d.signatureLength} caracteres (no se verifica en el navegador)`]].filter(([, v]) => v !== undefined && v !== null && v !== '');
    const full = { header: d.header, payload: d.payload };
    const body = h('div', { class: 'stack' },
      h('dl', { class: 'kv small' }, facts.map(([k, v]) => [h('dt', { text: k }), h('dd', { class: /aud|iss|appid|Algoritmo/.test(k) ? 'mono' : '', text: String(v) })])),
      h('div', { class: 'flabel', text: 'Header' }), jsonPre(d.header),
      h('div', { class: 'flabel', text: 'Payload' }), jsonPre(d.payload),
      h('div', { class: 'row' },
        h('button', { class: 'btn btn-ghost btn-sm', icon: 'copy', onclick: () => { Util.copy(JSON.stringify(full, null, 2)); UI.toast('JSON copiado', 'Cabecera y payload del JWT (sin firma).', 'ok', 2500); } }, 'Copiar JSON'),
        h('span', { class: 'small muted', text: 'Decodificación local: el token no se envía a ningún servicio.' })));
    UI.modal({ title: `Contenido del JWT · ${ROLES[role].label}`, body, size: 'lg' });
  }
};

/* Tabla de identidades y tokens (todas las identidades, todos los casos de uso) */
function TokensTable() {
  const box = h('div', { class: 'stack' });
  const srcLabel = (e) => e.source === 'curl' ? 'Comando curl' : e.source === 'client_credentials' ? `Servicio de token${e.via === 'server' ? ' (credenciales del servidor)' : ''}` : 'Manual';
  const paint = () => {
    const b = TokenManager.backend;
    box.replaceChildren(
      h('div', { class: `notice ${b.state === 'ok' ? 'ok' : b.state === 'unavailable' ? 'warn' : 'info'}`, icon: b.state === 'ok' ? 'check' : 'info' }, h('div', { text: b.state === 'ok' ? `Servicio de token disponible (${b.url.replace(/\/config$/, '')}). Los tokens se renuevan automáticamente 90 s antes de caducar.` : b.state === 'unavailable' ? `Servicio de token no disponible: ${b.error || ''} Los tokens guardados siguen siendo utilizables hasta su expiración; para obtener nuevos use el comando curl («Gestionar»).` : 'Comprobando el servicio de token…' })),
      h('div', { class: 'grid g2' }, Object.values(ROLES).map(r => {
        const st = TokenManager.status(r.key), e = st.e, miss = TokenManager.missingAuto(r.key);
        const getBtn = h('button', { class: 'btn btn-primary btn-sm', icon: 'key', disabled: !TokenManager.canAuto(r.key), title: miss.length ? `Faltan: ${miss.join(', ')}` : 'Solicitar al servicio de token' }, e ? 'Renovar' : 'Obtener');
        getBtn.addEventListener('click', async () => { UI.busy(getBtn, true, '…'); try { await TokenManager.getToken(r.key, { force: true }); UI.toast(`Token obtenido · ${r.label}`, '', 'ok', 2500); } catch (er) { UI.toast(`No se ha podido obtener el token · ${r.label}`, er.message, 'err', 10000); } finally { if (getBtn.isConnected) UI.busy(getBtn, false); } });
        const cred = miss.length ? (b.state === 'ok' ? `Faltan: ${miss.join(', ')}` : '—') : `Completas (${TokenManager.credentialOrigin(r.key)})`;
        return h('div', { class: 'card card-pad stack', style: { gap: '10px' } },
          h('div', { class: 'row' }, h('span', { icon: r.icon, style: { color: 'var(--tr-slate)', display: 'flex' } }), h('b', { class: 'grow', style: { fontWeight: 500, fontSize: '15px' }, text: r.label }),
            h('span', { class: 'row', style: { gap: '6px' } }, h('span', { class: `dot ${st.cls}` }), h('span', { class: 'small', text: st.label }))),
          h('dl', { class: 'kv small', style: { margin: 0 } },
            h('dt', { text: 'Caso de uso' }), h('dd', { text: ROLE_USES[r.key] }),
            h('dt', { text: 'Expira' }), h('dd', { text: e && e.exp ? `${Util.fmtDateTime(e.exp)}${st.rem > 0 ? ` · quedan ${Util.fmtDuration(st.rem)}` : ''}` : '—' }),
            h('dt', { text: 'Origen' }), h('dd', { text: e ? srcLabel(e) : '—' }),
            h('dt', { text: 'Credenciales' }), h('dd', { style: miss.length && b.state === 'ok' ? { color: 'var(--warn, #9a6700)' } : null, text: cred })),
          h('div', { class: 'row', style: { gap: '6px', flexWrap: 'wrap' } }, getBtn,
            h('button', { class: 'btn btn-ghost btn-sm', icon: 'json', disabled: !e, onclick: () => JwtViewer.open(r.key) }, 'Ver JWT'),
            h('button', { class: 'btn btn-ghost btn-sm', icon: 'gear', onclick: () => UI.modal({ title: `Access token · ${r.label}`, body: TokenPanel(r.key) }) }, 'Gestionar'),
            h('button', { class: 'btn btn-danger btn-sm', icon: 'trash', disabled: !e, title: 'Invalidar y eliminar de las cookies', onclick: () => { TokenManager.invalidate(r.key); if (MCP_ROLES.includes(r.key)) { MCPClient.sessions[r.key] = MCPClient.newSession(); Bus.emit('mcp', r.key); } } }, 'Invalidar')));
      })));
    hydrateIcons(box);
  };
  paint();
  const off = Bus.on('token', () => { if (box.isConnected) paint(); else off(); });
  const tick = setInterval(() => { if (box.isConnected) paint(); else clearInterval(tick); }, 30000);
  return box;
}

/* Panel de token reutilizable (MCP y Configuración) */
function TokenPanel(role) {
  const wrap = h('div', { class: 'stack' });
  const detectOs = () => /Win/i.test(navigator.platform || navigator.userAgent) ? 'win' : /Linux/i.test(navigator.platform || '') ? 'linux' : 'mac';
  let os = detectOs();
  const paint = () => {
    const st = TokenManager.status(role); const e = st.e; const miss = ConfigurationManager.missingEntra(role);
    const claims = e && e.claims ? ['aud', 'iss', 'tid', 'appid', 'azp', 'roles', 'scp', 'iat', 'nbf', 'exp'].filter(k => e.claims[k] !== undefined) : [];
    const ta = h('textarea', { class: 'textarea code', rows: 3, placeholder: 'Pegue aquí la respuesta JSON de Entra ID ({"token_type":"Bearer","expires_in":…,"access_token":"…"}) o un access token', spellcheck: 'false', autocomplete: 'off' });
    const load = (text) => { try { const en = TokenManager.loadResponse(role, text); UI.toast(`Token cargado · ${ROLES[role].label}`, en.exp ? `Válido hasta ${Util.fmtDateTime(en.exp)}` : 'Expiración desconocida: se usará hasta recibir un 401', 'ok', 5000); if (en.exp && en.exp < Date.now()) UI.toast('Atención: el token ya ha caducado', '', 'warn'); try { navigator.clipboard && navigator.clipboard.writeText(''); } catch (_) { } } catch (er) { UI.toast('No se ha podido cargar el token', er.message, 'err', 9000); } };
    const pasteBtn = h('button', { class: 'btn btn-primary', icon: 'download', onclick: async () => {
      let text = '';
      try { text = await navigator.clipboard.readText(); } catch (_) { UI.toast('El navegador no permite leer el portapapeles', 'Pegue la respuesta en el campo inferior (Ctrl/⌘ + V) y pulse «Cargar».', 'warn', 8000); ta.focus(); return; }
      load(text);
    } }, '2 · Cargar respuesta del portapapeles');
    const copyBtn = h('button', { class: 'btn btn-accent', icon: 'terminal', disabled: !!miss.length, onclick: () => { Util.copy(TokenManager.curlCommand(role, os)); UI.toast('Comando copiado', os === 'win' ? 'Péguelo en Símbolo del sistema o PowerShell y pulse Intro. La respuesta quedará en el portapapeles.' : 'Péguelo en el Terminal y pulse Intro. La respuesta quedará en el portapapeles.', 'info', 7000); } }, '1 · Copiar comando curl');
    const osSeg = h('div', { class: 'seg' }, [['mac', 'macOS'], ['win', 'Windows'], ['linux', 'Linux']].map(([k, l]) => h('button', { type: 'button', class: os === k ? 'on' : '', onclick: () => { os = k; paint(); } }, l)));
    const masked = miss.length ? null : TokenManager.curlCommand(role, os).replace(/(client_secret=)[^'"]+/, '$1••••••');
    const backendRow = () => {
      const b = TokenManager.backend, m = TokenManager.missingAuto(role), orig = TokenManager.credentialOrigin(role);
      const recheck = h('button', { class: 'btn btn-ghost btn-sm', icon: 'refresh', onclick: () => TokenManager.probeBackend() }, 'Comprobar');
      if (b.state !== 'ok') return h('div', { class: `notice ${b.state === 'unavailable' ? 'warn' : 'info'}`, icon: b.state === 'unavailable' ? 'alert' : 'info' }, h('div', null, h('p', null, h('b', { text: 'Servicio de token: ' }), h('span', { text: b.state === 'unavailable' ? `no disponible. ${b.error || ''}` : 'comprobando…' })), h('div', { class: 'row mt-s' }, recheck)));
      return h('div', { class: `notice ${m.length ? 'warn' : 'ok'}`, icon: m.length ? 'alert' : 'check' }, h('div', null,
        h('p', null, h('b', { text: 'Servicio de token disponible' }), h('span', { text: ` · ${b.url.replace(/\/config$/, '')} · credenciales: ${orig}` })),
        m.length ? h('p', null, h('span', { text: `Faltan (configúrelos como Config Vars del servidor o en Configuración → Identidades y Entra ID): ${m.join(', ')}. ` }), h('a', { href: '#/config', text: 'Abrir Configuración →' })) : null,
        h('div', { class: 'row mt-s' }, recheck)));
    };
    wrap.replaceChildren(
      h('div', { class: 'row' }, h('span', { class: `dot ${st.cls}` }), h('b', { style: { fontWeight: 500 }, text: st.label }), e ? h('span', { class: 'tag', text: e.source === 'curl' ? 'Obtenido con curl' : e.source === 'client_credentials' ? `Servicio de token${e.via === 'server' ? ' · credenciales del servidor' : ''}` : 'Manual' }) : null, e && e.exp ? h('span', { class: 'tag slate', text: `Expira: ${Util.fmtDateTime(e.exp)}` }) : null, e ? h('button', { class: 'btn btn-ghost btn-sm', icon: 'json', onclick: () => JwtViewer.open(role) }, 'Ver JWT (JSON)') : null),
      claims.length ? h('details', { class: 'panel' }, h('summary', null, h('span', { class: 'small', text: 'Claims del token (sólo informativos)' })), h('div', { class: 'panel-body' }, h('dl', { class: 'kv small mt-s' }, claims.map(k => [h('dt', { text: k }), h('dd', { class: 'mono', text: Array.isArray(e.claims[k]) ? e.claims[k].join(', ') : (['iat', 'nbf', 'exp'].includes(k) ? `${e.claims[k]} (${Util.fmtDateTime(e.claims[k] * 1000)})` : String(e.claims[k])) })])))) : null,
      backendRow(),
      h('div', { class: 'row' }, (() => { const b = h('button', { class: 'btn btn-primary btn-sm', icon: 'key', disabled: !TokenManager.canAuto(role), title: 'El servidor de la aplicación solicita el token a Entra ID (client_credentials)' }, 'Solicitar al servicio de token'); b.addEventListener('click', async () => { UI.busy(b, true, 'Solicitando…'); try { await TokenManager.getToken(role, { force: true }); UI.toast(`Token obtenido · ${ROLES[role].label}`, '', 'ok'); } catch (er) { UI.toast('Solicitud directa fallida', er.message, 'err', 12000); } finally { if (b.isConnected) UI.busy(b, false); } }); return b; })(),
        TokenManager.lastAutoError[role] ? h('span', { class: 'small', style: { color: 'var(--err)' }, text: `Último intento: ${Util.fmtTime(TokenManager.lastAutoError[role].at)} · ${TokenManager.lastAutoError[role].msg}` }) : null),
      h('div', { class: 'card card-pad stack', style: { background: 'var(--soft)' } },
        h('div', { class: 'row' }, h('b', { class: 'grow', style: { fontWeight: 500 }, text: `Alternativa: comando curl · ${ROLES[role].label}` }), osSeg),
        miss.length ? h('div', { class: 'notice warn', icon: 'alert' }, h('div', null, h('p', { text: `Complete en Configuración → Identidades y Entra ID: ${miss.join(', ')}.` }), h('p', null, h('a', { href: '#/config', text: 'Abrir Configuración →' })))) : jsonPre(masked, 'raw'),
        h('div', { class: 'small muted', text: 'Paso 1: copie el comando y ejecútelo en el Terminal (POST url-encoded al Token endpoint con grant_type, client_id, client_secret y scope). Paso 2: la respuesta queda en el portapapeles; cárguela con el segundo botón.' }),
        h('div', { class: 'row' }, copyBtn, pasteBtn)),
      h('details', { class: 'panel' }, h('summary', null, h('span', { class: 'small', text: 'Pegar la respuesta o un token manualmente' })), h('div', { class: 'panel-body stack' }, h('div', { class: 'mt-s' }, ta), h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost btn-sm', icon: 'upload', onclick: () => load(ta.value) }, 'Cargar')))),
      h('div', { class: 'row' }, h('button', { class: 'btn btn-danger btn-sm', icon: 'trash', disabled: !e, onclick: () => { TokenManager.invalidate(role); MCPClient.sessions[role] = MCPClient.newSession(); Bus.emit('mcp', role); paint(); } }, 'Invalidar token')),
      h('div', { class: 'notice info', icon: 'info' }, h('div', { text: '«Gestionar token» solicita el token al servicio de token del servidor de la aplicación, que realiza el canje client_credentials con Microsoft Entra ID. La página web nunca llama directamente a Entra ID. Las credenciales pueden residir en el servidor (Config Vars) o enviarse desde la configuración del navegador. Como alternativa, el comando curl se ejecuta en el Terminal. Cada identidad tiene su propio token, que se guarda en cookies locales hasta su expiración y se renueva automáticamente antes de caducar. El comando copiado contiene el client_secret: no lo comparta.' })));
    hydrateIcons(wrap);
  };
  paint();
  const off = Bus.on('token', (r) => { if ((r === role || r === null) && wrap.isConnected) paint(); else if (!wrap.isConnected) off(); });
  return wrap;
}
