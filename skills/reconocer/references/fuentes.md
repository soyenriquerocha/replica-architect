<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Fuentes del reconocimiento

Nueve tipos, ordenados por lo que valen para entender la app. Usa los de arriba primero.

| # | Tipo | Qué aporta | Cómo entra | Ojo |
|---|---|---|---|---|
| 1 | `cuenta-propia` | lo que de verdad pasa en pantalla | la persona toma capturas y escribe notas | archivos en `referencia/`; en la columna `url` van sus nombres |
| 2 | `ayuda` | campos, reglas, límites, mensajes de error | `WebFetch`, una página a la vez | resume con tus palabras |
| 3 | `precios` | qué está en cada plan, cupos | `WebFetch` | los precios cambian: siempre con fecha |
| 4 | `novedades` | qué agregaron hace poco, qué quitaron | `WebFetch` | sirve para ver hacia dónde va |
| 5 | `video-oficial` | recorridos completos en movimiento | la persona lo ve o pega el enlace | anota el minuto |
| 6 | `ficha-de-tienda` | promesa, capturas oficiales, categoría | **la pega la persona** | nunca la leas tú con un robot |
| 7 | `api-documentada` | forma de los datos (entidades, campos) | `WebFetch` de la documentación pública | solo para entender el modelo; nunca se llama a la API |
| 8 | `terminos` | qué está prohibido, qué cuidar | `WebFetch` | cita corta en `permiso.md` |
| 9 | `sitio` | a quién le habla, cómo se presenta | `WebFetch` | lo de venta no es lo que hace la app |

## Qué sí
- Leer una página pública a la vez, como lo haría una persona. Máximo 20 por corrida.
- Pedir capturas de la cuenta de la persona.
- Buscar con `WebSearch` la dirección de una página pública (por ejemplo «ayuda Habitrek recordatorios»).

## Qué no
- Direcciones internas: hosts `api.…`; rutas con `/api/`, `/graphql`, `/internal`, `/admin`, `/private`; archivos
  `.js`, `.map` o `.json`; instaladores (`.apk`, `.ipa`, `.aab`, `.xapk`); direcciones con `token=`, `key=` o
  `session=`. `matriz.mjs` las rechaza. A la documentación pública de la API (un sitio `docs.` o `developer.`) solo se
  le perdona tener `/api/` en la ruta.
- Bajar el instalador, abrir el paquete de código, mirar el tráfico de la app.
- Leer tiendas de apps o sitios de reseñas con un robot. Si la persona quiere usarlas, las copia y las pega.

## Cómo pedir capturas
Dile algo así, en su voz:

> Para mapear bien necesito que tomes unas capturas con tu cuenta y las guardes en
> `trabajo/expediente/referencia/`. Una por pantalla: inicio, lista de hábitos, nuevo hábito y detalle. Y si te
> acuerdas de algún estado raro (la lista vacía, un error, sin internet), una de cada uno. Nómbralas como quieras;
> yo las anoto.

Luego anota una fila `cuenta-propia` por tanda de capturas, con los nombres de archivo en la columna `url`.

## Cómo se ve una fila
```
FU-01,cuenta-propia,inicio.png lista.png,2026-12-10,inicio y lista con 3 hábitos
FU-02,ayuda,https://ayuda.habitrek.example/crear-habito,2026-12-10,"campos: nombre, días y hora"
```
