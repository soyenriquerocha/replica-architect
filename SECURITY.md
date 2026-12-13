# Seguridad

## Cómo reportar un problema
Si encuentras una falla de seguridad (por ejemplo, una forma de que el agente despliegue, cobre o publique sin tu
«sí», de que lea tu `.env`, o de que entre con robots a la app original, a las tiendas o a los sitios de reseñas),
**no abras un issue público**. Usa el reporte privado de GitHub: pestaña **Security → Report a vulnerability** en
[github.com/soyenriquerocha/replica-architect](https://github.com/soyenriquerocha/replica-architect/security/advisories/new).

Incluye qué escribiste, qué pasó y qué esperabas. Nunca mandes llaves reales: si una se filtró, cámbiala primero en su
servicio. Te respondo en cuanto pueda y te aviso cuando salga el arreglo.

## Qué protege la guardia
La guardia (`scripts/guardia.mjs`) es un hook (un programa que corre antes de cada acción de Claude) que viene con el
plugin. Hace esto:

- **Pide aprobación** antes de cualquier acción con efecto afuera: desplegar en Vercel, Railway, Netlify, Fly,
  Cloudflare o Firebase; cambiar tu base de datos o tus funciones de Supabase en la nube; compilar o subir a App Store
  y Google Play; crear cosas en Stripe o Mercado Pago; hacer público un repo o publicar una release o un paquete;
  abrir un túnel a tu computadora; abrir con un navegador automático una página que no sea tu clon en tu compu; hacer
  `git push` (con Vercel o Railway conectados a tu repo, eso despliega); agregar o quitar variables en Vercel; crear
  proyectos, bases, dominios o volúmenes en Railway; aplicar el esquema con `prisma db push`, `drizzle-kit push` o
  `psql` contra la base de tu variable; correr un script `deploy`, `release` o `publish` de `package.json`, lanzar
  un workflow con `gh workflow run` o `expo publish`; llamar con `curl`, `wget` o `httpie` a un deploy hook de Vercel
  o escribir (POST, PUT, PATCH, DELETE, `-d`) en la API de Vercel, Stripe, Mercado Pago, Railway, Netlify o
  Supabase; correr las pruebas con una `BASE_URL` (o `--base-url`, `baseUrl=`) que no es tu compu; y usar cualquier
  conector que escriba. También cuando el comando lleva banderas antes del subcomando (`git -C clon push`,
  `supabase --workdir clon db push`, `railway -s api up`), una versión (`supabase@latest`) o la ruta del programa
  (`./node_modules/.bin/vercel`). Claude Code te muestra la pregunta y tú decides.
- **Se niega siempre** a: automatizar un navegador o usar tus cookies sobre tiendas de apps, sitios de reseñas,
  Instagram, YouTube, LinkedIn o Google Maps; bajar con `curl` o `wget` páginas de tiendas o de sitios de reseñas, o
  usar librerías y actores de Apify que bajan sus fichas o reseñas; desarmar una app (descompilarla, interceptar su
  tráfico o reconstruir su código); bajar archivos de código (`.js`, `.map`) o instaladores de otra app; y pedirle tus
  credenciales a Mercado Pago por el conector.
- **Revisa cada `WebFetch`** con `scripts/guardia-web.mjs`: niega leer tiendas de apps, sitios de reseñas, archivos de
  código o instaladores y direcciones internas (API, paneles). Las páginas públicas (ayuda, precios, novedades) y la
  documentación (rutas con `/docs/` o `/reference/`, y la referencia de Playwright, Node.js, MDN, Vue, React y Expo)
  pasan.
- **Se niega** a las acciones que piden aprobación cuando Claude corre sin supervisión: en modo `bypassPermissions` o
  `dontAsk`, o con `claude -p`. Ahí no hay nadie para decir «sí», así que la respuesta es no.
- **Protege tus llaves**: frena lecturas de `.env` y búsquedas amplias que lo incluirían.

Las reglas exactas de este plugin están en `scripts/guardia-reglas.json`. El agente que arma `empezar` lleva una copia
idéntica en `.claude/hooks/` de tu proyecto, registrada en `.claude/settings.json`, que además bloquea el modo que se
salta los permisos.

## Qué no protege
- Lo que apruebas tú: si dices «sí», la acción pasa.
- Las skills copiadas con `exportar` en un proyecto que no se armó con `empezar`: ahí no hay guardia por código, solo
  las reglas de `CLAUDE.md` pidiendo «sí».
- Lo que no pasa por Claude: comandos que corres tú a mano en tu terminal.
- Dónde corre: instalado a nivel usuario, la guardia revisa también tus otros proyectos con las mismas reglas (un
  `git push` ahí también pide «sí»). Para limitarla al proyecto de tu réplica, instala con `--scope project`.
- Direcciones internas con `curl` o `wget`: solo se frenan en `WebFetch`. Con `curl` la guardia no distingue la API
  de la original de la tuya; la regla de tu agente («nada de endpoints sin documentar») es la que cuida ahí.
- Despliegues escondidos: un script de `package.json` con otro nombre (`npm run subir`), un `Makefile`, un hook de git
  o un `curl` a un proveedor que no está en la lista no se reconocen. Tampoco un `curl` de solo lectura a Stripe o
  Mercado Pago (no mueve dinero). En el agente que arma `empezar`, `.claude/settings.json` además pregunta antes de
  cualquier `curl`.
- Las reglas son patrones: atrapan las formas conocidas (las de arriba), no cualquier manera imaginable de hacer lo
  mismo. `WebSearch` no se revisa (solo busca; leer una página pasa por `WebFetch`). Si encuentras un hueco,
  repórtalo como se dice arriba.
- Tu cuenta, tu computadora o los servicios que conectes: cuida tus llaves, usa permisos mínimos en cada servicio y
  deja los cobros en modo prueba hasta que estés lista o listo.

## Versiones con soporte
Solo la última versión publicada recibe arreglos de seguridad. Actualiza con
`claude plugin update replica-architect@replica-architect`.
