<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# tokens.json

## Contenido
- [Forma](#forma)
- [Ejemplo: Tilde](#ejemplo-tilde)
- [Qué revisa tokens.mjs](#qué-revisa-tokensmjs)
- [Cuando un par no pasa](#cuando-un-par-no-pasa)

## Forma
| Clave | Qué lleva |
|---|---|
| `colores.<tema>` | los 12 roles: `fondo`, `superficie`, `superficie-alta`, `borde`, `texto`, `texto-suave`, `acento`, `sobre-acento`, `exito`, `aviso`, `peligro`, `foco`. Tema `claro` obligatorio; `oscuro` si aplica. Solo `#rgb` o `#rrggbb` (sin transparencia). |
| `pares` | pares extra a revisar: `{ "texto": rol, "fondo": rol, "uso": "normal" \| "grande" \| "pieza" }`. Los cinco obligatorios se revisan siempre. |
| `tipo` | `familia` (con su licencia abierta en `licencia`), `base` (16), `razon` (1.2), `pasos` (los siete tamaños), `campos` (16 o más). |
| `espacio` | lista en px, múltiplos de 4. En el ejemplo, de 4 en 4 hasta 20 (los espacios chicos se notan) y luego saltos más grandes (entre bloques, la diferencia de 4 px ya no se ve). |
| `radio` | tres esquinas con nombre. |
| `sombra` | dos sombras con nombre. |
| `movimiento` | `rapido`, `normal`, `lento` en milisegundos. |

`uso`: `normal` para texto de lectura; `grande` para 24 px o más (o 18.66 px en negrita); `pieza` para bordes de
campos, iconos que se tocan y el anillo de foco.

## Ejemplo: Tilde
La marca propia de Tilde tiene acento `#D9480F`. Con texto blanco encima da 4.30:1 y no llega a 4.5:1, así que para
botones se usa un tono un poco más oscuro de la misma familia, `#C2410C` (5.18:1). Así se decide: con el número del
script, no a ojo.

```json
{
  "colores": {
    "claro": {
      "fondo": "#FFFBF5", "superficie": "#FFFFFF", "superficie-alta": "#F5EFE6", "borde": "#D6CFC4",
      "texto": "#1F1A14", "texto-suave": "#5C5248", "acento": "#C2410C", "sobre-acento": "#FFFFFF",
      "exito": "#2B8A3E", "aviso": "#B35C00", "peligro": "#C92A2A", "foco": "#C2410C"
    },
    "oscuro": {
      "fondo": "#171310", "superficie": "#211C18", "superficie-alta": "#2C2621", "borde": "#4A413A",
      "texto": "#F5EFE6", "texto-suave": "#C9BFB3", "acento": "#FF8A4C", "sobre-acento": "#1A0E07",
      "exito": "#69DB7C", "aviso": "#FFC078", "peligro": "#FF8787", "foco": "#FF8A4C"
    }
  },
  "pares": [ { "texto": "peligro", "fondo": "fondo", "uso": "normal" } ],
  "tipo": { "familia": "Atkinson Hyperlegible, sans-serif", "licencia": "OFL", "base": 16, "razon": 1.2,
            "pasos": [13, 16, 19, 23, 28, 33, 40], "campos": 16 },
  "espacio": [4, 8, 12, 16, 20, 28, 40, 56],
  "radio": { "chico": 4, "medio": 12, "grande": 20 },
  "sombra": { "baja": "0 1px 2px rgb(0 0 0 / 0.08)", "alta": "0 8px 24px rgb(0 0 0 / 0.12)" },
  "movimiento": { "rapido": 150, "normal": 250, "lento": 400 }
}
```

## Qué revisa tokens.mjs
1. Los 12 roles existen en cada tema y son colores sólidos válidos.
2. Contraste de cada par con la fórmula de luminancia de WCAG 2.2. Mínimos del estándar en AA: 4.5:1 texto normal,
   3:1 texto grande (criterio 1.4.3), 3:1 piezas y foco (criterio 1.4.11). Con `--nivel aaa`: 7:1 y 4.5:1.
3. Distancia de tono: el `acento` de cada tema a 45° o más de cada color de `marca.json` → `evitar.colores` (o de
   `--lejos-de`). Dos colores casi grises no cuentan.
4. La escala: `pasos` debe ser base × razón elevada de −1 a 5, redondeado. Ningún tamaño menor a 12 px; `campos` de
   16 o más.
5. Espacios múltiplos de 4.

## Cuando un par no pasa
- `tokens.mjs revisar --arreglar` mueve solo la luminosidad del color de texto, de 1 % en 1 %, y propone el más
  cercano que pasa. No cambia el tono: sigue siendo de la misma familia.
- Enseña el antes y el después. Con el «sí», `--arreglar --escribir` lo guarda; corre `revisar` otra vez.
- Si el que falla es el acento de marca, no lo cambies en `marca.json` sin pasar por `marca-propia`.
