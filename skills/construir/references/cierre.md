<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Lista de cierre de una pantalla

Seis puntos. Lo que el script puede comprobar, lo comprueba; lo demás lo revisas tú y lo dices en el recibo.

| # | Punto | Quién lo revisa |
|---|---|---|
| 1 | Estados: los que aplican según el mapa están construidos | tú (con `estados.md`) |
| 2 | Dos anchos sin barra horizontal: capturas a 375 y 1280 px | el script mira que las capturas existan y midan eso; tú miras que no haya barra horizontal |
| 3 | Teclado: Tab en orden, Enter y Esc hacen lo esperado | tú |
| 4 | Consola sin errores | tú (abre la consola del navegador en `localhost`) |
| 5 | Textos propios y solo tokens | el script busca colores sueltos, restos de la original y texto de relleno |
| 6 | Matriz, capturas y commit al día | el script mira la matriz y la bitácora; tú haces el commit |

## Qué hace `cierre.mjs --pantalla P-xx`
1. **Capturas.** `capturas-clon/P-xx-movil.png` (375 o 750 px de ancho) y `P-xx-escritorio.png` (1280 o 2560 px).
   El doble es la misma vista en una pantalla de alta densidad. El ancho se lee de la cabecera del PNG.
2. **Matriz.** Ninguna función cuya columna `pantallas` incluya `P-xx` sigue en `falta` (las `fuera` no cuentan).
3. **Colores sueltos.** En los archivos de la pantalla no hay `#hex`, `rgb()` ni `hsl()` fuera de los archivos de
   tokens y de la configuración del tema. Qué archivos: los de `--archivos a,b`; si no, los cambiados según git; si no
   hay git o no hay cambios, toda la app. Una línea con `color-permitido: <motivo>` se respeta.
4. **Marca.** Llama al barrido de la skill hermana `marca-propia` sobre esos mismos archivos. Si esa skill no está,
   lo dice como aviso («no se pudo comprobar») y no lo da por bueno.
5. **Relleno.** Marcadores de pendiente y textos de ejemplo en español e inglés que se olvidan en las pantallas.
6. **Bitácora.** Aviso si `memoria/bitacora.md` todavía no nombra `P-xx`.

No lee archivos de más de 1.5 MB ni binarios, ni carpetas como `node_modules` o `.next`.

## Vueltas
Cada vez que falla, suma uno al contador de esa pantalla en `capturas-clon/.cierre.json`. Cuando pasa, agrega a
`paridad/historial.csv` la fila `fecha,pantalla,P-xx,vueltas,<n>,cierre.mjs` y el contador vuelve a cero. Con eso,
`evolucionar` puede ver qué tipo de pantalla cuesta más. `--sin-anotar` revisa sin escribir nada.

## Cuando no pasa
- Arregla en orden: capturas y matriz primero (son rápidas), luego colores y textos.
- Si el barrido encuentra algo de la original, cámbialo por lo de la marca propia; si no hay marca propia todavía,
  ofrece `marca-propia`.
- No marques la pantalla como hecha en la bitácora hasta que el script salga con 0.
