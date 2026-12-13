<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Riesgos silenciosos

Fallas que no salen en la demo y aparecen cuando hay gente real. Están ordenadas por el daño que hacen, de mayor a
menor: primero lo que expone a otra persona o le cobra mal, al final lo que solo molesta. Escribe una línea por cada
una en `arquitectura.md`: «aplica: cómo se resuelve» o «no aplica: por qué».

| # | Riesgo | Pregunta de control |
|---|---|---|
| 1 | Ver lo de otra persona | Si alguien cambia un número en la dirección o en una llamada, ¿puede leer o tocar datos que no son suyos? |
| 2 | Cobros que se duplican o se pierden | Si el aviso del proveedor de pagos llega dos veces, tarde o nunca, ¿el estado del plan queda bien? |
| 3 | Irse de verdad | Si alguien borra su cuenta, ¿se va todo lo suyo? ¿Puede llevarse sus datos antes? |
| 4 | Lo que sube la gente | Fotos o archivos: ¿hay tope de tamaño y de tipo, y qué pasa si suben algo que no es suyo? |
| 5 | La fecha depende de dónde vives | Rachas, recordatorios y «hoy»: ¿se calculan en la zona de la persona, también el día que allá cambia la hora? |
| 6 | Mensajes que no llegan | Correos y avisos al celular: ¿salen de un dominio verificado y te enteras cuando rebotan? |
| 7 | Un proveedor se cae | Si la base, los pagos o el correo no responden, ¿qué ve la persona y se pierde algo? |
| 8 | Dinero local | ¿En qué moneda cobras, cómo van los impuestos y hace falta factura del país? |
| 9 | El costo al crecer | ¿Cuánto cuesta cada proveedor al mes con 10, 100 y 1000 personas? (precio con fuente o `[FALTA]`) |

## Cómo resolver los más comunes
- **1:** cada fila con su dueño y permisos por fila en la base (no solo un filtro en la pantalla); pruébalo con una
  segunda cuenta.
- **2:** guarda el id de cada aviso del proveedor y procésalo una sola vez; el estado del plan vive en tu base, no en
  la pantalla.
- **3:** una función de borrado que se lleva todo lo de esa persona; esto no es asesoría legal: para la ley de datos
  del país, que lo confirme alguien de allá.
- **5:** guarda en UTC con `timestamptz` y muestra en la zona de la persona; las fechas de «un día» (la racha) se
  calculan en su zona.
- **9:** la tabla de `costos.md` con la página oficial de precios y la fecha; si no la tienes, `[FALTA]`.
