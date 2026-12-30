#!/usr/bin/env node
'use strict';
/* Genera public/index.html (fichero único autocontenido) a partir de src/.
   Uso: npm run build */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const src = (f) => fs.readFileSync(path.join(root, 'src', f), 'utf8');

let logo = src('assets/tr-logo.svg').trim()
  .replace('<svg ', '<svg role="img" aria-label="Técnicas Reunidas" ')
  .replace(/\s*style="enable-background:[^"]*"/g, '');
const body = src('body.html').replace('__TR_LOGO__', logo);
const css = src('assets/kanit.css') + '\n' + src('style.css');
const js = [1, 2, 3, 4, 5].map((i) => src(`app${i}.js`)).join('');

const favicon = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%235f7997'/%3E%3Ctext x='16' y='21.5' text-anchor='middle' font-family='Arial' font-weight='700' font-size='14' fill='%23fff'%3ETR%3C/text%3E%3C/svg%3E";

const html = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; base-uri 'none'; form-action 'none'">
<title>Técnicas Reunidas | Agent Fabric Experience</title>
<meta name="description" content="Proof of Concept · Powered by MuleSoft Agent Fabric">
<link rel="icon" href="${favicon}">
<style>
${css}
</style>
</head>
<body>
${body}
<script>
${js}
</script>
</body>
</html>
`;

fs.mkdirSync(path.join(root, 'public'), { recursive: true });
fs.writeFileSync(path.join(root, 'public', 'index.html'), html);
console.log(`public/index.html generado (${Math.round(html.length / 1024)} KB)`);
