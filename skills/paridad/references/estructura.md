<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Cómo mide `estructura.mjs`

Compara **dónde hay algo** en dos capturas. No compara colores, letras ni textos, porque tu marca los cambia a
propósito. Lo que importa es que la lista esté donde la gente espera la lista y el botón donde espera el botón.

## Antes de medir: capturas comparables

- Mismo tamaño de pantalla en las dos (por ejemplo 390 px de ancho en celular o 1280 px en escritorio).
- Mismo estado: las dos con datos parecidos (tres hábitos, por ejemplo), o las dos vacías.
- PNG sin entrelazado. Si el script dice «vuelve a guardar la captura sin entrelazado», ábrela y guárdala de nuevo
  como PNG normal.
- Nombres: la de la original en `trabajo/expediente/referencia/P-02.png`; la tuya en
  `trabajo/expediente/capturas-clon/P-02-movil.png` (o `-escritorio`).
- Las capturas de la original las toma la persona con su propia cuenta. Ningún robot entra a la original.

## Qué hace, paso a paso

1. Lee los dos PNG (gris, color, paleta, 8 o 16 bits; lo transparente se pinta sobre blanco). Tope: 40 megapíxeles.
2. Reduce las dos a 320 px de ancho promediando áreas. A ese tamaño las letras se vuelven manchas: tus textos propios
   no restan puntos.
3. Recorta las dos al alto de la más corta y avisa si los altos difieren más de 15 %.
4. El fondo es la mediana del marco exterior de 2 px. Un píxel es «tinta» si se aleja del fondo más de 12 (de 255).
5. Divide en celdas de 16 px. Una celda está ocupada si 10 % o más de sus píxeles son tinta (una línea de 1 px no
   ocupa; un renglón de texto sí).
6. Parecido = celdas ocupadas de un lado que tienen una ocupada del otro a 1 celda o menos, contando en los dos
   sentidos, entre el total de ocupadas.
7. Franjas de 80 px (a 320 de ancho): da las 3 más distintas con su posición («entre 25 % y 40 % del alto»).

## Cómo leer el número

| Parecido | Palabra | Qué hacer |
|---|---|---|
| 80 o más | misma estructura | Nada: la gente se orienta igual. |
| 55 a 79 | estructura parecida | Mira las franjas peores: ¿lo moviste a propósito (una mejora) o se te fue? |
| menos de 55 | estructura distinta | Si no fue una decisión, vuelve a `construir` con el mapa en la mano. |

## Alerta de calco

Si el parecido es de 95 o más **y** la diferencia media de color en las celdas ocupadas es menor a 10 por canal,
sale «demasiado igual». Eso no cambia la salida del script, pero no se celebra: quiere decir que copiaste también los
colores (y quizá el arte). Pasa a la skill `marca-propia`: barrido y paleta propia.

## Opciones útiles

- `--mapa <png>`: dibuja la original aclarada con las celdas que no coinciden en rojo. Guárdalo en la carpeta
  fechada del informe, nunca en la app.
- `--guardar <dir>`: deja `<dir>/<nombre-de-tu-captura>.json`; `paridad.mjs --estructura <dir>` usa la mediana de
  todos (la mediana no se deja arrastrar por una sola pantalla rara).
- `--minimo <n>`: sale con 1 si queda debajo de n.
