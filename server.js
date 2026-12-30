'use strict';
/* =====================================================================
   Técnicas Reunidas | Agent Fabric Experience — servidor
   - Sirve la aplicación web (public/index.html).
   - Expone el servicio de token: canje client_credentials contra
     Microsoft Entra ID realizado desde el servidor (sin cabecera Origin),
     evitando el rechazo AADSTS9002326 que sufre el navegador.
   Sin dependencias externas. Requiere Node.js >= 18 (fetch nativo).
   ===================================================================== */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const env = process.env;
const PORT = Number(env.PORT) || 3000;
const ROLES = ['colaborador', 'lector', 'compras', 'ingenieria'];
const AUTHORITY = (env.ENTRA_AUTHORITY_HOST || 'https://login.microsoftonline.com').replace(/\/+$/, '');
// La web sólo envía «role». Con ALLOW_BROWSER_CREDENTIALS=true el servicio acepta además tenantId/scope/clientId/clientSecret en el cuerpo
// (p. ej. pruebas con curl). Por defecto: false, todo se toma de las variables de entorno.
const ALLOW_BROWSER_CREDENTIALS = String(env.ALLOW_BROWSER_CREDENTIALS || 'false').toLowerCase() === 'true';
const ALLOWED_ORIGINS = String(env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim().replace(/\/+$/, '')).filter(Boolean);
const BASIC_USER = env.BASIC_AUTH_USER || '';
const BASIC_PASS = env.BASIC_AUTH_PASSWORD || '';
const TOKEN_RATE_PER_MIN = Number(env.TOKEN_RATE_LIMIT_PER_MIN) || 30;
const UPSTREAM_TIMEOUT_MS = 20000;

const INDEX_FILE = path.join(__dirname, 'public', 'index.html');

/* Credenciales configuradas en el servidor (variables de entorno / Heroku Config Vars). */
function serverCreds(role) {
  const R = role.toUpperCase();
  return { clientId: env[`ENTRA_CLIENT_ID_${R}`] || '', clientSecret: env[`ENTRA_CLIENT_SECRET_${R}`] || '' };
}
const serverTenant = () => env.ENTRA_TENANT_ID || '';
// Scope común (ENTRA_SCOPE) o específico de la identidad (ENTRA_SCOPE_<ROL>), por si otro caso de uso protege otra API.
const serverScope = (role) => (role && env[`ENTRA_SCOPE_${role.toUpperCase()}`]) || env.ENTRA_SCOPE || '';

/* ------------------------------ Utilidades ------------------------------ */
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

function send(res, status, body, headers = {}) {
  const isObj = body !== null && typeof body === 'object' && !Buffer.isBuffer(body);
  const payload = isObj ? JSON.stringify(body) : body;
  res.writeHead(status, Object.assign({}, SECURITY_HEADERS,
    isObj ? { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } : {}, headers));
  res.end(payload);
}

const isHttpsReq = (req) => (req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https' || !!req.socket.encrypted;
const selfOrigin = (req) => `${isHttpsReq(req) ? 'https' : 'http'}://${req.headers.host}`;

function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

function checkBasicAuth(req) {
  if (!BASIC_USER || !BASIC_PASS) return true;
  const m = /^Basic\s+(.+)$/i.exec(req.headers.authorization || '');
  if (!m) return false;
  const dec = Buffer.from(m[1], 'base64').toString('utf8');
  const i = dec.indexOf(':');
  if (i < 0) return false;
  const okUser = safeEqual(dec.slice(0, i), BASIC_USER);
  const okPass = safeEqual(dec.slice(i + 1), BASIC_PASS);
  return okUser && okPass;
}

/* Sólo se aceptan llamadas al servicio de token desde la propia aplicación (mismo origen) o desde ALLOWED_ORIGINS. */
function originAllowed(req) {
  const o = req.headers.origin;
  if (!o) return true; // peticiones sin Origin (curl, mismo origen en GET): permitidas; la protección real es Basic Auth
  const norm = o.replace(/\/+$/, '');
  return norm === selfOrigin(req) || ALLOWED_ORIGINS.includes(norm);
}

function corsHeaders(req) {
  const o = req.headers.origin;
  if (o && ALLOWED_ORIGINS.includes(o.replace(/\/+$/, ''))) {
    return { 'Access-Control-Allow-Origin': o, 'Vary': 'Origin', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Max-Age': '600' };
  }
  return {};
}

/* Límite sencillo en memoria por IP para el servicio de token. */
const hits = new Map();
function rateLimited(req) {
  const ip = (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress || '?';
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter((t) => now - t < 60000);
  arr.push(now); hits.set(ip, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > 60000) hits.delete(k);
  return arr.length > TOKEN_RATE_PER_MIN;
}

function readBody(req, limit = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error('too_large'), { status: 413 })); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const GUID_OR_DOMAIN = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|[a-z0-9][a-z0-9.-]{1,252}\.[a-z]{2,})$/i;
const CLIENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/* ------------------------------ Servicio de token ------------------------------ */
function tokenConfig() {
  const roles = {};
  for (const r of ROLES) { const c = serverCreds(r); roles[r] = { clientId: !!c.clientId, clientSecret: !!c.clientSecret, scope: !!serverScope(r) }; }
  return { service: 'entra-token', version: 2, authority: AUTHORITY, tenantId: !!serverTenant(), scope: !!serverScope(), roles, allowBrowserCredentials: ALLOW_BROWSER_CREDENTIALS };
}

async function handleToken(req, res) {
  if (rateLimited(req)) return send(res, 429, { error: 'rate_limited', error_description: 'Demasiadas solicitudes de token. Inténtelo de nuevo en un minuto.' }, corsHeaders(req));
  const ct = String(req.headers['content-type'] || '');
  if (!/^application\/json\b/i.test(ct)) return send(res, 415, { error: 'unsupported_media_type', error_description: 'Se espera Content-Type: application/json.' }, corsHeaders(req));
  let input;
  try { input = JSON.parse(await readBody(req) || '{}'); } catch (e) {
    return send(res, e.status || 400, { error: 'invalid_request', error_description: e.status === 413 ? 'Cuerpo demasiado grande.' : 'JSON no válido.' }, corsHeaders(req));
  }
  const role = String(input.role || '');
  if (!ROLES.includes(role)) return send(res, 400, { error: 'invalid_request', error_description: `role debe ser uno de: ${ROLES.join(', ')}.` }, corsHeaders(req));

  const sc = serverCreds(role);
  const fromBrowser = (v) => (ALLOW_BROWSER_CREDENTIALS && typeof v === 'string' ? v.trim() : '');
  // Los valores del servidor tienen prioridad; los del navegador sólo completan lo que falte (si está permitido).
  const tenantId = serverTenant() || fromBrowser(input.tenantId);
  const scope = serverScope(role) || fromBrowser(input.scope);
  const clientId = sc.clientId || fromBrowser(input.clientId);
  const clientSecret = sc.clientSecret || fromBrowser(input.clientSecret);
  const source = sc.clientSecret ? 'server' : 'browser';

  const R = role.toUpperCase();
  const missing = [];
  if (!tenantId) missing.push('ENTRA_TENANT_ID');
  if (!scope) missing.push(`ENTRA_SCOPE (o ENTRA_SCOPE_${R})`);
  if (!clientId) missing.push(`ENTRA_CLIENT_ID_${R}`);
  if (!clientSecret) missing.push(`ENTRA_CLIENT_SECRET_${R}`);
  if (missing.length) return send(res, 400, { error: 'missing_parameters', missing, error_description: `Faltan variables de entorno en el servidor: ${missing.join(', ')}.` }, corsHeaders(req));
  if (!GUID_OR_DOMAIN.test(tenantId)) return send(res, 400, { error: 'invalid_request', error_description: 'Tenant ID no válido (GUID o dominio).' }, corsHeaders(req));
  if (!CLIENT_ID.test(clientId)) return send(res, 400, { error: 'invalid_request', error_description: 'Client ID no válido (GUID).' }, corsHeaders(req));
  if (scope.length > 512) return send(res, 400, { error: 'invalid_request', error_description: 'Scope no válido.' }, corsHeaders(req));

  const url = `${AUTHORITY}/${encodeURIComponent(tenantId)}/oauth2/v2.0/token`;
  const form = new URLSearchParams({ grant_type: 'client_credentials', client_id: clientId, client_secret: clientSecret, scope });
  const t0 = Date.now();
  let upstream, text;
  try {
    upstream = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' }, body: form, signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS), redirect: 'error' });
    text = await upstream.text();
  } catch (e) {
    console.log(`[token] role=${role} source=${source} upstream_error=${e.name} ms=${Date.now() - t0}`);
    return send(res, 502, { error: 'upstream_unreachable', error_description: e.name === 'TimeoutError' ? 'Entra ID no ha respondido a tiempo.' : 'No se ha podido contactar con Entra ID desde el servidor.' }, corsHeaders(req));
  }
  let j = null; try { j = JSON.parse(text); } catch (_) { /* respuesta no JSON */ }
  console.log(`[token] role=${role} source=${source} status=${upstream.status}${j && j.error_codes ? ' codes=' + j.error_codes.join(',') : ''} ms=${Date.now() - t0}`);
  if (!j) return send(res, 502, { error: 'upstream_invalid', error_description: `Respuesta no JSON de Entra ID (HTTP ${upstream.status}).` }, corsHeaders(req));
  if (!upstream.ok || !j.access_token) {
    return send(res, upstream.status >= 400 && upstream.status < 600 ? upstream.status : 502,
      { error: j.error || 'token_error', error_description: String(j.error_description || '').split(/\r?\n/)[0], error_codes: j.error_codes, credentialSource: source }, corsHeaders(req));
  }
  return send(res, 200, { token_type: j.token_type, expires_in: j.expires_in, ext_expires_in: j.ext_expires_in, access_token: j.access_token, credentialSource: source }, corsHeaders(req));
}

/* ------------------------------ Router ------------------------------ */
let indexCache = null;
function serveIndex(res) {
  if (!indexCache) indexCache = fs.readFileSync(INDEX_FILE);
  send(res, 200, indexCache, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname;

    if (p === '/api/health') return send(res, 200, { status: 'ok' });

    // HTTPS obligatorio detrás del router de Heroku
    if (env.FORCE_HTTPS !== 'false' && req.headers['x-forwarded-proto'] && !isHttpsReq(req)) {
      return send(res, 308, '', { Location: `https://${req.headers.host}${req.url}` });
    }
    if (isHttpsReq(req)) res.setHeader('Strict-Transport-Security', 'max-age=31536000');

    if (req.method === 'OPTIONS' && p.startsWith('/api/')) {
      if (!originAllowed(req)) return send(res, 403, { error: 'origin_not_allowed' });
      return send(res, 204, '', corsHeaders(req));
    }
    if (!checkBasicAuth(req)) {
      return send(res, 401, 'Autenticación requerida', { 'WWW-Authenticate': 'Basic realm="TR Agent Fabric Experience", charset="UTF-8"', 'Content-Type': 'text/plain; charset=utf-8' });
    }

    if (p === '/api/token/config' && req.method === 'GET') {
      if (!originAllowed(req)) return send(res, 403, { error: 'origin_not_allowed' });
      return send(res, 200, tokenConfig(), corsHeaders(req));
    }
    if (p === '/api/token') {
      if (req.method !== 'POST') return send(res, 405, { error: 'method_not_allowed' }, { Allow: 'POST' });
      if (!originAllowed(req)) return send(res, 403, { error: 'origin_not_allowed', error_description: 'Origen no autorizado para el servicio de token.' });
      return await handleToken(req, res);
    }
    if (p.startsWith('/api/')) return send(res, 404, { error: 'not_found' });

    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD', 'Content-Type': 'text/plain' });
    if (p === '/' || p === '/index.html') return serveIndex(res);
    return send(res, 404, 'Not Found', { 'Content-Type': 'text/plain; charset=utf-8' });
  } catch (e) {
    console.error('[server] error', e && e.message);
    if (!res.headersSent) send(res, 500, { error: 'internal_error' });
  }
});

server.listen(PORT, () => {
  const c = tokenConfig();
  console.log(`TR Agent Fabric Experience escuchando en :${PORT} · tenant=${c.tenantId ? 'servidor' : 'navegador'} · scope=${c.scope ? 'servidor' : 'navegador'} · credenciales servidor: ${ROLES.filter((r) => c.roles[r].clientSecret).join(', ') || 'ninguna'} · basicAuth=${BASIC_USER && BASIC_PASS ? 'sí' : 'no'} · credenciales del navegador=${ALLOW_BROWSER_CREDENTIALS ? 'permitidas' : 'no'}`);
});
