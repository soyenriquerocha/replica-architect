# Cambios

Todo cambio que notes va aquí, en español y en palabras simples. Formato:
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/), versiones [semver](https://semver.org/lang/es/).

## [Sin publicar]

### Cambiado
- La compuerta de producción (`antes-de-subir --destino produccion` y `barrido.mjs --revisar-marca --produccion`) ya
  exige un nombre definitivo (no vale «provisional», «por definir», «pendiente», «sin nombre», «(supuesto)» ni «por
  decidir»), al menos un dominio propio que no imite al de la original, y los colores de la original en
  `evitar.colores` (o `"sin_color_de_marca": true` si de verdad no tiene uno).
- La guardia niega siempre copiar un sitio entero (`wget -r`, `--mirror`, `-p`, `httrack`) y pregunta antes de usar
  un MCP de rastreo (Firecrawl, Apify) o de escribir un script de navegador que abre una dirección fuera de tu compu.
- El instalador de `empezar` se niega si en tus respuestas viene una llave de Mercado Pago, de Stripe de prueba, un
  secreto de webhook o la llave secreta de Supabase.

### Arreglado
- `settings.json` del agente ya no tapa `env.example` ni `.env.example`: niega solo los archivos de llaves de verdad
  (`.env`, `.env.local`, `.env.production`…).
- Las herramientas de Stripe que solo leen (`list_*`, `retrieve_balance`) ya no piden permiso; crear productos,
  ligas de pago o reembolsos sí.
- La guardia ya no confunde `wget -P carpeta` ni `wget -R patrón` con copiar un sitio: bajar un archivo suelto pasa.
- La guardia deja crear el archivo de llaves desde el ejemplo en una subcarpeta y como `.env.local`
  (`cp -n clon/.env.example clon/.env`, `cp .env.example .env.local`), igual que en la raíz.
- `exportar` ya no dice que nada te cuida sin el plugin cuando tu proyecto tiene su copia de la guardia en
  `.claude/hooks/` (la que deja `empezar`).
- El instalador escribe «1 tuyo sin tocar» en singular y, al combinar `.gitignore`, no agrega `node_modules/` si ya
  tenías `node_modules`.
- La guardia ya pide «sí» (y se niega sin supervisión) cuando el despliegue se escribe con banderas antes del
  subcomando (`git -C clon push`, `supabase --workdir clon db push`, `railway -s api up`), con versión
  (`supabase@latest`) o con la ruta del programa (`./node_modules/.bin/vercel`).
- La guardia también pregunta antes de `npm run deploy`/`release`, `gh workflow run`, `expo publish`, un deploy hook
  de Vercel, un cobro por `curl` a Stripe o Mercado Pago y las pruebas corridas con `BASE_URL` fuera de tu compu.
- WebFetch ya deja leer documentación con `/api/` en la ruta (Playwright, Node.js, Supabase, Vue…).
- `solo-local.mjs` marca como error un `baseURL` que sale de una variable.
- `barrido.mjs` avisa del nombre de la original pegado a otra palabra (`habitrekclone`) y es error en el nombre del
  paquete o el identificador de la app.
- Las fechas que escriben los scripts salen en tu hora local, no en UTC.
- `empezar` te propone devolver las reglas, hooks y permisos de tu `CLAUDE.md` y `settings.json` anteriores.
- La evolución semanal programada deja su propuesta en el resumen de la corrida en vez de intentar un pull request
  que la guardia niega.
- El README avisa que, instalado a nivel usuario, la guardia corre en todos tus proyectos, y corrige qué frena con
  `curl`.

## [1.0.1] · 2026-12-13

### Cambiado
- Portada nueva con el estilo del Maratón Claude 2026: el nombre del producto en grande («Replica Architect»), el color
  de la herramienta, los íconos 3D y el monito de tododeia. Una sola portada sirve para tema claro y oscuro, con versión
  quieta para quien pidió menos movimiento.
- El README ahora explica con imágenes: la conversación de ejemplo, cómo funciona en 5 pasos, la carpeta que te arma,
  las skills en tarjetas y qué hace la guardia. El texto original sigue ahí, plegado debajo de cada imagen.
- `assets/social-preview.png` nuevo, a partir de la portada.

## [1.0.0] · 2026-12-12

### Agregado
- `empezar`: te entrevista (2 o 3 mensajes, máximo 3 preguntas cada uno) sobre la app que quieres rehacer y arma en tu
  proyecto tu agente de réplicas: `CLAUDE.md`, memoria con tu voz, marca y metas, tres reglas, tres subagentes
  (arquitecto-tecnico, probador e investigador-de-resenas), el expediente inicial y la guardia. Si la carpeta ya trae
  código, lo detecta. Primero te muestra el plan y escribe solo con tu «sí»; al final te deja la tarjeta de tu tajada
  en borrador.
- `reconocer`: mapea pantallas, recorridos, datos y funciones de la original con lo público y tus capturas, cada cosa
  con su fuente, y revisa la matriz de funciones por código.
- `arquitectura`: elige perfil de tecnología (`web-rapida`, `web-con-servidor` o `movil`), revisa el esquema de la base
  de datos por código y deja rutas, riesgos y orden de entregas. Si tienes El Arquitecto, te ofrece pasarle el plan.
- `diseno`: arma tus tokens de diseño y el CSS que sale de ellos, y revisa por código el contraste y la distancia a los
  colores de la original.
- `construir`: construye pantalla por pantalla con sus estados y no da una por hecha hasta que pasa el cierre.
- `backend`: cuentas, base de datos con permisos por persona, correos y cobros con Mercado Pago o Stripe en modo
  prueba, más una revisión de candados de seguridad por código.
- `pruebas`: plan desde los recorridos, automatización con el Playwright de tu proyecto en tu compu, fallos
  reproducidos y clasificados por gravedad, y un candado que no deja que una prueba apunte a la original.
- `paridad`: mide funciones, estructura entre capturas y recorridos, y te da un veredicto (en obra, para probar con
  gente o para lanzar).
- `oportunidad`: lee las reseñas que pegas o exportas, las agrupa por tema con un léxico en español e inglés, cita
  textual y propone de 3 a 6 apuestas.
- `marca-propia`: propone nombres, descarta los parecidos, arma la lista de comprobaciones de marca de tu país y barre
  tu código buscando restos de la original.
- `lanzamiento`: deja en borrador la página de venta, los precios en tu moneda, la ficha de tienda revisada por código
  y un plan de tres semanas.
- `despliegue`: corre la compuerta completa y sube a Vercel, Railway o Supabase solo con tu «sí». Solo arranca cuando
  tú escribes su comando.
- `evolucionar`: revisa tu ritmo de pantallas y paridad y tus resultados con números y su fuente, te propone cambios a
  la memoria del agente y los aplica con tu «sí». Incluye una plantilla para programarlo cada semana.
- `exportar`: copia las skills a tu proyecto para usarlas sin el plugin.
- La guardia: pide tu aprobación antes de desplegar (también `git push`, variables de Vercel, Railway y
  `prisma`/`drizzle` push), subir a tiendas, publicar un repo, cobrar o usar un conector que escribe; se niega si
  Claude corre sin supervisión; y niega siempre el scraping, desarmar la app original, bajar archivos de código o
  instaladores ajenos y bajar reseñas o fichas de tiendas (con navegador, cookies, `curl`/`wget` o librerías).
  `guardia-web.mjs` revisa cada `WebFetch` con las mismas reglas. Tu agente lleva su propia copia en `.claude/hooks/`.
- README en español e inglés, heroes en modo claro y oscuro, y pruebas de disparo y de calidad para cada skill.
