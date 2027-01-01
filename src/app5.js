
/* ------------------------------ Componentes de chat ------------------------------ */
function ChatPanel({ name, sub, icon: ic, color, placeholder, onSend }) {
  const body = h('div', { class: 'chat-body', 'aria-live': 'polite' });
  const input = h('textarea', { class: 'textarea', rows: 1, placeholder, 'aria-label': 'Mensaje' });
  const sendBtn = h('button', { class: 'btn btn-primary', icon: 'send', title: 'Enviar (Enter)' }, 'Enviar');
  const autosize = () => { input.style.height = 'auto'; input.style.height = Math.min(180, input.scrollHeight + 2) + 'px'; };
  input.addEventListener('input', autosize);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); sendBtn.click(); } });
  sendBtn.addEventListener('click', () => { const t = input.value.trim(); if (!t || sendBtn.disabled) return; input.value = ''; autosize(); onSend(t); });
  const av = h('div', { class: 'av', style: { background: color + '1f', color }, icon: ic });
  const el = h('div', { class: 'card chat' }, h('div', { class: 'chat-head' }, av, h('div', { class: 'grow' }, h('b', { text: name }), h('span', { text: sub })), h('span', { class: 'tag ms', text: 'vía Omni Gateway' })), body, h('div', { class: 'composer' }, input, sendBtn), h('div', { class: 'tiny muted', style: { padding: '0 16px 8px', background: '#fff' }, text: 'Enter para enviar · Shift+Enter para nueva línea' }));
  const scroll = () => { body.scrollTop = body.scrollHeight; };
  const api = {
    el, body, input, sendBtn,
    empty(node) { body.replaceChildren(node); },
    clearEmpty() { const e = body.querySelector('.empty'); if (e) e.remove(); },
    add(kind, content, meta) {
      api.clearEmpty();
      const avEl = h('div', { class: 'm-av' }); if (kind === 'user') avEl.textContent = 'TR'; else if (kind !== 'sys') avEl.insertAdjacentHTML('afterbegin', icon(ic));
      const bub = h('div', { class: 'bubble' }, content);
      const m = h('div', { class: `msg ${kind}` }, kind === 'sys' ? null : avEl, h('div', { style: { minWidth: '0' } }, bub, meta ? h('div', { class: 'm-meta' }, meta) : null));
      body.appendChild(m); scroll(); return m;
    },
    user(text) { return api.add('user', text, [h('span', { text: Util.fmtTime(new Date()) })]); },
    sys(text) { return api.add('sys', text); },
    typing() { const m = api.add('agent', h('span', { class: 'typing' }, h('i'), h('i'), h('i'))); return () => m.remove(); },
    error(e) { return api.add('err', UI.errorNotice(e)); },
    setBusy(b) { sendBtn.disabled = b; },
    scroll
  };
  return api;
}
function renderA2AOutput(out) {
  const wrap = h('div', { class: 'stack', style: { gap: '10px' } }); const texts = [];
  const block = (b) => {
    if (b.type === 'text') { texts.push(b.text); return ResponseRenderer.text(b.text); }
    if (b.type === 'data') { texts.push(JSON.stringify(b.data, null, 2)); return ResponseRenderer.value(b.data); }
    if (b.type === 'file') { const f = b.file || {}; const u = f.uri ? ResponseRenderer.safeUrl(f.uri) : null; return h('div', { class: 'row' }, h('span', { class: 'tag info', text: 'Fichero' }), u ? h('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: f.name || f.uri }) : h('span', { text: f.name || '(contenido embebido)' }), f.mimeType ? h('span', { class: 'tag', text: f.mimeType }) : null); }
    return jsonPre(b);
  };
  if (out.artifacts && out.artifacts.length) {
    out.artifacts.forEach((a, i) => {
      if (out.artifacts.length > 1 || a.name) wrap.appendChild(h('div', { class: 'tiny muted', text: `Artefacto ${i + 1}${a.name ? ' · ' + a.name : ''}` }));
      a.blocks.forEach(b => wrap.appendChild(h('div', { class: 'md' }, block(b))));
    });
  } else out.blocks.forEach(b => wrap.appendChild(h('div', null, block(b))));
  if (!wrap.childNodes.length) wrap.appendChild(h('span', { class: 'muted', text: 'El agente no ha devuelto contenido textual. Consulte la respuesta original en el inspector.' }));
  return { node: wrap, text: texts.join('\n\n') };
}
function agentCardView(card) {
  const kv = (rows) => h('dl', { class: 'kv' }, rows.filter(r => r[1] !== undefined && r[1] !== null && r[1] !== '').map(([k, v]) => [h('dt', { text: k }), h('dd', null, v instanceof Node ? v : String(v))]));
  const caps = card.capabilities || {};
  const ifaces = card.supportedInterfaces || card.additionalInterfaces || card.interfaces;
  const sec = card.securitySchemes || card.security || card.securityRequirements;
  return h('div', { class: 'stack' },
    h('div', { class: 'row' }, h('h3', { class: 'grow', text: card.name || 'Agente' }), card.version ? h('span', { class: 'tag slate', text: `v${card.version}` }) : null, card.protocolVersion ? h('span', { class: 'tag info', text: `A2A ${card.protocolVersion}` }) : null, card.preferredTransport ? h('span', { class: 'tag', text: card.preferredTransport }) : null),
    card.description ? h('div', { class: 'small', style: { maxHeight: '220px', overflow: 'auto', border: '1px solid var(--line)', borderRadius: '10px', padding: '10px 14px' } }, ResponseRenderer.markdown(card.description)) : null,
    kv([['URL', card.url], ['Proveedor', card.provider && (card.provider.organization || JSON.stringify(card.provider))], ['Documentación', card.documentationUrl], ['Modos de entrada', (card.defaultInputModes || []).join(', ')], ['Modos de salida', (card.defaultOutputModes || []).join(', ')]]),
    h('div', null, h('div', { class: 'flabel', text: 'Capacidades' }), h('div', { class: 'row mt-s' }, Object.keys(caps).length ? Object.entries(caps).map(([k, v]) => k === 'extensions' ? (v || []).map(x => h('span', { class: 'tag info', title: x.description || '', text: `extensión: ${x.uri}` })) : h('span', { class: `tag ${v ? 'ok' : 'opt'}`, text: `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}` })) : h('span', { class: 'muted small', text: 'No declaradas' }))),
    ifaces ? h('div', null, h('div', { class: 'flabel', text: 'Protocolos / interfaces' }), ResponseRenderer.value(ifaces)) : null,
    h('div', null, h('div', { class: 'flabel', text: 'Autenticación' }), sec ? ResponseRenderer.value(sec) : h('span', { class: 'muted small', text: 'La Agent Card no declara esquemas de seguridad (el acceso se controla en Omni Gateway mediante client_id / client_secret).' })),
    (card.skills || []).length ? h('div', null, h('div', { class: 'flabel', text: `Skills (${card.skills.length})` }), h('div', { class: 'stack mt-s' }, card.skills.map(s => h('div', { class: 'card card-pad', style: { padding: '12px 14px' } }, h('div', { class: 'row' }, h('b', { style: { fontWeight: 500 }, text: s.name || s.id }), (s.tags || []).map(t => h('span', { class: 'tag', text: t }))), s.description ? h('div', { class: 'small mt-s', style: { maxHeight: '160px', overflow: 'auto' } }, ResponseRenderer.markdown(s.description)) : null, (s.examples || []).length ? h('div', { class: 'tiny muted mt-s', text: 'Ejemplos: ' + s.examples.join(' · ') }) : null)))) : null,
    h('details', { class: 'panel' }, h('summary', null, h('span', { text: 'JSON completo de la Agent Card' })), h('div', { class: 'panel-body' }, h('div', { class: 'row mt-s mb', style: { marginBottom: '8px' } }, h('button', { class: 'btn btn-ghost btn-sm', icon: 'copy', onclick: () => Util.copy(JSON.stringify(card, null, 2)) }, 'Copiar JSON')), jsonPre(card))));
}
async function showAgentCard(client, btn) {
  UI.busy(btn, true, 'Consultando…');
  try { const { card } = await client.agentCard(); UI.modal({ title: 'Agent Card', body: agentCardView(card) }); }
  catch (e) { UI.modal({ title: 'Agent Card', size: 'sm', body: UI.errorNotice(e) }); }
  finally { UI.busy(btn, false); }
}
function sideCard(title, ...content) { return h('div', { class: 'card card-pad stack' }, h('h3', { style: { fontSize: '15px' }, text: title }), ...content); }

/* ------------------------------ Copilot Studio ------------------------------ */
const CopilotView = {
  init(root) {
    const S = AppState.copilot;
    root.appendChild(viewHead('Caso de uso · Agent-to-Agent (A2A)', 'Microsoft Copilot Studio Agent', 'Invocación del agente de Copilot Studio mediante A2A a través de MuleSoft Omni Gateway, en modalidad síncrona o asíncrona con GetTask, conservando el contexto de la conversación.'));
    this.cfg = h('div'); root.appendChild(this.cfg);
    this.chat = ChatPanel({ name: 'Copilot Studio Agent', sub: 'A2A · SendMessage / GetTask', icon: 'copilot', color: '#00a0df', placeholder: 'Escriba un mensaje para el agente de Copilot Studio…', onSend: (t) => this.send(t) });
    this.resetChat();
    const modeSeg = h('div', { class: 'seg' }, [['sync', 'Síncrono'], ['async', 'Asíncrono']].map(([m, l]) => h('button', { type: 'button', 'data-m': m, class: S.mode === m ? 'on' : '', onclick: () => { S.mode = m; paintSeg(); } }, l)));
    const pollSeg = h('div', { class: 'seg' }, [['auto', 'Polling automático'], ['manual', 'Consulta manual']].map(([m, l]) => h('button', { type: 'button', 'data-p': m, class: S.pollMode === m ? 'on' : '', onclick: () => { S.pollMode = m; paintSeg(); } }, l)));
    const pollRow = h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'flabel', text: 'Seguimiento de tareas' }), pollSeg);
    const paintSeg = () => { $$('button', modeSeg).forEach(b => b.classList.toggle('on', b.dataset.m === S.mode)); $$('button', pollSeg).forEach(b => b.classList.toggle('on', b.dataset.p === S.pollMode)); pollRow.hidden = S.mode !== 'async'; };
    this.info = h('dl', { class: 'kv small' });
    this.checkBtn = h('button', { class: 'btn btn-ghost btn-sm', icon: 'refresh', onclick: () => this.manualCheck() }, 'Consultar estado (GetTask)');
    this.stopBtn = h('button', { class: 'btn btn-danger btn-sm', icon: 'stop', onclick: () => this.stopPolling('manual') }, 'Detener consultas');
    const cardBtn = h('button', { class: 'btn btn-ghost btn-sm', icon: 'card' }, 'Consultar Agent Card'); cardBtn.addEventListener('click', () => showAgentCard(CopilotA2AClient, cardBtn));
    const prompts = ['Do I need a license to work in Office 365?', 'Do I need a license to work in Copilot Studio?', 'Summarize the previous response in a single sentence.'];
    const side = h('div', { class: 'side-stack' },
      sideCard('Modalidad', h('div', { class: 'stack', style: { gap: '6px' } }, h('div', { class: 'flabel', text: 'Invocación' }), modeSeg), pollRow, h('div', { class: 'hint', text: 'Asíncrono envía configuration.returnImmediately = true y consulta la tarea con GetTask.' })),
      sideCard('Conversación', this.info, h('div', { class: 'row' }, this.checkBtn, this.stopBtn), h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost btn-sm', icon: 'plus', onclick: () => this.newConversation() }, 'Nueva conversación'), cardBtn)),
      sideCard('Prompts de ejemplo', h('div', { class: 'stack', style: { gap: '8px' } }, prompts.map((p, i) => h('button', { class: 'prompt-chip', type: 'button', onclick: () => { this.chat.input.value = p; this.chat.input.focus(); this.chat.input.dispatchEvent(new Event('input')); } }, h('small', { text: i === 2 ? 'Continuación de contexto' : 'Nueva consulta' }), p))), h('div', { class: 'hint', text: 'Se cargan en el editor sin enviarse automáticamente.' })),
      sideCard('Endpoint', h('div', { class: 'ins-url', 'data-ep': '1' }), h('div', { class: 'row' }, h('span', { class: 'method', text: 'POST' }), h('span', { class: 'tag', text: 'JSON-RPC 2.0' }), h('span', { class: 'tag info', text: 'A2A 1.0' }))));
    root.appendChild(h('div', { class: 'chat-layout' }, this.chat.el, side));
    root.appendChild(Inspector.create('copilot'));
    this.side = side; paintSeg(); this.refresh();
    Bus.on('config', () => this.refresh());
  },
  resetChat() { this.chat.empty(emptyState('copilot', 'Nueva conversación con Copilot Studio', 'Envíe un mensaje o seleccione un prompt de ejemplo. El contextId devuelto en result.task.contextId se reutilizará para continuar la conversación.')); },
  refresh() {
    const S = AppState.copilot; const P = S.polling;
    this.cfg.replaceChildren(); const n = configMissingNotice('copilot'); if (n) this.cfg.appendChild(n);
    const ep = $('[data-ep]', this.side); if (ep) ep.textContent = CopilotA2AClient.endpoint();
    this.info.replaceChildren(...[['contextId', S.contextId || '— (nueva conversación)'], ['Último taskId', S.taskId || '—'], ['Estado', S.taskState ? `${A2A.stateLabel(S.taskState)} (${S.taskState})` : '—'], ['Polling', P ? (P.stopped ? `Detenido · ${P.count} consulta(s)` : `Activo · ${P.count} consulta(s)`) : 'Inactivo']].flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { class: 'mono', text: v })]));
    this.checkBtn.disabled = !S.taskId || (P && P.inflight);
    this.stopBtn.disabled = !P || P.stopped;
  },
  async send(text) {
    const S = AppState.copilot; const epoch = S.epoch;
    this.chat.user(text); const stopTyping = this.chat.typing(); this.chat.setBusy(true);
    try {
      const r = await CopilotA2AClient.sendMessage(text, { async: S.mode === 'async', contextId: S.contextId });
      if (epoch !== S.epoch) return;
      stopTyping();
      const ctx = A2A.contextOf(r.task, r.message); if (ctx) S.contextId = ctx;
      const state = r.task && r.task.status && r.task.status.state;
      if (r.task) { S.taskId = r.task.id || S.taskId; S.taskState = state || null; }
      if (r.task && state && !A2A.isTerminal(state) && !A2A.isInterrupted(state)) this.taskBubble(r.task, epoch, r.rec);
      else this.renderResult(r.task, r.message, r.rec);
    } catch (e) { if (epoch !== S.epoch) return; stopTyping(); this.chat.error(e); }
    finally { if (epoch === S.epoch) this.chat.setBusy(false); this.refresh(); }
  },
  renderResult(task, message, rec, extraMeta) {
    const out = A2A.agentOutput(task, message); const r = renderA2AOutput(out);
    const state = task && task.status && task.status.state;
    const meta = [h('span', { text: Util.fmtTime(new Date()) }), rec && rec.duration != null ? h('span', { text: `⏱ ${Util.fmtMs(rec.duration)}` }) : null, state ? h('span', { class: `tag ${A2A.stateCls(state)}`, text: A2A.stateLabel(state) }) : null, out.source ? h('span', { class: 'tag', text: `origen: ${out.source}` }) : null, extraMeta || null, r.text ? h('button', { class: 'btn btn-ghost btn-xs', icon: 'copy', onclick: () => Util.copy(r.text) }, 'Copiar') : null];
    if (state && ['failed', 'rejected'].includes(A2A.normState(state))) r.node.prepend(h('div', { class: 'notice err', icon: 'alert' }, h('div', { text: `La tarea ha finalizado con estado ${state}.` })));
    if (state && A2A.isInterrupted(state)) r.node.prepend(h('div', { class: 'notice warn', icon: 'info' }, h('div', { text: `El agente indica el estado ${state}: puede responder en la misma conversación.` })));
    this.chat.add('agent', r.node, meta);
  },
  taskBubble(task, epoch, rec) {
    const S = AppState.copilot;
    const stateTag = h('span', { class: `tag ${A2A.stateCls(task.status.state)}`, text: A2A.stateLabel(task.status.state) });
    const counter = h('span', { class: 'tag', text: '0 consultas' });
    const last = h('span', { class: 'tiny muted', text: '' });
    const note = h('div', { class: 'tiny muted' });
    const box = h('div', { class: 'task-box' }, h('div', { class: 'tb-row' }, h('span', { class: 'spinner' }), h('b', { style: { fontWeight: 500 }, text: 'Tarea asíncrona en curso' }), stateTag), h('div', { class: 'tb-row' }, h('span', { class: 'mono tiny', text: `taskId: ${task.id}` })), h('div', { class: 'tb-row' }, counter, last), note);
    const msg = this.chat.add('agent', box, [h('span', { text: Util.fmtTime(new Date()) }), rec && rec.duration != null ? h('span', { text: `SendMessage ⏱ ${Util.fmtMs(rec.duration)}` }) : null]);
    const ui = { msg, box, stateTag, counter, last, note, taskId: task.id, epoch };
    S.taskUI = ui;
    if (S.pollMode === 'auto') this.startPolling(ui);
    else note.textContent = 'Consulta manual: pulse «Consultar estado (GetTask)» en el panel lateral.';
  },
  updateTaskUI(ui, task, count) {
    const st = task && task.status && task.status.state;
    ui.stateTag.className = `tag ${A2A.stateCls(st)}`; ui.stateTag.textContent = A2A.stateLabel(st) + (st ? ` (${st})` : '');
    ui.counter.textContent = `${count} consulta${count === 1 ? '' : 's'}`; ui.last.textContent = `Última: ${Util.fmtTime(new Date())}`;
  },
  completeTask(ui, task, rec) {
    const S = AppState.copilot;
    const sp = ui.box.querySelector('.spinner'); if (sp) sp.remove();
    ui.box.querySelector('b').textContent = 'Tarea asíncrona finalizada';
    const ctx = task.contextId; if (ctx) S.contextId = ctx;
    S.taskState = task.status && task.status.state;
    this.renderResult(task, null, rec, h('span', { class: 'tag slate', text: `GetTask #${(S.polling && S.polling.count) || ui.manualCount || 1}` }));
  },
  startPolling(ui) {
    const S = AppState.copilot; this.stopPolling(null, true);
    const P = { ui, taskId: ui.taskId, count: 0, started: Date.now(), stopped: false, inflight: false, errors: 0, ctrl: new AbortController(), epoch: ui.epoch };
    S.polling = P;
    const base = ConfigurationManager.num('copilotPollInterval'); const timeout = ConfigurationManager.num('copilotTaskTimeout') * 1000;
    ui.note.textContent = `Polling automático cada ${Util.fmtMs(base)} · timeout ${Math.round(timeout / 1000)} s`;
    const next = () => { if (P.stopped) return; const f = P.count >= 10 ? Math.min(4, Math.pow(1.25, P.count - 9)) : 1; P.timer = setTimeout(tick, Math.min(10000, base * f)); };
    const tick = async () => {
      if (P.stopped) return;
      if (Date.now() - P.started > timeout) { this.stopPolling('timeout'); return; }
      P.inflight = true; P.count++; this.refresh();
      try {
        const r = await CopilotA2AClient.getTask(P.taskId, P.ctrl.signal);
        if (P.stopped || P.epoch !== S.epoch) return;
        P.errors = 0; const st = r.task && r.task.status && r.task.status.state; S.taskState = st || S.taskState;
        this.updateTaskUI(ui, r.task, P.count);
        if (r.task && (A2A.isTerminal(st) || A2A.isInterrupted(st))) { P.stopped = true; this.completeTask(ui, r.task, r.rec); this.refresh(); return; }
      } catch (e) {
        if (P.stopped || P.epoch !== S.epoch) return;
        P.errors++; ui.note.textContent = `Error en GetTask (${P.errors}/3): ${e.message}`;
        if (P.errors >= 3) { this.stopPolling('errors'); return; }
      } finally { P.inflight = false; this.refresh(); }
      next();
    };
    next();
  },
  stopPolling(reason, silent) {
    const P = AppState.copilot.polling; if (!P || P.stopped) return;
    P.stopped = true; clearTimeout(P.timer); P.ctrl.abort();
    const msgs = { manual: 'Consultas detenidas manualmente. La tarea remota NO se ha cancelado: puede seguir consultándola con GetTask.', timeout: 'Timeout máximo de polling alcanzado. La tarea remota no se ha cancelado.', errors: 'Polling detenido tras 3 errores consecutivos. La tarea remota no se ha cancelado.' };
    if (reason && P.ui) { P.ui.note.textContent = msgs[reason]; const sp = P.ui.box.querySelector('.spinner'); if (sp) sp.remove(); }
    if (reason && !silent) UI.toast('Polling detenido', msgs[reason], 'warn', 6000);
    this.refresh();
  },
  async manualCheck() {
    const S = AppState.copilot; if (!S.taskId) return;
    if (S.polling && S.polling.inflight) return;
    const epoch = S.epoch; UI.busy(this.checkBtn, true, 'GetTask…');
    try {
      const r = await CopilotA2AClient.getTask(S.taskId);
      if (epoch !== S.epoch) return;
      const st = r.task && r.task.status && r.task.status.state; S.taskState = st || S.taskState;
      const ui = S.taskUI && S.taskUI.taskId === S.taskId ? S.taskUI : null;
      if (ui) { ui.manualCount = (ui.manualCount || 0) + 1; this.updateTaskUI(ui, r.task, (S.polling ? S.polling.count : 0) + ui.manualCount); }
      if (r.task && (A2A.isTerminal(st) || A2A.isInterrupted(st))) {
        if (S.polling && !S.polling.stopped) { S.polling.stopped = true; clearTimeout(S.polling.timer); }
        if (ui && !ui.done) { ui.done = true; this.completeTask(ui, r.task, r.rec); } else this.renderResult(r.task, null, r.rec);
      } else UI.toast('Estado de la tarea', `${A2A.stateLabel(st)} (${st || 'sin estado'})`, 'info', 2500);
    } catch (e) { if (epoch === S.epoch) UI.toast('GetTask ha fallado', e.message, 'err', 7000); }
    finally { UI.busy(this.checkBtn, false); this.refresh(); }
  },
  newConversation() {
    const S = AppState.copilot; this.stopPolling(null, true);
    S.epoch++; S.contextId = null; S.taskId = null; S.taskState = null; S.polling = null; S.taskUI = null;
    this.chat.setBusy(false); this.resetChat(); this.refresh();
    UI.toast('Nueva conversación', 'Contexto eliminado. Las respuestas de peticiones anteriores se descartarán.', 'info', 3000);
  }
};

/* ------------------------------ Google Cloud Agent ------------------------------ */
const GCPView = {
  init(root) {
    const S = AppState.gcp;
    root.appendChild(viewHead('Caso de uso · Agent-to-Agent (A2A)', 'Google Cloud Agent', 'Invocación de un agente de Google Cloud (Agent Development Kit sobre Vertex AI Agent Engine) mediante A2A 0.3 (message/send) a través de MuleSoft Omni Gateway.'));
    this.cfg = h('div'); root.appendChild(this.cfg);
    this.chat = ChatPanel({ name: 'Google Cloud Agent', sub: 'A2A 0.3 · message/send', icon: 'cloud', color: '#469ba9', placeholder: 'Escriba un mensaje para el agente de Google Cloud…', onSend: (t) => this.send(t) });
    this.resetChat();
    this.chat.input.value = 'This call is being made through MuleSoft Omni Gateway. Just for your information';
    this.info = h('dl', { class: 'kv small' }); this.usage = h('div');
    const cardBtn = h('button', { class: 'btn btn-ghost btn-sm', icon: 'card' }, 'Consultar Agent Card'); cardBtn.addEventListener('click', () => showAgentCard(GoogleA2AClient, cardBtn));
    this.side = h('div', { class: 'side-stack' },
      sideCard('Sesión y contexto', h('div', { class: 'hint', text: 'La continuidad de la conversación la gestiona el contextId que devuelve el agente en cada respuesta.' }), this.info, h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost btn-sm', icon: 'plus', onclick: () => this.newConversation() }, 'Nueva conversación'), cardBtn)),
      sideCard('Consumo de tokens (última respuesta)', this.usage),
      sideCard('Agente y endpoint', h('div', { class: 'ins-url', 'data-ep': '1' }), h('div', { class: 'row' }, h('span', { class: 'method', text: 'POST' }), h('span', { class: 'tag', text: 'JSON-RPC 2.0' }), h('span', { class: 'tag info', text: 'A2A 0.3 · message/send' })), h('div', { class: 'hint', text: 'Contrato distinto al de Copilot Studio: role «user», parts con kind «text» y kind «message».' })));
    root.appendChild(h('div', { class: 'chat-layout' }, this.chat.el, this.side));
    root.appendChild(Inspector.create('gcp'));
    this.refresh(); Bus.on('config', () => this.refresh());
  },
  resetChat() { this.chat.empty(emptyState('cloud', 'Nueva conversación con Google Cloud Agent', 'El prompt inicial de la colección está cargado en el editor. Pulse Enviar para ejecutarlo.')); },
  refresh() {
    const S = AppState.gcp;
    this.cfg.replaceChildren(); const n = configMissingNotice('gcp'); if (n) this.cfg.appendChild(n);
    const ep = $('[data-ep]', this.side); if (ep) ep.textContent = GoogleA2AClient.endpoint() || '(sin configurar)';
    this.info.replaceChildren(...[['contextId', S.contextId || '— (nueva conversación)'], ['Último taskId', S.taskId || '—'], ['Estado', S.taskState ? `${A2A.stateLabel(S.taskState)} (${S.taskState})` : '—'], ['Sesión ADK', S.adkSession || '—'], ['Latencia', S.lastLatency != null ? Util.fmtMs(S.lastLatency) : '—']].flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { class: 'mono', text: v })]));
    const u = S.usage;
    this.usage.replaceChildren(u ? h('div', { class: 'meta-chips' }, [['Entrada', u.promptTokenCount], ['Salida', u.candidatesTokenCount], ['Razonamiento', u.thoughtsTokenCount], ['Total', u.totalTokenCount]].filter(x => x[1] != null).map(([k, v]) => h('div', { class: 'mchip' }, h('small', { text: k }), h('b', { text: Util.fmtNum(v) })))) : h('div', { class: 'small muted', text: 'Disponible cuando la respuesta incluya metadata.adk_usage_metadata.' }));
  },
  async send(text) {
    const S = AppState.gcp; const epoch = S.epoch;
    this.chat.user(text); const stop = this.chat.typing(); this.chat.setBusy(true);
    try {
      const r = await GoogleA2AClient.send(text, { contextId: S.contextId });
      if (epoch !== S.epoch) return;
      stop();
      const ctx = A2A.contextOf(r.task, r.message); if (ctx) S.contextId = ctx;
      S.taskId = r.task ? r.task.id : null; S.taskState = r.task && r.task.status ? r.task.status.state : null;
      S.usage = r.metadata && r.metadata.adk_usage_metadata || null; S.adkSession = r.metadata && r.metadata.adk_session_id || null; S.lastLatency = r.rec.duration;
      CopilotView.renderResult.call({ chat: this.chat }, r.task, r.message, r.rec, S.usage && S.usage.totalTokenCount != null ? h('span', { class: 'tag', text: `${Util.fmtNum(S.usage.totalTokenCount)} tokens` }) : null);
    } catch (e) { if (epoch !== S.epoch) return; stop(); this.chat.error(e); }
    finally { if (epoch === S.epoch) this.chat.setBusy(false); this.refresh(); }
  },
  newConversation() {
    const S = AppState.gcp; S.epoch++; S.contextId = null; S.taskId = null; S.taskState = null; S.usage = null; S.adkSession = null;
    this.chat.setBusy(false); this.resetChat(); this.refresh();
    UI.toast('Nueva conversación', 'Se ha eliminado el contextId: el agente creará un nuevo contexto en el siguiente mensaje.', 'info', 3500);
  }
};

/* ------------------------------ Microsoft Foundry Agent ------------------------------ */
const FoundryView = {
  init(root) {
    const S = AppState.foundry;
    root.appendChild(viewHead('Caso de uso · Agent-to-Agent (A2A)', 'Microsoft Foundry Agent', 'Invocación de un agente de Microsoft Foundry publicado en MuleSoft Omni Gateway, con dos contratos: A2A 0.3 (message/send + tasks/get, asíncrono) y OpenAI Responses (conversación encadenada con previous_response_id).'));
    this.cfg = h('div'); root.appendChild(this.cfg);
    this.tabs = h('div', { class: 'tabs mt' }); root.appendChild(this.tabs);
    // --- A2A ---
    this.a2aChat = ChatPanel({ name: 'Microsoft Foundry Agent', sub: 'A2A 0.3 · message/send + tasks/get', icon: 'brain', color: '#7a5fc9', placeholder: 'Escriba un mensaje para el agente de Foundry…', onSend: (t) => this.sendA2A(t) });
    this.resetA2A(); this.a2aChat.input.value = 'Hello, explain the big ban with details';
    this.a2aInfo = h('dl', { class: 'kv small' });
    this.checkBtn = h('button', { class: 'btn btn-ghost btn-sm', icon: 'refresh', onclick: () => this.manualCheck() }, 'Consultar tarea (tasks/get)');
    this.stopBtn = h('button', { class: 'btn btn-ghost btn-sm', icon: 'stop', onclick: () => this.stopPolling('manual') }, 'Detener polling');
    const cardBtn = h('button', { class: 'btn btn-ghost btn-sm', icon: 'card' }, 'Consultar Agent Card'); cardBtn.addEventListener('click', () => showAgentCard(FoundryClient, cardBtn));
    this.a2aSide = h('div', { class: 'side-stack' },
      sideCard('Tarea A2A (en memoria)', h('div', { class: 'hint', text: 'message/send devuelve una tarea asíncrona. Su result.id (gw_a2a_response_id) se guarda en memoria y se usa automáticamente en tasks/get. Cada envío genera un messageId UUIDv4 nuevo.' }), this.a2aInfo, h('div', { class: 'row' }, this.checkBtn, this.stopBtn), h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost btn-sm', icon: 'plus', onclick: () => this.clearA2A() }, 'Limpiar'), cardBtn)),
      sideCard('Endpoints', h('div', { class: 'tiny muted', text: 'message/send' }), h('div', { class: 'ins-url', 'data-ep': 'send' }), h('div', { class: 'tiny muted', text: 'tasks/get' }), h('div', { class: 'ins-url', 'data-ep': 'get' }), h('div', { class: 'row' }, h('span', { class: 'method', text: 'POST' }), h('span', { class: 'tag', text: 'JSON-RPC 2.0' }), h('span', { class: 'tag info', text: 'A2A-Version: 0.3' }))));
    this.a2aPane = h('div', { class: 'chat-layout' }, this.a2aChat.el, this.a2aSide);
    // --- Responses ---
    this.rChat = ChatPanel({ name: 'Microsoft Foundry Agent', sub: 'OpenAI Responses · previous_response_id', icon: 'brain', color: '#7a5fc9', placeholder: 'Escriba un mensaje (se encadena con la respuesta anterior)…', onSend: (t) => this.sendResponses(t) });
    this.resetResp(); this.rChat.input.value = 'Para la parte de Cronogramas qué agentes hay?';
    this.rInfo = h('dl', { class: 'kv small' }); this.rUsage = h('div');
    this.rSide = h('div', { class: 'side-stack' },
      sideCard('Conversación (en memoria)', h('div', { class: 'hint', text: 'El id de cada respuesta (gw_previous_response_id) se guarda en memoria y se envía como previous_response_id en el siguiente mensaje para continuar la conversación.' }), this.rInfo, h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost btn-sm', icon: 'plus', onclick: () => this.newConversation() }, 'Nueva conversación'))),
      sideCard('Consumo de tokens (última respuesta)', this.rUsage),
      sideCard('Endpoint', h('div', { class: 'ins-url', 'data-ep': 'resp' }), h('div', { class: 'row' }, h('span', { class: 'method', text: 'POST' }), h('span', { class: 'tag', text: 'stream: false' }), h('span', { class: 'tag info', text: 'store: true' }))));
    this.rPane = h('div', { class: 'chat-layout' }, this.rChat.el, this.rSide);
    root.append(h('div', { class: 'mt' }, this.a2aPane, this.rPane), Inspector.create('foundry'));
    this.render(); Bus.on('config', () => this.refresh());
  },
  render() {
    const S = AppState.foundry;
    this.tabs.replaceChildren(...[['a2a', 'A2A · message/send + tasks/get', 'network'], ['responses', 'OpenAI Responses · conversación', 'chat']].map(([k, l, ic]) => h('button', { class: S.tab === k ? 'on' : '', icon: ic, onclick: () => { S.tab = k; this.render(); } }, l)));
    $$('button svg', this.tabs).forEach(x => { x.style.width = '17px'; x.style.height = '17px'; });
    this.a2aPane.hidden = S.tab !== 'a2a'; this.rPane.hidden = S.tab !== 'responses';
    this.refresh();
  },
  kv(el, rows) { el.replaceChildren(...rows.flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { class: 'mono', text: v })])); },
  traceChips(rec) { const t = FoundryClient.traceHeaders(rec); return t.length ? h('div', { class: 'meta-chips' }, t.map(([k, v]) => h('div', { class: 'mchip' }, h('small', { text: k }), h('b', { text: v })))) : null; },
  refresh() {
    const S = AppState.foundry; const P = S.polling;
    this.cfg.replaceChildren(); const n = configMissingNotice('foundry'); if (n) this.cfg.appendChild(n);
    const ep = (k, v) => { const e = $(`[data-ep="${k}"]`, this.a2aSide) || $(`[data-ep="${k}"]`, this.rSide); if (e) e.textContent = v || '(sin configurar)'; };
    ep('send', FoundryClient.url('/a2a') && FoundryClient.url('/a2a') + '?api-version=v1'); ep('get', FoundryClient.url('/a2a')); ep('resp', FoundryClient.url('/openai/responses') && FoundryClient.url('/openai/responses') + '?api-version=v1');
    this.kv(this.a2aInfo, [['gw_a2a_response_id', S.a2aResponseId || '—'], ['contextId', S.contextId || '—'], ['Estado', S.taskState ? `${A2A.stateLabel(S.taskState)} (${S.taskState})` : '—'], ['Polling', P ? (P.stopped ? `Detenido · ${P.count} consulta(s)` : `Activo · ${P.count} consulta(s)`) : 'Inactivo']]);
    this.checkBtn.disabled = !S.a2aResponseId || !!(P && P.inflight); this.stopBtn.disabled = !P || P.stopped;
    const L = S.lastResp;
    this.kv(this.rInfo, [['gw_previous_response_id', S.previousResponseId || '— (nueva conversación)'], ['Estado', (L && L.parsed.status) || '—'], ['Modelo', (L && L.parsed.model) || '—'], ['Latencia', L && L.rec.duration != null ? Util.fmtMs(L.rec.duration) : '—']]);
    const u = L && L.parsed.usage;
    this.rUsage.replaceChildren(u && u.total != null ? h('div', { class: 'meta-chips' }, [['Entrada', u.input], ['Salida', u.output], ['Razonamiento', u.reasoning], ['Total', u.total]].filter(x => x[1] != null).map(([k, v]) => h('div', { class: 'mchip' }, h('small', { text: k }), h('b', { text: Util.fmtNum(v) })))) : h('div', { class: 'small muted', text: 'Disponible cuando la respuesta incluye el campo «usage».' }));
  },
  resetA2A() { this.a2aChat.empty(emptyState('brain', 'Agente de Microsoft Foundry · A2A', 'El prompt de la colección está cargado en el editor. Al enviar se ejecuta message/send y, mientras la tarea no finalice, tasks/get con el id devuelto.')); },
  resetResp() { this.rChat.empty(emptyState('brain', 'Agente de Microsoft Foundry · Responses', 'El primer mensaje inicia la conversación; los siguientes se encadenan con previous_response_id.')); },
  /* ---------- A2A ---------- */
  renderTask(task, message, rec, extra) {
    CopilotView.renderResult.call({ chat: this.a2aChat }, task, message, rec, extra || null);
    const tc = this.traceChips(rec); if (tc) { const last = this.a2aChat.body.lastElementChild; const bub = last && last.querySelector('.bubble'); if (bub) bub.appendChild(tc); }
  },
  async sendA2A(text) {
    const S = AppState.foundry; this.stopPolling(null, true); S.epoch++; const epoch = S.epoch;
    this.a2aChat.user(text); const stop = this.a2aChat.typing(); this.a2aChat.setBusy(true);
    try {
      const r = await FoundryClient.send(text);
      if (epoch !== S.epoch) return;
      stop();
      if (r.task && r.task.id) S.a2aResponseId = r.task.id; else if (r.result && r.result.id) S.a2aResponseId = r.result.id;
      S.contextId = A2A.contextOf(r.task, r.message) || null;
      const st = r.task && r.task.status && r.task.status.state; S.taskState = st || null;
      if (r.task && st && !A2A.isTerminal(st) && !A2A.isInterrupted(st)) this.taskBubble(r.task, epoch, r.rec);
      else this.renderTask(r.task, r.message, r.rec);
    } catch (e) { if (epoch !== S.epoch) return; stop(); this.a2aChat.error(e); }
    finally { if (epoch === S.epoch) this.a2aChat.setBusy(false); this.refresh(); }
  },
  taskBubble(task, epoch, rec) {
    const S = AppState.foundry;
    const stateTag = h('span', { class: `tag ${A2A.stateCls(task.status.state)}`, text: A2A.stateLabel(task.status.state) });
    const counter = h('span', { class: 'tag', text: '0 consultas' }); const last = h('span', { class: 'tiny muted', text: '' }); const note = h('div', { class: 'tiny muted' });
    const box = h('div', { class: 'task-box' }, h('div', { class: 'tb-row' }, h('span', { class: 'spinner' }), h('b', { style: { fontWeight: 500 }, text: 'Tarea asíncrona en curso' }), stateTag), h('div', { class: 'tb-row' }, h('span', { class: 'mono tiny', text: `gw_a2a_response_id: ${task.id}` })), h('div', { class: 'tb-row' }, counter, last), note);
    const msg = this.a2aChat.add('agent', box, [h('span', { text: Util.fmtTime(new Date()) }), rec && rec.duration != null ? h('span', { text: `message/send ⏱ ${Util.fmtMs(rec.duration)}` }) : null]);
    const ui = { msg, box, stateTag, counter, last, note, taskId: task.id, epoch, count: 0 };
    S.taskUI = ui; this.startPolling(ui);
  },
  updateTaskUI(ui, task) {
    const st = task && task.status && task.status.state;
    ui.stateTag.className = `tag ${A2A.stateCls(st)}`; ui.stateTag.textContent = A2A.stateLabel(st) + (st ? ` (${st})` : '');
    ui.counter.textContent = `${ui.count} consulta${ui.count === 1 ? '' : 's'}`; ui.last.textContent = `Última: ${Util.fmtTime(new Date())}`;
  },
  completeTask(ui, task, rec) {
    if (ui.done) return; ui.done = true;
    const sp = ui.box.querySelector('.spinner'); if (sp) sp.remove();
    ui.box.querySelector('b').textContent = 'Tarea asíncrona finalizada';
    const S = AppState.foundry; if (task.contextId) S.contextId = task.contextId; S.taskState = task.status && task.status.state;
    this.renderTask(task, null, rec, h('span', { class: 'tag slate', text: `tasks/get #${ui.count}` }));
  },
  /** Procesa una respuesta de tasks/get; devuelve true si la tarea ha terminado. */
  onTask(ui, r) {
    const S = AppState.foundry; const st = r.task && r.task.status && r.task.status.state; S.taskState = st || S.taskState;
    if (ui) { ui.count++; this.updateTaskUI(ui, r.task); }
    if (r.task && (A2A.isTerminal(st) || A2A.isInterrupted(st))) { if (ui) this.completeTask(ui, r.task, r.rec); else this.renderTask(r.task, null, r.rec); return true; }
    return false;
  },
  startPolling(ui) {
    const S = AppState.foundry; this.stopPolling(null, true);
    const P = { ui, taskId: ui.taskId, count: 0, started: Date.now(), stopped: false, inflight: false, errors: 0, ctrl: new AbortController(), epoch: ui.epoch };
    S.polling = P;
    const base = ConfigurationManager.num('copilotPollInterval'); const timeout = ConfigurationManager.num('copilotTaskTimeout') * 1000;
    ui.note.textContent = `Polling automático (tasks/get) cada ${Util.fmtMs(base)} · timeout ${Math.round(timeout / 1000)} s`;
    const next = () => { if (P.stopped) return; const f = P.count >= 10 ? Math.min(4, Math.pow(1.25, P.count - 9)) : 1; P.timer = setTimeout(tick, Math.min(10000, base * f)); };
    const tick = async () => {
      if (P.stopped) return;
      if (Date.now() - P.started > timeout) { this.stopPolling('timeout'); return; }
      P.inflight = true; P.count++; this.refresh();
      try {
        const r = await FoundryClient.getTask(S.a2aResponseId || P.taskId, P.ctrl.signal);
        if (P.stopped || P.epoch !== S.epoch) return;
        P.errors = 0;
        if (this.onTask(ui, r)) { P.stopped = true; return; }
      } catch (e) {
        if (P.stopped || P.epoch !== S.epoch) return;
        // Una tarea fallida se devuelve como error de protocolo con la tarea en la respuesta.
        const t = e.rec && e.rec.resJson && e.rec.resJson.result && A2A.unwrap(e.rec.resJson.result).task;
        if (t && A2A.isTerminal(t.status && t.status.state)) { ui.count++; this.updateTaskUI(ui, t); this.completeTask(ui, t, e.rec); P.stopped = true; return; }
        P.errors++; ui.note.textContent = `Error en tasks/get (${P.errors}/3): ${e.message}`;
        if (P.errors >= 3) { this.stopPolling('errors'); return; }
      } finally { P.inflight = false; this.refresh(); }
      next();
    };
    next();
  },
  stopPolling(reason, silent) {
    const P = AppState.foundry.polling; if (!P || P.stopped) return;
    P.stopped = true; clearTimeout(P.timer); P.ctrl.abort();
    const msgs = { manual: 'Consultas detenidas manualmente. La tarea remota NO se ha cancelado: puede seguir consultándola con tasks/get.', timeout: 'Timeout máximo de polling alcanzado. La tarea remota no se ha cancelado.', errors: 'Polling detenido tras 3 errores consecutivos. La tarea remota no se ha cancelado.' };
    if (reason && P.ui) { P.ui.note.textContent = msgs[reason]; const sp = P.ui.box.querySelector('.spinner'); if (sp) sp.remove(); }
    if (reason && !silent) UI.toast('Polling detenido', msgs[reason], 'warn', 6000);
    this.refresh();
  },
  async manualCheck() {
    const S = AppState.foundry; if (!S.a2aResponseId || (S.polling && S.polling.inflight)) return;
    const epoch = S.epoch; UI.busy(this.checkBtn, true, 'tasks/get…');
    const ui = S.taskUI && S.taskUI.taskId === S.a2aResponseId && !S.taskUI.done ? S.taskUI : null;
    try {
      const r = await FoundryClient.getTask(S.a2aResponseId);
      if (epoch !== S.epoch) return;
      if (this.onTask(ui, r)) { if (S.polling && !S.polling.stopped) { S.polling.stopped = true; clearTimeout(S.polling.timer); } }
      else UI.toast('Estado de la tarea', `${A2A.stateLabel(S.taskState)} (${S.taskState || 'sin estado'})`, 'info', 2500);
    } catch (e) {
      if (epoch !== S.epoch) return;
      const t = e.rec && e.rec.resJson && e.rec.resJson.result && A2A.unwrap(e.rec.resJson.result).task;
      if (t && t.status) { S.taskState = t.status.state; if (S.polling && !S.polling.stopped) { S.polling.stopped = true; clearTimeout(S.polling.timer); } if (ui) { ui.count++; this.updateTaskUI(ui, t); this.completeTask(ui, t, e.rec); } else this.renderTask(t, null, e.rec); }
      else UI.toast('tasks/get ha fallado', e.message, 'err', 7000);
    } finally { UI.busy(this.checkBtn, false); this.refresh(); }
  },
  clearA2A() {
    const S = AppState.foundry; this.stopPolling(null, true);
    S.epoch++; S.a2aResponseId = null; S.contextId = null; S.taskState = null; S.polling = null; S.taskUI = null;
    this.a2aChat.setBusy(false); this.resetA2A(); this.refresh();
  },
  /* ---------- Responses ---------- */
  async sendResponses(text) {
    const S = AppState.foundry; const gen = S.rGen = (S.rGen || 0) + 1;
    this.rChat.user(text); const stop = this.rChat.typing(); this.rChat.setBusy(true);
    try {
      const r = await FoundryClient.responses(text, S.previousResponseId);
      if (gen !== S.rGen) return;
      stop(); S.lastResp = r;
      if (r.rec.outcome === 'success') {
        if (r.parsed.id) S.previousResponseId = r.parsed.id;
        const body = h('div', { class: 'stack', style: { gap: '10px' } }, r.parsed.text ? h('div', { class: 'md' }, ResponseRenderer.text(r.parsed.text)) : h('div', { class: 'small muted', text: 'La respuesta no contiene texto (output_text / output[].content[].text).' }));
        const tc = this.traceChips(r.rec); if (tc) body.appendChild(tc);
        this.rChat.add('agent', body, [h('span', { text: Util.fmtTime(new Date()) }), h('span', { text: `⏱ ${Util.fmtMs(r.rec.duration)}` }), r.parsed.status ? h('span', { class: 'tag ok', text: r.parsed.status }) : null, r.parsed.usage.total != null ? h('span', { class: 'tag', text: `${Util.fmtNum(r.parsed.usage.total)} tokens` }) : null, r.parsed.text ? h('button', { class: 'btn btn-ghost btn-xs', icon: 'copy', onclick: () => Util.copy(r.parsed.text) }, 'Copiar') : null]);
      } else this.rChat.add('err', llmResultBody(r.parsed, r.rec));
    } catch (e) { if (gen !== S.rGen) return; stop(); this.rChat.error(e); }
    finally { if (gen === S.rGen) this.rChat.setBusy(false); this.refresh(); }
  },
  newConversation() {
    const S = AppState.foundry; S.rGen = (S.rGen || 0) + 1; S.previousResponseId = null; S.lastResp = null;
    this.rChat.setBusy(false); this.resetResp(); this.refresh();
    UI.toast('Nueva conversación', 'Se ha eliminado gw_previous_response_id: el siguiente mensaje inicia una conversación nueva.', 'info', 3500);
  }
};

/* ------------------------------ LLM Semantic Routing ------------------------------ */
const SEM_CARDS = [
  { cat: 'Code', icon: 'code', color: '#5f7997', text: 'Implement a merge sort algorithm in Java?' },
  { cat: 'Finance', icon: 'coins', color: '#8bb10a', text: 'What are the best options for a secured investment in Spain for 2027?' },
  { cat: 'Fallback', icon: 'globe', color: '#469ba9', text: 'What is the forecast for the next December 24th in Madrid?' }
];
const SEM_EXTRA = [
  { cat: 'Code', text: 'Write a Python function that validates an IBAN and explain its complexity.' },
  { cat: 'Code', text: 'Refactor this SQL query to avoid a full table scan: SELECT * FROM orders WHERE YEAR(created_at) = 2026;' },
  { cat: 'Finance', text: 'Explain the difference between EBITDA and free cash flow for an EPC contractor.' },
  { cat: 'Finance', text: 'How do rising interest rates affect the valuation of long-term infrastructure projects?' },
  { cat: 'Fallback', text: 'Suggest three cultural activities for a weekend in Seville.' },
  { cat: 'Fallback', text: 'Summarize the main benefits of hydrogen as an energy carrier in two sentences.' }
];
function llmMeta(parsed, rec, requested, extra) {
  const chips = [];
  const c = (k, v, hl) => { if (v !== null && v !== undefined && v !== '') chips.push(h('div', { class: `mchip ${hl ? 'hl' : ''}` }, h('small', { text: k }), h('b', { text: String(v) }))); };
  if (requested !== undefined) c('Modelo solicitado', requested || '— (no se envía)');
  (extra || []).forEach(([k, v, hl]) => c(k, v, hl));
  c('Modelo devuelto por la API', parsed.model || 'No informado', true);
  c('Proveedor', parsed.model ? (providerOf(parsed.model) || 'No identificable en la respuesta') : 'No informado');
  c('Latencia', rec && rec.duration != null ? Util.fmtMs(rec.duration) : null);
  c('Tokens entrada', parsed.usage.input != null ? Util.fmtNum(parsed.usage.input) : null);
  c('Tokens salida', parsed.usage.output != null ? Util.fmtNum(parsed.usage.output) : null);
  c('Tokens totales', parsed.usage.total != null ? Util.fmtNum(parsed.usage.total) : null);
  c('Razonamiento', parsed.usage.reasoning != null ? Util.fmtNum(parsed.usage.reasoning) : null);
  c('Estado', parsed.status); c('Motivo de finalización', parsed.finish);
  c('HTTP', rec && rec.httpStatus);
  Object.entries(parsed.extras || {}).forEach(([k, v]) => c(k, typeof v === 'object' ? JSON.stringify(v) : v));
  return h('div', { class: 'meta-chips' }, chips);
}
function llmResultBody(parsed, rec) {
  if (!rec) return null;
  if (rec.outcome !== 'success') return UI.errorNotice({ kind: rec.outcome === 'network' ? 'network' : rec.outcome === 'timeout' ? 'timeout' : rec.outcome === 'config' ? 'config' : 'protocol', message: rec.errorMessage || 'Error', rec });
  if (parsed.text) { const n = ResponseRenderer.text(parsed.text); return h('div', null, h('div', { class: 'row', style: { justifyContent: 'flex-end', marginBottom: '6px' } }, h('button', { class: 'btn btn-ghost btn-xs', icon: 'copy', onclick: () => Util.copy(parsed.text) }, 'Copiar respuesta')), n); }
  return h('div', { class: 'stack' }, h('div', { class: 'notice warn', icon: 'alert' }, h('div', { text: 'No se ha reconocido texto generado en la respuesta. Se muestra el JSON original.' })), jsonPre(rec.resJson));
}
const SemanticView = {
  init(root) {
    root.appendChild(viewHead('Caso de uso · LLM Model Proxy', 'LLM Semantic Routing', 'MuleSoft selecciona automáticamente el modelo de lenguaje según el contenido semántico del prompt. La petición no incluye el atributo «model»: la decisión corresponde al gateway.'));
    this.cfg = h('div'); root.appendChild(this.cfg);
    this.flow = h('div', { class: 'card flow-viz mt' });
    this.nodes = [['user', 'User Prompt', 'Entrada del usuario'], ['gateway', 'Omni Gateway', 'Client ID Enforcement'], ['route', 'Semantic Routing', 'Clasificación semántica'], ['brain', 'Selected LLM', 'Pendiente de ejecución']].map(([ic, t, s]) => h('div', { class: 'fnode' }, h('div', { class: 'fn-ic', icon: ic }), h('b', { text: t }), h('span', { text: s })));
    this.links = [0, 1, 2].map(() => h('div', { class: 'flink' }));
    this.flow.append(this.nodes[0], this.links[0], this.nodes[1], this.links[1], this.nodes[2], this.links[2], this.nodes[3]);
    root.appendChild(this.flow);
    const cards = h('div', { class: 'grid g3 mt' }, SEM_CARDS.map(c => h('button', { class: 'cat-card', type: 'button', onclick: () => this.load(c) }, h('div', { class: 'cc-top' }, h('div', { class: 'cc-ic', style: { background: c.color + '1f', color: c.color }, icon: c.icon }), h('b', { class: 'grow', text: c.cat })), h('q', { text: c.text }))));
    const extra = h('details', { class: 'panel mt' }, h('summary', null, h('span', { text: 'Ejemplos adicionales (programación, finanzas y consultas generales)' })), h('div', { class: 'panel-body' }, h('div', { class: 'grid g2 mt-s' }, SEM_EXTRA.map(c => h('button', { class: 'prompt-chip', type: 'button', onclick: () => this.load(c) }, h('small', { text: `Categoría esperada: ${c.cat}` }), c.text)))));
    this.ta = h('textarea', { class: 'textarea', rows: 4, placeholder: 'Escriba un prompt o seleccione una tarjeta de demostración…', 'aria-label': 'Prompt' });
    this.ta.addEventListener('input', () => { if (AppState.semantic.expected && this.ta.value.trim() !== AppState.semantic.expected.text) { AppState.semantic.expected = null; this.paintExpected(); } });
    this.ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) this.run(); });
    this.btn = h('button', { class: 'btn btn-primary', icon: 'play', onclick: () => this.run() }, 'Ejecutar');
    this.expEl = h('div');
    this.result = h('div', { class: 'mt' });
    root.append(cards, extra, h('div', { class: 'card card-pad stack mt' }, h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'Prompt' }), this.expEl), this.ta, h('div', { class: 'row' }, this.btn, h('span', { class: 'small muted', text: 'Payload: { "input": "…" } · Ctrl/⌘ + Enter para ejecutar' }))), this.result, Inspector.create('semantic'));
    this.refresh(); this.paintExpected(); this.paintResult();
    Bus.on('config', () => this.refresh());
  },
  refresh() { this.cfg.replaceChildren(); const n = configMissingNotice('semantic'); if (n) this.cfg.appendChild(n); },
  load(c) { this.ta.value = c.text; AppState.semantic.expected = c; this.paintExpected(); this.ta.focus(); },
  paintExpected() { const e = AppState.semantic.expected; this.expEl.replaceChildren(e ? h('span', { class: 'tag info', title: 'Categoría prevista por el escenario de demostración, no por la API', text: `Categoría esperada (demo): ${e.cat}` }) : h('span', { class: 'tag', text: 'Prompt libre · sin categoría esperada' })); },
  setFlow(stage, model, fail) {
    this.nodes.forEach((n, i) => { n.classList.remove('lit', 'done', 'fail'); if (stage === 'run') n.classList.add(i < 3 ? 'lit' : 'lit'); if (stage === 'done') n.classList.add(fail ? (i === 3 ? 'fail' : 'done') : 'done'); });
    this.links.forEach(l => { l.classList.remove('lit', 'done'); if (stage === 'run') l.classList.add('lit'); if (stage === 'done' && !fail) l.classList.add('done'); });
    this.nodes[3].querySelector('span').textContent = stage === 'run' ? 'Esperando respuesta…' : stage === 'done' ? (fail ? 'Sin respuesta válida' : (model ? `Modelo devuelto: ${model}` : 'La API no informa del modelo')) : 'Pendiente de ejecución';
  },
  async run() {
    const p = this.ta.value.trim(); if (!p) { UI.toast('Introduzca un prompt', '', 'warn'); return; }
    const S = AppState.semantic; if (S.busy) return; S.busy = true; UI.busy(this.btn, true, 'Enrutando…'); this.setFlow('run');
    const expected = S.expected;
    this.result.replaceChildren(h('div', { class: 'card card-pad row' }, h('span', { class: 'spinner' }), h('span', { text: 'Invocando el Model Proxy con Semantic Routing…' })));
    try { const r = await LLMProxyClient.semantic(p); S.last = Object.assign(r, { prompt: p, expected }); }
    catch (e) { S.last = { error: e, rec: e.rec, prompt: p, expected }; }
    finally { S.busy = false; UI.busy(this.btn, false); const L = S.last; this.setFlow('done', L.parsed && L.parsed.model, !!L.error || (L.rec && L.rec.outcome !== 'success')); this.paintResult(); }
  },
  paintResult() {
    const L = AppState.semantic.last; this.result.replaceChildren(); if (!L) return;
    if (L.error) { this.result.appendChild(h('div', { class: 'card card-pad' }, UI.errorNotice(L.error))); return; }
    this.result.appendChild(h('div', { class: 'card card-pad stack' },
      h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'Respuesta' }), L.rec ? UI.httpTag(L.rec.httpStatus) : null, L.rec ? UI.outcomeTag(L.rec) : null),
      h('div', { class: 'grid g2', style: { gap: '10px' } },
        h('div', { class: 'mchip' }, h('small', { text: 'Categoría esperada según la demo' }), h('b', { text: L.expected ? L.expected.cat : '— (prompt libre)' })),
        h('div', { class: 'mchip hl' }, h('small', { text: 'Modelo / ruta devueltos por la API' }), h('b', { text: L.parsed.model || 'La respuesta no identifica el modelo' }))),
      llmMeta(L.parsed, L.rec), h('hr', { style: { border: 0, borderTop: '1px solid var(--line)', margin: '4px 0' } }), llmResultBody(L.parsed, L.rec)));
  }
};

/* ------------------------------ LLM Model Routing ------------------------------ */
const PROV_COLORS = { 'Google Gemini': '#4285f4', 'Azure AI Foundry (OpenAI)': '#0078d4', Anthropic: '#c96442' };
function modelBadge(m) { const p = m.provider || providerOf(m.id) || '—'; const col = PROV_COLORS[p] || '#5f7997'; return h('div', { class: 'mo-ic', style: { background: col }, text: (p || '?').replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() }); }
const ModelsView = {
  init(root) {
    this.root = root;
    root.appendChild(viewHead('Caso de uso · LLM Model Proxy', 'LLM Model Routing', 'Enrutamiento explícito hacia diferentes modelos y proveedores mediante un único Model Proxy de MuleSoft. El identificador enviado en «model» es exactamente el de los payloads de Postman.'));
    this.cfg = h('div'); root.appendChild(this.cfg);
    this.tabs = h('div', { class: 'tabs mt' }); this.body = h('div');
    root.append(this.tabs, this.body, Inspector.create('models'));
    this.prompt = h('textarea', { class: 'textarea', rows: 4, 'aria-label': 'Prompt' }); this.prompt.value = 'What is the forecast for the next December 24th in Madrid?';
    this.prompt.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) (AppState.models.tab === 'single' ? this.runSingle() : this.runCompare()); });
    const S = AppState.models; if (!S.selected && ConfigurationManager.models[0]) S.selected = ConfigurationManager.models[0].id; if (!S.compareSel.length) S.compareSel = ConfigurationManager.models.map(m => m.id);
    this.render(); Bus.on('config', () => this.refreshCfg()); Bus.on('models', () => this.render());
  },
  refreshCfg() { this.cfg.replaceChildren(); const n = configMissingNotice('models'); if (n) this.cfg.appendChild(n); },
  render() {
    const S = AppState.models; this.refreshCfg();
    this.tabs.replaceChildren(...[['single', 'Modo individual', 'target'], ['compare', 'Modo comparativo', 'compare']].map(([k, l, ic]) => h('button', { class: S.tab === k ? 'on' : '', icon: ic, onclick: () => { S.tab = k; this.render(); } }, l)));
    $$('button svg', this.tabs).forEach(s => { s.style.width = '17px'; s.style.height = '17px'; });
    this.body.replaceChildren(S.tab === 'single' ? this.single() : this.compare());
  },
  grid(multi) {
    const S = AppState.models;
    return h('div', { class: 'model-grid' }, ConfigurationManager.models.map(m => {
      const on = multi ? S.compareSel.includes(m.id) : S.selected === m.id;
      return h('button', { class: `model-opt ${on ? 'on' : ''}`, type: 'button', role: multi ? 'checkbox' : 'radio', 'aria-checked': String(on), title: m.source || '', onclick: () => { if (multi) S.compareSel = on ? S.compareSel.filter(x => x !== m.id) : S.compareSel.concat(m.id); else S.selected = m.id; this.render(); } },
        modelBadge(m), h('span', { style: { minWidth: '0' } }, h('b', { text: m.label || m.id }), h('code', { text: m.id })), multi ? h('span', { class: 'chk', icon: on ? 'check' : null }) : null);
    }));
  },
  single() {
    const S = AppState.models;
    this.btn1 = h('button', { class: 'btn btn-primary', icon: 'play', onclick: () => this.runSingle() }, 'Ejecutar');
    const out = h('div', { class: 'mt' }); this.out1 = out; this.paintSingle();
    return h('div', null, h('div', { class: 'card card-pad stack' }, h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'Modelo' })), this.grid(false),
      h('div', { class: 'notice info', icon: 'info' }, h('div', { text: 'Nota: la petición de Postman «gpt-5.4 nano -fallback-» envía en su payload el modelo «anthropic/claude-haiku-5-5». Se utiliza el valor del payload como fuente de verdad; el modelo realmente ejecutado sólo se muestra si la respuesta lo identifica.' })),
      h('div', { class: 'flabel', text: 'Prompt' }), this.prompt, h('div', { class: 'row' }, this.btn1, h('span', { class: 'small muted', text: 'Payload: { "model": "…", "input": "…" }' }))), out);
  },
  async runSingle() {
    const S = AppState.models; const p = this.prompt.value.trim(); const m = S.selected;
    if (!m) { UI.toast('Seleccione un modelo', '', 'warn'); return; } if (!p) { UI.toast('Introduzca un prompt', '', 'warn'); return; }
    if (S.busy) return; S.busy = true; UI.busy(this.btn1, true, 'Invocando…');
    this.out1.replaceChildren(h('div', { class: 'card card-pad row' }, h('span', { class: 'spinner' }), h('span', { text: `Invocando ${m}…` })));
    try { const r = await LLMProxyClient.model(m, p); S.last = Object.assign(r, { model: m }); }
    catch (e) { S.last = { error: e, rec: e.rec, model: m }; }
    finally { S.busy = false; UI.busy(this.btn1, false); this.paintSingle(); }
  },
  fallbackInfo(requested, parsed) {
    if (!parsed || !parsed.model) return h('div', { class: 'small muted', text: 'La respuesta no identifica el modelo ejecutado: no puede acreditarse si hubo fallback.' });
    const same = parsed.model === requested || requested.endsWith('/' + parsed.model) || parsed.model.endsWith(requested.split('/').pop());
    return same ? h('div', { class: 'notice ok', icon: 'check' }, h('div', { text: `El modelo devuelto (${parsed.model}) corresponde al solicitado.` })) : h('div', { class: 'notice warn', icon: 'info' }, h('div', { text: `El modelo devuelto por la API (${parsed.model}) difiere del solicitado (${requested}). Puede tratarse de un fallback o de un alias del proveedor; así lo indica el campo «model» de la respuesta.` }));
  },
  paintSingle() {
    const L = AppState.models.last; if (!this.out1) return; this.out1.replaceChildren(); if (!L) return;
    if (L.error) { this.out1.appendChild(h('div', { class: 'card card-pad' }, UI.errorNotice(L.error))); return; }
    this.out1.appendChild(h('div', { class: 'card card-pad stack' }, h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'Respuesta' }), UI.httpTag(L.rec.httpStatus), UI.outcomeTag(L.rec)), llmMeta(L.parsed, L.rec, L.model), L.rec.outcome === 'success' ? this.fallbackInfo(L.model, L.parsed) : null, h('hr', { style: { border: 0, borderTop: '1px solid var(--line)', margin: '4px 0' } }), llmResultBody(L.parsed, L.rec)));
  },
  compare() {
    this.btn2 = h('button', { class: 'btn btn-primary', icon: 'compare', onclick: () => this.runCompare() }, 'Comparar modelos');
    const out = h('div', { class: 'mt' }); this.out2 = out; this.paintCompare();
    return h('div', null, h('div', { class: 'card card-pad stack' }, h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'Modelos a comparar' }), h('span', { class: 'small muted', text: 'Seleccione uno o varios' })), this.grid(true), h('div', { class: 'flabel', text: 'Prompt (el mismo para todos los modelos)' }), this.prompt, h('div', { class: 'row' }, this.btn2, h('span', { class: 'small muted', text: 'Invocaciones en paralelo (Promise.allSettled): un error en un modelo no afecta a los demás.' }))), out);
  },
  async runCompare() {
    const S = AppState.models; const p = this.prompt.value.trim(); const sel = S.compareSel.filter(id => ConfigurationManager.models.some(m => m.id === id));
    if (!sel.length) { UI.toast('Seleccione al menos un modelo', '', 'warn'); return; } if (!p) { UI.toast('Introduzca un prompt', '', 'warn'); return; }
    if (S.busy) return; S.busy = true; UI.busy(this.btn2, true, `Invocando ${sel.length} modelo(s)…`);
    S.compare = { prompt: p, items: sel.map(id => ({ model: id, pending: true })) }; this.paintCompare();
    const settled = await Promise.allSettled(sel.map((id, i) => LLMProxyClient.model(id, p).then(r => { S.compare.items[i] = Object.assign(r, { model: id }); this.paintCompare(); return r; }, e => { S.compare.items[i] = { model: id, error: e, rec: e.rec }; this.paintCompare(); throw e; })));
    S.busy = false; UI.busy(this.btn2, false); this.paintCompare();
    const ok = settled.filter(x => x.status === 'fulfilled' && x.value.rec.outcome === 'success').length;
    UI.toast('Comparación finalizada', `${ok} de ${sel.length} modelo(s) han respondido correctamente`, ok === sel.length ? 'ok' : 'warn');
  },
  paintCompare() {
    const C = AppState.models.compare; if (!this.out2) return; this.out2.replaceChildren(); if (!C) return;
    const label = (id) => { const m = ConfigurationManager.models.find(x => x.id === id); return m ? m.label : id; };
    const cols = h('div', { class: 'cmp-cols' }, C.items.map(it => {
      const m = ConfigurationManager.models.find(x => x.id === it.model) || { id: it.model };
      const st = it.pending ? h('span', { class: 'tag info', text: 'En curso…' }) : it.error ? h('span', { class: 'tag err', text: 'Error' }) : UI.outcomeTag(it.rec);
      const p = it.parsed;
      return h('div', { class: 'card' }, h('div', { class: 'card-head' }, modelBadge(m), h('div', { class: 'grow', style: { minWidth: '0' } }, h('b', { style: { fontWeight: 500, display: 'block' }, text: label(it.model) }), h('code', { class: 'tiny muted', text: it.model })), st),
        h('div', { class: 'card-pad', style: { padding: '10px 16px', borderBottom: '1px solid var(--line)' } }, h('dl', { class: 'kv small' }, [['Proveedor', m.provider || providerOf(it.model) || '—'], ['Modelo devuelto', p ? (p.model || 'No informado') : '—'], ['HTTP', it.rec && it.rec.httpStatus != null ? it.rec.httpStatus : '—'], ['Tiempo de respuesta', it.rec && it.rec.duration != null ? Util.fmtMs(it.rec.duration) : '—'], ['Tokens entrada', p && p.usage.input != null ? Util.fmtNum(p.usage.input) : '—'], ['Tokens salida', p && p.usage.output != null ? Util.fmtNum(p.usage.output) : '—'], ['Total tokens', p && p.usage.total != null ? Util.fmtNum(p.usage.total) : '—'], ['Finalización', p && p.finish || '—']].flatMap(([k, v]) => [h('dt', { text: k }), h('dd', { class: 'mono', text: String(v) })]))),
        h('div', { class: 'cmp-body' }, it.pending ? h('div', { class: 'row' }, h('span', { class: 'spinner' }), h('span', { class: 'muted', text: 'Esperando respuesta…' })) : it.error ? UI.errorNotice(it.error) : llmResultBody(p, it.rec)));
    }));
    const done = C.items.filter(it => !it.pending && it.rec);
    const maxLat = Math.max(1, ...done.map(it => it.rec.duration || 0));
    const tokItems = done.filter(it => it.parsed && it.parsed.usage.total != null);
    const maxTok = Math.max(1, ...tokItems.map(it => it.parsed.usage.total));
    const latChart = h('div', { class: 'bars' }, done.map(it => h('div', { class: 'bar-row' }, h('span', { class: 'bl', title: it.model, text: label(it.model) }), h('div', { class: 'bar-track' }, h('div', { class: `bar-fill ${it.rec.outcome === 'success' ? '' : 'err'}`, style: { width: `${Math.max(2, (it.rec.duration || 0) / maxLat * 100)}%` } })), h('span', { class: 'bv', text: Util.fmtMs(it.rec.duration) }))));
    const tokChart = tokItems.length ? h('div', null, h('div', { class: 'bars' }, tokItems.map(it => { const u = it.parsed.usage; const inp = u.input || 0, outp = u.output || 0; const w = (u.total / maxTok) * 100; return h('div', { class: 'bar-row' }, h('span', { class: 'bl', text: label(it.model) }), h('div', { class: 'bar-track', style: { display: 'flex' } }, u.input != null && u.output != null ? [h('div', { class: 'bar-fill b2', style: { width: `${inp / maxTok * 100}%`, borderRadius: '8px 0 0 8px' } }), h('div', { class: 'bar-fill b3', style: { width: `${outp / maxTok * 100}%`, borderRadius: '0 8px 8px 0' } })] : h('div', { class: 'bar-fill', style: { width: `${w}%` } })), h('span', { class: 'bv', text: Util.fmtNum(u.total) })); })), h('div', { class: 'legend' }, h('span', null, h('i', { style: { background: 'var(--tr-cyan)' } }), 'Tokens de entrada'), h('span', null, h('i', { style: { background: 'var(--tr-green)' } }), 'Tokens de salida'))) : h('div', { class: 'small muted', text: 'Las respuestas no incluyen información de consumo de tokens.' });
    const table = h('div', { class: 'rtable-wrap' }, h('table', { class: 'rtable' }, h('thead', null, h('tr', null, ['Modelo solicitado', 'Proveedor', 'Modelo devuelto', 'Estado', 'HTTP', 'Latencia', 'Entrada', 'Salida', 'Total', 'Finalización'].map(c => h('th', { text: c })))),
      h('tbody', null, C.items.map(it => { const p = it.parsed; return h('tr', null, h('td', { class: 'mono', text: it.model }), h('td', { text: providerOf(it.model) || '—' }), h('td', { class: 'mono', text: p ? (p.model || 'No informado') : '—' }), h('td', null, it.pending ? h('span', { class: 'tag info', text: 'En curso' }) : it.rec ? UI.outcomeTag(it.rec) : h('span', { class: 'tag err', text: 'Error' })), h('td', { text: it.rec && it.rec.httpStatus != null ? String(it.rec.httpStatus) : '—' }), h('td', { text: it.rec && it.rec.duration != null ? Util.fmtMs(it.rec.duration) : '—' }), h('td', { text: p && p.usage.input != null ? Util.fmtNum(p.usage.input) : '—' }), h('td', { text: p && p.usage.output != null ? Util.fmtNum(p.usage.output) : '—' }), h('td', { text: p && p.usage.total != null ? Util.fmtNum(p.usage.total) : '—' }), h('td', { text: p && p.finish || '—' })); }))));
    this.out2.append(cols, h('div', { class: 'grid g2 mt' }, h('div', { class: 'card card-pad stack' }, h('h3', { text: 'Latencia por modelo' }), done.length ? latChart : h('div', { class: 'small muted', text: 'Esperando resultados…' })), h('div', { class: 'card card-pad stack' }, h('h3', { text: 'Tokens devueltos por la API' }), tokChart)),
      h('div', { class: 'card card-pad stack mt' }, h('h3', { text: 'Tabla comparativa' }), table, h('div', { class: 'hint', text: 'No se calculan costes: no se dispone de precios verificados ni configurados.' })));
  }
};

/* ------------------------------ LLM Model Wallet ------------------------------ */
/** Cabecera de respuesta X-Model-Wallet-Selected (fetch la expone en minúsculas; sólo es legible si el gateway la incluye en Access-Control-Expose-Headers). */
const WALLET_HEADER = 'x-model-wallet-selected';
function walletSelected(rec) {
  if (!rec || rec.httpStatus == null) return null;
  const v = rec.resHeaders && rec.resHeaders[WALLET_HEADER];
  return v != null && v !== '' ? v : 'No accesible (no recibida o no expuesta por CORS)';
}
const WalletView = {
  init(root) {
    this.root = root;
    root.appendChild(viewHead('Caso de uso · LLM Model Proxy', 'LLM Model Wallet', 'Acceso a varios modelos y proveedores a través de un Model Proxy de MuleSoft, autenticado con la identidad de Entra ID de cada área (Compras o Ingeniería). Cada petición lleva el Bearer token de la identidad seleccionada, de modo que el gateway puede aplicar a cada una sus propios permisos y consumos.'));
    this.cfg = h('div'); root.appendChild(this.cfg);
    this.idCard = h('div', { class: 'card card-pad stack mt' }); root.appendChild(this.idCard);
    this.tabs = h('div', { class: 'tabs mt' }); this.body = h('div'); this.usage = h('div', { class: 'mt' });
    root.append(this.tabs, this.body, this.usage, Inspector.create('wallet'));
    this.prompt = h('textarea', { class: 'textarea', rows: 3, 'aria-label': 'Prompt' }); this.prompt.value = 'What is the forecast for the next December 24th in Madrid?';
    this.prompt.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) (AppState.wallet.tab === 'single' ? this.runSingle() : this.runMatrix()); });
    const S = AppState.wallet; if (!S.selected) S.selected = WALLET_MODELS[0].id; if (!S.matrixSel.length) S.matrixSel = WALLET_MODELS.map(m => m.id);
    this.render();
    Bus.on('config', () => this.refreshCfg()); Bus.on('token', () => this.paintIdentity());
    Bus.on('activity', Util.debounce(() => { if (UIController.current === 'wallet') this.paintUsage(); }, 200));
  },
  onShow() { this.paintIdentity(); this.paintUsage(); },
  refreshCfg() { this.cfg.replaceChildren(); const n = configMissingNotice('wallet'); if (n) this.cfg.appendChild(n); },
  models() { const S = AppState.wallet; const list = WALLET_MODELS.slice(); if (S.custom && !list.some(m => m.id === S.custom)) list.push({ id: S.custom, label: S.custom, provider: providerOf(S.custom), source: 'Indicado manualmente' }); return list; },
  render() {
    const S = AppState.wallet; this.refreshCfg(); this.paintIdentity();
    this.tabs.replaceChildren(...[['single', 'Petición individual', 'target'], ['matrix', 'Matriz identidades × modelos', 'compare']].map(([k, l, ic]) => h('button', { class: S.tab === k ? 'on' : '', icon: ic, onclick: () => { S.tab = k; this.render(); } }, l)));
    $$('button svg', this.tabs).forEach(x => { x.style.width = '17px'; x.style.height = '17px'; });
    this.body.replaceChildren(S.tab === 'single' ? this.single() : this.matrixView());
    this.paintUsage();
  },
  /* Identidades: selector (modo individual) + estado del token de cada una */
  paintIdentity() {
    if (!this.idCard) return;
    const S = AppState.wallet;
    const opt = (k) => {
      const r = ROLES[k], st = TokenManager.status(k), on = S.role === k;
      return h('button', { class: `role-opt ${on ? 'on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(on), onclick: () => { S.role = k; this.paintIdentity(); } },
        h('span', { class: 'ri', icon: r.icon }), h('span', { style: { minWidth: 0 } }, h('b', { text: r.label }), h('span', { class: 'row', style: { gap: '6px', fontSize: '12px' } }, h('span', { class: `dot ${st.cls}` }), h('span', { text: st.e && st.e.exp && st.rem > 0 ? `${st.label} · expira ${Util.fmtTime(st.e.exp)}` : st.label }))));
    };
    const role = S.role, e = TokenManager.entry(role);
    const getBtn = h('button', { class: 'btn btn-ghost btn-sm', icon: 'key', onclick: async () => {
      UI.busy(getBtn, true, 'Solicitando…');
      try { if (TokenManager.backend.state !== 'ok') await TokenManager.probeBackend(); const miss = TokenManager.missingAuto(role); if (miss.length) { UI.toast(`No se puede obtener el token de ${ROLES[role].label}`, TokenManager.backend.state === 'ok' ? `Variables de entorno pendientes en el servidor: ${miss.join(', ')}.` : (TokenManager.backend.error || ''), 'warn', 10000); return; } await TokenManager.getToken(role, { force: true }); UI.toast(`Token obtenido · ${ROLES[role].label}`, '', 'ok', 2500); }
      catch (er) { UI.toast(`No se ha podido obtener el token · ${ROLES[role].label}`, er.message, 'err', 10000); }
      finally { if (getBtn.isConnected) UI.busy(getBtn, false); }
    } }, e ? 'Renovar token' : 'Obtener token');
    const missBy = TokenManager.backend.state === 'ok' ? WALLET_ROLES.map(r => [r, TokenManager.missingAuto(r)]).filter(([, m]) => m.length) : [];
    this.idCard.replaceChildren(
      h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'Identidad de Entra ID' }), getBtn,
        h('button', { class: 'btn btn-ghost btn-sm', icon: 'json', disabled: !e, onclick: () => JwtViewer.open(role) }, 'Ver JWT'),
        h('button', { class: 'btn btn-ghost btn-sm', icon: 'gear', onclick: () => UI.modal({ title: `Access token · ${ROLES[role].label}`, body: TokenPanel(role) }) }, 'Gestionar')),
      h('div', { class: 'role-pick', role: 'radiogroup', 'aria-label': 'Identidad' }, WALLET_ROLES.map(opt)),
      missBy.length ? h('div', { class: 'notice warn', icon: 'alert' }, h('div', null, h('p', { text: 'Variables de entorno pendientes en el servidor (Heroku Config Vars):' }), h('ul', { style: { margin: '4px 0 0', paddingLeft: '1.2em' } }, missBy.map(([r, m]) => h('li', null, h('b', { style: { fontWeight: 500 }, text: `${ROLES[r].label}: ` }), h('span', { class: 'mono small', text: m.join(', ') })))))) : null,
      h('div', { class: 'small muted', text: 'El token se obtiene con el servicio de token del servidor (client_credentials), se guarda en cookies locales y se renueva automáticamente antes de caducar. En el modo matriz se usan las identidades marcadas en la matriz.' }));
    hydrateIcons(this.idCard);
  },
  grid(multi) {
    const S = AppState.wallet;
    return h('div', { class: 'model-grid' }, this.models().map(m => {
      const on = multi ? S.matrixSel.includes(m.id) : S.selected === m.id;
      return h('button', { class: `model-opt ${on ? 'on' : ''}`, type: 'button', role: multi ? 'checkbox' : 'radio', 'aria-checked': String(on), title: m.source || '', onclick: () => { if (multi) S.matrixSel = on ? S.matrixSel.filter(x => x !== m.id) : S.matrixSel.concat(m.id); else S.selected = m.id; this.render(); } },
        modelBadge(m), h('span', { style: { minWidth: '0' } }, h('b', { text: m.label || m.id }), h('code', { text: m.id })), multi ? h('span', { class: 'chk', icon: on ? 'check' : null }) : null);
    }));
  },
  customInput() {
    const S = AppState.wallet;
    const inp = h('input', { class: 'input mono', placeholder: 'Otro modelo, p. ej. proveedor/modelo', value: S.custom || '', spellcheck: 'false', autocomplete: 'off' });
    const add = () => { const v = inp.value.trim(); if (!v) return; S.custom = v; S.selected = v; if (!S.matrixSel.includes(v)) S.matrixSel = S.matrixSel.concat(v); this.render(); };
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
    return h('div', { class: 'row' }, h('div', { class: 'grow' }, inp), h('button', { class: 'btn btn-ghost btn-sm', icon: 'plus', onclick: add }, 'Usar este modelo'));
  },
  single() {
    this.btn1 = h('button', { class: 'btn btn-primary', icon: 'play', onclick: () => this.runSingle() }, 'Ejecutar');
    this.out1 = h('div', { class: 'mt' }); this.paintSingle();
    return h('div', null, h('div', { class: 'card card-pad stack' }, h('h3', { text: 'Modelo' }), this.grid(false), this.customInput(),
      h('div', { class: 'flabel', text: 'Prompt' }), this.prompt,
      h('div', { class: 'row' }, this.btn1, h('span', { class: 'small muted', text: 'Payload: { "model": "…", "input": "…" } · Authorization: Bearer <token de la identidad>' }))), this.out1);
  },
  async runSingle() {
    const S = AppState.wallet; const p = this.prompt.value.trim(); const m = S.selected, role = S.role;
    if (!m) { UI.toast('Seleccione un modelo', '', 'warn'); return; } if (!p) { UI.toast('Introduzca un prompt', '', 'warn'); return; }
    if (S.busy) return; S.busy = true; UI.busy(this.btn1, true, 'Invocando…');
    this.out1.replaceChildren(h('div', { class: 'card card-pad row' }, h('span', { class: 'spinner' }), h('span', { text: `Invocando ${m} como ${ROLES[role].label}…` })));
    try { const r = await WalletClient.call(role, m, p); S.last = Object.assign(r, { model: m, role }); }
    catch (e) { S.last = { error: e, rec: e.rec, model: m, role }; }
    finally { S.busy = false; UI.busy(this.btn1, false); this.paintSingle(); }
  },
  paintSingle() {
    const L = AppState.wallet.last; if (!this.out1) return; this.out1.replaceChildren(); if (!L) return;
    if (L.error) { this.out1.appendChild(h('div', { class: 'card card-pad stack' }, h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'Respuesta' }), h('span', { class: 'tag slate', text: `Identidad: ${ROLES[L.role].label}` })), UI.errorNotice(L.error))); return; }
    this.out1.appendChild(h('div', { class: 'card card-pad stack' },
      h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'Respuesta' }), h('span', { class: 'tag slate', text: `Identidad: ${ROLES[L.role].label}` }), UI.httpTag(L.rec.httpStatus), UI.outcomeTag(L.rec)),
      llmMeta(L.parsed, L.rec, L.model, [['X-Model-Wallet-Selected', walletSelected(L.rec), true]]), this.headerNote(L.rec), L.rec.outcome === 'success' ? ModelsView.fallbackInfo(L.model, L.parsed) : null,
      h('hr', { style: { border: 0, borderTop: '1px solid var(--line)', margin: '4px 0' } }), llmResultBody(L.parsed, L.rec)));
  },
  matrixView() {
    const S = AppState.wallet;
    this.btn2 = h('button', { class: 'btn btn-primary', icon: 'compare', onclick: () => this.runMatrix() }, 'Ejecutar matriz');
    this.out2 = h('div', { class: 'mt' }); this.paintMatrix();
    const roleChk = (k) => { const on = S.matrixRoles.includes(k); return h('button', { class: `model-opt ${on ? 'on' : ''}`, type: 'button', role: 'checkbox', 'aria-checked': String(on), onclick: () => { S.matrixRoles = on ? S.matrixRoles.filter(x => x !== k) : S.matrixRoles.concat(k); this.render(); } }, h('div', { class: 'mo-ic', style: { background: 'var(--tr-slate)' }, icon: ROLES[k].icon }), h('span', null, h('b', { text: ROLES[k].label }), h('code', { text: TokenManager.status(k).label })), h('span', { class: 'chk', icon: on ? 'check' : null })); };
    return h('div', null, h('div', { class: 'card card-pad stack' },
      h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'Identidades' }), h('span', { class: 'small muted', text: 'Equivale a ejecutar las peticiones «Multimodel - Wallet» de Postman' })),
      h('div', { class: 'model-grid' }, WALLET_ROLES.map(roleChk)),
      h('h3', { text: 'Modelos' }), this.grid(true), this.customInput(),
      h('div', { class: 'flabel', text: 'Prompt (el mismo para todas las combinaciones)' }), this.prompt,
      h('div', { class: 'row' }, this.btn2, h('span', { class: 'small muted', text: `${S.matrixRoles.length} identidad(es) × ${S.matrixSel.length} modelo(s) = ${S.matrixRoles.length * S.matrixSel.length} petición(es) en paralelo` }))), this.out2);
  },
  async runMatrix() {
    const S = AppState.wallet; const p = this.prompt.value.trim();
    const models = S.matrixSel.filter(id => this.models().some(m => m.id === id)); const roles = WALLET_ROLES.filter(r => S.matrixRoles.includes(r));
    if (!roles.length) { UI.toast('Seleccione al menos una identidad', '', 'warn'); return; } if (!models.length) { UI.toast('Seleccione al menos un modelo', '', 'warn'); return; } if (!p) { UI.toast('Introduzca un prompt', '', 'warn'); return; }
    if (S.busy) return; S.busy = true; UI.busy(this.btn2, true, `Invocando ${roles.length * models.length} combinación(es)…`);
    // Obtener primero el token de cada identidad (una sola petición por identidad)
    for (const r of roles) { try { await TokenManager.getToken(r); } catch (_) { /* el error se mostrará en cada celda */ } }
    const cells = []; roles.forEach(r => models.forEach(m => cells.push({ role: r, model: m, pending: true })));
    S.matrix = { prompt: p, roles, models, cells }; this.paintMatrix();
    await Promise.allSettled(cells.map((c, i) => WalletClient.call(c.role, c.model, p).then(r => { cells[i] = Object.assign(r, { role: c.role, model: c.model }); this.paintMatrix(); }, e => { cells[i] = { role: c.role, model: c.model, error: e, rec: e.rec }; this.paintMatrix(); })));
    S.busy = false; UI.busy(this.btn2, false); this.paintMatrix();
    const ok = cells.filter(c => c.rec && c.rec.outcome === 'success').length;
    UI.toast('Matriz finalizada', `${ok} de ${cells.length} combinación(es) correctas`, ok === cells.length ? 'ok' : 'warn');
  },
  paintMatrix() {
    const M = AppState.wallet.matrix; if (!this.out2) return; this.out2.replaceChildren(); if (!M) return;
    const label = (id) => { const m = this.models().find(x => x.id === id); return m ? m.label : id; };
    const cellOf = (r, m) => M.cells.find(c => c.role === r && c.model === m);
    const cellView = (c) => {
      if (!c || c.pending) return h('div', { class: 'row', style: { gap: '6px' } }, h('span', { class: 'spinner' }), h('span', { class: 'small muted', text: 'En curso…' }));
      const rec = c.rec, ok = rec && rec.outcome === 'success', u = c.parsed && c.parsed.usage;
      return h('button', { class: 'btn btn-ghost btn-sm', style: { width: '100%', justifyContent: 'flex-start', flexDirection: 'column', alignItems: 'flex-start', gap: '2px', height: 'auto', padding: '8px 10px', whiteSpace: 'normal', textAlign: 'left' }, title: 'Ver detalle', onclick: () => this.cellModal(c) },
        h('span', { class: 'row', style: { gap: '6px' } }, h('span', { class: `dot ${ok ? 'ok' : 'err'}` }), h('b', { style: { fontWeight: 500 }, text: rec && rec.httpStatus != null ? `HTTP ${rec.httpStatus}` : (c.error ? (c.error.kind === 'auth' ? 'Sin token' : 'Error') : '—') })),
        h('span', { class: 'tiny muted', text: ok ? `${rec.duration != null ? Util.fmtMs(rec.duration) : ''}${u && u.total != null ? ` · ${u.total} tokens` : ''}` : Util.trunc((c.error && c.error.message) || (rec && rec.errorMessage) || '', 70) }),
        rec && rec.resHeaders && rec.resHeaders[WALLET_HEADER] ? h('span', { class: 'tiny mono', style: { color: 'var(--tr-slate)' }, title: 'X-Model-Wallet-Selected', text: `Wallet: ${Util.trunc(rec.resHeaders[WALLET_HEADER], 60)}` }) : null);
    };
    const table = h('div', { class: 'rtable-wrap' }, h('table', { class: 'rtable' },
      h('thead', null, h('tr', null, h('th', { text: 'Modelo' }), M.roles.map(r => h('th', { text: ROLES[r].label })))),
      h('tbody', null, M.models.map(m => h('tr', null, h('td', null, h('b', { style: { fontWeight: 500, display: 'block' }, text: label(m) }), h('code', { class: 'tiny muted', text: m })), M.roles.map(r => h('td', { style: { minWidth: '190px' } }, cellView(cellOf(r, m)))))))));
    const done = M.cells.filter(c => !c.pending && c.rec && c.rec.duration != null);
    const maxLat = Math.max(1, ...done.map(c => c.rec.duration));
    const lat = h('div', { class: 'bars' }, done.map(c => h('div', { class: 'bar-row' }, h('span', { class: 'bl', title: c.model, text: `${ROLES[c.role].label} · ${label(c.model)}` }), h('div', { class: 'bar-track' }, h('div', { class: `bar-fill ${c.rec.outcome === 'success' ? '' : 'err'}`, style: { width: `${Math.max(2, c.rec.duration / maxLat * 100)}%` } })), h('span', { class: 'bv', text: Util.fmtMs(c.rec.duration) }))));
    this.out2.append(h('div', { class: 'card card-pad stack' }, h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'Resultados por identidad y modelo' }), h('span', { class: 'small muted', text: 'Pulse una celda para ver la respuesta' })), table),
      h('div', { class: 'card card-pad stack mt' }, h('h3', { text: 'Latencia' }), done.length ? lat : h('div', { class: 'small muted', text: 'Esperando resultados…' })));
  },
  cellModal(c) {
    const body = c.error ? UI.errorNotice(c.error) : h('div', { class: 'stack' }, h('div', { class: 'row' }, UI.httpTag(c.rec.httpStatus), UI.outcomeTag(c.rec)), llmMeta(c.parsed, c.rec, c.model, [['X-Model-Wallet-Selected', walletSelected(c.rec), true]]), this.headerNote(c.rec), c.rec.outcome === 'success' ? ModelsView.fallbackInfo(c.model, c.parsed) : null, llmResultBody(c.parsed, c.rec), h('div', { class: 'small muted', text: `Petición #${c.rec.id}: detalle completo (cabeceras, cuerpo y curl) en el inspector técnico al final de la página.` }));
    UI.modal({ title: `${ROLES[c.role].label} · ${c.model}`, body });
  },
  headerNote(rec) {
    if (!rec || rec.httpStatus == null || (rec.resHeaders && rec.resHeaders[WALLET_HEADER])) return null;
    return h('div', { class: 'notice info', icon: 'info' }, h('div', { text: 'El navegador no puede leer la cabecera X-Model-Wallet-Selected: el gateway debe incluirla en Access-Control-Expose-Headers de su política CORS. Las cabeceras legibles se muestran en el inspector técnico.' }));
  },
  /* Consumo de la sesión por identidad (calculado a partir de las respuestas reales registradas en el monitor) */
  paintUsage() {
    if (!this.usage) return;
    const recs = ActivityMonitor.forModule('wallet').filter(r => r.role && r.outcome !== 'pending');
    if (!recs.length) { this.usage.replaceChildren(); return; }
    const rows = [];
    WALLET_ROLES.forEach(role => {
      const mine = recs.filter(r => r.role === role); if (!mine.length) return;
      const models = [...new Set(mine.map(r => (r.context && r.context.modelRequested) || '—'))];
      models.forEach(m => {
        const rs = mine.filter(r => ((r.context && r.context.modelRequested) || '—') === m);
        const ok = rs.filter(r => r.outcome === 'success');
        const sum = (k) => ok.reduce((a, r) => a + (r.context && typeof r.context[k] === 'number' ? r.context[k] : 0), 0);
        const statuses = [...new Set(rs.filter(r => r.outcome !== 'success' && r.httpStatus).map(r => r.httpStatus))];
        const wsel = [...new Set(rs.map(r => r.resHeaders && r.resHeaders[WALLET_HEADER]).filter(Boolean))];
        rows.push([ROLES[role].label, m, wsel.join(', ') || '—', rs.length, ok.length, rs.length - ok.length, statuses.join(', ') || '—', sum('usageInput') || '—', sum('usageOutput') || '—', sum('usageTotal') || '—']);
      });
    });
    const tot = (role) => recs.filter(r => r.role === role && r.outcome === 'success').reduce((a, r) => a + ((r.context && r.context.usageTotal) || 0), 0);
    this.usage.replaceChildren(h('div', { class: 'card card-pad stack' },
      h('div', { class: 'row' }, h('h3', { class: 'grow', text: 'Consumo de la sesión por identidad' }), ...WALLET_ROLES.map(r => h('span', { class: 'tag slate', text: `${ROLES[r].label}: ${tot(r)} tokens` }))),
      h('div', { class: 'rtable-wrap' }, h('table', { class: 'rtable' }, h('thead', null, h('tr', null, ['Identidad', 'Modelo solicitado', 'X-Model-Wallet-Selected', 'Peticiones', 'Correctas', 'Fallidas', 'HTTP de error', 'Tokens entrada', 'Tokens salida', 'Tokens total'].map(c => h('th', { text: c })))),
        h('tbody', null, rows.map(r => h('tr', null, r.map((v, i) => h('td', { class: i === 1 || i === 2 ? 'mono' : '', text: String(v) }))))))),
      h('div', { class: 'hint', text: 'Calculado en el navegador con el campo «usage» de las respuestas de esta sesión. El saldo o límite de cada wallet lo gestiona el gateway y no se muestra si no viene en la respuesta.' })));
  }
};

/* ------------------------------ Monitor de actividad ------------------------------ */
const MonitorView = {
  init(root) {
    root.appendChild(viewHead('Operación', 'Monitor de actividad', 'Invocaciones realizadas desde esta aplicación durante la sesión actual. No representa estadísticas globales de MuleSoft Agent Fabric ni de Anypoint Monitoring.'));
    this.kpis = h('div', { class: 'grid g5' }); this.charts = h('div', { class: 'grid g2 mt' }); this.tableBox = h('div');
    const M = AppState.monitor;
    const modSel = h('select', { class: 'select', 'aria-label': 'Filtrar por caso de uso', onchange: () => { M.filterModule = modSel.value; this.paintTable(); } }, h('option', { value: '', text: 'Todos los casos de uso' }), ['mcp', 'copilot', 'gcp', 'foundry', 'semantic', 'models', 'wallet'].map(k => h('option', { value: k, text: MODULES[k].label })));
    const outSel = h('select', { class: 'select', 'aria-label': 'Filtrar por resultado', onchange: () => { M.filterOutcome = outSel.value; this.paintTable(); } }, h('option', { value: '', text: 'Todos los resultados' }), h('option', { value: 'ok', text: 'Correctas' }), h('option', { value: 'fail', text: 'Fallidas' }), Object.entries(OUTCOMES).map(([k, o]) => h('option', { value: k, text: `· ${o.label}` })));
    const q = h('input', { class: 'input', type: 'search', placeholder: 'Buscar operación, endpoint, modelo…', 'aria-label': 'Buscar', oninput: Util.debounce(() => { M.q = q.value.trim().toLowerCase(); this.paintTable(); }, 200) });
    const inc = h('input', { type: 'checkbox' });
    const exportBar = h('div', { class: 'row' }, h('label', { class: 'switch small', title: 'Por defecto sólo se exportan metadatos' }, inc, h('span', { class: 'sl' }), h('span', { text: 'Incluir contenido (payloads)' })),
      h('button', { class: 'btn btn-ghost btn-sm', icon: 'download', onclick: () => this.export('json', inc.checked) }, 'JSON'), h('button', { class: 'btn btn-ghost btn-sm', icon: 'download', onclick: () => this.export('csv', inc.checked) }, 'CSV'),
      h('button', { class: 'btn btn-danger btn-sm', icon: 'trash', onclick: async () => { if (await UI.confirm('Limpiar historial', h('p', { text: 'Se eliminarán todas las invocaciones registradas en esta sesión.' }), 'Limpiar', true)) ActivityMonitor.clear(); } }, 'Limpiar'));
    root.append(this.kpis, this.charts, h('div', { class: 'card mt' }, h('div', { class: 'mon-filters' }, modSel, outSel, q, h('span', { class: 'grow' }), exportBar), this.tableBox));
    Bus.on('activity', Util.debounce(() => { if (UIController.current === 'monitor') this.paint(); else this.dirty = true; }, 150));
    this.paint();
  },
  onShow() { if (this.dirty) { this.dirty = false; this.paint(); } },
  paint() { this.paintKpis(); this.paintCharts(); this.paintTable(); },
  paintKpis() {
    const st = ActivityMonitor.stats();
    const k = (cls, l, v, s) => h('div', { class: `card kpi ${cls}` }, h('div', { class: 'k-label', text: l }), h('div', { class: 'k-val', text: v }), h('div', { class: 'k-sub', text: s }));
    this.kpis.replaceChildren(k('slate', 'Invocaciones', String(st.total), st.pending ? `${st.pending} en curso` : 'Sesión actual'), k('ok', 'Porcentaje de éxito', st.done ? `${Math.round(st.ok / st.done * 100)} %` : '—', `${st.ok} correctas`), k('err', 'Fallidas', String(st.fail), 'Transporte, HTTP o protocolo'), k('', 'Latencia media', st.avg != null ? Util.fmtMs(st.avg) : '—', 'Invocaciones con respuesta'), k('green', 'Última actividad', st.last ? Util.fmtTime(st.last) : '—', st.last ? Util.ago(st.last) : '—'));
  },
  paintCharts() {
    const recs = ActivityMonitor.records; const mods = ['mcp', 'copilot', 'gcp', 'foundry', 'semantic', 'models', 'wallet'];
    const per = mods.map(m => { const l = recs.filter(r => r.module === m); const s = ActivityMonitor.stats(l); return { m, ...s }; });
    const maxN = Math.max(1, ...per.map(p => p.total));
    const byMod = h('div', { class: 'bars' }, per.map(p => h('div', { class: 'bar-row' }, h('span', { class: 'bl', text: MODULES[p.m].label }), h('div', { class: 'bar-track', style: { display: 'flex' } }, h('div', { class: 'bar-fill b3', style: { width: `${p.ok / maxN * 100}%`, borderRadius: '8px 0 0 8px' } }), h('div', { class: 'bar-fill err', style: { width: `${p.fail / maxN * 100}%`, borderRadius: '0 8px 8px 0' } })), h('span', { class: 'bv', text: `${p.total}${p.done ? ` · ${Math.round(p.ok / p.done * 100)} %` : ''}` }))));
    const maxL = Math.max(1, ...per.map(p => p.avg || 0));
    const lat = h('div', { class: 'bars' }, per.map(p => h('div', { class: 'bar-row' }, h('span', { class: 'bl', text: MODULES[p.m].label }), h('div', { class: 'bar-track' }, h('div', { class: 'bar-fill', style: { width: `${(p.avg || 0) / maxL * 100}%` } })), h('span', { class: 'bv', text: p.avg != null ? Util.fmtMs(p.avg) : '—' }))));
    const errs = {}; recs.forEach(r => { if (r.outcome !== 'success' && r.outcome !== 'pending') errs[r.outcome] = (errs[r.outcome] || 0) + 1; });
    const errTotal = Object.values(errs).reduce((a, b) => a + b, 0);
    const errCols = { http_error: '#c8423b', protocol_error: '#e07b39', tool_error: '#d9a21b', network: '#7b4bb3', timeout: '#b97a10', auth: '#a3352f', config: '#6b7684', aborted: '#9fb3c6' };
    const errChart = errTotal ? h('div', null, h('div', { class: 'stackbar' }, Object.entries(errs).map(([k, v]) => h('i', { title: `${OUTCOMES[k].label}: ${v}`, style: { width: `${v / errTotal * 100}%`, background: errCols[k] || '#999' } }))), h('div', { class: 'legend' }, Object.entries(errs).map(([k, v]) => h('span', null, h('i', { style: { background: errCols[k] || '#999' } }), `${OUTCOMES[k].label}: ${v}`)))) : h('div', { class: 'small muted', text: 'Sin errores registrados.' });
    // Actividad en el tiempo (intervalos por minuto)
    let tl;
    if (recs.length) {
      const t0 = new Date(recs[0].ts).getTime(); const t1 = Date.now(); const span = Math.max(60000, t1 - t0);
      const nb = Math.min(40, Math.max(6, Math.ceil(span / 60000))); const bw = span / nb; const buckets = Array.from({ length: nb }, () => ({ ok: 0, fail: 0 }));
      recs.forEach(r => { const i = Math.min(nb - 1, Math.floor((new Date(r.ts).getTime() - t0) / bw)); if (r.outcome === 'success') buckets[i].ok++; else if (r.outcome !== 'pending') buckets[i].fail++; });
      const mx = Math.max(1, ...buckets.map(b => b.ok + b.fail));
      tl = h('div', null, h('div', { class: 'timeline' }, buckets.map((b, i) => h('div', { class: 'tb', title: `${Util.fmtTime(t0 + i * bw)} – ${Util.fmtTime(t0 + (i + 1) * bw)}: ${b.ok} correctas, ${b.fail} fallidas`, style: { height: `${(b.ok + b.fail) / mx * 100}%` } }, h('i', { style: { height: `${b.ok + b.fail ? b.ok / (b.ok + b.fail) * 100 : 0}%`, background: 'var(--tr-green)' } }), h('i', { style: { height: `${b.ok + b.fail ? b.fail / (b.ok + b.fail) * 100 : 0}%`, background: 'var(--err)' } })))),
        h('div', { class: 'row tiny muted', style: { justifyContent: 'space-between', marginTop: '4px' } }, h('span', { text: Util.fmtTime(t0) }), h('span', { text: Util.fmtTime(t1) })), h('div', { class: 'legend' }, h('span', null, h('i', { style: { background: 'var(--tr-green)' } }), 'Correctas'), h('span', null, h('i', { style: { background: 'var(--err)' } }), 'Fallidas')));
    } else tl = h('div', { class: 'small muted', text: 'Sin actividad todavía.' });
    const c = (t, n) => h('div', { class: 'card card-pad stack' }, h('h3', { style: { fontSize: '15px' }, text: t }), n);
    this.charts.replaceChildren(c('Invocaciones por módulo (correctas / fallidas)', h('div', null, byMod, h('div', { class: 'legend' }, h('span', null, h('i', { style: { background: 'var(--tr-green)' } }), 'Correctas'), h('span', null, h('i', { style: { background: 'var(--err)' } }), 'Fallidas')))), c('Latencia media por módulo', lat), c('Distribución de errores', errChart), c('Actividad durante la sesión', tl));
  },
  filtered() {
    const M = AppState.monitor;
    let l = ActivityMonitor.records.slice();
    if (M.filterModule) l = l.filter(r => r.module === M.filterModule);
    if (M.filterOutcome === 'ok') l = l.filter(r => r.outcome === 'success'); else if (M.filterOutcome === 'fail') l = l.filter(r => r.outcome !== 'success' && r.outcome !== 'pending'); else if (M.filterOutcome) l = l.filter(r => r.outcome === M.filterOutcome);
    if (M.q) l = l.filter(r => [r.operation, r.url, r.method, r.role, r.context.modelRequested, r.context.modelReturned, r.errorMessage, MODULES[r.module] && MODULES[r.module].label].filter(Boolean).join(' ').toLowerCase().includes(M.q));
    const dir = M.dir === 'asc' ? 1 : -1;
    l.sort((a, b) => M.sort === 'lat' ? ((a.duration ?? -1) - (b.duration ?? -1)) * dir : (new Date(a.ts) - new Date(b.ts) || a.id - b.id) * dir);
    return l;
  },
  paintTable() {
    const M = AppState.monitor; const l = this.filtered();
    if (!ActivityMonitor.records.length) { this.tableBox.replaceChildren(emptyState('activity', 'Sin invocaciones registradas', 'Cada llamada real realizada desde los casos de uso aparecerá aquí con su detalle técnico.')); return; }
    const sortTh = (key, label) => h('th', { class: 'sortable', onclick: () => { if (M.sort === key) M.dir = M.dir === 'asc' ? 'desc' : 'asc'; else { M.sort = key; M.dir = 'desc'; } this.paintTable(); } }, `${label} ${M.sort === key ? (M.dir === 'asc' ? '▲' : '▼') : '↕'}`);
    const rows = [];
    l.forEach(r => {
      const open = M.expanded.has(r.id);
      rows.push(h('tr', { class: 'mrow', onclick: () => { if (open) M.expanded.delete(r.id); else M.expanded.add(r.id); this.paintTable(); } },
        h('td', { class: 'nowrap', text: Util.fmtTime(r.ts) }), h('td', null, h('span', { class: 'nowrap', text: MODULES[r.module] ? MODULES[r.module].label : r.module })), h('td', { text: r.operation }), h('td', { text: r.role ? ROLES[r.role].label : '—' }), h('td', null, h('span', { class: `method ${r.method}`, text: r.method })), h('td', null, h('span', { class: 'ep', title: r.url, text: r.url || '—' })),
        h('td', null, h('div', { class: 'row', style: { gap: '4px', flexWrap: 'nowrap' } }, r.httpStatus ? UI.httpTag(r.httpStatus) : null, UI.outcomeTag(r))), h('td', { class: 'nowrap', text: Util.fmtMs(r.duration) }), h('td', { class: 'mono tiny', text: r.context.modelReturned || r.context.modelRequested || '—' })));
      if (open) rows.push(h('tr', { class: 'mdetail' }, h('td', { colspan: 9 }, Inspector.detail(r))));
    });
    this.tableBox.replaceChildren(h('div', { style: { overflowX: 'auto' } }, h('table', { class: 'mon' }, h('thead', null, h('tr', null, sortTh('ts', 'Fecha y hora'), h('th', { text: 'Caso de uso' }), h('th', { text: 'Operación' }), h('th', { text: 'Identidad' }), h('th', { text: 'Método' }), h('th', { text: 'Endpoint' }), h('th', { text: 'Estado' }), sortTh('lat', 'Latencia'), h('th', { text: 'Modelo' }))), h('tbody', null, rows))), h('div', { class: 'tiny muted', style: { padding: '10px 16px' }, text: `${l.length} de ${ActivityMonitor.records.length} invocaciones · pulse una fila para ver el detalle` }));
  },
  export(fmt, content) {
    const rows = ActivityMonitor.exportRows(content);
    if (!rows.length) { UI.toast('No hay invocaciones que exportar', '', 'warn'); return; }
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    if (fmt === 'json') Util.download(`agent-fabric-actividad-${stamp}.json`, JSON.stringify({ exportedAt: new Date().toISOString(), scope: 'Tráfico generado desde Técnicas Reunidas | Agent Fabric Experience (sesión local)', credentialsIncluded: false, contentIncluded: !!content, records: rows }, null, 2), 'application/json');
    else { const cols = Object.keys(rows[0]); const esc = (v) => { const s = String(v ?? ''); return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }; Util.download(`agent-fabric-actividad-${stamp}.csv`, '﻿' + [cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\r\n'), 'text/csv;charset=utf-8'); }
    UI.toast('Historial exportado', content ? 'Incluye payloads (sin credenciales ni tokens)' : 'Sólo metadatos (sin credenciales, tokens ni contenido)', 'ok');
  }
};

/* ------------------------------ Configuración ------------------------------ */
const ConfigView = {
  init(root) {
    this.root = root;
    root.appendChild(viewHead('Configuración', 'Configuración de la POC', `Endpoints, base paths, credenciales del gateway y ajustes se guardan en este navegador (${ConfigurationManager.storeKind === 'local' ? 'almacenamiento local' : 'cookies locales'}). Las credenciales de Entra ID sólo existen en el servidor (variables de entorno).`));
    const sections = [['file', 'Exportar / importar', 'download'], ...CONFIG_GROUPS.flatMap(g => g.key === 'entra' ? [[g.key, g.title, g.icon], ['tokens', 'Identidades y tokens', 'key']] : [[g.key, g.title, g.icon]])];
    const nav = h('div', { class: 'card cfg-nav' }, sections.map(([k, l, ic]) => h('a', { 'data-sec': k, icon: ic, onclick: () => { const t = $(`#cfg-${k}`); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); $$('.cfg-nav a').forEach(a => a.classList.toggle('on', a.dataset.sec === k)); } }, l)));
    $$('svg', nav).forEach(s => { s.style.width = '17px'; s.style.height = '17px'; });
    this.content = h('div', { class: 'stack', style: { gap: '20px' } });
    root.appendChild(h('div', { class: 'cfg-layout' }, nav, this.content));
    this.paint();
    Bus.on('config', (e) => { if (e && e.key === '*') this.paint(); else { this.paintMissing(); this.paintPreviews(); } });
  },
  section(key, title, ic, desc, ...content) {
    return h('div', { class: 'card cfg-sec', id: `cfg-${key}` }, h('div', { class: 'card-head' }, h('span', { icon: ic, style: { color: 'var(--tr-teal)', display: 'flex' } }), h('div', { class: 'grow' }, h('h3', { text: title }), desc ? h('div', { class: 'sub', text: desc }) : null)), ...content);
  },
  field(f) {
    const id = `cfg_${f.key}`; const v = ConfigurationManager.get(f.key);
    let ctrl;
    if (f.type === 'select') { ctrl = h('select', { class: 'select', id }, f.options.map(o => h('option', { value: o, text: o }))); ctrl.value = v || f.def; }
    else { ctrl = h('input', { class: `input ${f.secret || /id|path|url|endpoint|scope|tenant/i.test(f.key) ? 'mono' : ''}`, id, type: f.secret ? 'password' : (f.type === 'number' ? 'number' : 'text'), placeholder: f.placeholder || '', autocomplete: 'off', spellcheck: 'false', min: f.min, max: f.max }); ctrl.value = v ?? ''; }
    ctrl.addEventListener('change', () => { if (f.type === 'url' && ctrl.value && !Util.isHttpUrl(ctrl.value.trim())) UI.toast('URL no válida', `${f.label}: debe comenzar por https://`, 'warn'); ConfigurationManager.set(f.key, f.type === 'number' ? Number(ctrl.value) : ctrl.value); if (f.key === 'mcpPath' || f.key === 'ogBaseUrl' || f.key === 'mcpProtocolVersion') { ['colaborador', 'lector'].forEach(r => { MCPClient.sessions[r] = MCPClient.newSession(); Bus.emit('mcp', r); }); } });
    const wrapCtrl = f.secret ? h('div', { class: 'pw-wrap' }, ctrl, h('button', { type: 'button', title: 'Mostrar / ocultar', 'aria-label': 'Mostrar u ocultar', icon: 'eye', onclick: (e) => { ctrl.type = ctrl.type === 'password' ? 'text' : 'password'; e.currentTarget.replaceChildren(); e.currentTarget.insertAdjacentHTML('afterbegin', icon(ctrl.type === 'password' ? 'eye' : 'eyeOff')); } })) : ctrl;
    const req = (f.required || []).length;
    return h('div', { class: `field ${f.full ? 'full' : ''}` }, h('label', { for: id }, h('span', { text: f.label }), req ? h('span', { class: 'req-star', text: '*' }) : null, ConfigurationManager.cookiesOk ? (f.sensitive ? h('span', { class: 'lock', icon: 'lock', title: `Dato sensible guardado en ${ConfigurationManager.storeLabel()}` }, `${ConfigurationManager.storeLabel()} · sensible`) : h('span', { class: 'persist', text: ConfigurationManager.storeLabel() })) : h('span', { class: 'lock', icon: 'lock' }, 'sólo memoria')), wrapCtrl, f.preview ? h('div', { class: 'hint mono', 'data-preview': f.key, text: `URL: ${f.preview() || (ConfigurationManager.get('ogBaseUrl') ? '— (falta el path)' : '— (falta Omni Gateway Base URL)')}` }) : null, f.hint ? h('div', { class: 'hint', text: f.hint }) : null);
  },
  paint() {
    this.missingBox = h('div');
    const fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    fileIn.addEventListener('change', () => { const f = fileIn.files && fileIn.files[0]; fileIn.value = ''; if (f) this.importFile(f); });
    const fileSec = this.section('file', 'Exportar / importar configuración', 'download', 'Fichero JSON con todos los parámetros de esta página, incluidos los secretos del gateway (client_id / client_secret). Las credenciales de Entra ID no se incluyen: residen sólo en el servidor.',
      h('div', { class: 'card-pad stack' },
        h('div', { class: 'row' },
          h('button', { class: 'btn btn-primary', icon: 'download', onclick: () => this.exportFile() }, 'Exportar a JSON'),
          h('button', { class: 'btn btn-ghost', icon: 'upload', onclick: () => fileIn.click() }, 'Importar desde JSON'), fileIn,
          h('span', { class: 'grow' }),
          h('button', { class: 'btn btn-danger btn-sm', icon: 'trash', onclick: async () => { if (await UI.confirm('Eliminar configuración guardada', h('p', { text: 'Se eliminará toda la configuración guardada en este navegador (incluidos los secretos y los tokens). La configuración de esta página volverá a los valores por defecto.' }), 'Eliminar', true)) { ConfigurationManager.resetPrefs(); location.reload(); } } }, 'Eliminar configuración guardada')),
        h('div', { class: 'notice warn', icon: 'alert' }, h('div', { text: 'El fichero exportado contiene secretos en claro. Guárdelo en un lugar seguro y no lo comparta ni lo suba a repositorios.' })),
        this.missingBox));
    const groups = CONFIG_GROUPS.map(g => this.section(g.key, g.title, g.icon, g.desc, h('div', { class: 'cfg-fields' }, CONFIG_FIELDS.filter(f => f.group === g.key).map(f => this.field(f)))));
    const tokens = this.section('tokens', 'Identidades y tokens', 'key', 'Un token independiente por identidad, compartido por todos los casos de uso. Se guardan en cookies locales hasta su expiración y se renuevan automáticamente antes de caducar.', h('div', { class: 'card-pad' }, TokensTable()));
    const ei = CONFIG_GROUPS.findIndex(g => g.key === 'entra') + 1;
    this.content.replaceChildren(fileSec, ...groups.slice(0, ei), tokens, ...groups.slice(ei));
    this.paintMissing();
  },
  paintPreviews() { $$('[data-preview]', this.content).forEach(el => { const f = CONFIG_FIELDS.find(x => x.key === el.dataset.preview); if (f && f.preview) el.textContent = `URL: ${f.preview() || (ConfigurationManager.get('ogBaseUrl') ? '— (falta el path)' : '— (falta Omni Gateway Base URL)')}`; }); },
  async exportFile() {
    const data = ConfigFile.build();
    const secrets = CONFIG_FIELDS.filter(f => f.secret && data.values[f.key]).map(f => f.label);
    if (!(await UI.confirm('Exportar configuración', h('div', null, h('p', { text: `Se descargará un fichero JSON con ${Object.keys(data.values).length} parámetro(s).` }), secrets.length ? h('p', null, h('b', { text: 'Incluye secretos en claro: ' }), h('span', { text: secrets.join(', ') })) : h('p', { text: 'No hay secretos configurados.' })), 'Exportar'))) return;
    ConfigFile.download(); UI.toast('Configuración exportada', secrets.length ? 'El fichero contiene secretos: guárdelo en un lugar seguro.' : '', secrets.length ? 'warn' : 'ok', 6000);
  },
  async importFile(file) {
    let json;
    try { if (file.size > 512 * 1024) throw new Error('El fichero es demasiado grande.'); json = JSON.parse(await file.text()); }
    catch (e) { UI.toast('No se ha podido leer el fichero', e.message, 'err', 8000); return; }
    const n = json && json.values && typeof json.values === 'object' ? Object.keys(json.values).length : 0;
    if (!(await UI.confirm('Importar configuración', h('div', null, h('p', { text: `«${file.name}» · ${n} parámetro(s)${json && json.exportedAt ? ` · exportado el ${Util.fmtDateTime(json.exportedAt)}` : ''}.` }), h('p', { text: 'Los valores del fichero sustituirán a los actuales en este navegador.' })), 'Importar'))) return;
    try {
      const r = ConfigFile.apply(json);
      ['colaborador', 'lector'].forEach(k => { MCPClient.sessions[k] = MCPClient.newSession(); Bus.emit('mcp', k); });
      UI.toast('Configuración importada', `${r.applied.length} parámetro(s) aplicados${r.ignored.length ? ` · ${r.ignored.length} ignorado(s): ${r.ignored.join(', ')}` : ''}.`, r.ignored.length ? 'warn' : 'ok', 8000);
    } catch (e) { UI.toast('Importación cancelada', e.message, 'err', 9000); }
  },
  paintMissing() {
    if (!this.missingBox) return;
    const names = { mcp: 'MCP', copilot: 'Copilot Studio', gcp: 'Google Cloud', semantic: 'Semantic Routing', models: 'Model Routing', wallet: 'Model Wallet' };
    const rows = Object.keys(names).map(k => [names[k], ConfigurationManager.missingFor(k).map(f => f.label)]);
    this.missingBox.replaceChildren(h('div', null, h('div', { class: 'flabel', text: 'Parámetros pendientes por caso de uso' }), h('dl', { class: 'kv mt-s' }, rows.map(([k, m]) => [h('dt', { text: k }), h('dd', null, m.length ? m.map(x => h('span', { class: 'tag warn', style: { marginRight: '4px' }, text: x })) : h('span', { class: 'tag ok', text: 'Completo' }))]))));
  }
};

/* ------------------------------ Arranque ------------------------------ */
window.addEventListener('error', (e) => { console.error(e.error || e.message); });
window.addEventListener('unhandledrejection', (e) => { console.error(e.reason); });
document.addEventListener('DOMContentLoaded', () => {
  ConfigurationManager.init();
  TokenManager.init();
  AppState.mcp.role = MCP_ROLES.includes(ConfigurationManager.get('mcpDefaultRole')) ? ConfigurationManager.get('mcpDefaultRole') : 'colaborador';
  UIController.init();
  TokenManager.probeBackend();
  Bus.on('config', (d) => { if (d && d.key === 'tokenServiceUrl') TokenManager.probeBackend(); });
  if (!ConfigurationManager.cookiesOk) setTimeout(() => UI.toast('La configuración no se guardará', 'El navegador no admite cookies ni almacenamiento local en este contexto.', 'warn', 9000), 900);
  if (location.protocol === 'file:') setTimeout(() => UI.toast('Aplicación abierta como fichero local', 'El navegador enviará «Origin: null». Si el gateway no lo admite, sirva el HTML desde un origen HTTPS autorizado (ver Configuración → CORS).', 'warn', 9000), 600);
});
