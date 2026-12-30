# Técnicas Reunidas | Agent Fabric Experience

Proof of Concept · Powered by MuleSoft Agent Fabric.

Aplicación web de una sola página (HTML5 + CSS3 + JavaScript vanilla, sin frameworks) para demostrar las capacidades de MuleSoft Agent Fabric / Omni Gateway:

- MCP Tool Explorer
- Copilot Studio A2A
- Google Cloud A2A
- LLM Semantic Routing
- LLM Model Routing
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
  BASIC_AUTH_USER=<usuario> BASIC_AUTH_PASSWORD=<contraseña>
git push heroku main
```

## Servicio de token

| Endpoint | Descripción |
|---|---|
| `GET /api/health` | Comprobación de estado (sin autenticación). |
| `GET /api/token/config` | Indica qué parámetros tiene el servidor configurados (sólo booleanos, nunca valores). |
| `POST /api/token` | Cuerpo JSON `{ "role": "colaborador" \| "lector", "tenantId"?, "scope"?, "clientId"?, "clientSecret"? }`. Devuelve `{ token_type, expires_in, access_token, credentialSource }` o el error de Entra ID. |

Comportamiento:

- **Prioridad:** los valores de las variables de entorno del servidor tienen prioridad. Los que falten pueden enviarse desde la configuración del navegador; esto se desactiva con `ALLOW_BROWSER_CREDENTIALS=false`. La web sólo envía lo que el servidor no tiene.
- **Destino fijo:** el token siempre se pide a `https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token`. El servidor no reenvía peticiones a otros destinos.
- **Origen:** sólo se aceptan llamadas del mismo origen que la aplicación o de `ALLOWED_ORIGINS`.
- **Límites:** máximo de solicitudes por IP (`TOKEN_RATE_LIMIT_PER_MIN`, por defecto 30) y timeout de 20 s hacia Entra ID.
- **Protección y transporte:** `BASIC_AUTH_USER` / `BASIC_AUTH_PASSWORD` protegen toda la aplicación. HTTPS es obligatorio detrás del router de Heroku.
- **Registros:** los logs nunca incluyen secretos ni tokens.

> ⚠️ Si configura secretos en el servidor, **active Basic Auth**. Si no lo hace, cualquiera que conozca la URL podrá obtener tokens de esas identidades.

Si el servicio de token no está disponible, «Gestionar token» ofrece como alternativa el comando `curl` para ejecutarlo en el Terminal y cargar la respuesta con un clic.

## Seguridad

- No hay secretos en el código fuente.
- Los tokens y el historial se mantienen sólo en memoria del navegador.
- La configuración se guarda en cookies locales, o en `localStorage` si no hay cookies.
- Las herramientas MCP de escritura requieren confirmación explícita.
- Los scripts de colecciones Postman importadas nunca se ejecutan.

## CORS del gateway

La política CORS del gateway MCP debe permitir las cabeceras `authorization`, `content-type`, `mcp-protocol-version` y `mcp-session-id`, y el origen de la aplicación en Heroku. Si no admite `mcp-protocol-version`, la aplicación la omite automáticamente tras el primer fallo.
