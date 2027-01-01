
/* ------------------------------ MCPClient ------------------------------ */
const MCP_KNOWN_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const MCPClient = {
  sessions: { colaborador: null, lector: null },
  seq: 0,
  newSession() { return { state: 'disconnected', sessionId: null, sessionHeaderVisible: null, protocolVersion: null, serverInfo: null, capabilities: null, instructions: null, tools: [], toolsAt: null, error: null, initPromise: null, initializedAt: null }; },
  session(role) { if (!this.sessions[role]) this.sessions[role] = this.newSession(); return this.sessions[role]; },
  setState(role, patch) { Object.assign(this.session(role), patch); Bus.emit('mcp', role); },
  headers(role, token) {
    const s = this.session(role);
    const hd = { 'Content-Type': 'application/json', 'Accept': 'application/json, text/event-stream', 'Authorization': `Bearer ${token}` };
    if (s.sessionId) hd['Mcp-Session-Id'] = s.sessionId;
    // MCP-Protocol-Version es obligatoria a partir de 2025-06-18 en las peticiones posteriores a initialize.
    // Si la política CORS del gateway no admite esta cabecera, se omite (ver rpc): el servidor asume entonces su versión por defecto.
    if (s.protocolVersion && s.protocolVersion >= '2025-06-18' && !this.omitVersionHeader) hd['MCP-Protocol-Version'] = s.protocolVersion;
    return hd;
  },
  /** Ejecuta una petición JSON-RPC sobre Streamable HTTP. */
  async rpc(role, method, params, opt = {}) {
    const operation = opt.operation || method;
    let token;
    try { token = await TokenManager.getToken(role); }
    catch (e) { ActivityMonitor.logLocal('mcp', operation, 'auth', e.message, { role, method: 'POST', url: ConfigurationManager.mcpEndpoint() }); throw e; }
    const isNotif = !!opt.notification;
    const id = isNotif ? undefined : ++this.seq;
    const body = isNotif ? { jsonrpc: '2.0', method } : { jsonrpc: '2.0', id, method };
    if (params !== undefined) body.params = params;
    const headers = this.headers(role, token);
    let rec;
    try {
      rec = await HttpClient.request({
        module: 'mcp', operation, role, method: 'POST', url: ConfigurationManager.mcpEndpoint(), headers, body,
        secrets: { Authorization: '$ENTRA_ACCESS_TOKEN' }, sseMatchId: id, timeoutMs: ConfigurationManager.num('mcpTimeout') * 1000,
        context: Object.assign({ requestId: id, mcpMethod: method, mcpSessionId: this.session(role).sessionId, protocolVersion: this.session(role).protocolVersion }, opt.context || {})
      });
    } catch (e) {
      // Fallo de red/CORS con la cabecera MCP-Protocol-Version: muchas políticas CORS del gateway sólo admiten authorization y content-type.
      if (e.kind === 'network' && headers['MCP-Protocol-Version'] && !this.omitVersionHeader) {
        this.omitVersionHeader = true;
        const note = ' Se omitirá la cabecera MCP-Protocol-Version en las siguientes peticiones (la política CORS del gateway probablemente no la admite en Access-Control-Allow-Headers).';
        if (e.rec) e.rec.errorMessage = (e.rec.errorMessage || '') + note;
        UI.toast('Cabecera MCP-Protocol-Version no admitida por CORS', 'Se continúa sin ella. Recomendación: añadir «mcp-protocol-version» y «mcp-session-id» a los headers permitidos de la política CORS del gateway.', 'warn', 10000);
        if (method !== 'tools/call') return this.rpc(role, method, params, opt);
        throw new ProtocolError('La petición ha fallado por CORS (cabecera MCP-Protocol-Version). Por seguridad, las invocaciones de herramientas no se reintentan automáticamente: vuelva a ejecutarla.', e.rec);
      }
      throw e;
    }
    rec.curlHeaders = Object.assign({}, rec.curlHeaders, { Authorization: 'Bearer $ENTRA_ACCESS_TOKEN' });
    if (rec.httpStatus === 401) {
      TokenManager.invalidate(role, 'El gateway ha devuelto HTTP 401.');
      if (opt.retryable && !opt._retried && TokenManager.canAuto(role)) { try { await TokenManager.getToken(role); return this.rpc(role, method, params, Object.assign({}, opt, { _retried: true })); } catch (_) { /* sin renovación automática disponible */ } }
      throw new ProtocolError(rec.errorMessage + ' El token del rol se ha invalidado.', rec);
    }
    if (rec.httpStatus === 404 && this.session(role).sessionId && method !== 'initialize') {
      this.setState(role, Object.assign(this.newSession(), { state: 'disconnected', error: 'La sesión MCP ya no es válida (HTTP 404).' }));
      ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: 'Sesión MCP no válida o caducada (HTTP 404). Se requiere una nueva inicialización.' });
      if (opt.retryable && !opt._retried) { await this.connect(role); return this.rpc(role, method, params, Object.assign({}, opt, { _retried: true })); }
      throw new ProtocolError('La sesión MCP ha caducado. Se ha reiniciado la conexión: vuelva a ejecutar la operación (las invocaciones de herramientas no se reintentan automáticamente).', rec);
    }
    if (rec.httpStatus >= 400) throw new ProtocolError(rec.errorMessage, rec);
    if (isNotif) {
      if (rec.httpStatus === 202 || rec.httpStatus === 200 || rec.httpStatus === 204) ActivityMonitor.finalize(rec, { outcome: 'success' });
      else ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: `Respuesta inesperada a la notificación: HTTP ${rec.httpStatus}` });
      return { rec };
    }
    let msg = rec.resJson;
    if (Array.isArray(msg)) msg = msg.find(m => m && m.id === id) || msg[0];
    if (!msg || typeof msg !== 'object') {
      ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: rec.resText ? 'Respuesta no reconocida como JSON-RPC.' : 'Respuesta vacía del servidor MCP.' });
      throw new ProtocolError(rec.errorMessage, rec);
    }
    if (msg.error) {
      const pe = { code: msg.error.code, message: msg.error.message, data: msg.error.data };
      ActivityMonitor.finalize(rec, { outcome: 'protocol_error', protocolError: pe, errorMessage: `Error JSON-RPC ${pe.code ?? ''}: ${pe.message || 'sin mensaje'}` });
      throw new ProtocolError(rec.errorMessage, rec, pe);
    }
    if (!('result' in msg)) { ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: 'La respuesta JSON-RPC no contiene «result».' }); throw new ProtocolError(rec.errorMessage, rec); }
    ActivityMonitor.finalize(rec, { outcome: 'success' });
    return { result: msg.result, rec };
  },
  async connect(role, { force = false } = {}) {
    const s = this.session(role);
    if (s.initPromise) return s.initPromise;
    if (s.state === 'connected' && !force) return s;
    const p = (async () => {
      this.sessions[role] = Object.assign(this.newSession(), { state: 'connecting', initPromise: null });
      Bus.emit('mcp', role);
      try {
        const proposed = ConfigurationManager.get('mcpProtocolVersion') || '2025-06-18';
        const { result, rec } = await this.rpc(role, 'initialize', { protocolVersion: proposed, capabilities: {}, clientInfo: { name: 'tr-agent-fabric-experience', title: 'Técnicas Reunidas | Agent Fabric Experience', version: '1.0.0' } }, { operation: 'initialize', retryable: true });
        const sid = rec._rawHeaderGet ? rec._rawHeaderGet('mcp-session-id') : null;
        const sess = this.session(role);
        sess.sessionId = sid || null;
        sess.sessionHeaderVisible = !!sid;
        sess.protocolVersion = result.protocolVersion || proposed;
        sess.serverInfo = result.serverInfo || null; sess.capabilities = result.capabilities || null; sess.instructions = result.instructions || null;
        sess.versionWarning = MCP_KNOWN_VERSIONS.includes(sess.protocolVersion) ? null : `El servidor ha negociado una versión no reconocida por este cliente (${sess.protocolVersion}).`;
        sess.negotiation = { proposed, negotiated: sess.protocolVersion };
        ActivityMonitor.finalize(rec, { context: { mcpSessionId: sess.sessionId, protocolVersion: sess.protocolVersion } });
        await this.rpc(role, 'notifications/initialized', undefined, { notification: true, operation: 'notifications/initialized' });
        await this.listTools(role, { silentState: true });
        sess.state = 'connected'; sess.initializedAt = new Date(); sess.error = null;
        Bus.emit('mcp', role);
        return sess;
      } catch (e) {
        Object.assign(this.session(role), { state: 'error', error: e.message });
        Bus.emit('mcp', role);
        throw e;
      } finally { this.session(role).initPromise = null; }
    })();
    this.session(role).initPromise = p;
    return p;
  },
  async ensure(role) { const s = this.session(role); if (s.state !== 'connected') await this.connect(role); return this.session(role); },
  async listTools(role) {
    let cursor, all = [], pages = 0, lastRec;
    do {
      const { result, rec } = await this.rpc(role, 'tools/list', cursor ? { cursor } : {}, { operation: 'tools/list', retryable: true });
      lastRec = rec; all = all.concat(Array.isArray(result.tools) ? result.tools : []); cursor = result.nextCursor; pages++;
    } while (cursor && pages < 20);
    Object.assign(this.session(role), { tools: all, toolsAt: new Date() });
    Bus.emit('mcp', role);
    return { tools: all, rec: lastRec };
  },
  /** tools/call. Las herramientas sólo se reintentan si el llamante indica que la operación es de lectura (retryable). */
  async callTool(role, name, args, opt = {}) {
    await this.ensure(role);
    const { result, rec } = await this.rpc(role, 'tools/call', { name, arguments: args || {} }, { operation: opt.operation || `tools/call · ${name}`, retryable: !!opt.retryable, context: Object.assign({ toolName: name }, opt.context || {}) });
    if (result && result.isError) {
      const txt = (result.content || []).filter(c => c.type === 'text').map(c => c.text).join('\n') || 'La herramienta ha devuelto isError: true';
      ActivityMonitor.finalize(rec, { outcome: 'tool_error', errorMessage: `Error MCP (isError): ${Util.trunc(txt, 400)}` });
    }
    return { result, rec };
  },
  async disconnect(role) {
    const s = this.session(role);
    if (s.sessionId && TokenManager.isValid(role)) {
      try {
        const rec = await HttpClient.request({ module: 'mcp', operation: 'Cerrar sesión MCP (DELETE)', role, method: 'DELETE', url: ConfigurationManager.mcpEndpoint(), headers: this.headers(role, TokenManager.entry(role).token), secrets: { Authorization: '$ENTRA_ACCESS_TOKEN' }, timeoutMs: 15000 });
        ActivityMonitor.finalize(rec, rec.httpStatus < 400 || rec.httpStatus === 405 ? { outcome: 'success', errorMessage: rec.httpStatus === 405 ? 'El servidor no admite el cierre explícito de sesión (405).' : undefined } : {});
      } catch (_) { /* registrado en el monitor */ }
    }
    this.sessions[role] = this.newSession(); Bus.emit('mcp', role);
  },
  toolDef(role, name) { return (this.session(role).tools || []).find(t => t.name === name); }
};

/* ------------------------------ A2A helpers ------------------------------ */
const A2A = {
  TERMINAL: ['completed', 'failed', 'canceled', 'cancelled', 'rejected'],
  INTERRUPTED: ['input_required', 'auth_required'],
  normState(s) { if (!s) return null; return String(s).replace(/^TASK_STATE_/i, '').toLowerCase().replace(/-/g, '_'); },
  stateLabel(s) {
    const n = this.normState(s);
    return ({ submitted: 'Enviada', working: 'En proceso', completed: 'Completada', failed: 'Fallida', canceled: 'Cancelada', cancelled: 'Cancelada', rejected: 'Rechazada', input_required: 'Requiere entrada', auth_required: 'Requiere autenticación', unknown: 'Desconocido', unspecified: 'Sin especificar' })[n] || (s || '—');
  },
  stateCls(s) { const n = this.normState(s); if (n === 'completed') return 'ok'; if (['failed', 'rejected', 'canceled', 'cancelled'].includes(n)) return 'err'; if (this.INTERRUPTED.includes(n)) return 'warn'; return 'info'; },
  isTerminal(s) { return this.TERMINAL.includes(this.normState(s)); },
  isInterrupted(s) { return this.INTERRUPTED.includes(this.normState(s)); },
  isAgentRole(r) { return /agent/i.test(String(r || '')); },
  /** Normaliza result de A2A 1.0 ({task}|{message}) y 0.3 (objeto con kind). */
  unwrap(result) {
    if (!result || typeof result !== 'object') return { task: null, message: null };
    if (result.task) return { task: result.task, message: null };
    if (result.message) return { task: null, message: result.message };
    if (result.kind === 'task' || (result.status && result.id)) return { task: result, message: null };
    if (result.kind === 'message' || result.parts) return { task: null, message: result };
    return { task: null, message: null };
  },
  /** Extrae bloques de contenido de las partes: texto, datos y ficheros. */
  partsToBlocks(parts) {
    const out = [];
    (parts || []).forEach(p => {
      if (!p || typeof p !== 'object') return;
      if (typeof p.text === 'string') out.push({ type: 'text', text: p.text });
      else if (p.data !== undefined) out.push({ type: 'data', data: p.data });
      else if (p.file || p.url || p.raw) out.push({ type: 'file', file: p.file || { uri: p.url, name: p.filename, mimeType: p.mediaType } });
      else if (p.root) out.push(...this.partsToBlocks([p.root]));
    });
    return out;
  },
  /** Respuesta del agente: artefactos → mensaje de estado → último mensaje del agente en el historial. */
  agentOutput(task, message) {
    if (message) return { source: 'message', blocks: this.partsToBlocks(message.parts), artifacts: [] };
    if (!task) return { source: null, blocks: [], artifacts: [] };
    const artifacts = (task.artifacts || []).map(a => ({ id: a.artifactId, name: a.name, description: a.description, blocks: this.partsToBlocks(a.parts) })).filter(a => a.blocks.length);
    if (artifacts.length) return { source: 'artifacts', blocks: [], artifacts };
    const sm = task.status && task.status.message;
    if (sm && sm.parts && sm.parts.length) return { source: 'status.message', blocks: this.partsToBlocks(sm.parts), artifacts: [] };
    const hist = (task.history || []).filter(m => this.isAgentRole(m.role));
    if (hist.length) return { source: 'history', blocks: this.partsToBlocks(hist[hist.length - 1].parts), artifacts: [] };
    return { source: null, blocks: [], artifacts: [] };
  },
  contextOf(task, message) { return (task && task.contextId) || (message && message.contextId) || null; }
};

/* ------------------------------ CopilotA2AClient ------------------------------ */
const CopilotA2AClient = {
  base() { return Util.joinUrl(ConfigurationManager.get('ogBaseUrl'), ConfigurationManager.get('copilotBasePath')); },
  endpoint() { return this.base() + '/v3/directline/'; },
  headers() { return { client_id: ConfigurationManager.get('ogClientId'), client_secret: ConfigurationManager.get('ogClientSecret'), 'Content-Type': 'application/json' }; },
  secrets: { client_id: '$OMNIGATEWAY_CLIENT_ID', client_secret: '$OMNIGATEWAY_CLIENT_SECRET' },
  check(op) {
    const miss = ConfigurationManager.missingFor('copilot');
    if (miss.length) { const m = `Configuración incompleta para Copilot Studio: ${miss.map(f => f.label).join(', ')}.`; ActivityMonitor.logLocal('copilot', op, 'config', m, { method: 'POST', url: this.endpoint() }); throw new ConfigError(m, miss); }
  },
  async rpc(op, payload, ctx, signal) {
    this.check(op);
    const rec = await HttpClient.request({ module: 'copilot', operation: op, method: 'POST', url: this.endpoint(), headers: this.headers(), body: payload, secrets: this.secrets, context: Object.assign({ requestId: payload.id }, ctx || {}), signal });
    if (rec.httpStatus >= 400) throw new ProtocolError(rec.errorMessage, rec);
    const j = rec.resJson;
    if (!j || typeof j !== 'object') { ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: rec.resText ? 'Respuesta no JSON o no reconocida.' : 'Respuesta vacía.' }); throw new ProtocolError(rec.errorMessage, rec); }
    if (j.error) { const pe = j.error; ActivityMonitor.finalize(rec, { outcome: 'protocol_error', protocolError: pe, errorMessage: `Error JSON-RPC ${pe.code ?? ''}: ${pe.message || 'sin mensaje'}` }); throw new ProtocolError(rec.errorMessage, rec, pe); }
    const { task, message } = A2A.unwrap(j.result);
    ActivityMonitor.finalize(rec, { outcome: 'success', context: { taskId: task && task.id, contextId: A2A.contextOf(task, message), taskState: task && task.status && task.status.state } });
    return { rec, result: j.result, task, message };
  },
  sendMessage(text, { async = false, contextId = null } = {}, signal) {
    const message = { messageId: Util.uuid() };
    if (contextId) message.contextId = contextId;
    message.role = 'ROLE_USER';
    message.parts = [{ text }];
    const payload = { jsonrpc: '2.0', id: Util.uuid(), method: 'SendMessage', params: { message, configuration: async ? { returnImmediately: true } : {} } };
    return this.rpc(`SendMessage (${async ? 'asíncrono' : 'síncrono'}${contextId ? ', continuación' : ', nueva conversación'})`, payload, { messageId: message.messageId, contextId }, signal);
  },
  getTask(taskId, signal) {
    return this.rpc('GetTask', { jsonrpc: '2.0', id: Util.uuid(), method: 'GetTask', params: { id: taskId } }, { taskId }, signal);
  },
  async agentCard() {
    const op = 'Agent Card'; const url = this.base() + '/.well-known/agent-card.json';
    const miss = ConfigurationManager.missingFor('copilot');
    if (miss.length) { const m = `Configuración incompleta: ${miss.map(f => f.label).join(', ')}.`; ActivityMonitor.logLocal('copilot', op, 'config', m, { method: 'GET', url }); throw new ConfigError(m); }
    const hd = this.headers(); delete hd['Content-Type'];
    const rec = await HttpClient.request({ module: 'copilot', operation: op, method: 'GET', url, headers: hd, secrets: this.secrets });
    return finishCard(rec);
  }
};
function finishCard(rec) {
  if (rec.httpStatus >= 400) throw new ProtocolError(rec.errorMessage, rec);
  if (!Util.isObj(rec.resJson)) { ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: 'La Agent Card no es un objeto JSON.' }); throw new ProtocolError(rec.errorMessage, rec); }
  ActivityMonitor.finalize(rec, { outcome: 'success' });
  return { rec, card: rec.resJson };
}

/* ------------------------------ GoogleA2AClient ------------------------------ */
const GoogleA2AClient = {
  endpoint() { return ConfigurationManager.gcpEndpoint(); },
  headers() { return { client_id: ConfigurationManager.get('ogClientId'), client_secret: ConfigurationManager.get('ogClientSecret'), 'Content-Type': 'application/json' }; },
  secrets: { client_id: '$GCP_CLIENT_ID', client_secret: '$GCP_CLIENT_SECRET' },
  /** Contrato A2A 0.3 (message/send) — distinto del de Copilot Studio. */
  async send(text, { contextId = null } = {}, signal) {
    const op = `message/send${contextId ? ' (continuación)' : ''}`;
    const miss = ConfigurationManager.missingFor('gcp');
    if (miss.length) { const m = `Configuración incompleta para Google Cloud: ${miss.map(f => f.label).join(', ')}.`; ActivityMonitor.logLocal('gcp', op, 'config', m, { method: 'POST', url: this.endpoint() }); throw new ConfigError(m); }
    const message = { role: 'user', parts: [{ text, kind: 'text' }], messageId: Util.uuid(), kind: 'message' };
    if (contextId) message.contextId = contextId;
    const payload = { jsonrpc: '2.0', id: Util.randInt(), method: 'message/send', params: { message } };
    const rec = await HttpClient.request({ module: 'gcp', operation: op, method: 'POST', url: this.endpoint(), headers: this.headers(), body: payload, secrets: this.secrets, context: { requestId: payload.id, contextId, messageId: message.messageId }, signal, timeoutMs: ConfigurationManager.num('httpTimeout') * 1000 });
    if (rec.httpStatus >= 400) throw new ProtocolError(rec.errorMessage, rec);
    const j = rec.resJson;
    if (!j || typeof j !== 'object') { ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: rec.resText ? 'Respuesta no JSON.' : 'Respuesta vacía.' }); throw new ProtocolError(rec.errorMessage, rec); }
    if (j.error) { const pe = j.error; ActivityMonitor.finalize(rec, { outcome: 'protocol_error', protocolError: pe, errorMessage: `Error JSON-RPC ${pe.code ?? ''}: ${pe.message || 'sin mensaje'}` }); throw new ProtocolError(rec.errorMessage, rec, pe); }
    const { task, message: msg } = A2A.unwrap(j.result);
    const md = (task && task.metadata) || (msg && msg.metadata) || {};
    const state = task && task.status && task.status.state;
    const failed = state && ['failed', 'rejected'].includes(A2A.normState(state));
    ActivityMonitor.finalize(rec, { outcome: failed ? 'protocol_error' : 'success', errorMessage: failed ? `La tarea A2A ha finalizado con estado «${state}».` : undefined, context: { taskId: task && task.id, contextId: A2A.contextOf(task, msg), taskState: state, adkSessionId: md.adk_session_id } });
    return { rec, task, message: msg, metadata: md };
  },
  async agentCard() {
    const op = 'Agent Card'; const url = Util.joinUrl(this.endpoint(), '.well-known/agent-card.json');
    const miss = ConfigurationManager.missingFor('gcp');
    if (miss.length) { const m = `Configuración incompleta: ${miss.map(f => f.label).join(', ')}.`; ActivityMonitor.logLocal('gcp', op, 'config', m, { method: 'GET', url }); throw new ConfigError(m); }
    const hd = this.headers(); delete hd['Content-Type'];
    const rec = await HttpClient.request({ module: 'gcp', operation: op, method: 'GET', url, headers: hd, secrets: this.secrets });
    return finishCard(rec);
  }
};

/* ------------------------------ Microsoft Foundry Agent (vía Omni Gateway) ------------------------------ */
/* Colección «TRD402 Mulesoft Foundry» · carpeta «2. Via MuleSoft Gateway».
   gw_a2a_response_id y gw_previous_response_id se guardan sólo en memoria (AppState.foundry). */
const FoundryClient = {
  url(sub) { return ConfigurationManager.foundryUrl(sub); },
  headers(json) { const hd = { client_id: ConfigurationManager.get('ogClientId'), client_secret: ConfigurationManager.get('ogClientSecret'), Accept: 'application/json' }; if (json) hd['Content-Type'] = 'application/json'; return hd; },
  secrets: { client_id: '$MULE_CLIENT_ID', client_secret: '$MULE_CLIENT_SECRET' },
  guard(op, method, url) {
    const miss = ConfigurationManager.missingFor('foundry');
    if (miss.length) { const m = `Configuración incompleta para Microsoft Foundry: ${miss.map(f => f.label).join(', ')}.`; ActivityMonitor.logLocal('foundry', op, 'config', m, { method, url }); throw new ConfigError(m); }
  },
  /** Cabeceras de trazabilidad expuestas por el gateway (sólo las que llegan al navegador). */
  traceHeaders(rec) {
    const out = []; const hd = (rec && rec.resHeaders) || {};
    ['x-agent-session-id', 'x-agent-invocation-id', 'apim-request-id', 'x-correlation-id', 'x-request-id'].forEach(k => { if (hd[k]) out.push([k, hd[k]]); });
    return out;
  },
  /** 1. GW - Agent card */
  async agentCard() {
    const op = 'Agent Card'; const url = this.url('/a2a/agentCard/v0.3') + '?api-version=v1';
    this.guard(op, 'GET', url);
    const rec = await HttpClient.request({ module: 'foundry', operation: op, method: 'GET', url, headers: this.headers(false), secrets: this.secrets, timeoutMs: ConfigurationManager.num('httpTimeout') * 1000 });
    return finishCard(rec);
  },
  /** Validación común de respuestas JSON-RPC A2A. */
  a2aResult(rec, ctx) {
    if (rec.httpStatus >= 400) throw new ProtocolError(rec.errorMessage, rec);
    const j = rec.resJson;
    if (!j || typeof j !== 'object') { ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: rec.resText ? 'Respuesta no JSON.' : 'Respuesta vacía.' }); throw new ProtocolError(rec.errorMessage, rec); }
    if (j.error) { const pe = j.error; ActivityMonitor.finalize(rec, { outcome: 'protocol_error', protocolError: pe, errorMessage: `Error JSON-RPC ${pe.code ?? ''}: ${pe.message || 'sin mensaje'}` }); throw new ProtocolError(rec.errorMessage, rec, pe); }
    const { task, message } = A2A.unwrap(j.result);
    const state = task && task.status && task.status.state;
    const failed = state && ['failed', 'rejected'].includes(A2A.normState(state));
    ActivityMonitor.finalize(rec, { outcome: failed ? 'protocol_error' : 'success', errorMessage: failed ? `La tarea A2A ha finalizado con estado «${state}».` : undefined, context: Object.assign({ taskId: task && task.id, contextId: A2A.contextOf(task, message), taskState: state }, ctx || {}) });
    return { rec, task, message, result: j.result };
  },
  /** 2. GW - A2A message send (messageId = UUIDv4 nuevo en cada envío). */
  async send(text, signal) {
    const op = 'message/send'; const url = this.url('/a2a') + '?api-version=v1';
    this.guard(op, 'POST', url);
    const messageId = Util.uuid();
    const payload = { jsonrpc: '2.0', id: '1', method: 'message/send', params: { message: { kind: 'message', messageId, role: 'user', parts: [{ kind: 'text', text }] }, configuration: { acceptedOutputModes: ['text/plain'] } } };
    const hd = Object.assign(this.headers(true), { 'A2A-Version': '0.3' });
    const rec = await HttpClient.request({ module: 'foundry', operation: op, method: 'POST', url, headers: hd, body: payload, secrets: this.secrets, signal, context: { messageId }, timeoutMs: ConfigurationManager.num('httpTimeout') * 1000 });
    return this.a2aResult(rec, { messageId });
  },
  /** 3. GW - A2A get task (params.id = gw_a2a_response_id). */
  async getTask(id, signal) {
    const op = 'tasks/get'; const url = this.url('/a2a');
    this.guard(op, 'POST', url);
    const payload = { jsonrpc: '2.0', id: '2', method: 'tasks/get', params: { id } };
    const hd = Object.assign(this.headers(true), { 'A2A-Version': '0.3' });
    const rec = await HttpClient.request({ module: 'foundry', operation: op, method: 'POST', url, headers: hd, body: payload, secrets: this.secrets, signal, context: { taskId: id }, timeoutMs: ConfigurationManager.num('httpTimeout') * 1000 });
    return this.a2aResult(rec);
  },
  /** 4. GW - Invoke via Responses / 5. GW - Continue conversation (previous_response_id = gw_previous_response_id). */
  async responses(input, previousResponseId, signal) {
    const op = previousResponseId ? 'Responses · continuar conversación' : 'Responses · invocación';
    const url = this.url('/openai/responses') + '?api-version=v1';
    this.guard(op, 'POST', url);
    const payload = { input, stream: false, store: true };
    if (previousResponseId) payload.previous_response_id = previousResponseId;
    const rec = await HttpClient.request({ module: 'foundry', operation: op, method: 'POST', url, headers: this.headers(true), body: payload, secrets: this.secrets, signal, context: { previousResponseId: previousResponseId || null }, timeoutMs: ConfigurationManager.num('llmTimeout') * 1000 });
    const parsed = LLMProxyClient.parse(rec.resJson, rec);
    if (rec.httpStatus >= 400) { ActivityMonitor.finalize(rec, {}); return { rec, parsed }; }
    if (!rec.resJson) { ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: rec.resText ? 'Respuesta no JSON.' : 'Respuesta vacía.' }); return { rec, parsed }; }
    if (parsed.error) { ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: `Error devuelto por el agente: ${parsed.error}` }); return { rec, parsed }; }
    const failed = parsed.status && /failed|cancelled|incomplete/.test(parsed.status);
    ActivityMonitor.finalize(rec, { outcome: failed ? 'protocol_error' : 'success', errorMessage: failed ? `La respuesta ha finalizado con estado «${parsed.status}».` : undefined, context: { responseId: parsed.id, modelReturned: parsed.model } });
    return { rec, parsed };
  }
};

/* ------------------------------ LLMProxyClient ------------------------------ */
const LLMProxyClient = {
  /** {Omni Gateway Base URL}{basepath}/responses (equivale a {{gateway_base_domain}}{{basepath}}/responses de Postman). */
  url(pathKey) { const p = String(ConfigurationManager.get(pathKey) || '').trim(); const u = ConfigurationManager.gwUrl(p); return u ? u.replace(/\/+$/, '') + '/responses' : ''; },
  headers() { return { client_id: ConfigurationManager.get('ogClientId'), client_secret: ConfigurationManager.get('ogClientSecret'), 'Content-Type': 'application/json' }; },
  secrets: { client_id: '$CLIENT_ID', client_secret: '$CLIENT_SECRET' },
  async call(kind, payload, signal) {
    const module = kind === 'semantic' ? 'semantic' : 'models';
    const op = kind === 'semantic' ? 'Semantic routing · /responses' : `Model routing · ${payload.model}`;
    const url = this.url(kind === 'semantic' ? 'llmSemanticPath' : 'llmModelPath');
    const miss = ConfigurationManager.missingFor(module);
    if (miss.length) { const m = `Configuración incompleta: ${miss.map(f => f.label).join(', ')}.`; ActivityMonitor.logLocal(module, op, 'config', m, { method: 'POST', url, context: { modelRequested: payload.model } }); throw new ConfigError(m); }
    const rec = await HttpClient.request({ module, operation: op, method: 'POST', url, headers: this.headers(), body: payload, secrets: this.secrets, signal, timeoutMs: ConfigurationManager.num('llmTimeout') * 1000, context: { modelRequested: payload.model || null } });
    const parsed = this.parse(rec.resJson, rec);
    if (rec.httpStatus >= 400) { ActivityMonitor.finalize(rec, { context: { modelReturned: parsed.model } }); return { rec, parsed }; }
    if (!rec.resJson) { ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: rec.resText ? 'Respuesta no JSON.' : 'Respuesta vacía.' }); return { rec, parsed }; }
    if (parsed.error) { ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: `Error devuelto por el proxy: ${parsed.error}`, context: { modelReturned: parsed.model } }); return { rec, parsed }; }
    ActivityMonitor.finalize(rec, { outcome: 'success', context: { modelReturned: parsed.model, responseId: parsed.id } });
    return { rec, parsed };
  },
  semantic(prompt, signal) { return this.call('semantic', { input: prompt }, signal); },
  model(model, prompt, signal) { return this.call('model', { model, input: prompt }, signal); },
  /** Extractor tolerante: Responses API, Chat Completions, Anthropic Messages y Gemini. Sólo lee lo que existe. */
  parse(j, rec) {
    const r = { text: null, model: null, usage: {}, finish: null, status: null, id: null, error: null, extras: {} };
    if (!j || typeof j !== 'object') return r;
    r.id = j.id || null; r.model = j.model || j.modelVersion || null; r.status = j.status || null;
    if (j.error) r.error = typeof j.error === 'string' ? j.error : (j.error.message || JSON.stringify(j.error));
    const texts = [];
    if (typeof j.output_text === 'string') texts.push(j.output_text);
    else if (Array.isArray(j.output)) j.output.forEach(o => { if (o && Array.isArray(o.content)) o.content.forEach(c => { if (c && typeof c.text === 'string' && (!c.type || /text/.test(c.type))) texts.push(c.text); }); else if (o && typeof o.text === 'string') texts.push(o.text); });
    if (!texts.length && Array.isArray(j.choices)) j.choices.forEach(c => { const t = c.message ? c.message.content : c.text; if (typeof t === 'string') texts.push(t); });
    if (!texts.length && Array.isArray(j.content)) j.content.forEach(c => { if (c && typeof c.text === 'string') texts.push(c.text); });
    if (!texts.length && Array.isArray(j.candidates)) j.candidates.forEach(c => ((c.content && c.content.parts) || []).forEach(p => { if (typeof p.text === 'string') texts.push(p.text); }));
    if (texts.length) r.text = texts.join('\n\n');
    const u = j.usage || j.usageMetadata || {};
    r.usage.input = u.input_tokens ?? u.prompt_tokens ?? u.promptTokenCount ?? null;
    r.usage.output = u.output_tokens ?? u.completion_tokens ?? u.candidatesTokenCount ?? null;
    r.usage.total = u.total_tokens ?? u.totalTokenCount ?? (r.usage.input != null && r.usage.output != null ? r.usage.input + r.usage.output : null);
    r.usage.reasoning = (u.output_tokens_details && u.output_tokens_details.reasoning_tokens) ?? (u.completion_tokens_details && u.completion_tokens_details.reasoning_tokens) ?? u.thoughtsTokenCount ?? null;
    r.usage.cached = (u.input_tokens_details && u.input_tokens_details.cached_tokens) ?? (u.prompt_tokens_details && u.prompt_tokens_details.cached_tokens) ?? null;
    r.finish = (j.incomplete_details && j.incomplete_details.reason) || (j.choices && j.choices[0] && j.choices[0].finish_reason) || j.stop_reason || (j.candidates && j.candidates[0] && j.candidates[0].finishReason) || null;
    if (j.provider) r.extras.provider = j.provider;
    if (rec && rec.resHeaders) Object.entries(rec.resHeaders).forEach(([k, v]) => { if (/model|route|provider|llm/i.test(k)) r.extras['header:' + k] = v; });
    return r;
  }
};

/* ------------------------------ LLM Model Wallet ------------------------------ */
/* Igual que las peticiones Postman «Multimodel - Wallet»: POST {{gateway_base_domain}}{{multimodel_wallet_basepath}}/responses
   con { model, input } y Authorization: Bearer <token de Entra ID de la identidad Compras o Ingeniería>. */
const WalletClient = {
  async call(role, model, prompt, signal, _retried) {
    const url = LLMProxyClient.url('llmWalletPath');
    const op = `Model Wallet · ${ROLES[role].label} · ${model}`;
    const miss = ConfigurationManager.missingFor('wallet');
    if (miss.length) { const m = `Configuración incompleta: ${miss.map(f => f.label).join(', ')}.`; ActivityMonitor.logLocal('wallet', op, 'config', m, { role, method: 'POST', url, context: { modelRequested: model } }); throw new ConfigError(m); }
    let token;
    try { token = await TokenManager.getToken(role); }
    catch (e) { ActivityMonitor.logLocal('wallet', op, 'auth', e.message, { role, method: 'POST', url, context: { modelRequested: model } }); throw e; }
    const rec = await HttpClient.request({ module: 'wallet', operation: op, role, method: 'POST', url, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: { model, input: prompt }, secrets: { Authorization: '$ENTRA_ACCESS_TOKEN' }, signal, timeoutMs: ConfigurationManager.num('llmTimeout') * 1000, context: { modelRequested: model, identity: role } });
    rec.curlHeaders = Object.assign({}, rec.curlHeaders, { Authorization: 'Bearer $ENTRA_ACCESS_TOKEN' });
    const parsed = LLMProxyClient.parse(rec.resJson, rec);
    const usage = { usageTotal: parsed.usage.total, usageInput: parsed.usage.input, usageOutput: parsed.usage.output };
    if (rec.httpStatus === 401) {
      TokenManager.invalidate(role, 'El Model Proxy (Wallet) ha devuelto HTTP 401.');
      if (!_retried && TokenManager.canAuto(role)) { ActivityMonitor.finalize(rec, { context: { modelReturned: parsed.model } }); return this.call(role, model, prompt, signal, true); }
    }
    if (rec.httpStatus >= 400) { ActivityMonitor.finalize(rec, { context: Object.assign({ modelReturned: parsed.model }, usage) }); return { rec, parsed }; }
    if (!rec.resJson) { ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: rec.resText ? 'Respuesta no JSON.' : 'Respuesta vacía.' }); return { rec, parsed }; }
    if (parsed.error) { ActivityMonitor.finalize(rec, { outcome: 'protocol_error', errorMessage: `Error devuelto por el proxy: ${parsed.error}`, context: { modelReturned: parsed.model } }); return { rec, parsed }; }
    ActivityMonitor.finalize(rec, { outcome: 'success', context: Object.assign({ modelReturned: parsed.model, responseId: parsed.id }, usage) });
    return { rec, parsed };
  }
};
