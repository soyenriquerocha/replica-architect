<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Los 7 estados de una pantalla

Una pantalla no es solo «con datos». En el mapa, cada pantalla dice cuáles aplican. Construye todos los que apliquen.

| Estado | Qué pasa | Ejemplo en la lista de hábitos de Tilde |
|---|---|---|
| Vacío | todavía no hay nada | «Aún no tienes hábitos. Crea el primero» y un botón que lleva a P-03 |
| Cargando | se está pidiendo la información | filas grises del tamaño real (no una ruedita que salta) |
| Pocos datos | uno o dos elementos | un hábito; la pantalla no se ve rota ni con huecos raros |
| Muchos datos | la lista de 50 filas del «dato largo de la casa» | se desplaza bien, el nombre de 48 caracteres no rompe la fila |
| Error | algo falló | qué pasó en llano, qué puede hacer y un botón para reintentar; no se pierde lo escrito |
| Sin permiso | no le toca ver esto | lo dice sin culpar y ofrece volver o entrar con su cuenta |
| Sin conexión | se fue el internet | aviso visible; lo que marcó se guarda y se manda al volver, o dice claro que no se guardó |

## Cómo probarlos sin backend
- Datos de mentira con la misma forma que los reales, en un archivo marcado para cambiarse.
- Un interruptor de desarrollo (solo en `localhost`) que fuerza cada estado.
- Para «sin conexión», el modo sin red de las herramientas del navegador.

## Qué revisar en cada uno
- ¿Se entiende qué pasa sin leer un manual?
- ¿Hay un siguiente paso claro?
- ¿Se puede llegar a todo con el teclado?
- ¿El texto es propio y en la voz de `memoria/voz.md`?
