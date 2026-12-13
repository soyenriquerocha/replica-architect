<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Apuestas y tarjeta de ventaja

## Cómo se elige

`puntaje = peso del tema × número de fuentes / esfuerzo`

- **Peso del tema**: el que da `resenas.mjs analizar`.
- **Número de fuentes**: cuántos sitios distintos se quejan de lo mismo (una queja que aparece en tres lugares no es
  una rabieta de un día).
- **Esfuerzo**: un tamaño por piezas que toca, no un plazo. 1 chico (una pantalla o una regla), 2 mediano (varias
  pantallas o una tabla nueva), 4 grande (una integración o un recorrido nuevo). Lo grande vale el doble de lo
  mediano, no el triple, porque casi siempre se puede partir. Nunca lo escribas como horas, días ni semanas: nadie
  lo midió.
- Un tema marcado «con poca evidencia» puede entrar, pero se dice en la apuesta.

Quédate con 3 a 6. Más de 6 es una lista de deseos, no un plan.

## Plantilla de apuesta (`trabajo/expediente/apuestas.md`)

```markdown
### A-01 · Racha que perdona un día flojo
- Qué duele: «Perdí mi racha de 80 días por un día que me enfermé.» · 1 estrella · 2026-10-12 · [tienda-ios](https://…)
- Tema y peso: perdida-de-datos · 6.4 · 3 fuentes
- Qué hará tu versión: un día de gracia por semana, visible en la racha.
- Tamaño: chico (1)
- Puntaje: 6.4 × 3 / 1 = 19.2
- Quién la hace: construir (pantalla P-03) y backend (regla de racha)
- Cómo se demuestra: R-02.t05 (marcar, saltar un día, volver: la racha sigue)
```

## Tarjeta de ventaja (`trabajo/expediente/oportunidad.md`)

Tres renglones. La usa `lanzamiento` como promesa de la página.

```markdown
Dolor: «Perdí mi racha de 80 días por un día que me enfermé.» ([tienda-ios](https://…))
Promesa: En Tilde un día flojo a la semana no rompe tu racha.
Prueba: R-02 (marcar, saltar un día, volver)
```

Reglas de la tarjeta:
- La promesa se puede comprobar en la app; nada de «la mejor» ni «la más fácil».
- La prueba es un recorrido real del mapa, con su caso en el plan de pruebas.
- Se ofrecen dos candidatas y se recomienda una, diciendo por qué (más peso, más fuentes o menos esfuerzo).
