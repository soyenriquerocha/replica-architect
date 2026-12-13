<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Gravedad de un fallo

Tres niveles. Ante la duda entre dos, elige el más alto y explica por qué.

| Gravedad | Cuándo | Ejemplos en Tilde | Qué pasa |
|---|---|---|---|
| `bloquea` | se pierde o se filtra información, se cobra mal, o un recorrido vital no se puede terminar | la cuenta B ve los hábitos de A · el pago se cobra dos veces · no se puede crear un hábito | no se entrega nada hasta arreglarlo |
| `grave` | algo vital o esperado está roto, con o sin rodeo | la racha cuenta mal los días en otra zona horaria · el botón guardar no responde con el teclado | se arregla antes de enseñarlo a otras personas |
| `molesta` | se ve mal o falla algo cómodo o de detalle | el nombre largo se corta feo · el tema oscuro tiene un borde claro | se anota y se arregla cuando toque |

## Cómo se escribe un fallo (fallos.csv)
Cabecera: `id,gravedad,recorrido,caso,pasos,esperado,visto,estado,prueba,fecha`

```
X-004,grave,R-01,R-01.t03,"1. Abre Nuevo hábito 2. Escribe 29/02 en la fecha 3. Guarda",acepta la fecha o explica por qué no,la página se queda en blanco,abierto,,2026-12-12
```
- **pasos:** numerados, tan claros que otra persona lo repite sin preguntarte.
- **esperado** y **visto:** qué debía pasar y qué pasó, cada uno en una frase.
- **estado:** `abierto`, `arreglado` (con el id de la prueba que lo demuestra en `prueba`), `descartado` (con el
  motivo en el informe) o `por-confirmar` (pasó una vez y no se pudo repetir).
- **prueba:** la prueba automática o el caso del plan que ahora pasa.

## Antes de anotarlo
1. Repítelo dos veces desde cero (sesión nueva, datos limpios).
2. Si solo pasó una vez, va como `por-confirmar` y se intenta otra vez en la siguiente corrida.
3. Si es un problema de la original (no de la réplica), no es un fallo: anótalo en el informe como dato para
   `oportunidad`.
