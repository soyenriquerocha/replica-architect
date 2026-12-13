<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Ficha de pieza

Una ficha por pieza en `trabajo/expediente/diseno/piezas.md`. Empieza por las que usa la primera entrega de
`orden.md`.

## Antes de las fichas: se conserva / cambia
| Aspecto | Se conserva (estructura) | Cambia (marca propia) |
|---|---|---|
| Densidad | lista compacta, una fila por hábito | — |
| Letra | 7 tamaños, títulos cortos | familia propia con licencia abierta |
| Color | un solo acento sobre fondo claro | el acento y todos los valores |
| Iconos | iconos de línea en la barra inferior | set abierto, anotado con su licencia |

## Plantilla

La ficha empieza por para qué sirve la pieza en tu app, no por cómo se ve. El ejemplo es la fila de hábito de Tilde,
la pieza que más se toca.

```markdown
### Fila de hábito
- Para qué: marcar o desmarcar el día de un hábito sin salir de la lista.
- Base: <biblioteca abierta y accesible> · Licencia: <MIT / Apache-2.0 …>
- Formas: con racha visible · sin racha (hábito nuevo) · pausada (gris, no se puede marcar)
- Medidas: alto mínimo de 48 px (cabe un dedo con margen) y el área tocable abarca la fila entera
- Cómo responde: sin marcar · marcada · guardando (no acepta un segundo toque) · no se pudo guardar (vuelve a sin
  marcar y lo dice) · con el foco del teclado (contorno `--color-foco` bien visible)
- Tokens: `--color-superficie`, `--color-acento`, `--color-texto-suave`, `--radio-chico`, `--espacio-4`, `--movimiento-normal`
- Teclado: Tab llega a la fila, Espacio marca y desmarca
- Lector de pantalla: lee nombre, estado y racha («Leer 10 páginas, marcado hoy, racha de 12 días»)
- Pantallas: P-02
```

## Lista mínima de piezas
Acción principal (botón) · campo de texto (con etiqueta visible, ayuda y error) · casilla o interruptor · tarjeta ·
lista con fila tocable · aviso breve (se va solo, se puede leer con lector de pantalla) · diálogo (Esc lo cierra, el
foco vuelve a donde estaba) · estado vacío (qué es y cuál es el primer paso).

## Revisión rápida de cada ficha
- ¿Dice para qué sirve antes de decir cómo se ve?
- ¿Cubre qué pasa mientras guarda y qué pasa si falla?
- ¿Todos los valores son tokens, ninguno suelto?
- ¿Se puede usar solo con teclado y la oye bien un lector de pantalla?
- ¿Dice en qué pantallas vive?
