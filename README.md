# Técnicas Reunidas | Agent Fabric Experience

Proof of Concept · Powered by MuleSoft Agent Fabric.

Aplicación web de una sola página (HTML5 + CSS3 + JavaScript vanilla, sin frameworks) para demostrar las capacidades de MuleSoft Agent Fabric / Omni Gateway:

- MCP Tool Explorer
- Copilot Studio A2A
- Google Cloud A2A
- Microsoft Foundry Agent (A2A + OpenAI Responses)
- LLM Semantic Routing
- LLM Model Routing
- LLM Model Wallet
- Monitor de actividad
- Configuración

Incluye un pequeño servidor Node.js (`server.js`, sin dependencias) que:

1. Sirve la aplicación (`public/index.html`).
2. Ofrece el **servicio de token** (`POST /api/token`). Hace el canje `client_credentials` con Microsoft Entra ID **desde el servidor**. El navegador no puede hacerlo directamente, porque Entra ID rechaza el canje con cabecera `Origin` (`AADSTS9002326`).

Las llamadas a MCP, A2A y LLM siguen saliendo directamente del navegador hacia el gateway.

## Estructura

```
server.js            Servidor web + servicio de token (Node.js >= 20, sin dependencias)
public/index.html    Aplicación generada (fichero único autocontenido)
src/                 Fuentes de la aplicación (CSS, HTML, JS por módulos, logo y fuente Kanit)
scripts/build.js     Genera public/index.html a partir de src/
Procfile, app.json   Despliegue en Heroku
.env.example         Variables de entorno admitidas
```

Tras modificar `src/`, regenere la aplicación con `npm run build` y versione también `public/index.html`.

## Ejecución local

```bash
npm start                # http://localhost:3000
PORT=8080 npm start
```

Las variables de entorno (`.env.example`) se pasan al proceso, por ejemplo con `export` o con `node --env-file=.env server.js`.

## Despliegue en Heroku

```bash
heroku create <nombre-app>
heroku config:set ENTRA_TENANT_ID=<tenant> ENTRA_SCOPE='api://<application-id>/.default' \
  ENTRA_CLIENT_ID_COLABORADOR=<id> ENTRA_CLIENT_SECRET_COLABORADOR=<secret> \
  ENTRA_CLIENT_ID_LECTOR=<id> ENTRA_CLIENT_SECRET_LECTOR=<secret> \
  ENTRA_CLIENT_ID_COMPRAS=<id> ENTRA_CLIENT_SECRET_COMPRAS=<secret> \
  ENTRA_CLIENT_ID_INGENIERIA=<id> ENTRA_CLIENT_SECRET_INGENIERIA=<secret> \
  BASIC_AUTH_USER=<usuario> BASIC_AUTH_PASSWORD=<contraseña>
git push heroku main
```

## Identidades y tokens

Los tokens de Entra ID no están ligados a un caso de uso concreto. Cada identidad obtiene y guarda su propio token:

| Identidad (`role`) | Uso | Variables de entorno |
|---|---|---|
| `colaborador` | MCP Tool Explorer | `ENTRA_CLIENT_ID_COLABORADOR`, `ENTRA_CLIENT_SECRET_COLABORADOR` |
| `lector` | MCP Tool Explorer | `ENTRA_CLIENT_ID_LECTOR`, `ENTRA_CLIENT_SECRET_LECTOR` |
| `compras` | LLM Model Wallet | `ENTRA_CLIENT_ID_COMPRAS`, `ENTRA_CLIENT_SECRET_COMPRAS` |
| `ingenieria` | LLM Model Wallet | `ENTRA_CLIENT_ID_INGENIERIA`, `ENTRA_CLIENT_SECRET_INGENIERIA` |

- **Scope:** `ENTRA_TENANT_ID` y `ENTRA_SCOPE` son comunes. `ENTRA_SCOPE_<ROL>` (opcional) define un scope distinto para una identidad.
- **Persistencia:** los tokens se guardan en cookies locales (`traf_tk_<rol>`, SameSite=Strict, Secure en HTTPS) y se recuperan al recargar la página.
- **Renovación:** cada token se renueva automáticamente 90 s antes de caducar si el servicio de token puede obtenerlo. También se renueva tras un HTTP 401.
- **Límite de tamaño:** las cookies viajan en cada petición y el router de Heroku limita cada cabecera a 8 KB. Si al guardar un token el total superase ~7 KB, ese token se guarda en `localStorage`.
- **Visor JWT:** desde Configuración → «Identidades y tokens» o desde «Gestionar token» se puede ver el contenido del JWT (cabecera y payload en JSON). La decodificación es local y no verifica la firma.

## LLM Model Wallet

Reproduce las peticiones «Multimodel - Wallet» de la colección de Postman:

- **Petición:** `POST {{gateway_base_domain}}{{multimodel_wallet_basepath}}/responses` con `{ "model": "…", "input": "…" }` y `Authorization: Bearer <token>`. El token es el de la identidad **Compras** o **Ingeniería**, que obtiene el servicio de token. No usa `client_id` / `client_secret`.
- **Configuración:** «Omni Gateway Base URL» (dominio común, equivale a `gateway_base_domain`) y `multimodel_wallet_basepath` (Configuración → LLM Model Proxies). En el servidor: `ENTRA_CLIENT_ID_COMPRAS`, `ENTRA_CLIENT_SECRET_COMPRAS`, `ENTRA_CLIENT_ID_INGENIERIA` y `ENTRA_CLIENT_SECRET_INGENIERIA`. El tenant y el scope son los mismos de `ENTRA_TENANT_ID` / `ENTRA_SCOPE`.
- **Modo individual:** una identidad y un modelo.
- **Modo matriz:** identidades × modelos en paralelo. Con todo marcado equivale a las 10 peticiones de Postman.
- **Modelos:** Gemini 4 Carbon, Hydrogen y Neon, GPT-5.4 y Claude Haiku 5.5, más un modelo libre.
- **Cabecera de respuesta:** se muestra `X-Model-Wallet-Selected` en cada respuesta, en la matriz y en la tabla de consumo. Para que el navegador pueda leerla, la política CORS del gateway debe incluirla en `Access-Control-Expose-Headers`.
- **Consumo:** tabla de consumo de la sesión por identidad y modelo (peticiones, errores HTTP y tokens del campo `usage` de las respuestas).

## Microsoft Foundry Agent

Reproduce la carpeta «2. Via MuleSoft Gateway» de la colección de Postman «TRD402 Mulesoft Foundry». `{base}` es «Omni Gateway Base URL» + `gateway_base_path` (Configuración → Microsoft Foundry Agent; valor por defecto `foundry-demo-orquestador-pmo-v2`). `mule_client_id` / `mule_client_secret` son el `client_id` / `client_secret` comunes del gateway.

- **Agent Card:** `GET {base}/a2a/agentCard/v0.3?api-version=v1`.
- **A2A message/send:** `POST {base}/a2a?api-version=v1` con `A2A-Version: 0.3`. El `messageId` es un UUIDv4 nuevo en cada envío. El `result.id` devuelto (`gw_a2a_response_id`) se guarda **sólo en memoria**.
- **A2A tasks/get:** `POST {base}/a2a` con `params.id = gw_a2a_response_id`. Mientras la tarea no finalice se consulta automáticamente (intervalo y timeout de Copilot Studio); también puede consultarse a mano o detener el polling (no cancela la tarea remota).
- **Responses:** `POST {base}/openai/responses?api-version=v1` con `{ input, stream: false, store: true }`. El `id` de cada respuesta (`gw_previous_response_id`) se guarda en memoria y se envía como `previous_response_id` en el siguiente mensaje. «Nueva conversación» lo elimina.

Ninguno de los dos identificadores es configuración: no se guardan en cookies ni se exportan.

## Servicio de token

| Endpoint | Descripción |
|---|---|
| `GET /api/health` | Comprobación de estado (sin autenticación). |
| `GET /api/token/config` | Indica qué parámetros tiene el servidor configurados (sólo booleanos, nunca valores). |
| `POST /api/token` | Cuerpo JSON `{ "role": "colaborador" \| "lector" \| "compras" \| "ingenieria" }`. Devuelve `{ token_type, expires_in, access_token, credentialSource }` o el error de Entra ID. Si faltan variables de entorno, responde 400 con la lista (`missing`). |

Comportamiento:

- **Credenciales sólo en el servidor:** tenant, scope, Client IDs y Client Secrets se leen exclusivamente de las variables de entorno. La página web no los pide ni los almacena; sólo envía la identidad (`role`). `ALLOW_BROWSER_CREDENTIALS=true` (por defecto `false`) permite además enviarlos en el cuerpo de la petición, para pruebas con `curl`.
- **Destino fijo:** el token siempre se pide a `https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token`. El servidor no reenvía peticiones a otros destinos.
- **Origen:** sólo se aceptan llamadas del mismo origen que la aplicación o de `ALLOWED_ORIGINS`.
- **Límites:** máximo de solicitudes por IP (`TOKEN_RATE_LIMIT_PER_MIN`, por defecto 30) y timeout de 20 s hacia Entra ID.
- **Protección y transporte:** `BASIC_AUTH_USER` / `BASIC_AUTH_PASSWORD` protegen toda la aplicación. HTTPS es obligatorio detrás del router de Heroku.
- **Registros:** los logs nunca incluyen secretos ni tokens.

> ⚠️ Si configura secretos en el servidor, **active Basic Auth**. Si no lo hace, cualquiera que conozca la URL podrá obtener tokens de esas identidades.

Si el servicio de token no está disponible, «Gestionar token» permite cargar manualmente un access token o la respuesta JSON de Entra ID.

## Seguridad

- No hay secretos en el código fuente.
- La configuración y los tokens se guardan en cookies locales, o en `localStorage` si no hay cookies (fichero abierto con doble clic).
- El historial de actividad se mantiene sólo en memoria.
- Las herramientas MCP de escritura requieren confirmación explícita.
- La configuración (incluidos los secretos del gateway) puede exportarse e importarse como fichero JSON desde Configuración → «Exportar / importar». El fichero contiene secretos en claro.

## Configuración

«Omni Gateway Base URL» es un único dominio que se reutiliza en Copilot Studio, Google Cloud Agent, Microsoft Foundry Agent, MCP Server y LLM Model Proxies. En Google Cloud, Foundry y MCP sólo se configura el path, y la página muestra la URL resultante.

Del mismo modo, `client_id` y `client_secret` del gateway se configuran una sola vez en «Omni Gateway (general)». Se envían como cabeceras a Copilot Studio, Google Cloud Agent, Microsoft Foundry Agent y LLM Semantic / Model Routing. LLM Model Wallet no los usa: se autentica con el token de Entra ID.

## CORS del gateway

La política CORS del gateway MCP debe permitir las cabeceras `authorization`, `content-type`, `mcp-protocol-version` y `mcp-session-id`, y el origen de la aplicación en Heroku. Si no admite `mcp-protocol-version`, la aplicación la omite automáticamente tras el primer fallo.
