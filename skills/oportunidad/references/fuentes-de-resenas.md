<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# De dónde sacar reseñas (a mano)

Las reseñas siempre las junta la persona: las copia y las pega, o usa la exportación que el propio sitio ofrece. Ni
Claude ni ningún script entra a esos sitios a bajarlas.

## Lo que NO se hace

- Nada de navegadores automáticos, extensiones que «bajan todo», ni scripts sobre tiendas, directorios o foros.
- Nada de entrar a la cuenta de otra persona ni a paneles privados de la original.
- Nada de usar estas reseñas como testimonios de tu app.

## Cómo pasarlas al archivo

`trabajo/expediente/resenas.csv`, cabecera exacta:

```text
fuente,enlace,fecha,estrellas,texto
tienda-ios,https://ejemplo.example/resena/1,2026-11-03,2,"Se traba cuando marco dos hábitos seguidos."
foro,https://foro.example/hilo/88,2026-10-20,,"Ojalá tuviera recordatorios por día de la semana."
```

- `fuente`: un nombre corto y constante por sitio (`tienda-ios`, `tienda-android`, `directorio`, `foro`).
- `enlace`: la dirección de la reseña o del hilo. Sin enlace, la fila no cuenta.
- `fecha`: `AAAA-MM-DD`. Si el sitio dice «hace 3 meses», calcula la fecha aproximada y dilo en el recibo.
- `estrellas`: de 1 a 5; vacío si el sitio no tiene (foros).
- `texto`: tal cual, sin corregir ortografía ni recortar. Si trae comas o saltos de línea, va entre comillas.

## Por tipo de sitio

| Tipo | Cómo se junta | Ojo con |
|---|---|---|
| Tienda de apps (celular) | La persona abre la ficha en su navegador o su teléfono, copia reseñas y las pega en el chat. | Las tiendas muestran las más útiles o las más nuevas: pide de las dos. |
| Directorio de software | Copiar y pegar desde la página de reseñas; algunos ofrecen exportar a CSV con cuenta. | Suelen ser reseñas largas: no recortes, el script corta las citas. |
| Foros y comunidades | Buscar «<nombre de la original> alternativa», «me cambié de…» y pegar los comentarios con su enlace. | Sin estrellas: pesan 0.5. Revisa que hablen de la original y no de otra app. |
| Tu propio buzón | Si ya tienes gente esperando, sus quejas de la original también valen (con su permiso). | El enlace puede ser una referencia interna (`correo-2026-11-03`). |

## Cuántas

- Menos de 25 útiles: **pistas**. Sirven para hacer preguntas, no para decidir.
- 25 a 59: confianza **baja**.
- 60 o más de 2 fuentes: **media**. Es la meta de esta skill.
- 150 o más de 3 fuentes: **alta**.
