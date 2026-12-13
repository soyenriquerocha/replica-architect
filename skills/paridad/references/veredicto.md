<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Cómo se calcula el veredicto

Todos los números de aquí son **de arranque**: sirven para empezar. Si con tus datos alguno no cuadra, la skill
`evolucionar` puede proponerte moverlo (con tu «sí»).

## Peso de cada función (columna `nivel`)

| Nivel | Peso | Por qué |
|---|---|---|
| `vital` | 5 | Una vital pesa lo mismo que una esperada más una cómoda: si falta, no la tapa una sola cosa menor. |
| `esperada` | 3 | La gente la da por hecha; sin ella se va, aunque no sea el centro. |
| `comoda` | 2 | Se agradece, pero se vive sin ella. |
| `detalle` | 1 | Cuenta, pero casi no mueve el número. |
| `fuera` | no cuenta | Lo que no se puede o no se quiere rehacer, con su motivo. |

Las filas con `en_original=no` son **mejoras propias**: no entran a la paridad (la original no las tiene) y se
reportan aparte como «hechas de total».

## Avance de cada estado (columna `en_clon`)

| Estado | Avance | Por qué |
|---|---|---|
| `falta` | 0 | No existe. |
| `maqueta` | 0.3 | Se ve, pero no hace nada: menos de la mitad. |
| `funciona` | 0.7 | El camino feliz anda; faltan los estados raros (vacío, error, sin permiso, sin red). |
| `completa` | 1 | Todo, con un caso de prueba que lo demuestra. Sin `prueba`, cuenta como `funciona`. |

`paridad = suma(peso × avance) / suma(peso) × 100`, global y por zona.

## Los tres veredictos

| Veredicto | Cuándo |
|---|---|
| `en-obra` | Alguna vital en `falta` o `maqueta`, o un fallo `bloquea` abierto, o paridad menor a 70. |
| `para-probar-con-gente` | Todas las vitales en `funciona` o más, paridad de 70 o más, ningún `bloquea`. |
| `para-lanzar` | Todas las vitales `completa`, paridad de 85 o más, ningún `bloquea` ni `grave` y, si se midió, estructura mediana de 55 o más. |

- **70**: es lo que da una tajada con las vitales funcionando y lo esperado a medias. Con menos, quien la prueba topa
  huecos antes de terminar un recorrido.
- **85**: deja fuera solo detalles y alguna cómoda. Pedir 100 retrasa el lanzamiento por cosas que nadie nota.
- **55 de estructura**: debajo, `estructura.mjs` dice «estructura distinta»: la gente no encuentra las cosas donde
  las espera.

Etiqueta extra **`con-ventaja`**: `para-lanzar` más 2 o más mejoras propias `completa` que salieron de la skill
`oportunidad` (`origen=oportunidad`). Con una sola es una ocurrencia; con dos ya hay una razón para cambiarse.

## Faltantes

Se ordenan por peso (mayor primero), luego por avance (menor primero) y luego por zona. Los 5 primeros van al
informe con la skill que los resuelve.

## Fallos

Si existe `pruebas/fallos.csv`, se cuentan los `abierto` por gravedad (`bloquea`, `grave`, `molesta`; ver la skill
`pruebas`). Un `arreglado` o `descartado` no cuenta.
