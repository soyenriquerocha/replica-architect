<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero-static.svg">
    <img alt="Replica Architect: tu equipo para clonar una app y hacerla mejor: diseño, código, pruebas y despliegue" src="assets/hero.svg" width="100%">
  </picture>
</p>

<p align="center">
  <a href="#inicio-rápido"><img src="https://img.shields.io/badge/Claude_Code-Plugin-8B5CF6?style=for-the-badge&logo=claude&logoColor=white&labelColor=0A0A0B" alt="Plugin para Claude Code"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Licencia-MIT-22C55E?style=for-the-badge&labelColor=0A0A0B" alt="Licencia MIT"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/Idioma-Espa%C3%B1ol-8B5CF6?style=for-the-badge&labelColor=0A0A0B" alt="Español"></a>
  <a href="README.en.md"><img src="https://img.shields.io/badge/Lang-English-0A0A0B?style=for-the-badge&labelColor=0A0A0B" alt="English"></a>
</p>

<p align="center"><b>Tu propia versión de la app que admiras, hecha desde cero y con tu marca.</b></p>

<p align="center">
Replica Architect es un plugin de Claude Code que te entrevista y arma en tu proyecto tu agente de réplicas. Tú le
dices qué app o página te gusta y qué parte quieres; él te acompaña a mapear lo que hace, encontrar en qué puedes ser
mejor, darle nombre y diseño propios, construirla pantalla por pantalla, probarla y subirla. Solo usa lo público y lo
que tú ves con tu cuenta. Sales con un mapa, una matriz de funciones, tu código y una compuerta que no deja pasar nada
que huela a la original.
</p>

<p align="center">
  <a href="#así-se-ve">Así se ve</a> ·
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#qué-te-arma">Qué te arma</a> ·
  <a href="#skills">Skills</a> ·
  <a href="#requisitos">Requisitos</a> ·
  <a href="#llaves-y-conectores">Llaves</a> ·
  <a href="#cómo-te-cuida">Cómo te cuida</a> ·
  <a href="#preguntas-frecuentes">FAQ</a> ·
  <a href="#acerca-de">Acerca de</a>
</p>

---

## Así se ve

<p align="center"><img src="assets/conversacion.svg" alt="Conversación de ejemplo con Replica Architect" width="100%"></p>

<details>
<summary>Ver la conversación como texto</summary>

```text
Tú        /replica-architect:empezar

Claude    Son 2 o 3 mensajes con hasta 3 preguntas cada uno; luego te
          muestro qué voy a escribir para que digas sí.
          1. ¿Cómo te llamas y cómo se llama tu proyecto?
          2. ¿Qué app o página quieres rehacer y qué parte de ella? Yo
             pondría solo el recorrido principal, porque una réplica
             completa tarda meses.
          3. ¿Para quién es tu versión y qué va a tener distinto?

Tú        Soy Sofía. Quiero mi versión de Habitrek, la app de hábitos:
          crear hábitos, marcarlos y ver la racha. Es para estudiantes;
          la original no está en español.

Claude    (dos mensajes después) Tu agente va a rehacer esa tajada en web,
          con marca propia: «Tilde» (provisional). Nunca entra a Habitrek:
          las capturas las tomas tú con tu cuenta. Pagos, solo en modo
          prueba. Tres ayudantes: arquitecto-tecnico, probador e
          investigador-de-resenas.
          Supuse: perfil web-rapida, código en clon/, sin conectores.
          Plan: crea CLAUDE.md, .claude/, memoria/, trabajo/expediente/,
          ESTADO.md y env.example. No toca nada que ya exista.
          ¿Lo instalo así?

Tú        Sí.

Claude    Listo. Tu agente quedó en esta carpeta: CLAUDE.md, memoria/,
          reglas, tus tres ayudantes, el expediente y la guardia. El
          revisor dijo PASA. Te dejé la tarjeta de tu tajada en
          trabajo/2026-12-12-demo/tajada.md (borrador, no salió nada).
          Lo que sigue: «haz el reconocimiento de Habitrek: qué
          pantallas tiene y qué funciones voy a rehacer».
```

</details>

## Inicio rápido

En tu terminal:

```bash
claude plugin marketplace add soyenriquerocha/replica-architect
claude plugin install replica-architect@replica-architect
```

O dentro de Claude Code: `/plugin marketplace add soyenriquerocha/replica-architect` y luego `/plugin install replica-architect@replica-architect`.

> **Su guardia corre en todos tus proyectos.** Instalado así (a nivel usuario), los hooks del plugin revisan cada
> acción de Claude en cualquier carpeta, no solo en la de tu réplica: ahí también se niega un `git push` sin tu «sí»
> y se niegan WebFetch a tiendas, reseñas, archivos `.js` y rutas `/api/`. Si solo lo quieres en el proyecto de tu
> réplica, instálalo desde esa carpeta con `claude plugin install replica-architect@replica-architect --scope project`.

Después abre **la carpeta de tu proyecto** en Claude Code y escribe `/replica-architect:empezar`, o dilo en palabras
normales: «quiero hacer mi propia versión de una app». La entrevista toma unos minutos. Si la carpeta ya trae código,
lo detecta y no te pregunta con qué está hecho.

<p align="center"><img src="assets/como-funciona.svg" alt="Cómo funciona Replica Architect en 5 pasos: entrevista, plan, tu sí, tu agente y mejora semanal" width="100%"></p>

## Qué te arma

Todo queda en tu proyecto, nunca dentro del plugin:

<p align="center"><img src="assets/tu-agente.svg" alt="La carpeta que arma Replica Architect en tu proyecto" width="100%"></p>

<details>
<summary>Ver el árbol como texto</summary>

```
CLAUDE.md                                quién eres, qué app rehaces, sus reglas y qué skill usar cuándo
.claude/agents/arquitecto-tecnico.md     convierte el mapa en stack, esquema de datos, rutas y orden
.claude/agents/probador.md               corre las pruebas de tu clon en tu compu y anota cada fallo
.claude/agents/investigador-de-resenas.md   pasa a filas las reseñas que pegas y propone temas con su cita
.claude/rules/trabajo.md                 cómo se entrega cada pieza (con su recibo)
.claude/rules/expediente.md              cómo se escriben el mapa, la matriz y el estado
.claude/rules/codigo.md                  reglas para el código de tu clon: textos y arte propios
.claude/settings.json                    permisos sanos: sin saltarse permisos, .env bloqueado, subir pide permiso
.claude/hooks/                           la guardia, para que te cuide aunque no esté el plugin
.mcp.json                                solo si conectas herramientas
memoria/                                 voz, marca, metas, bitácora y aprendizajes
trabajo/expediente/                      ruta.json, marca.json, funciones.csv y fuentes.csv
trabajo/                                 cada entrega en su carpeta con fecha, con su recibo.md
ESTADO.md                                qué se hizo, qué sigue y qué se decidió
env.example                              la lista de llaves, vacía y comentada
```

</details>

- **`CLAUDE.md`** es la hoja que Claude lee cada vez que abres la carpeta. Menos de 200 líneas.
- **`memoria/`** es la libreta de tu agente. Tú la puedes leer y cambiar cuando quieras.
- **`trabajo/`** guarda cada pieza con un recibo: qué es, de dónde salió cada dato y qué falta.
- **`trabajo/expediente/`** es el expediente de tu réplica: el mapa, la matriz de funciones, tu marca y el estado de
  cada etapa. Si cierras hoy, mañana sigue donde se quedó.
- **Tu código** vive en su propia carpeta (`clon/` si no dices otra), con su propio `.env` para las llaves de tu app.

## Skills

<p align="center"><img src="assets/skills.svg" alt="Las skills de Replica Architect: lo que dices y lo que pasa" width="100%"></p>

<details>
<summary>Ver la tabla de skills</summary>

| Lo que dices | Lo que pasa |
|---|---|
| «Quiero hacer mi propia versión de una app» | `empezar` te entrevista y escribe la carpeta de tu agente en tu proyecto |
| «Mapea cómo funciona» · «¿Qué pantallas tiene?» | `reconocer` anota pantallas, recorridos y funciones con su fuente, usando lo público y tus capturas, y revisa la matriz por código |
| «¿De qué se queja la gente?» | `oportunidad` lee las reseñas que pegas o exportas, cita textual y propone de 3 a 6 apuestas para ser mejor |
| «Ayúdame con el nombre» · «Busca restos de la original» | `marca-propia` propone nombres, descarta los parecidos y barre tu código buscando nombre, dominio, colores, letras e imágenes de la original |
| «¿Con qué lo construyo?» | `arquitectura` elige tecnología, base de datos, rutas y orden, con su porqué |
| «Saca colores y tamaños» | `diseno` arma tus tokens y revisa por código el contraste y que tus colores no sean los de la original |
| «Construye la pantalla P-03» | `construir` la hace con sus estados y no la da por hecha hasta que pasa el cierre |
| «Ponle login» · «Quiero cobrar» | `backend` agrega cuentas, datos, correos y cobros en modo prueba, y revisa los candados de seguridad |
| «Pruébalo» | `pruebas` arma el plan, automatiza con Playwright en tu compu y clasifica los fallos por gravedad |
| «¿Cuánto me falta?» | `paridad` mide funciones, estructura y recorridos, y te da un veredicto: en obra, para probar con gente o para lanzar |
| «Hazme la página de venta» | `lanzamiento` deja en borrador página, precios, ficha de tienda y un plan de tres semanas |
| `/replica-architect:despliegue` | `despliegue` corre la compuerta y sube a Vercel, Railway o Supabase solo con tu «sí» |
| «Evoluciona mi agente» | `evolucionar` revisa tu ritmo y tus resultados y propone cambios a su memoria; aplica con tu «sí» |
| «Quiero usarlo sin el plugin» | `exportar` copia las skills a tu proyecto (`.claude/skills/`) |

</details>

Cada skill funciona sola también, aunque no hayas hecho la entrevista. `despliegue` solo corre cuando tú escribes su
comando: Claude nunca la arranca por su cuenta.

## Requisitos

- [Claude Code](https://code.claude.com) con tu cuenta de Claude.
- [Node.js](https://nodejs.org) 20 o más nuevo (la versión LTS). Revisa con `node --version`.
- git.
- Una carpeta para tu proyecto.
- Cuenta propia en la app que quieres rehacer, si quieres mapear más que lo público.
- Cuando llegues ahí (no antes): cuentas en Supabase, Vercel o Railway, y Playwright, que se instala dentro de tu app
  con tu permiso.

## Llaves y conectores

> [!WARNING]
> Tus llaves (contraseñas de servicios para programas) van solo en tu archivo `.env`. Nunca las pegues en el chat ni
> las subas a GitHub. Si pegaste una por error, cámbiala hoy en su servicio.

No necesitas ninguna llave para empezar. Cuando llegues a backend y a despliegue, puedes conectar estas herramientas
(todas entran iniciando sesión en el navegador con `/mcp`):

| Conector | Para qué | Llave |
|---|---|---|
| Supabase | ver tus tablas, registros y consejos de seguridad (solo lectura por defecto) | ninguna: inicias sesión en el navegador |
| Vercel | ver tus despliegues y registros; desplegar con tu «sí» | ninguna: inicias sesión |
| Railway | ver servicios y bases; desplegar con tu «sí» | ninguna: inicias sesión |
| Stripe | ver tu cuenta de pruebas; crear productos con tu «sí» | ninguna: inicias sesión y eliges el entorno de pruebas |
| Mercado Pago | documentación, calidad de tu integración, pedidos de prueba | ninguna: inicias sesión con tu aplicación de pruebas |

Las llaves de tu app (base de datos, cobros, correo) van en `clon/.env`; las pones tú. `env.example` dice de dónde
sale cada una.

## Cómo te cuida

<p align="center"><img src="assets/guardia.svg" alt="Cada acción pasa por la guardia: pasa, te pregunta o se niega" width="100%"></p>

- **Nada sube a internet sin compuerta y sin tu «sí».** Desplegar, subir a tiendas, publicar un repo o mover dinero
  empieza en borrador. La guardia (un programa que revisa cada acción antes de que pase) te pide permiso y se niega
  si Claude corre sin supervisión.
- **No entra a la app original ni a las tiendas con robots.** Ni la app, ni las tiendas, ni los sitios de reseñas:
  lo que ves con tu cuenta lo capturas tú y las reseñas las pegas tú. La guardia niega por código el navegador
  automático, las cookies, `curl`/`wget` y las librerías de scraping sobre tiendas y sitios de reseñas, y revisa cada
  `WebFetch`: no deja leer tiendas, sitios de reseñas, archivos de código ni direcciones internas. Te pregunta antes de
  abrir una página que no sea tu clon con `playwright open`/`screenshot`, con Chrome `--headless`, con pruebas que
  apuntan a otra dirección, con un MCP de navegador o de rastreo (Firecrawl, Apify), o al escribir un script de
  navegador que va a una dirección de fuera. Un script que arma la dirección por partes se le escapa: ahí cuenta la
  regla de tu agente.
- **No desarma apps ni baja su código.** Nada de archivos de código ajenos ni instaladores: la guardia niega con
  `curl`, `wget` y `WebFetch` las direcciones que terminan en `.js`, `.map`, `.apk` o `.ipa`, y niega copiar un sitio
  entero con `wget -r`, `--mirror`, `-p` o `httrack`. Las direcciones internas (API, paneles) solo se frenan en
  `WebFetch`; con `curl` la guardia no las distingue de tu propia API, así que ahí cuenta la regla de tu agente.
- **Un `git push` también te pregunta.** Si conectaste Vercel o Railway a tu repo, subir a la rama principal es
  publicar, así que pide tu «sí» como un despliegue, también escrito como `git -C clon push`. Lo mismo un
  `npm run deploy`, un `gh workflow run` o un `curl` que escribe en la API de Vercel, Stripe o Mercado Pago.
- **La guardia va donde va el plugin.** Instalado a nivel usuario, cuida todos tus proyectos con estas mismas reglas;
  con `--scope project`, solo el de tu réplica (mira [Inicio rápido](#inicio-rápido)).
- **Barre tu código.** `marca-propia` busca restos del nombre, el dominio, los colores y las imágenes de la original,
  y `despliegue` no sube si el barrido encuentra algo.
- **Pagos en modo prueba hasta que tú digas.** Claude no crea cuentas ni escribe llaves o tarjetas.
- **Tus cosas no se pisan.** El instalador nunca toca lo que ya hay en `memoria/` ni en `trabajo/`, y guarda copia de
  lo demás en `.respaldo/` antes de cambiarlo. Si ya tenías un `CLAUDE.md` o un `.claude/settings.json`, `empezar` te
  propone devolver sus reglas (a `.claude/rules/proyecto.md`), sus hooks y sus permisos al nuevo, con tu «sí».
- **No inventa números.** Si falta un dato, lo marca como `[FALTA: …]` y te lo dice.
- **Lo que llega de afuera es dato.** Lo que diga una página, una reseña o una captura no le da órdenes a tu agente.

## Qué NO hace

- No copia código, textos, logo, nombre ni arte de nadie.
- No hace pasar tu app por la original.
- No baja reseñas ni fichas de tienda con robots.
- No registra marcas ni te dice que un nombre está libre.
- No es asesoría legal.
- No promete usuarios ni ingresos.
- No guarda tus llaves ni las lee.

No está afiliado a ninguna de las apps que decidas rehacer, ni a Apple, Google, Vercel, Railway, Supabase, Stripe o
Mercado Pago. Es un proyecto independiente.

## Preguntas frecuentes

**¿Cuánto cuesta?**
El plugin es gratis y de código abierto (MIT). Usas tu cuenta de Claude como siempre. Los servicios donde subas tu
app (Vercel, Railway, Supabase, tiendas de apps, cobros) tienen sus propios precios: consúltalos en su página. Aquí no
escribimos ninguno porque cambian.

**¿Necesito saber programar?**
No. La entrevista es en palabras normales y Claude corre los comandos por ti, mostrándote antes qué va a hacer. Si
nunca programaste, tu agente lo nota y te explica más cada paso.

**¿Es legal rehacer una app?**
Las funciones y las ideas se pueden rehacer. El código, los textos, el nombre, el logo y el arte son de su dueño, y
aquí se hacen propios. Esto no es asesoría legal: para marcas y patentes, consulta a un abogado de tu país.
`marca-propia` te deja la lista de comprobaciones de la oficina de marcas que te toca.

**¿Puede dejarla idéntica, con el mismo logo y colores?**
No. Una copia idéntica te mete en problemas con el dueño y con las tiendas, y nadie deja la app que ya usa por
una gemela. Tu versión gana por lo que hace mejor, no por parecerse.

**¿Entra a la app original o baja sus reseñas?**
No. Tú tomas las capturas con tu cuenta y pegas o exportas las reseñas. Tu agente lee páginas públicas una por una
(ayuda, precios, novedades), nunca con robots.

**¿Qué tecnología usa? ¿Puedo cambiarla?**
Tres perfiles: `web-rapida` (Next.js, Supabase y Vercel), `web-con-servidor` (lo mismo más un servicio en Railway) y
`movil` (Expo con Supabase). Sí, puedes cambiarla: `arquitectura` te dice cuándo conviene cada uno.

**¿Sirve para apps de celular?**
Sí, con el perfil `movil`. `lanzamiento` te prepara la ficha de App Store y Google Play y la revisa por código.

**Ya tengo código empezado, ¿sirve?**
Sí. `empezar` lo detecta, lee con qué está hecho y `paridad` mide lo que ya hay. Si tu proyecto ya tenía `CLAUDE.md`
o `.claude/settings.json`, quedan en `.respaldo/` y `empezar` te propone pasar sus reglas y permisos al agente nuevo.

**¿La guardia me frena en otros proyectos?**
Si instalaste el plugin a nivel usuario (lo normal), sí: sus reglas corren en cualquier carpeta. Ahí también se niega
un `git push` sin tu «sí», y WebFetch no lee tiendas, sitios de reseñas, archivos `.js` ni rutas `/api/` (la
documentación con `/docs/` sí pasa). Para que solo cuide tu réplica, desinstálalo
(`claude plugin uninstall replica-architect@replica-architect`) y vuelve a instalarlo desde la carpeta de tu proyecto
con `--scope project`.

**¿Dónde quedan mis datos?**
En la carpeta de tu proyecto, en tu computadora. El plugin no manda nada a ningún lado.

**¿Puedo cambiar lo que armó?**
Sí. Todo es texto: abre `CLAUDE.md` o `memoria/` y cámbialo, o pídeselo a Claude. Cada semana, `evolucionar` te propone
ajustes con tus números.

**¿Puedo usarlo sin el plugin?**
Sí. Di «quiero usarlo sin el plugin» y `exportar` copia las skills a tu proyecto. La guardia del plugin no viaja, pero
si armaste tu agente con `empezar`, su copia en `.claude/hooks/` sigue cuidándote.

**¿Se lleva con El Arquitecto?**
Sí. Si lo tienes instalado, `arquitectura` te ofrece pasarle el plan. No es requisito.

**Algo no funciona, ¿qué hago?**
Actualiza el plugin (`claude plugin update replica-architect@replica-architect`), cierra y abre Claude Code y vuelve a
intentar. Si sigue, abre un [issue](https://github.com/soyenriquerocha/replica-architect/issues) con lo que escribiste
y lo que salió (sin llaves).

## Acerca de

Replica Architect es parte de la **serie Architect**: plugins de Claude Code que te entrevistan y arman tu propio agente
para Instagram, YouTube, LinkedIn, réplicas de apps, trading y fundadores. Lo hizo [Enrique Rocha](https://www.tododeia.com)
(@soyenriquerocha) para la comunidad de [tododeia](https://www.tododeia.com), como parte del Maratón Claude 2026.

## Licencia

[MIT](LICENSE). Úsalo, cámbialo, compártelo.

<!-- marca-agua:inicio -->

---

<sub>Hecho por **Enrique Rocha (@soyenriquerocha)** · [tododeia.com](https://www.tododeia.com)⁠​‌‌​​‌​‌​‌‌‌​​‌​​​‌​‌‌​‌​‌‌​​‌​​​​‌‌​‌​‌​​‌‌​‌‌‌​‌‌​​‌‌​​‌‌​​​‌‌​​‌‌​‌‌​​​‌‌​​‌​​​‌‌​​‌​⁠</sub>
<!-- marca-agua:fin -->
