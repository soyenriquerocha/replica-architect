<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Lo que se escribe en el proyecto

## Contenido
- [El árbol](#el-árbol)
- [Cada archivo](#cada-archivo)
- [Respuestas](#respuestas)
- [Qué hace el instalador con lo que ya existe](#qué-hace-el-instalador-con-lo-que-ya-existe)
- [Errores que tumban el agente](#errores-que-tumban-el-agente)

## El árbol
La plantilla está en `plantilla-agente/` del plugin. El instalador la copia al proyecto y rellena los campos
`«CAMPO»` con `.arquitecto/respuestas.json`.
```
CLAUDE.md                          quién es, qué hace, el proyecto, reglas, @memoria/…, qué skills usar (< 200 líneas)
.claude/agents/arquitecto-tecnico.md   arquitectura, esquema y orden de construcción (sin Bash)
.claude/agents/probador.md         corre las pruebas del clon en tu compu (el único con Bash)
.claude/agents/investigador-de-resenas.md   lee reseñas pegadas y propone temas (sin Bash ni web)
.claude/rules/trabajo.md           se carga al tocar trabajo/** (formato del recibo)
.claude/rules/expediente.md        se carga al tocar trabajo/expediente/** (ids, cabeceras, valores)
.claude/rules/codigo.md            se carga al tocar el código del clon («CARPETA_APP»/**)
.claude/settings.json              niega leer .env, pide permiso para subir o instalar, sin bypass; hook de la guardia
.claude/hooks/guardia.mjs          copia de la guardia del plugin, con sus reglas
.claude/hooks/guardia-web.mjs      copia de la guardia de WebFetch (código ajeno, tiendas, reseñas)
.mcp.json                          solo si eligió conectores; llaves como ${VAR}; type explícito
memoria/voz.md marca.md metas.md bitacora.md aprendizajes.md
trabajo/                           cada entrega en trabajo/<AAAA-MM-DD>-<pieza>/ con su recibo.md
trabajo/expediente/                ruta.json, marca.json, funciones.csv, fuentes.csv, referencia/ (capturas, fuera de git)
ESTADO.md                          Estado · Qué se hizo · Qué sigue · Decisiones
env.example                        sin llaves del agente; apunta al .env.example de tu app
.gitignore                         .env y trabajo/expediente/referencia/ fuera de git
```

## Cada archivo
- **`CLAUDE.md`**: lo lee Claude cada vez que se abre la carpeta. Importa con `@memoria/voz.md`, `@memoria/marca.md`,
  `@memoria/metas.md` y `@memoria/aprendizajes.md` (un `@ruta` mete ese archivo entero en el contexto). La bitácora
  **no** se importa: crece cada semana y llenaría el contexto; se lee cuando hace falta.
- **`.claude/agents/`**: tres subagentes con `memory: project` (recuerdan entre sesiones dentro de este proyecto),
  solo las herramientas que necesitan y `model`/`effort` escritos, para que no dependan del valor por defecto. Solo
  `probador` tiene `Bash` (corre las pruebas en tu compu); `investigador-de-resenas` no tiene `Bash` ni web porque una
  reseña es texto de extraños y puede traer órdenes escondidas.
- **`.claude/rules/trabajo.md`**: con `paths: ["trabajo/**"]` en el encabezado, Claude solo lo carga cuando toca un
  archivo de `trabajo/`. Ahí vive el formato del recibo.
- **`.claude/rules/expediente.md`** y **`.claude/rules/codigo.md`**: lo mismo para `trabajo/expediente/**` (los
  archivos vivos que varias skills leen y actualizan) y para el código del clon (solo tokens de diseño, textos
  propios, nada de la original, pruebas solo contra `localhost`).
- **`trabajo/expediente/`**: semillas del expediente. `ruta.json` (en qué etapa va el proyecto), `marca.json` (lo
  propio y lo que hay que evitar de la original, que leen el barrido, la ficha de tienda y la compuerta de subida), y las cabeceras de
  `funciones.csv` y `fuentes.csv`. Se crean solo si faltan, como todo lo de `trabajo/`.
- **`.claude/settings.json`**: registra la copia de la guardia (un programa que revisa cada acción antes de que
  pase) para que la carpeta siga protegida aunque se use sin el plugin; correr dos guardias no hace daño. Pone valores
  sanos: modo normal, el modo «saltarse permisos» apagado, `.env` negado, permiso explícito para `git push`, `curl`,
  `npm install` y los comandos que suben a la nube (Vercel, Railway, Supabase, EAS). Solo permite sin preguntar
  comandos angostos de tu compu (`npm run dev`, `npm run build`, `npm run lint`, `npx playwright test`, `git status`,
  `git diff`). Nunca `allow` amplios (`Bash(*)`, `Write(*)`, `mcp__*`) ni `bypassPermissions`.
- **`.mcp.json`**: solo si eligió conectores. Ver [conectores.md](conectores.md).
- **`memoria/`**: la memoria del agente. `voz` (cómo suena), `marca` (qué es el negocio), `metas` (qué empuja y cómo
  se mide), `bitacora` (qué se hizo y cómo le fue), `aprendizajes` (lo que ya sabemos, con evidencia).
- **`trabajo/`**: las entregas. Empieza vacío (`.gitkeep` es un archivo vacío para que git guarde la carpeta).
- **`ESTADO.md`**: dónde va el proyecto. El instalador le agrega una línea cada vez que corre.
- **`env.example`**: la lista de llaves del agente sin valores. Ningún conector recomendado usa llave (todos entran
  con inicio de sesión), así que solo avisa que las llaves de la app van en `«CARPETA_APP»/.env`.

## Respuestas
`.arquitecto/respuestas.json` es un objeto JSON. Cada clave en MAYÚSCULAS rellena su `«CAMPO»`. Texto, número o
sí/no se pegan tal cual; una lista se escribe como renglones «- …». `FECHA` la pone el instalador (hoy). La clave
`mcpServers` (en minúsculas) es opcional y escribe `.mcp.json`.

```json
{
  "NOMBRE": "Sofía",
  "NEGOCIO": "Proyecto personal de Sofía",
  "NOMBRE_AGENTE": "Agente de réplicas de Sofía",
  "IDIOMA": "español",
  "TRATO": "tú",
  "OBJETIVO": "Construir con Sofía su propia versión de crear hábitos, marcarlos cada día y ver la racha de Habitrek, con marca propia, hasta publicarla.",
  "PUBLICO": "Estudiantes universitarios que quieren constancia sin una app complicada.",
  "OFERTA": "Una app web de hábitos, sencilla y en español (supuesto).",
  "MARCA_FRASE": "Tus hábitos, sin ruido.",
  "DIFERENCIA": "Por definir con reseñas reales (supuesto).",
  "MARCA_NO": "No es Habitrek ni se presenta como ella; no usa su nombre, logo, textos ni colores.",
  "VOZ_TONO": "Relajada y clara, como una compañera de clase.",
  "VOZ_SI": ["«va»", "frases de una línea"],
  "VOZ_NO": ["«¡Revoluciona tu vida!»", "promesas de cambiar tu vida en 21 días"],
  "VOZ_EJEMPLOS": ["[FALTA: 2 o 3 textos de Sofía que le gusten]"],
  "REGLAS": ["Cada pantalla se cierra con sus capturas y su prueba antes de pasar a la siguiente."],
  "NO_HACER": ["Prometer resultados garantizados.", "Usar el nombre, el logo o los textos de Habitrek."],
  "METAS": ["Reconocimiento aprobado.", "Primer recorrido completo funcionando en tu compu.", "Todas las funciones vitales completas.", "Veredicto para-lanzar.", "Primera persona real usándolo."],
  "METRICA_PRINCIPAL": "paridad de tu tajada (%)",
  "FRECUENCIA": "cada semana",
  "FUENTE_METRICAS": "el script de paridad del plugin (trabajo/expediente/paridad/historial.csv)",
  "PUNTO_DE_PARTIDA": "0 % (todavía no hay nada construido)",
  "CONECTORES": "Ninguno por ahora. Los conectores se ofrecen al llegar a backend y despliegue, en solo lectura.",
  "PRIMERA_PIEZA": "el reconocimiento de Habitrek: mapa de pantallas y matriz de funciones",
  "APP_ORIGINAL": "Habitrek",
  "URL_ORIGINAL": "https://habitrek.example",
  "DOMINIO_ORIGINAL": "habitrek.example",
  "TAJADA": "crear hábitos, marcarlos cada día y ver la racha",
  "NOMBRE_CLON": "Tilde",
  "PLATAFORMA": "web",
  "PERFIL_STACK": "web-rapida",
  "CARPETA_APP": "clon",
  "ACCESO_ORIGINAL": "cuenta gratis",
  "PAIS": "México",
  "PAGOS": "ninguno por ahora",
  "MONEDA": "MXN",
  "OFICINA_MARCA": "IMPI (Marcia)",
  "NIVEL": "nunca programé"
}
```
Los últimos 14 campos son los de réplicas (ver la tabla de [entrevista.md](entrevista.md#de-respuesta-a-campo)).
`CARPETA_APP` se usa como ruta en `.claude/rules/codigo.md`: escribe solo el nombre de la carpeta (`clon`, `app`) o
`.` si el código vive en la raíz. Con `.`, agrega `"CARPETAS_CODIGO": ["src", "app"]` (las carpetas reales); el
instalador las usa en lugar de `./**` y se niega sin ellas.

Si en el plan sale como faltante un campo que no está en la tabla de
[entrevista.md](entrevista.md#de-respuesta-a-campo), la plantilla del plugin quedó a medias: no lo inventes, avísalo
como error del plugin.

## Qué hace el instalador con lo que ya existe
| Caso | Qué hace |
|---|---|
| El archivo no existe | Lo crea |
| Existe y es igual | Nada |
| Existe en `memoria/` o `trabajo/` | **Nada, nunca.** Es de la persona |
| `.gitignore` o `env.example` en la raíz | Agrega solo los renglones que faltan |
| `ESTADO.md` | Lo crea, o le agrega una línea en «Qué se hizo» |
| `.mcp.json` existente | Junta los servidores; los del mismo nombre se reemplazan (con copia) |
| Cualquier otro distinto | Lo pisa, con copia antes en `.respaldo/<fecha-hora>/` |

Se niega si el destino es el plugin, `~`, `~/.claude`, la raíz del disco, hay enlaces simbólicos en el camino, las
respuestas traen algo que parece una llave, o (con `--si`) falta un campo.

## Errores que tumban el agente
Lo mismo que revisa el `revisor`:
1. `CLAUDE.md` de 200 líneas o más, o con un `«CAMPO»` sin rellenar.
2. Un `@memoria/…` que apunta a un archivo que no existe.
3. `settings.json` con `bypassPermissions`, `allow` amplios o sin negar `.env`.
4. `.mcp.json` con una llave escrita en vez de `${VAR}`, o un servidor sin `type`.
5. Falta alguno de los cinco archivos de `memoria/`.
6. Reglas que contradicen la entrevista (por ejemplo, de usted cuando pidió de tú).
