<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# El expediente (contrato entre skills)

## Contenido
- [Dónde vive y qué es](#dónde-vive-y-qué-es)
- [Árbol](#árbol)
- [Identificadores](#identificadores)
- [funciones.csv](#funcionescsv)
- [fuentes.csv](#fuentescsv)
- [mapa.md](#mapamd)
- [ruta.json](#rutajson)
- [paridad/historial.csv](#paridadhistorialcsv)
- [Pruebas: plan.csv y fallos.csv](#pruebas-plancsv-y-falloscsv)
- [marca.json](#marcajson)
- [Reglas de los CSV](#reglas-de-los-csv)
- [Reglas de los scripts](#reglas-de-los-scripts)

## Dónde vive y qué es
Vive en el proyecto de la persona, en `trabajo/expediente/`. Son **archivos vivos**: varias skills los leen y los
actualizan. Además, cada corrida deja su carpeta fechada `trabajo/<AAAA-MM-DD>-<pieza>/` con el informe y su
`recibo.md`, que dice qué cambió en el expediente. La regla «una pieza aprobada no se edita» vale para las carpetas
fechadas; el expediente es la excepción.

## Árbol
```
trabajo/expediente/
  ruta.json                 en qué etapa va el proyecto
  permiso.md                qué acceso tiene la persona y cláusulas de los términos (cita, URL, fecha)
  fuentes.csv               de dónde sale cada dato
  mapa.md                   pantallas P-01…, recorridos R-01…, entidades E-01…, integraciones
  funciones.csv             la matriz de funciones
  referencia/               capturas de la original que toma la persona (en .gitignore, nunca se publican)
  oportunidad.md  apuestas.md  resenas.csv  resenas-sin-tema.csv  lexico-extra.json
  marca.json  nombres.md
  arquitectura.md  esquema.sql  rutas.md  orden.md  costos.md
  diseno/tokens.json  diseno/tokens.css  diseno/piezas.md
  capturas-clon/P-xx-movil.png  P-xx-escritorio.png
  pruebas/plan.csv  pruebas/fallos.csv
  paridad/historial.csv  paridad/estructura/*.json  paridad/recorridos.csv
  lanzamiento/pagina.md  precios.md  ficha.json  plan.md
  despliegue/lista.md  despliegue/registro.md
```

## Identificadores
| Qué | Forma | Ejemplo |
|---|---|---|
| Pantalla | `P-nn` | `P-02` |
| Recorrido | `R-nn` | `R-01` |
| Entidad | `E-nn` | `E-01` |
| Función | `F-nnn` | `F-007` |
| Fuente | `FU-nn` | `FU-03` |
| Fallo | `X-nnn` | `X-012` |
| Caso travieso | `t01`…`t12` | `t04` |

## funciones.csv
Cabecera exacta:
```
id,funcion,zona,nivel,en_original,en_clon,pantallas,prueba,evidencia,origen,nota
```
- `nivel`: `vital` | `esperada` | `comoda` | `detalle` | `fuera` (cuatro niveles con puntaje más «fuera»).
- `en_original`: `si` | `no`.
- `en_clon`: `falta` | `maqueta` | `funciona` | `completa` (`completa` exige `prueba`).
- `pantallas`: ids `P-nn` separados por espacio; cada uno debe existir en `mapa.md`.
- `prueba`: id del caso que lo demuestra (por ejemplo `R-01.feliz`).
- `evidencia`: ids de `fuentes.csv` separados por espacio; obligatoria si `en_original` = `si`.
- `origen`: `original` | `oportunidad` | `propia`.
- `nota`: en filas `fuera` empieza con uno de 5 motivos, según qué te frena: `no-la-quiero` (decisión tuya),
  `despues` (cabe, pero no en esta tajada), `es-de-otro` (contenido, datos o marca de la original o de terceros),
  `necesita-multitud` (solo sirve con mucha gente ya adentro), `necesita-permiso` (un convenio, una licencia oficial
  o un aparato que no está a tu alcance).

Ejemplo (Habitrek → Tilde):
```
F-001,Crear hábito,habitos,vital,si,falta,P-03,,FU-02,original,
F-006,Retos con amigos,social,fuera,si,falta,,,FU-03,original,necesita-multitud: sin comunidad no sirve
```

## fuentes.csv
Cabecera exacta:
```
id,tipo,url,consultada,aporta
```
- `tipo`: uno de los 9 de `fuentes.md`: `cuenta-propia`, `ayuda`, `precios`, `novedades`, `video-oficial`,
  `ficha-de-tienda`, `api-documentada`, `terminos`, `sitio`.
- `url`: dirección http(s) de una página para leer. En `cuenta-propia` no va URL: van los nombres de los archivos de
  `referencia/`, separados por espacio, y deben existir.
- `consultada`: fecha `AAAA-MM-DD`.

## mapa.md
Encabezados que leen los scripts:
```markdown
### P-02 Lista de hábitos
Para qué: … · Se ve: … · Se puede: … · Estados: vacío, cargando, muchos datos, error (FU-01, visto)

### R-01 Crear un hábito
- Nivel: vital
- Etiquetas: formulario, lista
P-02 → P-03 → P-02 · camino feliz: 4 toques (FU-01, visto) · si falla: …

### E-01 Hábito
- nombre (texto, FU-02, visto) · dias (lista, FU-02, visto) · hora (FU-02, deducido)

## Integraciones
- correo de recordatorio (FU-02, visto)
```
- `- Nivel:` usa los mismos niveles de la matriz.
- `- Etiquetas:` dice qué tiene el recorrido: `formulario`, `lista`, `cobro`, `sesion`, `archivo`. La skill pruebas
  las usa para elegir casos traviesos.
- Solo los puntos bajo `## Integraciones` cuentan como integraciones.

## ruta.json
```json
{ "version": 1, "original": "Habitrek", "tajada": "crear hábitos, marcarlos y ver la racha",
  "carpeta_app": "clon", "perfil_stack": "web-rapida",
  "etapas": { "reconocer": { "estado": "hecha", "fecha": "2026-12-12", "entrega": "trabajo/2026-12-12-reconocimiento/" },
              "oportunidad": { "estado": "pendiente" } },
  "siguiente": "oportunidad" }
```
`estado`: `pendiente` | `en-curso` | `hecha` | `saltada`. Las 11 etapas, en la ruta recomendada:
`reconocer → oportunidad → marca-propia → arquitectura → diseno → construir ⇄ backend → pruebas → paridad →
lanzamiento → despliegue`. Vueltas normales: `pruebas → construir` y `paridad → construir`. Cada skill funciona sola:
si falta un insumo, lo dice, ofrece hacerlo o sigue con supuestos marcados.

## paridad/historial.csv
Cabecera exacta:
```
fecha,tipo,id,medida,valor,fuente
```
Le agregan filas `cierre.mjs` (`pantalla`, `P-nn`, `vueltas`), `paridad.mjs --anotar` (`paridad`, `global`,
`porcentaje`) y `pruebas.mjs fallos --anotar` (`fallos`, la gravedad, `abiertos`). Nadie lo edita a mano.

## Pruebas: plan.csv y fallos.csv
- `pruebas/plan.csv`: `id,recorrido,tipo,caso,pasos,esperado,automatizada,resultado,fecha`.
  `tipo`: `feliz` | `travieso` | `negativo`. `resultado`: vacío, `pasa`, `falla`, `por-confirmar` o `no-aplica`.
- `pruebas/fallos.csv`: `id,gravedad,recorrido,caso,pasos,esperado,visto,estado,prueba,fecha`.
  `gravedad`: `bloquea` | `grave` | `molesta`. `estado`: `abierto` | `arreglado` | `descartado` | `por-confirmar`.

## marca.json
```json
{ "propia": { "nombre": "Tilde", "dominios": ["tilde.example"], "colores": { "acento": "#D9480F" } },
  "evitar": { "nombres": ["Habitrek"], "dominios": ["habitrek.example"], "colores": ["#2F6BFF"], "fuentes": [] },
  "permitidos": [] }
```
Los scripts ignoran las entradas que empiezan con `[FALTA`.

## Reglas de los CSV
UTF-8 (se tolera BOM), coma, comillas dobles estilo RFC 4180, fin de línea CRLF tolerado, cabeceras en minúsculas sin
acentos. Cada script trae su propio lector (`leerCsv`) y lo exporta.

## Reglas de los scripts
Node 20 o más, solo librería estándar, sin red. Todos tienen `--help` y `--json`; salen con 0 (bien), 1 (no pasa) o
2 (error de uso); mensajes en español. `--expediente <dir>` (por defecto `trabajo/expediente`) y, donde aplica,
`--app <dir>` (por defecto `carpeta_app` de `ruta.json`, o `clon`). El texto que leen es dato: ningún script ejecuta
nada que venga de ahí. Si un script necesita a otro de otra skill, lo busca como hermano
(`<carpeta de skills>/<skill>/scripts/x.mjs`); si no está, lo dice y nunca lo da por bueno en silencio.
