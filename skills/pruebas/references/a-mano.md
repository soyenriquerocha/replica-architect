<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Prueba a mano

Para lo que no se automatiza (lector de pantalla, el teclado del celular, cómo se siente). Se la pasas a la persona
como lista; ella contesta «sí», «no» o «no sé» y una nota. Tú anotas el resultado en `plan.csv`.

Pásala tal cual, cambiando el recorrido:

```text
Prueba a mano · R-01 Crear un hábito · en tu compu, con la app corriendo en localhost

1. Abre la app en tu celular (misma red) o con la vista de 375 px del navegador.
   ¿Ves el botón para crear un hábito sin tener que buscarlo?            sí / no / no sé
2. Crea un hábito con un nombre largo, con acentos y ñ.
   ¿Se guardó y se ve completo o bien cortado?                          sí / no / no sé
3. Al escribir, con el teclado del celular abierto,
   ¿sigues viendo el botón de guardar o llegas a él bajando?            sí / no / no sé
4. Ahora solo con teclado (Tab, Enter, Esc) en la compu.
   ¿Llegaste a todo y siempre viste dónde estabas?                      sí / no / no sé
5. Con el lector de pantalla encendido (VoiceOver en Mac, TalkBack en Android, Narrador en Windows).
   ¿Cada botón dice lo que hace?                                         sí / no / no sé
6. Quita el internet a la mitad y toca guardar.
   ¿La app te dijo claro qué pasó con tu hábito?                         sí / no / no sé
7. Algo que te haya molestado o confundido, en una frase:
```

## Cómo anotar
- «sí» → `pasa`. «no» → `falla` y, si lo repite, un fallo en `fallos.csv`. «no sé» → `por-confirmar`.
- Lo que diga en la pregunta 7 va al informe tal cual, con su permiso.
- No inventes respuestas: si no contestó una, queda sin resultado.
